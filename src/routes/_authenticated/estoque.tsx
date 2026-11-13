import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Boxes,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Search,
  Plus,
  Minus,
  TrendingDown,
  PackageCheck,
  RefreshCw,
} from "lucide-react";
import { ErpLayout } from "@/components/erp-layout";
import { getProdutos } from "@/services/api";
import { listAllProducts, updateProductStock } from "@/lib/pdv.functions";
import { useServerFn } from "@tanstack/react-start";

export const Route = createFileRoute("/_authenticated/estoque")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Controle de Estoque — PDV Adega Elétrica" }],
  }),
  component: EstoquePage,
});

function EstoquePage() {
  const queryClient = useQueryClient();
  const listAllProductsFn = useServerFn(listAllProducts);
  const updateStockFn = useServerFn(updateProductStock);

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "low" | "out">("all");
  const [adjustingId, setAdjustingId] = useState<string | null>(null);

  const { data: rawProducts = [], isLoading, refetch } = useQuery({
    queryKey: ["estoque-erp"],
    queryFn: async () => {
      try {
        const mysqlProds = await getProdutos();
        if (Array.isArray(mysqlProds) && mysqlProds.length > 0) return mysqlProds;
      } catch (e) {
        console.warn("Backend offline, buscando local:", e);
      }
      try {
        const localProds = await listAllProductsFn();
        return Array.isArray(localProds) ? localProds : [];
      } catch (err) {
        console.warn("Erro ao buscar estoque:", err);
        return [];
      }
    },
    staleTime: 5000,
  });

  const products = useMemo(() => (Array.isArray(rawProducts) ? rawProducts : []), [rawProducts]);

  const stats = useMemo(() => {
    let totalItems = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let totalValue = 0;

    products.forEach((p: any) => {
      const stock = Number(p.stock_quantity ?? p.estoque_atual ?? 0);
      const price = Number(p.price || p.preco_venda || 0);
      totalItems += stock;
      totalValue += stock * price;
      if (stock <= 0) outOfStock++;
      else if (stock <= 5) lowStock++;
    });

    return { totalItems, lowStock, outOfStock, totalValue };
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p: any) => {
      const name = (p.name || p.nome || "").toLowerCase();
      const code = (p.codigo_barras || "").toLowerCase();
      const matchesSearch = name.includes(search.toLowerCase()) || code.includes(search.toLowerCase());

      const stock = Number(p.stock_quantity ?? p.estoque_atual ?? 0);
      let matchesStatus = true;
      if (filterStatus === "low") matchesStatus = stock > 0 && stock <= 5;
      else if (filterStatus === "out") matchesStatus = stock <= 0;

      return matchesSearch && matchesStatus;
    });
  }, [products, search, filterStatus]);

  const adjustStockMutation = useMutation({
    mutationFn: async ({ productId, newQuantity }: { productId: string; newQuantity: number }) => {
      setAdjustingId(productId);
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId);
      if (isUuid) {
        await updateStockFn({
          data: {
            id: productId,
            stock: Math.max(0, newQuantity),
          },
        });
      }
    },
    onSuccess: () => {
      toast.success("Estoque atualizado com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["estoque-erp"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["produtos-erp"] });
    },
    onError: (err: any) => toast.error(err.message || "Erro ao atualizar estoque"),
    onSettled: () => setAdjustingId(null),
  });

  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <ErpLayout>
      <div className="space-y-4 max-w-7xl mx-auto">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0c0e14] border border-[#1e2330] rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black text-white">Controle de Estoque</h1>
              <p className="text-xs text-[#94a3b8]">Inventário em tempo real, alertas de reposição e ajustes</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#1e2330] bg-[#07090e] px-3.5 py-2 text-xs font-bold text-[#94a3b8] hover:text-white hover:border-[#facc15] transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sincronizar</span>
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Unidades no Galpão</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black text-white">{stats.totalItems}</span>
              <PackageCheck className="h-4 w-4 text-[#facc15]" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Patrimônio em Estoque</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black text-[#facc15]">{brl(stats.totalValue)}</span>
              <Boxes className="h-4 w-4 text-emerald-400" />
            </div>
          </div>

          <div
            onClick={() => setFilterStatus(filterStatus === "low" ? "all" : "low")}
            className={`rounded-2xl border p-3.5 cursor-pointer transition ${
              filterStatus === "low"
                ? "border-amber-400 bg-amber-500/10"
                : "border-[#1e2330] bg-[#0c0e14] hover:border-amber-400/50"
            }`}
          >
            <span className="text-[11px] font-bold uppercase text-amber-400">Alertas de Reposição</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black text-amber-400">{stats.lowStock}</span>
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            </div>
          </div>

          <div
            onClick={() => setFilterStatus(filterStatus === "out" ? "all" : "out")}
            className={`rounded-2xl border p-3.5 cursor-pointer transition ${
              filterStatus === "out"
                ? "border-red-500 bg-red-500/10"
                : "border-[#1e2330] bg-[#0c0e14] hover:border-red-500/50"
            }`}
          >
            <span className="text-[11px] font-bold uppercase text-red-400">Itens Esgotados</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black text-red-400">{stats.outOfStock}</span>
              <XCircle className="h-4 w-4 text-red-400" />
            </div>
          </div>
        </div>

        {/* Barra de Busca e Filtros */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#94a3b8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar item por nome ou código de barras..."
              className="h-10 w-full rounded-xl border border-[#1e2330] bg-[#0c0e14] pl-9 pr-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
            />
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setFilterStatus("all")}
              className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${
                filterStatus === "all"
                  ? "border-[#facc15] bg-[#facc15] text-[#090b10]"
                  : "border-[#1e2330] bg-[#0c0e14] text-[#94a3b8] hover:text-white"
              }`}
            >
              Todos ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus("low")}
              className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${
                filterStatus === "low"
                  ? "border-amber-400 bg-amber-400 text-[#090b10]"
                  : "border-[#1e2330] bg-[#0c0e14] text-amber-400 hover:bg-amber-400/10"
              }`}
            >
              Estoque Baixo ({stats.lowStock})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus("out")}
              className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${
                filterStatus === "out"
                  ? "border-red-500 bg-red-500 text-white"
                  : "border-[#1e2330] bg-[#0c0e14] text-red-400 hover:bg-red-500/10"
              }`}
            >
              Esgotados ({stats.outOfStock})
            </button>
          </div>
        </div>

        {/* Tabela de Estoque */}
        <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#94a3b8]">
              <thead className="bg-[#07090e] border-b border-[#181c28] text-[11px] uppercase font-bold text-[#64748b]">
                <tr>
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Preço Venda</th>
                  <th className="px-4 py-3 text-center">Qtd Atual</th>
                  <th className="px-4 py-3 text-center">Ajuste Rápido</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#181c28]">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      Carregando dados de estoque...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      Nenhum item corresponde aos filtros.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p: any) => {
                    const stock = Number(p.stock_quantity ?? p.estoque_atual ?? 0);
                    const price = Number(p.price || p.preco_venda || 0);
                    const isBusy = adjustingId === String(p.id);

                    return (
                      <tr key={p.id} className="hover:bg-[#121622] transition">
                        <td className="px-4 py-3 font-bold text-white">
                          <span className="truncate max-w-[240px] block">{p.name || p.nome}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-[#181c28] px-2 py-0.5 text-[10px] font-bold text-[#94a3b8] uppercase">
                            {p.category || p.categoria || "Geral"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {stock <= 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-[10px] font-black text-red-400">
                              <XCircle className="h-3 w-3" /> Esgotado
                            </span>
                          ) : stock <= 5 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-black text-amber-400">
                              <AlertTriangle className="h-3 w-3" /> Baixo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-black text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" /> Normal
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-black text-[#facc15]">
                          {brl(price)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="font-black text-sm text-white">{stock} un</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy || stock <= 0}
                              onClick={() =>
                                adjustStockMutation.mutate({
                                  productId: String(p.id),
                                  newQuantity: stock - 1,
                                })
                              }
                              className="h-7 w-7 rounded-lg border border-[#1e2330] bg-[#07090e] grid place-items-center text-muted-foreground hover:text-white hover:border-[#facc15] disabled:opacity-30"
                              title="Subtrair 1"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                adjustStockMutation.mutate({
                                  productId: String(p.id),
                                  newQuantity: stock + 1,
                                })
                              }
                              className="h-7 w-7 rounded-lg border border-[#1e2330] bg-[#07090e] grid place-items-center text-muted-foreground hover:text-[#facc15] hover:border-[#facc15] disabled:opacity-30"
                              title="Adicionar 1"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                adjustStockMutation.mutate({
                                  productId: String(p.id),
                                  newQuantity: stock + 10,
                                })
                              }
                              className="rounded-lg border border-[#1e2330] bg-[#07090e] px-2 h-7 text-[10px] font-black text-[#facc15] hover:bg-[#facc15]/10 hover:border-[#facc15] disabled:opacity-30"
                              title="Adicionar pacote (+10)"
                            >
                              +10
                            </button>
                          </div>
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
