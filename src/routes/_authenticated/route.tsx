import { createFileRoute, Outlet, redirect, useNavigate, isRedirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

async function checkIsAdminUser(userId: string): Promise<boolean> {
  const { data: roleRows, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .limit(1);
  return !error && Array.isArray(roleRows) && roleRows.length > 0;
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    try {
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data?.user) {
        throw redirect({ to: "/auth" });
      }

      // Apenas a adega (role 'admin' em public.user_roles) pode ter acesso ao PDV
      const isAdmin = await checkIsAdminUser(data.user.id);
      if (!isAdmin) {
        throw redirect({ to: "/auth" });
      }
    } catch (err: any) {
      if (isRedirect(err)) throw err;
      console.warn("Autenticação não validada no beforeLoad, redirecionando com segurança:", err);
      throw redirect({ to: "/auth" });
    }
  },
  component: AuthenticatedGuardLayout,
  errorComponent: AuthenticatedErrorFallback,
});

function AuthenticatedErrorFallback({ reset }: { reset: () => void }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[#0d0f12] text-white p-6">
      <div className="flex flex-col items-center gap-4 text-center max-w-md">
        <div className="h-12 w-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 text-xl font-bold">
          !
        </div>
        <h2 className="text-lg font-bold">Verificação de Sessão da Adega</h2>
        <p className="text-sm text-muted-foreground">
          Sua conexão com o servidor de autenticação oscilou ou a sessão expirou.
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => {
              window.location.href = "/auth";
            }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-black hover:bg-primary/90"
          >
            Fazer Login
          </button>
          <button
            onClick={() => reset()}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/5"
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    </div>
  );
}

function AuthenticatedGuardLayout() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifyAdminAccess() {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) {
          if (active) {
            navigate({ to: "/auth", replace: true });
          }
          return;
        }

        const isAdmin = await checkIsAdminUser(user.id);
        if (!isAdmin) {
          if (active) {
            toast.error("Acesso restrito: Apenas a adega tem permissão para acessar o PDV e painel administrativo.");
            await supabase.auth.signOut();
            navigate({ to: "/auth", replace: true });
          }
          return;
        }

        if (active) {
          setAuthorized(true);
          setChecking(false);
        }
      } catch {
        if (active) {
          navigate({ to: "/auth", replace: true });
        }
      }
    }

    verifyAdminAccess();

    let subscription: { unsubscribe: () => void } | null = null;
    try {
      const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === "SIGNED_OUT" || !session) {
          if (active) {
            navigate({ to: "/auth", replace: true });
          }
        }
      });
      subscription = data.subscription;
    } catch {
      // Ignora erro ao registrar listener
    }

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [navigate]);

  if (checking) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#0d0f12] text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm font-medium text-muted-foreground">Verificando credenciais de acesso da adega...</p>
        </div>
      </div>
    );
  }

  if (!authorized) return null;

  return <Outlet />;
}
