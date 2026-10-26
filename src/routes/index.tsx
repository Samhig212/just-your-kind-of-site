import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Beer, Wine, GlassWater, Snowflake, Zap, ShoppingCart, Plus, Minus, X, Clock, MapPin } from "lucide-react";
import fachada from "@/assets/fachada.jpg.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Willian Adega Elétrica — Bebida gelada na sua porta" },
      { name: "description", content: "Cervejas, destilados, energéticos e gelo entregues rapidinho. Peça pelo site da Willian Adega Elétrica." },
      { property: "og:title", content: "Willian Adega Elétrica — Bebida gelada na sua porta" },
      { property: "og:description", content: "Cervejas, destilados, energéticos e gelo entregues rapidinho." },
    ],
  }),
  component: Index,
});

// TODO: trocar pelo WhatsApp real da adega
const WHATSAPP = "5511999999999";

type Cat = "Cervejas" | "Destilados" | "Vinhos" | "Energéticos" | "Sem álcool" | "Gelo";
const cats: { name: Cat; icon: typeof Beer }[] = [
  { name: "Cervejas", icon: Beer },
  { name: "Destilados", icon: GlassWater },
  { name: "Vinhos", icon: Wine },
  { name: "Energéticos", icon: Zap },
  { name: "Sem álcool", icon: GlassWater },
  { name: "Gelo", icon: Snowflake },
];

