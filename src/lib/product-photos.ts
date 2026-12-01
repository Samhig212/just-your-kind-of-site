// Catálogo oficial de fotos locais de alta resolução da Willian Adega Elétrica
// Atualizado com os arquivos oficiais enviados pelo lojista e novas renderizações no padrão neon escuro

export interface ProductPhotoInput {
  id?: string | null;
  name?: string | null;
  description?: string | null;
  image_url?: string | null;
}

export interface GalleryPhotoItem {
  label: string;
  url: string;
  category: string;
}

export const OFFICIAL_GALLERY_PHOTOS: GalleryPhotoItem[] = [
  // Whiskys
  { label: "Whisky Chivas 12 Anos 1L", url: "/produtos/whisky-chivas-1l.jpg", category: "Whiskys" },
  { label: "Whisky Jack Daniel's Tradicional 1L", url: "/produtos/whisky-jack-daniels-tradicional-1l.jpg", category: "Whiskys" },
  { label: "Whisky Jack Daniel's Honey (Mel) 1L", url: "/produtos/whisky-jack-daniels-honey-1l.jpg", category: "Whiskys" },
  { label: "Whisky Jack Daniel's Fire (Canela) 1L", url: "/produtos/whisky-jack-daniels-fire-1l.jpg", category: "Whiskys" },
  { label: "Whisky Jack Daniel's Maçã Verde 1L", url: "/produtos/whisky-jack-daniels-maca-verde-1l.jpg", category: "Whiskys" },
  { label: "Whisky Jack Daniel's Berry 1L", url: "/produtos/whisky-jack-daniels-b-berry-1l.jpg", category: "Whiskys" },
  { label: "Whisky Buchanan's Deluxe 1L", url: "/produtos/whisky-buchannas-1l.jpg", category: "Whiskys" },
  { label: "Whisky Old Parr 1L", url: "/produtos/whisky-old-par-1l.jpg", category: "Whiskys" },
  { label: "Whisky Red Label 1L", url: "/produtos/whisky-red-label-1l.jpg", category: "Whiskys" },
  { label: "Whisky Black Label 1L", url: "/produtos/whisky-black-label-1l.jpg", category: "Whiskys" },
  { label: "Whisky Ballantine's 1L", url: "/produtos/whisky-ballantines-1l.jpg", category: "Whiskys" },
  { label: "Whisky White Horse 1L", url: "/produtos/whisky-white-horse-1l.jpg", category: "Whiskys" },
  { label: "Johnnie Walker Red Whisky 1L", url: "/produtos/johnnie-walker-red-whisky-1l.jpg", category: "Whiskys" },

  // Cervejas
  { label: "Cerveja Heineken 269ml", url: "/produtos/heineken-269ml.jpg", category: "Cervejas" },
  { label: "Cerveja Heineken Long Neck 330ml", url: "/produtos/heineken-long-neck-330ml.jpg", category: "Cervejas" },
  { label: "Cerveja Amstel 269ml", url: "/produtos/amstel-269ml.jpg", category: "Cervejas" },
  { label: "Cerveja Brahma Duplo Malte 269ml", url: "/produtos/brahma-duplo-malte-269ml.jpg", category: "Cervejas" },
  { label: "Cerveja Brahma Duplo Malte Lata 350ml", url: "/produtos/brahma-duplo-malte-lata-350ml.jpg", category: "Cervejas" },
  { label: "Cerveja Budweiser 269ml", url: "/produtos/budweiser-269ml.jpg", category: "Cervejas" },
  { label: "Cerveja Antarctica Original", url: "/produtos/cerveja-original.jpg", category: "Cervejas" },
  { label: "Cerveja Spaten Lata 350ml", url: "/produtos/spaten-lata-350ml.jpg", category: "Cervejas" },
  { label: "Cerveja Petra Puro Malte", url: "/produtos/petra-puro-malte.jpg", category: "Cervejas" },
  { label: "Cerveja Itaipava 350ml", url: "/produtos/itaipava-350ml.jpg", category: "Cervejas" },
  { label: "Cerveja Itaipava Vermelha", url: "/produtos/itaipava-vermelha.jpg", category: "Cervejas" },
  { label: "Skol Caixa c/ 15 Latas", url: "/produtos/skol-caixa-c-15-latas.jpg", category: "Cervejas" },

  // Destilados
  { label: "Gin Tanqueray London Dry 750ml", url: "/produtos/gin-tanqueray-750ml.jpg", category: "Destilados" },
  { label: "Vodka Smirnoff 998ml", url: "/produtos/smirnoff-vodka-998ml.jpg", category: "Destilados" },

  // Energéticos & Não Alcoólicos
  { label: "Energético Red Bull 250ml", url: "/produtos/energetico-red-bull-250ml.jpg", category: "Energéticos" },
  { label: "Energético Monster 473ml", url: "/produtos/energetico-monster-473ml.jpg", category: "Energéticos" },
  { label: "Refrigerante Coca-Cola 2L", url: "/produtos/coca-cola-2l.jpg", category: "Sem álcool" },

  // Gelo
  { label: "Gelo Filtrado em Cubos 5kg", url: "/produtos/gelo-filtrado-cubos-5kg.jpg", category: "Gelo" },
  { label: "Gelo de Coco Especial", url: "/produtos/gelo-de-coco.jpg", category: "Gelo" },

  // Petiscos & Doces
  { label: "Batata Ruffles Pacote 76g", url: "/produtos/batata-ruffles-76g.jpg", category: "Petiscos" },
  { label: "Amendoim Dori Pacote 150g", url: "/produtos/amendoim-dori-150g.jpg", category: "Petiscos" },
  { label: "Doces e Balas Sortidas Dori 100g", url: "/produtos/bala-guloseimas-100g.jpg", category: "Petiscos" },
];

