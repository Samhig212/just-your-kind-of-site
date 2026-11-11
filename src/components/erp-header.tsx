import { useState, useEffect } from "react";
import { User, Calendar, Clock } from "lucide-react";

interface ErpHeaderProps {
  salesTotal?: number;
  operatorName?: string;
}

export function ErpHeader({ salesTotal = 0, operatorName = "Operador" }: ErpHeaderProps) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatDate = (date: Date) => {
    const d = String(date.getDate()).padStart(2, "0");
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  };

  const formatTime = (date: Date) => {
    const h = String(date.getHours()).padStart(2, "0");
    const m = String(date.getMinutes()).padStart(2, "0");
    const s = String(date.getSeconds()).padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  const brl = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <header className="relative flex h-16 w-full items-center justify-between border-b border-[#181c28] bg-[#07090e]/95 px-4 sm:px-6 backdrop-blur-md select-none shrink-0 z-20">
      {/* Linha de Brilho Dourado Sutil no Topo */}
      <div className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 h-10 w-96 bg-amber-400/15 blur-2xl" />

      {/* Esquerda: Identificação do Operador */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400/10 border border-amber-400/40 text-amber-400 shadow-[0_0_12px_rgba(250,204,21,0.2)]">
          <User className="h-5 w-5" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-[11px] font-medium text-[#94a3b8]">Caixa Online</span>
          <span className="text-sm font-black text-white">{operatorName}</span>
        </div>
      </div>

      {/* Direita: Indicadores de Vendas do Dia e Relógio Digital */}
      <div className="flex items-center gap-5 sm:gap-7">
        {/* Vendas do Dia */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400">
            <Calendar className="h-4.5 w-4.5" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-[11px] font-medium text-[#94a3b8]">Vendas do Dia</span>
            <span className="text-sm sm:text-base font-black text-[#facc15] tracking-wide">
              {brl(salesTotal)}
            </span>
          </div>
        </div>

        {/* Data & Hora com Ticking em Tempo Real */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400">
            <Clock className="h-4.5 w-4.5" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-[11px] font-medium text-[#94a3b8]">{formatDate(now)}</span>
            <span className="font-mono text-sm sm:text-base font-bold text-white tracking-wider">
              {formatTime(now)}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

