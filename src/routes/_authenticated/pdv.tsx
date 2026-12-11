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
  CheckSquare,
  Camera,
  Flame,
  Barcode,
  Keyboard,
  Tag,
  Radio,
  AlertCircle,
  Receipt,
  MessageCircle,
} from "lucide-react";
import { ErpLayout } from "@/components/erp-layout";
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
  getVendas,
  getTaxasEntrega,
  createVenda,
  type ClienteBackend,
  type VendaPayload,
} from "@/services/api";
import { PdvCustomerSelector } from "@/components/pdv-customer-selector";
import { PdvClientReportModal } from "@/components/pdv-client-report-modal";
import { PdvPhotoManagerModal } from "@/components/pdv-photo-manager-modal";
import { PromotionsManagerModal } from "@/components/promotions-manager-modal";
import { resolveProductSuggestions } from "@/lib/store-rules";
import { getAllProductSuggestionsMap } from "@/lib/product-suggestions";

type Payment = "Dinheiro" | "Pix" | "Cartão de crédito" | "Cartão de débito";

const payments: { name: Payment; icon: typeof Banknote }[] = [
  { name: "Dinheiro", icon: Banknote },
  { name: "Pix", icon: QrCode },
  { name: "Cartão de crédito", icon: CreditCard },
  { name: "Cartão de débito", icon: CreditCard },
];

function playScannerBeepSound(success = true) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    if (success) {
      osc.frequency.setValueAtTime(1760, ctx.currentTime);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } else {
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    }
  } catch {}
}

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
      if (Array.isArray(mysqlProducts) && mysqlProducts.length > 0) {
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
    try {
      const prods = await listProducts();
      return Array.isArray(prods) ? prods : [];
    } catch (err) {
      console.warn("Erro ao buscar produtos Supabase:", err);
      return [];
    }
  },
  staleTime: 5000,
  refetchInterval: 10000,
});

const todaySalesQ = queryOptions({
  queryKey: ["todaySales"],
  queryFn: async () => {
    try {
      const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
        new Date(),
      );
      const localSales = await getVendas(todayStr);
      return Array.isArray(localSales) ? localSales : [];
    } catch (err) {
      console.warn("Erro ao carregar vendas locais de hoje:", err);
      return [];
    }
  },
  refetchInterval: 5000,
  staleTime: 0,
});

const shippingRatesQ = queryOptions({
  queryKey: ["shippingRates"],
  queryFn: async () => {
    try {
      const taxas = await getTaxasEntrega();
      if (Array.isArray(taxas) && taxas.length > 0) {
        return taxas.map((t, idx) => ({
          id: String(t.id),
          name: t.regiao,
          price: t.valor,
          sort_order: idx + 1,
        }));
      }
    } catch {
      // Fallback para taxas padrão
    }
    return DEFAULT_SHIPPING_RATES;
  },
  staleTime: 60000,
});

export const Route = createFileRoute("/_authenticated/pdv")({
  ssr: false,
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
  component: Pdv,
  errorComponent: PdvRouteErrorComponent,
});