const CUSTOM_PHOTOS_KEY = "adega_custom_product_photos";

/**
 * Lê fotos customizadas salvas manualmente pelo operador/lojista no PDV
 */
export function getCustomProductPhotos(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CUSTOM_PHOTOS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

/**
 * Salva ou atualiza a foto personalizada de um produto pelo PDV
 */
export function saveCustomProductPhoto(productIdOrName: string, photoUrl: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = getCustomProductPhotos();
    current[productIdOrName.trim()] = photoUrl.trim();
    localStorage.setItem(CUSTOM_PHOTOS_KEY, JSON.stringify(current));
    window.dispatchEvent(new CustomEvent("adega-photos-updated", { detail: { productIdOrName, photoUrl } }));
    window.dispatchEvent(new Event("storage"));
  } catch (err) {
    console.error("Erro ao salvar foto customizada:", err);
  }
}

/**
 * Remove uma foto personalizada para restaurar o padrão automático
 */
export function removeCustomProductPhoto(productIdOrName: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = getCustomProductPhotos();
    delete current[productIdOrName.trim()];
    localStorage.setItem(CUSTOM_PHOTOS_KEY, JSON.stringify(current));
    window.dispatchEvent(new CustomEvent("adega-photos-updated", { detail: { productIdOrName } }));
    window.dispatchEvent(new Event("storage"));
  } catch (err) {
    console.error("Erro ao remover foto customizada:", err);
  }
}

