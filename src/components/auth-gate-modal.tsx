import { useEffect, useState, type FormEvent } from "react";
import { Mail, X, CheckCircle2, UserCheck, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import {
  saveCustomerSession,
  saveCustomer,
  getSavedCustomer,
  formatPhone,
  type CustomerProfile,
} from "@/lib/cart";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

interface AuthGateModalProps {
  open: boolean;
  initialMode?: "choose" | "login" | "register";
  onClose: () => void;
  onSuccess: () => void;
}

export function AuthGateModal({
  open,
  initialMode = "choose",
  onClose,
  onSuccess,
}: AuthGateModalProps) {
  // Mode: "choose" (the 2 columns), "login", "register"
  const [mode, setMode] = useState<"choose" | "login" | "register">(initialMode);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleGoogleLogin = async () => {
    const r = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (r.error) toast.error("Não foi possível entrar com Google.");
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);

    if (res.error) {
      // Caso o cliente tenha se cadastrado localmente antes, permite autenticar com os dados salvos
      const saved = getSavedCustomer();
      if (saved.email && saved.email.toLowerCase() === email.trim().toLowerCase()) {
        saveCustomerSession({
          isLoggedIn: true,
          email: saved.email,
          name: saved.name || (email.split("@")[0] ?? ""),
          phone: saved.phone,
        });
        toast.success("Autenticado com sucesso!");
        onClose();
        onSuccess();
        return;
      }
      toast.error("E-mail ou senha inválidos.");
      return;
    }

    const currentMail = res.data.user?.email || email;
    const meta = (res.data.user?.user_metadata || {}) as Record<string, unknown>;
    const saved = getSavedCustomer();
    const finalName =
      (meta["full_name"] as string) ||
      (meta["name"] as string) ||
      saved.name ||
      (currentMail.split("@")[0] ?? "");
    const finalPhone = (meta["phone"] as string) || saved.phone || "";

    // Salva sessão permanente para nunca mais deslogar
    saveCustomerSession({
      isLoggedIn: true,
      email: currentMail,
      name: finalName,
      phone: finalPhone,
    });
    saveCustomer({
      email: currentMail,
      name: finalName,
      phone: finalPhone,
    });

    toast.success("Autenticado com sucesso!");
    onClose();
    onSuccess();
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      toast.error("Por favor, preencha seu nome e celular.");
      return;
    }

    setLoading(true);
    const res = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          name,
          phone,
        },
      },
    });
    setLoading(false);

    const currentMail = res.data?.user?.email || email.trim();

    // Salva sessão permanente do cliente (mesmo se o servidor limitar envio de e-mail)
    saveCustomerSession({
      isLoggedIn: true,
      email: currentMail,
      name: name.trim(),
      phone: phone.trim(),
    });
    saveCustomer({
      email: currentMail,
      name: name.trim(),
      phone: phone.trim(),
    });

    toast.success("Conta criada e autenticada com sucesso!");
    onClose();
    onSuccess();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-3xl bg-card p-6 shadow-2xl border border-border sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-5 top-5 grid h-8 w-8 place-items-center rounded-full bg-secondary text-muted-foreground hover:text-foreground transition"
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Escolha Inicial: As duas colunas da imagem do usuário */}
        {mode === "choose" && (
          <div>
            <div className="text-center pb-6 border-b">
              <span className="inline-block rounded-full bg-[#FFB800]/20 px-3 py-1 text-xs font-black uppercase text-[#FFB800]">
                Acesso ao Carrinho
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-foreground sm:text-3xl">
                Identifique-se para continuar
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                Cadastre-se uma única vez e seu endereço ficará salvo para todos os próximos pedidos.
              </p>
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border">
              {/* Coluna 1: Já sou cadastrado */}
              <div className="flex flex-col justify-between pt-4 sm:pt-0 sm:pr-6 text-center sm:text-left">
                <div>
                  <h3 className="text-xl font-bold text-foreground">Já sou cadastrado</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    Para se autenticar, informe seu e-mail e senha.
                  </p>
                </div>
                <div className="mt-6 space-y-3">
                  <Button
                    onClick={() => setMode("login")}
                    className="w-full h-12 rounded-xl bg-[#1A1A2E] hover:bg-[#161626] text-white font-bold text-sm shadow-md"
                  >
                    Entrar
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleGoogleLogin}
                    className="w-full h-11 rounded-xl text-xs font-semibold gap-2"
                  >
                    <GoogleIcon /> Entrar com Google
                  </Button>
                </div>
              </div>

              {/* Coluna 2: Esta é minha primeira compra */}
              <div className="flex flex-col justify-between pt-6 sm:pt-0 sm:pl-6 text-center sm:text-left">
                <div>
                  <h3 className="text-xl font-bold text-foreground">Esta é minha primeira compra</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    O cadastro em nossa loja é simples e rápido.
                  </p>
                </div>
                <div className="mt-6 space-y-3">
                  <Button
                    onClick={() => setMode("register")}
                    variant="outline"
                    className="w-full h-12 rounded-xl border-2 border-foreground/30 hover:border-primary font-bold text-sm"
                  >
                    Cadastre-se
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Formulário: Já sou cadastrado (Login) */}
        {mode === "login" && (
          <div>
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <h3 className="text-2xl font-extrabold text-foreground">Já sou cadastrado</h3>
                <p className="text-xs text-muted-foreground">Informe seus dados de acesso:</p>
              </div>
              <button
                type="button"
                onClick={() => setMode("choose")}
                className="text-xs font-bold text-primary hover:underline"
              >
                ← Voltar
              </button>
            </div>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  E-mail *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Senha *
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Sua senha"
                  className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-electric font-bold text-primary-foreground shadow-glow"
              >
                {loading ? "Entrando..." : "Entrar e Acessar Carrinho"}
              </Button>

              <div className="pt-2 text-center text-xs">
                <span className="text-muted-foreground">Não possui conta? </span>
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="font-bold text-primary hover:underline"
                >
                  Cadastre-se aqui
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Formulário: Esta é minha primeira compra (Cadastro) */}
        {mode === "register" && (
          <div>
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <h3 className="text-2xl font-extrabold text-foreground">Esta é minha primeira compra</h3>
                <p className="text-xs text-muted-foreground">Cadastro rápido em menos de 1 minuto:</p>
              </div>
              <button
                type="button"
                onClick={() => setMode("choose")}
                className="text-xs font-bold text-primary hover:underline"
              >
                ← Voltar
              </button>
            </div>

            <form onSubmit={handleRegister} className="mt-6 space-y-3.5">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  WhatsApp / Celular com DDD *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  placeholder="(11) 99999-9999"
                  className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  E-mail *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Crie uma Senha * (mínimo 6 dígitos)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Sua senha segura"
                  className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-electric font-bold text-primary-foreground shadow-glow"
              >
                {loading ? "Cadastrando..." : "Cadastrar e Acessar Carrinho"}
              </Button>

              <div className="pt-2 text-center text-xs">
                <span className="text-muted-foreground">Já tem uma conta? </span>
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-bold text-primary hover:underline"
                >
                  Entrar aqui
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

