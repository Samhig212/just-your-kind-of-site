// Gerenciador central de promoções da vitrine ("OFERTAS QUE NÃO DÃO PRA PERDER")

export interface SitePromotionConfig {
  productId: string;
  badge: string;
  promoPrice?: number;
  originalPrice?: number;
}

const STORAGE_KEY = "adega_site_promotions";

export const DEFAULT_PROMO_CONFIGS: SitePromotionConfig[] = [
  {
    productId: "d2321d13-3cde-4149-b340-f9ec298d5051", // Whisky Chivas 1L
    badge: "🔥 MAIS VENDIDO",
    promoPrice: 145.0,
    originalPrice: 165.0,
  },
  {
    productId: "1a417049-c20d-4bfb-9288-7aab40e80f80", // Skol 269ml Caixa c/ 15
    badge: "⚡ OFERTA LIMITADA",
    promoPrice: 45.0,
    originalPrice: 52.0,
  },
  {
    productId: "baf05a8e-36bb-42d4-9d36-a251459ff1a5", // Whisky Red Label 1L
    badge: "DESCONTO ESPECIAL",
    promoPrice: 95.0,
    originalPrice: 115.0,
  },
  {
    productId: "9475415b-6bd1-45b5-8a6b-e4060c1e8a4d", // Whisky Jack Daniel's Mel 1L
    badge: "DESCONTO ESPECIAL",
    promoPrice: 135.0,
    originalPrice: 155.0,
  },
];

export function getSitePromotions(): SitePromotionConfig[] {
  if (typeof window === "undefined") return DEFAULT_PROMO_CONFIGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROMO_CONFIGS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch (err) {
    console.warn("Erro ao ler promoções salvas:", err);
  }
  return DEFAULT_PROMO_CONFIGS;
}

export function saveSitePromotions(promos: SitePromotionConfig[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(promos));
    window.dispatchEvent(new CustomEvent("adega-promos-updated", { detail: promos }));
    window.dispatchEvent(new Event("storage"));
  } catch (err) {
    console.error("Erro ao salvar promoções da vitrine:", err);
  }
}

