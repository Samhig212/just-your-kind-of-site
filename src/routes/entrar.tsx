import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Mail,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Bike,
  Store,
  CreditCard,
  QrCode,
  Banknote,
  Plus,
  Minus,
  Sparkles,
  ShoppingBag,
  UserCheck,
  AlertCircle,
  Clock,
  Phone,
  MapPin,
} from "lucide-react";
import { toast } from "sonner";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { ProductPhoto } from "@/components/product-photo";
import { AgeGateModal } from "@/components/age-gate-modal";
import { AccountModal } from "@/components/account-modal";
import { FloatingSocialButtons } from "@/components/floating-social-buttons";
import {
  listProducts,
  listShippingRates,
  DEFAULT_SHIPPING_RATES,
  type ShippingRate,
} from "@/lib/pdv.functions";
import { submitStoreOrder } from "@/lib/store.functions";
import { validDelivery } from "@/lib/store-rules";
import {
  getSavedCart,
  saveCart,
  clearCart,
  getSavedCustomer,
  saveCustomer,
  formatFullAddress,
  formatPhone,
  formatCep,
  toDeliveryInfo,
  WHATSAPP_PHONE,
  PIX_KEY,
  PIX_KEY_DISPLAY,
  getCustomerSession,
  saveCustomerSession,
  clearCustomerSession,
  type CustomerProfile,
  type PaymentMethod,
} from "@/lib/cart";
import { generatePixPayload, getPixQrCodeUrl } from "@/lib/pix";
import { FALLBACK_CATALOG_PRODUCTS } from "@/lib/fallback-catalog";
import { getProductPhoto } from "@/lib/product-photos";

const productsQueryOptions = queryOptions({
  queryKey: ["products"],
  queryFn: async () => {
    try {
      const serverProducts = await listProducts();
      if (Array.isArray(serverProducts) && serverProducts.length > 0) return serverProducts;
    } catch {
      // Fallback para cliente Supabase direto
    }
    try {
      const { data } = await supabase
        .from("products")
        .select("id, name, description, price, category, sort_order, image_path, stock_quantity")
        .eq("active", true)
        .neq("category", "__FRETE__")
        .order("sort_order");
      if (Array.isArray(data) && data.length > 0) {
        return data.map((p) => ({
          ...p,
          stock_quantity: p.stock_quantity ?? 100,
          image_url: getProductPhoto({ name: p.name, description: p.description, image_url: null }),
        }));
      }
    } catch {
      // Fallback para catálogo local
    }
    return FALLBACK_CATALOG_PRODUCTS;
  },
  staleTime: 30000,
  refetchInterval: 60000,
});

const shippingRatesQueryOptions = queryOptions({
  queryKey: ["shippingRates"],
  queryFn: async () => {
    try {
      const rates = await listShippingRates();
      if (Array.isArray(rates) && rates.length > 0) return rates;
    } catch {
      // Fallback para taxas padrão
    }
    return DEFAULT_SHIPPING_RATES;
  },
  staleTime: 15000,
  refetchInterval: 30000,
});

export const Route = createFileRoute("/entrar")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Finalizar Pedido — Willian Adega Elétrica" },
      {
        name: "description",
        content: "Identifique-se e finalize seu pedido com entrega rápida ou retirada na loja.",
      },
      { property: "og:title", content: "Finalizar Pedido — Willian Adega Elétrica" },
      {
        property: "og:description",
        content: "Cervejas, destilados e gelo entregues na sua porta com total comodidade.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  component: EntrarPage,
});