// Mapeamento normalizado de nomes e palavras-chave para o caminho público do arquivo
export const LOCAL_PRODUCT_PHOTOS: Record<string, string> = {
  // Petiscos & Doces
  "amendoim dori": "/produtos/amendoim-dori-150g.jpg",
  "amendoim dori pacote 150g": "/produtos/amendoim-dori-150g.jpg",
  "amendoim japones dori": "/produtos/amendoim-dori-150g.jpg",
  "batata ruffles": "/produtos/batata-ruffles-76g.jpg",
  "batata ruffles pacote 76g": "/produtos/batata-ruffles-76g.jpg",
  "bala": "/produtos/bala-guloseimas-100g.jpg",
  "bala 100gm": "/produtos/bala-guloseimas-100g.jpg",
  "balas": "/produtos/bala-guloseimas-100g.jpg",

  // Cervejas Unidade & Caixas
  "amstel": "/produtos/amstel-269ml.jpg",
  "amistel": "/produtos/amstel-269ml.jpg",
  "amstel 269ml": "/produtos/amstel-269ml.jpg",
  "amistel 269ml": "/produtos/amstel-269ml.jpg",
  "brahma duplo malte 269ml": "/produtos/brahma-duplo-malte-269ml.jpg",
  "brahma duplo malte 350ml": "/produtos/brahma-duplo-malte-lata-350ml.jpg",
  "brahma duplo malte lata 350ml": "/produtos/brahma-duplo-malte-lata-350ml.jpg",
  "budweiser 269ml": "/produtos/budweiser-269ml.jpg",
  "heineken 269ml": "/produtos/heineken-269ml.jpg",
  "heineken long neck": "/produtos/heineken-long-neck-330ml.jpg",
  "heineken long neck 330ml": "/produtos/heineken-long-neck-330ml.jpg",
  "heineken 330ml": "/produtos/heineken-long-neck-330ml.jpg",
  "itaipava 350ml": "/produtos/itaipava-350ml.jpg",
  "itaipava vermelha": "/produtos/itaipava-vermelha.jpg",
  "itaipava 269ml": "/produtos/itaipava-vermelha.jpg",
  "original": "/produtos/cerveja-original.jpg",
  "cerveja original": "/produtos/cerveja-original.jpg",
  "antarctica original": "/produtos/cerveja-original.jpg",
  "petra": "/produtos/petra-puro-malte.jpg",
  "petra puro malte": "/produtos/petra-puro-malte.jpg",
  "skol": "/produtos/skol-caixa-c-15-latas.jpg",
  "skol 269ml": "/produtos/skol-caixa-c-15-latas.jpg",
  "skol caixa c 15 latas": "/produtos/skol-caixa-c-15-latas.jpg",
  "spaten": "/produtos/spaten-lata-350ml.jpg",
  "spaten 269ml": "/produtos/spaten-lata-350ml.jpg",
  "spaten 350ml": "/produtos/spaten-lata-350ml.jpg",
  "spaten lata 350ml": "/produtos/spaten-lata-350ml.jpg",

  // Destilados, Vodkas & Gins
  "smirnoff": "/produtos/smirnoff-vodka-998ml.jpg",
  "smirnoff vodka 998ml": "/produtos/smirnoff-vodka-998ml.jpg",
  "vodka smirnoff": "/produtos/smirnoff-vodka-998ml.jpg",
  "johnnie walker red": "/produtos/johnnie-walker-red-whisky-1l.jpg",
  "johnnie walker red whisky 1l": "/produtos/johnnie-walker-red-whisky-1l.jpg",
  "gin tanqueray": "/produtos/gin-tanqueray-750ml.jpg",
  "tanqueray": "/produtos/gin-tanqueray-750ml.jpg",

  // Energéticos & Refrigerantes
  "red bull": "/produtos/energetico-red-bull-250ml.jpg",
  "energetico red bull": "/produtos/energetico-red-bull-250ml.jpg",
  "energetico red bull 250ml": "/produtos/energetico-red-bull-250ml.jpg",
  "monster": "/produtos/energetico-monster-473ml.jpg",
  "energetico monster": "/produtos/energetico-monster-473ml.jpg",
  "coca-cola": "/produtos/coca-cola-2l.jpg",
  "coca cola": "/produtos/coca-cola-2l.jpg",

  // Gelo
  "gelo em cubo": "/produtos/gelo-filtrado-cubos-5kg.jpg",
  "gelo em cubos": "/produtos/gelo-filtrado-cubos-5kg.jpg",
  "gelo filtrado 5kg": "/produtos/gelo-filtrado-cubos-5kg.jpg",
  "gelo de coco": "/produtos/gelo-de-coco.jpg",

  // Whiskys
  "whisky chivas": "/produtos/whisky-chivas-1l.jpg",
  "whisky chivas 1l": "/produtos/whisky-chivas-1l.jpg",
  "chivas": "/produtos/whisky-chivas-1l.jpg",
  "chivas regal": "/produtos/whisky-chivas-1l.jpg",

  "whisky ballantines": "/produtos/whisky-ballantines-1l.jpg",
  "whisky ballantines 1l": "/produtos/whisky-ballantines-1l.jpg",
  "ballantines": "/produtos/whisky-ballantines-1l.jpg",

  "whisky black label": "/produtos/whisky-black-label-1l.jpg",
  "whisky black label 1l": "/produtos/whisky-black-label-1l.jpg",
  "black label": "/produtos/whisky-black-label-1l.jpg",

  "whisky buchannas": "/produtos/whisky-buchannas-1l.jpg",
  "whisky buchannas 1l": "/produtos/whisky-buchannas-1l.jpg",
  "buchanans": "/produtos/whisky-buchannas-1l.jpg",

  "whisky jack daniel_s tradicional": "/produtos/whisky-jack-daniels-tradicional-1l.jpg",
  "whisky jack daniel`s tradicional": "/produtos/whisky-jack-daniels-tradicional-1l.jpg",
  "whisky jack daniels tradicional": "/produtos/whisky-jack-daniels-tradicional-1l.jpg",
  "whisky jack daniel`s tradicional 1l": "/produtos/whisky-jack-daniels-tradicional-1l.jpg",
  "jack daniels tradicional": "/produtos/whisky-jack-daniels-tradicional-1l.jpg",

  "whisky jack daniel_s b berry 1l": "/produtos/whisky-jack-daniels-b-berry-1l.jpg",
  "whisky jack daniel`s b berry": "/produtos/whisky-jack-daniels-b-berry-1l.jpg",
  "whisky jack daniels b berry": "/produtos/whisky-jack-daniels-b-berry-1l.jpg",
  "jack daniels berry": "/produtos/whisky-jack-daniels-b-berry-1l.jpg",

  "whisky jack daniel_s fire 1l": "/produtos/whisky-jack-daniels-fire-1l.jpg",
  "whisky jack daniel`s fire": "/produtos/whisky-jack-daniels-fire-1l.jpg",
  "whisky jack daniels fire": "/produtos/whisky-jack-daniels-fire-1l.jpg",
  "jack daniels fire": "/produtos/whisky-jack-daniels-fire-1l.jpg",

  "whisky jack daniel_s honey 1l": "/produtos/whisky-jack-daniels-honey-1l.jpg",
  "whisky jack daniel`s mel": "/produtos/whisky-jack-daniels-honey-1l.jpg",
  "whisky jack daniels honey": "/produtos/whisky-jack-daniels-honey-1l.jpg",
  "whisky jack daniels mel": "/produtos/whisky-jack-daniels-honey-1l.jpg",

  "whisky jack daniel_s maçã verde 1l": "/produtos/whisky-jack-daniels-maca-verde-1l.jpg",
  "whisky jack daniel`s maçá verde": "/produtos/whisky-jack-daniels-maca-verde-1l.jpg",
  "whisky jack daniels maca verde": "/produtos/whisky-jack-daniels-maca-verde-1l.jpg",
  "jack daniels maca verde": "/produtos/whisky-jack-daniels-maca-verde-1l.jpg",

  "whisky old par": "/produtos/whisky-old-par-1l.jpg",
  "whisky old par 1l": "/produtos/whisky-old-par-1l.jpg",
  "whisky old parr": "/produtos/whisky-old-par-1l.jpg",
  "old par": "/produtos/whisky-old-par-1l.jpg",
  "old parr": "/produtos/whisky-old-par-1l.jpg",

  "whisky red label": "/produtos/whisky-red-label-1l.jpg",
  "whisky red label 1l": "/produtos/whisky-red-label-1l.jpg",
  "red label": "/produtos/whisky-red-label-1l.jpg",

  "whisky white horse": "/produtos/whisky-white-horse-1l.jpg",
  "whisky white horse 1l": "/produtos/whisky-white-horse-1l.jpg",
  "whisky whith horse": "/produtos/whisky-white-horse-1l.jpg",
  "white horse": "/produtos/whisky-white-horse-1l.jpg",
};

