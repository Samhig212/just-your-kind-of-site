import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Plus, Pencil, Trash2, Eye, EyeOff } from "lucide-react";
import { listAllProducts, saveProduct, deleteProduct, updatePrices } from "@/lib/pdv.functions";

type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  active: boolean;
};

const allProductsQ = queryOptions({ queryKey: ["allProducts"], queryFn: () => listAllProducts() });

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Painel do proprietário — Willian Adega Elétrica" },
      { name: "description", content: "Gerencie os produtos e preços do cardápio." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(allProductsQ),
  component: Produtos,
});

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Produtos() {
  const queryClient = useQueryClient();
  const { data: products = [] } = useQuery(allProductsQ);

  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["allProducts"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  const save = useMutation({
    mutationFn: (values: { id?: string; name: string; description: string; price: number; category: string; active: boolean }) =>
      saveProduct({ data: values }),
    onSuccess: () => {
      toast.success("Produto salvo!");
      setFormOpen(false);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteProduct({ data: { id } }),
    onSuccess: () => {
      toast.success("Produto excluído.");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const changes = products
    .filter((p) => drafts[p.id] !== undefined && Number(drafts[p.id].replace(",", ".")) !== p.price)
    .map((p) => ({ id: p.id, price: Number(drafts[p.id].replace(",", ".")) }));
  const savePrices = useMutation({
    mutationFn: () => updatePrices({ data: { changes } }),
    onSuccess: (r) => {
      toast.success(`${r.count} preço(s) salvo(s)!`);
      setSavedAt(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
      setDrafts({});
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const categories = Array.from(new Set(products.map((p) => p.category)));

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-background">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-3">
          <Link to="/pdv" className="flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Voltar ao caixa
          </Link>
          <button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="flex items-center gap-2 rounded-full bg-electric px-4 py-2 text-sm font-bold text-primary-foreground shadow-glow"
          >
            <Plus className="h-4 w-4" /> Novo produto
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-xl font-extrabold">Painel do proprietário</h1>
          <div className="flex items-center gap-3">
            {savedAt && changes.length === 0 && (
              <span className="text-sm font-semibold text-electric">✓ Alterações salvas às {savedAt}</span>
            )}
            <button
              onClick={() => savePrices.mutate()}
              disabled={changes.length === 0 || savePrices.isPending}
              className="rounded-full bg-electric px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-glow disabled:opacity-40"
            >
              {savePrices.isPending ? "Salvando..." : `Salvar alterações${changes.length ? ` (${changes.length})` : ""}`}
            </button>
          </div>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Estes produtos aparecem no site e no caixa. Produtos desativados ficam ocultos.
        </p>

        <div className="mt-6 space-y-3">
          {products.map((p) => (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-3 rounded-2xl border bg-card p-4 ${p.active ? "" : "opacity-50"}`}
            >
              <div className="min-w-0">
                <p className="font-bold">
                  {p.name} {!p.active && <span className="text-xs font-semibold text-muted-foreground">(desativado)</span>}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {p.category} · Tamanho: {p.description || "—"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <label className="flex items-center gap-1 text-sm font-bold">
                  R$
                  <input
                    aria-label={`Preço de ${p.name}`}
                    type="number"
                    step="0.01"
                    min="0"
                    value={drafts[p.id] ?? String(p.price)}
                    onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                    className="w-24 rounded-xl border border-input bg-background px-2 py-1.5 text-right outline-none focus:border-primary"
                  />
                </label>
                <button
                  onClick={() =>
                    save.mutate({
                      id: p.id,
                      name: p.name,
                      description: p.description,
                      price: p.price,
                      category: p.category,
                      active: !p.active,
                    })
                  }
                  aria-label={p.active ? "Desativar" : "Ativar"}
                  className="grid h-9 w-9 place-items-center rounded-full border bg-background"
                >
                  {p.active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => {
                    setEditing(p);
                    setFormOpen(true);
                  }}
                  aria-label="Editar"
                  className="grid h-9 w-9 place-items-center rounded-full border bg-background"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Excluir "${p.name}"?`)) remove.mutate(p.id);
                  }}
                  aria-label="Excluir"
                  className="grid h-9 w-9 place-items-center rounded-full border bg-background text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
          {products.length === 0 && <p className="text-muted-foreground">Nenhum produto cadastrado ainda.</p>}
        </div>
      </div>

      {formOpen && (
        <ProductForm
          initial={editing}
          categories={categories}
          pending={save.isPending}
          onClose={() => setFormOpen(false)}
          onSubmit={(values) => save.mutate(values)}
        />
      )}
    </div>
  );
}

function ProductForm({
  initial,
  categories,
  pending,
  onClose,
  onSubmit,
}: {
  initial: Product | null;
  categories: string[];
  pending: boolean;
  onClose: () => void;
  onSubmit: (values: { id?: string; name: string; description: string; price: number; category: string; active: boolean }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [active, setActive] = useState(initial?.active ?? true);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const base = {
      name,
      description,
      price: Number(price.replace(",", ".")),
      category,
      active,
    };
    onSubmit(initial?.id ? { ...base, id: initial.id } : base);
  };

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-background/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl border bg-card p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-lg font-extrabold">{initial ? "Editar produto" : "Novo produto"}</h2>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="p-name" className="text-sm font-semibold">
              Nome
            </label>
            <input
              id="p-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="p-desc" className="text-sm font-semibold">
              Tamanho (ex.: Lata 350ml)
            </label>
            <input
              id="p-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="p-price" className="text-sm font-semibold">
                Preço (R$)
              </label>
              <input
                id="p-price"
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-cat" className="text-sm font-semibold">
                Categoria
              </label>
              <input
                id="p-cat"
                list="categorias"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
              <datalist id="categorias">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-current" />
            Aparecer no site e no caixa
          </label>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-full border bg-background py-3 font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={pending}
              className="flex-1 rounded-full bg-electric py-3 font-bold text-primary-foreground shadow-glow disabled:opacity-40"
            >
              {pending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
