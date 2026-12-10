import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const metaEnv = (import.meta.env ?? {}) as Record<string, string | undefined>;
const procEnv = typeof process !== "undefined" ? process.env : {};

function sanitizeUrl(raw: string): string {
  const cleaned = raw.trim().replace(/^["']|["']$/g, "").trim();
  if (!cleaned) return "";
  const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    new URL(withProto);
    return withProto;
  } catch {
    return "";
  }
}

function sanitizeKey(raw: string): string {
  return raw.trim().replace(/^["']|["']$/g, "").trim();
}

const SUPABASE_URL = sanitizeUrl(
  metaEnv["VITE_SUPABASE_URL"] ||
    procEnv["VITE_SUPABASE_URL"] ||
    procEnv["SUPABASE_URL"] ||
    "",
);

const SUPABASE_ANON_KEY = sanitizeKey(
  metaEnv["VITE_SUPABASE_ANON_KEY"] ||
    metaEnv["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    procEnv["VITE_SUPABASE_ANON_KEY"] ||
    procEnv["SUPABASE_PUBLISHABLE_KEY"] ||
    "",
);

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const isBrowser = typeof window !== "undefined";

if (!isSupabaseConfigured && isBrowser) {
  console.warn(
    "[Adega Elétrica] Variáveis VITE_SUPABASE_URL e/ou VITE_SUPABASE_ANON_KEY não configuradas. Verifique seu arquivo .env ou as Environment Variables na Vercel.",
  );
}

export const supabase: SupabaseClient = createClient(
  SUPABASE_URL || "https://placeholder.supabase.co",
  SUPABASE_ANON_KEY || "placeholder-anon-key",
  {
    auth: {
      persistSession: isBrowser,
      autoRefreshToken: isBrowser,
      detectSessionInUrl: isBrowser,
    },
  },
);
