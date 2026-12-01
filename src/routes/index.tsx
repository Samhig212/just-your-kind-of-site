import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  UserCircle,
  Menu as MenuIcon,
  Search,
  Bike,
  Store,
  ChevronDown,
  ShoppingBag,
  Sparkles,
  ExternalLink,
  Flame,
  ArrowRight,
  ShieldCheck,
  Zap,
  Snowflake,
  Beer,
  Wine,
  GlassWater,
  ShoppingCart,
  Plus,
  Minus,
  X,
  Clock,
  MapPin,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import fachada from "@/assets/fachada.jpg.asset.json";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProductPhoto } from "@/components/product-photo";
import { resolveProductSuggestions, validDelivery, type DeliveryInfo } from "@/lib/store-rules";
import { getAllProductSuggestionsMap } from "@/lib/product-suggestions";
import { submitStoreOrder } from "@/lib/store.functions";
import {
  listProducts,
  listShippingRates,
  DEFAULT_SHIPPING_RATES,
  type ShippingRate,
} from "@/lib/pdv.functions";
import {
  getSavedCart,
  saveCart,
  clearCart,
  getSavedCustomer,
  saveCustomer,
  toDeliveryInfo,
  WHATSAPP_PHONE,
  WHATSAPP_DISPLAY,
  INSTAGRAM_URL,
  INSTAGRAM_HANDLE,
  STORE_ADDRESS,
  STORE_MAPS_URL,
  getCustomerSession,
  saveCustomerSession,
  clearCustomerSession,
} from "@/lib/cart";
import { AgeGateModal } from "@/components/age-gate-modal";
import { AuthGateModal } from "@/components/auth-gate-modal";
import { AccountModal } from "@/components/account-modal";
import { FloatingSocialButtons } from "@/components/floating-social-buttons";
import { BentoGrid } from "@/components/bento-grid";
import { getSitePromotions } from "@/lib/promotions";

const productsQueryOptions = queryOptions({
  queryKey: ["products"],
  queryFn: () => listProducts(),
  staleTime: 30000,
  refetchInterval: 60000,
});

