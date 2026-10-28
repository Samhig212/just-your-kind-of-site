export type SuggestedProduct = {
  id: string;
  name: string;
  category: string;
  price: number;
  active?: boolean;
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