const products: { id: number; name: string; desc: string; price: number; cat: Cat }[] = [
  { id: 1, name: "Brahma Duplo Malte", desc: "Lata 350ml", price: 4.49, cat: "Cervejas" },
  { id: 2, name: "Heineken", desc: "Long neck 330ml", price: 7.99, cat: "Cervejas" },
  { id: 3, name: "Skol", desc: "Pack 12 latas 350ml", price: 39.9, cat: "Cervejas" },
  { id: 4, name: "Spaten", desc: "Lata 350ml", price: 4.99, cat: "Cervejas" },
  { id: 5, name: "Smirnoff", desc: "Vodka 998ml", price: 44.9, cat: "Destilados" },
  { id: 6, name: "Johnnie Walker Red", desc: "Whisky 1L", price: 109.9, cat: "Destilados" },
  { id: 7, name: "Gin Tanqueray", desc: "750ml", price: 129.9, cat: "Destilados" },
  { id: 8, name: "Vinho Tinto Suave", desc: "Garrafa 750ml", price: 29.9, cat: "Vinhos" },
  { id: 9, name: "Red Bull", desc: "Lata 250ml", price: 9.99, cat: "Energéticos" },
  { id: 10, name: "Monster", desc: "Lata 473ml", price: 10.99, cat: "Energéticos" },
  { id: 11, name: "Coca-Cola", desc: "Garrafa 2L", price: 11.99, cat: "Sem álcool" },
  { id: 12, name: "Água com gás", desc: "500ml", price: 3.5, cat: "Sem álcool" },
  { id: 13, name: "Gelo em cubo", desc: "Saco 5kg", price: 14.9, cat: "Gelo" },
  { id: 14, name: "Gelo de coco", desc: "Pacote 10un", price: 12.0, cat: "Gelo" },
];

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Index() {
  const [cat, setCat] = useState<Cat | "Todos">("Todos");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [open, setOpen] = useState(false);

  const list = cat === "Todos" ? products : products.filter((p) => p.cat === cat);
  const items = useMemo(
    () => products.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] ?? 0 })),
    [cart],
  );
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const count = items.reduce((s, i) => s + i.qty, 0);

  const change = (id: number, d: number) =>
    setCart((c) => {
      const q = (c[id] ?? 0) + d;
      const n = { ...c };
      if (q <= 0) delete n[id];
      else n[id] = q;
      return n;
    });

  const checkout = () => {
    const msg =
      "Olá! Quero fazer um pedido:\n" +
      items.map((i) => `${i.qty}x ${i.name} (${i.desc}) - ${brl(i.price * i.qty)}`).join("\n") +
      `\n\nTotal: ${brl(total)}`;
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-primary bg-bolt font-display text-lg text-foreground">W</span>
            <span className="font-display text-sm font-extrabold tracking-tight sm:text-base">
              WILLIAN <span className="text-electric">ADEGA ELÉTRICA</span>
            </span>
          </div>
          <button
            onClick={() => setOpen(true)}
            className="relative flex items-center gap-2 rounded-full bg-electric px-4 py-2 font-semibold text-primary-foreground shadow-glow"
          >
            <ShoppingCart className="h-5 w-5" />
            <span className="hidden sm:inline">{brl(total)}</span>
            {count > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-foreground text-xs text-background">
                {count}
              </span>
            )}
          </button>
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
            Cerveja, destilados, energético e gelo. Escolha, monte o carrinho e finalize pelo WhatsApp.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#cardapio" className="rounded-full bg-electric px-7 py-3 font-bold text-primary-foreground shadow-glow transition hover:scale-105">
              Pedir agora
            </a>
            <span className="flex items-center gap-2 px-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 text-primary" /> Aberto todos os dias, 10h às 2h
            </span>
          </div>
        </div>
        <div className="relative">
          <div className="absolute -inset-4 rounded-[2rem] bg-electric opacity-25 blur-3xl" />
          <img src={fachada.url} alt="Fachada da Willian Adega Elétrica" width={1280} height={1169} className="relative aspect-square w-full rounded-3xl object-cover shadow-glow" />
        </div>
      </section>

      <section id="cardapio" className="mx-auto max-w-6xl px-5 pb-24">
        <h2 className="text-2xl font-extrabold md:text-3xl">Cardápio</h2>
        <div className="mt-6 flex gap-3 overflow-x-auto pb-2">
          {[{ name: "Todos" as const, icon: Zap }, ...cats].map(({ name, icon: Icon }) => (
            <button
              key={name}
              onClick={() => setCat(name)}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                cat === name ? "border-primary bg-electric text-primary-foreground" : "bg-card hover:border-primary"
              }`}
            >
              <Icon className="h-4 w-4" /> {name}
            </button>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {list.map((p) => {
            const Icon = cats.find((c) => c.name === p.cat)!.icon;
            const q = cart[p.id] ?? 0;
            return (
              <div key={p.id} className="flex flex-col rounded-2xl border bg-card p-4 transition hover:border-primary">
                <div className="grid aspect-square place-items-center rounded-xl bg-accent">
                  <Icon className="h-14 w-14 text-primary" />
                </div>
                <h3 className="mt-4 font-sans text-base font-bold">{p.name}</h3>
                <p className="text-sm text-muted-foreground">{p.desc}</p>
                <div className="mt-auto flex items-center justify-between pt-4">
                  <span className="text-lg font-bold">{brl(p.price)}</span>
                  {q === 0 ? (
                    <button onClick={() => change(p.id, 1)} aria-label={`Adicionar ${p.name}`} className="grid h-9 w-9 place-items-center rounded-full bg-electric text-primary-foreground">
                      <Plus className="h-5 w-5" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 rounded-full bg-secondary px-1">
                      <button onClick={() => change(p.id, -1)} aria-label="Remover" className="grid h-8 w-8 place-items-center"><Minus className="h-4 w-4" /></button>
                      <span className="w-4 text-center font-bold">{q}</span>
                      <button onClick={() => change(p.id, 1)} aria-label="Adicionar" className="grid h-8 w-8 place-items-center text-primary"><Plus className="h-4 w-4" /></button>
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
        <div className="fixed inset-0 z-40 flex justify-end bg-background/70 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <aside className="flex h-full w-full max-w-sm flex-col border-l bg-card p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold">Seu pedido</h2>
              <button onClick={() => setOpen(false)} aria-label="Fechar"><X /></button>
            </div>
            <div className="mt-6 flex-1 space-y-4 overflow-y-auto">
              {items.length === 0 && <p className="text-muted-foreground">Seu carrinho está vazio.</p>}
              {items.map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{i.name}</p>
                    <p className="text-sm text-muted-foreground">{brl(i.price)} · {i.desc}</p>
                  </div>
                  <div className="flex items-center gap-2 rounded-full bg-secondary px-1">
                    <button onClick={() => change(i.id, -1)} className="grid h-7 w-7 place-items-center"><Minus className="h-4 w-4" /></button>
                    <span className="font-bold">{i.qty}</span>
                    <button onClick={() => change(i.id, 1)} className="grid h-7 w-7 place-items-center text-primary"><Plus className="h-4 w-4" /></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t pt-4">
              <div className="flex justify-between text-lg font-bold"><span>Total</span><span>{brl(total)}</span></div>
              <button
                disabled={!items.length}
                onClick={checkout}
                className="mt-4 w-full rounded-full bg-electric py-3 font-bold text-primary-foreground shadow-glow disabled:opacity-40"
              >
                Finalizar no WhatsApp
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
