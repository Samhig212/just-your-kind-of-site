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
  Boxes,
  Calendar,
  Search,
  TrendingUp,
  RotateCcw,
  ShoppingBag,
  Trash2,
  Clock,
  Bike,
  Store,
  CheckCircle2,
  AlertTriangle,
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
  createSale,
  listProducts,
  listTodaySales,
  listSalesAgenda,
  updateProductStock,
  resetAllStockTo100,
} from "@/lib/pdv.functions";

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
  queryFn: () => listProducts(),
  staleTime: 30000,
});

const todaySalesQ = queryOptions({
  queryKey: ["todaySales"],
  queryFn: () => listTodaySales(),
  refetchInterval: 15000,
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
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [payment, setPayment] = useState<Payment>("Dinheiro");
  const [cashReceived, setCashReceived] = useState<string>("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [requestKey, setRequestKey] = useState<string | null>(null);

  // Modals state in top bar
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [agendaModalOpen, setAgendaModalOpen] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))),
    [products],
  );

  // Filter products by category and search
  const qSearch = search.trim().toLowerCase();
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = cat === "Todos" || p.category === cat;
      const matchSearch =
        !qSearch ||
        `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(qSearch);
      return matchCat && matchSearch;
    });
  }, [products, cat, qSearch]);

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

  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const count = items.reduce((s, i) => s + i.qty, 0);
  const dayTotal = sales.reduce((s, x) => s + x.total, 0);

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
    setRequestKey(null);
    setPayment("Dinheiro");
    setCashReceived("");
    setSearch("");
    setCheckoutOpen(false);
  };

  const clearCart = resetSaleEnvironment;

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
      toast.success(`Venda registrada com sucesso — ${brl(sale.total)}. Caixa pronto para novo pedido!`);
      resetSaleEnvironment();
      queryClient.invalidateQueries({ queryKey: ["todaySales"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["salesAgenda"] });
      queryClient.invalidateQueries({ queryKey: ["allProducts"] });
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

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* ============================================================ */}
      {/* BARRA FIXA SUPERIOR (HEADER PADRÃO DO PDV)                   */}
      {/* ============================================================ */}
      <header className="sticky top-0 z-30 border-b bg-card shadow-sm">
        <div className="mx-auto flex max-w-[1700px] items-center justify-between px-4 py-2.5 sm:px-6">
          {/* Logo & Marca do Caixa */}
          <Link
            to="/"
            title="Ir para o menu do site"
            className="flex items-center gap-2.5 transition hover:opacity-85"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl border-2 border-primary bg-bolt font-display text-base text-foreground shadow-sm">
              W
            </span>
            <div className="leading-tight">
              <span className="font-display text-sm font-extrabold tracking-tight sm:text-base">
                CAIXA <span className="text-electric">ADEGA ELÉTRICA</span>
              </span>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
                Terminal PDV
              </p>
            </div>
          </Link>

          {/* Botões de Ação na Barra Fixa */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Campo 1: ESTOQUE */}
            <button
              onClick={() => setStockModalOpen(true)}
              className="flex items-center gap-2 rounded-xl border bg-background px-3 py-2 text-xs sm:text-sm font-bold transition hover:border-primary shadow-sm hover:shadow-glow"
            >
              <Boxes className="h-4 w-4 text-primary" />
              <span>Estoque</span>
              {lowStockCount > 0 ? (
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-500">
                  {lowStockCount} alertas
                </span>
              ) : (
                <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[10px] font-extrabold text-primary">
                  100%
                </span>
              )}
            </button>

            {/* Campo 2: VENDAS DO DIA & AGENDA */}
            <button
              onClick={() => setAgendaModalOpen(true)}
              className="flex items-center gap-2 rounded-xl border bg-background px-3 py-2 text-xs sm:text-sm font-bold transition hover:border-primary shadow-sm hover:shadow-glow"
            >
              <Calendar className="h-4 w-4 text-electric" />
              <div className="text-left hidden sm:block leading-tight">
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                  Vendas do Dia
                </span>
                <span className="text-xs font-extrabold text-primary">{brl(dayTotal)}</span>
              </div>
              <span className="sm:hidden font-bold text-primary">{brl(dayTotal)}</span>
              <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-bold">
                {sales.length}
              </span>
            </button>

            <div className="h-6 w-px bg-border hidden sm:block" />

            {/* Atalho Produtos Admin */}
            <Link
              to="/admin"
              className="hidden md:flex items-center gap-1.5 rounded-xl border bg-card px-3 py-2 text-xs sm:text-sm font-semibold transition hover:border-primary"
            >
              <Package className="h-4 w-4" />
              <span>Cadastros</span>
            </Link>

            {/* Sair */}
            <button
              onClick={signOut}
              title="Sair do Caixa"
              className="flex items-center gap-1.5 rounded-xl border bg-card px-2.5 py-2 text-xs sm:text-sm font-semibold transition hover:border-destructive text-muted-foreground hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      {/* ============================================================ */}
      {/* CORPO DO PDV: CATÁLOGO PADRÃO (ESQUERDA) + COMANDA (DIREITA) */}
      {/* ============================================================ */}
      <div className="mx-auto flex-1 w-full max-w-[1700px] px-4 py-4 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-[1fr_390px] xl:grid-cols-[1fr_430px]">
          {/* Coluna Esquerda: Filtros e Grid de Produtos Padronizado */}
          <div className="flex flex-col min-w-0">
            {/* Barra de Busca + Categorias */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar produto por nome ou categoria..."
                  className="h-10 w-full rounded-xl border bg-card pl-9 pr-3 text-sm focus:border-primary outline-none shadow-sm"
                />
                {search && (
                  <button
                    onClick={() => setSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Categorias em Chips compactos */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 max-w-full no-scrollbar">
                {chips.map(({ name, icon: Icon }) => (
                  <button
                    key={name}
                    onClick={() => setCat(name)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      cat === name
                        ? "border-primary bg-electric text-primary-foreground shadow-sm"
                        : "bg-card text-muted-foreground hover:border-primary hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {name}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid de Produtos Compacto e Padronizado no PDV */}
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
                    className={`relative flex flex-col rounded-xl border p-2.5 transition select-none ${
                      isOutOfStock
                        ? "bg-card/40 border-border/50 opacity-60 cursor-not-allowed"
                        : "bg-card hover:border-primary cursor-pointer hover:shadow-md"
                    } ${q > 0 ? "border-primary ring-1 ring-primary/40 bg-primary/5" : ""}`}
                  >
                    {/* Badge de Estoque no PDV */}
                    <div className="absolute top-2 left-2 z-10 flex gap-1">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold shadow-sm ${
                          isOutOfStock
                            ? "bg-destructive text-destructive-foreground"
                            : stock <= 10
                              ? "bg-amber-500 text-white"
                              : "bg-background/90 text-foreground border border-border"
                        }`}
                      >
                        {isOutOfStock ? "Esgotado" : `${stock} un`}
                      </span>
                    </div>

                    {/* Foto Compacta do Produto */}
                    <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-background">
                      <ProductPhoto
                        url={p.image_url ?? null}
                        name={p.name}
                        className={`w-full h-full object-cover ${isOutOfStock ? "grayscale" : ""}`}
                      />
                    </div>

                    {/* Dados do Produto */}
                    <div className="mt-2 flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="font-bold text-xs sm:text-sm line-clamp-1 text-foreground" title={p.name}>
                          {p.name}
                        </h4>
                        <p className="text-[11px] text-muted-foreground truncate">{p.category}</p>
                      </div>

                      <div className="mt-2 flex items-center justify-between pt-1 border-t border-border/40">
                        <span className="text-sm font-extrabold text-foreground">{brl(p.price)}</span>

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
                            <span className="w-4 text-center text-xs font-bold text-primary">{q}</span>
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
                <Search className="mx-auto h-10 w-10 text-muted-foreground/40" />
                <p className="mt-2 font-bold text-sm">Nenhum produto encontrado</p>
                <p className="text-xs">Tente buscar por outro termo ou categoria.</p>
              </div>
            )}
          </div>

          {/* Coluna Direita: Venda Atual (Caixa / Checkout Fixo) */}
          <aside className="hidden lg:flex flex-col rounded-2xl border bg-card p-4 shadow-sm h-[calc(100vh-85px)] sticky top-[73px]">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-primary" />
                <h3 className="font-display text-base font-extrabold text-foreground">
                  Comanda / Venda Atual
                </h3>
              </div>
              <button
                onClick={resetSaleEnvironment}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition font-semibold rounded-lg hover:bg-secondary px-2 py-1"
                title="Limpar e preparar para novo pedido"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Novo Pedido
              </button>
            </div>

            {/* Lista dos Itens na Venda Atual */}
            <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
              {items.length === 0 ? (
                <div className="h-full grid place-items-center text-center p-6 text-muted-foreground">
                  <div>
                    <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
                      <ShoppingBag className="h-6 w-6" />
                    </div>
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-500">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Caixa Livre · Novo Pedido
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Toque nos produtos ao lado para iniciar a venda.
                    </p>
                  </div>
                </div>
              ) : (
                items.map((i) => (
                  <div
                    key={i.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/50 p-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-foreground">{i.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {brl(i.price)} cada · Subtotal:{" "}
                        <span className="font-semibold text-foreground">
                          {brl(i.price * i.qty)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1 rounded-lg bg-secondary px-1 py-0.5">
                      <button
                        onClick={() => change(i.id, -1)}
                        className="grid h-6 w-6 place-items-center text-muted-foreground hover:text-foreground"
                        aria-label="Diminuir"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center font-bold text-primary">{i.qty}</span>
                      <button
                        onClick={() => change(i.id, 1)}
                        className="grid h-6 w-6 place-items-center text-primary hover:text-primary/80"
                        aria-label="Aumentar"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Seção de Pagamento e Finalização */}
            <div className="border-t pt-3 space-y-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Forma de Recebimento
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {payments.map(({ name, icon: Icon }) => (
                    <button
                      key={name}
                      onClick={() => setPayment(name)}
                      className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                        payment === name
                          ? "border-primary bg-electric text-primary-foreground shadow-sm"
                          : "bg-background text-muted-foreground hover:border-primary hover:text-foreground"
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
                <div className="rounded-xl border bg-background/50 p-2 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-muted-foreground">Valor Recebido:</span>
                    <input
                      type="number"
                      placeholder="Ex: 50.00"
                      value={cashReceived}
                      onChange={(e) => setCashReceived(e.target.value)}
                      className="w-24 h-7 text-right rounded-md border bg-background px-2 text-xs outline-none focus:border-primary font-bold"
                    />
                  </div>
                  {Number(cashReceived) > total && (
                    <div className="flex items-center justify-between font-bold text-primary text-xs pt-1 border-t">
                      <span>Troco a devolver:</span>
                      <span>{brl(Number(cashReceived) - total)}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Total Geral */}
              <div className="flex items-baseline justify-between rounded-xl bg-secondary/40 px-3 py-2.5">
                <div>
                  <span className="text-xs text-muted-foreground uppercase font-bold block">
                    Total a Pagar
                  </span>
                  <span className="text-[10px] text-muted-foreground">{count} item(s)</span>
                </div>
                <span className="text-2xl font-black text-primary">{brl(total)}</span>
              </div>

              {/* Botão Finalizar Venda */}
              <Button
                disabled={items.length === 0 || finalize.isPending}
                onClick={() => finalize.mutate()}
                className="h-12 w-full rounded-xl bg-electric text-sm font-extrabold text-primary-foreground shadow-glow hover:opacity-95 disabled:opacity-40"
              >
                {finalize.isPending ? "Registrando no Caixa..." : "Finalizar Venda (Enter)"}
              </Button>
            </div>
          </aside>
        </div>
      </div>

      {/* ============================================================ */}
      {/* MOBILE BARRA INFERIOR                                        */}
      {/* ============================================================ */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card p-3 lg:hidden shadow-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">{count} item(s) no carrinho</p>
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
              <h2 className="text-lg font-extrabold">Finalizar Venda</h2>
              <button onClick={() => setCheckoutOpen(false)} aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2">
              {items.map((i) => (
                <div key={i.id} className="flex justify-between items-center py-2 border-b">
                  <div>
                    <p className="font-bold text-sm">{i.name}</p>
                    <p className="text-xs text-muted-foreground">{brl(i.price)} cada</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{i.qty}x</span>
                    <span className="font-bold text-sm text-primary">{brl(i.price * i.qty)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t pt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {payments.map(({ name, icon: Icon }) => (
                  <button
                    key={name}
                    onClick={() => setPayment(name)}
                    className={`flex items-center gap-2 rounded-xl border p-2 text-xs font-bold ${
                      payment === name
                        ? "border-primary bg-electric text-primary-foreground"
                        : "bg-background"
                    }`}
                  >
                    <Icon className="h-4 w-4" /> {name}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-xl font-bold pt-2">
                <span>Total</span>
                <span className="text-primary">{brl(total)}</span>
              </div>
              <Button
                disabled={items.length === 0 || finalize.isPending}
                onClick={() => finalize.mutate()}
                className="w-full h-12 bg-electric font-bold text-primary-foreground shadow-glow"
              >
                {finalize.isPending ? "Registrando..." : "Confirmar Venda"}
              </Button>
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
      {/* MODAL 2: AGENDA E VENDAS DO DIA COM DETALHES COMPLETOS       */}
      {/* ============================================================ */}
      <SalesAgendaModal
        open={agendaModalOpen}
        onOpenChange={setAgendaModalOpen}
      />
    </div>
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

            {/* Botão de Repor Todos para 100un */}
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
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold hidden sm:inline ${
                      currentStock <= 0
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
// COMPONENTE DO MODAL DE VENDAS DO DIA & AGENDA DETALHADA
// --------------------------------------------------------------------
function SalesAgendaModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const fetchAgendaFn = useServerFn(listSalesAgenda);

  const todayStr = useMemo(
    () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()),
    [],
  );

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [filterSource, setFilterSource] = useState<"all" | "pos" | "site">("all");

  const { data, isLoading } = useQuery({
    queryKey: ["salesAgenda", selectedDate],
    queryFn: () => fetchAgendaFn({ data: { date: selectedDate } }),
    enabled: open,
  });

  const rawSales = data?.sales ?? [];
  const sales = useMemo(() => {
    if (filterSource === "all") return rawSales;
    return rawSales.filter((s) => s.source === filterSource);
  }, [rawSales, filterSource]);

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

    // Forma de pagamento breakdown
    const byPayment: Record<string, number> = {};
    sales.forEach((s) => {
      byPayment[s.payment_method] = (byPayment[s.payment_method] ?? 0) + Number(s.total);
    });

    return { total, count, avg, totalItems, byPayment };
  }, [sales]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="border-b pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-6 w-6 text-electric" />
              <div>
                <DialogTitle className="font-display text-xl font-bold">
                  Agenda e Vendas do Caixa
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  Acompanhamento detalhado do fluxo diário de vendas, canais e entregas.
                </p>
              </div>
            </div>

            {/* Seletor de Data / Agenda */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={() => setSelectedDate(todayStr)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition border ${
                  selectedDate === todayStr
                    ? "bg-electric text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground hover:border-primary"
                }`}
              >
                Hoje
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-8 rounded-lg border bg-background px-2 text-xs font-semibold focus:border-primary outline-none"
              />
            </div>
          </div>
        </DialogHeader>

        {/* Métricas do Dia */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
          <div className="rounded-xl border bg-card p-3 shadow-sm">
            <span className="text-[10px] uppercase font-bold text-muted-foreground block">
              Faturamento Total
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
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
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

        {/* Filtros por canal */}
        <div className="flex items-center justify-between border-t pt-3">
          <div className="flex items-center gap-1.5 rounded-lg bg-secondary p-1">
            <button
              onClick={() => setFilterSource("all")}
              className={`rounded-md px-3 py-1 text-xs font-bold transition ${
                filterSource === "all" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              Todos ({rawSales.length})
            </button>
            <button
              onClick={() => setFilterSource("pos")}
              className={`rounded-md px-3 py-1 text-xs font-bold transition ${
                filterSource === "pos" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              Balcão PDV ({rawSales.filter((s) => s.source === "pos").length})
            </button>
            <button
              onClick={() => setFilterSource("site")}
              className={`rounded-md px-3 py-1 text-xs font-bold transition ${
                filterSource === "site" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              Site / Delivery ({rawSales.filter((s) => s.source === "site").length})
            </button>
          </div>
          <span className="text-xs text-muted-foreground font-semibold">
            {sales.length} venda(s) encontrada(s)
          </span>
        </div>

        {/* Histórico / Agenda de Vendas */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {isLoading ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Carregando vendas...</p>
          ) : sales.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <Calendar className="mx-auto h-12 w-12 text-muted-foreground/30" />
              <p className="mt-2 font-bold text-sm">Nenhuma venda registrada nesta data</p>
              <p className="text-xs">Selecione outro dia ou realize novas vendas no caixa.</p>
            </div>
          ) : (
            sales.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border bg-card p-3.5 shadow-sm space-y-2 hover:border-primary/50 transition"
              >
                {/* Linha Superior da Venda */}
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-primary">
                      #{s.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        s.source === "site"
                          ? "bg-electric/20 text-primary"
                          : "bg-secondary text-foreground"
                      }`}
                    >
                      {s.source === "site" ? "Site / Delivery" : "Caixa PDV"}
                    </span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(s.created_at).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-base font-extrabold text-foreground">{brl(s.total)}</span>
                    <span className="text-xs text-muted-foreground block">{s.payment_method}</span>
                  </div>
                </div>

                {/* Dados de entrega se for site */}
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

                {/* Itens da Venda */}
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
      </DialogContent>
    </Dialog>
  );
}
