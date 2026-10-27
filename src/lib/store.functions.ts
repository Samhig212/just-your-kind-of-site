import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dayRange } from "./store-rules";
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
});
export const submitStoreOrder = createServerFn({ method: "POST" })
  .inputValidator((input) => orderSchema.parse(input))
  .handler(async ({ data }) => {
    const { publicClient } = await import("./store.server");
    const { data: result, error } = await publicClient().rpc("submit_store_order", {
      _items: data.items,
      _request_key: data.requestKey,
      _payment_method: data.paymentMethod,
    });
    if (
      error ||
      !result ||
      typeof result !== "object" ||
      Array.isArray(result) ||
      typeof result["id"] !== "string" ||
      typeof result["total"] !== "number"
    )
      throw new Error("Não foi possível registrar o pedido. Tente novamente.");
    return { id: result["id"], total: result["total"] };
  });
export const dailySales = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!admin) throw new Error("Sem permissão.");
    const range = dayRange(data.day);
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const { data: batch, error } = await context.supabase
        .from("sales")
        .select(
          "id,total,payment_method,source,status,created_at,sale_items(name,quantity,unit_price)",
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
    const { data: admin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!admin) throw new Error("Sem permissão.");
    const { data: rows, error } = await context.supabase
      .from("sales")
      .update({ status: data.status })
      .eq("id", data.id)
      .eq("status", "pending")
      .select("id");
    if (error || !rows?.length) throw new Error("Pedido já atualizado ou indisponível.");
    return { ok: true };
  });