/**
 * Normaliza um texto removendo acentos, pontuação e múltiplos espaços
 */
function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[`'’_]/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Encontra a melhor foto correspondente para um produto
 */
export function getProductPhoto(
  input?: ProductPhotoInput | string | null,
  fallbackUrl?: string | null,
): string | null {
  if (!input) return fallbackUrl ?? null;

  const rawId = typeof input === "string" ? null : input.id;
  const rawName = typeof input === "string" ? input : input.name || "";
  const rawDesc = typeof input === "string" ? "" : input.description || "";
  const currentUrl = typeof input === "string" ? null : input.image_url;

  // 1. Verifica se o operador ajustou manualmente a foto deste produto no PDV
  const customPhotos = getCustomProductPhotos();
  if (rawId && customPhotos[rawId]) return customPhotos[rawId];
  if (rawName && customPhotos[rawName]) return customPhotos[rawName];

  const nameNorm = normalize(rawName);
  const descNorm = normalize(rawDesc);
  const fullNorm = `${nameNorm} ${descNorm}`.trim();

  // 2. Busca direta por nome normalizado na lista oficial
  if (LOCAL_PRODUCT_PHOTOS[nameNorm]) {
    return LOCAL_PRODUCT_PHOTOS[nameNorm];
  }

  // 3. Busca combinada (nome + descrição)
  if (LOCAL_PRODUCT_PHOTOS[fullNorm]) {
    return LOCAL_PRODUCT_PHOTOS[fullNorm];
  }

  // 4. Regras específicas para produtos com variações
  if (nameNorm.includes("chivas")) {
    return "/produtos/whisky-chivas-1l.jpg";
  }

  if (nameNorm.includes("original")) {
    return "/produtos/cerveja-original.jpg";
  }

  if (nameNorm.includes("red bull")) {
    return "/produtos/energetico-red-bull-250ml.jpg";
  }

  if (nameNorm.includes("monster")) {
    return "/produtos/energetico-monster-473ml.jpg";
  }

  if (nameNorm.includes("gelo")) {
    if (fullNorm.includes("coco")) return "/produtos/gelo-de-coco.jpg";
    return "/produtos/gelo-filtrado-cubos-5kg.jpg";
  }

  if (nameNorm.includes("coca")) {
    return "/produtos/coca-cola-2l.jpg";
  }

  if (nameNorm.includes("tanqueray")) {
    return "/produtos/gin-tanqueray-750ml.jpg";
  }

  if (nameNorm.includes("bala")) {
    return "/produtos/bala-guloseimas-100g.jpg";
  }

  if (nameNorm.includes("brahma duplo malte")) {
    if (fullNorm.includes("350")) return "/produtos/brahma-duplo-malte-lata-350ml.jpg";
    return "/produtos/brahma-duplo-malte-269ml.jpg";
  }

  if (nameNorm.includes("heineken")) {
    if (fullNorm.includes("long neck") || fullNorm.includes("330")) {
      return "/produtos/heineken-long-neck-330ml.jpg";
    }
    return "/produtos/heineken-269ml.jpg";
  }

  if (nameNorm.includes("itaipava")) {
    if (fullNorm.includes("350")) return "/produtos/itaipava-350ml.jpg";
    if (fullNorm.includes("vermelha") || fullNorm.includes("269")) return "/produtos/itaipava-vermelha.jpg";
    return "/produtos/itaipava-350ml.jpg";
  }

  if (nameNorm.includes("amstel") || nameNorm.includes("amistel")) {
    return "/produtos/amstel-269ml.jpg";
  }

  if (nameNorm.includes("budweiser")) {
    return "/produtos/budweiser-269ml.jpg";
  }

  if (nameNorm.includes("spaten")) {
    return "/produtos/spaten-lata-350ml.jpg";
  }

  if (nameNorm.includes("petra")) {
    return "/produtos/petra-puro-malte.jpg";
  }

  if (nameNorm.includes("skol")) {
    return "/produtos/skol-caixa-c-15-latas.jpg";
  }

  if (nameNorm.includes("smirnoff")) {
    return "/produtos/smirnoff-vodka-998ml.jpg";
  }

  if (nameNorm.includes("amendoim dori")) {
    return "/produtos/amendoim-dori-150g.jpg";
  }

  if (nameNorm.includes("ruffles")) {
    return "/produtos/batata-ruffles-76g.jpg";
  }

  // Whiskys
  if (nameNorm.includes("ballantines")) {
    return "/produtos/whisky-ballantines-1l.jpg";
  }
  if (nameNorm.includes("black label")) {
    return "/produtos/whisky-black-label-1l.jpg";
  }
  if (nameNorm.includes("buchannas") || nameNorm.includes("buchanan")) {
    return "/produtos/whisky-buchannas-1l.jpg";
  }
  if (nameNorm.includes("old par") || nameNorm.includes("old parr")) {
    return "/produtos/whisky-old-par-1l.jpg";
  }
  if (nameNorm.includes("red label") || (nameNorm.includes("johnnie walker") && nameNorm.includes("red"))) {
    return "/produtos/whisky-red-label-1l.jpg";
  }
  if (nameNorm.includes("white horse") || nameNorm.includes("whith horse") || nameNorm.includes("cavalo branco")) {
    return "/produtos/whisky-white-horse-1l.jpg";
  }
  if (nameNorm.includes("passport") || nameNorm.includes("bells")) {
    return "/produtos/whisky-red-label-1l.jpg";
  }

  // Linha Jack Daniel's (inclui Combos Jack Daniel's)
  if (nameNorm.includes("jack daniel")) {
    if (fullNorm.includes("berry")) return "/produtos/whisky-jack-daniels-b-berry-1l.jpg";
    if (fullNorm.includes("fire")) return "/produtos/whisky-jack-daniels-fire-1l.jpg";
    if (fullNorm.includes("honey") || fullNorm.includes("mel")) return "/produtos/whisky-jack-daniels-honey-1l.jpg";
    if (fullNorm.includes("maca") || fullNorm.includes("apple")) return "/produtos/whisky-jack-daniels-maca-verde-1l.jpg";
    return "/produtos/whisky-jack-daniels-tradicional-1l.jpg";
  }

  // Gin (Tanqueray, Beefeater, Eternity e Combos de Gin)
  if (nameNorm.includes("tanqueray") || nameNorm.includes("beefeater") || nameNorm.includes("eternity") || nameNorm.includes("gin")) {
    return "/produtos/gin-tanqueray-750ml.jpg";
  }

  // Vodka (Absolut, Smirnoff e Combos de Vodka)
  if (nameNorm.includes("absolut") || nameNorm.includes("vodka") || nameNorm.includes("smirnoff")) {
    return "/produtos/smirnoff-vodka-998ml.jpg";
  }

  // Energéticos (Red Bull, Bally, Vibe, Monster)
  if (nameNorm.includes("red bull") || nameNorm.includes("redbull") || nameNorm.includes("bally") || nameNorm.includes("vibe")) {
    return "/produtos/energetico-red-bull-250ml.jpg";
  }
  if (nameNorm.includes("monster")) {
    return "/produtos/energetico-monster-473ml.jpg";
  }

  // Refrigerantes, Sucos & Águas
  if (
    nameNorm.includes("coca") ||
    nameNorm.includes("guarana") ||
    nameNorm.includes("fanta") ||
    nameNorm.includes("sukita") ||
    nameNorm.includes("dolly") ||
    nameNorm.includes("campos") ||
    nameNorm.includes("guaraviton") ||
    nameNorm.includes("tonica") ||
    nameNorm.includes("del valle") ||
    nameNorm.includes("marata") ||
    nameNorm.includes("suco")
  ) {
    return "/produtos/coca-cola-2l.jpg";
  }

  // Bebidas Prontas, Ice, Beats, Vinhos, Cachaças & Outros (padrão escuro Adega Elétrica)
  if (nameNorm.includes("beats") || nameNorm.includes("ice") || nameNorm.includes("mansao maromba")) {
    return "/produtos/heineken-long-neck-330ml.jpg";
  }
  if (
    nameNorm.includes("vinho") ||
    nameNorm.includes("cachaca") ||
    nameNorm.includes("velho barreiro") ||
    nameNorm.includes("51") ||
    nameNorm.includes("xarope") ||
    nameNorm.includes("gaseguinhas") ||
    nameNorm.includes("busca brisa") ||
    nameNorm.includes("brisa magica") ||
    nameNorm.includes("drink ball")
  ) {
    return "/produtos/whisky-red-label-1l.jpg";
  }

  // 5. Se não houver foto local personalizada, mantém a URL remota ou fallback
  return currentUrl || fallbackUrl || "/produtos/whisky-red-label-1l.jpg";
}
