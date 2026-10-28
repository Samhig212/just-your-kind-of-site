import { z } from "zod";
import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type ProductRow = Pick<
  Database["public"]["Tables"]["products"]["Row"],
  "id" | "name" | "description" | "price" | "category" | "sort_order" | "image_path" | "stock_quantity"
>;

// ---- Public: active products for the site menu and the PDV ----
export const listProducts = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const supabasePublic = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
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
    .order("sort_order");
  if (error) throw new Error("Não foi possível carregar os produtos.");
  const { productImageUrls } = await import("./store.server");
  const mapped = (data ?? []).map((p) => ({
    ...p,
    stock_quantity: p.stock_quantity ?? 100,
  }));
  return productImageUrls(mapped as ProductRow[]);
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
    await supabase.from("products").update({ stock_quantity: 100 }).is("stock_quantity", null);
    const { data, error } = await supabase.from("products").select("*").order("sort_order");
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
    // Start of day in São Paulo (UTC-3)
    const saoPaulo = new Date(Date.now() - 3 * 3600_000);
    const startUtc = new Date(saoPaulo.toISOString().slice(0, 10) + "T00:00:00Z");
    const startIso = new Date(startUtc.getTime() + 3 * 3600_000).toISOString();
    const { data, error } = await supabase
      .from("sales")
      .select("id, total, payment_method, created_at")
      .gte("created_at", startIso)
      .eq("status", "confirmed")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Não foi possível carregar as vendas de hoje.");
    return data ?? [];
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
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) throw new Error("Não foi possível redefinir o estoque.");
    return { ok: true };
  });

export const listSalesAgenda = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input?: { date?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    const supabase = await assertAdmin(context);
    const targetDate =
      data?.date ||
      new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

    const startIso = new Date(`${targetDate}T00:00:00-03:00`).toISOString();
    const endIso = new Date(new Date(`${targetDate}T00:00:00-03:00`).getTime() + 86400000).toISOString();

    const { data: sales, error } = await supabase
      .from("sales")
      .select(
        "id, total, payment_method, source, status, created_at, customer_name, customer_phone, delivery_mode, delivery_address, sale_items(product_id, name, quantity, unit_price)"
      )
      .gte("created_at", startIso)
      .lt("created_at", endIso)
      .order("created_at", { ascending: false });

    if (error) throw new Error("Não foi possível carregar as vendas da agenda.");
    return {
      date: targetDate,
      sales: sales ?? [],
    };
  });
