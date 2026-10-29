import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  UserCircle,
  Menu as MenuIcon,
  Search,
  Bike,
  Store,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Command,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import {
  Beer,
  Wine,
  GlassWater,
  Snowflake,
  Zap,
  ShoppingCart,
  Plus,
  Minus,
  X,
  Clock,
  MapPin,
} from "lucide-react";
import fachada from "@/assets/fachada.jpg.asset.json";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProductPhoto } from "@/components/product-photo";
import { recommendations, validDelivery, type DeliveryInfo } from "@/lib/store-rules";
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
  getCustomerSession,
  saveCustomerSession,
  clearCustomerSession,
} from "@/lib/cart";
import { AgeGateModal } from "@/components/age-gate-modal";
import { AuthGateModal } from "@/components/auth-gate-modal";
import { AccountModal } from "@/components/account-modal";
import { FloatingSocialButtons } from "@/components/floating-social-buttons";
import { ThemeToggle } from "@/components/theme-toggle";
import { BentoGrid } from "@/components/bento-grid";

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
      { title: "Willian Adega Elétrica — Bebida gelada na sua porta" },
      {
        name: "description",
        content:
          "Cervejas, destilados, energéticos e gelo entregues rapidinho. Peça pelo site da Willian Adega Elétrica.",
      },
      { property: "og:title", content: "Willian Adega Elétrica — Bebida gelada na sua porta" },
      {
        property: "og:description",
        content: "Cervejas, destilados, energéticos e gelo entregues rapidinho.",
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
  Vinhos: Wine,
  Energéticos: Zap,
  "Sem álcool": GlassWater,
  Gelo: Snowflake,
};

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Sugestões inteligentes rápidas para busca preditiva
const PREDICTIVE_TAGS = [
  { label: "🍺 Cervejas", cat: "Cervejas" },
  { label: "🥃 Whisky", query: "Whisky" },
  { label: "🧊 Gelo", cat: "Gelo" },
  { label: "⚡ Energéticos", cat: "Energéticos" },
  { label: "🍷 Vinhos", cat: "Vinhos" },
  { label: "🥜 Petiscos", cat: "Petiscos" },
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
  const suggestions = recommendations(products, cart);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))),
    [products],
  );
  const chips: { name: string; icon: typeof Beer }[] = [
    { name: "Todos", icon: Zap },
    ...categories.map((c) => ({ name: c, icon: catIcons[c] ?? GlassWater })),
  ];

  const [search, setSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Atalho inteligente de teclado (Ctrl+K ou /) para focar na busca
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        scrollToSection("cardapio");
      } else if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        scrollToSection("cardapio");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Estado da sessão do cliente autenticado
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

  // Controle de rolagem / arraste horizontal para as categorias do Cardápio
  const catScrollRef = useRef<HTMLDivElement | null>(null);
  const [catScrollPct, setCatScrollPct] = useState(0);
  const isDraggingCat = useRef(false);
  const dragStartX = useRef(0);
  const dragStartScrollLeft = useRef(0);

  const handleCatScroll = () => {
    const el = catScrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) {
      setCatScrollPct(0);
      return;
    }
    setCatScrollPct(Math.round((el.scrollLeft / max) * 100));
  };

  const scrollCategoriesBy = (delta: number) => {
    const el = catScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleSliderChange = (pct: number) => {
    setCatScrollPct(pct);
    const el = catScrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    el.scrollLeft = (pct / 100) * max;
  };

  useEffect(() => {
    // 1. Carrega sessão persistente do cliente
    const session = getCustomerSession();
    if (session?.email) {
      setUserEmail(session.email);
      setUserName(session.name);
    }

    // 2. Sincroniza com Supabase Auth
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
    if (!userEmail) {
      setAuthGateMode("choose");
      setOpenCartAfterAuth(true);
      setAuthGateOpen(true);
      return;
    }
    setOpen(true);
  };

  const handleSignOut = async () => {
    clearCustomerSession();
    setUserEmail(null);
    setUserName(null);
    await supabase.auth.signOut();
    toast.success("Você saiu da conta.");
  };

  // Suporte a rolagem automática caso venha de um link com #sobre ou #cardapio
  useEffect(() => {
    if (typeof window === "undefined") return;
    const checkHash = () => {
      const h = window.location.hash.replace("#", "");
      if (h === "sobre" || h === "cardapio" || h === "frete") {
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
    setCat(c);
    scrollToSection("cardapio");
  };

  const q = search.trim().toLowerCase();
  const list = products.filter(
    (p) =>
      (cat === "Todos" || p.category === cat) &&
      (!q || `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(q)),
  );
  const items = useMemo(
    () => products.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] ?? 0 })),
    [cart, products],
  );
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const totalWithFreight = total + (items.length > 0 ? freightCost : 0);
  const count = items.reduce((s, i) => s + i.qty, 0);

  const change = (id: string, d: number) => {
    setRequestKey(null);
    setCart((c) => {
      const q = (c[id] ?? 0) + d;
      const n = { ...c };
      if (q <= 0) delete n[id];
      else n[id] = q;
      saveCart(n);
      return n;
    });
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

  const logo = (
    <Link
      to="/"
      onClick={scrollToTop}
      title="Voltar ao topo do site"
      className="group flex shrink-0 items-center gap-2.5 transition hover:opacity-90"
    >
      <span className="grid h-10 w-10 place-items-center rounded-2xl border-2 border-primary bg-bolt font-display text-lg text-foreground shadow-sm transition-transform duration-300 group-hover:scale-105">
        W
      </span>
      <span className="hidden font-display text-sm font-extrabold tracking-tight sm:inline sm:text-base">
        WILLIAN <span className="text-electric">ADEGA ELÉTRICA</span>
      </span>
    </Link>
  );

  const actions = (
    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
      {/* Botão de Alternância de Tema Claro / Escuro */}
      <ThemeToggle />

      {userEmail ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            title="Acessar Minha Conta"
            className="group flex items-center gap-2 rounded-full border border-border/70 bg-card/85 py-1 pl-1 pr-2.5 shadow-sm backdrop-blur-md transition-all duration-300 hover:border-primary/70 hover:bg-card sm:pl-3 sm:pr-1.5"
          >
            <div className="hidden text-right leading-tight sm:block">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-primary">
                Minha Conta
              </span>
              <span className="block max-w-[8rem] truncate text-xs font-extrabold text-foreground">
                {userName || userEmail.split("@")[0]}
              </span>
            </div>
            <span
              aria-label={`Conta de ${userName || userEmail}`}
              className="grid h-8 w-8 place-items-center rounded-full border-2 border-primary bg-electric font-display text-sm font-black text-primary-foreground shadow-sm transition-transform duration-300 group-hover:scale-105"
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
          className="flex items-center gap-2 rounded-full border border-border/70 bg-card/85 px-3 py-1.5 text-xs font-bold shadow-sm backdrop-blur-md transition-all duration-300 hover:border-primary/70 hover:text-primary sm:text-sm"
        >
          <div className="hidden text-right leading-tight md:block">
            <span className="block text-[10px] text-muted-foreground">Olá, bem-vindo(a)</span>
            <span className="block font-bold">Entrar / Cadastrar</span>
          </div>
          <UserCircle className="h-5 w-5 text-primary sm:h-6 sm:w-6" />
        </button>
      )}

      {/* Botão de Carrinho com proteção: só abre se logado */}
      <button
        aria-label="Abrir carrinho"
        onClick={handleOpenCart}
        className="relative grid h-10 w-10 place-items-center rounded-full border border-border/70 bg-card/85 shadow-sm backdrop-blur-md transition-all duration-300 hover:border-primary/70 hover:text-primary hover:scale-105"
      >
        <ShoppingCart className="h-5 w-5" />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-electric text-[11px] font-black text-primary-foreground shadow-sm animate-in zoom-in">
            {count}
          </span>
        )}
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Menu"
          className="grid h-10 w-10 place-items-center rounded-full border border-border/70 bg-card/85 shadow-sm backdrop-blur-md transition-all duration-300 hover:border-primary/70 hover:text-primary hover:scale-105"
        >
          <MenuIcon className="h-5 w-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-56 rounded-2xl border-border/80 bg-card/95 p-2 shadow-xl backdrop-blur-xl"
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <DropdownMenuItem
            onSelect={() => scrollToSection("cardapio")}
            className="cursor-pointer rounded-xl font-medium"
          >
            Cardápio
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => scrollToSection("frete")}
            className="cursor-pointer rounded-xl font-medium"
          >
            Regiões & Frete
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => scrollToSection("sobre")}
            className="cursor-pointer rounded-xl font-medium"
          >
            Sobre nós
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => setTimeout(() => handleOpenCart(), 60)}
            className="cursor-pointer rounded-xl font-medium"
          >
            Meu carrinho
          </DropdownMenuItem>
          <div className="my-1 border-t border-border/60" />
          {userEmail ? (
            <>
              <DropdownMenuItem
                onSelect={() => setTimeout(() => setAccountModalOpen(true), 60)}
                className="cursor-pointer rounded-xl font-semibold text-primary"
              >
                Minha conta (Cadastro)
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => handleSignOut()}
                className="cursor-pointer rounded-xl font-semibold text-destructive"
              >
                Sair da conta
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
                className="cursor-pointer rounded-xl font-semibold text-foreground"
              >
                Entrar na conta
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  setTimeout(() => {
                    setAuthGateMode("register");
                    setOpenCartAfterAuth(false);
                    setAuthGateOpen(true);
                  }, 60);
                }}
                className="cursor-pointer rounded-xl font-semibold text-primary"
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
    <div id="topo" className="min-h-screen">
      {/* Barra Fixa Superior com Logo, Categorias, Busca Inteligente e Ações */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl shadow-sm transition-colors duration-300">
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-3 py-2.5 sm:px-5 sm:py-3 md:gap-4">
          {logo}

          {/* Menu de Categorias */}
          <DropdownMenu>
            <DropdownMenuTrigger className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-border/80 bg-card/90 px-2.5 py-2 text-xs font-bold uppercase transition-all duration-200 hover:border-primary/70 hover:text-primary sm:px-3.5 sm:text-sm">
              <span className="hidden sm:inline">Categorias</span>
              <span className="sm:hidden">Menu</span>
              <ChevronDown className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-56 rounded-2xl border-border/80 bg-card/95 p-2 shadow-xl backdrop-blur-xl"
              onCloseAutoFocus={(e) => e.preventDefault()}
            >
              {chips.map((c) => (
                <DropdownMenuItem
                  key={c.name}
                  onSelect={() => pickCat(c.name)}
                  className="flex cursor-pointer items-center justify-between rounded-xl font-medium"
                >
                  <span>{c.name}</span>
                  {cat === c.name && <span className="h-2 w-2 rounded-full bg-electric" />}
                </DropdownMenuItem>
              ))}
              <div className="my-1 border-t border-border/60" />
              <DropdownMenuItem
                onSelect={() => scrollToSection("sobre")}
                className="cursor-pointer rounded-xl text-xs font-semibold text-muted-foreground hover:text-primary"
              >
                Sobre nós & Contato
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  setTimeout(() => {
                    if (userEmail) {
                      setAccountModalOpen(true);
                    } else {
                      setAuthGateMode("register");
                      setOpenCartAfterAuth(false);
                      setAuthGateOpen(true);
                    }
                  }, 60);
                }}
                className="cursor-pointer rounded-xl text-xs font-semibold text-primary"
              >
                {userEmail ? "Minha Conta / Cadastro" : "Cadastrar / Entrar"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Campo de Busca Inteligente e Preditiva */}
          <div className="relative flex min-w-0 flex-1 items-center">
            <label className="flex w-full items-center gap-2 rounded-2xl border border-border/80 bg-card/90 px-3 py-2 shadow-sm transition-all duration-200 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                ref={searchInputRef}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  scrollToSection("cardapio");
                }}
                placeholder="Busque cerveja, whisky, energético, gelo..."
                aria-label="Buscar produtos na adega"
                className="w-full bg-transparent text-xs outline-none sm:text-sm"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="text-muted-foreground hover:text-foreground"
                  aria-label="Limpar busca"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="hidden items-center gap-0.5 rounded border border-border/60 bg-muted/60 px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground lg:inline-flex">
                  <Command className="h-2.5 w-2.5" /> K
                </span>
              )}
            </label>
          </div>

          {actions}
        </div>
      </header>

      {/* Hero Section com Gradientes Sutis, Espaço Negativo e Tipografia Expressiva */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-12 md:grid-cols-2 md:py-16 lg:py-20">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-accent/80 px-3.5 py-1 text-xs sm:text-sm font-bold text-foreground backdrop-blur-sm">
              <Clock className="h-4 w-4 text-primary" /> Entrega em até 30-45 min
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/70 px-3 py-1 text-xs font-bold text-muted-foreground">
              ⭐ 5.0 · +5.000 pedidos
            </span>
          </div>

          <h1 className="mt-5 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl md:text-6xl text-foreground">
            Bebida <span className="text-electric">trincando</span> na sua porta.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            Cervejas geladas, destilados, combos, energéticos e gelo. Escolha seus itens, adicione ao
            carrinho e receba rapidinho no conforto da sua casa.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#cardapio"
              className="inline-flex items-center gap-2 rounded-full bg-electric px-7 py-3.5 font-display text-sm font-extrabold uppercase tracking-wider text-primary-foreground shadow-glow transition-all duration-300 hover:scale-105 active:scale-95"
            >
              <ShoppingBag className="h-4 w-4" /> Ver Cardápio
            </a>
            <span className="flex items-center gap-2 px-2 text-xs sm:text-sm font-medium text-muted-foreground">
              <MapPin className="h-4 w-4 text-primary" /> Aberto todos os dias, 10h às 2h
            </span>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-4 rounded-[2.5rem] bg-electric opacity-20 blur-3xl" />
          <img
            src={fachada.url}
            alt="Fachada da Willian Adega Elétrica"
            loading="lazy"
            decoding="async"
            width={1280}
            height={1169}
            className="relative aspect-square w-full rounded-3xl border border-white/10 object-cover shadow-glow transition-transform duration-500 hover:scale-[1.01]"
          />
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. DESIGN MODULAR (BENTO GRID) - DIFERENCIAIS DA ADEGA       */}
      {/* ============================================================ */}
      <BentoGrid
        onSelectRegion={(regName) => {
          const found = shippingRates.find(
            (r) => r.name.toLowerCase() === regName.toLowerCase(),
          );
          selectRegion(regName, found);
          scrollToSection("frete");
        }}
      />

      {/* ============================================================ */}
      {/* SEÇÃO DE TAXAS DE ENTREGA POR REGIÃO (FRETE)                  */}
      {/* ============================================================ */}
      <section id="frete" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-10">
        <div className="rounded-3xl border border-border/80 bg-card/85 p-5 shadow-sm backdrop-blur-xl sm:p-6 transition-all duration-300 hover:border-border">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-electric/15 text-primary shadow-sm">
                <Bike className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-base font-extrabold uppercase tracking-wider text-foreground sm:text-lg">
                  Taxas de Entrega por Região
                </h2>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  Clique na sua região para calcular o frete automaticamente no carrinho:
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {shippingRates.map((rate) => {
                const isSelected =
                  selectedRegionName !== "retirada" &&
                  selectedRate?.name.toLowerCase() === rate.name.toLowerCase();
                return (
                  <button
                    key={rate.id}
                    type="button"
                    onClick={() => selectRegion(rate.name, rate)}
                    className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold transition-all duration-200 hover:scale-105 ${
                      isSelected
                        ? "border-primary bg-electric text-primary-foreground shadow-sm"
                        : "border-border/80 bg-background/70 text-foreground hover:border-primary/70"
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{rate.name}</span>
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${
                        isSelected
                          ? "bg-black/20 text-primary-foreground"
                          : "bg-primary/15 text-primary"
                      }`}
                    >
                      {brl(rate.price)}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => selectRegion("retirada")}
                className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold transition-all duration-200 hover:scale-105 ${
                  selectedRegionName === "retirada"
                    ? "border-primary bg-electric text-primary-foreground shadow-sm"
                    : "border-border/80 bg-background/70 text-foreground hover:border-primary/70"
                }`}
              >
                <Store className="h-3.5 w-3.5 shrink-0" />
                <span>Retirada</span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${
                    selectedRegionName === "retirada"
                      ? "bg-black/20 text-primary-foreground"
                      : "bg-emerald-500/15 text-emerald-500"
                  }`}
                >
                  Grátis
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* CARDÁPIO COM FILTRO DE CATEGORIAS, BUSCA E SOFT UI CARDS     */}
      {/* ============================================================ */}
      <section id="cardapio" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-24">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl text-foreground">
              Cardápio de Bebidas
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Escolha suas bebidas favoritas, trincando de geladas e prontas para entrega.
            </p>
          </div>
          <span className="rounded-full border border-border/80 bg-card/80 px-3 py-1 text-xs font-bold text-muted-foreground">
            {list.length} {list.length === 1 ? "item disponível" : "itens disponíveis"}
          </span>
        </div>

        {/* Sugestões Rápidas de Busca Preditiva */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            🔥 Mais buscados:
          </span>
          {PREDICTIVE_TAGS.map((tag) => (
            <button
              key={tag.label}
              type="button"
              onClick={() => {
                if (tag.cat) {
                  setCat(tag.cat);
                  setSearch("");
                } else if (tag.query) {
                  setCat("Todos");
                  setSearch(tag.query);
                }
                scrollToSection("cardapio");
              }}
              className="rounded-full border border-border/70 bg-card/70 px-2.5 py-1 text-[11px] font-semibold text-foreground transition-all duration-200 hover:border-primary/70 hover:bg-card hover:text-primary"
            >
              {tag.label}
            </button>
          ))}
          {(search || cat !== "Todos") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCat("Todos");
              }}
              className="text-[11px] font-bold text-primary underline underline-offset-2 hover:opacity-80"
            >
              Limpar filtros
            </button>
          )}
        </div>

        {/* Barra de Categorias com Setas e Barra de Arraste (Slider) */}
        <div className="mt-5 space-y-2.5">
          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCategoriesBy(-260)}
              aria-label="Rolar categorias para a esquerda"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-border/80 bg-card/90 text-foreground shadow-sm transition-all duration-200 hover:border-primary hover:text-primary hover:scale-105"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div
              ref={catScrollRef}
              onScroll={handleCatScroll}
              onMouseDown={(e) => {
                const el = catScrollRef.current;
                if (!el) return;
                isDraggingCat.current = true;
                dragStartX.current = e.pageX - el.offsetLeft;
                dragStartScrollLeft.current = el.scrollLeft;
              }}
              onMouseLeave={() => {
                isDraggingCat.current = false;
              }}
              onMouseUp={() => {
                isDraggingCat.current = false;
              }}
              onMouseMove={(e) => {
                if (!isDraggingCat.current) return;
                const el = catScrollRef.current;
                if (!el) return;
                e.preventDefault();
                const x = e.pageX - el.offsetLeft;
                const walk = (x - dragStartX.current) * 1.5;
                el.scrollLeft = dragStartScrollLeft.current - walk;
              }}
              className="no-scrollbar flex flex-1 cursor-grab select-none gap-2.5 overflow-x-auto py-1 active:cursor-grabbing"
            >
              {chips.map(({ name, icon: Icon }) => (
                <Button
                  variant="ghost"
                  key={name}
                  onClick={() => setCat(name)}
                  className={`flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold transition-all duration-200 ${
                    cat === name
                      ? "border-primary bg-electric text-primary-foreground shadow-sm"
                      : "border-border/80 bg-card/90 hover:border-primary/70"
                  }`}
                >
                  <Icon className="h-4 w-4" /> {name}
                </Button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => scrollCategoriesBy(260)}
              aria-label="Rolar categorias para a direita"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-border/80 bg-card/90 text-foreground shadow-sm transition-all duration-200 hover:border-primary hover:text-primary hover:scale-105"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Elemento de Arraste (Slider Horizontal) para navegar por todas as categorias */}
          <div className="flex items-center gap-3 px-1">
            <span className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
              <SlidersHorizontal className="h-3 w-3 text-primary" /> Arraste para ver mais categorias:
            </span>
            <input
              type="range"
              aria-label="Arrastar lista de categorias"
              min={0}
              max={100}
              value={catScrollPct}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-secondary accent-primary"
            />
          </div>
        </div>

        {/* Grid de Produtos com Soft UI e Micro-interações */}
        {list.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-dashed border-border/80 bg-card/60 p-12 text-center backdrop-blur-md">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-secondary/80 text-muted-foreground">
              <Search className="h-8 w-8" />
            </div>
            <h3 className="mt-4 font-display text-lg font-extrabold text-foreground">
              Nenhuma bebida encontrada
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              Não encontramos resultados para &ldquo;{search}&rdquo;. Tente buscar por outro termo ou
              limpe os filtros.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setCat("Todos");
              }}
              className="mt-6 rounded-full font-bold"
            >
              Ver todas as bebidas
            </Button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {list.map((p) => {
              const q = cart[p.id] ?? 0;
              const stock = p.stock_quantity ?? 100;
              const isOutOfStock = stock <= 0;
              return (
                <div
                  key={p.id}
                  className={`group relative flex flex-col rounded-3xl border bg-card/90 p-4 shadow-sm backdrop-blur-md transition-all duration-300 hover-lift ${
                    isOutOfStock
                      ? "border-border/60 opacity-75"
                      : "border-border/80 hover:border-primary/70 hover:shadow-2xl hover:shadow-primary/5"
                  }`}
                >
                  {isOutOfStock && (
                    <span className="absolute right-3 top-3 z-10 rounded-full bg-destructive/90 px-2.5 py-0.5 text-xs font-bold text-destructive-foreground shadow-sm">
                      Indisponível
                    </span>
                  )}
                  <div className="relative overflow-hidden rounded-2xl bg-secondary/20">
                    <ProductPhoto
                      url={p.image_url}
                      name={p.name}
                      className={`aspect-square w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 ${
                        isOutOfStock ? "grayscale-[40%]" : ""
                      }`}
                    />
                  </div>
                  <h3 className="mt-4 font-sans text-base font-bold text-foreground transition-colors group-hover:text-primary">
                    {p.name}
                  </h3>
                  <p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p>
                  <div className="mt-auto flex items-center justify-between pt-4">
                    <span className="text-lg font-extrabold text-foreground">{brl(p.price)}</span>
                    {isOutOfStock ? (
                      <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-bold text-muted-foreground">
                        Indisponível
                      </span>
                    ) : q === 0 ? (
                      <Button
                        variant="ghost"
                        onClick={() => change(p.id, 1)}
                        aria-label={`Adicionar ${p.name}`}
                        className="grid h-9 w-9 place-items-center rounded-full bg-electric text-primary-foreground shadow-sm transition-all duration-200 hover:scale-110 active:scale-95"
                      >
                        <Plus className="h-5 w-5" />
                      </Button>
                    ) : (
                      <div className="flex items-center gap-1.5 rounded-full border border-border/80 bg-secondary/80 p-0.5 shadow-inner">
                        <Button
                          variant="ghost"
                          onClick={() => change(p.id, -1)}
                          aria-label="Remover"
                          className="grid h-8 w-8 place-items-center rounded-full transition hover:bg-background/80"
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-5 text-center text-sm font-extrabold">{q}</span>
                        <Button
                          variant="ghost"
                          onClick={() => change(p.id, 1)}
                          aria-label="Adicionar"
                          className="grid h-8 w-8 place-items-center rounded-full text-primary transition hover:bg-background/80"
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ============================================================ */}
      {/* RODAPÉ MODERNO COM LOGO, SOBRE NÓS, WHATSAPP E INSTAGRAM     */}
      {/* ============================================================ */}
      <footer id="sobre" className="scroll-mt-20 border-t border-border/70 bg-card/60 backdrop-blur-xl">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:grid-cols-3">
          {/* Coluna 1: Logo & Identidade */}
          <div className="space-y-4">
            <Link
              to="/"
              onClick={scrollToTop}
              title="Voltar ao topo do site"
              className="inline-flex items-center gap-3 transition hover:opacity-90"
            >
              <span className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-primary bg-bolt font-display text-xl text-foreground shadow-glow">
                W
              </span>
              <div>
                <span className="block font-display text-base font-extrabold tracking-tight text-foreground">
                  WILLIAN <span className="text-electric">ADEGA ELÉTRICA</span>
                </span>
                <span className="block text-xs text-muted-foreground">
                  Bebida gelada na sua porta
                </span>
              </div>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              Cervejas, destilados, vinhos, energéticos e gelo com entrega rápida e atendimento de
              primeira todos os dias.
            </p>
            <button
              type="button"
              onClick={scrollToTop}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary hover:underline"
            >
              ↑ Voltar ao topo
            </button>
          </div>

          {/* Coluna 2: Sobre Nós */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-extrabold uppercase tracking-wider text-foreground">
              Sobre Nós
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              A <strong className="text-foreground">Willian Adega Elétrica</strong> nasceu para
              levar as melhores bebidas sempre trincando de geladas direto até você, com rapidez,
              preço justo e variedade completa para o seu momento.
            </p>
            <p className="text-xs text-muted-foreground/80">
              <Clock className="mr-1 inline h-3.5 w-3.5 text-primary" />
              Aberto todos os dias, das 10h às 02h.
            </p>
          </div>

          {/* Coluna 3: Contato (WhatsApp & Instagram) */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-extrabold uppercase tracking-wider text-foreground">
              Fale Conosco & Redes
            </h3>
            <p className="text-sm text-muted-foreground">
              Tire dúvidas, acompanhe novidades ou faça seu pedido pelos nossos canais oficiais:
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <a
                href={`https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent("Olá! Vim pelo site da Willian Adega Elétrica.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-3 rounded-2xl border border-border/80 bg-background/70 px-4 py-2.5 text-sm font-bold text-foreground transition-all duration-200 hover:border-[#25D366] hover:text-[#25D366] hover:scale-[1.02]"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#25D366]/15 text-[#25D366]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824zm-3.423-14.416c-6.627 0-12 5.373-12 12 0 2.126.556 4.124 1.529 5.856l-1.529 5.584 5.729-1.503c1.693.922 3.633 1.449 5.697 1.449 6.627 0 12-5.373 12-12s-5.373-12-11.426-11.386z" />
                  </svg>
                </span>
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    WhatsApp
                  </span>
                  <span>{WHATSAPP_DISPLAY}</span>
                </div>
              </a>

              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-3 rounded-2xl border border-border/80 bg-background/70 px-4 py-2.5 text-sm font-bold text-foreground transition-all duration-200 hover:border-pink-500 hover:text-pink-400 hover:scale-[1.02]"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-[#f09433]/20 via-[#dc2743]/20 to-[#bc1888]/20 text-pink-400">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                </span>
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Instagram
                  </span>
                  <span>@hamster.81461520</span>
                </div>
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-border/50 py-5 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Willian Adega Elétrica · Venda proibida para menores de 18
          anos · Beba com moderação
        </div>
      </footer>

      {/* Drawer / Carrinho Lateral com Glassmorphism e Soft UI */}
      {open && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-background/70 backdrop-blur-md animate-in fade-in"
          onClick={() => setOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-sm flex-col border-l border-border/80 bg-card/95 p-6 shadow-2xl backdrop-blur-xl animate-in slide-in-from-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-foreground">Seu Pedido</h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                aria-label="Fechar carrinho"
                className="rounded-full"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="mt-6 flex-1 space-y-4 overflow-y-auto">
              {items.length === 0 && (
                <div className="py-12 text-center">
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-secondary text-muted-foreground">
                    <ShoppingCart className="h-6 w-6" />
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">Seu carrinho está vazio.</p>
                </div>
              )}
              {items.map((i) => (
                <div
                  key={i.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-background/60 p-2.5"
                >
                  <ProductPhoto url={i.image_url} name={i.name} className="h-12 w-12 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate text-foreground">{i.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {brl(i.price)} {i.description ? `· ${i.description}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-full border border-border/80 bg-secondary/80 p-0.5">
                    <Button
                      variant="ghost"
                      onClick={() => change(i.id, -1)}
                      className="grid h-7 w-7 place-items-center rounded-full"
                      aria-label="Diminuir"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="w-4 text-center text-xs font-extrabold">{i.qty}</span>
                    <Button
                      variant="ghost"
                      onClick={() => change(i.id, 1)}
                      className="grid h-7 w-7 place-items-center rounded-full text-primary"
                      aria-label="Aumentar"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              {suggestions.length > 0 && (
                <section className="border-t border-border/60 pt-4">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Combina com sua escolha
                  </h3>
                  <div className="space-y-2.5">
                    {suggestions.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-3 rounded-2xl border border-border/60 bg-background/50 p-2"
                      >
                        <ProductPhoto url={p.image_url} name={p.name} className="h-10 w-10 rounded-xl" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate text-foreground">{p.name}</p>
                          <p className="text-[11px] font-extrabold text-primary">{brl(p.price)}</p>
                        </div>
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label={`Adicionar ao carrinho ${p.name}`}
                          title="Adicionar ao carrinho"
                          onClick={() => change(p.id, 1)}
                          className="h-8 w-8 rounded-full border-border/70"
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
            <div className="space-y-3 border-t border-border/80 pt-4">
              {/* Seletor de Região / Frete no Carrinho */}
              <div className="rounded-2xl border border-border/70 bg-background/60 p-3 space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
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
                  className="h-9 w-full rounded-xl border border-border bg-card px-2.5 text-xs font-bold text-foreground outline-none focus:border-primary"
                >
                  {shippingRates.map((rate) => (
                    <option key={rate.id} value={rate.name}>
                      🛵 {rate.name} — {brl(rate.price)}
                    </option>
                  ))}
                  <option value="retirada">🏪 Retirada na Loja — Grátis</option>
                </select>
                <div className="flex justify-between text-xs text-muted-foreground pt-1">
                  <span>Subtotal dos itens:</span>
                  <span>{brl(total)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>
                    Frete ({selectedRegionName === "retirada" ? "Retirada" : selectedRate?.name}):
                  </span>
                  <span className="font-bold text-primary">
                    {selectedRegionName === "retirada" ? "Grátis" : brl(freightCost)}
                  </span>
                </div>
              </div>

              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span className="font-extrabold text-primary">{brl(totalWithFreight)}</span>
              </div>
              <Button
                disabled={!items.length || pending}
                onClick={() => {
                  setOpen(false);
                  navigate({ to: "/entrar" });
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-electric py-3.5 font-bold text-primary-foreground shadow-glow transition-all duration-200 hover:scale-[1.02] active:scale-98 disabled:opacity-40"
              >
                <ShoppingBag className="h-5 w-5" /> Finalizar no Site
              </Button>
              <Button
                variant="outline"
                disabled={!items.length || pending}
                onClick={handleWhatsAppCheckout}
                className="flex w-full items-center justify-center gap-2 rounded-full border-green-600/40 font-bold text-green-500 transition-all duration-200 hover:bg-green-600/10 hover:text-green-400"
              >
                Finalizar no WhatsApp
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Modal de Permissão 18+ */}
      <AgeGateModal />

      {/* Modal de Autenticação antes de abrir o carrinho */}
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

      {/* Modal Minha Conta com dados do cadastro do cliente */}
      <AccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        onSignOut={handleSignOut}
      />

      {/* Botões Flutuantes Instagram e WhatsApp */}
      <FloatingSocialButtons />
    </div>
  );
}
