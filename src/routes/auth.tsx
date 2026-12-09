import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Lock, ArrowLeft, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Acesso do caixa e PDV — Adega Elétrica" },
      { name: "description", content: "Acesso restrito ao sistema de caixa e PDV da Adega Elétrica." },
      { property: "og:title", content: "Acesso do caixa e PDV — Adega Elétrica" },
      {
        property: "og:description",
        content: "Acesso protegido e exclusivo da Adega Elétrica.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@willianadega.com");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session?.user && active) {
        // Verifica se o usuário atual tem a permissão de administrador antes de redirecionar
        const { data: isAdmin } = await supabase.rpc("has_role", {
          _user_id: data.session.user.id,
          _role: "admin",
        });
        if (isAdmin && active) {
          navigate({ to: "/pdv", replace: true });
        }
      }
    });

    return () => {
      active = false;
    };
  }, [navigate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Login local offline (modo 100% front-end na Vercel)
    if (
      email.trim().toLowerCase() === "admin@willianadega.com" &&
      password === "Adega@2026"
    ) {
      try {
        window.localStorage.setItem("adega_admin_local_session", "1");
      } catch {
        // Ignore storage errors
      }
      setLoading(false);
      navigate({ to: "/pdv", replace: true });
      return;
    }

    try {
      const { data, error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err || !data.user) {
        setLoading(false);
        setError("E-mail ou senha incorretos.");
        return;
      }

      // REGRA DE SEGURANÇA MÁXIMA: Apenas role 'admin' pode acessar o PDV
      const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
        _user_id: data.user.id,
        _role: "admin",
      });

      if (roleErr || !isAdmin) {
        await supabase.auth.signOut();
        setLoading(false);
        setError("Acesso negado. Apenas o administrador da Adega tem autorização para entrar no PDV.");
        return;
      }

      setLoading(false);
      navigate({ to: "/pdv", replace: true });
    } catch {
      setLoading(false);
      setError("E-mail ou senha incorretos.");
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-[#0d0f12] px-4 text-white">
      <div className="w-full max-w-sm rounded-3xl border border-[#1e2330] bg-[#121620] p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-yellow-500/40 bg-yellow-500/10 font-display text-2xl text-yellow-400">
            ⚡
          </span>
          <h1 className="mt-4 font-display text-lg font-black tracking-wide">
            ADEGA <span className="text-[#facc15]">ELÉTRICA</span>
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5 text-yellow-400" /> Acesso Restrito do PDV & Caixa
          </p>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-semibold uppercase text-slate-300">
              E-mail Administrativo
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="admin@adegaeletrica.com"
              className="w-full rounded-xl border border-[#232938] bg-[#090b10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-yellow-400 transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="text-xs font-semibold uppercase text-slate-300">
              Senha de Acesso
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#232938] bg-[#090b10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-yellow-400 transition-colors"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-400">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#facc15] py-3 text-sm font-black text-black hover:bg-yellow-400 transition-colors shadow-lg shadow-yellow-500/20 disabled:opacity-50"
          >
            {loading ? "Autenticando..." : "Entrar no PDV"}
          </button>
        </form>

        <div className="mt-6 border-t border-[#1e2330] pt-4 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Voltar à loja principal
          </Link>
        </div>
      </div>
    </div>
  );
}
