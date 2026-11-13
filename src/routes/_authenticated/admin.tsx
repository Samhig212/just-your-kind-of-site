import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo, type FormEvent } from "react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Plus, Pencil, Trash2, Eye, EyeOff } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { ProductPhoto } from "@/components/product-photo";
import { supabase } from "@/integrations/supabase/client";
import { listAllProducts, saveProduct, deleteProduct, updatePrices } from "@/lib/pdv.functions";

type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  active: boolean;
  image_path?: string | null;
  image_url?: string | null;
};

const allProductsQ = queryOptions({
  queryKey: ["allProducts"],
  queryFn: async () => {
    try {
      const prods = await listAllProducts();
      return Array.isArray(prods) ? prods : [];
    } catch (err) {
      console.warn("Erro ao carregar produtos no painel admin:", err);
      return [];
    }
  },
});

export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Painel do proprietário — Willian Adega Elétrica" },
      { name: "description", content: "Gerencie os produtos e preços do cardápio." },
      { property: "og:title", content: "Painel do proprietário — Willian Adega Elétrica" },
      {
        property: "og:description",
        content: "Produtos, fotos, preços e relatórios de vendas da Willian Adega Elétrica.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Produtos,
});

function Produtos() {
  const queryClient = useQueryClient();
  const saveFn = useServerFn(saveProduct);
  const deleteFn = useServerFn(deleteProduct);
  const pricesFn = useServerFn(updatePrices);
  const { data: rawProducts = [] } = useQuery(allProductsQ);
  const products = useMemo(() => (Array.isArray(rawProducts) ? rawProducts : []), [rawProducts]);

  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["allProducts"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  const save = useMutation({
    mutationFn: (values: {
      id?: string;
      name: string;
      description: string;
      price: number;
      category: string;
      active: boolean;
      imagePath?: string | null;
    }) => saveFn({ data: values }),
    onSuccess: () => {
      toast.success("Produto salvo!");
      setFormOpen(false);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Produto excluído.");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const changes = products.flatMap((p) => {
    const draft = drafts[p.id];
    return draft !== undefined && Number(draft.replace(",", ".")) !== p.price
      ? [{ id: p.id, price: Number(draft.replace(",", ".")) }]
      : [];
  });
  const savePrices = useMutation({
    mutationFn: () => pricesFn({ data: { changes } }),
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
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              title="Ir para o menu principal do site"
              className="flex items-center gap-2 transition hover:opacity-80"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-primary bg-bolt font-display text-base text-foreground">
                W
              </span>
              <span className="font-display text-sm font-extrabold tracking-tight sm:text-base">
                WILLIAN <span className="text-electric">ADEGA ELÉTRICA</span>
              </span>
            </Link>
            <Link
              to="/pdv"
              className="flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" /> Voltar ao caixa
            </Link>
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="flex items-center gap-2 rounded-full bg-electric px-4 py-2 text-sm font-bold text-primary-foreground shadow-glow"
          >
            <Plus className="h-4 w-4" /> Novo produto
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-xl font-extrabold">Painel do proprietário</h1>
          <div className="flex items-center gap-3">
            {savedAt && changes.length === 0 && (
              <span className="text-sm font-semibold text-electric">
                ✓ Alterações salvas às {savedAt}
              </span>
            )}
            <Button
              variant="ghost"
              onClick={() => savePrices.mutate()}
              disabled={changes.length === 0 || savePrices.isPending}
              className="rounded-full bg-electric px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-glow disabled:opacity-40"
            >
              {savePrices.isPending
                ? "Salvando..."
                : `Salvar alterações${changes.length ? ` (${changes.length})` : ""}`}
            </Button>
          </div>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Estes produtos aparecem no site e no caixa. Produtos desativados ficam ocultos.
        </p>

        <div className="mt-6 space-y-3">
          {products.map((p) => (
            <div
              key={p.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 ${p.active ? "" : "opacity-50"}`}
            >
              <ProductPhoto url={p.image_url} name={p.name} className="h-14 w-14" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {p.name}{" "}
                  {!p.active && (
                    <span className="text-xs font-semibold text-muted-foreground">
                      (desativado)
                    </span>
                  )}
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
                <Button
                  variant="ghost"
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
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditing(p);
                    setFormOpen(true);
                  }}
                  aria-label="Editar"
                  className="grid h-9 w-9 place-items-center rounded-full border bg-background"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (window.confirm(`Excluir "${p.name}"?`)) remove.mutate(p.id);
                  }}
                  aria-label="Excluir"
                  className="grid h-9 w-9 place-items-center rounded-full border bg-background text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          {products.length === 0 && (
            <p className="text-muted-foreground">Nenhum produto cadastrado ainda.</p>
          )}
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
  onSubmit: (values: {
    id?: string;
    name: string;
    description: string;
    price: number;
    category: string;
    active: boolean;
    imagePath?: string | null;
  }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [active, setActive] = useState(initial?.active ?? true);

  const [imagePath, setImagePath] = useState(initial?.image_path ?? null);
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? null);
  const [uploading, setUploading] = useState(false);
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      toast.error("Escolha uma foto JPG, PNG ou WebP de até 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const path = `${crypto.randomUUID()}.${file.type.split("/")[1]}`;
      const { error } = await supabase.storage
        .from("product-images")
        .upload(path, file, { contentType: file.type });
      if (error) throw error;
      const { data, error: readError } = await supabase.storage
        .from("product-images")
        .createSignedUrl(path, 3600);
      if (readError) throw readError;
      setImagePath(path);
      setImageUrl(data.signedUrl);
    } catch {
      toast.error("Não foi possível enviar a foto.");
    } finally {
      setUploading(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const base = {
      name,
      description,
      price: Number(price.replace(",", ".")),
      category,
      active,
      imagePath,
    };
    onSubmit(initial?.id ? { ...base, id: initial.id } : base);
  };

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-background/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] overflow-y-auto w-full max-w-md rounded-3xl border bg-card p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-display text-lg font-extrabold">
          {initial ? "Editar produto" : "Novo produto"}
        </h2>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="flex items-center gap-4">
            <ProductPhoto url={imageUrl} name={name || "Produto"} className="h-20 w-20" />
            <div className="min-w-0 space-y-2">
              <label htmlFor="p-image" className="block text-sm font-semibold">
                Foto do produto
              </label>
              <input
                id="p-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                onChange={(e) => upload(e.target.files?.[0])}
                className="w-full text-xs"
              />
              {uploading && <p className="text-sm">Enviando foto...</p>}
              {imagePath && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setImagePath(null);
                    setImageUrl(null);
                  }}
                >
                  Remover foto
                </Button>
              )}
            </div>
          </div>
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
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 accent-current"
            />
            Aparecer no site e no caixa
          </label>
          <div className="flex gap-3 pt-2">
            <Button
              variant="ghost"
              type="button"
              onClick={onClose}
              className="flex-1 rounded-full border bg-background py-3 font-bold"
            >
              Cancelar
            </Button>
            <Button
              variant="ghost"
              type="submit"
              disabled={pending || uploading}
              className="flex-1 rounded-full bg-electric py-3 font-bold text-primary-foreground shadow-glow disabled:opacity-40"
            >
              {pending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
