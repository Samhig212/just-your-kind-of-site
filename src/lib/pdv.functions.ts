import { z } from "zod";
import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FALLBACK_CATALOG_PRODUCTS } from "./fallback-catalog";

type ProductRow = Pick<
  Database["public"]["Tables"]["products"]["Row"],
  "id" | "name" | "description" | "price" | "category" | "sort_order" | "image_path" | "stock_quantity"
>;

// ---- Public: active products for the site menu and the PDV ----
export const listProducts = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    return FALLBACK_CATALOG_PRODUCTS;
  }
  try {
    const supabasePublic = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
      // Opaque sb_ keys aren't JWTs; send only apikey, not the default Authorization bearer.
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
            h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data, error } = await supabasePublic
      .from("products")
      .select("id, name, description, price, category, sort_order, image_path, stock_quantity")
      .eq("active", true)
      .neq("category", "__FRETE__")
      .order("sort_order");
    if (error || !data || data.length === 0) return FALLBACK_CATALOG_PRODUCTS;
    const { productImageUrls } = await import("./store.server");
    const mapped = data.map((p) => ({
      ...p,
      stock_quantity: p.stock_quantity ?? 100,
    }));
    return productImageUrls(mapped as ProductRow[]);
  } catch {
    return FALLBACK_CATALOG_PRODUCTS;
  }
});

export type ShippingRate = {
  id: string;
  name: string;
  price: number;
  sort_order: number;
};

export const DEFAULT_SHIPPING_RATES: ShippingRate[] = [
  { id: "default-vargem-grande", name: "Vargem Grande", price: 5.0, sort_order: 1001 },
  { id: "default-silveira", name: "Silveira", price: 6.0, sort_order: 1002 },
  { id: "default-colonia", name: "Colônia", price: 7.0, sort_order: 1003 },
  { id: "default-parelheiros", name: "Parelheiros", price: 10.0, sort_order: 1004 },
];

// ---- Public: shipping rates by region ----
export const listShippingRates = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    return DEFAULT_SHIPPING_RATES;
  }
  try {
    const supabasePublic = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
            h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data, error } = await supabasePublic
      .from("products")
      .select("id, name, price, sort_order")
      .eq("active", true)
      .eq("category", "__FRETE__")
      .order("sort_order");
    if (error || !data || data.length === 0) {
      return DEFAULT_SHIPPING_RATES;
    }
    return data.map((r) => ({
      id: r.id,
      name: r.name,
      price: Number(r.price),
      sort_order: r.sort_order,
    }));
  } catch {
    return DEFAULT_SHIPPING_RATES;
  }
});

export const saveShippingRates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { rates: { id?: string; name: string; price: number; sort_order?: number }[] }) =>
    z
      .object({
        rates: z.array(
          z.object({
            id: z.string().optional(),
            name: z.string().trim().min(1).max(120),
            price: z.number().finite().min(0).max(1000),
            sort_order: z.number().int().optional(),
          }),
        ),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    for (let i = 0; i < data.rates.length; i++) {
      const rate = data.rates[i]!;
      const payload = {
        name: rate.name.trim(),
        description: `Taxa de entrega - ${rate.name.trim()}`,
        price: rate.price,
        category: "__FRETE__",
        active: true,
        sort_order: rate.sort_order ?? 1001 + i,
        stock_quantity: 99999,
      };
      const isUuid = rate.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rate.id);
      if (isUuid) {
        const { error } = await supabase.from("products").update(payload).eq("id", rate.id!);
        if (error) throw new Error(`Não foi possível atualizar o frete de ${rate.name}.`);
      } else {
        const { error } = await supabase.from("products").insert(payload);
        if (error) throw new Error(`Não foi possível criar o frete de ${rate.name}.`);
      }
    }
    return { ok: true };
  });

export const deleteShippingRate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", data.id)
      .eq("category", "__FRETE__");
    if (error) throw new Error("Não foi possível remover a região de frete.");
    return { ok: true };
  });

// ---- Admin helpers ----
async function assertAdmin(context: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data: isAdmin, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !isAdmin) throw new Error("Você não tem permissão para esta ação.");
  return context.supabase;
}

export const listAllProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = await assertAdmin(context);
    await supabase
      .from("products")
      .update({ stock_quantity: 100 })
      .is("stock_quantity", null)
      .neq("category", "__FRETE__");
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .neq("category", "__FRETE__")
      .order("sort_order");
    if (error) throw new Error("Não foi possível carregar os produtos.");
    const { productImageUrls } = await import("./store.server");
    return productImageUrls(data ?? []);
  });

