import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { UserCircle, Menu as MenuIcon, Search, Bike, Store, ArrowLeft, ChevronDown, ShoppingBag } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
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
import { listProducts } from "@/lib/pdv.functions";
import {
  getSavedCart,
  saveCart,
  clearCart,
  getSavedCustomer,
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
import { FloatingSocialButtons } from "@/components/floating-social-buttons";

const productsQueryOptions = queryOptions({
  queryKey: ["products"],
  queryFn: () => listProducts(),
  staleTime: 30000,
  refetchInterval: 60000,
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

// TODO: trocar pelo WhatsApp real da adega
const WHATSAPP = "5511999999999";

const catIcons: Record<string, typeof Beer> = {
  Cervejas: Beer,
  Destilados: GlassWater,
  Vinhos: Wine,
  Energéticos: Zap,
  "Sem álcool": GlassWater,
  Gelo: Snowflake,
};

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Index() {
  const navigate = useNavigate();
  const { data: products } = useSuspenseQuery(productsQueryOptions);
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
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [authGateOpen, setAuthGateOpen] = useState(false);

  useEffect(() => {
    // 1. Carrega sessão persistente do cliente (não desloga mais ao recarregar)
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

  useEffect(() => {
    const onCartSync = () => setCart(getSavedCart());
    window.addEventListener("cart-updated", onCartSync);
    window.addEventListener("storage", onCartSync);
    return () => {
      window.removeEventListener("cart-updated", onCartSync);
      window.removeEventListener("storage", onCartSync);
    };
  }, []);
  const pickCat = (c: string) => {
    setCat(c);
    document.getElementById("cardapio")?.scrollIntoView({ behavior: "smooth" });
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
      const order = await submitOrder({
        data: {
          requestKey: key,
          items: items.map((i) => ({ productId: i.id, quantity: i.qty })),
          paymentMethod: payment,
          delivery: activeDelivery,
        },
      });
      if (viaWhatsApp) {
        const msg =
          `Olá! Pedido ${order.id.slice(0, 8).toUpperCase()}:\n` +
          items
            .map((i) => `${i.qty}x ${i.name} (${i.description}) - ${brl(i.price * i.qty)}`)
            .join("\n") +
          `\n\nTotal: ${brl(order.total)}\nPagamento: ${payment}\n` +
          (activeDelivery.mode === "entrega"
            ? `Entrega: ${activeDelivery.address}\n`
            : "Retirada na loja\n") +
          `Cliente: ${activeDelivery.name} · ${activeDelivery.phone}`;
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

  const logo = (
    <Link
      to="/"
      hash="cardapio"
      title="Ir para o menu principal"
      className="flex shrink-0 items-center gap-2 transition hover:opacity-80"
    >
      <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-primary bg-bolt font-display text-lg text-foreground">
        W
      </span>
      <span className="hidden font-display text-sm font-extrabold tracking-tight sm:inline sm:text-base">
        WILLIAN <span className="text-electric">ADEGA ELÉTRICA</span>
      </span>
    </Link>
  );

  const actions = (
    <div className="flex shrink-0 items-center gap-3 sm:gap-5">
      {/* Central de Atendimento no topo (desktop) */}
      <a
        href={`https://wa.me/${WHATSAPP_PHONE}`}
        target="_blank"
        rel="noopener noreferrer"
        className="hidden xl:flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition"
      >
        <span className="text-[10px] uppercase font-bold text-muted-foreground/80 block">Atendimento:</span>
        <span className="font-bold text-primary">{WHATSAPP_DISPLAY}</span>
      </a>

      {userEmail ? (
        <div className="flex items-center gap-2">
          <div className="hidden text-right leading-tight sm:block">
            <span className="block text-[10px] text-muted-foreground font-semibold">Olá,</span>
            <span className="block max-w-[8rem] truncate text-xs font-extrabold text-foreground">
              {userName || userEmail.split("@")[0]}
            </span>
          </div>
          <button
            onClick={handleSignOut}
            className="hidden md:inline text-xs font-semibold text-destructive underline ml-1"
            title="Sair da conta"
          >
            Sair
          </button>
          <UserCircle className="h-6 w-6 text-primary" />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAuthGateOpen(true)}
          className="flex items-center gap-2 text-xs sm:text-sm font-semibold hover:text-primary transition"
        >
          <div className="hidden text-right leading-tight md:block">
            <span className="block text-[10px] text-muted-foreground">Olá, bem-vindo(a)</span>
            <span className="block font-bold">Entrar / Cadastrar</span>
          </div>
          <UserCircle className="h-6 w-6 text-primary" />
        </button>
      )}

      {/* Botão de Carrinho com proteção: só abre se logado */}
      <button aria-label="Abrir carrinho" onClick={handleOpenCart} className="relative p-1">
        <ShoppingCart className="h-6 w-6" />
        {count > 0 && (
          <span className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-electric text-xs font-bold text-primary-foreground">
            {count}
          </span>
        )}
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Menu">
          <MenuIcon className="h-6 w-6" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <a href="#cardapio">Cardápio</a>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleOpenCart}>Meu carrinho</DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/entrar">{userEmail ? "Minha conta" : "Entrar ou cadastrar"}</Link>
          </DropdownMenuItem>
          {userEmail && (
            <DropdownMenuItem onClick={handleSignOut} className="text-destructive font-semibold">
              Sair da conta
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Top Banner Promocional & Central de Atendimento */}
      <div className="bg-[#1A1A2E] text-white text-center py-2 px-4 text-xs font-extrabold tracking-wide flex items-center justify-center gap-3 border-b border-white/10">
        <span>⚡ PAGANDO COM PIX VOCÊ GANHA 5% DE DESCONTO</span>
        <span className="hidden sm:inline text-white/40">|</span>
        <a
          href={`https://wa.me/${WHATSAPP_PHONE}`}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:inline-flex items-center gap-1 text-[#25D366] hover:underline"
        >
          Central de Atendimento: {WHATSAPP_DISPLAY}
        </a>
      </div>

      {/* Barra Fixa Superior com Logo, Categorias, Busca e Ações */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-md shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-2.5 sm:px-5 sm:py-3 md:gap-5">
          {logo}

          {/* Menu de Categorias */}
          <DropdownMenu>
            <DropdownMenuTrigger className="flex shrink-0 items-center gap-1.5 rounded-xl border bg-card px-2.5 py-2 text-xs font-bold uppercase transition hover:border-primary hover:text-primary sm:px-3 sm:text-sm">
              <span className="hidden sm:inline">Categorias</span>
              <span className="sm:hidden">Menu</span>
              <ChevronDown className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              {chips.map((c) => (
                <DropdownMenuItem
                  key={c.name}
                  onClick={() => pickCat(c.name)}
                  className="flex items-center justify-between cursor-pointer font-medium"
                >
                  <span>{c.name}</span>
                  {cat === c.name && <span className="h-2 w-2 rounded-full bg-electric" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Campo de Busca por Item da Loja */}
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border bg-card px-3 py-2 focus-within:border-primary transition">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                document.getElementById("cardapio")?.scrollIntoView({ behavior: "smooth" });
              }}
              placeholder="Busque por um item na loja..."
              className="w-full bg-transparent text-xs sm:text-sm outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Limpar busca"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </label>

          {actions}
        </div>
      </header>


      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-12 md:grid-cols-2 md:py-20">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-accent px-3 py-1 text-sm text-primary-glow">
            <Clock className="h-4 w-4" /> Entrega em até 30 min
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight md:text-6xl">
            Bebida <span className="text-electric">trincando</span> na sua porta.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            Cerveja, destilados, energético e gelo. Escolha, monte o carrinho e finalize pelo
            WhatsApp.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#cardapio"
              className="rounded-full bg-electric px-7 py-3 font-bold text-primary-foreground shadow-glow transition hover:scale-105"
            >
              Pedir agora
            </a>
            <span className="flex items-center gap-2 px-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 text-primary" /> Aberto todos os dias, 10h às 2h
            </span>
          </div>
        </div>
        <div className="relative">
          <div className="absolute -inset-4 rounded-[2rem] bg-electric opacity-25 blur-3xl" />
          <img
            src={fachada.url}
            alt="Fachada da Willian Adega Elétrica"
            width={1280}
            height={1169}
            className="relative aspect-square w-full rounded-3xl object-cover shadow-glow"
          />
        </div>
      </section>

      <section id="cardapio" className="mx-auto max-w-6xl px-5 pb-24">
        <h2 className="text-2xl font-extrabold md:text-3xl">Cardápio</h2>
        <div className="mt-6 flex gap-3 overflow-x-auto pb-2">
          {chips.map(({ name, icon: Icon }) => (
            <Button
              variant="ghost"
              key={name}
              onClick={() => setCat(name)}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                cat === name
                  ? "border-primary bg-electric text-primary-foreground"
                  : "bg-card hover:border-primary"
              }`}
            >
              <Icon className="h-4 w-4" /> {name}
            </Button>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {list.map((p) => {
            const q = cart[p.id] ?? 0;
            const stock = p.stock_quantity ?? 100;
            const isOutOfStock = stock <= 0;
            return (
              <div
                key={p.id}
                className={`relative flex flex-col rounded-2xl border bg-card p-4 transition ${isOutOfStock ? "opacity-75 border-border" : "hover:border-primary"}`}
              >
                {isOutOfStock && (
                  <span className="absolute top-3 right-3 z-10 rounded-full bg-destructive/90 px-2.5 py-0.5 text-xs font-bold text-destructive-foreground shadow-sm">
                    Indisponível
                  </span>
                )}
                <ProductPhoto url={p.image_url} name={p.name} className={`aspect-square w-full ${isOutOfStock ? "grayscale-[40%]" : ""}`} />
                <h3 className="mt-4 font-sans text-base font-bold">{p.name}</h3>
                <p className="text-sm text-muted-foreground">{p.description}</p>
                <div className="mt-auto flex items-center justify-between pt-4">
                  <span className="text-lg font-bold">{brl(p.price)}</span>
                  {isOutOfStock ? (
                    <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-bold text-muted-foreground">
                      Indisponível
                    </span>
                  ) : q === 0 ? (
                    <Button
                      variant="ghost"
                      onClick={() => change(p.id, 1)}
                      aria-label={`Adicionar ${p.name}`}
                      className="grid h-9 w-9 place-items-center rounded-full bg-electric text-primary-foreground"
                    >
                      <Plus className="h-5 w-5" />
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2 rounded-full bg-secondary px-1">
                      <Button
                        variant="ghost"
                        onClick={() => change(p.id, -1)}
                        aria-label="Remover"
                        className="grid h-8 w-8 place-items-center"
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-4 text-center font-bold">{q}</span>
                      <Button
                        variant="ghost"
                        onClick={() => change(p.id, 1)}
                        aria-label="Adicionar"
                        className="grid h-8 w-8 place-items-center text-primary"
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
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        Willian Adega Elétrica · Venda proibida para menores de 18 anos · Beba com moderação
      </footer>

      {open && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-background/70 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-sm flex-col border-l bg-card p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold">Seu pedido</h2>
              <Button variant="ghost" onClick={() => setOpen(false)} aria-label="Fechar">
                <X />
              </Button>
            </div>
            <div className="mt-6 flex-1 space-y-4 overflow-y-auto">
              {items.length === 0 && (
                <p className="text-muted-foreground">Seu carrinho está vazio.</p>
              )}
              {items.map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-3">
                  <ProductPhoto url={i.image_url} name={i.name} className="h-12 w-12" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{i.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {brl(i.price)} · {i.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 rounded-full bg-secondary px-1">
                    <Button
                      variant="ghost"
                      onClick={() => change(i.id, -1)}
                      className="grid h-7 w-7 place-items-center"
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="font-bold">{i.qty}</span>
                    <Button
                      variant="ghost"
                      onClick={() => change(i.id, 1)}
                      className="grid h-7 w-7 place-items-center text-primary"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {suggestions.length > 0 && (
                <section className="border-t pt-4">
                  <h3 className="mb-3 font-bold">Combina com sua escolha</h3>
                  <div className="space-y-3">
                    {suggestions.map((p) => (
                      <div key={p.id} className="flex items-center gap-3">
                        <ProductPhoto url={p.image_url} name={p.name} className="h-12 w-12" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold">{p.name}</p>
                          <p className="text-sm text-muted-foreground">{brl(p.price)}</p>
                        </div>
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label={`Adicionar ao carrinho ${p.name}`}
                          title="Adicionar ao carrinho"
                          onClick={() => change(p.id, 1)}
                        >
                          <Plus />
                        </Button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
            <div className="border-t pt-4 space-y-3">
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span className="text-primary">{brl(total)}</span>
              </div>
              <Button
                disabled={!items.length || pending}
                onClick={() => {
                  setOpen(false);
                  navigate({ to: "/entrar" });
                }}
                className="w-full rounded-full bg-electric py-3.5 font-bold text-primary-foreground shadow-glow disabled:opacity-40 flex items-center justify-center gap-2"
              >
                <ShoppingBag className="h-5 w-5" /> Finalizar no Site
              </Button>
              <Button
                variant="outline"
                disabled={!items.length || pending}
                onClick={handleWhatsAppCheckout}
                className="w-full rounded-full border-green-600/40 text-green-500 hover:bg-green-600/10 hover:text-green-400 font-bold flex items-center justify-center gap-2"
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
        onClose={() => setAuthGateOpen(false)}
        onSuccess={() => {
          setAuthGateOpen(false);
          setOpen(true);
        }}
      />

      {/* Botões Flutuantes Instagram e WhatsApp */}
      <FloatingSocialButtons />
    </div>
  );
}
