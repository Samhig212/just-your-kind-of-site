import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Beer,
  Wine,
  GlassWater,
  Snowflake,
  Zap,
  Plus,
  Minus,
  LogOut,
  Package,
  Banknote,
  QrCode,
  CreditCard,
  X,
  Boxes,
  Calendar,
  Search,
  RotateCcw,
  ShoppingBag,
  Trash2,
  Clock,
  Bike,
  Store,
  CheckCircle2,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoveHorizontal,
  RefreshCw,
  MapPin,
  Save,
  ExternalLink,
  Sparkles,
  Check,
  Ban,
  FileText,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { ProductPhoto } from "@/components/product-photo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  createSale,
  listProducts,
  listTodaySales,
  listSalesAgenda,
  updateProductStock,
  resetAllStockTo100,
  listShippingRates,
  saveShippingRates,
  deleteShippingRate,
  updatePrices,
  DEFAULT_SHIPPING_RATES,
  type ShippingRate,
} from "@/lib/pdv.functions";
import { setOrderStatus } from "@/lib/store.functions";
import { WHATSAPP_PHONE } from "@/lib/cart";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  getProdutos,
  createVenda,
  type ClienteBackend,
  type VendaPayload,
} from "@/services/api";
import { PdvCustomerSelector } from "@/components/pdv-customer-selector";
import { PdvClientReportModal } from "@/components/pdv-client-report-modal";

type Payment = "Dinheiro" | "Pix" | "Cartão de crédito" | "Cartão de débito";

const payments: { name: Payment; icon: typeof Banknote }[] = [
  { name: "Dinheiro", icon: Banknote },
  { name: "Pix", icon: QrCode },
  { name: "Cartão de crédito", icon: CreditCard },
  { name: "Cartão de débito", icon: CreditCard },
];

const catIcons: Record<string, typeof Beer> = {
  Cervejas: Beer,
  Destilados: GlassWater,
  Vinhos: Wine,
  Energéticos: Zap,
  "Sem álcool": GlassWater,
  Gelo: Snowflake,
};

const productsQ = queryOptions({
  queryKey: ["products"],
  queryFn: async () => {
    try {
      // 1. Carrega produtos e estoque em tempo real do MySQL (Backend Flask)
      const mysqlProducts = await getProdutos();
      if (mysqlProducts && mysqlProducts.length > 0) {
        return mysqlProducts.map((p) => ({
          ...p,
          id: String(p.id),
          name: p.nome || p.name || "",
          category: p.categoria || p.category || "Geral",
          price: Number(p.preco_venda ?? p.price ?? 0),
          stock_quantity: Number(p.estoque_atual ?? p.stock_quantity ?? 0),
          description: p.descricao || p.description || "",
          image_url: p.imagem_url || p.image_url || "",
        }));
      }
    } catch (err) {
      console.warn("API Flask offline ou iniciando. Usando catálogo de contingência:", err);
    }
    return listProducts();
  },
  staleTime: 5000,
  refetchInterval: 10000,
});

const todaySalesQ = queryOptions({
  queryKey: ["todaySales"],
  queryFn: () => listTodaySales(),
  refetchInterval: 5000,
  staleTime: 0,
});

const shippingRatesQ = queryOptions({
  queryKey: ["shippingRates"],
  queryFn: () => listShippingRates(),
  staleTime: 15000,
});