export const saveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(1).max(150),
        description: z.string().trim().max(1000),
        price: z.number().finite().min(0),
        category: z.string().trim().min(1).max(100),
        active: z.boolean(),
        imagePath: z
          .string()
          .regex(/^[a-f0-9-]{36}\.(jpeg|png|webp)$/)
          .nullable()
          .optional(),
        stockQuantity: z.number().int().min(0).max(99999).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    const payload = {
      name: data.name.trim(),
      description: data.description.trim(),
      price: data.price,
      category: data.category.trim(),
      active: data.active,
      ...(data.imagePath !== undefined ? { image_path: data.imagePath } : {}),
      ...(data.stockQuantity !== undefined ? { stock_quantity: data.stockQuantity } : {}),
    };
    if (!payload.name || !(data.price >= 0)) throw new Error("Preencha nome e preço do produto.");
    const query = data.id
      ? supabase.from("products").update(payload).eq("id", data.id)
      : supabase.from("products").insert(payload);
    const { error } = await query;
    if (error) throw new Error("Não foi possível salvar o produto.");
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    const { error } = await supabase.from("products").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível excluir o produto.");
    return { ok: true };
  });

export const createSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      items: { productId: string; quantity: number }[];
      paymentMethod: string;
      requestKey: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    if (!data.items.length) throw new Error("Carrinho vazio.");
    const { data: result, error } = await supabase.rpc("submit_pos_sale", {
      _request_key: data.requestKey,
      _items: data.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      _payment_method: data.paymentMethod,
    });
    if (
      error ||
      !result ||
      typeof result !== "object" ||
      Array.isArray(result) ||
      typeof result["id"] !== "string"
    ) {
      throw new Error(error?.message ?? "Não foi possível registrar a venda.");
    }
    const { data: sale } = await supabase
      .from("sales")
      .select("id, total")
      .eq("id", result["id"])
      .single();
    if (!sale) throw new Error("Venda registrada, mas não foi possível ler o total.");

    // Garante que o estoque seja ajustado caso estivesse nulo no banco
    for (const item of data.items) {
      const { data: prod } = await supabase
        .from("products")
        .select("stock_quantity")
        .eq("id", item.productId)
        .single();
      if (prod && prod.stock_quantity === null) {
        await supabase
          .from("products")
          .update({ stock_quantity: Math.max(0, 100 - item.quantity) })
          .eq("id", item.productId);
      }
    }

    return { id: sale.id, total: sale.total };
  });

export const listTodaySales = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = await assertAdmin(context);
    const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
      new Date(),
    );
    const startIso = new Date(`${todayStr}T00:00:00-03:00`).toISOString();
    const endIso = new Date(
      new Date(`${todayStr}T00:00:00-03:00`).getTime() + 86400000,
    ).toISOString();
    const { data, error } = await supabase
      .from("sales")
      .select("id, total, payment_method, source, status, created_at, customer_name, delivery_mode")
      .gte("created_at", startIso)
      .lt("created_at", endIso)
      .neq("status", "cancelled")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Não foi possível carregar as vendas de hoje.");
    return data ?? [];
  });

export const listSalesReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input?: { period?: "hoje" | "mes" | "ano" }) => input ?? {})
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    const period = data?.period || "mes";

    const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
      new Date(),
    );
    const parts = todayStr.split("-");
    const yearNum = Number(parts[0]) || new Date().getFullYear();
    const monthNum = Number(parts[1]) || new Date().getMonth() + 1;
    const yearStr = String(yearNum);
    const monthStr = String(monthNum).padStart(2, "0");

    let startIso: string;
    let endIso: string;

    if (period === "hoje") {
      startIso = new Date(`${todayStr}T00:00:00-03:00`).toISOString();
      endIso = new Date(new Date(`${todayStr}T00:00:00-03:00`).getTime() + 86400000).toISOString();
    } else if (period === "mes") {
      startIso = new Date(`${yearStr}-${monthStr}-01T00:00:00-03:00`).toISOString();
      const nextYear = monthNum === 12 ? yearNum + 1 : yearNum;
      const nextMonth = String(monthNum === 12 ? 1 : monthNum + 1).padStart(2, "0");
      endIso = new Date(`${nextYear}-${nextMonth}-01T00:00:00-03:00`).toISOString();
    } else {
      startIso = new Date(`${yearStr}-01-01T00:00:00-03:00`).toISOString();
      endIso = new Date(`${yearNum + 1}-01-01T00:00:00-03:00`).toISOString();
    }

    const { data: sales, error } = await supabase
      .from("sales")
      .select(
        "id, total, payment_method, source, status, created_at, customer_name, customer_phone, delivery_mode, delivery_address, sale_items(product_id, name, quantity, unit_price)"
      )
      .gte("created_at", startIso)
      .lt("created_at", endIso)
      .neq("status", "cancelled")
      .order("created_at", { ascending: false })
      .limit(2000);

    if (error) throw new Error("Não foi possível carregar as vendas do relatório.");
    return sales ?? [];
  });

