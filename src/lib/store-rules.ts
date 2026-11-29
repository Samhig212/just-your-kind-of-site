export type SuggestedProduct = {
  id: string;
  name: string;
  category: string;
  price: number;
  active?: boolean;
  stock_quantity?: number | null;
  sugestoes_ids?: (string | number)[];
};
export function recommendations<T extends SuggestedProduct>(
  products: T[],
  cart: Record<string, number>,
): T[] {
  const categories = new Set(products.filter((p) => (cart[p.id] ?? 0) > 0).map((p) => p.category));
  const targets = new Set<string>();
  if (["Cervejas", "Sem álcool", "Energéticos"].some((c) => categories.has(c)))
    targets.add("Petiscos");
  if (categories.has("Petiscos")) {
    targets.add("Cervejas");
    targets.add("Sem álcool");
  }
  if (categories.has("Destilados")) {
    targets.add("Energéticos");
    targets.add("Gelo");
  }
  if (categories.has("Energéticos")) targets.add("Gelo");
  return products
    .filter(
      (p) =>
        targets.has(p.category) &&
        !(cart[p.id] ?? 0) &&
        p.active !== false &&
        Number.isFinite(p.price) &&
        p.price > 0 &&
        p.name !== "Carvão",
    )
    .slice(0, 4);
}

/**
 * Resolve sugestões de produtos para os itens selecionados no carrinho/comanda:
 * 1. Prioriza sugestões explicitamente vinculadas a cada item (via MySQL `sugestoes_ids` ou mapa local).
 * 2. Prioriza produtos com estoque disponível (`stock_quantity > 0`).
 * 3. Completa com as regras automáticas de categoria (`recommendations`) quando não houver vínculos suficientes.
 */
export function resolveProductSuggestions<T extends SuggestedProduct>(
  products: T[],
  cart: Record<string, number>,
  customMap?: Record<string, string[]>,
  limit = 6,
): (T & { isLinkedSuggestion?: boolean })[] {
  const inCart = products.filter((p) => (cart[p.id] ?? 0) > 0);
  if (inCart.length === 0) return [];

  const byId = new Map<string, T>();
  products.forEach((p) => byId.set(String(p.id), p));

  const linkedIds = new Set<string>();
  for (const item of inCart) {
    const idStr = String(item.id);
    const fromMap = customMap?.[idStr];
    if (Array.isArray(fromMap)) {
      fromMap.forEach((sid) => linkedIds.add(String(sid)));
    }
    if (Array.isArray(item.sugestoes_ids)) {
      item.sugestoes_ids.forEach((sid) => linkedIds.add(String(sid)));
    }
  }

  const isEligible = (p: T) =>
    !(cart[p.id] ?? 0) &&
    p.active !== false &&
    Number.isFinite(p.price) &&
    p.price > 0;

  const stockScore = (p: T) => {
    const s = p.stock_quantity;
    if (s === null || s === undefined) return 100;
    return s;
  };

  const linkedProducts: (T & { isLinkedSuggestion?: boolean })[] = [];
  linkedIds.forEach((sid) => {
    const p = byId.get(sid);
    if (p && isEligible(p)) {
      linkedProducts.push({ ...p, isLinkedSuggestion: true });
    }
  });

  // Ordena vinculados priorizando estoque disponível (> 0 primeiro)
  linkedProducts.sort((a, b) => {
    const aHas = stockScore(a) > 0 ? 0 : 1;
    const bHas = stockScore(b) > 0 ? 0 : 1;
    if (aHas !== bHas) return aHas - bHas;
    return stockScore(b) - stockScore(a);
  });

  const seen = new Set<string>(linkedProducts.map((p) => String(p.id)));
  const result: (T & { isLinkedSuggestion?: boolean })[] = [...linkedProducts];

  if (result.length < limit) {
    const fallback = recommendations(products, cart)
      .filter((p) => !seen.has(String(p.id)))
      .sort((a, b) => {
        const aHas = stockScore(a) > 0 ? 0 : 1;
        const bHas = stockScore(b) > 0 ? 0 : 1;
        return aHas - bHas;
      });
    for (const p of fallback) {
      if (result.length >= limit) break;
      result.push({ ...p, isLinkedSuggestion: false });
    }
  }

  return result.slice(0, limit);
}
export type DeliveryInfo = {
  mode: "entrega" | "retirada";
  name: string;
  phone: string;
  address?: string;
};
export function validDelivery(d: DeliveryInfo): boolean {
  if (d.mode !== "entrega" && d.mode !== "retirada") return false;
  if (!d.name.trim() || d.phone.trim().length < 8) return false;
  if (d.mode === "entrega" && !(d.address ?? "").trim()) return false;
  return true;
}
export function dayRange(day: string) {
  const start = new Date(`${day}T00:00:00-03:00`);
  return { start: start.toISOString(), end: new Date(start.getTime() + 86400000).toISOString() };
}
export function summarizeSales(
  sales: {
    total: number;
    status: string;
    sale_items: { name: string; quantity: number; unit_price: number }[];
  }[],
) {
  const confirmed = sales.filter((s) => s.status === "confirmed");
  const best = new Map<string, number>();
  confirmed.forEach((s) =>
    s.sale_items.forEach((i) => best.set(i.name, (best.get(i.name) ?? 0) + i.quantity)),
  );
  return {
    revenue: confirmed.reduce((sum, s) => sum + Number(s.total), 0),
    orders: sales.length,
    items: confirmed.reduce((sum, s) => sum + s.sale_items.reduce((n, i) => n + i.quantity, 0), 0),
    best: [...best].sort((a, b) => b[1] - a[1]),
  };
}
