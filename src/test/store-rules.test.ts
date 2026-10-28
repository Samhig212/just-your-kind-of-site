import { describe, it, expect } from "vitest";
import { recommendations, summarizeSales, dayRange, validDelivery } from "@/lib/store-rules";
describe("Complementary products", () => {
  const products = [
    { id: "beer", name: "Brahma", category: "Cervejas", price: 4.51 },
    { id: "nuts", name: "Amendoim Dori", category: "Petiscos", price: 6.9 },
    { id: "chips", name: "Ruffles", category: "Petiscos", price: 9.9 },
    { id: "inactive", name: "Inativo", category: "Petiscos", price: 5, active: false },
    { id: "invalid", name: "Inválido", category: "Petiscos", price: NaN },
  ];
  it("suggests snacks for beer without suggesting cart items or unavailable products", () =>
    expect(recommendations(products, { beer: 1, nuts: 1 }).map((p) => p.id)).toEqual(["chips"]));
  it("suggests drinks for snacks", () =>
    expect(recommendations(products, { nuts: 1 }).map((p) => p.id)).toEqual(["beer"]));
});
describe("Daily reporting", () => {
  it("counts only confirmed revenue and sold items while retaining all orders", () => {
    const s = summarizeSales([
      {
        total: 20,
        status: "confirmed",
        sale_items: [{ name: "Brahma", quantity: 2, unit_price: 10 }],
      },
      {
        total: 40,
        status: "pending",
        sale_items: [{ name: "Brahma", quantity: 4, unit_price: 10 }],
      },
      {
        total: 30,
        status: "cancelled",
        sale_items: [{ name: "Ruffles", quantity: 3, unit_price: 10 }],
      },
    ]);
    expect(s).toEqual({ revenue: 20, orders: 3, items: 2, best: [["Brahma", 2]] });
  });
  it("uses Sao Paulo calendar day including the midnight boundary", () =>
    expect(dayRange("2026-10-27")).toEqual({
      start: "2026-10-27T03:00:00.000Z",
      end: "2026-10-28T03:00:00.000Z",
    }));
});
