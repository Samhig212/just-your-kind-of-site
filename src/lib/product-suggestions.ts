/**
 * Armazenamento compartilhado de sugestões vinculadas por produto.
 * Sincroniza entre Produtos & Preços, Frente de Caixa (PDV) e Site do Cliente,
 * complementando os dados vindos da API Flask/MySQL (`sugestoes_ids`).
 */

export const PRODUCT_SUGGESTIONS_STORAGE_KEY = "adega_product_suggestions_v1";

export type ProductSuggestionsMap = Record<string, string[]>;

export function getAllProductSuggestionsMap(): ProductSuggestionsMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PRODUCT_SUGGESTIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const normalized: ProductSuggestionsMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (Array.isArray(v)) {
        normalized[String(k)] = v.map((id) => String(id)).filter(Boolean);
      }
    }
    return normalized;
  } catch {
    return {};
  }
}

export function getProductSuggestionIds(productId: string | number, fallbackFromProduct?: (string | number)[]): string[] {
  const key = String(productId);
  const map = getAllProductSuggestionsMap();
  if (Array.isArray(map[key])) {
    return map[key]!;
  }
  if (Array.isArray(fallbackFromProduct)) {
    return fallbackFromProduct.map((id) => String(id)).filter((id) => id && id !== key);
  }
  return [];
}

export function setProductSuggestionIds(productId: string | number, suggestionIds: (string | number)[]): void {
  if (typeof window === "undefined") return;
  try {
    const key = String(productId);
    const cleaned = Array.from(
      new Set(suggestionIds.map((id) => String(id)).filter((id) => id && id !== key)),
    );
    const map = getAllProductSuggestionsMap();
    if (cleaned.length === 0) {
      delete map[key];
    } else {
      map[key] = cleaned;
    }
    localStorage.setItem(PRODUCT_SUGGESTIONS_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event("adega-suggestions-updated"));
  } catch {
    // Ignore storage write failures
  }
}
