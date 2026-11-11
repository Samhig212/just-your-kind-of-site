import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Calendar,
  DollarSign,
  TrendingUp,
  CreditCard,
  Banknote,
  QrCode,
  ShoppingBag,
  FileSpreadsheet,
  Download,
  Filter,
} from "lucide-react";
import { ErpLayout } from "@/components/erp-layout";
import { getVendas } from "@/services/api";
import { listTodaySales, listSalesAgenda } from "@/lib/pdv.functions";
import { useServerFn } from "@tanstack/react-start";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [{ title: "Relatórios Mensais (MySQL) — PDV Adega Elétrica" }],
  }),
  component: RelatoriosPage,
});

function RelatoriosPage() {
  const getSalesAgendaFn = useServerFn(listSalesAgenda);
  const getTodaySalesFn = useServerFn(listTodaySales);

  const [period, setPeriod] = useState<"hoje" | "mes" | "ano">("mes");

  const { data: vendas = [], isLoading } = useQuery({
    queryKey: ["relatorios-vendas", period],
    queryFn: async () => {
      try {
        const res = await getVendas();
        if (res && res.length > 0) return res;
      } catch (e) {
        console.warn("Backend offline, buscando vendas locais:", e);
      }
      if (period === "hoje") {
        return await getTodaySalesFn();
      }
      return await getSalesAgendaFn();
    },
    staleTime: 10000,
  });

  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let totalOrders = 0;
    let paymentCounts: Record<string, { count: number; total: number }> = {
      dinheiro: { count: 0, total: 0 },
      pix: { count: 0, total: 0 },
      debito: { count: 0, total: 0 },
      credito: { count: 0, total: 0 },
    };

    vendas.forEach((v: any) => {
      const val = Number(v.valor_total || v.total || 0);
      totalRevenue += val;
      totalOrders++;

      const method = (v.forma_pagamento || v.payment_method || "dinheiro").toLowerCase();
      if (method.includes("pix")) {
        paymentCounts.pix.count++;
        paymentCounts.pix.total += val;
      } else if (method.includes("débito") || method.includes("debito")) {
        paymentCounts.debito.count++;
        paymentCounts.debito.total += val;
      } else if (method.includes("crédito") || method.includes("credito")) {
        paymentCounts.credito.count++;
        paymentCounts.credito.total += val;
      } else {
        paymentCounts.dinheiro.count++;
        paymentCounts.dinheiro.total += val;
      }
    });

    const averageTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    return { totalRevenue, totalOrders, averageTicket, paymentCounts };
  }, [vendas]);

  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <ErpLayout salesTotal={metrics.totalRevenue}>
      <div className="space-y-4 max-w-7xl mx-auto">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0c0e14] border border-[#1e2330] rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black text-white">Relatórios & Indicadores</h1>
              <p className="text-xs text-[#94a3b8]">
                Faturamento consolidado em MySQL, ticket médio e fluxo por forma de pagamento
              </p>
            </div>
          </div>

          <div className="flex gap-1.5 bg-[#07090e] p-1 rounded-xl border border-[#1e2330]">
            <button
              type="button"
              onClick={() => setPeriod("hoje")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                period === "hoje"
                  ? "bg-[#facc15] text-[#090b10]"
                  : "text-[#94a3b8] hover:text-white"
              }`}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setPeriod("mes")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                period === "mes"
                  ? "bg-[#facc15] text-[#090b10]"
                  : "text-[#94a3b8] hover:text-white"
              }`}
            >
              Este Mês
            </button>
            <button
              type="button"
              onClick={() => setPeriod("ano")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                period === "ano"
                  ? "bg-[#facc15] text-[#090b10]"
                  : "text-[#94a3b8] hover:text-white"
              }`}
            >
              Todo o Ano
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Faturamento Total</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-black text-[#facc15]">{brl(metrics.totalRevenue)}</span>
              <TrendingUp className="h-4 w-4 text-[#facc15]" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Total de Vendas</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-black text-white">{metrics.totalOrders} pedidos</span>
              <ShoppingBag className="h-4 w-4 text-sky-400" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Ticket Médio</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-black text-emerald-400">
                {brl(metrics.averageTicket)}
              </span>
              <DollarSign className="h-4 w-4 text-emerald-400" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Engine do Banco</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-black text-white">MySQL InnoDB</span>
              <BarChart3 className="h-4 w-4 text-purple-400" />
            </div>
          </div>
        </div>

        {/* Resumo por Formas de Pagamento */}
        <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#94a3b8] mb-3">
            Faturamento por Forma de Recebimento
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#1e2330] bg-[#07090e] p-3">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold mb-1">
                <Banknote className="h-4 w-4" /> Dinheiro
              </div>
              <span className="text-base font-black text-white block">
                {brl(metrics.paymentCounts.dinheiro.total)}
              </span>
              <span className="text-[10px] text-[#94a3b8]">
                {metrics.paymentCounts.dinheiro.count} vendas
              </span>
            </div>

            <div className="rounded-xl border border-[#1e2330] bg-[#07090e] p-3">
              <div className="flex items-center gap-2 text-sky-400 text-xs font-bold mb-1">
                <QrCode className="h-4 w-4" /> Pix
              </div>
              <span className="text-base font-black text-white block">
                {brl(metrics.paymentCounts.pix.total)}
              </span>
              <span className="text-[10px] text-[#94a3b8]">
                {metrics.paymentCounts.pix.count} vendas
              </span>
            </div>

            <div className="rounded-xl border border-[#1e2330] bg-[#07090e] p-3">
              <div className="flex items-center gap-2 text-[#facc15] text-xs font-bold mb-1">
                <CreditCard className="h-4 w-4" /> Cartão Débito
              </div>
              <span className="text-base font-black text-white block">
                {brl(metrics.paymentCounts.debito.total)}
              </span>
              <span className="text-[10px] text-[#94a3b8]">
                {metrics.paymentCounts.debito.count} vendas
              </span>
            </div>

            <div className="rounded-xl border border-[#1e2330] bg-[#07090e] p-3">
              <div className="flex items-center gap-2 text-purple-400 text-xs font-bold mb-1">
                <CreditCard className="h-4 w-4" /> Cartão Crédito
              </div>
              <span className="text-base font-black text-white block">
                {brl(metrics.paymentCounts.credito.total)}
              </span>
              <span className="text-[10px] text-[#94a3b8]">
                {metrics.paymentCounts.credito.count} vendas
              </span>
            </div>
          </div>
        </div>

        {/* Tabela de Vendas Recentes */}
        <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] overflow-hidden">
          <div className="p-4 border-b border-[#181c28] flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-[#94a3b8]">
              Extrato Detalhado de Vendas
            </h2>
            <span className="text-xs text-muted-foreground">{vendas.length} registros</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#94a3b8]">
              <thead className="bg-[#07090e] border-b border-[#181c28] text-[11px] uppercase font-bold text-[#64748b]">
                <tr>
                  <th className="px-4 py-3">ID / Data</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Pagamento</th>
                  <th className="px-4 py-3 text-right">Subtotal</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#181c28]">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      Carregando extrato de vendas...
                    </td>
                  </tr>
                ) : vendas.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      Nenhuma venda registrada no período selecionado.
                    </td>
                  </tr>
                ) : (
                  vendas.slice(0, 50).map((v: any, idx: number) => {
                    const dateStr = v.data_venda || v.created_at || "";
                    const d = dateStr ? new Date(dateStr) : new Date();
                    const formatted = `${d.toLocaleDateString("pt-BR")} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;

                    return (
                      <tr key={v.id || idx} className="hover:bg-[#121622] transition">
                        <td className="px-4 py-3 font-mono font-bold text-white">
                          #{v.id || idx + 1}
                          <span className="block text-[10px] font-normal text-muted-foreground">
                            {formatted}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-white">
                          {v.cliente_nome || v.customer_name || "Cliente Balcão"}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-[#181c28] px-2 py-0.5 text-[10px] font-bold text-[#94a3b8] uppercase">
                            {v.tipo_venda || "Balcão"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold capitalize text-white">
                          {v.forma_pagamento || v.payment_method || "Dinheiro"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {brl(Number(v.subtotal || v.total || 0))}
                        </td>
                        <td className="px-4 py-3 text-right font-black text-[#facc15]">
                          {brl(Number(v.valor_total || v.total || 0))}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ErpLayout>
  );
}

