import { useEffect, useState } from "react";
import { isAgeVerified, setAgeVerified } from "@/lib/cart";

export function AgeGateModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Check if user already confirmed age
    if (!isAgeVerified()) {
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  const handleUnderage = () => {
    window.location.href = "https://www.ambev.com.br/consumo-responsavel-aviso";
  };

  const handleConfirmAge = () => {
    setAgeVerified(true);
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
    >
      <div className="w-full max-w-sm rounded-3xl bg-card p-6 text-center shadow-2xl border border-border/80 sm:p-8">
        {/* Logo da Adega */}
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl border-2 border-[#FFB800] bg-bolt shadow-lg">
          <span className="font-display text-2xl font-black text-foreground tracking-wider">
            W
          </span>
        </div>

        <h2 id="age-gate-title" className="text-xl sm:text-2xl font-extrabold text-foreground leading-tight">
          Você tem 18 anos ou mais?
        </h2>

        <p className="mt-2 text-xs text-muted-foreground">
          O consumo e a venda de bebidas alcoólicas são proibidos para menores de 18 anos.
        </p>

        {/* Botões Não / Sim */}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleUnderage}
            className="flex-1 rounded-full border border-border bg-background py-3 text-sm font-bold text-foreground transition hover:bg-secondary active:scale-95 cursor-pointer"
          >
            Não
          </button>
          <button
            type="button"
            onClick={handleConfirmAge}
            className="flex-1 rounded-full bg-[#FFB800] py-3 text-sm font-extrabold text-black shadow-md transition hover:brightness-105 active:scale-95 cursor-pointer"
          >
            Sim
          </button>
        </div>
      </div>
    </div>
  );
}

