import { describe, it, expect } from "vitest";
import {
  recommendations,
  resolveProductSuggestions,
  summarizeSales,
  dayRange,
  validDelivery,
} from "@/lib/store-rules";
describe("Complementary products", () => {
  const products = [
    { id: "beer", name: "Brahma", category: "Cervejas", price: 4.51, stock_quantity: 50 },
    { id: "nuts", name: "Amendoim Dori", category: "Petiscos", price: 6.9, stock_quantity: 10 },
    { id: "chips", name: "Ruffles", category: "Petiscos", price: 9.9, stock_quantity: 25 },
    { id: "ice", name: "Gelo 5kg", category: "Gelo", price: 12, stock_quantity: 0 },
    { id: "inactive", name: "Inativo", category: "Petiscos", price: 5, active: false, stock_quantity: 10 },
    { id: "invalid", name: "Inválido", category: "Petiscos", price: NaN, stock_quantity: 10 },
  ];
  it("suggests snacks for beer without suggesting cart items or unavailable products", () =>
    expect(recommendations(products, { beer: 1, nuts: 1 }).map((p) => p.id)).toEqual(["chips"]));
  it("suggests drinks for snacks", () =>
    expect(recommendations(products, { nuts: 1 }).map((p) => p.id)).toEqual(["beer"]));
  it("prioritizes explicitly linked suggestions with available stock first", () => {
    const res = resolveProductSuggestions(products, { beer: 1 }, { beer: ["ice", "chips"] });
    expect(res[0]?.id).toBe("chips");
    expect(res[0]?.isLinkedSuggestion).toBe(true);
    expect(res.map((p) => p.id)).toContain("ice");
  });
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
describe("Checkout delivery data", () => {
  const base = { mode: "entrega" as const, name: "Samuel", phone: "11999998888", address: "Rua A, 123" };
  it("accepts delivery with name, phone and address", () => expect(validDelivery(base)).toBe(true));
  it("requires address only for delivery, not pickup", () => {
    expect(validDelivery({ ...base, address: "" })).toBe(false);
    expect(validDelivery({ mode: "retirada", name: "Samuel", phone: "11999998888" })).toBe(true);
  });
  it("requires name and a reachable phone", () => {
    expect(validDelivery({ ...base, name: " " })).toBe(false);
    expect(validDelivery({ ...base, phone: "123" })).toBe(false);
  });
});
