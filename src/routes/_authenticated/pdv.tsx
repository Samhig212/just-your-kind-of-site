import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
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
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { ProductPhoto } from "@/components/product-photo";
import { createSale, listProducts, listTodaySales } from "@/lib/pdv.functions";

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

const productsQ = queryOptions({ queryKey: ["products"], queryFn: () => listProducts() });
const todaySalesQ = queryOptions({ queryKey: ["todaySales"], queryFn: () => listTodaySales() });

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
    ]),
  component: Pdv,
});

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Pdv() {
  const navigate = useNavigate();
  const createSaleFn = useServerFn(createSale);
  const queryClient = useQueryClient();
  const { data: products = [] } = useQuery(productsQ);
  const { data: sales = [] } = useQuery(todaySalesQ);

  const [cat, setCat] = useState<string | "Todos">("Todos");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [payment, setPayment] = useState<Payment>("Dinheiro");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [requestKey, setRequestKey] = useState<string | null>(null);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))),
    [products],
  );
  const list = cat === "Todos" ? products : products.filter((p) => p.category === cat);
  const items = useMemo(
    () => products.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] ?? 0 })),
    [cart, products],
  );
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const count = items.reduce((s, i) => s + i.qty, 0);
  const dayTotal = sales.reduce((s, x) => s + x.total, 0);

  const change = (id: string, d: number) => {
    setRequestKey(null);
    setCart((c) => {
      const q = (c[id] ?? 0) + d;
      const n = { ...c };
      if (q <= 0) delete n[id];
      else n[id] = q;
      return n;
    });
  };

  const finalize = useMutation({
    mutationFn: () => {
      const key = requestKey ?? crypto.randomUUID();
      setRequestKey(key);
      return createSaleFn({
        data: {
          items: items.map((i) => ({ productId: i.id, quantity: i.qty })),
          paymentMethod: payment,
          requestKey: key,
        },
      });
    },
    onSuccess: (sale) => {
      toast.success(`Venda registrada — ${brl(sale.total)}`);
      setCart({});
      setRequestKey(null);
      setCheckoutOpen(false);
      queryClient.invalidateQueries({ queryKey: ["todaySales"] });
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível registrar a venda."),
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

  const checkout = (
    <PdvCheckout
      items={items}
      total={total}
      payment={payment}
      setPayment={(p) => {
        setPayment(p);
        setRequestKey(null);
      }}
      change={change}
      pending={finalize.isPending}
      onFinish={() => finalize.mutate()}
    />
  );

  return (
    <div className="min-h-screen pb-24 lg:pb-0">
      <header className="sticky top-0 z-30 border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Link
            to="/"
            title="Ir para o menu principal do site"
            className="flex items-center gap-2 transition hover:opacity-80"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-primary bg-bolt font-display text-base text-foreground">
              W
            </span>
            <span className="font-display text-sm font-extrabold tracking-tight sm:text-base">
              CAIXA <span className="text-electric">ADEGA ELÉTRICA</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/admin"
              className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-2 text-sm font-semibold transition hover:border-primary"
            >
              <Package className="h-4 w-4" />
              <span className="hidden sm:inline">Produtos</span>
            </Link>
            <button
              onClick={signOut}
              className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-2 text-sm font-semibold transition hover:border-destructive"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {chips.map(({ name, icon: Icon }) => (
                <button
                  key={name}
                  onClick={() => setCat(name)}
                  className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                    cat === name
                      ? "border-primary bg-electric text-primary-foreground"
                      : "bg-card hover:border-primary"
                  }`}
                >
                  <Icon className="h-4 w-4" /> {name}
                </button>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {list.map((p) => {
                const q = cart[p.id] ?? 0;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col rounded-2xl border bg-card p-4 transition hover:border-primary"
                  >
                    <ProductPhoto
                      url={p.image_url}
                      name={p.name}
                      className="aspect-square w-full"
                    />
                    <h3 className="mt-3 font-sans text-base font-bold">{p.name}</h3>
                    <p className="text-sm text-muted-foreground">{p.description}</p>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <span className="text-lg font-bold">{brl(p.price)}</span>
                      {q === 0 ? (
                        <button
                          onClick={() => change(p.id, 1)}
                          aria-label={`Adicionar ${p.name}`}
                          className="grid h-9 w-9 place-items-center rounded-full bg-electric text-primary-foreground"
                        >
                          <Plus className="h-5 w-5" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-2 rounded-full bg-secondary px-1">
                          <button
                            onClick={() => change(p.id, -1)}
                            aria-label="Remover"
                            className="grid h-8 w-8 place-items-center"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-4 text-center font-bold">{q}</span>
                          <button
                            onClick={() => change(p.id, 1)}
                            aria-label="Adicionar"
                            className="grid h-8 w-8 place-items-center text-primary"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <aside className="hidden lg:flex flex-col gap-4">
            {checkout}
            <TodaySales sales={sales} dayTotal={dayTotal} />
          </aside>
        </div>
      </div>

      {/* Mobile bottom bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background p-3 lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">{count} itens</p>
            <p className="text-lg font-bold">{brl(total)}</p>
          </div>
          <button
            onClick={() => setCheckoutOpen(true)}
            disabled={count === 0}
            className="rounded-full bg-electric px-6 py-3 font-bold text-primary-foreground shadow-glow disabled:opacity-40"
          >
            Fechar venda
          </button>
        </div>
      </div>

      {checkoutOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-background/70 backdrop-blur-sm lg:hidden"
          onClick={() => setCheckoutOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-sm flex-col overflow-y-auto border-l bg-card p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Fechar venda</h2>
              <button onClick={() => setCheckoutOpen(false)} aria-label="Fechar">
                <X />
              </button>
            </div>
            {checkout}
            <div className="mt-4">
              <TodaySales sales={sales} dayTotal={dayTotal} />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function PdvCheckout({
  items,
  total,
  payment,
  setPayment,
  change,
  pending,
  onFinish,
}: {
  items: { id: string; name: string; description: string; price: number; qty: number }[];
  total: number;
  payment: Payment;
  setPayment: (p: Payment) => void;
  change: (id: string, d: number) => void;
  pending: boolean;
  onFinish: () => void;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <h2 className="font-display text-lg font-extrabold">Venda atual</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Toque nos produtos para adicionar.</p>
      ) : (
        <div className="mt-3 space-y-3">
          {items.map((i) => (
            <div key={i.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold">{i.name}</p>
                <p className="text-xs text-muted-foreground">{brl(i.price)}</p>
              </div>
              <div className="flex items-center gap-2 rounded-full bg-secondary px-1">
                <button
                  onClick={() => change(i.id, -1)}
                  className="grid h-7 w-7 place-items-center"
                  aria-label="Remover"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-4 text-center text-sm font-bold">{i.qty}</span>
                <button
                  onClick={() => change(i.id, 1)}
                  className="grid h-7 w-7 place-items-center text-primary"
                  aria-label="Adicionar"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 border-t pt-4">
        <p className="text-sm font-semibold">Forma de recebimento</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {payments.map(({ name, icon: Icon }) => (
            <button
              key={name}
              onClick={() => setPayment(name)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                payment === name
                  ? "border-primary bg-electric text-primary-foreground"
                  : "bg-background hover:border-primary"
              }`}
            >
              <Icon className="h-4 w-4" /> {name}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between text-xl font-extrabold">
          <span>Total</span>
          <span>{brl(total)}</span>
        </div>
        <button
          disabled={items.length === 0 || pending}
          onClick={onFinish}
          className="mt-3 w-full rounded-full bg-electric py-3 font-bold text-primary-foreground shadow-glow disabled:opacity-40"
        >
          {pending ? "Registrando..." : "Finalizar venda"}
        </button>
      </div>
    </div>
  );
}

function TodaySales({
  sales,
  dayTotal,
}: {
  sales: { id: string; total: number; payment_method: string; created_at: string }[];
  dayTotal: number;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-base font-extrabold">Vendas de hoje</h2>
        <span className="font-bold text-electric">{brl(dayTotal)}</span>
      </div>
      {sales.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nenhuma venda registrada hoje.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {sales.slice(0, 10).map((s) => (
            <li key={s.id} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {new Date(s.created_at).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · {s.payment_method}
              </span>
              <span className="font-bold">{brl(s.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
