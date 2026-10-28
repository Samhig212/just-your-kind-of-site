import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dayRange } from "./store-rules";

const deliverySchema = z.object({
  mode: z.enum(["entrega", "retirada"]),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(8).max(20),
  address: z.string().trim().max(300).optional(),
});

export const orderSchema = z.object({
  requestKey: z.string().uuid(),
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(999) }))
    .min(1)
    .max(100),
  paymentMethod: z.enum([
    "Não informado",
    "Dinheiro",
    "Pix",
    "Cartão de crédito",
    "Cartão de débito",
  ]),
  delivery: deliverySchema.optional(),
});

export const submitStoreOrder = createServerFn({ method: "POST" })
  .inputValidator((input) => orderSchema.parse(input))
  .handler(async ({ data }) => {
    const { publicClient } = await import("./store.server");
    const { data: result, error } = await publicClient().rpc("submit_store_order", {
      _items: data.items,
      _req_key: data.requestKey,
      _payment_method: data.paymentMethod,
      _delivery: data.delivery ?? null,
    });
    if (
      error ||
      !result ||
      typeof result !== "object" ||
      Array.isArray(result) ||
      typeof result["id"] !== "string" ||
      typeof result["total"] !== "number"
    )
      throw new Error(
        error?.message?.includes("Estoque insuficiente")
          ? error.message
          : "Não foi possível registrar o pedido. Tente novamente.",
      );

    // Garante que o estoque seja ajustado caso estivesse nulo no banco
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      for (const item of data.items) {
        const { data: prod } = await supabaseAdmin
          .from("products")
          .select("stock_quantity")
          .eq("id", item.productId)
          .single();
        if (prod && prod.stock_quantity === null) {
          await supabaseAdmin
            .from("products")
            .update({ stock_quantity: Math.max(0, 100 - item.quantity) })
            .eq("id", item.productId);
        }
      }
    } catch {
      // Caso supabaseAdmin não esteja disponível no ambiente atual
    }

    return { id: result["id"], total: result["total"] };
  });

async function assertAdmin(context: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data: admin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!admin) throw new Error("Sem permissão.");
}

export const dailySales = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const range = dayRange(data.day);
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const { data: batch, error } = await context.supabase
        .from("sales")
        .select(
          "id,total,payment_method,source,status,created_at,delivery_mode,customer_name,customer_phone,delivery_address,sale_items(product_id,name,quantity,unit_price)",
        )
        .gte("created_at", range.start)
        .lt("created_at", range.end)
        .order("created_at", { ascending: false })
        .order("id")
        .range(offset, offset + 999);
      if (error) throw new Error("Não foi possível carregar as vendas.");
      rows.push(...batch);
      if (batch.length < 1000) break;
    }
    return rows;
  });

export const setOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ id: z.string().uuid(), status: z.enum(["confirmed", "cancelled"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: rows, error } = await context.supabase
      .from("sales")
      .update({ status: data.status })
      .eq("id", data.id)
      .eq("status", "pending")
      .select("id");
    if (error || !rows?.length) throw new Error("Pedido já atualizado ou indisponível.");
    return { ok: true };
  });

export const updateOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        items: z
          .array(
            z.object({
              productId: z.string().uuid(),
              quantity: z.number().int().min(1).max(999),
            }),
          )
          .min(1)
          .max(100),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: result, error } = await context.supabase.rpc("update_sale_items", {
      _sale_id: data.id,
      _items: data.items,
    });
    if (error)
      throw new Error(
        error.message.includes("Estoque insuficiente")
          ? error.message
          : "Não foi possível atualizar o pedido.",
      );
    return result;
  });

export const deleteOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.rpc("delete_sale", { _sale_id: data.id });
    if (error) throw new Error("Não foi possível excluir o pedido.");
    return { ok: true };
  });
