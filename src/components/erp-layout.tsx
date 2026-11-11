import { useState, type ReactNode } from "react";
import { ErpSidebar } from "./erp-sidebar";
import { ErpHeader } from "./erp-header";

interface ErpLayoutProps {
  children: ReactNode;
  salesTotal?: number;
  operatorName?: string;
  hideHeader?: boolean;
}

export function ErpLayout({
  children,
  salesTotal = 0,
  operatorName = "Operador",
  hideHeader = false,
}: ErpLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#07090e] text-[#f1f5f9]">
      {/* Sidebar Fixa à Esquerda */}
      <ErpSidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((p) => !p)} />

      {/* Área Principal de Conteúdo */}
      <div className="flex flex-1 flex-col h-full min-w-0 overflow-hidden">
        {!hideHeader && (
          <ErpHeader salesTotal={salesTotal} operatorName={operatorName} />
        )}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4">
          {children}
        </main>
      </div>
    </div>
  );
}