const shippingRatesQueryOptions = queryOptions({
  queryKey: ["shippingRates"],
  queryFn: () => listShippingRates(),
  staleTime: 15000,
  refetchInterval: 30000,
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Willian Adega Elétrica — Sede de quê? A gente resolve agora." },
      {
        name: "description",
        content:
          "Cervejas trincando de geladas, whiskys, destilados, combos e gelo com entrega em 30 a 45 minutos. Peça pelo site da Willian Adega Elétrica.",
      },
      { property: "og:title", content: "Willian Adega Elétrica — Sede de quê? A gente resolve agora." },
      {
        property: "og:description",
        content: "Cervejas trincando de geladas, whiskys, destilados, combos e gelo entregues rapidinho.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  component: Index,
});

const catIcons: Record<string, typeof Beer> = {
  Cervejas: Beer,
  Destilados: GlassWater,
  Whiskys: GlassWater,
  Whisky: GlassWater,
  Vinhos: Wine,
  Energéticos: Zap,
  "Sem álcool": GlassWater,
  Gelo: Snowflake,
};

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Categorias Visuais de Alto Padrão com Efeito Zoom e Destaque
const VISUAL_CATEGORIES = [
  {
    name: "Cervejas",
    query: "Cervejas",
    icon: "🍺",
    subtitle: "Pilsen, Puro Malte, IPA e Lata",
    badge: "Trincando de Gelada",
    color: "from-amber-600/25 via-amber-900/10 to-transparent",
    border: "group-hover:border-amber-400/60",
    glow: "group-hover:shadow-[0_0_30px_rgba(245,158,11,0.25)]",
  },
  {
    name: "Whiskys",
    query: "Whisky",
    icon: "🥃",
    subtitle: "Scotch, Bourbon e Doses Especiais",
    badge: "Linha Premium",
    color: "from-amber-700/25 via-yellow-900/10 to-transparent",
    border: "group-hover:border-yellow-400/60",
    glow: "group-hover:shadow-[0_0_30px_rgba(234,179,8,0.25)]",
  },
  {
    name: "Destilados",
    query: "Destilados",
    icon: "🍸",
    subtitle: "Vodkas, Gins e Cachaças",
    badge: "100% Originais",
    color: "from-indigo-600/25 via-blue-900/10 to-transparent",
    border: "group-hover:border-indigo-400/60",
    glow: "group-hover:shadow-[0_0_30px_rgba(99,102,241,0.25)]",
  },
  {
    name: "Energéticos",
    query: "Energéticos",
    icon: "⚡",
    subtitle: "Red Bull, Monster e Sabores",
    badge: "Energia Pura",
    color: "from-yellow-500/25 via-amber-900/10 to-transparent",
    border: "group-hover:border-yellow-400/60",
    glow: "group-hover:shadow-[0_0_30px_rgba(250,204,21,0.25)]",
  },
  {
    name: "Gelo",
    query: "Gelo",
    icon: "🧊",
    subtitle: "Saco 5kg e Gelo de Coco",
    badge: "Zero Grau",
    color: "from-cyan-600/25 via-sky-900/10 to-transparent",
    border: "group-hover:border-cyan-400/60",
    glow: "group-hover:shadow-[0_0_30px_rgba(6,182,212,0.25)]",
  },
  {
    name: "Petiscos",
    query: "Petiscos",
    icon: "🍟",
    subtitle: "Salgadinhos, Batatas e Amendoins",
    badge: "Acompanhamentos",
    color: "from-orange-600/25 via-amber-900/10 to-transparent",
    border: "group-hover:border-orange-400/60",
    glow: "group-hover:shadow-[0_0_30px_rgba(249,115,22,0.25)]",
  },
  {
    name: "Combos & Kits",
    query: "Todos",
    icon: "🎁",
    subtitle: "Whiskys com Energéticos & Gelo",
    badge: "Mais Vendidos",
    color: "from-rose-600/25 via-purple-900/10 to-transparent",
    border: "group-hover:border-rose-400/60",
    glow: "group-hover:shadow-[0_0_30px_rgba(244,63,94,0.25)]",
  },
];

function Index() {
  const navigate = useNavigate();
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const { data: shippingRates = DEFAULT_SHIPPING_RATES } = useQuery(shippingRatesQueryOptions);
  const [cat, setCat] = useState<string | "Todos">("Todos");
  const [cart, setCart] = useState<Record<string, number>>(() => getSavedCart());
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [payment, setPayment] = useState(
    "Não informado" as
    "Não informado" | "Dinheiro" | "Pix" | "Cartão de crédito" | "Cartão de débito",
  );
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const submitOrder = useServerFn(submitStoreOrder);
  const [suggestionsMap, setSuggestionsMap] = useState(() => getAllProductSuggestionsMap());

  useEffect(() => {
    const syncSuggestions = () => setSuggestionsMap(getAllProductSuggestionsMap());
    window.addEventListener("adega-suggestions-updated", syncSuggestions);
    window.addEventListener("storage", syncSuggestions);
    return () => {
      window.removeEventListener("adega-suggestions-updated", syncSuggestions);
      window.removeEventListener("storage", syncSuggestions);
    };
  }, []);

  const suggestions = useMemo(
    () => resolveProductSuggestions(products, cart, suggestionsMap, 6),
    [products, cart, suggestionsMap],
  );

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))),
    [products],
  );
  const chips: { name: string; icon: typeof Beer }[] = [
    { name: "Todos", icon: Zap },
    ...categories.map((c) => ({ name: c, icon: catIcons[c] ?? GlassWater })),
  ];

  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const topSearchInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const topSearchBoxRef = useRef<HTMLDivElement | null>(null);

  // Atalho de teclado (/) para focar imediatamente na barra de busca do topo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        topSearchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === "Escape" && searchFocused) {
        setSearchFocused(false);
        topSearchInputRef.current?.blur();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (topSearchBoxRef.current && !topSearchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [searchFocused]);

  // Sessão do cliente autenticado
  const [userEmail, setUserEmail] = useState<string | null>(() => {
    const session = getCustomerSession();
    return session?.email || null;
  });
  const [userName, setUserName] = useState<string | null>(() => {
    const session = getCustomerSession();
    return session?.name || null;
  });

  // Modais de Autenticação e Minha Conta
  const [authGateOpen, setAuthGateOpen] = useState(false);
  const [authGateMode, setAuthGateMode] = useState<"choose" | "login" | "register">("choose");
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [openCartAfterAuth, setOpenCartAfterAuth] = useState(false);

  // Estado da Região de Frete selecionada pelo cliente
  const [selectedRegionName, setSelectedRegionName] = useState<string>(() => {
    const saved = getSavedCustomer();
    return saved.mode === "retirada" ? "retirada" : saved.regionName || "Vargem Grande";
  });

  const selectedRate: ShippingRate | null = useMemo(() => {
    if (selectedRegionName === "retirada") return null;
    return (
      shippingRates.find(
        (r) => r.name.toLowerCase() === selectedRegionName.toLowerCase(),
      ) ??
      shippingRates[0] ??
      null
    );
  }, [shippingRates, selectedRegionName]);

  const freightCost = selectedRate ? selectedRate.price : 0;

  const selectRegion = (regionNameOrMode: string, rateObj?: ShippingRate) => {
    setSelectedRegionName(regionNameOrMode);
    if (regionNameOrMode === "retirada") {
      saveCustomer({ mode: "retirada" });
    } else {
      saveCustomer({
        mode: "entrega",
        regionName: regionNameOrMode,
        regionId: rateObj?.id ?? "",
        neighborhood: regionNameOrMode,
      });
    }
  };

  useEffect(() => {
    const session = getCustomerSession();
    if (session?.email) {
      setUserEmail(session.email);
      setUserName(session.name);
    }

    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (u?.email) {
        setUserEmail(u.email);
        const meta = (u.user_metadata || {}) as Record<string, unknown>;
        const name: string =
          (meta["full_name"] as string | undefined) ||
          (meta["name"] as string | undefined) ||
          session?.name ||
          (u.email.split("@")[0] ?? "");
        setUserName(name);
        saveCustomerSession({
          email: u.email,
          name,
          isLoggedIn: true,
        });
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      const u = s?.user;
      if (u?.email) {
        setUserEmail(u.email);
        const meta = (u.user_metadata || {}) as Record<string, unknown>;
        const name: string =
          (meta["full_name"] as string | undefined) ||
          (meta["name"] as string | undefined) ||
          (u.email.split("@")[0] ?? "");
        setUserName(name);
        saveCustomerSession({
          email: u.email,
          name,
          isLoggedIn: true,
        });
      }
    });

    const handleAuthEvent = () => {
      const s = getCustomerSession();
      if (s?.email) {
        setUserEmail(s.email);
        setUserName(s.name);
      } else {
        setUserEmail(null);
        setUserName(null);
      }
    };
    window.addEventListener("customer-auth-updated", handleAuthEvent);

    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("customer-auth-updated", handleAuthEvent);
    };
  }, []);

  const handleOpenCart = () => {
    setOpen(true);
  };

  const handleSignOut = async () => {
    clearCustomerSession();
    setUserEmail(null);
    setUserName(null);
    await supabase.auth.signOut();
    toast.success("Você saiu da conta.");
  };

  // Rolagem suave com suporte a âncoras
  useEffect(() => {
    if (typeof window === "undefined") return;
    const checkHash = () => {
      const h = window.location.hash.replace("#", "");
      if (h === "sobre" || h === "cardapio" || h === "ofertas" || h === "categorias") {
        setTimeout(() => {
          document.getElementById(h)?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 100);
      }
    };
    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, []);

  useEffect(() => {
    const onCartSync = () => setCart(getSavedCart());
    const onProfileSync = () => {
      const saved = getSavedCustomer();
      setSelectedRegionName(
        saved.mode === "retirada" ? "retirada" : saved.regionName || "Vargem Grande",
      );
    };
    window.addEventListener("cart-updated", onCartSync);
    window.addEventListener("storage", onCartSync);
    window.addEventListener("customer-profile-updated", onProfileSync);
    return () => {
      window.removeEventListener("cart-updated", onCartSync);
      window.removeEventListener("storage", onCartSync);
      window.removeEventListener("customer-profile-updated", onProfileSync);
    };
  }, []);

  const scrollToSection = (sectionId: string) => {
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 60);
  };

  const pickCat = (c: string) => {
    // Se a categoria solicitada existir exatamente, usa; senão faz match parcial
    const match = categories.find((catItem) => catItem.toLowerCase().includes(c.toLowerCase()));
    setCat(match || (c === "Todos" ? "Todos" : c));
    scrollToSection("cardapio");
  };

  const normalizeStr = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const q = normalizeStr(search.trim());
  const list = useMemo(() => {
    const filtered = products.filter(
      (p) =>
        (cat === "Todos" || p.category === cat) &&
        (!q || normalizeStr(`${p.name} ${p.description} ${p.category}`).includes(q)),
    );
    if (!q) return filtered;
    return [...filtered].sort((a, b) => {
      const aStarts = normalizeStr(a.name).startsWith(q) ? 0 : 1;
      const bStarts = normalizeStr(b.name).startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      const aStock = (a.stock_quantity ?? 100) > 0 ? 0 : 1;
      const bStock = (b.stock_quantity ?? 100) > 0 ? 0 : 1;
      return aStock - bStock;
    });
  }, [products, cat, q]);

  // Resultados instantâneos na barra de busca do topo (a partir da 1ª letra)
  const instantSearchResults = useMemo(() => {
    if (!q) return [];
    const matched = products.filter((p) =>
      normalizeStr(`${p.name} ${p.description} ${p.category}`).includes(q),
    );
    return matched
      .sort((a, b) => {
        const aStarts = normalizeStr(a.name).startsWith(q) ? 0 : 1;
        const bStarts = normalizeStr(b.name).startsWith(q) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        const aStock = (a.stock_quantity ?? 100) > 0 ? 0 : 1;
        const bStock = (b.stock_quantity ?? 100) > 0 ? 0 : 1;
        return aStock - bStock;
      })
      .slice(0, 8);
  }, [products, q]);

  const renderHighlighted = (text: string, query: string) => {
    const cleanQ = query.trim();
    if (!cleanQ) return text;
    const idx = text.toLowerCase().indexOf(cleanQ.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="rounded bg-[#facc15]/30 px-0.5 text-[#facc15] font-black">
          {text.slice(idx, idx + cleanQ.length)}
        </mark>
        {text.slice(idx + cleanQ.length)}
      </>
    );
  };

  const [promosConfig, setPromosConfig] = useState(() => getSitePromotions());

  useEffect(() => {
    const handlePromosUpdate = () => {
      setPromosConfig(getSitePromotions());
    };
    window.addEventListener("adega-promos-updated", handlePromosUpdate);
    window.addEventListener("adega-photos-updated", handlePromosUpdate);
    window.addEventListener("storage", handlePromosUpdate);
    return () => {
      window.removeEventListener("adega-promos-updated", handlePromosUpdate);
      window.removeEventListener("adega-photos-updated", handlePromosUpdate);
      window.removeEventListener("storage", handlePromosUpdate);
    };
  }, []);

  // Produtos destacados para a seção de OFERTAS ESPECIAIS (Bebidas selecionadas com foto e preços promocionais)
  const promoProducts = useMemo(() => {
    const result: Array<(typeof products)[number] & { discountBadge: string; originalPrice: number }> = [];

    // Filtra para garantir que apenas bebidas com fotos elegantes apareçam nas ofertas principais (não doces/balas por padrão)
    const validDrinkProducts = products.filter((p) => {
      const lower = (p.name || "").toLowerCase();
      return !lower.includes("bala") && !lower.includes("guloseima");
    });

    promosConfig.forEach((cfg, idx) => {
      // 1. Tenta achar pelo productId
      let found = products.find((p) => p.id === cfg.productId);

      // 2. Fallback inteligente por nome ou categoria caso o ID seja novo
      if (!found) {
        if (idx === 0) {
          found = products.find((p) => p.name.toLowerCase().includes("chivas")) ||
                  products.find((p) => p.category.toLowerCase().includes("whisky"));
        } else if (idx === 1) {
          found = products.find((p) => p.name.toLowerCase().includes("skol")) ||
                  products.find((p) => p.name.toLowerCase().includes("cerveja") || p.category.toLowerCase().includes("cerveja"));
        } else if (idx === 2) {
          found = products.find((p) => p.name.toLowerCase().includes("red label")) ||
                  products.find((p) => p.name.toLowerCase().includes("itaipava") || p.name.toLowerCase().includes("heineken"));
        } else {
          found = products.find((p) => p.name.toLowerCase().includes("jack daniel")) ||
                  products.find((p) => p.name.toLowerCase().includes("energetico") || p.name.toLowerCase().includes("red bull"));
        }
      }

      // 3. Fallback para outro produto da loja que ainda não esteja no resultado
      if (!found || result.some((r) => r.id === found!.id)) {
        found = validDrinkProducts.find((p) => !result.some((r) => r.id === p.id));
      }

      if (found) {
        const promoPrice = cfg.promoPrice && cfg.promoPrice > 0 ? cfg.promoPrice : found.price;
        const originalPrice = cfg.originalPrice && cfg.originalPrice > promoPrice
          ? cfg.originalPrice
          : Number((promoPrice * 1.15).toFixed(2));

        result.push({
          ...found,
          price: promoPrice,
          originalPrice,
          discountBadge: cfg.badge || (idx === 0 ? "🔥 MAIS VENDIDO" : idx === 1 ? "⚡ OFERTA LIMITADA" : "DESCONTO ESPECIAL"),
        });
      }
    });

    return result;
  }, [products, promosConfig]);

  const items = useMemo(
    () => products.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] ?? 0 })),
    [cart, products],
  );
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const totalWithFreight = total + (items.length > 0 ? freightCost : 0);
  const count = items.reduce((s, i) => s + i.qty, 0);

  const change = (id: string, d: number) => {
    setRequestKey(null);
    const current = getSavedCart();
    const q = (current[id] ?? 0) + d;
    const n = { ...current };
    if (q <= 0) delete n[id];
    else n[id] = q;
    setCart(n);
    saveCart(n);
  };

  const [step, setStep] = useState<"cart" | "dados" | "revisao">("cart");
  const [delivery, setDelivery] = useState<DeliveryInfo>({
    mode: "entrega",
    name: "",
    phone: "",
    address: "",
  });

  const handleWhatsAppCheckout = () => {
    const saved = getSavedCustomer();
    const deliv = toDeliveryInfo(saved);
    if (!validDelivery(deliv)) {
      toast.info("Identifique-se e confira os dados de entrega para concluir.");
      setOpen(false);
      navigate({ to: "/entrar" });
      return;
    }
    setDelivery(deliv);
    checkout(true, deliv);
  };

  const checkout = async (viaWhatsApp: boolean, customDelivery?: DeliveryInfo) => {
    const activeDelivery = customDelivery ?? delivery;
    if (pending || !items.length || !validDelivery(activeDelivery)) return;
    const key = requestKey ?? crypto.randomUUID();
    setRequestKey(key);
    setPending(true);
    const popup = viaWhatsApp ? window.open("about:blank", "_blank") : null;
    try {
      const orderItems = items.map((i) => ({ productId: i.id, quantity: i.qty }));
      const isUuid =
        selectedRate?.id &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(selectedRate.id);
      if (activeDelivery.mode === "entrega" && selectedRate && selectedRate.price > 0 && isUuid) {
        orderItems.push({ productId: selectedRate.id, quantity: 1 });
      }
      const order = await submitOrder({
        data: {
          requestKey: key,
          items: orderItems,
          paymentMethod: payment,
          delivery: activeDelivery,
        },
      });
      if (viaWhatsApp) {
        const orderCode = order.id.slice(0, 8).toUpperCase();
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
        const freightText =
          activeDelivery.mode === "entrega" && selectedRate
            ? `\n• 🛵 Taxa de Entrega (${selectedRate.name}): ${brl(selectedRate.price)}`
            : "";

        const msg = [
          `⚡ *WILLIAN ADEGA ELÉTRICA* ⚡`,
          `📋 *Comanda / Pedido:* #${orderCode}`,
          `🕒 *Data/Hora:* ${now}`,
          `────────────────────────`,
          `🛒 *ITENS DO PEDIDO:*`,
          itemsText + freightText,
          `────────────────────────`,
          `💰 *Total a Pagar:* ${brl(order.total)}`,
          `💳 *Forma de Pagamento:* ${payment}`,
          `────────────────────────`,
          activeDelivery.mode === "entrega"
            ? `🛵 *Modo:* Entrega em Domicílio\n📍 *Endereço:* ${activeDelivery.address ?? "Não informado"}\n🏘️ *Região:* ${selectedRate?.name ?? "Padrão"}`
            : `🏪 *Modo:* Retirada no Balcão da Loja`,
          `👤 *Cliente:* ${activeDelivery.name} · ${activeDelivery.phone}`,
          `────────────────────────`,
          `_Pedido registrado com sucesso no sistema. Bebidas geladas a caminho!_`,
        ].join("\n");

        const url = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`;
        if (popup) {
          popup.opener = null;
          popup.location.href = url;
        } else window.location.href = url;
      }
      toast.success(
        viaWhatsApp
          ? "Pedido registrado. Aguardando confirmação da loja."
          : "Pedido feito! A loja vai confirmar em instantes.",
      );
      clearCart();
      setCart({});
      setStep("cart");
      setOpen(false);
    } catch (e) {
      popup?.close();
      toast.error(e instanceof Error ? e.message : "Não foi possível registrar o pedido.");
    } finally {
      setPending(false);
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const userInitial = ((userName || userEmail || "C").trim()[0] || "C").toUpperCase();

  // Logo Oficial Sofisticado com Monograma "W" e Tipografia Adega Elétrica
  const logo = (
    <Link
      to="/"
      onClick={scrollToTop}
      title="Voltar ao topo do site"
      className="group flex shrink-0 items-center gap-3 transition hover:opacity-95"
    >
      <div className="relative">
        <span className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border-2 border-[#facc15] bg-gradient-to-br from-[#1c2230] to-[#0a0c10] font-display text-lg sm:text-xl font-black text-[#facc15] shadow-[0_0_20px_rgba(250,204,21,0.35)] transition-transform duration-300 group-hover:scale-105">
          W
        </span>
        <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-[#facc15] text-[9px] text-[#090b10] font-black">
          ⚡
        </span>
      </div>
      <div className="leading-tight">
        <span className="block font-display text-sm sm:text-base font-extrabold tracking-tight text-white">
          WILLIAN <span className="text-[#facc15]">ADEGA ELÉTRICA</span>
        </span>
      </div>
    </Link>
  );

  const actions = (
    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
      {userEmail ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            title="Acessar Minha Conta"
            className="group flex items-center gap-2 rounded-full border border-white/10 bg-[#161a24]/90 py-1 pl-1.5 pr-3 shadow-sm backdrop-blur-md transition-all duration-300 hover:border-[#facc15]/70 hover:bg-[#1f2433]"
          >
            <div className="hidden text-right leading-tight sm:block">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#facc15]">
                Minha Conta
              </span>
              <span className="block max-w-[8rem] truncate text-xs font-extrabold text-white">
                {userName || userEmail.split("@")[0]}
              </span>
            </div>
            <span
              aria-label={`Conta de ${userName || userEmail}`}
              className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#facc15] bg-[#facc15] font-display text-xs font-black text-[#090b10] shadow-sm transition-transform duration-300 group-hover:scale-105"
            >
              {userInitial}
            </span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setAuthGateMode("choose");
            setOpenCartAfterAuth(false);
            setAuthGateOpen(true);
          }}
          className="flex items-center gap-2 rounded-full border border-white/10 bg-[#161a24]/90 px-3.5 py-2 text-xs font-bold text-white shadow-sm backdrop-blur-md transition-all duration-300 hover:border-[#facc15]/70 hover:text-[#facc15] sm:text-sm"
        >
          <div className="hidden text-right leading-tight md:block">
            <span className="block text-[10px] text-[#94a3b8]">Olá, bem-vindo(a)</span>
            <span className="block font-bold">Entrar / Cadastrar</span>
          </div>
          <UserCircle className="h-5 w-5 text-[#facc15] sm:h-6 sm:w-6" />
        </button>
      )}

      {/* Botão de Acesso Rápido ao Carrinho com quantidade e total atualizado */}
      <button
        type="button"
        aria-label="Abrir carrinho"
        onClick={handleOpenCart}
        className={`relative flex items-center gap-2 rounded-2xl border px-2.5 sm:px-3.5 h-10 sm:h-11 shadow-sm backdrop-blur-md transition-all duration-300 cursor-pointer ${
          count > 0
            ? "border-[#facc15]/60 bg-[#facc15]/15 text-[#facc15] hover:bg-[#facc15]/25"
            : "border-white/10 bg-[#161a24]/90 text-white hover:border-[#facc15]/70 hover:text-[#facc15]"
        }`}
      >
        <div className="relative">
          <ShoppingCart className="h-5 w-5" />
          {count > 0 && (
            <span className="absolute -right-2 -top-2 grid h-4 min-w-[16px] px-1 place-items-center rounded-full bg-[#facc15] text-[10px] font-black text-[#090b10] shadow-[0_0_10px_rgba(250,204,21,0.5)]">
              {count}
            </span>
          )}
        </div>
        {count > 0 && (
          <span className="hidden sm:inline font-mono text-xs font-black text-white">
            {brl(total)}
          </span>
        )}
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Menu de Navegação"
          className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-white/10 bg-[#161a24]/90 text-white shadow-sm backdrop-blur-md transition-all duration-300 hover:border-[#facc15]/70 hover:text-[#facc15] hover:scale-105"
        >
          <MenuIcon className="h-5 w-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-56 rounded-2xl border-white/10 bg-[#10141d]/95 p-2 shadow-2xl backdrop-blur-2xl text-white"
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <DropdownMenuItem
            onSelect={() => scrollToSection("ofertas")}
            className="cursor-pointer rounded-xl font-bold text-[#facc15] flex items-center gap-2"
          >
            <Flame className="h-4 w-4" /> Ofertas Imperdíveis
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => scrollToSection("categorias")}
            className="cursor-pointer rounded-xl font-medium"
          >
            Categorias Visuais
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => scrollToSection("cardapio")}
            className="cursor-pointer rounded-xl font-medium"
          >
            Cardápio Completo
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => scrollToSection("sobre")}
            className="cursor-pointer rounded-xl font-medium"
          >
            Sobre & Localização
          </DropdownMenuItem>
          <div className="my-1 border-t border-white/10" />
          <DropdownMenuItem
            onSelect={() => setTimeout(() => handleOpenCart(), 60)}
            className="cursor-pointer rounded-xl font-medium"
          >
            Meu Carrinho ({count})
          </DropdownMenuItem>
          <div className="my-1 border-t border-white/10" />
          {userEmail ? (
            <>
              <DropdownMenuItem
                onSelect={() => setTimeout(() => setAccountModalOpen(true), 60)}
                className="cursor-pointer rounded-xl font-semibold text-[#facc15]"
              >
                Minha Conta (Cadastro)
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => handleSignOut()}
                className="cursor-pointer rounded-xl font-semibold text-rose-400"
              >
                Sair da Conta
              </DropdownMenuItem>
            </>
          ) : (
            <>
              <DropdownMenuItem
                onSelect={() => {
                  setTimeout(() => {
                    setAuthGateMode("login");
                    setOpenCartAfterAuth(false);
                    setAuthGateOpen(true);
                  }, 60);
                }}
                className="cursor-pointer rounded-xl font-semibold text-white"
              >
                Entrar na Conta
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  setTimeout(() => {
                    setAuthGateMode("register");
                    setOpenCartAfterAuth(false);
                    setAuthGateOpen(true);
                  }, 60);
                }}
                className="cursor-pointer rounded-xl font-semibold text-[#facc15]"
              >
                Cadastrar-se
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <div id="topo" className="min-h-screen bg-[#07090e] text-[#f8fafc] selection:bg-[#facc15] selection:text-[#090b10]">
      {/* ============================================================ */}
      {/* 1. HEADER FIXO COM BUSCA INSTANTÂNEA ACESSÍVEL NO TOPO       */}
      {/* ============================================================ */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07090e]/90 backdrop-blur-2xl transition-all duration-300">
        <div className="mx-auto max-w-7xl px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            {logo}

            {/* Barra de Pesquisa com Lupa no Topo (Desktop) */}
            <div ref={topSearchBoxRef} className="relative hidden md:block flex-1 max-w-md mx-2">
              <label className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-[#0e121b] px-3.5 py-2 shadow-inner focus-within:border-[#facc15] focus-within:ring-2 focus-within:ring-[#facc15]/25 transition">
                <Search className="h-4 w-4 shrink-0 text-[#facc15]" />
                <input
                  ref={topSearchInputRef}
                  type="text"
                  value={search}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder="Buscar bebidas... (pressione /)"
                  aria-label="Buscar bebidas no topo do site"
                  className="w-full bg-transparent text-xs sm:text-sm font-medium text-white placeholder:text-[#64748b] outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      topSearchInputRef.current?.focus();
                    }}
                    className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-[#94a3b8] hover:text-white transition"
                    aria-label="Limpar busca"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </label>

              {/* Dropdown de Resultados Instantâneos (Desktop) */}
              {searchFocused && q.length >= 1 && (
                <div className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl border border-[#facc15]/30 bg-[#0c1018]/98 shadow-2xl backdrop-blur-2xl overflow-hidden">
                  <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                    <span className="text-[#facc15]">
                      {instantSearchResults.length} resultado(s) encontrado(s)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        scrollToSection("cardapio");
                      }}
                      className="text-white hover:text-[#facc15] transition"
                    >
                      Ver no cardápio →
                    </button>
                  </div>
                  {instantSearchResults.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#94a3b8]">
                      Nenhuma bebida encontrada para &ldquo;{search}&rdquo;.
                    </div>
                  ) : (
                    <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                      {instantSearchResults.map((p) => {
                        const qty = cart[p.id] ?? 0;
                        const stock = p.stock_quantity ?? 100;
                        const out = stock <= 0;
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-white/5 transition"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className="h-10 w-10 rounded-xl bg-[#07090e] border border-white/10 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                                <ProductPhoto
                                  url={p.image_url}
                                  name={p.name}
                                  description={p.description}
                                  objectFit="contain"
                                  className="h-full w-full object-contain"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-white truncate">
                                  {renderHighlighted(p.name, search)}
                                </p>
                                <p className="text-[10px] text-[#94a3b8] truncate">
                                  {p.category} · <span className="font-black text-[#facc15]">{brl(p.price)}</span>
                                </p>
                              </div>
                            </div>
                            {out ? (
                              <span className="text-[10px] font-bold text-rose-400">Esgotado</span>
                            ) : qty === 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  change(p.id, 1);
                                  toast.success(`${p.name} adicionado ao carrinho!`);
                                }}
                                className="flex items-center gap-1 rounded-xl bg-[#facc15] hover:bg-amber-300 px-2.5 py-1.5 text-[11px] font-black text-[#090b10] transition cursor-pointer shrink-0"
                              >
                                <Plus className="h-3.5 w-3.5" /> Add
                              </button>
                            ) : (
                              <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#141824] p-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => change(p.id, -1)}
                                  className="grid h-6 w-6 place-items-center rounded-lg bg-white/10 text-white"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="w-5 text-center text-xs font-black text-[#facc15]">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => change(p.id, 1)}
                                  className="grid h-6 w-6 place-items-center rounded-lg bg-[#facc15] text-[#090b10]"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Links Rápidos de Navegação no Desktop */}
            <nav className="hidden xl:flex items-center gap-5 text-sm font-semibold text-[#94a3b8]">
              <a
                href="#ofertas"
                className="flex items-center gap-1.5 text-[#facc15] font-extrabold transition hover:text-amber-300"
              >
                <Flame className="h-4 w-4" /> Ofertas
              </a>
              <a href="#categorias" className="transition hover:text-white">
                Categorias
              </a>
              <a href="#cardapio" className="transition hover:text-white">
                Cardápio
              </a>
              <a href="#sobre" className="transition hover:text-white">
                Localização
              </a>
            </nav>

            {actions}
          </div>

          {/* Barra de Pesquisa com Lupa Sempre Acessível no Celular */}
          <div className="relative mt-2.5 md:hidden">
            <label className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#0e121b] px-3 py-2 shadow-inner focus-within:border-[#facc15] focus-within:ring-2 focus-within:ring-[#facc15]/25">
              <Search className="h-4 w-4 shrink-0 text-[#facc15]" />
              <input
                type="text"
                value={search}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Buscar cerveja, whisky, gelo, petiscos..."
                aria-label="Buscar produtos no celular"
                className="w-full bg-transparent text-sm font-medium text-white placeholder:text-[#64748b] outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-[#94a3b8] hover:text-white"
                  aria-label="Limpar busca"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>

            {/* Dropdown Instantâneo Mobile (a partir da 1ª letra) */}
            {searchFocused && q.length >= 1 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl border border-[#facc15]/30 bg-[#0c1018]/98 shadow-2xl backdrop-blur-2xl overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                  <span className="text-[#facc15]">
                    {instantSearchResults.length} encontrado(s)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchFocused(false);
                      scrollToSection("cardapio");
                    }}
                    className="text-white font-bold"
                  >
                    Ver todos ↓
                  </button>
                </div>
                {instantSearchResults.length === 0 ? (
                  <div className="p-3.5 text-center text-xs text-[#94a3b8]">
                    Nenhum item para &ldquo;{search}&rdquo;.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                    {instantSearchResults.map((p) => {
                      const qty = cart[p.id] ?? 0;
                      const stock = p.stock_quantity ?? 100;
                      const out = stock <= 0;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-3 py-2"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <div className="h-10 w-10 rounded-xl bg-[#07090e] border border-white/10 p-1 shrink-0 flex items-center justify-center">
                              <ProductPhoto
                                url={p.image_url}
                                name={p.name}
                                description={p.description}
                                objectFit="contain"
                                className="h-full w-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-white truncate">
                                {renderHighlighted(p.name, search)}
                              </p>
                              <p className="text-[11px] font-black text-[#facc15]">
                                {brl(p.price)}
                              </p>
                            </div>
                          </div>
                          {out ? (
                            <span className="text-[10px] font-bold text-rose-400">Esgotado</span>
                          ) : qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                change(p.id, 1);
                                toast.success(`${p.name} adicionado!`);
                              }}
                              className="flex items-center gap-1 rounded-xl bg-[#facc15] px-3 py-2 text-xs font-black text-[#090b10] active:scale-95 shrink-0"
                            >
                              <Plus className="h-3.5 w-3.5" /> Add
                            </button>
                          ) : (
                            <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#141824] p-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => change(p.id, -1)}
                                className="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-white"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-5 text-center text-xs font-black text-[#facc15]">{qty}</span>
                              <button
                                type="button"
                                onClick={() => change(p.id, 1)}
                                className="grid h-7 w-7 place-items-center rounded-lg bg-[#facc15] text-[#090b10]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ============================================================ */}
      {/* 2. BANNER INICIAL CINEMATOGRÁFICO                            */}
      {/* ============================================================ */}
      <section className="relative flex items-center justify-center overflow-hidden px-4 py-8 sm:py-16 sm:px-6 lg:min-h-[85vh] lg:py-24">
        {/* Iluminação de Fundo & Efeitos de Gradiente e Vidro */}
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute left-1/2 top-10 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-gradient-to-b from-[#facc15]/15 via-amber-600/5 to-transparent blur-[120px]" />
          <div className="absolute right-0 top-1/3 h-96 w-96 rounded-full bg-blue-600/10 blur-[140px]" />
          <div className="absolute left-0 bottom-10 h-80 w-80 rounded-full bg-[#facc15]/10 blur-[130px]" />
        </div>

        <div className="mx-auto grid max-w-7xl items-center gap-8 sm:gap-12 lg:grid-cols-12 lg:gap-8">
          {/* Coluna de Texto & Impacto */}
          <div className="space-y-4 sm:space-y-6 text-center lg:col-span-7 lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#facc15]/40 bg-[#facc15]/10 px-3.5 py-1.5 text-[11px] sm:text-sm font-bold text-[#facc15] backdrop-blur-md shadow-[0_0_15px_rgba(250,204,21,0.2)] animate-pulse">
              <Zap className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current" />
              <span>A Adega mais rápida da região · Colônia (Zona Sul)</span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-white leading-[1.08]">
              Sede de quê? <br />
              <span className="bg-gradient-to-r from-[#facc15] via-amber-300 to-[#fde047] bg-clip-text text-transparent drop-shadow-[0_4px_30px_rgba(250,204,21,0.35)]">
                A gente resolve agora.
              </span>
            </h1>

            <p className="mx-auto max-w-xl text-sm sm:text-lg text-[#94a3b8] leading-relaxed lg:mx-0">
              Cervejas estalando de geladas, whiskys selecionados, destilados, combos e gelo.
              Faça seu pedido online e receba no conforto da sua casa em <strong className="text-white font-extrabold">30 a 45 minutos</strong>.
            </p>

            {/* Ações e Botão Amarelo com Brilho Suave */}
            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 pt-1 sm:pt-2 lg:justify-start">
              <a
                href="#cardapio"
                className="group relative inline-flex w-full sm:w-auto items-center justify-center gap-3 rounded-2xl bg-[#facc15] px-7 py-3.5 sm:px-8 sm:py-4 font-display text-sm sm:text-base font-black uppercase tracking-wider text-[#090b10] shadow-[0_0_35px_rgba(250,204,21,0.45)] transition-all duration-300 hover:scale-105 hover:bg-amber-300 hover:shadow-[0_0_50px_rgba(250,204,21,0.65)] active:scale-95"
              >
                <ShoppingBag className="h-5 w-5" />
                <span>Explorar Cardápio</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </a>

              <a
                href="#ofertas"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-3.5 sm:py-4 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white backdrop-blur-xl transition-all duration-300 hover:border-[#facc15]/60 hover:bg-white/10 hover:text-[#facc15]"
              >
                <Flame className="h-4 w-4 text-[#facc15]" />
                <span>Ver Ofertas 🔥</span>
              </a>
            </div>

            {/* Badges de Confiança */}
            <div className="pt-2 sm:pt-4 flex flex-wrap items-center justify-center gap-2 sm:gap-4 text-[11px] sm:text-xs font-semibold text-[#94a3b8] lg:justify-start">
              <span className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#121622]/80 px-2.5 py-1.5 sm:px-3">
                <Snowflake className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-cyan-400" /> Trincando de Gelada
              </span>
              <span className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#121622]/80 px-2.5 py-1.5 sm:px-3">
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#facc15]" /> 09h às 22h
              </span>
              <span className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#121622]/80 px-2.5 py-1.5 sm:px-3">
                <Bike className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-400" /> 30-45 min
              </span>
            </div>
          </div>

          {/* Coluna Visual: Logo Oficial da Adega Elétrica com Glow Elétrico e Card de Status */}
          <div className="relative mx-auto w-full max-w-xs sm:max-w-md lg:col-span-5">
            <div className="relative">
              <div className="absolute -inset-4 rounded-[2.5rem] bg-electric opacity-25 blur-3xl" />
              <div className="relative aspect-square w-full rounded-3xl overflow-hidden border border-white/15 bg-gradient-to-b from-[#0e1320] via-[#090c14] to-[#06080d] shadow-glow flex flex-col items-center justify-center p-6 sm:p-8">
                {/* Efeito de raios elétricos animados em movimento */}
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.28)_0%,rgba(250,204,21,0.12)_45%,transparent_72%)] animate-pulse" />
                <svg
                  viewBox="0 0 300 300"
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-70 animate-[spin_14s_linear_infinite]"
                  aria-hidden="true"
                >
                  <defs>
                    <filter id="electricGlow">
                      <feGaussianBlur stdDeviation="2.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <path
                    d="M150 18 L142 52 L160 56 L146 92"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    filter="url(#electricGlow)"
                  />
                  <path
                    d="M275 135 L240 128 L236 146 L202 138"
                    fill="none"
                    stroke="#facc15"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    filter="url(#electricGlow)"
                  />
                  <path
                    d="M25 165 L62 158 L58 176 L94 168"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    filter="url(#electricGlow)"
                  />
                  <path
                    d="M65 55 L92 78 L80 90 L108 110"
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth="2"
                    strokeLinecap="round"
                    filter="url(#electricGlow)"
                  />
                  <path
                    d="M235 60 L208 82 L220 94 L192 114"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2"
                    strokeLinecap="round"
                    filter="url(#electricGlow)"
                  />
                </svg>

                {/* Emblema Oficial da Adega Elétrica com anel elétrico pulsante */}
                <div className="relative z-10 mb-14 flex flex-col items-center">
                  <div className="relative p-1.5 rounded-full bg-gradient-to-tr from-[#facc15] via-sky-400 to-[#facc15] shadow-[0_0_55px_rgba(56,189,248,0.55),0_0_25px_rgba(250,204,21,0.45)] animate-pulse">
                    <div className="h-44 w-44 sm:h-56 sm:w-56 rounded-full overflow-hidden bg-black border-2 border-[#facc15]/80">
                      <img
                        src="/logo-adega-eletrica.jpg"
                        alt="Logo Oficial Willian Adega Elétrica"
                        loading="eager"
                        className="h-full w-full object-cover scale-105 transition-transform duration-700 hover:scale-110"
                      />
                    </div>
                  </div>
                </div>

                {/* Card Flutuante de Status */}
                <div className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-5 sm:right-5 rounded-2xl border border-white/15 bg-[#0b0e17]/90 p-3.5 sm:p-4 shadow-2xl backdrop-blur-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#facc15] text-[#090b10] font-black">
                        ⚡
                      </span>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#facc15]">
                          Adega Online
                        </p>
                        <p className="text-sm font-extrabold text-white">
                          Prontos para Enviar
                        </p>
                      </div>
                    </div>
                    <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-400">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      ABERTO
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 3. CATEGORIAS MUITO MAIS BONITAS (CARDS COM ZOOM & EXPLORAR)  */}
      {/* ============================================================ */}
      <section id="categorias" className="scroll-mt-24 border-t border-white/10 bg-[#0a0d14]/60 py-16 sm:py-20 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 text-center sm:text-left flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#facc15]/30 bg-[#facc15]/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#facc15]">
                <Sparkles className="h-3.5 w-3.5" /> Variedade Premium
              </div>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                Categorias em Destaque
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#94a3b8]">
                Navegue pelas nossas melhores seleções com imagens profissionais e navegação fluida.
              </p>
            </div>
          </div>

          {/* Grid de Categorias Visuais Grandes (2 colunas no celular para navegação rápida) */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {VISUAL_CATEGORIES.map((catItem) => (
              <div
                key={catItem.name}
                onClick={() => pickCat(catItem.query)}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl sm:rounded-3xl border border-white/10 bg-[#0e121b] p-3.5 sm:p-6 shadow-sm backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 cursor-pointer ${catItem.border} ${catItem.glow}`}
              >
                <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${catItem.color} opacity-40 transition-opacity group-hover:opacity-80`} />

                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-2xl sm:text-4xl transition-transform duration-300 group-hover:scale-125">
                      {catItem.icon}
                    </span>
                    <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[9px] sm:text-[11px] font-bold text-white truncate">
                      {catItem.badge}
                    </span>
                  </div>

                  <h3 className="mt-3 sm:mt-5 font-display text-sm sm:text-xl font-extrabold text-white group-hover:text-[#facc15] transition-colors">
                    {catItem.name}
                  </h3>
                  <p className="mt-1 text-[11px] sm:text-xs text-[#94a3b8] line-clamp-2">
                    {catItem.subtitle}
                  </p>
                </div>

                <div className="mt-3 sm:mt-6 flex items-center justify-between border-t border-white/10 pt-2.5 sm:pt-4 text-[11px] sm:text-xs font-bold text-[#facc15]">
                  <span>Explorar</span>
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 4. SEÇÃO ESPECIAL DE PROMOÇÕES (OFERTAS QUE NÃO DÃO PRA PERDER)*/}
      {/* ============================================================ */}
      <section id="ofertas" className="scroll-mt-24 border-t border-white/10 bg-gradient-to-b from-[#0b0e17] via-[#07090e] to-[#07090e] py-16 sm:py-24 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/10 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-rose-400">
                  <Flame className="h-4 w-4 text-rose-500" />
                  Preços Imbatíveis
                </div>
              </div>
              <h2 className="mt-3 font-display text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
                🔥 OFERTAS QUE NÃO DÃO PRA PERDER
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#94a3b8]">
                Combos de cervejas, promoções de whisky, ofertas relâmpago e descontos especiais.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {promoProducts.map((p) => {
              const q = cart[p.id] ?? 0;
              return (
                <div
                  key={p.id}
                  className="group relative flex flex-col justify-between rounded-2xl sm:rounded-3xl border border-white/10 bg-[#0e121b]/90 p-3 sm:p-5 shadow-lg backdrop-blur-xl transition-all duration-300 hover:border-[#facc15]/60 hover:shadow-[0_0_30px_rgba(250,204,21,0.2)]"
                >
                  <span className="absolute left-2.5 top-2.5 sm:left-4 sm:top-4 z-10 rounded-full bg-rose-600 px-2 py-0.5 sm:px-3 sm:py-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-white shadow-md">
                    {p.discountBadge}
                  </span>

                  {/* Foto da Bebida com o Produto Aparecendo 100% Completo (Sem Cortar Garrafa) */}
                  <div className="relative mt-6 h-36 sm:h-56 md:h-64 w-full overflow-hidden rounded-xl sm:rounded-2xl bg-[#07090e] border border-white/10 flex items-center justify-center p-2">
                    <ProductPhoto
                      url={p.image_url}
                      name={p.name}
                      description={p.description}
                      objectFit="contain"
                      className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>

                  <div className="mt-3 sm:mt-4 flex-1">
                    <h3 className="font-display text-xs sm:text-base font-extrabold text-white group-hover:text-[#facc15] transition-colors line-clamp-2">
                      {p.name}
                    </h3>
                    <p className="mt-1 hidden sm:line-clamp-2 text-xs text-[#94a3b8]">
                      {p.description || "Bebida original trincando de gelada, pronta para consumo."}
                    </p>
                  </div>

                  {/* Preços Destacados em Amarelo com Valor Original Tachado */}
                  <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <span className="block text-[10px] sm:text-xs line-through text-[#64748b]">
                        {brl(p.originalPrice)}
                      </span>
                      <span className="text-lg sm:text-2xl font-black text-[#facc15] tracking-tight">
                        {brl(p.price)}
                      </span>
                    </div>

                    {q === 0 ? (
                      <button
                        type="button"
                        onClick={() => change(p.id, 1)}
                        className="flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#facc15] hover:bg-amber-300 text-[#090b10] px-3 py-2 text-xs font-black transition-transform duration-200 hover:scale-105 active:scale-95 cursor-pointer shadow-md"
                      >
                        <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        <span>Adicionar</span>
                      </button>
                    ) : (
                      <div className="flex items-center justify-center gap-1 rounded-xl border border-white/20 bg-[#161b26] p-1">
                        <button
                          type="button"
                          onClick={() => change(p.id, -1)}
                          className="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20 transition"
                          aria-label="Diminuir quantidade"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-black text-[#facc15]">
                          {q}
                        </span>
                        <button
                          type="button"
                          onClick={() => change(p.id, 1)}
                          className="grid h-7 w-7 place-items-center rounded-lg bg-[#facc15] text-[#090b10] hover:bg-amber-300 transition"
                          aria-label="Aumentar quantidade"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 5. CARDÁPIO COMPLETO DE BEBIDAS COM BUSCA E FILTROS           */}
      {/* ============================================================ */}
      <section id="cardapio" className="scroll-mt-24 border-t border-white/10 py-16 sm:py-20 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-black uppercase tracking-tight text-white sm:text-4xl">
                Cardápio de Bebidas
              </h2>
              <p className="mt-1 text-xs text-[#94a3b8] sm:text-sm">
                Escolha suas bebidas favoritas, trincando de geladas e prontas para entrega.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {(search || cat !== "Todos") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCat("Todos");
                  }}
                  className="rounded-xl border border-[#facc15]/50 bg-[#facc15]/10 px-3 py-1.5 text-xs font-bold text-[#facc15] transition hover:bg-[#facc15]/20"
                >
                  Limpar filtros ✕
                </button>
              )}
              <span className="rounded-xl border border-white/10 bg-[#0e121b] px-3.5 py-1.5 text-xs font-bold text-[#94a3b8]">
                {list.length} {list.length === 1 ? "bebida disponível" : "bebidas disponíveis"}
              </span>
            </div>
          </div>

          {/* Barra de Busca Inteligente com Filtro a partir da 1ª Letra */}
          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            <label className="flex flex-1 items-center gap-3 rounded-2xl border border-white/10 bg-[#0e121b] px-4 py-3 shadow-inner focus-within:border-[#facc15] focus-within:ring-2 focus-within:ring-[#facc15]/20">
              <Search className="h-5 w-5 shrink-0 text-[#facc15]" />
              <input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Busque por cerveja, whisky, energético, gelo, petiscos... (tecle /)"
                aria-label="Buscar produtos na adega"
                className="w-full bg-transparent text-sm font-medium text-white placeholder:text-[#64748b] outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="text-[#94a3b8] hover:text-white"
                  aria-label="Limpar busca"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
          </div>

          {/* Chips de Categorias (Carrossel horizontal no celular) */}
          <div className="mt-4 flex flex-nowrap overflow-x-auto pb-1.5 no-scrollbar sm:flex-wrap gap-2">
            {chips.map(({ name, icon: Icon }) => (
              <button
                key={name}
                type="button"
                onClick={() => setCat(name)}
                className={`shrink-0 flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  cat === name
                    ? "border-[#facc15] bg-[#facc15] text-[#090b10] shadow-[0_2px_15px_rgba(250,204,21,0.3)] font-black"
                    : "border-white/10 bg-[#0e121b] text-[#94a3b8] hover:text-white hover:border-white/20"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{name}</span>
              </button>
            ))}
          </div>

          {/* Sugestões Vinculadas para os itens já no carrinho */}
          {suggestions.length > 0 && (
            <div className="mt-5 rounded-2xl border border-[#facc15]/30 bg-gradient-to-r from-[#facc15]/10 via-[#0e121b] to-[#0e121b] p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#facc15]">
                  <Sparkles className="h-4 w-4" />
                  Combina com os itens do seu carrinho
                </span>
                <span className="text-[11px] text-[#94a3b8] hidden sm:inline">Adicione com 1 clique</span>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                {suggestions.map((sug) => {
                  const sStock = sug.stock_quantity ?? 100;
                  const out = sStock <= 0;
                  return (
                    <div
                      key={sug.id}
                      className="flex shrink-0 w-56 sm:w-64 items-center gap-2.5 rounded-xl border border-white/10 bg-[#0c1018] p-2"
                    >
                      <div className="h-11 w-11 rounded-lg bg-[#07090e] border border-white/10 p-1 shrink-0 flex items-center justify-center">
                        <ProductPhoto
                          url={sug.image_url}
                          name={sug.name}
                          description={sug.description}
                          objectFit="contain"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">{sug.name}</p>
                        <p className="text-xs font-black text-[#facc15]">{brl(sug.price)}</p>
                      </div>
                      <button
                        type="button"
                        disabled={out}
                        onClick={() => {
                          change(sug.id, 1);
                          toast.success(`${sug.name} adicionado ao carrinho!`);
                        }}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#facc15] hover:bg-amber-300 text-[#090b10] font-black cursor-pointer disabled:opacity-40"
                        title="Adicionar sugestão"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Grid de Produtos com Fotos Maiores e Controles Diretos de Quantidade */}
          {list.length === 0 ? (
            <div className="mt-12 rounded-3xl border border-dashed border-white/10 bg-[#0e121b]/50 p-12 text-center backdrop-blur-md">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[#161a24] text-[#94a3b8]">
                <Search className="h-8 w-8" />
              </div>
              <h3 className="mt-4 font-display text-lg font-extrabold text-white">
                Nenhuma bebida encontrada
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm text-[#94a3b8]">
                Não encontramos resultados para &ldquo;{search}&rdquo;. Tente buscar por outro termo ou limpe os filtros.
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setCat("Todos");
                }}
                className="mt-6 rounded-xl font-bold border-white/20 text-white hover:bg-white/10"
              >
                Ver todas as bebidas
              </Button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {list.map((p) => {
                const q = cart[p.id] ?? 0;
                const stock = p.stock_quantity ?? 100;
                const isOutOfStock = stock <= 0;
                return (
                  <div
                    key={p.id}
                    className={`group relative flex flex-col justify-between rounded-2xl border bg-[#0e121b]/95 p-3.5 shadow-sm backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-[#facc15]/70 hover:shadow-[0_8px_25px_rgba(0,0,0,0.5)] ${
                      isOutOfStock ? "border-white/5 opacity-60" : "border-white/10"
                    }`}
                  >
                    {isOutOfStock && (
                      <span className="absolute right-2.5 top-2.5 z-10 rounded-md bg-rose-600/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                        Esgotado
                      </span>
                    )}

                    {/* Foto da Garrafa/Lata Inteira sem Cortar (Sem borda branca) */}
                    <div className="relative overflow-hidden rounded-xl bg-[#07090e] border border-white/5 flex items-center justify-center aspect-square p-2">
                      <ProductPhoto
                        url={p.image_url}
                        name={p.name}
                        description={p.description}
                        objectFit="contain"
                        className={`h-full w-full object-contain transition-transform duration-500 group-hover:scale-105 ${
                          isOutOfStock ? "grayscale" : ""
                        }`}
                      />
                    </div>

                    <div className="mt-3 flex-1">
                      <h3 className="font-sans text-xs sm:text-sm font-bold text-white group-hover:text-[#facc15] transition-colors line-clamp-1">
                        {p.name}
                      </h3>
                      <p className="text-[11px] text-[#94a3b8] line-clamp-1 mt-0.5">
                        {p.description || p.category}
                      </p>
                    </div>

                    {/* Preço em Amarelo Elétrico e Controles de Quantidade */}
                    <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between">
                      <span className="text-base sm:text-lg font-black text-[#facc15]">
                        {brl(p.price)}
                      </span>

                      {isOutOfStock ? (
                        <span className="text-[10px] font-bold text-[#64748b]">
                          Indisponível
                        </span>
                      ) : q === 0 ? (
                        <button
                          type="button"
                          onClick={() => change(p.id, 1)}
                          aria-label={`Adicionar ${p.name}`}
                          className="grid h-8 w-8 place-items-center rounded-xl bg-[#facc15] text-[#090b10] shadow-sm transition-transform duration-200 hover:scale-110 active:scale-95 cursor-pointer font-black"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1 rounded-xl border border-white/20 bg-[#161b26] p-0.5">
                          <button
                            type="button"
                            onClick={() => change(p.id, -1)}
                            className="grid h-6 w-6 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20 transition"
                            aria-label="Remover"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center text-xs font-black text-[#facc15]">
                            {q}
                          </span>
                          <button
                            type="button"
                            onClick={() => change(p.id, 1)}
                            className="grid h-6 w-6 place-items-center rounded-lg bg-[#facc15] text-[#090b10] hover:bg-amber-300 transition"
                            aria-label="Adicionar mais"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ============================================================ */}
      {/* 6. DIFERENCIAIS BENTO GRID (POR QUE COMPRAR CONOSCO)          */}
      {/* ============================================================ */}
      <section id="diferenciais" className="scroll-mt-24 border-t border-white/10 bg-[#0a0d14]/60 py-12">
        <BentoGrid
          onSelectRegion={(regName) => {
            const found = shippingRates.find(
              (r) => r.name.toLowerCase() === regName.toLowerCase(),
            );
            selectRegion(regName, found);
            scrollToSection("cardapio");
            toast.success(`Região de entrega selecionada: ${regName} (${brl(found?.price ?? 0)})`);
          }}
        />
      </section>

      {/* ============================================================ */}
      {/* 7. INSTAGRAM & REDES SOCIAIS                                 */}
      {/* ============================================================ */}
      <section className="border-t border-white/10 bg-gradient-to-b from-[#07090e] to-[#0a0d14] py-16 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-pink-500/30 bg-pink-500/10 px-4 py-1.5 text-xs font-extrabold text-pink-400">
            <span>📷 Comunidade Adega Elétrica</span>
          </div>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold text-white">
            Siga-nos no Instagram
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#94a3b8]">
            Acompanhe nossas promoções diárias, novos rótulos e bastidores no canal oficial.
          </p>
          <div className="mt-6">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888] px-6 py-3 font-display text-sm font-bold text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
            >
              <span>Seguir {INSTAGRAM_HANDLE}</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 8. RODAPÉ COMPLETO                                           */}
      {/* ============================================================ */}
      <footer id="sobre" className="scroll-mt-20 border-t border-white/10 bg-[#05070a] pt-14 pb-28 sm:pb-16 px-4 sm:px-6 text-sm text-[#94a3b8]">
        <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-4">
          {/* Coluna 1: Logo & Identidade */}
          <div className="space-y-4">
            {logo}
            <p className="text-xs leading-relaxed">
              Cervejas trincando de geladas, destilados, combos, energéticos e gelo com entrega rápida e atendimento de primeira todos os dias.
            </p>
            <button
              type="button"
              onClick={scrollToTop}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#facc15] hover:underline"
            >
              ↑ Voltar ao topo
            </button>
          </div>

          {/* Coluna 2: Horários & Funcionamento */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
              Horário de Funcionamento
            </h3>
            <p className="text-xs leading-relaxed">
              Todos os dias: <strong className="text-white">09:00 às 22:00</strong>
            </p>
            <p className="text-xs leading-relaxed text-[#94a3b8]">
              Entrega em domicílio e retirada no balcão da loja física na Zona Sul de São Paulo.
            </p>
          </div>

          {/* Coluna 3: Localização & Retirada */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
              Endereço Físico
            </h3>
            <p className="text-xs font-bold text-white flex items-start gap-1.5">
              <MapPin className="h-4 w-4 text-[#facc15] shrink-0 mt-0.5" />
              <span>{STORE_ADDRESS}</span>
            </p>
            <div className="pt-1">
              <a
                href={STORE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#facc15] hover:underline"
              >
                <span>Ver no Google Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Coluna 4: Canais de Atendimento */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
              Atendimento Direto
            </h3>
            <p className="text-xs">
              WhatsApp: <strong className="text-white">{WHATSAPP_DISPLAY}</strong>
            </p>
            <div className="flex gap-2 pt-2">
              <a
                href={`https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent("Olá! Vim pelo site da Willian Adega Elétrica.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-400 hover:bg-emerald-500/20"
              >
                <Bike className="h-3.5 w-3.5" /> Chamar WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-12 max-w-7xl border-t border-white/10 pt-6 text-center text-xs text-[#64748b]">
          © {new Date().getFullYear()} Willian Adega Elétrica · CNPJ e Operação Local em Marsilac, São Paulo - SP · Venda proibida para menores de 18 anos · Beba com moderação
        </div>
      </footer>

      {/* ============================================================ */}
      {/* DRAWER / CARRINHO LATERAL COM GLASSMORPHISM E SOFT UI        */}
      {/* ============================================================ */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm animate-in fade-in"
          onClick={() => setOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0e121b] p-6 shadow-2xl backdrop-blur-2xl animate-in slide-in-from-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-white">Sua Sacola</h2>
                <p className="text-xs text-[#94a3b8]">{count} item(s) selecionado(s)</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Fechar carrinho"
                className="grid h-8 w-8 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20 transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
              {items.length === 0 && (
                <div className="py-16 text-center">
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-[#94a3b8]">
                    <ShoppingCart className="h-6 w-6" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-white">Seu carrinho está vazio.</p>
                  <p className="text-xs text-[#94a3b8] mt-1">Adicione algumas bebidas trincando de geladas!</p>
                </div>
              )}

              {items.map((i) => (
                <div
                  key={i.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#141824] p-3"
                >
                  <ProductPhoto url={i.image_url} name={i.name} description={i.description} objectFit="cover" className="h-12 w-12 rounded-xl object-cover bg-[#07090e] border border-white/10" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold truncate text-white">{i.name}</p>
                    <p className="text-[11px] font-extrabold text-[#facc15]">
                      {brl(i.price)} {i.description ? `· ${i.description}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0a0d14] p-1">
                      <button
                        type="button"
                        onClick={() => change(i.id, -1)}
                        className="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                        aria-label="Diminuir"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center text-xs font-black text-[#facc15]">{i.qty}</span>
                      <button
                        type="button"
                        onClick={() => change(i.id, 1)}
                        className="grid h-7 w-7 place-items-center rounded-lg bg-[#facc15] text-[#090b10] hover:bg-amber-300"
                        aria-label="Aumentar"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => change(i.id, -i.qty)}
                      className="grid h-7 w-7 place-items-center rounded-lg text-[#94a3b8] hover:text-rose-400 hover:bg-rose-500/10 transition"
                      aria-label={`Remover ${i.name}`}
                      title="Remover item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {suggestions.length > 0 && (
                <section className="border-t border-white/10 pt-4 mt-4">
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#94a3b8]">
                    Combina com seu pedido:
                  </h3>
                  <div className="space-y-2">
                    {suggestions.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#141824]/80 p-2"
                      >
                        <ProductPhoto url={p.image_url} name={p.name} description={p.description} objectFit="cover" className="h-10 w-10 rounded-lg bg-[#07090e] border border-white/10 object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate text-white">{p.name}</p>
                          <p className="text-[11px] font-black text-[#facc15]">{brl(p.price)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => change(p.id, 1)}
                          className="grid h-7 w-7 place-items-center rounded-lg bg-[#facc15] text-[#090b10] hover:bg-amber-300 font-black cursor-pointer"
                          title="Adicionar à sacola"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Rodapé do Carrinho com Região / Frete e Checkout */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="rounded-2xl border border-white/10 bg-[#141824] p-3 space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
                  Região de Entrega (Frete)
                </label>
                <select
                  value={selectedRegionName}
                  onChange={(e) => {
                    const val = e.target.value;
                    const found = shippingRates.find(
                      (r) => r.name.toLowerCase() === val.toLowerCase(),
                    );
                    selectRegion(val, found);
                  }}
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0a0d14] px-3 text-xs font-bold text-white outline-none focus:border-[#facc15]"
                >
                  {shippingRates.map((rate) => (
                    <option key={rate.id} value={rate.name}>
                      🛵 {rate.name} — {brl(rate.price)}
                    </option>
                  ))}
                  <option value="retirada">🏪 Retirada no Balcão — Grátis</option>
                </select>
                <div className="flex justify-between text-xs text-[#94a3b8] pt-1">
                  <span>Subtotal:</span>
                  <span className="text-white font-bold">{brl(total)}</span>
                </div>
                <div className="flex justify-between text-xs text-[#94a3b8]">
                  <span>Frete ({selectedRegionName === "retirada" ? "Retirada" : selectedRate?.name}):</span>
                  <span className="font-bold text-[#facc15]">
                    {selectedRegionName === "retirada" ? "Grátis" : brl(freightCost)}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-baseline pt-1">
                <span className="text-sm font-bold uppercase tracking-wider text-[#94a3b8]">Total:</span>
                <span className="text-2xl font-black text-[#facc15]">{brl(totalWithFreight)}</span>
              </div>

              <Button
                disabled={!items.length || pending}
                onClick={() => {
                  setOpen(false);
                  navigate({ to: "/entrar" });
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#facc15] hover:bg-amber-300 py-4 font-display font-black text-sm text-[#090b10] shadow-[0_0_25px_rgba(250,204,21,0.35)] transition-all duration-200 hover:scale-[1.02] active:scale-98 disabled:opacity-40 cursor-pointer"
              >
                <ShoppingBag className="h-5 w-5" /> Finalizar / Retirar
              </Button>

              <Button
                variant="outline"
                disabled={!items.length || pending}
                onClick={handleWhatsAppCheckout}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 font-bold text-xs py-3.5 transition cursor-pointer"
              >
                <Bike className="h-4 w-4" /> Finalizar no WhatsApp
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* ============================================================ */}
      {/* BARRA FLUTUANTE DE ACESSO RÁPIDO AO CARRINHO (MOBILE/DESKTOP)*/}
      {/* Só aparece quando houver pelo menos 1 item adicionado        */}
      {/* ============================================================ */}
      {!open && count > 0 && (
        <div className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:right-6 sm:bottom-6 z-40">
          <button
            type="button"
            onClick={handleOpenCart}
            aria-label="Abrir carrinho de compras"
            className={`w-full sm:w-auto flex items-center justify-between sm:justify-center gap-3 rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 font-display shadow-2xl transition-all duration-300 cursor-pointer active:scale-95 ${
              count > 0
                ? "bg-[#facc15] text-[#090b10] shadow-[0_8px_30px_rgba(250,204,21,0.4)] hover:bg-amber-300"
                : "border border-white/15 bg-[#0e121b]/95 text-white backdrop-blur-xl hover:border-[#facc15]/60"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`relative grid h-8 w-8 place-items-center rounded-xl ${
                  count > 0 ? "bg-[#090b10]/15 text-[#090b10]" : "bg-[#facc15]/15 text-[#facc15]"
                }`}
              >
                <ShoppingCart className="h-4 w-4" />
                {count > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 grid h-4 min-w-[16px] px-1 place-items-center rounded-full bg-[#090b10] text-[10px] font-black text-[#facc15]">
                    {count}
                  </span>
                )}
              </span>
              <div className="text-left leading-tight">
                <span className="block text-xs font-black uppercase tracking-wider">
                  {count > 0 ? `Ver Carrinho (${count})` : "Meu Carrinho"}
                </span>
                <span
                  className={`block text-[11px] font-bold ${
                    count > 0 ? "text-[#090b10]/80" : "text-[#94a3b8]"
                  }`}
                >
                  {count > 0 ? `Subtotal: ${brl(total)}` : "Toque para abrir"}
                </span>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-black ${
                count > 0 ? "bg-[#090b10] text-[#facc15]" : "bg-white/10 text-white"
              }`}
            >
              {count > 0 ? brl(total) : "Abrir"}
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Modais Globais */}
      <AgeGateModal />
      <AuthGateModal
        open={authGateOpen}
        initialMode={authGateMode}
        onClose={() => setAuthGateOpen(false)}
        onSuccess={() => {
          setAuthGateOpen(false);
          if (openCartAfterAuth) {
            setOpen(true);
          }
        }}
      />
      <AccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        onSignOut={handleSignOut}
      />
      <FloatingSocialButtons />
    </div>
  );
}