export const updatePrices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { changes: { id: string; price?: number; stock?: number | null }[] }) => input,
  )
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    for (const c of data.changes) {
      const fields: { price?: number; stock_quantity?: number | null } = {};
      if (c.price !== undefined) {
        if (!(Number.isFinite(c.price) && c.price >= 0)) throw new Error("Preço inválido.");
        fields.price = c.price;
      }
      if (c.stock !== undefined) {
        if (c.stock !== null && (!Number.isInteger(c.stock) || c.stock < 0))
          throw new Error("Estoque inválido.");
        fields.stock_quantity = c.stock;
      }
      if (!Object.keys(fields).length) continue;
      const { error } = await supabase.from("products").update(fields).eq("id", c.id);
      if (error) throw new Error("Não foi possível salvar as alterações.");
    }
    return { ok: true, count: data.changes.length };
  });

export const updateProductStock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { id: string; stock: number }) =>
      z.object({ id: z.string().uuid(), stock: z.number().int().min(0).max(99999) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    const { error } = await supabase
      .from("products")
      .update({ stock_quantity: data.stock })
      .eq("id", data.id);
    if (error) throw new Error("Não foi possível atualizar o estoque.");
    return { ok: true, id: data.id, stock: data.stock };
  });

export const resetAllStockTo100 = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = await assertAdmin(context);
    const { error } = await supabase
      .from("products")
      .update({ stock_quantity: 100 })
      .neq("category", "__FRETE__")
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) throw new Error("Não foi possível redefinir o estoque.");
    return { ok: true };
  });

export const listSalesAgenda = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input?: { date?: string; year?: number }) => input ?? {})
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
      new Date(),
    );
    const targetDate = data?.date || todayStr;
    const targetYear = data?.year || Number(targetDate.slice(0, 4)) || new Date().getFullYear();

    const startIso = new Date(`${targetDate}T00:00:00-03:00`).toISOString();
    const endIso = new Date(new Date(`${targetDate}T00:00:00-03:00`).getTime() + 86400000).toISOString();

    const yearStartIso = new Date(`${targetYear}-01-01T00:00:00-03:00`).toISOString();
    const yearEndIso = new Date(`${targetYear + 1}-01-01T00:00:00-03:00`).toISOString();

    const [dayRes, yearRes] = await Promise.all([
      supabase
        .from("sales")
        .select(
          "id, total, payment_method, source, status, created_at, customer_name, customer_phone, delivery_mode, delivery_address, sale_items(product_id, name, quantity, unit_price)",
        )
        .gte("created_at", startIso)
        .lt("created_at", endIso)
        .order("created_at", { ascending: false }),
      supabase
        .from("sales")
        .select("id, total, status, source, created_at")
        .gte("created_at", yearStartIso)
        .lt("created_at", yearEndIso)
        .neq("status", "cancelled")
        .order("created_at", { ascending: false })
        .limit(5000),
    ]);

    if (dayRes.error) throw new Error("Não foi possível carregar as vendas da agenda.");

    const byDate: Record<string, { count: number; total: number }> = {};
    const byMonth: Record<string, { count: number; total: number }> = {};
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

    for (const s of yearRes.data ?? []) {
      const dStr = fmt.format(new Date(s.created_at));
      const mStr = dStr.slice(0, 7); // YYYY-MM
      const val = Number(s.total) || 0;
      const prevD = byDate[dStr] ?? { count: 0, total: 0 };
      byDate[dStr] = { count: prevD.count + 1, total: prevD.total + val };

      const prevM = byMonth[mStr] ?? { count: 0, total: 0 };
      byMonth[mStr] = { count: prevM.count + 1, total: prevM.total + val };
    }

    return {
      date: targetDate,
      year: targetYear,
      sales: dayRes.data ?? [],
      yearSummary: {
        byDate,
        byMonth,
      },
    };
  });
