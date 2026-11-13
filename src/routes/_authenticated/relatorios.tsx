import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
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
  CheckCircle2,
  AlertCircle,
  Database,
  RefreshCw,
} from "lucide-react";
import { ErpLayout } from "@/components/erp-layout";
import { getVendas, checkBackendHealth } from "@/services/api";
import { listSalesReport, listTodaySales } from "@/lib/pdv.functions";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/relatorios")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Relatórios Mensais (MySQL) — PDV Adega Elétrica" }],
  }),
  component: RelatoriosPage,
});

function filterSalesByPeriod(sales: any[], period: "hoje" | "mes" | "ano"): any[] {
  if (!Array.isArray(sales)) return [];
  const now = new Date();
  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
  const curMonthStr = todayStr.slice(0, 7);
  const curYearStr = todayStr.slice(0, 4);

  return sales.filter((s) => {
    const rawDate = s.data_venda || s.created_at;
    if (!rawDate) return true;
    try {
      const itemDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(rawDate));
      if (period === "hoje") return itemDate === todayStr;
      if (period === "mes") return itemDate.startsWith(curMonthStr);
      if (period === "ano") return itemDate.startsWith(curYearStr);
    } catch {
      return true;
    }
    return true;
  });
}

function RelatoriosPage() {
  const getSalesReportFn = useServerFn(listSalesReport);
  const getTodaySalesFn = useServerFn(listTodaySales);

  const [period, setPeriod] = useState<"hoje" | "mes" | "ano">("mes");
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  // Checa saúde do back-end Flask/MySQL ao carregar
  useEffect(() => {
    checkBackendHealth()
      .then((res) => {
        setBackendOnline(res?.status === "online");
      })
      .catch(() => {
        setBackendOnline(false);
      });
  }, []);

  const { data: rawVendas = [], isLoading, refetch } = useQuery({
    queryKey: ["relatorios-vendas", period],
    queryFn: async () => {
      // 1. Tenta buscar do back-end MySQL se estiver ativo
      try {
        const res = await getVendas();
        if (Array.isArray(res) && res.length > 0) {
          setBackendOnline(true);
          return filterSalesByPeriod(res, period);
        }
      } catch (e) {
        setBackendOnline(false);
      }

      // 2. Fallback resiliente e automático para a Nuvem (Supabase)
      try {
        const cloudSales = await getSalesReportFn({ data: { period } });
        if (Array.isArray(cloudSales)) {
          return cloudSales;
        }
        if (cloudSales && Array.isArray((cloudSales as any).sales)) {
          return (cloudSales as any).sales;
        }
      } catch (cloudErr) {
        console.warn("Erro ao buscar relatório da nuvem:", cloudErr);
      }

      // 3. Fallback adicional para vendas de hoje
      try {
        const today = await getTodaySalesFn();
        if (Array.isArray(today)) return today;
      } catch {
        // ignore
      }

      return [];
    },
    staleTime: 5000,
  });

  // Garante que 'vendas' seja SEMPRE um array plano para nunca quebrar a renderização
  const vendas = useMemo(() => {
    if (Array.isArray(rawVendas)) return rawVendas;
    if (rawVendas && Array.isArray((rawVendas as any).sales)) return (rawVendas as any).sales;
    return [];
  }, [rawVendas]);

  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let totalOrders = 0;
    type PaymentSummary = { count: number; total: number };
    const paymentCounts: {
      dinheiro: PaymentSummary;
      pix: PaymentSummary;
      debito: PaymentSummary;
      credito: PaymentSummary;
    } = {
      dinheiro: { count: 0, total: 0 },
      pix: { count: 0, total: 0 },
      debito: { count: 0, total: 0 },
      credito: { count: 0, total: 0 },
    };

    vendas.forEach((v: any) => {
      const val = Number(v.valor_total ?? v.total ?? 0);
      totalRevenue += val;
      totalOrders++;

      const method = String(v.forma_pagamento || v.payment_method || "dinheiro").toLowerCase();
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

  const handleExportCsv = () => {
    if (vendas.length === 0) {
      toast.info("Não há vendas para exportar no período selecionado.");
      return;
    }

    const headers = ["ID", "Data/Hora", "Cliente", "Tipo", "Forma de Pagamento", "Total (R$)"];
    const rows = vendas.map((v: any, idx: number) => {
      const dateStr = v.data_venda || v.created_at || "";
      const d = dateStr ? new Date(dateStr) : new Date();
      const formattedDate = `${d.toLocaleDateString("pt-BR")} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
      const client = (v.cliente_nome || v.customer_name || "Cliente Balcão").replace(/;/g, ",");
      const tipo = (v.tipo_venda || v.source || "PDV").replace(/;/g, ",");
      const payment = (v.forma_pagamento || v.payment_method || "Dinheiro").replace(/;/g, ",");
      const totalVal = Number(v.valor_total ?? v.total ?? 0).toFixed(2).replace(".", ",");

      return [v.id || idx + 1, formattedDate, client, tipo, payment, totalVal].join(";");
    });

    const csvContent = "\uFEFF" + [headers.join(";"), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `relatorio-vendas-${period}-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Relatório CSV gerado com sucesso!");
  };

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
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black text-white">Relatórios & Indicadores</h1>
                {backendOnline === true ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-extrabold text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    MySQL Conectado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-extrabold text-amber-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    Modo Nuvem (Ativo)
                  </span>
                )}
              </div>
              <p className="text-xs text-[#94a3b8]">
                Faturamento consolidado, ticket médio e fluxo detalhado por forma de pagamento
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Seletor de Período */}
            <div className="flex gap-1 bg-[#07090e] p-1 rounded-xl border border-[#1e2330]">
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

            {/* Botão de Exportar CSV */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              className="rounded-xl border-[#1e2330] bg-[#0c0e14] text-xs font-bold text-white hover:border-amber-400 hover:text-amber-400 gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exportar CSV</span>
            </Button>

            {/* Atualizar */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => refetch()}
              title="Atualizar dados"
              className="h-8 w-8 rounded-xl text-[#94a3b8] hover:text-white"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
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
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Banco de Dados</span>
            <div className="mt-1 flex items-baseline justify-between">
              {backendOnline === true ? (
                <div>
                  <span className="text-xl font-black text-emerald-400 block">MySQL InnoDB</span>
                  <span className="text-[10px] text-[#94a3b8]">Flask API Porta 5000</span>
                </div>
              ) : (
                <div>
                  <span className="text-xl font-black text-[#facc15] block">Nuvem Cloud</span>
                  <span className="text-[10px] text-[#94a3b8]">Sincronização Ativa</span>
                </div>
              )}
              <Database className="h-4 w-4 text-purple-400" />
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
            <span className="text-xs text-muted-foreground">{vendas.length} registros encontrados</span>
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
                  vendas.slice(0, 100).map((v: any, idx: number) => {
                    const dateStr = v.data_venda || v.created_at || "";
                    let formatted = "Recente";
                    if (dateStr) {
                      try {
                        const d = new Date(dateStr);
                        formatted = `${d.toLocaleDateString("pt-BR")} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
                      } catch {
                        formatted = dateStr;
                      }
                    }

                    const orderId = v.id ? String(v.id).slice(0, 8).toUpperCase() : `${idx + 1}`;

                    return (
                      <tr key={v.id || idx} className="hover:bg-[#121622] transition">
                        <td className="px-4 py-3 font-mono font-bold text-white">
                          #{orderId}
                          <span className="block text-[10px] font-normal text-muted-foreground">
                            {formatted}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-white">
                          {v.cliente_nome || v.customer_name || "Cliente Balcão"}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-[#181c28] px-2 py-0.5 text-[10px] font-bold text-[#94a3b8] uppercase">
                            {v.tipo_venda || v.source || "Balcão"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold capitalize text-white">
                          {v.forma_pagamento || v.payment_method || "Dinheiro"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {brl(Number(v.subtotal ?? v.total ?? 0))}
                        </td>
                        <td className="px-4 py-3 text-right font-black text-[#facc15]">
                          {brl(Number(v.valor_total ?? v.total ?? 0))}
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
