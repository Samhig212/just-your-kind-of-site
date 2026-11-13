import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Receipt,
  CheckCircle,
  AlertCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  DollarSign,
  Banknote,
  QrCode,
  CreditCard,
  Printer,
  Lock,
} from "lucide-react";
import { ErpLayout } from "@/components/erp-layout";
import { listTodaySales } from "@/lib/pdv.functions";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/fechamento-caixa")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Fechamento de Caixa — PDV Adega Elétrica" }],
  }),
  component: FechamentoCaixaPage,
});

function FechamentoCaixaPage() {
  const getTodaySalesFn = useServerFn(listTodaySales);

  const [openingBalance, setOpeningBalance] = useState("100,00");
  const [sangriaAmount, setSangriaAmount] = useState("");
  const [suprimentoAmount, setSuprimentoAmount] = useState("");
  const [sangriaList, setSangriaList] = useState<{ id: string; motivo: string; valor: number; hora: string }[]>([]);
  const [sangriaModalOpen, setSangriaModalOpen] = useState(false);
  const [sangriaMotivo, setSangriaMotivo] = useState("");
  const [caixaFechado, setCaixaFechado] = useState(false);

  const { data: rawSales = [], isLoading } = useQuery({
    queryKey: ["fechamento-sales"],
    queryFn: async () => {
      try {
        const s = await getTodaySalesFn();
        return Array.isArray(s) ? s : [];
      } catch (err) {
        console.warn("Erro ao carregar vendas para fechamento:", err);
        return [];
      }
    },
    staleTime: 5000,
  });

  const sales = useMemo(() => (Array.isArray(rawSales) ? rawSales : []), [rawSales]);

  const totals = useMemo(() => {
    let dinheiro = 0;
    let pix = 0;
    let debito = 0;
    let credito = 0;

    sales.forEach((s: any) => {
      const val = Number(s.total || 0);
      const m = (s.payment_method || "Dinheiro").toLowerCase();
      if (m.includes("pix")) pix += val;
      else if (m.includes("débito") || m.includes("debito")) debito += val;
      else if (m.includes("crédito") || m.includes("credito")) credito += val;
      else dinheiro += val;
    });

    const totalVendas = dinheiro + pix + debito + credito;
    const abertura = parseFloat(openingBalance.replace(",", ".")) || 0;
    const totalSangrias = sangriaList.reduce((acc, cur) => acc + cur.valor, 0);
    const dinheiroGavetaEsperado = abertura + dinheiro - totalSangrias;

    return {
      dinheiro,
      pix,
      debito,
      credito,
      totalVendas,
      abertura,
      totalSangrias,
      dinheiroGavetaEsperado,
    };
  }, [sales, openingBalance, sangriaList]);

  const handleAddSangria = () => {
    const val = parseFloat(sangriaAmount.replace(",", "."));
    if (isNaN(val) || val <= 0) {
      toast.error("Informe um valor válido para a sangria");
      return;
    }
    const now = new Date();
    setSangriaList((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        motivo: sangriaMotivo || "Retirada para cofre / despesa rápida",
        valor: val,
        hora: now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    toast.success(`Sangria de ${brl(val)} registrada com sucesso!`);
    setSangriaAmount("");
    setSangriaMotivo("");
    setSangriaModalOpen(false);
  };

  const handleCloseCash = () => {
    if (!confirm("Confirma o fechamento oficial do caixa de hoje?")) return;
    setCaixaFechado(true);
    toast.success("Caixa do dia fechado com sucesso! Resumo pronto para conferência.");
  };

  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <ErpLayout salesTotal={totals.totalVendas}>
      <div className="space-y-4 max-w-7xl mx-auto">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0c0e14] border border-[#1e2330] rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black text-white">Fechamento de Caixa</h1>
              <p className="text-xs text-[#94a3b8]">
                Conferência de gaveta, sangrias, suprimentos e conciliação de pagamentos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSangriaModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-950/20 px-3.5 py-2 text-xs font-bold text-red-400 hover:bg-red-900/40 hover:text-red-300 transition"
            >
              <ArrowDownCircle className="h-4 w-4" />
              <span>Realizar Sangria</span>
            </button>

            {!caixaFechado ? (
              <button
                type="button"
                onClick={handleCloseCash}
                className="flex items-center gap-1.5 rounded-xl bg-[#facc15] hover:bg-amber-300 px-4 py-2 text-xs font-black text-[#090b10] shadow-[0_4px_16px_rgba(250,204,21,0.25)] transition"
              >
                <Lock className="h-4 w-4" />
                <span>Fechar Caixa do Dia</span>
              </button>
            ) : (
              <span className="flex items-center gap-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2 text-xs font-bold text-emerald-400">
                <CheckCircle className="h-4 w-4" /> Caixa Encerrado
              </span>
            )}
          </div>
        </div>

        {/* Resumo da Gaveta e Saldo */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-4">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Troco Inicial (Abertura)</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-black text-white">{brl(totals.abertura)}</span>
              <Banknote className="h-5 w-5 text-[#94a3b8]" />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Fundo inicial de troco</p>
          </div>

          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/5 p-4">
            <span className="text-[11px] font-bold uppercase text-amber-400">Total Faturado Hoje</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-black text-[#facc15]">{brl(totals.totalVendas)}</span>
              <DollarSign className="h-5 w-5 text-[#facc15]" />
            </div>
            <p className="mt-1 text-[11px] text-[#94a3b8]">{sales.length} vendas registradas</p>
          </div>

          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-4">
            <span className="text-[11px] font-bold uppercase text-emerald-400">Dinheiro Esperado na Gaveta</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-black text-emerald-400">
                {brl(totals.dinheiroGavetaEsperado)}
              </span>
              <CheckCircle className="h-5 w-5 text-emerald-400" />
            </div>
            <p className="mt-1 text-[11px] text-[#94a3b8]">
              (Abertura + Dinheiro Vendas - Sangrias)
            </p>
          </div>
        </div>

        {/* Detalhamento por Modalidade */}
        <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#94a3b8] mb-3">
            Conferência por Meio de Pagamento
          </h2>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#1e2330] bg-[#07090e] p-3.5">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold mb-1">
                <Banknote className="h-4 w-4" /> Dinheiro em Espécie
              </div>
              <span className="text-xl font-black text-white">{brl(totals.dinheiro)}</span>
            </div>

            <div className="rounded-xl border border-[#1e2330] bg-[#07090e] p-3.5">
              <div className="flex items-center gap-2 text-sky-400 text-xs font-bold mb-1">
                <QrCode className="h-4 w-4" /> Recebimentos via Pix
              </div>
              <span className="text-xl font-black text-white">{brl(totals.pix)}</span>
            </div>

            <div className="rounded-xl border border-[#1e2330] bg-[#07090e] p-3.5">
              <div className="flex items-center gap-2 text-[#facc15] text-xs font-bold mb-1">
                <CreditCard className="h-4 w-4" /> Cartão de Débito
              </div>
              <span className="text-xl font-black text-white">{brl(totals.debito)}</span>
            </div>

            <div className="rounded-xl border border-[#1e2330] bg-[#07090e] p-3.5">
              <div className="flex items-center gap-2 text-purple-400 text-xs font-bold mb-1">
                <CreditCard className="h-4 w-4" /> Cartão de Crédito
              </div>
              <span className="text-xl font-black text-white">{brl(totals.credito)}</span>
            </div>
          </div>
        </div>

        {/* Histórico de Sangrias */}
        <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-[#94a3b8]">
              Sangrias e Retiradas do Dia
            </h2>
            <span className="text-xs text-red-400 font-bold">
              Total Retirado: {brl(totals.totalSangrias)}
            </span>
          </div>

          {sangriaList.length === 0 ? (
            <div className="rounded-xl border border-[#181c28] bg-[#07090e] p-4 text-center text-xs text-muted-foreground">
              Nenhuma sangria realizada hoje. O dinheiro da gaveta permanece intacto.
            </div>
          ) : (
            <div className="space-y-2">
              {sangriaList.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-950/10 px-3.5 py-2.5 text-xs text-white"
                >
                  <div className="flex items-center gap-2">
                    <ArrowDownCircle className="h-4 w-4 text-red-400" />
                    <span className="font-semibold">{s.motivo}</span>
                    <span className="text-[10px] text-muted-foreground font-mono">({s.hora})</span>
                  </div>
                  <span className="font-black text-red-400">-{brl(s.valor)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal de Sangria */}
      <Dialog open={sangriaModalOpen} onOpenChange={setSangriaModalOpen}>
        <DialogContent className="max-w-md rounded-2xl border-[#1e2330] bg-[#0c0e14] text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <ArrowDownCircle className="h-5 w-5 text-red-400" />
              Realizar Sangria / Retirada de Caixa
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                Valor da Sangria (R$) *
              </label>
              <input
                type="text"
                value={sangriaAmount}
                onChange={(e) => setSangriaAmount(e.target.value)}
                placeholder="0,00"
                className="h-10 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-base font-black text-red-400 placeholder:text-[#64748b] focus:border-red-400 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                Motivo / Justificativa
              </label>
              <input
                type="text"
                value={sangriaMotivo}
                onChange={(e) => setSangriaMotivo(e.target.value)}
                placeholder="Ex: Pagamento fornecedor de gelo / depósito"
                className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSangriaModalOpen(false)}
              className="border-[#1e2330] bg-transparent text-[#94a3b8] hover:text-white"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleAddSangria}
              className="bg-red-500 text-white hover:bg-red-600 font-bold"
            >
              Confirmar Retirada
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ErpLayout>
  );
}