function PdvRouteErrorComponent({ error, reset }: { error: any; reset: () => void }) {
  console.error("Erro no PDV:", error);
  return (
    <ErpLayout salesTotal={0}>
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/30">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Instabilidade temporária no PDV</h2>
        <p className="max-w-md text-sm text-muted-foreground mb-6">
          O sistema de contingência evitou o encerramento do caixa. Clique abaixo para restabelecer os dados e continuar operando normalmente.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Button
            onClick={() => reset()}
            className="bg-primary text-black hover:bg-primary/90 font-bold px-6"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Recarregar Dados do PDV
          </Button>
          <Button
            variant="outline"
            onClick={() => window.location.reload()}
            className="border-white/10 text-white hover:bg-white/5"
          >
            Atualizar Página Completa
          </Button>
        </div>
      </div>
    </ErpLayout>
  );
}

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
  const { data: rawProducts = [] } = useQuery(productsQ);
  const { data: rawSales = [] } = useQuery(todaySalesQ);
  const { data: rawShippingRates = DEFAULT_SHIPPING_RATES } = useQuery(shippingRatesQ);

  const products = useMemo(() => (Array.isArray(rawProducts) ? rawProducts : []), [rawProducts]);
  const sales = useMemo(() => (Array.isArray(rawSales) ? rawSales : []), [rawSales]);
  const shippingRates = useMemo(
    () => (Array.isArray(rawShippingRates) && rawShippingRates.length > 0 ? rawShippingRates : DEFAULT_SHIPPING_RATES),
    [rawShippingRates],
  );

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
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [photoModalSelectedProductId, setPhotoModalSelectedProductId] = useState<string | null>(null);
  const [promotionsModalOpen, setPromotionsModalOpen] = useState(false);
  const [, setPhotosUpdateCounter] = useState(0);

  // Estados do Terminal de Balcão e Bipador
  const [scannerInput, setScannerInput] = useState("");
  const [scannerQty, setScannerQty] = useState(1);
  const [priceCheckMode, setPriceCheckMode] = useState(false);
  const [suggestionsMap, setSuggestionsMap] = useState(() => getAllProductSuggestionsMap());
  const [lastScannedProduct, setLastScannedProduct] = useState<{
    id: string;
    name: string;
    price: number;
    qty: number;
    category?: string;
    image_url?: string | null;
    description?: string;
  } | null>(null);

  const scannerInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    scannerInputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleSyncPhotos = () => setPhotosUpdateCounter((c) => c + 1);
    const handleSyncSuggestions = () => setSuggestionsMap(getAllProductSuggestionsMap());
    window.addEventListener("adega-photos-updated", handleSyncPhotos);
    window.addEventListener("adega-suggestions-updated", handleSyncSuggestions);
    window.addEventListener("storage", handleSyncPhotos);
    window.addEventListener("storage", handleSyncSuggestions);
    return () => {
      window.removeEventListener("adega-photos-updated", handleSyncPhotos);
      window.removeEventListener("adega-suggestions-updated", handleSyncSuggestions);
      window.removeEventListener("storage", handleSyncPhotos);
      window.removeEventListener("storage", handleSyncSuggestions);
    };
  }, []);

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

  const change = (id: string | number, d: number) => {
    const key = String(id);
    setRequestKey(null);

    const product = products.find((p) => String(p.id) === key);
    const stock = product ? Number(product.stock_quantity ?? (product as any).estoque_atual ?? 100) : 100;
    const currentQty = Number(cart[key] ?? 0);
    const nextQty = currentQty + d;

    if (d > 0 && nextQty > stock) {
      toast.error(`Estoque máximo disponível: ${stock} unidades.`);
      return;
    }

    setCart((c) => {
      const curr = Number(c[key] ?? 0);
      const updated = curr + d;
      if (d > 0 && updated > stock) return c;
      const nextCart = { ...c };
      if (updated <= 0) {
        delete nextCart[key];
      } else {
        nextCart[key] = updated;
      }
      return nextCart;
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
    setLastScannedProduct(null);
    setScannerInput("");
    setScannerQty(1);
    setTimeout(() => scannerInputRef.current?.focus(), 50);
  };

  // Busca instantânea a partir da 1ª letra no PDV
  const parsedSearchInput = useMemo(() => {
    const raw = scannerInput.trim();
    if (!raw) return { qty: scannerQty > 0 ? scannerQty : 1, token: "" };
    if (raw.includes("*")) {
      const parts = raw.split("*");
      const multiplier = parseInt(parts[0] ?? "1", 10);
      if (!isNaN(multiplier) && multiplier > 0) {
        return { qty: multiplier, token: (parts[1] ?? "").trim() };
      }
    }
    return { qty: scannerQty > 0 ? scannerQty : 1, token: raw };
  }, [scannerInput, scannerQty]);

  const instantSearchResults = useMemo(() => {
    const token = parsedSearchInput.token;
    if (!token) return [];
    const tokenNorm = token.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    const matched = products.filter((p: any) => {
      const nameNorm = (p.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const catNorm = (p.category || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const barcode = String(p.codigo_barras || "").trim();
      const idStr = String(p.id).trim();
      return (
        nameNorm.includes(tokenNorm) ||
        catNorm.includes(tokenNorm) ||
        barcode.includes(token) ||
        idStr === token
      );
    });

    matched.sort((a: any, b: any) => {
      const aName = (a.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const bName = (b.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const aStarts = aName.startsWith(tokenNorm) ? 0 : 1;
      const bStarts = bName.startsWith(tokenNorm) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      const aStock = (a.stock_quantity ?? 100) > 0 ? 0 : 1;
      const bStock = (b.stock_quantity ?? 100) > 0 ? 0 : 1;
      if (aStock !== bStock) return aStock - bStock;
      return aName.localeCompare(bName);
    });

    return matched.slice(0, 8);
  }, [products, parsedSearchInput.token]);

  // Sugestões vinculadas aos itens da comanda atual (prioriza estoque disponível)
  const pdvSuggestions = useMemo(
    () => resolveProductSuggestions(products as any[], cart, suggestionsMap, 6),
    [products, cart, suggestionsMap],
  );

  const selectInstantProduct = (matched: any, customQty?: number) => {
    const targetQty = customQty ?? parsedSearchInput.qty;
    if (priceCheckMode) {
      playScannerBeepSound(true);
      setLastScannedProduct({
        id: matched.id,
        name: matched.name,
        price: matched.price,
        qty: 1,
        category: matched.category,
        image_url: matched.image_url,
        description: matched.description,
      });
      toast.info(`[Consulta] ${matched.name}: ${brl(matched.price)}`);
      setScannerInput("");
      setTimeout(() => scannerInputRef.current?.focus(), 50);
      return;
    }

    const stock = matched.stock_quantity ?? 100;
    const currentQty = cart[matched.id] ?? 0;
    if (stock <= 0 || currentQty + targetQty > stock) {
      playScannerBeepSound(false);
      toast.error(`Estoque insuficiente para "${matched.name}" (disponível: ${stock} un).`);
      return;
    }

    playScannerBeepSound(true);
    change(matched.id, targetQty);

    const projectedSubtotal = itemsTotal + matched.price * targetQty + freightFee;

    setLastScannedProduct({
      id: matched.id,
      name: matched.name,
      price: matched.price,
      qty: targetQty,
      category: matched.category,
      image_url: matched.image_url,
      description: matched.description,
    });

    toast.success(`${targetQty}x "${matched.name}" adicionado à comanda!`, {
      description: `Valor: ${brl(matched.price * targetQty)} | Total da comanda: ${brl(projectedSubtotal)}`,
    });

    setScannerInput("");
    setScannerQty(1);
    setTimeout(() => scannerInputRef.current?.focus(), 50);
  };

  const handleScanOrSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const queryToken = parsedSearchInput.token;
    const targetQty = parsedSearchInput.qty;
    if (!queryToken) return;

    const tokenNorm = queryToken.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    // 1. Procura por código de barras exato
    let matched = products.find((p: any) => p.codigo_barras && p.codigo_barras.trim() === queryToken);

    // 2. Procura por ID numérico ou string exata
    if (!matched) {
      matched = products.find((p) => String(p.id).trim() === queryToken);
    }

    // 3. Procura por nome normalizado exato
    if (!matched) {
      matched = products.find(
        (p) => p.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") === tokenNorm,
      );
    }

    // 4. Se houver exatamente 1 resultado na busca instantânea, adiciona imediatamente com Enter
    if (!matched && instantSearchResults.length === 1) {
      matched = instantSearchResults[0];
    }

    // 5. Fallback para primeiro item da busca instantânea
    if (!matched && instantSearchResults.length > 0) {
      matched = instantSearchResults[0];
    }

    if (!matched) {
      playScannerBeepSound(false);
      toast.error(`Produto ou código "${queryToken}" não encontrado no sistema.`);
      setScannerInput("");
      setTimeout(() => scannerInputRef.current?.focus(), 50);
      return;
    }

    selectInstantProduct(matched, targetQty);
  };

  const renderHighlightedMatch = (text: string, query: string) => {
    const q = query.trim();
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="rounded bg-[#facc15]/30 px-0.5 text-[#facc15] font-black">
          {text.slice(idx, idx + q.length)}
        </mark>
        {text.slice(idx + q.length)}
      </>
    );
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        scannerInputRef.current?.focus();
      }
      if (e.key === "F4") {
        e.preventDefault();
        resetSaleEnvironment();
      }
      if (e.key === "F9") {
        e.preventDefault();
        setPriceCheckMode((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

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
          `• ${i.qty}x ${i.name} = ${brl(i.price * i.qty)}`,
      )
      .join("\n");

    const clientDisplay = selectedCustomer
      ? `${selectedCustomer.nome}${selectedCustomer.telefone ? ` (${selectedCustomer.telefone})` : ""}`
      : customerObservation.trim() || customerName.trim();

    const parsedCash = Number(cashReceived.replace(",", "."));
    const cashDetail =
      payment === "Dinheiro" && Number.isFinite(parsedCash) && parsedCash > total
        ? ` (Recebido: ${brl(parsedCash)} · Troco: ${brl(parsedCash - total)})`
        : "";

    const lines = [
      `⚡ *WILLIAN ADEGA ELÉTRICA* ⚡`,
      `📋 *Comanda do PDV*`,
      `🕒 *Data/Hora:* ${now}`,
      ...(clientDisplay ? [`👤 *Cliente:* ${clientDisplay}`] : []),
      `────────────────────────`,
      `🛒 *ITENS:*`,
      itemsText,
      `────────────────────────`,
      `💰 *Subtotal:* ${brl(itemsTotal)}`,
      ...(selectedFreight
        ? [`🛵 *Taxa de Entrega (${selectedFreight.name}):* ${brl(selectedFreight.price)}`]
        : []),
      `💳 *Forma de Pagamento:* ${payment}${cashDetail}`,
      `⭐ *VALOR TOTAL:* ${brl(total)}`,
      `────────────────────────`,
      `_Agradecemos a preferência! Volte sempre!_`,
    ];

    const msg = lines.join("\n");
    const rawPhone = (selectedCustomer?.telefone || "").replace(/\D/g, "");
    let waUrl = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    if (rawPhone.length >= 10) {
      const phoneWithDdi = rawPhone.startsWith("55") && rawPhone.length >= 12 ? rawPhone : `55${rawPhone}`;
      waUrl = `https://wa.me/${phoneWithDdi}?text=${encodeURIComponent(msg)}`;
    }
    window.open(waUrl, "_blank", "noopener,noreferrer");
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
    <ErpLayout salesTotal={dayTotal}>
      <div className="mx-auto w-full max-w-[1750px] pb-6">
        <div className="grid gap-4 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_390px] items-start">
          {/* Coluna Esquerda: Terminal de Balcão e Bipagem Rápida (Exclusivo para Balcão) */}
          <div className="flex flex-col gap-3 min-w-0">
            {/* 1. Barra de Ações Rápidas & Leitor de Código de Barras */}
            <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-4 shadow-xl space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/10 text-[#facc15] border border-amber-400/30">
                    <Barcode className="h-4 w-4" />
                  </span>
                  <div>
                    <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                      Bipador & Leitor de Balcão
                      <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    </span>
                    <span className="text-[10px] text-[#94a3b8] block">
                      Aponte o leitor de código de barras ou digite o código/nome do item
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Botão de Modo Consulta de Preço (F9) */}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const next = !priceCheckMode;
                      setPriceCheckMode(next);
                      if (next) {
                        toast.info("Modo Consulta de Preço ativado: Bipe um item para ver o preço sem adicionar na comanda.");
                      } else {
                        toast.info("Modo Venda normal ativado.");
                      }
                      setTimeout(() => scannerInputRef.current?.focus(), 50);
                    }}
                    className={`h-8 rounded-xl border text-xs font-bold transition ${
                      priceCheckMode
                        ? "border-cyan-400 bg-cyan-400/20 text-cyan-300 ring-1 ring-cyan-400"
                        : "border-[#1e2330] bg-[#111622] text-[#94a3b8] hover:text-white"
                    }`}
                  >
                    <Search className="h-3.5 w-3.5 mr-1 text-cyan-400" />
                    {priceCheckMode ? "Consultando Preço (F9)" : "Consultar Preço (F9)"}
                  </Button>
                </div>
              </div>

              {/* Formulário de Bipagem Rápida */}
              <form onSubmit={handleScanOrSubmit} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <div className="relative flex-1">
                  <Barcode className="absolute left-3.5 top-3.5 h-5 w-5 text-[#facc15]" />
                  <input
                    ref={scannerInputRef}
                    type="text"
                    value={scannerInput}
                    onChange={(e) => setScannerInput(e.target.value)}
                    placeholder={
                      priceCheckMode
                        ? "🔍 Bipe para CONSULTAR O PREÇO do produto..."
                        : "Bipar código de barras, digitar ID (1, 2) ou Nome da bebida e teclar ENTER..."
                    }
                    className={`h-12 w-full rounded-xl border pl-11 pr-4 text-sm font-bold text-white placeholder:text-[#64748b] outline-none transition shadow-inner ${
                      priceCheckMode
                        ? "border-cyan-400 bg-[#070b14] focus:ring-2 focus:ring-cyan-400"
                        : "border-amber-400/50 bg-[#07090e] focus:border-[#facc15] focus:ring-2 focus:ring-[#facc15]/30"
                    }`}
                  />
                  {scannerInput && (
                    <button
                      type="button"
                      onClick={() => setScannerInput("")}
                      className="absolute right-3 top-3.5 text-[#64748b] hover:text-white"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  )}
                </div>

                {/* Multiplicador de Quantidade */}
                <div className="flex items-center gap-1 bg-[#07090e] border border-[#1e2330] rounded-xl px-2 h-12 shrink-0">
                  <span className="text-[11px] font-bold text-[#94a3b8] mr-1">Qtd:</span>
                  <button
                    type="button"
                    onClick={() => setScannerQty((q) => Math.max(1, q - 1))}
                    className="h-7 w-7 rounded-lg bg-white/5 hover:bg-white/10 text-white flex items-center justify-center font-bold"
                  >
                    -
                  </button>
                  <span className="w-7 text-center font-mono text-sm font-black text-[#facc15]">
                    {scannerQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setScannerQty((q) => q + 1)}
                    className="h-7 w-7 rounded-lg bg-white/5 hover:bg-white/10 text-[#facc15] flex items-center justify-center font-bold"
                  >
                    +
                  </button>
                </div>

                <Button
                  type="submit"
                  disabled={!scannerInput.trim()}
                  className={`h-12 px-5 rounded-xl font-black text-xs sm:text-sm shadow-md transition disabled:opacity-40 shrink-0 ${
                    priceCheckMode
                      ? "bg-cyan-500 hover:bg-cyan-400 text-[#090b10]"
                      : "bg-[#facc15] hover:bg-amber-300 text-[#090b10]"
                  }`}
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  {priceCheckMode ? "Consultar" : "Bipar / Inserir"}
                </Button>
              </form>

              {/* Resultados da Busca Instantânea a partir da 1ª letra */}
              {parsedSearchInput.token.length >= 1 && (
                <div className="rounded-xl border border-[#facc15]/30 bg-[#07090e] overflow-hidden shadow-xl">
                  <div className="flex items-center justify-between px-3 py-1.5 bg-[#0f131d] border-b border-white/5 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                    <span className="flex items-center gap-1.5 text-[#facc15]">
                      <Search className="h-3 w-3" />
                      Resultados em tempo real ({instantSearchResults.length})
                    </span>
                    {instantSearchResults.length === 1 && (
                      <span className="text-emerald-400">Pressione ENTER para adicionar</span>
                    )}
                  </div>
                  {instantSearchResults.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-[#64748b]">
                      Nenhum produto encontrado para &ldquo;{parsedSearchInput.token}&rdquo;.
                    </div>
                  ) : (
                    <div className="max-h-64 overflow-y-auto divide-y divide-white/5">
                      {instantSearchResults.map((prod: any) => {
                        const pStock = prod.stock_quantity ?? 100;
                        const outOfStock = pStock <= 0;
                        return (
                          <button
                            key={prod.id}
                            type="button"
                            disabled={outOfStock && !priceCheckMode}
                            onClick={() => selectInstantProduct(prod)}
                            className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left transition ${
                              outOfStock && !priceCheckMode
                                ? "opacity-50 cursor-not-allowed"
                                : "hover:bg-[#131826] cursor-pointer"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className="h-9 w-9 rounded-lg bg-[#0c0e14] border border-white/10 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                                <ProductPhoto
                                  url={prod.image_url ?? null}
                                  name={prod.name}
                                  description={prod.description ?? ""}
                                  objectFit="contain"
                                  className="h-full w-full object-contain"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-white truncate">
                                  {renderHighlightedMatch(prod.name, parsedSearchInput.token)}
                                </p>
                                <p className="text-[10px] text-[#94a3b8] flex items-center gap-2">
                                  <span>{prod.category}</span>
                                  <span>·</span>
                                  <span className={outOfStock ? "text-rose-400 font-bold" : "text-emerald-400"}>
                                    {outOfStock ? "Esgotado" : `${pStock} un`}
                                  </span>
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-xs font-black text-[#facc15]">
                                {brl(prod.price)}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-lg bg-[#facc15] px-2 py-1 text-[10px] font-black text-[#090b10]">
                                <Plus className="h-3 w-3" />
                                {priceCheckMode ? "Ver" : parsedSearchInput.qty > 1 ? `+${parsedSearchInput.qty}` : "Add"}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Atalhos e Botões de Fotos/Promoções */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5 text-[11px] text-[#94a3b8]">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 font-mono">
                    <Keyboard className="h-3.5 w-3.5 text-[#facc15]" />
                    <strong className="text-white">Enter:</strong> Bipar
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 font-mono">
                    <strong className="text-white">F2:</strong> Focar Leitor
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 font-mono">
                    <strong className="text-white">F9:</strong> Consultar Preço
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 font-mono">
                    <strong className="text-white">F4:</strong> Limpar
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoModalSelectedProductId(null);
                      setPhotoModalOpen(true);
                    }}
                    className="text-[#94a3b8] hover:text-[#facc15] flex items-center gap-1 transition"
                  >
                    <Camera className="h-3 w-3" /> Ajustar Fotos
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => setPromotionsModalOpen(true)}
                    className="text-[#94a3b8] hover:text-rose-400 flex items-center gap-1 transition"
                  >
                    <Flame className="h-3 w-3" /> Promoções do Site
                  </button>
                </div>
              </div>
            </div>

            {/* 2. Visor Digital do Balcão (Customer Screen Display) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 shrink-0">
              {/* Bloco Esquerda: Último Produto Bipado */}
              <div className="md:col-span-7 rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5 flex items-center gap-3.5 shadow-lg">
                <div className="h-20 w-20 rounded-xl bg-[#07090e] border border-white/10 flex items-center justify-center p-1.5 shrink-0 overflow-hidden shadow-md">
                  {lastScannedProduct ? (
                    <ProductPhoto
                      url={lastScannedProduct.image_url ?? null}
                      name={lastScannedProduct.name}
                      description={lastScannedProduct.description ?? ""}
                      objectFit="contain"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Barcode className="h-8 w-8 text-[#64748b] opacity-60" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[10px] uppercase font-black tracking-wider text-[#facc15]">
                      {lastScannedProduct ? "Último Item Bipado" : "Aguardando Item..."}
                    </span>
                    {priceCheckMode && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400">
                        Consulta
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                    {lastScannedProduct ? lastScannedProduct.name : "Nenhum produto lido ainda"}
                  </h3>

                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-base sm:text-lg font-black text-[#facc15]">
                      {lastScannedProduct ? brl(lastScannedProduct.price) : "R$ 0,00"}
                    </span>
                    {lastScannedProduct && lastScannedProduct.qty > 1 && (
                      <span className="text-xs text-[#94a3b8] font-bold">
                        (x{lastScannedProduct.qty} = {brl(lastScannedProduct.price * lastScannedProduct.qty)})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Bloco Direita: Visor Gigante do Total a Pagar */}
              <div className="md:col-span-5 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-[#121622] to-[#0c0e14] p-3.5 flex flex-col justify-between shadow-[0_0_25px_rgba(250,204,21,0.12)]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-black tracking-wider text-[#94a3b8]">
                    TOTAL DO BALCÃO
                  </span>
                  <span className="text-[11px] font-bold text-white bg-white/10 px-2 py-0.5 rounded-full">
                    {count} {count === 1 ? "item" : "itens"}
                  </span>
                </div>

                <div className="my-1">
                  <span className="font-mono text-3xl sm:text-4xl font-black text-[#facc15] tracking-tight block">
                    {brl(total)}
                  </span>
                </div>

                <Button
                  type="button"
                  size="sm"
                  disabled={items.length === 0}
                  onClick={handleShareWhatsAppComanda}
                  className="h-8 w-full bg-emerald-500 hover:bg-emerald-400 text-[#090b10] font-black text-xs rounded-xl shadow-md transition disabled:opacity-40"
                >
                  <MessageCircle className="h-3.5 w-3.5 mr-1.5" />
                  Enviar Comanda no WhatsApp
                </Button>
              </div>
            </div>

            {/* 3. Tabela de Itens Bipados no Balcão */}
            <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-4 shadow-xl flex-1 flex flex-col min-h-[300px]">
              <div className="flex items-center justify-between border-b border-white/5 pb-2.5 mb-2.5">
                <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                  <Receipt className="h-4 w-4 text-[#facc15]" />
                  Comanda Atual de Balcão ({items.length} itens distintos)
                </span>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={resetSaleEnvironment}
                    className="text-xs text-[#94a3b8] hover:text-red-400 font-bold transition flex items-center gap-1"
                  >
                    <RotateCcw className="h-3 w-3" /> Limpar Todos
                  </button>
                )}
              </div>

              {items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-[#64748b]">
                  <div className="h-16 w-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-3 text-[#94a3b8]">
                    <Barcode className="h-8 w-8 stroke-[1.5]" />
                  </div>
                  <h4 className="text-sm font-bold text-white">Nenhum item bipado no momento</h4>
                  <p className="text-xs text-[#94a3b8] max-w-sm mt-1">
                    Aponte o leitor de código de barras ou digite o código/nome do produto no campo acima e aperte ENTER para registrar.
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[360px] scrollbar-thin">
                  {items.map((i, idx) => (
                    <div
                      key={i.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-white/5 bg-[#07090e] hover:border-amber-400/30 transition text-xs"
                    >
                      <span className="font-mono text-[11px] font-bold text-[#64748b] w-5 text-center">
                        #{idx + 1}
                      </span>

                      <div className="h-10 w-10 rounded-lg overflow-hidden bg-[#05070a] border border-white/10 shrink-0 flex items-center justify-center p-1">
                        <ProductPhoto
                          url={i.image_url ?? null}
                          name={i.name}
                          description={i.description ?? ""}
                          objectFit="contain"
                          className="h-full w-full object-contain"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white truncate text-xs sm:text-sm">{i.name}</p>
                        <p className="text-[10px] text-[#94a3b8]">
                          {i.category} · Unit: <span className="text-white font-bold">{brl(i.price)}</span>
                        </p>
                      </div>

                      {/* Controle de Quantidade */}
                      <div className="flex items-center gap-1 bg-[#121622] border border-white/10 rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => change(i.id, -1)}
                          className="h-6 w-6 rounded bg-white/5 hover:bg-white/10 text-white flex items-center justify-center font-bold"
                        >
                          -
                        </button>
                        <span className="w-6 text-center font-bold text-[#facc15] font-mono">
                          {i.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => change(i.id, 1)}
                          className="h-6 w-6 rounded bg-white/5 hover:bg-white/10 text-[#facc15] flex items-center justify-center font-bold"
                        >
                          +
                        </button>
                      </div>

                      {/* Subtotal do Item */}
                      <span className="font-mono text-xs sm:text-sm font-black text-[#facc15] w-20 text-right">
                        {brl(i.price * i.qty)}
                      </span>

                      <button
                        type="button"
                        onClick={() => change(i.id, -i.qty)}
                        className="h-7 w-7 rounded-lg text-[#64748b] hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center transition"
                        title="Remover item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Sugestões de Produtos Vinculadas à Comanda */}
              {pdvSuggestions.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-[#facc15] flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Sugestões para oferecer ao cliente
                    </span>
                    <span className="text-[10px] text-[#94a3b8]">1 clique para adicionar</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {pdvSuggestions.map((sug: any) => {
                      const sStock = sug.stock_quantity ?? 100;
                      const out = sStock <= 0;
                      return (
                        <button
                          key={sug.id}
                          type="button"
                          disabled={out}
                          onClick={() => selectInstantProduct(sug, 1)}
                          className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                            out
                              ? "border-white/5 bg-[#07090e] opacity-40 cursor-not-allowed"
                              : "border-white/10 bg-[#07090e] hover:border-[#facc15]/60 hover:bg-[#121622] cursor-pointer"
                          }`}
                        >
                          <div className="h-9 w-9 rounded-lg bg-[#0c0e14] border border-white/10 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                            <ProductPhoto
                              url={sug.image_url ?? null}
                              name={sug.name}
                              description={sug.description ?? ""}
                              objectFit="contain"
                              className="h-full w-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-white truncate">{sug.name}</p>
                            <div className="flex items-center justify-between gap-1 mt-0.5">
                              <span className="text-[11px] font-black text-[#facc15]">
                                {brl(sug.price)}
                              </span>
                              <span className="text-[9px] text-[#94a3b8]">
                                {out ? "Zero" : `${sStock} un`}
                              </span>
                            </div>
                          </div>
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#facc15] text-[#090b10]">
                            <Plus className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Coluna Direita: Comanda de Balcão (Estilo ERP idêntico à foto) */}
          <aside className="hidden lg:flex flex-col rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-4 shadow-xl h-[calc(100vh-95px)] sticky top-2 justify-between">
            <div className="flex items-center justify-between border-b border-[#181c28] pb-3">
              <div className="flex items-center gap-2">
                <CheckSquare className="h-4.5 w-4.5 text-[#facc15]" />
                <h3 className="font-extrabold text-sm text-white leading-tight">
                  Comanda de Balcão
                </h3>
              </div>
              <button
                type="button"
                onClick={resetSaleEnvironment}
                className="flex items-center gap-1 text-xs text-[#94a3b8] hover:text-white transition font-bold"
                title="Limpar comanda"
              >
                <RotateCcw className="h-3 w-3" /> Limpar
              </button>
            </div>

            {/* Lista dos Itens na Venda Atual */}
            <div className="flex-1 overflow-y-auto py-2.5 space-y-1.5 pr-1 scrollbar-thin">
              {items.length === 0 ? (
                <div className="h-full grid place-items-center text-center p-6 text-muted-foreground">
                  <div>
                    <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-400/10 text-amber-400 border border-amber-400/20">
                      <ShoppingBag className="h-6 w-6" />
                    </div>
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-0.5 text-xs font-bold text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" /> Caixa Livre · Novo Pedido
                    </div>
                    <p className="mt-2 text-xs text-[#94a3b8] max-w-[200px] mx-auto">
                      Bipe ou digite o código/nome do produto ao lado para incluir na comanda.
                    </p>
                  </div>
                </div>
              ) : (
                items.map((i) => (
                  <div
                    key={i.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#1e2330] bg-[#07090e] p-2 text-xs transition hover:border-[#facc15]/30"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-white">{i.name}</p>
                      <p className="text-[11px] text-[#94a3b8]">
                        {brl(i.price)} un ·{" "}
                        <span className="font-black text-[#facc15]">
                          {brl(i.price * i.qty)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1 rounded-lg bg-[#181c28] px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => change(i.id, -1)}
                          className="grid h-5 w-5 place-items-center text-muted-foreground hover:text-white"
                          aria-label="Diminuir"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-4 text-center font-black text-[#facc15]">{i.qty}</span>
                        <button
                          type="button"
                          onClick={() => change(i.id, 1)}
                          className="grid h-5 w-5 place-items-center text-amber-400 hover:text-amber-300"
                          aria-label="Aumentar"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => change(i.id, -i.qty)}
                        className="grid h-6 w-6 place-items-center text-muted-foreground hover:text-red-400 transition"
                        title="Remover"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Seção de Frete Opcional + Pagamento + Finalização */}
            <div className="border-t border-[#181c28] pt-2.5 space-y-2.5">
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
                <div className="flex items-center justify-between mb-1">
                  <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                    <Bike className="h-3.5 w-3.5 text-[#facc15]" /> TAXA DE ENTREGA (OPCIONAL)
                  </span>
                  <button
                    type="button"
                    onClick={() => setFreightModalOpen(true)}
                    className="text-[11px] font-bold text-[#facc15] hover:underline"
                  >
                    Editar valores
                  </button>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedFreightId(null)}
                    className={`shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-bold border transition ${
                      selectedFreightId === null
                        ? "border-[#facc15] bg-[#facc15] text-[#090b10]"
                        : "border-[#1e2330] bg-[#07090e] text-[#94a3b8]"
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
                      className={`shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-bold border transition ${
                        selectedFreightId === rate.id
                          ? "border-[#facc15] bg-[#facc15] text-[#090b10]"
                          : "border-[#1e2330] bg-[#07090e] text-[#94a3b8] hover:text-white"
                      }`}
                    >
                      {rate.name} ({brl(rate.price)})
                    </button>
                  ))}
                </div>
              </div>

              {/* Forma de Recebimento */}
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#94a3b8] block mb-1">
                  FORMA DE RECEBIMENTO
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {payments.map(({ name, icon: Icon }) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setPayment(name)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        payment === name
                          ? "border-[#facc15] bg-[#facc15] text-[#090b10] shadow-[0_2px_10px_rgba(250,204,21,0.2)] font-black"
                          : "border-[#1e2330] bg-[#07090e] text-[#94a3b8] hover:text-white hover:border-[#2d3548]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Valor Recebido */}
              <div className="flex items-center justify-between gap-3 bg-[#07090e] border border-[#1e2330] rounded-xl px-3 py-1.5">
                <span className="text-xs font-semibold text-[#94a3b8] shrink-0">Valor Recebido:</span>
                <input
                  type="text"
                  placeholder="Ex: 50,00"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  className="w-full bg-transparent text-right text-xs font-bold text-white placeholder:text-[#64748b] outline-none"
                />
              </div>

              {/* Total Geral da Comanda */}
              <div className="pt-2 border-t border-[#181c28] space-y-1">
                <div className="flex items-center justify-between text-xs text-[#94a3b8]">
                  <span>Subtotal ({count} un):</span>
                  <span className="font-bold text-white">{brl(itemsTotal)}</span>
                </div>
                {selectedFreight && (
                  <div className="flex items-center justify-between text-xs text-[#94a3b8]">
                    <span>🛵 Frete ({selectedFreight.name}):</span>
                    <span className="font-bold text-white">{brl(selectedFreight.price)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-xs uppercase font-extrabold text-[#94a3b8] tracking-wider">
                    TOTAL COMANDA
                  </span>
                  <span className="text-2xl font-black text-[#facc15] tracking-tight">
                    {brl(total)}
                  </span>
                </div>
              </div>

              {/* Botão Finalizar Venda */}
              <button
                type="button"
                disabled={items.length === 0 || finalize.isPending}
                onClick={() => finalize.mutate()}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#facc15] hover:bg-amber-300 text-[#090b10] font-black text-sm py-3 transition shadow-[0_4px_20px_rgba(250,204,21,0.3)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <CheckCircle2 className="h-4.5 w-4.5" />
                <span>{finalize.isPending ? "Finalizando..." : "Finalizar Venda"}</span>
              </button>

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

      {/* ============================================================ */}
      {/* MODAL 6: AJUSTAR FOTOS DOS PRODUTOS (PDV & VITRINE)          */}
      {/* ============================================================ */}
      <PdvPhotoManagerModal
        open={photoModalOpen}
        onOpenChange={setPhotoModalOpen}
        products={products}
        initialSelectedProductId={photoModalSelectedProductId}
      />

      {/* ============================================================ */}
      {/* MODAL 7: GERENCIAR PROMOÇÕES DA VITRINE PRINCIPAL             */}
      {/* ============================================================ */}
      <PromotionsManagerModal
        open={promotionsModalOpen}
        onOpenChange={setPromotionsModalOpen}
        products={products}
      />
    </ErpLayout>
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
