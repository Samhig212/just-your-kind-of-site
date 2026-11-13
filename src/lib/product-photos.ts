// Catálogo oficial de fotos locais de alta resolução da Willian Adega Elétrica
// Atualizado com os arquivos oficiais enviados pelo lojista

export interface ProductPhotoInput {
  id?: string | null;
  name?: string | null;
  description?: string | null;
  image_url?: string | null;
}

// Mapeamento normalizado de nomes e palavras-chave para o caminho público do arquivo
export const LOCAL_PRODUCT_PHOTOS: Record<string, string> = {
  // Petiscos
  "amendoim dori": "/produtos/amendoim-dori-150g.jpg",
  "amendoim dori pacote 150g": "/produtos/amendoim-dori-150g.jpg",
  "amendoim japones dori": "/produtos/amendoim-dori-150g.jpg",
  "batata ruffles": "/produtos/batata-ruffles-76g.jpg",
  "batata ruffles pacote 76g": "/produtos/batata-ruffles-76g.jpg",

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
  "petra": "/produtos/petra-puro-malte.jpg",
  "petra puro malte": "/produtos/petra-puro-malte.jpg",
  "skol": "/produtos/skol-caixa-c-15-latas.jpg",
  "skol 269ml": "/produtos/skol-caixa-c-15-latas.jpg",
  "skol caixa c 15 latas": "/produtos/skol-caixa-c-15-latas.jpg",
  "spaten": "/produtos/spaten-lata-350ml.jpg",
  "spaten 269ml": "/produtos/spaten-lata-350ml.jpg",
  "spaten 350ml": "/produtos/spaten-lata-350ml.jpg",
  "spaten lata 350ml": "/produtos/spaten-lata-350ml.jpg",

  // Destilados & Vodkas
  "smirnoff": "/produtos/smirnoff-vodka-998ml.jpg",
  "smirnoff vodka 998ml": "/produtos/smirnoff-vodka-998ml.jpg",
  "vodka smirnoff": "/produtos/smirnoff-vodka-998ml.jpg",
  "johnnie walker red": "/produtos/johnnie-walker-red-whisky-1l.jpg",
  "johnnie walker red whisky 1l": "/produtos/johnnie-walker-red-whisky-1l.jpg",

  // Whiskys
  "whisky ballantines": "/produtos/whisky-ballantines-1l.jpg",
  "whisky ballantines 1l": "/produtos/whisky-ballantines-1l.jpg",
  "ballantines": "/produtos/whisky-ballantines-1l.jpg",

  "whisky black label": "/produtos/whisky-black-label-1l.jpg",
  "whisky black label 1l": "/produtos/whisky-black-label-1l.jpg",
  "black label": "/produtos/whisky-black-label-1l.jpg",

  "whisky buchannas": "/produtos/whisky-buchannas-1l.jpg",
  "whisky buchannas 1l": "/produtos/whisky-buchannas-1l.jpg",
  "buchanans": "/produtos/whisky-buchannas-1l.jpg",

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

  const rawName = typeof input === "string" ? input : input.name || "";
  const rawDesc = typeof input === "string" ? "" : input.description || "";
  const currentUrl = typeof input === "string" ? null : input.image_url;

  const nameNorm = normalize(rawName);
  const descNorm = normalize(rawDesc);
  const fullNorm = `${nameNorm} ${descNorm}`.trim();

  // 1. Busca direta por nome normalizado
  if (LOCAL_PRODUCT_PHOTOS[nameNorm]) {
    return LOCAL_PRODUCT_PHOTOS[nameNorm];
  }

  // 2. Busca combinada (nome + descrição)
  if (LOCAL_PRODUCT_PHOTOS[fullNorm]) {
    return LOCAL_PRODUCT_PHOTOS[fullNorm];
  }

  // 3. Regras específicas para produtos com variações de embalagem (269ml vs 350ml / long neck)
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
    if (fullNorm.includes("269")) return "/produtos/budweiser-269ml.jpg";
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
  if (nameNorm.includes("white horse") || nameNorm.includes("whith horse")) {
    return "/produtos/whisky-white-horse-1l.jpg";
  }

  // Linha Jack Daniel's
  if (nameNorm.includes("jack daniel")) {
    if (fullNorm.includes("berry")) return "/produtos/whisky-jack-daniels-b-berry-1l.jpg";
    if (fullNorm.includes("fire")) return "/produtos/whisky-jack-daniels-fire-1l.jpg";
    if (fullNorm.includes("honey") || fullNorm.includes("mel")) return "/produtos/whisky-jack-daniels-honey-1l.jpg";
    if (fullNorm.includes("maca") || fullNorm.includes("apple")) return "/produtos/whisky-jack-daniels-maca-verde-1l.jpg";
  }

  // 4. Se não houver foto local personalizada, mantém a URL atual ou fallback
  return currentUrl || fallbackUrl || null;
}

