import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { getProductPhoto } from "./product-photos";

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

export async function productImageUrls<T extends { name?: string; description?: string | null; image_path: string | null }>(products: T[]) {
  const paths = [...new Set(products.flatMap((p) => (p.image_path ? [p.image_path] : [])))];
  let urls = new Map<string, string>();
  if (paths.length) {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin.storage
        .from("product-images")
        .createSignedUrls(paths, 3600);
      if (!error && data) {
        urls = new Map(
          data
            .filter((i) => Boolean(i.path && i.signedUrl))
            .map((i) => [i.path as string, i.signedUrl as string])
        );
      }
    } catch {
      // Fallback gracioso caso chaves admin não estejam presentes no ambiente local
    }
  }

  return products.map((p) => {
    const remoteUrl = p.image_path ? (urls.get(p.image_path) ?? null) : null;
    const finalPhoto = getProductPhoto({ name: p.name ?? "", description: p.description ?? null, image_url: remoteUrl });
    return {
      ...p,
      image_url: finalPhoto ?? remoteUrl,
    };
  });
}
