import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth" });
    }

    // Apenas a adega (role 'admin') pode ter acesso ao PDV e módulos administrativos
    const { data: isAdmin, error } = await supabase.rpc("has_role", {
      _user_id: data.user.id,
      _role: "admin",
    });

    if (error || !isAdmin) {
      throw redirect({ to: "/auth" });
    }
  },
  component: AuthenticatedGuardLayout,
});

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

        const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
          _user_id: user.id,
          _role: "admin",
        });

        if (roleError || !isAdmin) {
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

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        if (active) {
          navigate({ to: "/auth", replace: true });
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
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
