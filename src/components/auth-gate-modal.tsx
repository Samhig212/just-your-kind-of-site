import { useEffect, useState, type FormEvent } from "react";
import { X, ArrowLeft, Mail, Lock, User, Phone, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import {
  saveCustomerSession,
  saveCustomer,
  getSavedCustomer,
  formatPhone,
} from "@/lib/cart";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.4 9 5 12 5z"
      />
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
      />
      <path
        fill="#FBBC05"
        d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.8s.2-2.1.4-2.8L1.9 6.3C.7 8.7 0 10.3 0 12s.7 3.3 1.9 5.7l3.7-2.9z"
      />
      <path
        fill="#34A853"
        d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2-6.4-4.8L1.9 16.4C3.7 20.1 7.5 23 12 23z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-[#1877F2]" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 fill-white" aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.47c.66-.82 1.11-1.96.99-3.1-.96.04-2.12.64-2.8 1.45-.6.69-1.12 1.83-1 2.95 1.07.08 2.15-.48 2.81-1.3z" />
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
  // Mode: "choose" (Image 4 screen), "email_continue"
  const [step, setStep] = useState<"choose" | "email_continue">("choose");
  const [authSubMode, setAuthSubMode] = useState<"login" | "register">(
    initialMode === "register" ? "register" : "login",
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      if (initialMode === "register") {
        setStep("email_continue");
        setAuthSubMode("register");
      } else if (initialMode === "login") {
        setStep("email_continue");
        setAuthSubMode("login");
      } else {
        setStep("choose");
      }
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleOAuthLogin = async (provider: "google" | "facebook" | "apple") => {
    try {
      if (provider === "facebook") {
        const fallback = await supabase.auth.signInWithOAuth({
          provider: "facebook",
          options: {
            redirectTo: window.location.origin,
          },
        });
        if (fallback?.error) {
          toast.error("Não foi possível iniciar com Facebook.");
        }
        return;
      }

      const r = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (r?.error) {
        const fallback = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: window.location.origin,
          },
        });
        if (fallback?.error) {
          toast.error(`Não foi possível iniciar com ${provider}.`);
        }
      }
    } catch {
      toast.error(`Erro ao iniciar autenticação com ${provider}.`);
    }
  };

  const handleInitialEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      toast.error("Por favor, digite um e-mail válido.");
      return;
    }
    setStep("email_continue");
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (res.error) {
      // Se tiver dados locais salvos com esse e-mail, permite autenticar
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
      toast.error("Por favor, informe seu nome e celular.");
      return;
    }

    setLoading(true);
    const res = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: name.trim(),
          name: name.trim(),
          phone: phone.trim(),
        },
      },
    });
    setLoading(false);

    const currentMail = res.data?.user?.email || email.trim();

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

    toast.success("Conta criada e conectada com sucesso!");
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
        className="relative w-full max-w-md rounded-3xl bg-card p-6 shadow-2xl border border-border/80 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-5 top-5 grid h-8 w-8 place-items-center rounded-full bg-secondary text-muted-foreground hover:text-foreground transition"
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </button>

        {/* ============================================================ */}
        {/* TELA PRINCIPAL (EXATAMENTE COMO NA IMAGEM DE REFERÊNCIA)     */}
        {/* ============================================================ */}
        {step === "choose" ? (
          <div>
            <div className="text-center pt-2">
              <h2 className="font-display text-xl font-extrabold text-foreground sm:text-2xl leading-snug">
                Para continuar, entre na sua conta
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">Como deseja continuar?</p>
            </div>

            {/* Linha de botões sociais: Google, Facebook, Apple */}
            <div className="mt-6 flex items-center justify-center gap-4">
              {/* Google */}
              <button
                type="button"
                onClick={() => handleOAuthLogin("google")}
                aria-label="Entrar com Google"
                title="Entrar com Google"
                className="grid h-14 w-16 place-items-center rounded-2xl border border-border/80 bg-secondary/70 shadow-sm transition-all duration-200 hover:border-primary/80 hover:bg-secondary hover:scale-105 active:scale-95"
              >
                <GoogleIcon />
              </button>

              {/* Facebook */}
              <button
                type="button"
                onClick={() => handleOAuthLogin("facebook")}
                aria-label="Entrar com Facebook"
                title="Entrar com Facebook"
                className="grid h-14 w-16 place-items-center rounded-2xl border border-border/80 bg-secondary/70 shadow-sm transition-all duration-200 hover:border-primary/80 hover:bg-secondary hover:scale-105 active:scale-95"
              >
                <FacebookIcon />
              </button>

              {/* Apple */}
              <button
                type="button"
                onClick={() => handleOAuthLogin("apple")}
                aria-label="Entrar com Apple"
                title="Entrar com Apple"
                className="grid h-14 w-16 place-items-center rounded-2xl border border-border/80 bg-secondary/70 shadow-sm transition-all duration-200 hover:border-primary/80 hover:bg-secondary hover:scale-105 active:scale-95"
              >
                <AppleIcon />
              </button>
            </div>

            {/* Linha Divisória com "OU" */}
            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-border/80" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">OU</span>
              <div className="h-px flex-1 bg-border/80" />
            </div>

            {/* Formulário com Input E-mail e Botão Continuar */}
            <form onSubmit={handleInitialEmailSubmit} className="space-y-4">
              <div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-mail"
                  className="h-12 w-full rounded-xl border border-border/90 bg-background/90 px-4 text-sm text-foreground outline-none transition focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>

              <Button
                type="submit"
                className="h-12 w-full rounded-xl bg-secondary/90 hover:bg-secondary text-foreground font-bold text-sm transition-all hover:scale-[1.01] active:scale-98"
              >
                Continuar
              </Button>
            </form>
          </div>
        ) : (
          /* ============================================================ */
          /* ETAPA SEGUINTE: SENHA / CADASTRO COM O E-MAIL INFORMADO      */
          /* ============================================================ */
          <div>
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <button
                type="button"
                onClick={() => setStep("choose")}
                className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" /> Voltar
              </button>
              <span className="text-xs font-semibold text-primary truncate max-w-[12rem]">{email}</span>
            </div>

            {/* Alternador Entrar / Cadastrar */}
            <div className="mt-5 grid grid-cols-2 rounded-xl bg-secondary p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setAuthSubMode("login")}
                className={`rounded-lg py-2 transition ${
                  authSubMode === "login"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Já tenho conta
              </button>
              <button
                type="button"
                onClick={() => setAuthSubMode("register")}
                className={`rounded-lg py-2 transition ${
                  authSubMode === "register"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Criar nova conta
              </button>
            </div>

            {authSubMode === "login" ? (
              <form onSubmit={handleLogin} className="mt-5 space-y-4">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Sua Senha
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="h-12 w-full rounded-xl bg-electric font-bold text-primary-foreground shadow-glow"
                >
                  {loading ? "Entrando..." : "Entrar na Conta"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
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
                    className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    WhatsApp / Telefone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(formatPhone(e.target.value))}
                    placeholder="(11) 99999-9999"
                    className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Crie uma Senha *
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="mt-2 h-11 w-full rounded-xl bg-electric font-bold text-primary-foreground shadow-glow"
                >
                  {loading ? "Criando conta..." : "Concluir Cadastro"}
                </Button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
