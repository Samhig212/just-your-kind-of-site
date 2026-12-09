import { createFileRoute, redirect } from "@tanstack/react-router";

// Atalho de redirecionamento caso digite /pvd em vez de /pdv
export const Route = createFileRoute("/pvd")({
  ssr: false,
  beforeLoad: () => {
    throw redirect({ to: "/pdv", replace: true });
  },
});
