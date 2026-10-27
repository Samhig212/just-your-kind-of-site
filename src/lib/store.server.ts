import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
export function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Loja temporariamente indisponível.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}
export async function productImageUrls<T extends { image_path: string | null }>(products: T[]) {
  const paths = [...new Set(products.flatMap((p) => (p.image_path ? [p.image_path] : [])))];
  if (!paths.length) return products.map((p) => ({ ...p, image_url: null as string | null }));
  // Only paths from authorized product rows reach this privileged storage operation.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage
    .from("product-images")
    .createSignedUrls(paths, 3600);
  if (error) throw new Error("Não foi possível carregar as fotos.");
  const urls = new Map(data.map((i) => [i.path, i.signedUrl]));
  return products.map((p) => ({
    ...p,
    image_url: p.image_path ? (urls.get(p.image_path) ?? null) : null,
  }));
}
