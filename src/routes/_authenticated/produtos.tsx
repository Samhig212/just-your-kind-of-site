import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Package,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle,
  XCircle,
  Barcode,
  Tag,
  DollarSign,
  Boxes,
  Camera,
  Flame,
  Sparkles,
  X,
  Check,
} from "lucide-react";
import { ErpLayout } from "@/components/erp-layout";
import { getProdutos, upsertProdutoBackend, saveProdutoSugestoes } from "@/services/api";
import { listAllProducts, saveProduct, deleteProduct } from "@/lib/pdv.functions";
import {
  getAllProductSuggestionsMap,
  getProductSuggestionIds,
  setProductSuggestionIds,
} from "@/lib/product-suggestions";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PdvPhotoManagerModal } from "@/components/pdv-photo-manager-modal";
import { PromotionsManagerModal } from "@/components/promotions-manager-modal";

export const Route = createFileRoute("/_authenticated/produtos")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Produtos & Preços — PDV Adega Elétrica" }],
  }),
  component: ProdutosPage,
});

function ProdutosPage() {
  const queryClient = useQueryClient();
  const listAllProductsFn = useServerFn(listAllProducts);
  const saveFn = useServerFn(saveProduct);
  const deleteFn = useServerFn(deleteProduct);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todas");
  const [modalOpen, setModalOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [promotionsModalOpen, setPromotionsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);

  // Form states
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("Cervejas");
  const [formPrice, setFormPrice] = useState("");
  const [formCost, setFormCost] = useState("");
  const [formStock, setFormStock] = useState("");
  const [formBarcode, setFormBarcode] = useState("");
  const [formSuggestions, setFormSuggestions] = useState<string[]>([]);
  const [suggestionSearch, setSuggestionSearch] = useState("");
  const [suggestionsMap, setSuggestionsMap] = useState(() => getAllProductSuggestionsMap());

  const { data: rawProducts = [], isLoading } = useQuery({
    queryKey: ["produtos-erp"],
    queryFn: async () => {
      try {
        const mysqlProds = await getProdutos();
        if (Array.isArray(mysqlProds) && mysqlProds.length > 0) return mysqlProds;
      } catch (e) {
        console.warn("Backend offline, usando catálogo local:", e);
      }
      try {
        const localProds = await listAllProductsFn();
        return Array.isArray(localProds) ? localProds : [];
      } catch (err) {
        console.warn("Erro ao listar produtos:", err);
        return [];
      }
    },
  });

  const products = useMemo(() => (Array.isArray(rawProducts) ? rawProducts : []), [rawProducts]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p: any) => {
      if (p.category || p.categoria) set.add(p.category || p.categoria);
    });
    return ["Todas", ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p: any) => {
      const name = (p.name || p.nome || "").toLowerCase();
      const cat = p.category || p.categoria || "";
      const matchesSearch = name.includes(search.toLowerCase()) || (p.codigo_barras || "").includes(search);
      const matchesCat = selectedCategory === "Todas" || cat === selectedCategory;
      return matchesSearch && matchesCat;
    });
  }, [products, search, selectedCategory]);

  const openNewModal = () => {
    setEditingProduct(null);
    setFormName("");
    setFormCategory(categories[1] || "Cervejas");
    setFormPrice("");
    setFormCost("");
    setFormStock("0");
    setFormBarcode("");
    setFormSuggestions([]);
    setSuggestionSearch("");
    setModalOpen(true);
  };

  const openEditModal = (p: any) => {
    setEditingProduct(p);
    setFormName(p.name || p.nome || "");
    setFormCategory(p.category || p.categoria || "Cervejas");
    setFormPrice(String(p.price || p.preco_venda || ""));
    setFormCost(String(p.custo_compra || ""));
    setFormStock(String(p.stock_quantity ?? p.estoque_atual ?? 0));
    setFormBarcode(p.codigo_barras || "");
    setFormSuggestions(getProductSuggestionIds(String(p.id), p.sugestoes_ids));
    setSuggestionSearch("");
    setModalOpen(true);
  };

  const toggleSuggestionId = (id: string) => {
    setFormSuggestions((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const suggestionCandidates = useMemo(() => {
    const currentId = editingProduct ? String(editingProduct.id) : null;
    const term = suggestionSearch.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return products
      .filter((p: any) => {
        if (currentId && String(p.id) === currentId) return false;
        if (!term) return true;
        const text = `${p.name || p.nome || ""} ${p.category || p.categoria || ""}`
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        return text.includes(term);
      })
      .sort((a: any, b: any) => {
        const aSel = formSuggestions.includes(String(a.id)) ? 0 : 1;
        const bSel = formSuggestions.includes(String(b.id)) ? 0 : 1;
        if (aSel !== bSel) return aSel - bSel;
        const aStock = Number(a.stock_quantity ?? a.estoque_atual ?? 0) > 0 ? 0 : 1;
        const bStock = Number(b.stock_quantity ?? b.estoque_atual ?? 0) > 0 ? 0 : 1;
        return aStock - bStock;
      });
  }, [products, editingProduct, suggestionSearch, formSuggestions]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!formName.trim()) throw new Error("Nome é obrigatório");
      const priceNum = parseFloat(formPrice.replace(",", "."));
      if (isNaN(priceNum) || priceNum <= 0) throw new Error("Preço de venda inválido");
      const stockNum = parseInt(formStock || "0", 10);
      const costNum = formCost.trim() ? parseFloat(formCost.replace(",", ".")) : null;

      const numericSuggestions = formSuggestions
        .map((id) => Number(id))
        .filter((n) => Number.isInteger(n) && n > 0);

      let savedBackendId: number | null = null;
      const isEditingNumeric = editingProduct && /^\d+$/.test(String(editingProduct.id));

      // 1. Tenta salvar no MySQL (API Flask) com as sugestões vinculadas
      try {
        const backendPayload: Parameters<typeof upsertProdutoBackend>[0] = {
          nome: formName.trim(),
          categoria: formCategory.trim() || "Geral",
          preco_venda: priceNum,
          custo_compra: costNum !== null && !isNaN(costNum) ? costNum : null,
          estoque_atual: isNaN(stockNum) ? 0 : Math.max(0, stockNum),
          codigo_barras: formBarcode.trim() || null,
          ativo: true,
          sugestoes_ids: numericSuggestions,
        };
        if (isEditingNumeric) {
          backendPayload.id = Number(editingProduct.id);
        }
        const res = await upsertProdutoBackend(backendPayload);
        savedBackendId = res.produto.id;
        if (isEditingNumeric) {
          await saveProdutoSugestoes(savedBackendId, numericSuggestions).catch(() => null);
        }
      } catch (backendErr) {
        console.warn("API Flask offline ao salvar produto; continuando com Supabase/local:", backendErr);
      }

      // 2. Tenta salvar no Supabase se for UUID ou novo produto sem backend
      const isEditingUuid =
        editingProduct?.id &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(editingProduct.id));

      if (!savedBackendId || isEditingUuid) {
        try {
          await saveFn({
            data: {
              id: isEditingUuid ? String(editingProduct.id) : undefined,
              name: formName.trim(),
              description: "",
              price: priceNum,
              category: formCategory.trim() || "Geral",
              active: true,
              stockQuantity: isNaN(stockNum) ? undefined : Math.max(0, stockNum),
            },
          });
        } catch (supaErr) {
          if (!savedBackendId) throw supaErr;
        }
      }

      // 3. Persiste vínculo de sugestões no armazenamento compartilhado para sincronia imediata
      const targetId = savedBackendId ? String(savedBackendId) : editingProduct?.id ? String(editingProduct.id) : null;
      if (targetId) {
        setProductSuggestionIds(targetId, formSuggestions);
        setSuggestionsMap(getAllProductSuggestionsMap());
      }
    },
    onSuccess: () => {
      toast.success(editingProduct ? "Produto e sugestões atualizados!" : "Produto cadastrado com sucesso!");
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["produtos-erp"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err: any) => toast.error(err.message || "Erro ao salvar produto"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!confirm("Tem certeza que deseja excluir este produto?")) return;
      await deleteFn({ data: { id } });
    },
    onSuccess: () => {
      toast.success("Produto removido com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["produtos-erp"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err: any) => toast.error(err.message || "Erro ao excluir"),
  });

  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <ErpLayout>
      <div className="space-y-4 max-w-7xl mx-auto">
        {/* Cabeçalho do Módulo */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0c0e14] border border-[#1e2330] rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black text-white">Produtos & Preços</h1>
              <p className="text-xs text-[#94a3b8]">Cadastre, edite categorias, preços de venda e custos</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPhotoModalOpen(true)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#1e2330] bg-[#111622] hover:border-[#facc15] px-3 py-2 text-xs font-bold text-white transition shadow-sm"
            >
              <Camera className="h-3.5 w-3.5 text-[#facc15]" />
              <span>Ajustar Fotos</span>
            </button>
            <button
              type="button"
              onClick={() => setPromotionsModalOpen(true)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#1e2330] bg-[#111622] hover:border-rose-500 px-3 py-2 text-xs font-bold text-white transition shadow-sm"
            >
              <Flame className="h-3.5 w-3.5 text-rose-400" />
              <span>Promoções do Site</span>
            </button>
            <button
              type="button"
              onClick={openNewModal}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#facc15] hover:bg-amber-300 px-4 py-2 text-xs font-black text-[#090b10] shadow-[0_4px_16px_rgba(250,204,21,0.25)] transition"
            >
              <Plus className="h-4 w-4" />
              <span>Novo Produto</span>
            </button>
          </div>
        </div>

        {/* Filtros e Busca */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#94a3b8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome ou código de barras..."
              className="h-10 w-full rounded-xl border border-[#1e2330] bg-[#0c0e14] pl-9 pr-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCategory(c)}
                className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold border transition ${
                  selectedCategory === c
                    ? "border-[#facc15] bg-[#facc15] text-[#090b10]"
                    : "border-[#1e2330] bg-[#0c0e14] text-[#94a3b8] hover:text-white"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Tabela de Produtos */}
        <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#94a3b8]">
              <thead className="bg-[#07090e] border-b border-[#181c28] text-[11px] uppercase font-bold text-[#64748b]">
                <tr>
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Cód. Barras</th>
                  <th className="px-4 py-3 text-right">Preço Venda</th>
                  <th className="px-4 py-3 text-right">Estoque</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#181c28]">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      Carregando catálogo...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      Nenhum produto encontrado.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p: any) => {
                    const price = Number(p.price || p.preco_venda || 0);
                    const stock = Number(p.stock_quantity ?? p.estoque_atual ?? 0);
                    const active = p.active ?? p.ativo ?? true;
                    const linkedIds = suggestionsMap[String(p.id)] ?? (Array.isArray(p.sugestoes_ids) ? p.sugestoes_ids.map(String) : []);

                    return (
                      <tr key={p.id} className="hover:bg-[#121622] transition">
                        <td className="px-4 py-3 font-bold text-white">
                          <div className="flex items-center gap-2">
                            <Package className="h-4 w-4 text-[#facc15] shrink-0" />
                            <div className="min-w-0">
                              <span className="block truncate max-w-[220px]">{p.name || p.nome}</span>
                              {linkedIds.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300/90 mt-0.5">
                                  <Sparkles className="h-2.5 w-2.5" />
                                  {linkedIds.length} {linkedIds.length === 1 ? "sugestão vinculada" : "sugestões vinculadas"}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-[#181c28] px-2 py-0.5 text-[10px] font-bold text-[#94a3b8] uppercase">
                            {p.category || p.categoria || "Geral"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          {p.codigo_barras || "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-black text-[#facc15]">
                          {brl(price)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-white">
                          <span className={stock <= 5 ? "text-amber-400" : ""}>
                            {stock} un
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {active ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                              <CheckCircle className="h-3 w-3" /> Ativo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400">
                              <XCircle className="h-3 w-3" /> Inativo
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="h-7 w-7 rounded-lg border border-[#1e2330] bg-[#07090e] grid place-items-center text-[#94a3b8] hover:text-[#facc15] hover:border-[#facc15] transition"
                              title="Editar"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteMutation.mutate(String(p.id))}
                              className="h-7 w-7 rounded-lg border border-red-500/20 bg-red-950/20 grid place-items-center text-red-400 hover:text-red-300 hover:border-red-500/40 transition"
                              title="Excluir"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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

      {/* Modal de Cadastro / Edição */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border-[#1e2330] bg-[#0c0e14] text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <Package className="h-5 w-5 text-[#facc15]" />
              {editingProduct ? "Editar Produto" : "Novo Produto"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                Nome do Produto *
              </label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Cerveja Heineken 350ml"
                className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                  Categoria
                </label>
                <input
                  type="text"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  placeholder="Ex: Cervejas"
                  className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                  Código de Barras
                </label>
                <input
                  type="text"
                  value={formBarcode}
                  onChange={(e) => setFormBarcode(e.target.value)}
                  placeholder="Ex: 789123456789"
                  className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                  Preço Venda (R$) *
                </label>
                <input
                  type="text"
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  placeholder="0,00"
                  className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none font-bold text-[#facc15]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                  Custo (R$)
                </label>
                <input
                  type="text"
                  value={formCost}
                  onChange={(e) => setFormCost(e.target.value)}
                  placeholder="0,00"
                  className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                  Estoque (un)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formStock}
                  onChange={(e) => setFormStock(e.target.value)}
                  placeholder="0"
                  className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
                />
              </div>
            </div>

            {/* Seletor de Produtos Sugeridos (Cross-sell no PDV e Site) */}
            <div className="pt-2 border-t border-[#1e2330] space-y-2">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#facc15] uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
                  Produtos Sugeridos (Combina com este item)
                </label>
                <span className="text-[10px] text-[#94a3b8]">
                  {formSuggestions.length} selecionado(s)
                </span>
              </div>
              <p className="text-[11px] text-[#94a3b8]">
                Escolha itens que aparecem como sugestão no PDV e no carrinho quando o cliente escolher este produto (ex: Cerveja → Salgadinho, Gelo).
              </p>

              {/* Chips dos selecionados */}
              {formSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {formSuggestions.map((sid) => {
                    const prod: any = products.find((item: any) => String(item.id) === sid);
                    if (!prod) return null;
                    return (
                      <span
                        key={sid}
                        className="inline-flex items-center gap-1 rounded-full border border-[#facc15]/40 bg-[#facc15]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#facc15]"
                      >
                        <span className="truncate max-w-[140px]">{prod.name || prod.nome}</span>
                        <button
                          type="button"
                          onClick={() => toggleSuggestionId(sid)}
                          className="hover:text-white"
                          aria-label="Remover sugestão"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Busca instantânea de sugestões */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#64748b]" />
                <input
                  type="text"
                  value={suggestionSearch}
                  onChange={(e) => setSuggestionSearch(e.target.value)}
                  placeholder="Filtrar produtos para sugerir (ex: salgadinho, gelo, energético)..."
                  className="h-8 w-full rounded-xl border border-[#1e2330] bg-[#07090e] pl-8 pr-7 text-[11px] text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
                />
                {suggestionSearch && (
                  <button
                    type="button"
                    onClick={() => setSuggestionSearch("")}
                    className="absolute right-2.5 top-2 text-[#64748b] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Lista selecionável */}
              <div className="max-h-40 overflow-y-auto rounded-xl border border-[#1e2330] bg-[#07090e] divide-y divide-[#141824]">
                {suggestionCandidates.length === 0 ? (
                  <p className="p-3 text-center text-[11px] text-[#64748b]">
                    Nenhum produto encontrado.
                  </p>
                ) : (
                  suggestionCandidates.slice(0, 40).map((cand: any) => {
                    const cid = String(cand.id);
                    const selected = formSuggestions.includes(cid);
                    const candStock = Number(cand.stock_quantity ?? cand.estoque_atual ?? 0);
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => toggleSuggestionId(cid)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-[11px] transition ${
                          selected
                            ? "bg-[#facc15]/10 text-white"
                            : "text-[#cbd5e1] hover:bg-[#121622]"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                              selected
                                ? "border-[#facc15] bg-[#facc15] text-[#090b10]"
                                : "border-[#334155] bg-transparent"
                            }`}
                          >
                            {selected && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                          <div className="min-w-0">
                            <span className="block truncate font-bold">
                              {cand.name || cand.nome}
                            </span>
                            <span className="text-[10px] text-[#64748b]">
                              {cand.category || cand.categoria || "Geral"} · Estoque: {candStock} un
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 font-bold text-[#facc15]">
                          {brl(Number(cand.price || cand.preco_venda || 0))}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              className="border-[#1e2330] bg-transparent text-[#94a3b8] hover:text-white"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              className="bg-[#facc15] text-[#090b10] hover:bg-amber-300 font-bold"
            >
              {saveMutation.isPending ? "Salvando..." : "Salvar Produto"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Ajustar Fotos */}
      <PdvPhotoManagerModal
        open={photoModalOpen}
        onOpenChange={setPhotoModalOpen}
        products={products.map((p) => ({
          id: String(p.id),
          name: p.name || "",
          category: p.category || "Geral",
          price: Number(p.price || 0),
          image_url: p.image_url ?? null,
          description: p.description || "",
        }))}
      />

      {/* Modal de Promoções do Site */}
      <PromotionsManagerModal
        open={promotionsModalOpen}
        onOpenChange={setPromotionsModalOpen}
        products={products.map((p) => ({
          id: String(p.id),
          name: p.name || "",
          category: p.category || "Geral",
          price: Number(p.price || 0),
          image_url: p.image_url ?? null,
          description: p.description || "",
        }))}
      />
    </ErpLayout>
  );
}