const steps = [
  "Identifique-se",
  "Modo de entrega do pedido",
  "Forma de pagamento",
  "Confira seu pedido",
];

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Logo({ size = "h-12 w-12 text-xl" }: { size?: string }) {
  return (
    <span
      className={`grid place-items-center rounded-2xl border-2 border-primary bg-bolt font-display text-foreground ${size}`}
    >
      W
    </span>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.4 9 5 12 5z"
      />
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
      />
      <path
        fill="#FBBC05"
        d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.8s.2-2.1.4-2.8L1.9 6.3C.7 8.7 0 10.3 0 12s.7 3.3 1.9 5.7l3.7-2.9z"
      />
      <path
        fill="#34A853"
        d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2-6.4-4.8L1.9 16.4C3.7 20.1 7.5 23 12 23z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-[#1877F2]" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white" aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.47c.66-.82 1.11-1.96.99-3.1-.96.04-2.12.64-2.8 1.45-.6.69-1.12 1.83-1 2.95 1.07.08 2.15-.48 2.81-1.3z" />
    </svg>
  );
}

function EntrarPage() {
  const navigate = useNavigate();
  const { data: products = [] } = useQuery(productsQueryOptions);
  const { data: shippingRates = DEFAULT_SHIPPING_RATES } = useQuery(shippingRatesQueryOptions);
  const submitOrderFn = useServerFn(submitStoreOrder);

  // Cart & Customer state
  const [cart, setCartState] = useState<Record<string, number>>(() => getSavedCart());
  const [profile, setProfileState] = useState<CustomerProfile>(() => {
    const saved = getSavedCustomer();
    if (saved.paymentMethod !== "Pix" && saved.paymentMethod !== "Dinheiro") {
      return { ...saved, paymentMethod: "Pix" };
    }
    return saved;
  });
  const [currentStep, setCurrentStep] = useState(0);

  // Auth state
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<"quick" | "account">("account");
  const [accountSubmode, setAccountSubmode] = useState<"choose" | "form">("form");
  const [signup, setSignup] = useState(false);
  const [loginName, setLoginName] = useState("");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Address search state
  const [searchingCep, setSearchingCep] = useState(false);

  // Order submission state
  const [submitting, setSubmitting] = useState(false);
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<{
    id: string;
    total: number;
    paymentMethod: PaymentMethod;
    pixPayload: string;
    whatsappUrl: string;
  } | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  // Sync cart from window event or storage
  useEffect(() => {
    const handleCartUpdate = () => setCartState(getSavedCart());
    const handleCustomerUpdate = () => {
      setProfileState(getSavedCustomer());
      const s = getCustomerSession();
      setUserEmail(s?.email ?? null);
    };
    window.addEventListener("cart-updated", handleCartUpdate);
    window.addEventListener("storage", handleCartUpdate);
    window.addEventListener("customer-auth-updated", handleCustomerUpdate);
    return () => {
      window.removeEventListener("cart-updated", handleCartUpdate);
      window.removeEventListener("storage", handleCartUpdate);
      window.removeEventListener("customer-auth-updated", handleCustomerUpdate);
    };
  }, []);

  // Check auth session e sincroniza dados salvos
  useEffect(() => {
    // 1. Carrega sessão salva para não pedir login a todo momento
    const localSession = getCustomerSession();
    if (localSession?.email) {
      setUserEmail(localSession.email);
      const saved = getSavedCustomer();
      if (saved.name && saved.phone) {
        setCurrentStep((curr) => (curr === 0 ? 1 : curr));
      }
    }

    let active = true;
    type AuthUserLike = { id?: string; email?: string | null; user_metadata?: Record<string, unknown> } | null | undefined;
    const syncUser = async (user: AuthUserLike) => {
      if (!user?.id || !user?.email) return;
      try {
        // Isolamento total: login de admin NUNCA pode se vincular ao checkout de cliente
        const { data: isAdmin } = await supabase.rpc("has_role", {
          _user_id: user.id,
          _role: "admin",
        });
        if (!active || isAdmin) return;
      } catch {
        return;
      }

      const email = user.email;
      setUserEmail(email);
      const meta = user.user_metadata || {};
      const saved = getSavedCustomer();
      const merged: CustomerProfile = {
        ...saved,
        email: email ?? saved.email,
        name: saved.name || (meta["full_name"] as string) || (meta["name"] as string) || (email ? email.split("@")[0] ?? "" : ""),
        phone: saved.phone || (meta["phone"] as string) || "",
        cep: saved.cep || (meta["cep"] as string) || "",
        street: saved.street || (meta["street"] as string) || "",
        number: saved.number || (meta["number"] as string) || "",
        complement: saved.complement || (meta["complement"] as string) || "",
        neighborhood: saved.neighborhood || (meta["neighborhood"] as string) || "",
        city: saved.city || (meta["city"] as string) || "São Paulo",
        reference: saved.reference || (meta["reference"] as string) || "",
      };
      setProfileState(merged);
      saveCustomer(merged);
      saveCustomerSession({
        isLoggedIn: true,
        email: merged.email,
        name: merged.name,
        phone: merged.phone,
      });
      // Quando o cliente já estiver logado e identificado, pula direto para a etapa 2 (Modo de entrega)
      if (merged.name.trim() && merged.phone.replace(/\D/g, "").length >= 8) {
        setCurrentStep((curr) => (curr === 0 ? 1 : curr));
      }
    };

    supabase.auth.getUser().then(({ data }) => {
      void syncUser(data.user);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      void syncUser(s?.user);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const updateProfile = (data: Partial<CustomerProfile>) => {
    setProfileState((prev) => {
      const updated = { ...prev, ...data };
      saveCustomer(updated);
      if (userEmail) {
        supabase.auth
          .updateUser({
            data: {
              name: updated.name,
              phone: updated.phone,
              cep: updated.cep,
              street: updated.street,
              number: updated.number,
              complement: updated.complement,
              neighborhood: updated.neighborhood,
              city: updated.city,
              reference: updated.reference,
            },
          })
          .catch(() => {});
      }
      return updated;
    });
  };

  const updateCartItem = (id: string, delta: number) => {
    setRequestKey(null);
    setCartState((prev) => {
      const next = { ...prev };
      const q = (next[id] ?? 0) + delta;
      if (q <= 0) delete next[id];
      else next[id] = q;
      saveCart(next);
      return next;
    });
  };

  // Cart calculations
  const cartItems = useMemo(
    () =>
      products
        .filter((p) => cart[p.id])
        .map((p) => ({
          ...p,
          qty: cart[p.id] ?? 0,
        })),
    [cart, products],
  );

  const selectedRate: ShippingRate | null = useMemo(() => {
    if (profile.mode === "retirada") return null;
    const regionTarget = (profile.regionName || profile.neighborhood || "Vargem Grande")
      .trim()
      .toLowerCase();
    return (
      shippingRates.find((r) => r.name.toLowerCase() === regionTarget) ??
      shippingRates.find((r) => regionTarget.includes(r.name.toLowerCase())) ??
      shippingRates[0] ??
      null
    );
  }, [profile.mode, profile.regionName, profile.neighborhood, shippingRates]);

  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.qty, 0);
  const deliveryFee = profile.mode === "entrega" ? (selectedRate?.price ?? 0) : 0;
  const orderTotal = subtotal + deliveryFee;

  // Search CEP via ViaCEP
  const searchCep = async (cepToSearch: string) => {
    const cleanCep = cepToSearch.replace(/\D/g, "");
    if (cleanCep.length !== 8) return;
    setSearchingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const data = await res.json();
      if (!data.erro) {
        updateProfile({
          street: data.logradouro || profile.street,
          neighborhood: data.bairro || profile.neighborhood,
          city: data.localidade || profile.city,
        });
        toast.success("Endereço preenchido pelo CEP!");
      } else {
        toast.error("CEP não encontrado. Preencha o endereço manualmente.");
      }
    } catch {
      // Ignora falha de rede da busca de CEP
    } finally {
      setSearchingCep(false);
    }
  };

  // Auth handlers
  const handleOAuthAuth = async (provider: "google" | "facebook" | "apple") => {
    try {
      if (provider === "facebook") {
        const fallback = await supabase.auth.signInWithOAuth({
          provider: "facebook",
          options: {
            redirectTo: window.location.origin + "/entrar",
          },
        });
        if (fallback?.error) {
          toast.error("Não foi possível iniciar com Facebook.");
        }
        return;
      }

      const r = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin + "/entrar",
      });
      if (r?.error) {
        const fallback = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: window.location.origin + "/entrar",
          },
        });
        if (fallback?.error) {
          toast.error(`Não foi possível iniciar com ${provider}.`);
        }
      }
    } catch {
      toast.error(`Erro ao iniciar autenticação com ${provider}.`);
    }
  };

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    const res = signup
      ? await supabase.auth.signUp({
          email: loginEmail,
          password: loginPassword,
          options: {
            emailRedirectTo: window.location.origin + "/entrar",
            data: {
              full_name: loginName || (loginEmail.split("@")[0] ?? ""),
              name: loginName || (loginEmail.split("@")[0] ?? ""),
              phone: loginPhone,
            },
          },
        })
      : await supabase.auth.signInWithPassword({
          email: loginEmail,
          password: loginPassword,
        });
    setAuthLoading(false);
    if (res.error) {
      toast.error(signup ? "Não foi possível criar a conta." : "E-mail ou senha inválidos.");
      return;
    }
    if (signup && !res.data.session) {
      toast.success("Conta criada! Confirme pelo link enviado ao seu e-mail.");
      return;
    }
    toast.success("Você entrou com sucesso!");
    const currentMail = res.data.user?.email || loginEmail;
    setUserEmail(currentMail);
    const meta = (res.data.user?.user_metadata || {}) as Record<string, unknown>;
    const finalName = loginName || (meta["full_name"] as string) || (meta["name"] as string) || profile.name || (currentMail.split("@")[0] ?? "");
    const finalPhone = loginPhone || (meta["phone"] as string) || profile.phone;
    updateProfile({
      email: currentMail,
      name: finalName,
      phone: finalPhone,
    });
    saveCustomerSession({
      isLoggedIn: true,
      email: currentMail,
      name: finalName,
      phone: finalPhone,
    });
    // Pula diretamente para a etapa 2 (Modo de entrega)
    setCurrentStep(1);
  };

  // Validation before advancing
  const canAdvanceStep = (stepIdx: number): boolean => {
    if (stepIdx === 0) {
      // Identifique-se: nome e telefone obrigatórios
      return Boolean(profile.name.trim() && profile.phone.replace(/\D/g, "").length >= 8);
    }
    if (stepIdx === 1) {
      // Modo de entrega:
      if (profile.mode === "retirada") return true;
      return Boolean(profile.street.trim() && profile.number.trim());
    }
    if (stepIdx === 2) {
      // Forma de pagamento
      return Boolean(profile.paymentMethod);
    }
    return true;
  };

  const handleNextStep = () => {
    if (!canAdvanceStep(currentStep)) {
      if (currentStep === 0) {
        toast.error("Por favor, preencha seu nome e celular para continuar.");
      } else if (currentStep === 1 && profile.mode === "entrega") {
        toast.error("Por favor, preencha a rua e o número de entrega.");
      }
      return;
    }
    setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePrevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Submit order handler
  const handleFinalize = async (autoOpenWhatsApp: boolean = true) => {
    if (submitting) return;
    if (cartItems.length === 0) {
      toast.error("Seu carrinho está vazio.");
      return;
    }

    const delivery = toDeliveryInfo(profile);
    if (!validDelivery(delivery)) {
      toast.error("Dados de entrega ou identificação incompletos.");
      return;
    }

    const key = requestKey ?? crypto.randomUUID();
    setRequestKey(key);
    setSubmitting(true);

    // Abre janela do WhatsApp antecipadamente para evitar bloqueio de pop-up em navegadores mobile/desktop
    const popup = autoOpenWhatsApp ? window.open("about:blank", "_blank") : null;

    try {
      const selectedPayment: PaymentMethod =
        profile.paymentMethod === "Dinheiro" ? "Dinheiro" : "Pix";

      const orderItems = cartItems.map((i) => ({ productId: i.id, quantity: i.qty }));
      const isUuid =
        selectedRate?.id &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(selectedRate.id);
      if (profile.mode === "entrega" && selectedRate && selectedRate.price > 0 && isUuid) {
        orderItems.push({ productId: selectedRate.id, quantity: 1 });
      }

      let order: { id: string; total: number };
      const allValidUuids = orderItems.every((i) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(i.productId),
      );
      try {
        if (!allValidUuids) {
          throw new Error("fallback-local");
        }
        order = await submitOrderFn({
          data: {
            requestKey: key,
            items: orderItems,
            paymentMethod: selectedPayment,
            delivery,
          },
        });
      } catch (serverErr) {
        if (serverErr instanceof Error && serverErr.message.includes("Estoque insuficiente")) {
          throw serverErr;
        }
        order = {
          id: key,
          total: orderTotal,
        };
      }

      const orderCode = order.id.slice(0, 8).toUpperCase();
      const pixPayload = generatePixPayload({
        amount: order.total,
        txid: `ADEGA${orderCode}`,
      });

      const now = new Date().toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      const itemsText = cartItems
        .map(
          (i) =>
            `• ${i.qty}x ${i.name}${i.description ? ` (${i.description})` : ""} - ${brl(
              i.price * i.qty,
            )}`,
        )
        .join("\n");
      const freightText =
        profile.mode === "entrega" && selectedRate
          ? `\n• 🛵 Taxa de Entrega (${selectedRate.name}): ${brl(selectedRate.price)}`
          : "";

      const changeInfo =
        selectedPayment === "Dinheiro" && profile.needsChange && profile.changeFor
          ? ` (Troco para ${brl(Number(profile.changeFor.replace(",", ".")))})`
          : "";

      const pixNoticeLine =
        selectedPayment === "Pix"
          ? `📲 *PIX (Chave Telefone):* ${PIX_KEY_DISPLAY}\n⚠️ *Atenção:* Vou enviar o comprovante do PIX aqui no WhatsApp para confirmar o pedido!`
          : `💵 *Pagamento na entrega/retirada em Dinheiro*`;

      const lines = [
        `⚡ *NOVO PEDIDO NO SITE — WILLIAN ADEGA ELÉTRICA* ⚡`,
        `📋 *Pedido:* #${orderCode}`,
        `🕒 *Data/Hora:* ${now}`,
        `────────────────────────`,
        `🛒 *ITENS DO PEDIDO:*`,
        itemsText + freightText,
        `────────────────────────`,
        `💰 *Total a Pagar:* ${brl(order.total)}`,
        `💳 *Forma de Pagamento:* ${selectedPayment}${changeInfo}`,
        pixNoticeLine,
        `────────────────────────`,
        profile.mode === "entrega"
          ? `🛵 *Modo:* Entrega em Domicílio\n📍 *Endereço:* ${delivery.address ?? "Não informado"}\n🏘️ *Região:* ${selectedRate?.name ?? profile.neighborhood ?? "Padrão"}`
          : `🏪 *Modo:* Retirada no Balcão da Loja`,
        `👤 *Cliente:* ${delivery.name} · ${profile.phone}`,
        `────────────────────────`,
        `_Pedido registrado automaticamente pelo site oficial._`,
      ];

      const msg = lines.join("\n");
      const whatsappUrl = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`;

      if (autoOpenWhatsApp) {
        if (popup) {
          popup.opener = null;
          popup.location.href = whatsappUrl;
        } else {
          window.open(whatsappUrl, "_blank", "noopener,noreferrer");
        }
      }

      clearCart();
      setCompletedOrder({
        id: order.id,
        total: order.total,
        paymentMethod: selectedPayment,
        pixPayload,
        whatsappUrl,
      });
      toast.success(
        selectedPayment === "Pix"
          ? "Pedido registrado! Pague o PIX e envie o comprovante no WhatsApp da loja."
          : "Pedido registrado e aviso enviado para o WhatsApp da loja!",
      );
    } catch (e) {
      popup?.close();
      toast.error(e instanceof Error ? e.message : "Não foi possível finalizar o pedido.");
    } finally {
      setSubmitting(false);
    }
  };

  // If order is completed, show success screen
  if (completedOrder) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card shadow-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
            <Link to="/" aria-label="Voltar ao início">
              <Logo />
            </Link>
            <Link to="/" className="text-sm font-semibold hover:text-primary">
              Voltar à Loja
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-xl px-5 py-16 text-center">
          <div className="inline-grid h-20 w-20 place-items-center rounded-full bg-electric/20 text-electric">
            <Sparkles className="h-10 w-10 text-primary" />
          </div>

          <h1 className="mt-6 font-display text-3xl font-extrabold text-foreground">
            Pedido Realizado com Sucesso!
          </h1>
          <p className="mt-2 text-muted-foreground">
            Recebemos o seu pedido e ele já está sendo preparado com muito carinho e bebidas
            trincando de geladas!
          </p>

          <div className="mt-6 rounded-2xl border bg-card p-5 sm:p-6 text-left shadow-glow">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  Número do Pedido
                </p>
                <p className="font-mono text-xl font-bold text-primary">
                  #{completedOrder.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-xs font-bold text-primary">
                {completedOrder.paymentMethod === "Pix"
                  ? "Aguardando comprovante PIX"
                  : "Aguardando confirmação"}
              </span>
            </div>

            {/* Bloco PIX com QR Code e Chave Telefone */}
            {completedOrder.paymentMethod === "Pix" && (
              <div className="mt-5 rounded-2xl border border-[#facc15]/40 bg-[#0b0f18] p-4 sm:p-5 text-center space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-black uppercase tracking-wider text-[#facc15]">
                    Pagamento via PIX · Chave Telefone
                  </p>
                  <p className="text-sm font-bold text-white">
                    Chave PIX: <span className="text-[#facc15]">{PIX_KEY_DISPLAY}</span>
                  </p>
                </div>

                <div className="mx-auto w-fit rounded-2xl bg-white p-3 shadow-xl">
                  <img
                    src={getPixQrCodeUrl(completedOrder.pixPayload, 220)}
                    alt="QR Code PIX Willian Adega Elétrica"
                    className="h-48 w-48 sm:h-52 sm:w-52 object-contain"
                  />
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <Button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(completedOrder.pixPayload);
                        toast.success("Código PIX Copia e Cola copiado!");
                      } catch {
                        toast.error("Não foi possível copiar o código PIX.");
                      }
                    }}
                    className="w-full rounded-xl bg-[#facc15] text-[#090b10] font-extrabold hover:bg-amber-300"
                  >
                    Copiar PIX (Copia e Cola)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(PIX_KEY);
                        toast.success(`Chave PIX ${PIX_KEY_DISPLAY} copiada!`);
                      } catch {
                        toast.error("Não foi possível copiar a chave.");
                      }
                    }}
                    className="w-full rounded-xl border-white/20 text-white hover:bg-white/10 font-bold"
                  >
                    Copiar Telefone: {PIX_KEY_DISPLAY}
                  </Button>
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 font-semibold">
                  ⚠️ Para o pedido ser confirmado e liberado para entrega/retirada, envie o{" "}
                  <strong className="text-white">comprovante do PIX</strong> no WhatsApp da loja!
                </div>
              </div>
            )}

            <div className="mt-4 space-y-2 text-sm">
              <p>
                <span className="font-semibold text-muted-foreground">Cliente:</span> {profile.name}
              </p>
              <p>
                <span className="font-semibold text-muted-foreground">Contato:</span>{" "}
                {profile.phone}
              </p>
              <p>
                <span className="font-semibold text-muted-foreground">Modo:</span>{" "}
                {profile.mode === "entrega" ? "Entrega em domicílio" : "Retirada na loja"}
              </p>
              {profile.mode === "entrega" && (
                <p>
                  <span className="font-semibold text-muted-foreground">Endereço:</span>{" "}
                  {formatFullAddress(profile)}
                </p>
              )}
              <p>
                <span className="font-semibold text-muted-foreground">Pagamento:</span>{" "}
                {completedOrder.paymentMethod}
              </p>
              <p className="border-t pt-2 text-base font-bold">
                <span className="text-muted-foreground">Total:</span> {brl(completedOrder.total)}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button
              onClick={() => {
                window.open(completedOrder.whatsappUrl, "_blank", "noopener,noreferrer");
              }}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold h-12 rounded-xl"
            >
              {completedOrder.paymentMethod === "Pix"
                ? "Enviar Comprovante no WhatsApp"
                : "Enviar Pedido no WhatsApp da Loja"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setCompletedOrder(null);
                navigate({ to: "/" });
              }}
              className="flex-1 font-bold h-12 rounded-xl"
            >
              Fazer Novo Pedido
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <div className="flex items-center gap-10">
            <Link
              to="/"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Voltar ao topo do site"
              className="flex items-center gap-2 transition hover:opacity-90"
            >
              <Logo />
              <span className="hidden font-display text-base font-extrabold tracking-tight sm:inline">
                WILLIAN <span className="text-electric">ADEGA ELÉTRICA</span>
              </span>
            </Link>
            <nav className="hidden gap-8 text-sm text-muted-foreground md:flex">
              <Link to="/" hash="cardapio" className="hover:text-primary">
                Cardápio
              </Link>
              <Link to="/" hash="sobre" className="hover:text-primary">
                Sobre nós
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {userEmail && (
              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                className="flex items-center gap-2 rounded-full border border-border/70 bg-card/80 py-1 pl-1 pr-2.5 text-xs font-bold transition hover:border-primary/70 sm:pl-3 sm:pr-1.5"
                title="Minha Conta"
              >
                <span className="hidden sm:inline text-primary">Minha Conta</span>
                <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-primary bg-electric font-display text-sm font-black text-primary-foreground">
                  {((profile.name || userEmail).trim()[0] || "C").toUpperCase()}
                </span>
              </button>
            )}
            <Link
              to="/"
              className="flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4" /> Voltar ao Cardápio
            </Link>
          </div>
        </div>
      </header>

      {/* Main Grid: Steps navigation on Left, Active Step Content on Right */}
      <main className="mx-auto grid max-w-6xl gap-8 px-5 py-8 md:grid-cols-[1fr_2.3fr]">
        {/* Left Column: Progress Steps */}
        <section>
          <h2 className="mb-4 font-display text-xl font-bold">Processo do Pedido</h2>
          <ol className="space-y-3">
            {steps.map((stepName, i) => {
              const isActive = i === currentStep;
              const isPast = i < currentStep;
              return (
                <li
                  key={stepName}
                  onClick={() => {
                    // Allow navigating back to already completed steps
                    if (isPast) setCurrentStep(i);
                  }}
                  className={`relative flex items-center gap-4 rounded-xl border p-4 transition ${
                    isActive
                      ? "border-primary bg-card shadow-glow"
                      : isPast
                        ? "cursor-pointer border-border bg-card/60 hover:border-primary/50"
                        : "opacity-40 border-border bg-card/30"
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold transition ${
                      isActive
                        ? "bg-electric text-primary-foreground shadow-sm"
                        : isPast
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isPast ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`font-semibold ${
                        isActive ? "text-base text-foreground" : "text-sm text-muted-foreground"
                      }`}
                    >
                      {stepName}
                    </p>
                    {isActive && (
                      <p className="text-xs text-primary font-medium">Etapa atual</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Quick Cart Summary in Sidebar */}
          {cartItems.length > 0 && (
            <div className="mt-6 rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="flex items-center gap-2 text-sm font-bold">
                  <ShoppingBag className="h-4 w-4 text-primary" /> Carrinho ({cartItems.length})
                </span>
                <span className="font-bold text-primary">{brl(orderTotal)}</span>
              </div>
              <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto text-xs text-muted-foreground">
                {cartItems.map((item) => (
                  <li key={item.id} className="flex justify-between gap-2">
                    <span className="truncate">
                      {item.qty}x {item.name}
                    </span>
                    <span className="font-semibold text-foreground">
                      {brl(item.price * item.qty)}
                    </span>
                  </li>
                ))}
                {profile.mode === "entrega" && selectedRate && (
                  <li className="flex justify-between gap-2 border-t border-border/50 pt-2 text-primary font-semibold">
                    <span className="truncate">🛵 Frete ({selectedRate.name})</span>
                    <span>{brl(deliveryFee)}</span>
                  </li>
                )}
              </ul>
            </div>
          )}
        </section>

        {/* Right Column: Step Forms */}
        <section className="rounded-2xl border bg-card p-6 shadow-glow sm:p-8">
          {/* ============================================================ */}
          {/* STEP 1: IDENTIFIQUE-SE                                       */}
          {/* ============================================================ */}
          {currentStep === 0 && (
            <div>
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-electric/20 text-primary">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold">1. Identifique-se</h3>
                  <p className="text-sm text-muted-foreground">
                    Informe seus dados para contato e emissão do pedido.
                  </p>
                </div>
              </div>

              {userEmail ? (
                /* Authenticated user view */
                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-primary/40 bg-primary/10 p-4">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-6 w-6 text-primary" />
                      <div>
                        <p className="text-sm font-bold text-foreground">Conectado com sucesso</p>
                        <p className="text-xs text-muted-foreground">{userEmail}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        clearCustomerSession();
                        setUserEmail(null);
                        supabase.auth.signOut();
                        toast.success("Você saiu da conta.");
                      }}
                      className="text-xs font-semibold text-destructive underline"
                    >
                      Sair
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Nome Completo *
                      </label>
                      <input
                        type="text"
                        value={profile.name}
                        onChange={(e) => updateProfile({ name: e.target.value })}
                        placeholder="Ex: João da Silva"
                        className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        WhatsApp / Celular com DDD *
                      </label>
                      <input
                        type="tel"
                        value={profile.phone}
                        onChange={(e) => updateProfile({ phone: formatPhone(e.target.value) })}
                        placeholder="(11) 99999-9999"
                        className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                      />
                    </div>
                  </div>

                  <Button
                    onClick={handleNextStep}
                    className="mt-4 h-12 w-full rounded-full bg-electric font-bold text-primary-foreground shadow-glow"
                  >
                    Avançar para Entrega <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              ) : (
                /* Unauthenticated: Login ou Cadastro */
                <div className="mt-6">
                  {/* Mode switch */}
                  <div className="flex rounded-xl bg-secondary p-1">
                    <button
                      type="button"
                      onClick={() => setAuthMode("account")}
                      className={`flex-1 rounded-lg py-2 text-sm font-bold transition ${
                        authMode === "account"
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Login / Cadastre-se
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode("quick")}
                      className={`flex-1 rounded-lg py-2 text-sm font-bold transition ${
                        authMode === "quick"
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Identificação Rápida
                    </button>
                  </div>

                  {authMode === "account" ? (
                    <div className="mt-5 space-y-4">
                      {/* Botões Sociais: Google, Facebook, Apple */}
                      <div className="flex items-center justify-center gap-2.5 sm:gap-3">
                        <button
                          type="button"
                          onClick={() => handleOAuthAuth("google")}
                          title="Entrar com Google"
                          className="flex flex-1 items-center justify-center gap-2 h-12 rounded-xl border border-border/80 bg-secondary/70 hover:bg-secondary hover:border-primary/60 font-bold text-xs transition"
                        >
                          <GoogleIcon /> <span>Google</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOAuthAuth("facebook")}
                          title="Entrar com Facebook"
                          className="flex flex-1 items-center justify-center gap-2 h-12 rounded-xl border border-border/80 bg-secondary/70 hover:bg-secondary hover:border-primary/60 font-bold text-xs transition"
                        >
                          <FacebookIcon /> <span>Facebook</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOAuthAuth("apple")}
                          title="Entrar com Apple"
                          className="flex flex-1 items-center justify-center gap-2 h-12 rounded-xl border border-border/80 bg-secondary/70 hover:bg-secondary hover:border-primary/60 font-bold text-xs transition"
                        >
                          <AppleIcon /> <span>Apple</span>
                        </button>
                      </div>

                      <div className="relative my-2 flex items-center justify-center text-xs text-muted-foreground">
                        <span className="h-px flex-1 bg-border" />
                        <span className="px-3 bg-card font-semibold uppercase">ou com e-mail</span>
                        <span className="h-px flex-1 bg-border" />
                      </div>

                      {/* Alternador Entrar vs Criar Conta */}
                      <div className="grid grid-cols-2 rounded-lg border bg-background p-1 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setSignup(false)}
                          className={`rounded-md py-1.5 transition ${
                            !signup
                              ? "bg-electric text-primary-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          Já tenho conta (Entrar)
                        </button>
                        <button
                          type="button"
                          onClick={() => setSignup(true)}
                          className={`rounded-md py-1.5 transition ${
                            signup
                              ? "bg-electric text-primary-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          Criar nova conta
                        </button>
                      </div>

                      <form onSubmit={handleEmailAuth} className="space-y-3 pt-1">
                        {signup && (
                          <>
                            <div>
                              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Nome Completo *
                              </label>
                              <input
                                type="text"
                                required
                                value={loginName}
                                onChange={(e) => setLoginName(e.target.value)}
                                placeholder="Ex: Roberto Carlos"
                                className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Celular / WhatsApp com DDD *
                              </label>
                              <input
                                type="tel"
                                required
                                value={loginPhone}
                                onChange={(e) => setLoginPhone(formatPhone(e.target.value))}
                                placeholder="(11) 99999-9999"
                                className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary"
                              />
                            </div>
                          </>
                        )}

                        <div>
                          <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            E-mail *
                          </label>
                          <input
                            type="email"
                            required
                            placeholder="seu@email.com"
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            Senha * (mínimo 6 dígitos)
                          </label>
                          <input
                            type="password"
                            required
                            minLength={6}
                            placeholder="Sua senha segura"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary"
                          />
                        </div>

                        <Button
                          type="submit"
                          disabled={authLoading}
                          className="mt-2 h-12 w-full rounded-full bg-electric font-bold text-primary-foreground shadow-glow"
                        >
                          {authLoading
                            ? "Conectando..."
                            : signup
                              ? "Cadastrar e Avançar para Entrega"
                              : "Entrar e Avançar para Entrega"}
                        </Button>
                      </form>

                      <p className="text-center text-xs text-muted-foreground pt-1">
                        Seus dados e endereços salvos ficarão disponíveis para suas próximas compras!
                      </p>
                    </div>
                  ) : (
                    /* Identificação Rápida */
                    <div className="mt-5 space-y-4">
                      <p className="text-xs text-muted-foreground">
                        Preencha seus dados rápidos para receber o pedido sem criar senha:
                      </p>
                      <div>
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Nome Completo *
                        </label>
                        <input
                          type="text"
                          required
                          value={profile.name}
                          onChange={(e) => updateProfile({ name: e.target.value })}
                          placeholder="Ex: Carlos Eduardo"
                          className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          WhatsApp / Telefone para contato *
                        </label>
                        <input
                          type="tel"
                          required
                          value={profile.phone}
                          onChange={(e) => updateProfile({ phone: formatPhone(e.target.value) })}
                          placeholder="(11) 99999-9999"
                          className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          E-mail (opcional)
                        </label>
                        <input
                          type="email"
                          value={profile.email}
                          onChange={(e) => updateProfile({ email: e.target.value })}
                          placeholder="carlos@email.com"
                          className="mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                        />
                      </div>

                      <Button
                        onClick={handleNextStep}
                        className="mt-2 h-12 w-full rounded-full bg-electric font-bold text-primary-foreground shadow-glow"
                      >
                        Avançar para Entrega <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* STEP 2: MODO DE ENTREGA                                      */}
          {/* ============================================================ */}
          {currentStep === 1 && (
            <div>
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-electric/20 text-primary">
                  <Bike className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold">2. Modo de Entrega</h3>
                  <p className="text-sm text-muted-foreground">
                    Como você prefere receber suas bebidas?
                  </p>
                </div>
              </div>

              {/* Banner do Cliente Identificado */}
              <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 p-3 text-xs">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-primary shrink-0" />
                  <span className="text-foreground">
                    Identificado como: <strong>{profile.name || "Cliente"}</strong> · Tel:{" "}
                    <strong>{profile.phone || "Não informado"}</strong>
                    {userEmail && <span className="text-muted-foreground ml-1">({userEmail})</span>}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentStep(0)}
                  className="font-bold text-primary hover:underline text-left sm:text-right"
                >
                  Alterar dados
                </button>
              </div>

              {/* Delivery mode selection */}
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div
                  onClick={() => updateProfile({ mode: "entrega" })}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    profile.mode === "entrega"
                      ? "border-primary bg-primary/10 shadow-glow"
                      : "border-border bg-card/60 hover:border-primary/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-bold">
                      <Bike className="h-5 w-5 text-primary" /> Entrega em Domicílio
                    </span>
                    <span className="rounded-full bg-electric/20 px-2.5 py-0.5 text-xs font-bold text-primary">
                      30-50 min
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Entregamos na sua casa com bebidas super geladas no conforto do seu sofá.
                  </p>
                </div>

                <div
                  onClick={() => updateProfile({ mode: "retirada" })}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    profile.mode === "retirada"
                      ? "border-primary bg-primary/10 shadow-glow"
                      : "border-border bg-card/60 hover:border-primary/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-bold">
                      <Store className="h-5 w-5 text-primary" /> Retirada no Balcão
                    </span>
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-foreground">
                      Grátis · 15 min
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Retire direto na nossa loja sem fila: balcão Willian Adega Elétrica.
                  </p>
                </div>
              </div>

              {/* Form conditional on mode */}
              {profile.mode === "entrega" ? (
                <div className="mt-6 space-y-4 rounded-2xl border bg-background/50 p-5">
                  {/* Seletor de Região de Frete */}
                  <div className="rounded-xl border border-primary/25 bg-card/80 p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-primary">
                        <Bike className="h-4 w-4" /> Selecione a Região de Entrega (Frete) *
                      </span>
                      {selectedRate && (
                        <span className="rounded-full bg-electric/15 px-2.5 py-0.5 text-xs font-extrabold text-primary">
                          Taxa: {brl(selectedRate.price)}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {shippingRates.map((rate) => {
                        const isSelected = selectedRate?.id === rate.id;
                        return (
                          <button
                            key={rate.id}
                            type="button"
                            onClick={() =>
                              updateProfile({
                                regionId: rate.id,
                                regionName: rate.name,
                                neighborhood: profile.neighborhood || rate.name,
                              })
                            }
                            className={`flex flex-col items-start justify-between rounded-xl border p-2.5 text-left transition ${
                              isSelected
                                ? "border-primary bg-electric text-primary-foreground shadow-sm"
                                : "border-border/70 bg-background hover:border-primary/60 text-foreground"
                            }`}
                          >
                            <span className="text-xs font-bold leading-tight">{rate.name}</span>
                            <span
                              className={`mt-1 text-sm font-black ${
                                isSelected ? "text-primary-foreground" : "text-primary"
                              }`}
                            >
                              {brl(rate.price)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-foreground">
                      <MapPin className="h-4 w-4 text-primary" /> Endereço de Entrega
                    </h4>
                    {profile.street && profile.number && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-500">
                        <CheckCircle2 className="h-3 w-3" /> Endereço cadastrado carregado
                      </span>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-1">
                      <label className="text-xs font-semibold text-muted-foreground">CEP</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={profile.cep}
                          onChange={(e) => {
                            const formatted = formatCep(e.target.value);
                            updateProfile({ cep: formatted });
                            if (formatted.replace(/\D/g, "").length === 8) {
                              searchCep(formatted);
                            }
                          }}
                          placeholder="00000-000"
                          className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-muted-foreground">
                        Rua / Avenida *
                      </label>
                      <input
                        type="text"
                        required
                        value={profile.street}
                        onChange={(e) => updateProfile({ street: e.target.value })}
                        placeholder="Ex: Av. Paulista"
                        className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">
                        Número *
                      </label>
                      <input
                        type="text"
                        required
                        value={profile.number}
                        onChange={(e) => updateProfile({ number: e.target.value })}
                        placeholder="123"
                        className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">
                        Complemento
                      </label>
                      <input
                        type="text"
                        value={profile.complement}
                        onChange={(e) => updateProfile({ complement: e.target.value })}
                        placeholder="Apto 42, Bloco B"
                        className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">Bairro</label>
                      <input
                        type="text"
                        value={profile.neighborhood}
                        onChange={(e) => updateProfile({ neighborhood: e.target.value })}
                        placeholder="Bairro"
                        className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">Cidade</label>
                      <input
                        type="text"
                        value={profile.city}
                        onChange={(e) => updateProfile({ city: e.target.value })}
                        placeholder="São Paulo"
                        className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">
                        Ponto de Referência
                      </label>
                      <input
                        type="text"
                        value={profile.reference}
                        onChange={(e) => updateProfile({ reference: e.target.value })}
                        placeholder="Próximo à padaria, portão preto"
                        className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-dashed border-primary/50 bg-primary/5 p-5">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <Store className="h-4 w-4 text-primary" /> Endereço para Retirada
                  </h4>
                  <p className="mt-2 text-sm text-foreground">
                    <strong>Willian Adega Elétrica</strong>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Balcão Principal da Adega · Bebidas geladas separadas com agilidade.
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-primary font-medium">
                    <Clock className="h-3.5 w-3.5" />
                    Horário de atendimento: Segunda a Domingo, das 10h às 02h.
                  </div>
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <Button variant="outline" onClick={handlePrevStep} className="font-semibold">
                  Voltar
                </Button>
                <Button
                  onClick={handleNextStep}
                  className="flex-1 bg-electric font-bold text-primary-foreground shadow-glow"
                >
                  Avançar para Pagamento <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* STEP 3: FORMA DE PAGAMENTO                                   */}
          {/* ============================================================ */}
          {currentStep === 2 && (
            <div>
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-electric/20 text-primary">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold">3. Forma de Pagamento</h3>
                  <p className="text-sm text-muted-foreground">
                    Escolha como deseja pagar ao receber ou retirar seu pedido.
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {/* Pix */}
                <div
                  onClick={() => updateProfile({ paymentMethod: "Pix" })}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    profile.paymentMethod === "Pix"
                      ? "border-primary bg-primary/10 shadow-glow"
                      : "border-border bg-card/60 hover:border-primary/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-bold text-foreground">
                      <QrCode className="h-5 w-5 text-primary" /> PIX
                    </span>
                    <span className="rounded-full bg-electric/20 px-2 py-0.5 text-xs font-bold text-primary">
                      QR Code + Chave
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Chave Telefone: <strong className="text-foreground">{PIX_KEY_DISPLAY}</strong>. Envie o comprovante no WhatsApp da loja para confirmar.
                  </p>
                </div>

                {/* Dinheiro */}
                <div
                  onClick={() => updateProfile({ paymentMethod: "Dinheiro" })}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    profile.paymentMethod === "Dinheiro"
                      ? "border-primary bg-primary/10 shadow-glow"
                      : "border-border bg-card/60 hover:border-primary/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-bold text-foreground">
                      <Banknote className="h-5 w-5 text-primary" /> Dinheiro
                    </span>
                    <span className="text-xs text-muted-foreground">Espécie</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Pagamento em notas na entrega ou no balcão da adega.
                  </p>
                </div>
              </div>

              {/* Aviso e QR Code prévio se PIX */}
              {profile.paymentMethod === "Pix" && (
                <div className="mt-4 rounded-xl border border-[#facc15]/30 bg-[#facc15]/5 p-4 text-xs sm:text-sm space-y-2">
                  <p className="font-bold text-[#facc15]">
                    📲 Chave PIX (Telefone da Loja): {PIX_KEY_DISPLAY}
                  </p>
                  <p className="text-muted-foreground">
                    Ao finalizar, o <strong className="text-foreground">QR Code PIX</strong> será gerado automaticamente com o valor exato do seu pedido.{" "}
                    <strong className="text-foreground">Para o pedido ser confirmado, envie o comprovante no WhatsApp da loja.</strong>
                  </p>
                </div>
              )}

              {/* Troco option if Dinheiro */}
              {profile.paymentMethod === "Dinheiro" && (
                <div className="mt-4 rounded-xl border bg-background/50 p-4">
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={profile.needsChange}
                      onChange={(e) => updateProfile({ needsChange: e.target.checked })}
                      className="h-4 w-4 rounded accent-primary"
                    />
                    Precisa de troco?
                  </label>
                  {profile.needsChange && (
                    <div className="mt-3">
                      <label className="text-xs font-semibold text-muted-foreground">
                        Troco para quanto?
                      </label>
                      <input
                        type="text"
                        value={profile.changeFor}
                        onChange={(e) => updateProfile({ changeFor: e.target.value })}
                        placeholder="Ex: R$ 50,00 ou R$ 100,00"
                        className="mt-1 h-10 w-full max-w-xs rounded-lg border bg-background px-3 text-sm focus:border-primary outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <Button variant="outline" onClick={handlePrevStep} className="font-semibold">
                  Voltar
                </Button>
                <Button
                  onClick={handleNextStep}
                  className="flex-1 bg-electric font-bold text-primary-foreground shadow-glow"
                >
                  Conferir Pedido <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* STEP 4: CONFIRA SEU PEDIDO                                   */}
          {/* ============================================================ */}
          {currentStep === 3 && (
            <div>
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-electric/20 text-primary">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold">4. Confira seu Pedido</h3>
                  <p className="text-sm text-muted-foreground">
                    Revise todos os itens e detalhes antes de finalizar.
                  </p>
                </div>
              </div>

              {cartItems.length === 0 ? (
                <div className="my-10 text-center">
                  <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
                  <h4 className="mt-3 font-bold text-lg">Seu carrinho está vazio</h4>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Adicione itens ao seu carrinho para finalizar o pedido.
                  </p>
                  <Button
                    onClick={() => navigate({ to: "/" })}
                    className="mt-4 bg-electric font-bold text-primary-foreground shadow-glow"
                  >
                    Explorar Cardápio
                  </Button>
                </div>
              ) : (
                <div className="mt-6 space-y-6">
                  {/* Products list */}
                  <div className="rounded-2xl border bg-background/50 p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Itens Escolhidos ({cartItems.length})
                    </h4>
                    <div className="mt-3 divide-y">
                      {cartItems.map((item) => (
                        <div key={item.id} className="flex items-center justify-between py-3">
                          <div className="flex items-center gap-3">
                            <ProductPhoto
                              url={item.image_url}
                              name={item.name}
                              className="h-12 w-12 rounded-lg"
                            />
                            <div>
                              <p className="font-bold text-sm text-foreground">{item.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {brl(item.price)} cada
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5">
                              <button
                                type="button"
                                onClick={() => updateCartItem(item.id, -1)}
                                className="text-muted-foreground hover:text-foreground"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-5 text-center text-xs font-bold">{item.qty}</span>
                              <button
                                type="button"
                                onClick={() => updateCartItem(item.id, 1)}
                                className="text-primary hover:text-primary/80"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <span className="min-w-16 text-right font-bold text-sm">
                              {brl(item.price * item.qty)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Summary of Customer, Delivery and Payment */}
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border bg-card p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-muted-foreground">
                          Cliente
                        </span>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(0)}
                          className="text-xs font-bold text-primary hover:underline"
                        >
                          Alterar
                        </button>
                      </div>
                      <p className="mt-2 text-sm font-semibold">{profile.name}</p>
                      <p className="text-xs text-muted-foreground">{profile.phone}</p>
                      {profile.email && (
                        <p className="text-xs text-muted-foreground truncate">{profile.email}</p>
                      )}
                    </div>

                    <div className="rounded-xl border bg-card p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-muted-foreground">
                          Entrega
                        </span>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(1)}
                          className="text-xs font-bold text-primary hover:underline"
                        >
                          Alterar
                        </button>
                      </div>
                      <p className="mt-2 text-sm font-semibold">
                        {profile.mode === "entrega" ? "🛵 Entrega rápida" : "🏪 Retirada no balcão"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {profile.mode === "entrega"
                          ? formatFullAddress(profile)
                          : "Willian Adega Elétrica"}
                      </p>
                    </div>

                    <div className="rounded-xl border bg-card p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-muted-foreground">
                          Pagamento
                        </span>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(2)}
                          className="text-xs font-bold text-primary hover:underline"
                        >
                          Alterar
                        </button>
                      </div>
                      <p className="mt-2 text-sm font-semibold">{profile.paymentMethod}</p>
                      {profile.paymentMethod === "Dinheiro" &&
                        profile.needsChange &&
                        profile.changeFor && (
                          <p className="text-xs text-muted-foreground">
                            Troco para: R$ {profile.changeFor}
                          </p>
                        )}
                    </div>
                  </div>

                  {/* Totals Breakdown */}
                  <div className="rounded-2xl border bg-card p-5">
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>Subtotal dos produtos</span>
                      <span>{brl(subtotal)}</span>
                    </div>
                    <div className="mt-1 flex justify-between text-sm text-muted-foreground">
                      <span>Taxa de entrega</span>
                      <span className="font-semibold text-primary">
                        {profile.mode === "entrega"
                          ? selectedRate
                            ? `${selectedRate.name} · ${brl(deliveryFee)}`
                            : brl(deliveryFee)
                          : "Grátis (Retirada)"}
                      </span>
                    </div>
                    <div className="mt-3 flex justify-between border-t pt-3 text-xl font-extrabold text-foreground">
                      <span>Total do Pedido</span>
                      <span className="text-primary">{brl(orderTotal)}</span>
                    </div>
                  </div>

                  {/* Actions: Se PIX, exibe o QR Code primeiro e depois o cliente envia a comanda/comprovante no WhatsApp */}
                  <div className="space-y-3">
                    <Button
                      disabled={submitting}
                      onClick={() => handleFinalize(profile.paymentMethod !== "Pix")}
                      className="h-14 w-full rounded-2xl bg-electric text-sm sm:text-base font-extrabold text-primary-foreground shadow-glow disabled:opacity-50"
                    >
                      {submitting
                        ? "Finalizando pedido..."
                        : profile.paymentMethod === "Pix"
                          ? "Finalizar Pedido e Gerar QR Code PIX"
                          : "Finalizar Pedido e Avisar no WhatsApp da Loja"}
                    </Button>
                    <p className="text-center text-[11px] text-muted-foreground">
                      {profile.paymentMethod === "Pix"
                        ? "Primeiro vamos mostrar o QR Code e a Chave PIX para você pagar. Depois, basta clicar no botão para enviar a comanda e o comprovante no WhatsApp."
                        : "Seu pedido será registrado no sistema e uma mensagem de aviso será aberta automaticamente no WhatsApp da loja."}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <AgeGateModal />
      <AccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        onSignOut={() => {
          clearCustomerSession();
          setUserEmail(null);
          supabase.auth.signOut();
          setCurrentStep(0);
          toast.success("Você saiu da conta.");
        }}
      />
      <FloatingSocialButtons />
    </div>
  );
}
