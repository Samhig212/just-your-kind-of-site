import { Link, useRouterState } from "@tanstack/react-router";
import {
  ShoppingCart,
  Package,
  Boxes,
  Users,
  BarChart3,
  Receipt,
  MessageSquareText,
  Sparkles,
  Home,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState } from "react";

interface ErpSidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function ErpSidebar({ collapsed: controlledCollapsed, onToggleCollapse }: ErpSidebarProps) {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const isCollapsed = controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;
  const toggleCollapse = onToggleCollapse || (() => setInternalCollapsed((prev) => !prev));

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      window.location.href = "/auth";
    } catch {
      toast.error("Erro ao sair do sistema");
    }
  };

  const navItems = [
    {
      title: "Frente de Caixa (PDV)",
      href: "/pdv",
      icon: ShoppingCart,
      match: ["/pdv"],
    },
    {
      title: "Produtos & Preços",
      href: "/produtos",
      icon: Package,
      match: ["/produtos", "/admin"],
    },
    {
      title: "Controle de Estoque",
      href: "/estoque",
      icon: Boxes,
      match: ["/estoque"],
    },
    {
      title: "Clientes & Fiado",
      href: "/clientes",
      icon: Users,
      match: ["/clientes"],
    },
    {
      title: "Relatórios Mensais (MySQL)",
      href: "/relatorios",
      icon: BarChart3,
      match: ["/relatorios"],
    },
    {
      title: "Fechamento de Caixa",
      href: "/fechamento-caixa",
      icon: Receipt,
      match: ["/fechamento-caixa"],
    },
    {
      title: "Chat IA & Dúvidas",
      href: "/ajuda-ia",
      icon: MessageSquareText,
      badge: "IA",
      match: ["/ajuda-ia", "/chat", "/assistente"],
    },
    {
      title: "Voltar ao Site Principal",
      href: "/",
      icon: Home,
      match: ["/site"],
    },
  ];

  return (
    <aside
      className={`relative flex flex-col h-screen shrink-0 bg-[#07090e] border-r border-[#1e2330] transition-all duration-300 select-none z-30 ${
        isCollapsed ? "w-[72px]" : "w-[240px]"
      }`}
    >
      {/* Botão de Recolher/Expandir */}
      <button
        type="button"
        onClick={toggleCollapse}
        className="absolute -right-3 top-7 z-40 hidden md:grid h-6 w-6 place-items-center rounded-full border border-border bg-[#0e121b] text-muted-foreground shadow-md transition hover:border-amber-400 hover:text-amber-400"
        title={isCollapsed ? "Expandir menu" : "Recolher menu"}
      >
        {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
      </button>

      {/* Topo: Logo & Identidade do PDV */}
      <div className="flex items-center gap-3 px-4 pt-5 pb-4 border-b border-[#181c28]">
        {/* Avatar Circular com 'W' em azul e borda brilhante */}
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-blue-700 via-blue-600 to-sky-400 text-white font-black text-xl shadow-[0_0_15px_rgba(59,130,246,0.5)] border border-sky-300/40">
          <span>W</span>
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 border-2 border-[#07090e]" />
        </div>

        {!isCollapsed && (
          <div className="flex flex-col min-w-0">
            <div className="text-xs font-black tracking-wide leading-tight">
              <span className="text-white">PDV ADEGA </span>
              <span className="text-[#facc15]">ELÉTRICA</span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[11px] font-semibold text-emerald-400">Caixa Online</span>
            </div>
          </div>
        )}
      </div>

      {/* Lista de Navegação Principal */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1.5 scrollbar-thin scrollbar-thumb-muted">
        {navItems.map((item) => {
          const isActive = item.match.some((m) => currentPath.startsWith(m));
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              to={item.href}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold transition-all ${
                isActive
                  ? "bg-[#facc15] text-[#090b10] shadow-[0_4px_16px_rgba(250,204,21,0.25)] font-extrabold"
                  : "text-[#94a3b8] hover:text-white hover:bg-[#121622]"
              }`}
              title={isCollapsed ? item.title : undefined}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-110 ${
                  isActive ? "text-[#090b10]" : "text-[#facc15]/80 group-hover:text-[#facc15]"
                }`}
              />
              {!isCollapsed && <span className="truncate flex-1 leading-normal">{item.title}</span>}
              {!isCollapsed && (item as any).badge && (
                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                  isActive ? "bg-black text-[#facc15]" : "bg-[#facc15]/20 text-[#facc15] border border-[#facc15]/30"
                }`}>
                  {(item as any).badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Efeito Glow Dourado Ambiente no Rodapé */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-amber-500/5 via-transparent to-transparent" />

      {/* Rodapé: Botão Sair do Sistema */}
      <div className="p-3 border-t border-[#181c28]">
        <button
          type="button"
          onClick={handleSignOut}
          className={`w-full flex items-center gap-2.5 rounded-xl border border-red-500/25 bg-red-950/20 px-3 py-2 text-xs font-bold text-red-400 transition hover:bg-red-900/40 hover:text-red-300 hover:border-red-500/40 ${
            isCollapsed ? "justify-center px-0" : ""
          }`}
          title="Sair do Sistema"
        >
          <LogOut className="h-4 w-4 shrink-0 text-red-400" />
          {!isCollapsed && <span>Sair do Sistema</span>}
        </button>
      </div>
    </aside>
  );
}

