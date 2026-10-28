import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Mail, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/entrar")({
  head: () => ({
    meta: [
      { title: "Entre ou cadastre-se — Willian Adega Elétrica" },
      {
        name: "description",
        content: "Crie sua conta ou faça login para acompanhar seus pedidos na Willian Adega Elétrica.",
      },
      { property: "og:title", content: "Entre ou cadastre-se — Willian Adega Elétrica" },
      { property: "og:description", content: "Acompanhe seus pedidos e tenha benefícios exclusivos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EntrarPage,
});

const steps = ["Identifique-se", "Modo de entrega do pedido", "Forma de pagamento", "Confira seu pedido"];

function Logo({ size = "h-12 w-12 text-xl" }: { size?: string }) {
  return (
    <span
      className={`grid place-items-center rounded-2xl border-2 border-primary bg-bolt font-display text-foreground ${size}`}
    >
      W
    </span>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function EntrarPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"choose" | "email">("choose");
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) toast.error("Não foi possível entrar com Google.");
    return undefined;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = signup
      ? await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
      : await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (res.error) {
      toast.error(signup ? "Não foi possível criar a conta." : "E-mail ou senha inválidos.");
      return;
    }
    if (signup && !res.data.session) {
      toast.success("Conta criada! Confirme pelo link no seu e-mail.");
      return;
    }
    toast.success("Você entrou!");
    navigate({ to: "/" });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-10 px-5 py-3">
          <Link to="/" aria-label="Voltar ao site">
            <Logo />
          </Link>
          <nav className="flex gap-8 text-sm text-muted-foreground">
            <Link to="/" hash="cardapio" className="hover:text-primary">Produtos</Link>
            <Link to="/" hash="cardapio" className="hidden hover:text-primary sm:inline">Área de entrega</Link>
            <Link to="/" className="hidden hover:text-primary sm:inline">Sobre nós</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-10 md:grid-cols-[1fr_2.3fr]">
        <section>
          <h2 className="mb-6 font-sans text-2xl font-bold">Seus dados</h2>
          <ol className="space-y-4">
            {steps.map((s, i) => (
              <li
                key={s}
                className={`relative flex items-center gap-4 rounded-xl bg-card px-5 py-4 ${
                  i === 0 ? "border border-primary shadow-glow" : "opacity-40"
                }`}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    i === 0 ? "bg-electric text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {i + 1}
                </span>
                <span className={i === 0 ? "text-lg" : "text-sm"}>{s}</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="mb-6 font-sans text-2xl font-bold">Crie sua conta ou faça login</h2>
          <div className="relative rounded-2xl border bg-card px-6 pb-8 pt-14 text-center">
            <div className="absolute -top-6 left-1/2 -translate-x-1/2">
              <Logo size="h-20 w-20 text-3xl" />
            </div>
            <h3 className="mt-4 font-sans text-2xl font-bold">Entre ou cadastre-se</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
              Para acompanhar seus últimos pedidos, ver informações salvas e ainda ter benefícios
              exclusivos.
            </p>

            {mode === "choose" ? (
              <div className="mx-auto mt-6 max-w-xl space-y-3">
                <Button
                  variant="outline"
                  onClick={google}
                  className="relative h-11 w-full font-bold uppercase"
                >
                  <span className="absolute left-4"><GoogleIcon /></span>
                  Continuar com Google
                </Button>
                <Button
                  onClick={() => setMode("email")}
                  className="relative h-11 w-full font-bold uppercase"
                >
                  <Mail className="absolute left-4" />
                  Continuar com e-mail
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} className="mx-auto mt-6 max-w-xl space-y-3 text-left">
                <input
                  type="email"
                  required
                  placeholder="Seu e-mail"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-lg border bg-background px-3"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Senha"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full rounded-lg border bg-background px-3"
                />
                <Button type="submit" disabled={loading} className="h-11 w-full font-bold uppercase">
                  {loading ? "Aguarde..." : signup ? "Criar conta" : "Entrar"}
                </Button>
                <div className="flex justify-between text-sm">
                  <button type="button" className="text-primary" onClick={() => setSignup(!signup)}>
                    {signup ? "Já tenho conta" : "Criar uma conta"}
                  </button>
                  <button type="button" className="text-muted-foreground" onClick={() => setMode("choose")}>
                    Voltar
                  </button>
                </div>
              </form>
            )}

            <Link
              to="/"
              hash="cardapio"
              className="mt-8 inline-flex items-center gap-1 text-sm font-bold hover:text-primary"
            >
              Continuar sem uma conta <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