export const Route = createFileRoute("/_authenticated/pdv")({
  head: () => ({
    meta: [
      { title: "Caixa (PDV) — Willian Adega Elétrica" },
      { name: "description", content: "Registro de vendas do caixa da Willian Adega Elétrica." },
      { property: "og:title", content: "Caixa (PDV) — Willian Adega Elétrica" },
      {
        property: "og:description",
        content: "Registro de vendas no caixa da Willian Adega Elétrica.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(productsQ),
      context.queryClient.ensureQueryData(todaySalesQ),
      context.queryClient.ensureQueryData(shippingRatesQ),
    ]),
  component: Pdv,
});

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function Pdv() {
  const navigate = useNavigate();
  const createSaleFn = useServerFn(createSale);
  const queryClient = useQueryClient();
  const { data: products = [] } = useQuery(productsQ);
  const { data: sales = [] } = useQuery(todaySalesQ);
  const { data: shippingRates = DEFAULT_SHIPPING_RATES } = useQuery(shippingRatesQ);

  const [cat, setCat] = useState<string | "Todos">("Todos");
  const [customerName, setCustomerName] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<ClienteBackend | null>(null);
  const [customerObservation, setCustomerObservation] = useState("");
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportClient, setReportClient] = useState<ClienteBackend | null>(null);

  const [cart, setCart] = useState<Record<string, number>>({});
  const [selectedFreightId, setSelectedFreightId] = useState<string | null>(null);
  const [payment, setPayment] = useState<Payment>("Dinheiro");
  const [cashReceived, setCashReceived] = useState<string>("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [requestKey, setRequestKey] = useState<string | null>(null);

  // Modals state in top bar task menu
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [agendaModalOpen, setAgendaModalOpen] = useState(false);
  const [freightModalOpen, setFreightModalOpen] = useState(false);
  const [productsModalOpen, setProductsModalOpen] = useState(false);

  // Category horizontal drag/scroll state
  const catScrollRef = useRef<HTMLDivElement | null>(null);
  const isDraggingCat = useRef(false);
  const dragStartX = useRef(0);
  const dragScrollLeft = useRef(0);
  const [catScrollProgress, setCatScrollProgress] = useState(0);
  const [catCanScroll, setCatCanScroll] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))),
    [products],
  );

  const updateCatScrollMetrics = () => {
    const el = catScrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCatCanScroll(maxScroll > 8);
    setCatScrollProgress(maxScroll > 0 ? Math.round((el.scrollLeft / maxScroll) * 100) : 0);
  };

  useEffect(() => {
    updateCatScrollMetrics();
    window.addEventListener("resize", updateCatScrollMetrics);
    return () => window.removeEventListener("resize", updateCatScrollMetrics);
  }, [categories.length]);

  const scrollCategoriesBy = (delta: number) => {
    const el = catScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleCatRangeChange = (val: number) => {
    const el = catScrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    el.scrollLeft = (val / 100) * maxScroll;
    setCatScrollProgress(val);
  };

  // Filter products by category
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      return cat === "Todos" || p.category === cat;
    });
  }, [products, cat]);

  const items = useMemo(
    () =>
      products
        .filter((p) => cart[p.id])
        .map((p) => ({
          ...p,
          qty: cart[p.id] ?? 0,
          stock: p.stock_quantity ?? 100,
        })),
    [cart, products],
  );

  const selectedFreight = useMemo(
    () => shippingRates.find((r) => r.id === selectedFreightId) ?? null,
    [shippingRates, selectedFreightId],
  );

  const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const freightFee = selectedFreight ? selectedFreight.price : 0;
  const total = itemsTotal + freightFee;
  const count = items.reduce((s, i) => s + i.qty, 0);
  const dayTotal = sales.reduce((s, x) => s + Number(x.total || 0), 0);
  const pendingSiteOrdersCount = sales.filter(
    (s) => s.source === "site" && s.status === "pending",
  ).length;

  // Stock statistics
  const lowStockCount = useMemo(
    () => products.filter((p) => (p.stock_quantity ?? 100) <= 10).length,
    [products],
  );

  const change = (id: string, d: number) => {
    setRequestKey(null);
    setCart((c) => {
      const product = products.find((p) => p.id === id);
      const stock = product ? (product.stock_quantity ?? 100) : 100;
      const currentQty = c[id] ?? 0;
      const newQty = currentQty + d;

      if (d > 0 && newQty > stock) {
        toast.error(`Estoque máximo disponível: ${stock} unidades.`);
        return c;
      }

      const n = { ...c };
      if (newQty <= 0) delete n[id];
      else n[id] = newQty;
      return n;
    });
  };

  const resetSaleEnvironment = () => {
    setCart({});
    setSelectedFreightId(null);
    setRequestKey(null);
    setPayment("Dinheiro");
    setCashReceived("");
    setCustomerName("");
    setSelectedCustomer(null);
    setCustomerObservation("");
    setCheckoutOpen(false);
  };

  const handleShareWhatsAppComanda = () => {
    if (items.length === 0) {
      toast.error("Adicione itens à comanda primeiro.");
      return;
    }
    const now = new Date().toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const itemsText = items
      .map(
        (i) =>
          `• ${i.qty}x ${i.name}${i.description ? ` (${i.description})` : ""} - ${brl(
            i.price * i.qty,
          )}`,
      )
      .join("\n");
    const freightText = selectedFreight
      ? `\n• 🛵 Taxa de Entrega (${selectedFreight.name}): ${brl(selectedFreight.price)}`
      : "";

    const clientDisplay = selectedCustomer
      ? `${selectedCustomer.nome}${selectedCustomer.telefone ? ` (${selectedCustomer.telefone})` : ""}`
      : customerObservation.trim() || customerName.trim();

    const lines = [
      `⚡ *WILLIAN ADEGA ELÉTRICA* ⚡`,
      `📋 *Comanda de Balcão / Caixa*`,
      `🕒 *Data/Hora:* ${now}`,
      `────────────────────────`,
      `🛒 *ITENS DA COMANDA:*`,
      itemsText + freightText,
      `────────────────────────`,
      `💰 *Subtotal:* ${brl(itemsTotal)}`,
      ...(selectedFreight ? [`🛵 *Taxa de Entrega:* ${brl(selectedFreight.price)}`] : []),
      `⭐ *TOTAL A PAGAR:* ${brl(total)}`,
      `💳 *Forma de Pagamento:* ${payment}${payment === "Dinheiro" && Number(cashReceived) > total
        ? ` (Pago: ${brl(Number(cashReceived))} · Troco: ${brl(Number(cashReceived) - total)})`
        : ""
      }`,
      `────────────────────────`,
      selectedFreight
        ? `🛵 *Modo:* Entrega em Domicílio (${selectedFreight.name})`
        : `🏪 *Modo:* Venda Balcão / Retirada`,
      ...(clientDisplay ? [`👤 *Cliente / Obs:* ${clientDisplay}`] : []),
      `────────────────────────`,
      `_Agradecemos a preferência! Volte sempre!_`,
    ];

    const msg = lines.join("\n");
    window.open(`https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const finalize = useMutation({
    mutationFn: async () => {
      const mapPayment = (p: Payment): string => {
        switch (p) {
          case "Dinheiro":
            return "dinheiro";
          case "Pix":
            return "pix";
          case "Cartão de débito":
            return "debito";
          case "Cartão de crédito":
            return "credito";
          default:
            return "dinheiro";
        }
      };

      const saleItems = items.map((i) => ({
        produto_id: Number(i.id),
        quantidade: i.qty,
        preco_unitario: Number(i.price),
      }));

      // 1. Tenta registrar via transação atômica ACID no MySQL (Back-end Flask)
      try {
        const payload: VendaPayload = {
          cliente_id: selectedCustomer ? selectedCustomer.id : null,
          tipo_venda: selectedFreight ? "site_retirada" : "balcao_pdv",
          forma_pagamento: mapPayment(payment),
          subtotal: itemsTotal,
          taxa_entrega: freightFee,
          total: total,
          itens: saleItems,
        };
        const res = await createVenda(payload);
        return { total: res.valor_total, id: res.venda_id, source: "mysql" };
      } catch (apiErr: any) {
        // Se for erro de estoque ou regra de negócio, propaga para alertar o operador imediatamente
        if (apiErr.status === 400 || apiErr.message?.includes("insuficiente")) {
          throw apiErr;
        }

        console.warn("API Flask não respondeu. Utilizando fallback local:", apiErr);

        // Fallback local caso o servidor backend não esteja ativo
        const key = requestKey ?? crypto.randomUUID();
        setRequestKey(key);
        const fallbackItems = items.map((i) => ({ productId: String(i.id), quantity: i.qty }));
        const isValidUuid =
          selectedFreight?.id &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            selectedFreight.id,
          );
        if (selectedFreight && isValidUuid) {
          fallbackItems.push({ productId: selectedFreight.id, quantity: 1 });
        }
        const sale = await createSaleFn({
          data: {
            items: fallbackItems,
            paymentMethod: payment,
            requestKey: key,
          },
        });
        return { total: sale.total, id: sale.id, source: "fallback" };
      }
    },
    onSuccess: (sale) => {
      toast.success(
        `Venda #${sale.id} registrada com sucesso! Total: ${brl(sale.total)}. Estoque atualizado!`,
      );
      resetSaleEnvironment();
      queryClient.invalidateQueries({ queryKey: ["todaySales"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["salesAgenda"] });
      queryClient.invalidateQueries({ queryKey: ["allProducts"] });
    },
    onError: (e: any) => toast.error(e.message || "Não foi possível registrar a venda."),
  });

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const chips: { name: string; icon: typeof Beer }[] = [
    { name: "Todos", icon: Zap },
    ...categories.map((c) => ({ name: c, icon: catIcons[c] ?? GlassWater })),
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* ============================================================ */}
      {/* BARRA FIXA SUPERIOR MODERNA COM MENU ESTILO FILTRO           */}
      {/* ============================================================ */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl shadow-sm">
        <div className="mx-auto flex max-w-[1700px] items-center justify-between px-4 py-2.5 sm:px-6">
          {/* Logo & Marca do Caixa */}
          <div className="flex items-center gap-3 select-none">
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl border-2 border-primary bg-bolt font-display text-base text-foreground shadow-glow">
                W
              </span>
              <div className="leading-tight">
                <span className="font-display text-sm font-extrabold tracking-tight sm:text-base">
                  PDV <span className="text-electric">ADEGA ELÉTRICA</span>
                </span>
                <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider flex items-center gap-1">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Caixa Online
                </p>
              </div>
            </div>
          </div>

          {/* Ações Rápidas + Menu Estilo Filtro de Tarefas */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Resumo Rápido de Vendas do Dia (1-click para abrir Agenda & Vendas) */}
            <button
              type="button"
              onClick={() => setAgendaModalOpen(true)}
              className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-card/85 px-3 py-1.5 text-xs transition hover:border-primary shadow-sm hover:shadow-glow"
              title="Abrir Vendas do Dia e Agenda do Ano"
            >
              <div className="grid h-7 w-7 place-items-center rounded-lg bg-primary/15 text-primary">
                <Calendar className="h-4 w-4" />
              </div>
              <div className="text-left leading-tight">
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                  Vendas do Dia
                </span>
                <span className="text-xs sm:text-sm font-black text-primary">{brl(dayTotal)}</span>
              </div>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-extrabold text-foreground">
                {sales.length}
              </span>
              {pendingSiteOrdersCount > 0 && (
                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-black animate-pulse">
                  {pendingSiteOrdersCount} novo(s)
                </span>
              )}
            </button>

            {/* MENU ESTILO FILTRO COM TODAS AS TAREFAS DA BARRA FIXA */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-xl border-2 border-primary/80 bg-electric px-3.5 py-2 text-xs sm:text-sm font-extrabold text-primary-foreground shadow-glow transition hover:opacity-95"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>Menu & Tarefas</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                onCloseAutoFocus={(e) => e.preventDefault()}
                className="w-64 rounded-2xl border-border/80 bg-card/95 p-2 shadow-xl backdrop-blur-xl"
              >
                <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
                  Tarefas e Filtros do PDV
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onSelect={() => setProductsModalOpen(true)}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Package className="h-4 w-4 text-primary" />
                    Produtos e Preços
                  </span>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                    {products.length} itens
                  </span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onSelect={() => setFreightModalOpen(true)}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Bike className="h-4 w-4 text-primary" />
                    Frete por Região
                  </span>
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-extrabold text-primary">
                    {shippingRates.length} regiões
                  </span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onSelect={() => setStockModalOpen(true)}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Boxes className="h-4 w-4 text-primary" />
                    Controle de Estoque
                  </span>
                  {lowStockCount > 0 ? (
                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-500">
                      {lowStockCount} alertas
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-500">
                      100% OK
                    </span>
                  )}
                </DropdownMenuItem>

                <DropdownMenuItem
                  onSelect={() => setAgendaModalOpen(true)}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Calendar className="h-4 w-4 text-primary" />
                    Vendas & Agenda do Ano
                  </span>
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-extrabold text-primary">
                    {brl(dayTotal)}
                  </span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onSelect={() => {
                    setReportClient(selectedCustomer);
                    setReportModalOpen(true);
                  }}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-primary" />
                    Relatório Mensal por Cliente
                  </span>
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-extrabold text-primary">
                    MySQL
                  </span>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onSelect={() => navigate({ to: "/admin" })}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <ExternalLink className="h-4 w-4 text-muted-foreground" />
                    Painel Completo de Cadastros
                  </span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onSelect={() => navigate({ to: "/" })}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Store className="h-4 w-4 text-muted-foreground" />
                    Ver Site Principal
                  </span>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onSelect={signOut}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-destructive focus:text-destructive cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Sair do Caixa
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* ============================================================ */}
      {/* CORPO DO PDV: CATÁLOGO MODERNO (ESQUERDA) + COMANDA (DIREITA)*/}
      {/* ============================================================ */}
      <div className="mx-auto flex-1 w-full max-w-[1700px] px-4 py-4 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-[1fr_400px] xl:grid-cols-[1fr_440px]">
          {/* Coluna Esquerda: Categorias Arrastáveis e Grid de Produtos */}
          <div className="flex flex-col min-w-0">
            {/* Categorias com elemento arrastável e botões laterais */}
            <div className="rounded-2xl border border-border/70 bg-card/80 p-3 shadow-sm backdrop-blur-sm space-y-2">
              <div className="relative flex items-center gap-1.5">
                <div className="relative flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollCategoriesBy(-240)}
                    aria-label="Rolar categorias para a esquerda"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border/70 bg-background text-muted-foreground transition hover:border-primary hover:text-primary"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <div
                    ref={catScrollRef}
                    onScroll={updateCatScrollMetrics}
                    onMouseDown={(e) => {
                      const el = catScrollRef.current;
                      if (!el) return;
                      isDraggingCat.current = true;
                      dragStartX.current = e.pageX - el.offsetLeft;
                      dragScrollLeft.current = el.scrollLeft;
                    }}
                    onMouseLeave={() => {
                      isDraggingCat.current = false;
                    }}
                    onMouseUp={() => {
                      isDraggingCat.current = false;
                    }}
                    onMouseMove={(e) => {
                      if (!isDraggingCat.current || !catScrollRef.current) return;
                      e.preventDefault();
                      const x = e.pageX - catScrollRef.current.offsetLeft;
                      const walk = (x - dragStartX.current) * 1.5;
                      catScrollRef.current.scrollLeft = dragScrollLeft.current - walk;
                    }}
                    className="flex flex-1 gap-1.5 overflow-x-auto py-0.5 cursor-grab active:cursor-grabbing select-none no-scrollbar"
                  >
                    {chips.map(({ name, icon: Icon }) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setCat(name)}
                        className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${cat === name
                            ? "border-primary bg-electric text-primary-foreground shadow-sm"
                            : "border-border/70 bg-background/80 text-muted-foreground hover:border-primary hover:text-foreground"
                          }`}
                      >
                        <Icon className="h-3.5 w-3.5" /> {name}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => scrollCategoriesBy(240)}
                    aria-label="Rolar categorias para a direita"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border/70 bg-background text-muted-foreground transition hover:border-primary hover:text-primary"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Barra deslizante para arrastar categorias */}
                {catCanScroll && (
                  <div className="flex items-center gap-2.5 px-1">
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground shrink-0">
                      <MoveHorizontal className="h-3 w-3 text-primary" />
                      Arraste as categorias:
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={catScrollProgress}
                      onChange={(e) => handleCatRangeChange(Number(e.target.value))}
                      aria-label="Arrastar lista de categorias do PDV"
                      className="h-1.5 w-full max-w-xs cursor-ew-resize appearance-none rounded-full bg-secondary accent-primary"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Grid de Produtos Moderno no PDV */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
              {filteredProducts.map((p) => {
                const q = cart[p.id] ?? 0;
                const stock = p.stock_quantity ?? 100;
                const isOutOfStock = stock <= 0;

                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      if (!isOutOfStock) change(p.id, 1);
                    }}
                    className={`group relative flex flex-col rounded-2xl border p-2.5 transition-all duration-200 select-none ${isOutOfStock
                        ? "bg-card/40 border-border/50 opacity-55 cursor-not-allowed"
                        : "bg-card/90 border-border/70 hover:border-primary/80 cursor-pointer hover:-translate-y-0.5 hover:shadow-lg"
                      } ${q > 0
                        ? "border-primary ring-2 ring-primary/30 bg-primary/5 shadow-glow"
                        : ""
                      }`}
                  >
                    {/* Badge de Estoque no PDV */}
                    <div className="absolute top-2.5 left-2.5 z-10 flex gap-1">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold backdrop-blur-md shadow-sm ${isOutOfStock
                            ? "bg-destructive text-destructive-foreground"
                            : stock <= 10
                              ? "bg-amber-500 text-black"
                              : "bg-background/85 text-foreground border border-border/80"
                          }`}
                      >
                        {isOutOfStock ? "Esgotado" : `${stock} un`}
                      </span>
                    </div>

                    {q > 0 && (
                      <div className="absolute top-2.5 right-2.5 z-10">
                        <span className="grid h-6 min-w-6 place-items-center rounded-full bg-electric px-1.5 text-[11px] font-black text-primary-foreground shadow-sm">
                          {q}x
                        </span>
                      </div>
                    )}

                    {/* Foto Compacta do Produto */}
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-background">
                      <ProductPhoto
                        url={p.image_url ?? null}
                        name={p.name}
                        className={`w-full h-full object-cover transition duration-300 group-hover:scale-105 ${isOutOfStock ? "grayscale" : ""
                          }`}
                      />
                    </div>

                    {/* Dados do Produto */}
                    <div className="mt-2.5 flex-1 flex flex-col justify-between">
                      <div>
                        <h4
                          className="font-bold text-xs sm:text-sm line-clamp-1 text-foreground"
                          title={p.name}
                        >
                          {p.name}
                        </h4>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                          {p.category}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between pt-1.5 border-t border-border/50">
                        <span className="text-sm font-black text-primary">{brl(p.price)}</span>

                        {isOutOfStock ? (
                          <span className="text-[10px] font-bold text-destructive">Zerado</span>
                        ) : q === 0 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              change(p.id, 1);
                            }}
                            className="grid h-7 w-7 place-items-center rounded-lg bg-electric text-primary-foreground shadow-sm hover:scale-105 transition"
                            aria-label={`Adicionar ${p.name}`}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        ) : (
                          <div
                            className="flex items-center gap-1 rounded-lg bg-secondary px-1 py-0.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => change(p.id, -1)}
                              className="grid h-6 w-6 place-items-center text-muted-foreground hover:text-foreground"
                              aria-label="Remover"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-4 text-center text-xs font-bold text-primary">
                              {q}
                            </span>
                            <button
                              type="button"
                              onClick={() => change(p.id, 1)}
                              className="grid h-6 w-6 place-items-center text-primary hover:text-primary/80"
                              aria-label="Adicionar"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredProducts.length === 0 && (
              <div className="my-16 text-center text-muted-foreground">
                <Package className="mx-auto h-10 w-10 text-muted-foreground/40" />
                <p className="mt-2 font-bold text-sm">Nenhum produto nesta categoria</p>
                <p className="text-xs">Selecione outra categoria acima.</p>
              </div>
            )}
          </div>

          {/* Coluna Direita: Venda Atual (Comanda Moderna Fixa) */}
          <aside className="hidden lg:flex flex-col rounded-2xl border border-border/80 bg-card/95 p-4 shadow-lg backdrop-blur-md h-[calc(100vh-85px)] sticky top-[73px]">
            <div className="flex items-center justify-between border-b border-border/70 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-electric/15 text-primary">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold text-foreground leading-tight">
                    Comanda de Balcão
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    {count === 0 ? "Caixa livre" : `${count} unidade(s) lançada(s)`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetSaleEnvironment}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition font-bold rounded-xl border border-border/60 hover:border-primary/50 bg-background/60 px-2.5 py-1.5"
                title="Limpar e preparar para novo pedido"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Limpar
              </button>
            </div>

            {/* Lista dos Itens na Venda Atual */}
            <div className="flex-1 overflow-y-auto py-3 space-y-2 pr-1">
              {items.length === 0 ? (
                <div className="h-full grid place-items-center text-center p-6 text-muted-foreground">
                  <div>
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary border border-primary/20">
                      <Sparkles className="h-6 w-6" />
                    </div>
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-500">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Caixa Livre · Novo Pedido
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground max-w-[220px] mx-auto">
                      Toque nos produtos ao lado para incluir na comanda.
                    </p>
                  </div>
                </div>
              ) : (
                items.map((i) => (
                  <div
                    key={i.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/70 p-2.5 text-xs transition hover:border-primary/40"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-foreground">{i.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {brl(i.price)} un ·{" "}
                        <span className="font-extrabold text-primary">
                          {brl(i.price * i.qty)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1 rounded-lg bg-secondary px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => change(i.id, -1)}
                          className="grid h-6 w-6 place-items-center text-muted-foreground hover:text-foreground"
                          aria-label="Diminuir"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center font-extrabold text-primary">{i.qty}</span>
                        <button
                          type="button"
                          onClick={() => change(i.id, 1)}
                          className="grid h-6 w-6 place-items-center text-primary hover:text-primary/80"
                          aria-label="Aumentar"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => change(i.id, -i.qty)}
                        className="grid h-6 w-6 place-items-center text-muted-foreground hover:text-destructive transition"
                        title="Remover item da comanda"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Seção de Frete Opcional + Pagamento + Finalização */}
            <div className="border-t border-border/70 pt-3 space-y-3">
              {/* Identificação e Autocomplete de Cliente (MySQL) */}
              <PdvCustomerSelector
                selectedCustomer={selectedCustomer}
                onSelectCustomer={setSelectedCustomer}
                observation={customerObservation}
                onChangeObservation={setCustomerObservation}
                onOpenReport={(c) => {
                  setReportClient(c);
                  setReportModalOpen(true);
                }}
              />

              {/* Seletor rápido de Frete (Opcional para entregas lançadas no PDV) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <Bike className="h-3.5 w-3.5 text-primary" /> Taxa de Entrega (Opcional)
                  </span>
                  <button
                    type="button"
                    onClick={() => setFreightModalOpen(true)}
                    className="text-[11px] font-bold text-primary hover:underline"
                  >
                    Editar valores
                  </button>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedFreightId(null)}
                    className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${selectedFreightId === null
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border/70 bg-background text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    Balcão (R$ 0)
                  </button>
                  {shippingRates.map((rate) => (
                    <button
                      key={rate.id}
                      type="button"
                      onClick={() =>
                        setSelectedFreightId(selectedFreightId === rate.id ? null : rate.id)
                      }
                      className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${selectedFreightId === rate.id
                          ? "border-primary bg-electric text-primary-foreground shadow-sm"
                          : "border-border/70 bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
                        }`}
                    >
                      {rate.name} ({brl(rate.price)})
                    </button>
                  ))}
                </div>
              </div>

              {/* Forma de Recebimento */}
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Forma de Recebimento
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {payments.map(({ name, icon: Icon }) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setPayment(name)}
                      className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${payment === name
                          ? "border-primary bg-electric text-primary-foreground shadow-sm"
                          : "border-border/70 bg-background text-muted-foreground hover:border-primary hover:text-foreground"
                        }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="truncate">{name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cálculo de Troco se Dinheiro */}
              {payment === "Dinheiro" && (
                <div className="rounded-xl border border-border/70 bg-background/60 p-2.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-muted-foreground">Valor Recebido:</span>
                    <input
                      type="number"
                      placeholder="Ex: 50.00"
                      value={cashReceived}
                      onChange={(e) => setCashReceived(e.target.value)}
                      className="w-24 h-7 text-right rounded-lg border bg-background px-2 text-xs outline-none focus:border-primary font-bold"
                    />
                  </div>
                  {Number(cashReceived) > total && (
                    <div className="flex items-center justify-between font-bold text-primary text-xs pt-1 border-t border-border/50">
                      <span>Troco a devolver:</span>
                      <span>{brl(Number(cashReceived) - total)}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Total Geral da Comanda */}
              <div className="rounded-xl border border-primary/25 bg-primary/10 p-3 space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Subtotal ({count} un):</span>
                  <span>{brl(itemsTotal)}</span>
                </div>
                {selectedFreight && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>🛵 Frete ({selectedFreight.name}):</span>
                    <span>{brl(selectedFreight.price)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-1 border-t border-border/40">
                  <span className="text-xs uppercase font-extrabold text-foreground">
                    Total Comanda
                  </span>
                  <span className="text-2xl font-black text-primary">{brl(total)}</span>
                </div>
              </div>

              {/* Botões de Ação */}
              <div className="space-y-2">
                <Button
                  disabled={items.length === 0 || finalize.isPending}
                  onClick={() => finalize.mutate()}
                  className="h-12 w-full rounded-xl bg-electric text-sm font-extrabold text-primary-foreground shadow-glow hover:opacity-95 disabled:opacity-40"
                >
                  {finalize.isPending ? "Registrando no Caixa..." : "⚡ Finalizar Venda no Caixa"}
                </Button>

                {items.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleShareWhatsAppComanda}
                    className="h-9 w-full rounded-xl border-green-600/40 text-green-500 hover:bg-green-600/10 hover:text-green-400 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Bike className="h-3.5 w-3.5" /> Enviar Comanda no WhatsApp
                  </Button>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* ============================================================ */}
      {/* MOBILE BARRA INFERIOR                                        */}
      {/* ============================================================ */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur-lg p-3 lg:hidden shadow-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">
              {count} item(s){selectedFreight ? ` + Frete ${selectedFreight.name}` : ""}
            </p>
            <p className="text-lg font-black text-primary">{brl(total)}</p>
          </div>
          <Button
            onClick={() => setCheckoutOpen(true)}
            disabled={count === 0}
            className="rounded-full bg-electric px-6 py-2.5 font-bold text-primary-foreground shadow-glow disabled:opacity-40"
          >
            Fechar Venda
          </Button>
        </div>
      </div>

      {/* Mobile Drawer Checkout */}
      {checkoutOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setCheckoutOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-sm flex-col bg-card p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-extrabold">Comanda do Caixa</h2>
                <p className="text-xs text-muted-foreground">{count} item(s) selecionado(s)</p>
              </div>
              <button onClick={() => setCheckoutOpen(false)} aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {items.map((i) => (
                <div key={i.id} className="flex justify-between items-center py-2 border-b">
                  <div className="min-w-0 flex-1 mr-2">
                    <p className="font-bold text-sm truncate">{i.name}</p>
                    <p className="text-xs text-muted-foreground">{brl(i.price)} cada</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => change(i.id, -1)}
                      className="grid h-6 w-6 place-items-center rounded bg-secondary text-muted-foreground"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="font-bold text-sm text-primary px-1">{i.qty}</span>
                    <button
                      type="button"
                      onClick={() => change(i.id, 1)}
                      className="grid h-6 w-6 place-items-center rounded bg-secondary text-primary"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => change(i.id, -i.qty)}
                      className="grid h-6 w-6 place-items-center text-muted-foreground hover:text-destructive"
                      title="Remover"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 border-t pt-3 space-y-2.5">
              {/* Identificação e Autocomplete de Cliente (MySQL) */}
              <PdvCustomerSelector
                selectedCustomer={selectedCustomer}
                onSelectCustomer={setSelectedCustomer}
                observation={customerObservation}
                onChangeObservation={setCustomerObservation}
                onOpenReport={(c) => {
                  setReportClient(c);
                  setReportModalOpen(true);
                }}
              />

              {/* Seletor rápido de Frete */}
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                  Taxa de Entrega (Opcional)
                </span>
                <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedFreightId(null)}
                    className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-bold ${selectedFreightId === null
                        ? "border-primary bg-primary/15 text-primary"
                        : "bg-background text-muted-foreground"
                      }`}
                  >
                    Balcão (R$ 0)
                  </button>
                  {shippingRates.map((rate) => (
                    <button
                      key={rate.id}
                      type="button"
                      onClick={() =>
                        setSelectedFreightId(selectedFreightId === rate.id ? null : rate.id)
                      }
                      className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-bold ${selectedFreightId === rate.id
                          ? "border-primary bg-electric text-primary-foreground"
                          : "bg-background text-muted-foreground"
                        }`}
                    >
                      {rate.name} ({brl(rate.price)})
                    </button>
                  ))}
                </div>
              </div>

              {/* Pagamento */}
              <div className="grid grid-cols-2 gap-1.5">
                {payments.map(({ name, icon: Icon }) => (
                  <button
                    key={name}
                    onClick={() => setPayment(name)}
                    className={`flex items-center gap-1.5 rounded-xl border p-2 text-xs font-bold ${payment === name
                        ? "border-primary bg-electric text-primary-foreground"
                        : "bg-background"
                      }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate">{name}</span>
                  </button>
                ))}
              </div>

              {/* Troco se Dinheiro */}
              {payment === "Dinheiro" && (
                <div className="rounded-lg border bg-background/60 p-2 text-xs space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Valor Recebido:</span>
                    <input
                      type="number"
                      placeholder="Ex: 50.00"
                      value={cashReceived}
                      onChange={(e) => setCashReceived(e.target.value)}
                      className="w-20 h-6 text-right rounded border px-1.5 text-xs font-bold"
                    />
                  </div>
                  {Number(cashReceived) > total && (
                    <div className="flex justify-between font-bold text-primary pt-1 border-t">
                      <span>Troco:</span>
                      <span>{brl(Number(cashReceived) - total)}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-between items-baseline pt-1 border-t">
                <span className="text-sm font-bold text-muted-foreground">Total da Comanda</span>
                <span className="text-xl font-black text-primary">{brl(total)}</span>
              </div>

              <div className="space-y-2">
                <Button
                  disabled={items.length === 0 || finalize.isPending}
                  onClick={() => finalize.mutate()}
                  className="w-full h-11 bg-electric font-bold text-primary-foreground shadow-glow"
                >
                  {finalize.isPending ? "Registrando..." : "Confirmar e Finalizar Venda"}
                </Button>

                {items.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleShareWhatsAppComanda}
                    className="w-full h-9 border-green-600/40 text-green-500 font-bold text-xs"
                  >
                    Enviar Comanda no WhatsApp
                  </Button>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 1: CONTROLE DE ESTOQUE                                 */}
      {/* ============================================================ */}
      <StockManagerModal
        open={stockModalOpen}
        onOpenChange={setStockModalOpen}
        products={products}
      />

      {/* ============================================================ */}
      {/* MODAL 2: AGENDA DO ANO E VENDAS DO DIA ATUALIZADAS           */}
      {/* ============================================================ */}
      <SalesAgendaModal
        open={agendaModalOpen}
        onOpenChange={setAgendaModalOpen}
      />

      {/* ============================================================ */}
      {/* MODAL 3: GERENCIADOR DE FRETE POR REGIÃO                     */}
      {/* ============================================================ */}
      <FreightManagerModal
        open={freightModalOpen}
        onOpenChange={setFreightModalOpen}
        rates={shippingRates}
      />

      {/* ============================================================ */}
      {/* MODAL 4: GERENCIADOR RÁPIDO DE PRODUTOS E PREÇOS NO PDV      */}
      {/* ============================================================ */}
      <ProductsQuickModal
        open={productsModalOpen}
        onOpenChange={setProductsModalOpen}
        products={products}
      />

      {/* ============================================================ */}
      {/* MODAL 5: RELATÓRIO MENSAL DE CLIENTES (FLASK / MYSQL)         */}
      {/* ============================================================ */}
      <PdvClientReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        cliente={reportClient || selectedCustomer}
      />
    </div>
  );
}

// --------------------------------------------------------------------
// COMPONENTE DO MODAL DE TAXAS DE FRETE POR REGIÃO (EDITÁVEL NO PDV)
// --------------------------------------------------------------------
function FreightManagerModal({
  open,
  onOpenChange,
  rates,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rates: ShippingRate[];
}) {
  const queryClient = useQueryClient();
  const saveRatesFn = useServerFn(saveShippingRates);
  const deleteRateFn = useServerFn(deleteShippingRate);

  const [drafts, setDrafts] = useState<
    { id?: string; name: string; price: string; sort_order?: number }[]
  >([]);
  const [newRegionName, setNewRegionName] = useState("");
  const [newRegionPrice, setNewRegionPrice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDrafts(
        rates.map((r, i) => ({
          id: r.id,
          name: r.name,
          price: r.price.toFixed(2),
          sort_order: r.sort_order ?? 1001 + i,
        })),
      );
    }
  }, [open, rates]);

  const handleSaveAll = async () => {
    const parsed = drafts
      .map((d, idx) => ({
        ...(d.id !== undefined ? { id: d.id } : {}),
        name: d.name.trim(),
        price: Number(String(d.price).replace(",", ".")),
        sort_order: d.sort_order ?? 1001 + idx,
      }))
      .filter((d) => d.name.length > 0 && Number.isFinite(d.price) && d.price >= 0);

    if (parsed.length === 0) {
      toast.error("Informe ao menos uma região válida.");
      return;
    }

    setSaving(true);
    try {
      await saveRatesFn({ data: { rates: parsed } });
      toast.success("Valores de frete atualizados no site e no PDV!");
      await queryClient.invalidateQueries({ queryKey: ["shippingRates"] });
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar valores de frete.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddRegion = () => {
    const name = newRegionName.trim();
    const priceNum = Number(newRegionPrice.replace(",", "."));
    if (!name || !Number.isFinite(priceNum) || priceNum < 0) {
      toast.error("Preencha o nome da região e um valor válido.");
      return;
    }
    setDrafts((prev) => [
      ...prev,
      { name, price: priceNum.toFixed(2), sort_order: 1001 + prev.length },
    ]);
    setNewRegionName("");
    setNewRegionPrice("");
  };

  const handleRemoveRegion = async (idx: number) => {
    const item = drafts[idx];
    if (!item) return;
    const isUuid =
      item.id &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id);
    if (isUuid) {
      try {
        await deleteRateFn({ data: { id: item.id! } });
        queryClient.invalidateQueries({ queryKey: ["shippingRates"] });
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Erro ao remover região.");
        return;
      }
    }
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
    toast.success(`Região "${item.name}" removida.`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="border-b pb-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-electric/15 text-primary">
              <Bike className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="font-display text-xl font-bold">
                Custos de Frete por Região
              </DialogTitle>
              <p className="text-xs text-muted-foreground">
                Altere os valores de entrega exibidos na página principal, no checkout e no PDV.
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-3 py-2 pr-1">
          {drafts.map((item, idx) => (
            <div
              key={item.id ?? idx}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card p-3"
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <MapPin className="h-4 w-4 text-primary shrink-0" />
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDrafts((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, name: val } : r)),
                    );
                  }}
                  className="h-9 w-full rounded-lg border bg-background px-3 text-xs sm:text-sm font-bold outline-none focus:border-primary"
                  placeholder="Nome da região"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-muted-foreground">R$</span>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={item.price}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDrafts((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, price: val } : r)),
                    );
                  }}
                  className="h-9 w-24 rounded-lg border bg-background px-2.5 text-right text-sm font-extrabold text-primary outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveRegion(idx)}
                  className="grid h-9 w-9 place-items-center rounded-lg border border-border/60 text-muted-foreground hover:border-destructive hover:text-destructive transition"
                  title="Remover região"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          {/* Adicionar nova região */}
          <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-3 space-y-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary block">
              + Adicionar Nova Região de Entrega
            </span>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newRegionName}
                onChange={(e) => setNewRegionName(e.target.value)}
                placeholder="Ex: Jardim São Paulo"
                className="h-9 flex-1 rounded-lg border bg-background px-3 text-xs font-semibold outline-none focus:border-primary"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={newRegionPrice}
                  onChange={(e) => setNewRegionPrice(e.target.value)}
                  placeholder="Valor (R$)"
                  className="h-9 w-28 rounded-lg border bg-background px-3 text-xs font-bold outline-none focus:border-primary"
                />
                <Button
                  type="button"
                  onClick={handleAddRegion}
                  variant="outline"
                  className="h-9 border-primary text-primary hover:bg-primary/10 font-bold text-xs"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Incluir
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t pt-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={saving}
            onClick={handleSaveAll}
            className="bg-electric font-extrabold text-primary-foreground shadow-glow"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Valores de Frete"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// --------------------------------------------------------------------
// COMPONENTE DO MODAL RÁPIDO DE PRODUTOS E PREÇOS NO PDV
// --------------------------------------------------------------------
function ProductsQuickModal({
  open,
  onOpenChange,
  products,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: {
    id: string;
    name: string;
    category: string;
    price: number;
    image_url?: string | null;
    stock_quantity: number | null;
  }[];
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const updatePricesFn = useServerFn(updatePrices);

  const [search, setSearch] = useState("");
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) => !q || `${p.name} ${p.category}`.toLowerCase().includes(q),
    );
  }, [products, search]);

  const handleSaveSinglePrice = async (id: string, currentPrice: number) => {
    const raw = priceDrafts[id];
    if (raw === undefined) return;
    const parsed = Number(raw.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed === currentPrice) return;

    setSavingId(id);
    try {
      await updatePricesFn({ data: { changes: [{ id, price: parsed }] } });
      toast.success("Preço atualizado com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["allProducts"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar preço.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="border-b pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-electric/15 text-primary">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="font-display text-xl font-bold">
                  Produtos e Preços do Catálogo
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  Ajuste preços rapidamente no PDV ou abra a tela completa de cadastros.
                </p>
              </div>
            </div>

            <Button
              onClick={() => {
                onOpenChange(false);
                navigate({ to: "/admin" });
              }}
              variant="outline"
              size="sm"
              className="text-xs font-bold border-primary text-primary hover:bg-primary/10"
            >
              <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
              Gerenciar Fotos / Novo Produto
            </Button>
          </div>
        </DialogHeader>

        <div className="relative pt-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto para alterar preço..."
            className="h-10 w-full rounded-xl border bg-background pl-9 pr-3 text-xs sm:text-sm outline-none focus:border-primary"
          />
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-border/60 pr-1">
          {filtered.map((p) => {
            const draftVal = priceDrafts[p.id] ?? p.price.toFixed(2);
            const isSaving = savingId === p.id;
            return (
              <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <ProductPhoto
                    url={p.image_url ?? null}
                    name={p.name}
                    className="h-10 w-10 rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-xs sm:text-sm truncate text-foreground">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {p.category} · Estoque: {p.stock_quantity ?? 100} un
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-muted-foreground">R$</span>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    value={draftVal}
                    onChange={(e) =>
                      setPriceDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveSinglePrice(p.id, p.price);
                    }}
                    className="h-8 w-24 rounded-lg border bg-card px-2 text-right text-xs font-extrabold text-primary outline-none focus:border-primary"
                  />
                  <Button
                    size="sm"
                    disabled={isSaving}
                    onClick={() => handleSaveSinglePrice(p.id, p.price)}
                    className="h-8 rounded-lg bg-electric px-2.5 text-xs font-bold text-primary-foreground"
                  >
                    Salvar
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// --------------------------------------------------------------------
// COMPONENTE DO MODAL DE CONTROLE DE ESTOQUE
// --------------------------------------------------------------------
function StockManagerModal({
  open,
  onOpenChange,
  products,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: {
    id: string;
    name: string;
    category: string;
    price: number;
    image_url?: string | null;
    stock_quantity: number | null;
  }[];
}) {
  const queryClient = useQueryClient();
  const updateStockFn = useServerFn(updateProductStock);
  const resetAllStockFn = useServerFn(resetAllStockTo100);

  const [search, setSearch] = useState("");
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) => !q || `${p.name} ${p.category}`.toLowerCase().includes(q),
    );
  }, [products, search]);

  const stats = useMemo(() => {
    let ok = 0;
    let low = 0;
    let out = 0;
    products.forEach((p) => {
      const s = p.stock_quantity ?? 100;
      if (s <= 0) out++;
      else if (s <= 10) low++;
      else ok++;
    });
    return { ok, low, out, total: products.length };
  }, [products]);

  const handleUpdateSingleStock = async (id: string, newStock: number) => {
    if (newStock < 0) return;
    setUpdatingId(id);
    try {
      await updateStockFn({ data: { id, stock: newStock } });
      toast.success("Estoque atualizado!");
      queryClient.invalidateQueries({ queryKey: ["products"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar estoque.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleResetAllTo100 = async () => {
    if (!window.confirm("Deseja definir o estoque de TODOS os produtos para 100 unidades?")) {
      return;
    }
    try {
      await resetAllStockFn();
      toast.success("Estoque de todos os produtos definido para 100 unidades!");
      queryClient.invalidateQueries({ queryKey: ["products"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao redefinir estoque.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="border-b pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Boxes className="h-6 w-6 text-primary" />
              <div>
                <DialogTitle className="font-display text-xl font-bold">
                  Controle de Estoque do PDV
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  Monitore e ajuste as quantidades em tempo real no ponto de venda.
                </p>
              </div>
            </div>

            <Button
              onClick={handleResetAllTo100}
              variant="outline"
              size="sm"
              className="text-xs font-bold border-primary text-primary hover:bg-primary/10 flex items-center gap-1.5 self-start sm:self-auto"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Definir Todos para 100un
            </Button>
          </div>
        </DialogHeader>

        {/* Estatísticas de Estoque */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
          <div className="rounded-xl border bg-card p-2.5 text-center">
            <p className="text-[10px] uppercase font-bold text-muted-foreground">Total Produtos</p>
            <p className="text-lg font-black text-foreground">{stats.total}</p>
          </div>
          <div className="rounded-xl border bg-card p-2.5 text-center">
            <p className="text-[10px] uppercase font-bold text-muted-foreground">Estoque Normal</p>
            <p className="text-lg font-black text-green-500">{stats.ok}</p>
          </div>
          <div className="rounded-xl border bg-card p-2.5 text-center">
            <p className="text-[10px] uppercase font-bold text-muted-foreground">Estoque Baixo</p>
            <p className="text-lg font-black text-amber-500">{stats.low}</p>
          </div>
          <div className="rounded-xl border bg-card p-2.5 text-center">
            <p className="text-[10px] uppercase font-bold text-muted-foreground">Zerados / Esgotados</p>
            <p className="text-lg font-black text-destructive">{stats.out}</p>
          </div>
        </div>

        {/* Busca */}
        <div className="relative pt-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por produto ou categoria no estoque..."
            className="h-10 w-full rounded-xl border bg-background pl-9 pr-3 text-xs sm:text-sm outline-none focus:border-primary"
          />
        </div>

        {/* Lista de Produtos e Estoques */}
        <div className="flex-1 overflow-y-auto divide-y divide-border/60 pr-1">
          {filtered.map((p) => {
            const currentStock = p.stock_quantity ?? 100;
            const draft = stockDrafts[p.id] ?? currentStock;
            const isSaving = updatingId === p.id;

            return (
              <div key={p.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <ProductPhoto
                    url={p.image_url ?? null}
                    name={p.name}
                    className="h-10 w-10 rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-xs sm:text-sm truncate text-foreground">{p.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {p.category} · {brl(p.price)}
                    </p>
                  </div>
                </div>

                {/* Controles de Quantidade */}
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold hidden sm:inline ${currentStock <= 0
                        ? "bg-destructive/20 text-destructive"
                        : currentStock <= 10
                          ? "bg-amber-500/20 text-amber-500"
                          : "bg-green-500/20 text-green-500"
                      }`}
                  >
                    {currentStock <= 0
                      ? "Esgotado"
                      : currentStock <= 10
                        ? "Baixo"
                        : "OK"}
                  </span>

                  <div className="flex items-center gap-1 rounded-lg border bg-background p-1">
                    <button
                      disabled={isSaving || currentStock <= 0}
                      onClick={() => handleUpdateSingleStock(p.id, Math.max(0, currentStock - 10))}
                      className="h-7 px-1.5 rounded text-[11px] font-bold text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30"
                      title="-10"
                    >
                      -10
                    </button>
                    <button
                      disabled={isSaving || currentStock <= 0}
                      onClick={() => handleUpdateSingleStock(p.id, Math.max(0, currentStock - 1))}
                      className="h-7 w-7 grid place-items-center rounded text-xs font-bold hover:bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-30"
                      title="-1"
                    >
                      <Minus className="h-3 w-3" />
                    </button>

                    <input
                      type="number"
                      min={0}
                      value={draft}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setStockDrafts((prev) => ({
                          ...prev,
                          [p.id]: isNaN(val) ? 0 : val,
                        }));
                      }}
                      onBlur={() => {
                        if (draft !== currentStock) {
                          handleUpdateSingleStock(p.id, draft);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && draft !== currentStock) {
                          handleUpdateSingleStock(p.id, draft);
                        }
                      }}
                      className="w-14 h-7 text-center rounded bg-card text-xs font-bold outline-none border focus:border-primary"
                    />

                    <button
                      disabled={isSaving}
                      onClick={() => handleUpdateSingleStock(p.id, currentStock + 1)}
                      className="h-7 w-7 grid place-items-center rounded text-xs font-bold hover:bg-secondary text-primary hover:text-primary/80"
                      title="+1"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      disabled={isSaving}
                      onClick={() => handleUpdateSingleStock(p.id, currentStock + 10)}
                      className="h-7 px-1.5 rounded text-[11px] font-bold text-primary hover:bg-secondary"
                      title="+10"
                    >
                      +10
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// --------------------------------------------------------------------
// COMPONENTE DO MODAL DE VENDAS DO DIA & AGENDA COMPLETA DO ANO
// --------------------------------------------------------------------
function SalesAgendaModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const fetchAgendaFn = useServerFn(listSalesAgenda);
  const updateStatusFn = useServerFn(setOrderStatus);

  const todayStr = useMemo(
    () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()),
    [],
  );

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedYear, setSelectedYear] = useState(() => Number(todayStr.slice(0, 4)));
  const [selectedMonth, setSelectedMonth] = useState(() => Number(todayStr.slice(5, 7)) - 1);
  const [showYearAgenda, setShowYearAgenda] = useState(true);
  const [filterSource, setFilterSource] = useState<"all" | "pdv" | "site">("all");
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["salesAgenda", selectedDate, selectedYear],
    queryFn: () => fetchAgendaFn({ data: { date: selectedDate, year: selectedYear } }),
    enabled: open,
    refetchInterval: 5000,
    staleTime: 0,
  });

  const rawSales = (data?.sales ?? []).filter((s) => s.status !== "cancelled");
  const sales = useMemo(() => {
    if (filterSource === "all") return rawSales;
    if (filterSource === "pdv") {
      return rawSales.filter((s) => s.source === "pdv" || s.source === "pos");
    }
    return rawSales.filter((s) => s.source === "site");
  }, [rawSales, filterSource]);

  const pdvCount = useMemo(
    () => rawSales.filter((s) => s.source === "pdv" || s.source === "pos").length,
    [rawSales],
  );
  const siteCount = useMemo(
    () => rawSales.filter((s) => s.source === "site").length,
    [rawSales],
  );

  const metrics = useMemo(() => {
    const total = sales.reduce((acc, s) => acc + Number(s.total), 0);
    const count = sales.length;
    const avg = count > 0 ? total / count : 0;
    const totalItems = sales.reduce(
      (acc, s) =>
        acc +
        (s.sale_items?.reduce((subAcc, item) => subAcc + item.quantity, 0) ?? 0),
      0,
    );

    const byPayment: Record<string, number> = {};
    sales.forEach((s) => {
      byPayment[s.payment_method] = (byPayment[s.payment_method] ?? 0) + Number(s.total);
    });

    return { total, count, avg, totalItems, byPayment };
  }, [sales]);

  // Build calendar days for the selectedYear & selectedMonth
  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(selectedYear, selectedMonth, 1).getDay(); // 0 (Sun) - 6 (Sat)
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const cells: (null | { day: number; dateStr: string; count: number; total: number })[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(selectedMonth + 1).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      const fullDate = `${selectedYear}-${mStr}-${dStr}`;
      const stat = data?.yearSummary?.byDate?.[fullDate] ?? { count: 0, total: 0 };
      cells.push({
        day: d,
        dateStr: fullDate,
        count: stat.count,
        total: stat.total,
      });
    }
    return cells;
  }, [selectedYear, selectedMonth, data?.yearSummary?.byDate]);

  const handleOrderStatus = async (id: string, status: "confirmed" | "cancelled") => {
    setUpdatingOrderId(id);
    try {
      await updateStatusFn({ data: { id, status } });
      toast.success(
        status === "confirmed" ? "Pedido confirmado!" : "Pedido cancelado.",
      );
      await refetch();
      queryClient.invalidateQueries({ queryKey: ["todaySales"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar pedido.");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="border-b pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-electric/15 text-primary">
                <Calendar className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="font-display text-xl font-bold">
                  Vendas do Dia & Agenda do Ano ({selectedYear})
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  Relatório em tempo real do PDV e pedidos do site com calendário anual completo.
                </p>
              </div>
            </div>

            {/* Controles de Data, Agenda do Ano e Atualizar */}
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setShowYearAgenda((v) => !v)}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition border ${showYearAgenda
                    ? "bg-primary/15 text-primary border-primary"
                    : "bg-card text-muted-foreground hover:border-primary"
                  }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                {showYearAgenda ? "Ocultar Agenda do Ano" : "Abrir Agenda do Ano"}
              </button>

              <button
                type="button"
                onClick={() => {
                  const yr = Number(todayStr.slice(0, 4));
                  const mo = Number(todayStr.slice(5, 7)) - 1;
                  setSelectedYear(yr);
                  setSelectedMonth(mo);
                  setSelectedDate(todayStr);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition border ${selectedDate === todayStr
                    ? "bg-electric text-primary-foreground border-primary shadow-sm"
                    : "bg-card text-muted-foreground hover:border-primary"
                  }`}
              >
                Hoje
              </button>

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  setSelectedDate(val);
                  setSelectedYear(Number(val.slice(0, 4)));
                  setSelectedMonth(Number(val.slice(5, 7)) - 1);
                }}
                className="h-8 rounded-xl border bg-background px-2.5 text-xs font-bold focus:border-primary outline-none"
              />

              <button
                type="button"
                onClick={() => {
                  refetch();
                  queryClient.invalidateQueries({ queryKey: ["todaySales"] });
                }}
                className="flex items-center gap-1 rounded-xl border bg-card px-2.5 py-1.5 text-xs font-bold text-muted-foreground hover:border-primary hover:text-primary transition"
                title="Atualizar vendas agora"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-primary" : ""}`} />
                <span className="hidden sm:inline">Atualizar</span>
              </button>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1 pt-2">
          {/* ============================================================ */}
          {/* AGENDA DO ANO (12 MESES + CALENDÁRIO DO MÊS)                 */}
          {/* ============================================================ */}
          {showYearAgenda && (
            <div className="rounded-2xl border border-primary/25 bg-card/70 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                    📅 Agenda Anual de Vendas
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Selecione o mês e o dia para consultar o histórico
                  </span>
                </div>

                {/* Seletor de Ano */}
                <div className="flex items-center gap-1 rounded-xl border bg-background p-1">
                  {[selectedYear - 1, selectedYear, selectedYear + 1].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${selectedYear === yr
                          ? "bg-electric text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                        }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid dos 12 Meses do Ano */}
              <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
                {MONTH_NAMES.map((mName, mIdx) => {
                  const key = `${selectedYear}-${String(mIdx + 1).padStart(2, "0")}`;
                  const stat = data?.yearSummary?.byMonth?.[key] ?? { count: 0, total: 0 };
                  const isActiveMonth = selectedMonth === mIdx;
                  return (
                    <button
                      key={mName}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(mIdx);
                        const newDate = `${selectedYear}-${String(mIdx + 1).padStart(2, "0")}-01`;
                        setSelectedDate(newDate);
                      }}
                      className={`flex flex-col items-start justify-between rounded-xl border p-2 text-left transition ${isActiveMonth
                          ? "border-primary bg-electric/15 ring-1 ring-primary"
                          : stat.count > 0
                            ? "border-border/80 bg-background hover:border-primary/50"
                            : "border-border/40 bg-background/40 opacity-75 hover:opacity-100"
                        }`}
                    >
                      <span
                        className={`text-[11px] font-extrabold ${isActiveMonth ? "text-primary" : "text-foreground"
                          }`}
                      >
                        {mName.slice(0, 3)}
                      </span>
                      <span className="mt-1 text-[10px] font-bold text-primary truncate w-full">
                        {stat.total > 0 ? brl(stat.total) : "R$ 0"}
                      </span>
                      <span className="text-[9px] text-muted-foreground">
                        {stat.count} venda(s)
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Calendário Diário do Mês Selecionado */}
              <div className="rounded-xl border border-border/70 bg-background/70 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold text-foreground">
                    {MONTH_NAMES[selectedMonth]} de {selectedYear}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Dia selecionado:{" "}
                    <strong className="text-primary">
                      {selectedDate.split("-").reverse().join("/")}
                    </strong>
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-muted-foreground mb-1">
                  <span>Dom</span>
                  <span>Seg</span>
                  <span>Ter</span>
                  <span>Qua</span>
                  <span>Qui</span>
                  <span>Sex</span>
                  <span>Sáb</span>
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((cell, idx) => {
                    if (!cell) {
                      return <div key={`empty-${idx}`} className="h-11 rounded-lg bg-transparent" />;
                    }
                    const isSelected = cell.dateStr === selectedDate;
                    const isToday = cell.dateStr === todayStr;
                    const hasSales = cell.count > 0;
                    return (
                      <button
                        key={cell.dateStr}
                        type="button"
                        onClick={() => setSelectedDate(cell.dateStr)}
                        className={`flex h-11 flex-col items-center justify-center rounded-lg border text-xs transition ${isSelected
                            ? "border-primary bg-electric text-primary-foreground font-black shadow-sm"
                            : hasSales
                              ? "border-primary/40 bg-primary/10 text-foreground hover:border-primary"
                              : "border-border/50 bg-card/50 text-muted-foreground hover:border-border"
                          } ${isToday && !isSelected ? "ring-1 ring-primary" : ""}`}
                      >
                        <span className="text-[11px] font-extrabold leading-none">{cell.day}</span>
                        {hasSales && (
                          <span
                            className={`mt-0.5 text-[9px] font-bold leading-none ${isSelected ? "text-primary-foreground" : "text-primary"
                              }`}
                          >
                            {cell.count}v · R${Math.round(cell.total)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Métricas do Dia Selecionado */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border bg-card p-3 shadow-sm">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                Faturamento ({selectedDate.split("-").reverse().join("/")})
              </span>
              <span className="text-xl font-black text-primary">{brl(metrics.total)}</span>
            </div>
            <div className="rounded-xl border bg-card p-3 shadow-sm">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                Vendas Registradas
              </span>
              <span className="text-xl font-black text-foreground">{metrics.count}</span>
            </div>
            <div className="rounded-xl border bg-card p-3 shadow-sm">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                Ticket Médio
              </span>
              <span className="text-xl font-black text-foreground">{brl(metrics.avg)}</span>
            </div>
            <div className="rounded-xl border bg-card p-3 shadow-sm">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                Itens Vendidos
              </span>
              <span className="text-xl font-black text-foreground">{metrics.totalItems} un</span>
            </div>
          </div>

          {/* Breakdown de Pagamentos */}
          {Object.keys(metrics.byPayment).length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-muted-foreground">Por Pagamento:</span>
              {Object.entries(metrics.byPayment).map(([pay, val]) => (
                <span
                  key={pay}
                  className="rounded-lg border bg-background px-2.5 py-1 text-xs font-semibold"
                >
                  <strong>{pay}:</strong> {brl(val)}
                </span>
              ))}
            </div>
          )}

          {/* Filtros por canal */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <div className="flex items-center gap-1.5 rounded-xl bg-secondary p-1">
              <button
                type="button"
                onClick={() => setFilterSource("all")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${filterSource === "all"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground"
                  }`}
              >
                Todos ({rawSales.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterSource("pdv")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${filterSource === "pdv"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground"
                  }`}
              >
                Balcão PDV ({pdvCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterSource("site")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${filterSource === "site"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground"
                  }`}
              >
                Site / Delivery ({siteCount})
              </button>
            </div>
            <span className="text-xs text-muted-foreground font-semibold">
              {sales.length} venda(s) exibida(s)
            </span>
          </div>

          {/* Lista de Vendas da Data Selecionada */}
          <div className="space-y-3">
            {isLoading ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Carregando vendas...
              </p>
            ) : sales.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground rounded-2xl border border-dashed">
                <Calendar className="mx-auto h-10 w-10 text-muted-foreground/30" />
                <p className="mt-2 font-bold text-sm">Nenhuma venda registrada nesta data</p>
                <p className="text-xs">
                  Selecione outro dia no calendário acima ou registre uma nova venda no caixa.
                </p>
              </div>
            ) : (
              sales.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border bg-card p-3.5 shadow-sm space-y-2 hover:border-primary/50 transition"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-primary">
                        #{s.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${s.source === "site"
                            ? "bg-electric/20 text-primary"
                            : "bg-secondary text-foreground"
                          }`}
                      >
                        {s.source === "site" ? "Site / Delivery" : "Caixa PDV"}
                      </span>
                      {s.status === "pending" && (
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-500">
                          Aguardando Confirmação
                        </span>
                      )}
                      {s.status === "confirmed" && (
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-500">
                          Confirmado
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(s.created_at).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {s.status === "pending" && (
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            disabled={updatingOrderId === s.id}
                            onClick={() => handleOrderStatus(s.id, "confirmed")}
                            className="h-7 rounded-lg bg-emerald-500 px-2.5 text-[11px] font-extrabold text-black hover:bg-emerald-400"
                          >
                            <Check className="mr-1 h-3 w-3" /> Confirmar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updatingOrderId === s.id}
                            onClick={() => handleOrderStatus(s.id, "cancelled")}
                            className="h-7 rounded-lg border-destructive/50 px-2.5 text-[11px] font-bold text-destructive hover:bg-destructive/10"
                          >
                            <Ban className="mr-1 h-3 w-3" /> Cancelar
                          </Button>
                        </div>
                      )}
                      <div className="text-right">
                        <span className="text-base font-extrabold text-primary">{brl(s.total)}</span>
                        <span className="text-xs text-muted-foreground block">
                          {s.payment_method}
                        </span>
                      </div>
                    </div>
                  </div>

                  {s.source === "site" && (
                    <div className="rounded-lg bg-background/60 p-2 text-xs space-y-1">
                      <p className="font-semibold text-foreground">
                        Cliente: {s.customer_name || "Não informado"}{" "}
                        {s.customer_phone ? `· ${s.customer_phone}` : ""}
                      </p>
                      <p className="text-muted-foreground flex items-center gap-1">
                        {s.delivery_mode === "entrega" ? (
                          <>
                            <Bike className="h-3.5 w-3.5 text-primary" />
                            <span>Entrega: {s.delivery_address}</span>
                          </>
                        ) : (
                          <>
                            <Store className="h-3.5 w-3.5 text-primary" />
                            <span>Retirada no balcão da adega</span>
                          </>
                        )}
                      </p>
                    </div>
                  )}

                  {s.sale_items && s.sale_items.length > 0 && (
                    <div className="border-t pt-2">
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-muted-foreground">
                        {s.sale_items.map((item, idx) => (
                          <li key={idx} className="flex justify-between gap-2 truncate">
                            <span className="truncate">
                              • {item.quantity}x {item.name}
                            </span>
                            <span className="font-semibold text-foreground shrink-0">
                              {brl(item.unit_price * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
