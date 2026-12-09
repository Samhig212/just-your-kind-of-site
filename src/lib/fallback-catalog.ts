import { getProductPhoto } from "./product-photos";

export interface CatalogProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  sort_order: number;
  image_path: string | null;
  image_url: string | null;
  stock_quantity: number;
}

const RAW_FALLBACK_ITEMS: Array<[string, string, number, string]> = [
  // Cervejas
  ["Heineken Long Neck 330ml", "Cervejas", 8.50, "Long Neck 330ml"],
  ["Heineken Lata 269ml", "Cervejas", 5.00, "Lata 269ml"],
  ["Brahma Duplo Malte 269ml", "Cervejas", 4.00, "Lata 269ml"],
  ["Amstel 269ml", "Cervejas", 4.00, "Lata 269ml"],
  ["Budweiser 269ml", "Cervejas", 4.50, "Lata 269ml"],
  ["Spaten Lata 350ml", "Cervejas", 4.50, "Lata 350ml"],
  ["Antarctica Original", "Cervejas", 4.50, "Lata 350ml"],
  ["Itaipava 350ml", "Cervejas", 3.50, "Lata 350ml"],
  ["Skol 269ml (Caixa c/ 15 Latas)", "Cervejas", 45.00, "Caixa c/ 15 Latas"],

  // Whisky
  ["Whisky Red Label", "Whisky", 85.00, "Garrafa 1L"],
  ["Whisky Jack Daniel's Tradicional", "Whisky", 130.00, "Garrafa 1L"],
  ["Whisky Jack Daniel's Honey", "Whisky", 145.00, "Garrafa 1L"],
  ["Whisky Jack Daniel's Maçã Verde", "Whisky", 150.00, "Garrafa 1L"],
  ["Whisky Cavalo Branco (White Horse)", "Whisky", 72.00, "Garrafa 1L"],
  ["Whisky Chivas 12 Anos", "Whisky", 145.00, "Garrafa 1L"],
  ["Whisky Passport", "Whisky", 50.00, "Garrafa 1L"],
  ["Whisky Bells", "Whisky", 50.00, "Garrafa 700ml"],

  // Combos
  ["Combo Jack Daniel's Tradicional (4 Red Bull + 4 Gelos)", "Combos", 175.00, "1L + 4 Red Bull + 4 Gelos no saco com gelo"],
  ["Combo Jack Daniel's Maçã Verde (4 Red Bull + 4 Gelos)", "Combos", 200.00, "1L + 4 Red Bull + 4 Gelos no saco com gelo"],
  ["Combo Jack Daniel's Mel / Honey (4 Red Bull + 4 Gelos)", "Combos", 200.00, "1L + 4 Red Bull + 4 Gelos no saco com gelo"],
  ["Combo Red Label (4 Red Bull + 4 Gelos)", "Combos", 140.00, "1L + 4 Red Bull + 4 Gelos no saco com gelo"],
  ["Combo Cavalo Branco (4 Red Bull + 4 Gelos)", "Combos", 115.00, "1L + 4 Red Bull + 4 Gelos no saco com gelo"],
  ["Combo Absolut Tradicional (4 Red Bull + 4 Gelos)", "Combos", 140.00, "1L + 4 Red Bull + 4 Gelos no saco com gelo"],
  ["Combo Absolut Citron (4 Red Bull + 4 Gelos)", "Combos", 150.00, "1L + 4 Red Bull + 4 Gelos no saco com gelo"],
  ["Combo Absolut Raspberri (4 Red Bull + 4 Gelos)", "Combos", 150.00, "1L + 4 Red Bull + 4 Gelos no saco com gelo"],
  ["Combo Tanqueray Tradicional (4 Red Bull + 4 Gelos)", "Combos", 155.00, "750ml + 4 Red Bull + 4 Gelos no saco com gelo"],

  // Gin
  ["Gin Tanqueray Tradicional", "Gin", 100.00, "Garrafa 750ml"],
  ["Gin Tanqueray Sevilla", "Gin", 125.00, "Garrafa 750ml"],
  ["Gin Tanqueray Royale", "Gin", 125.00, "Garrafa 750ml"],
  ["Gin Tanqueray Bossa Nova", "Gin", 130.00, "Garrafa 750ml"],
  ["Gin Beefeater Tradicional", "Gin", 110.00, "Garrafa 750ml"],
  ["Gin Beefeater Pink", "Gin", 110.00, "Garrafa 750ml"],
  ["Gin Eternity Sabores", "Gin", 25.00, "Garrafa 900ml"],

  // Vodka
  ["Vodka Absolut Tradicional", "Vodka", 80.00, "Garrafa 1L"],
  ["Vodka Absolut Citron", "Vodka", 85.00, "Garrafa 1L"],
  ["Vodka Absolut Raspberri", "Vodka", 85.00, "Garrafa 1L"],
  ["Vodka Smirnoff", "Vodka", 40.00, "Garrafa 998ml"],

  // Energéticos
  ["Red Bull Tradicional e Sabores", "Energéticos", 10.00, "Lata 250ml"],
  ["Red Bull Morango e Pêssego", "Energéticos", 12.00, "Lata 250ml"],
  ["Energético Monster", "Energéticos", 12.00, "Lata 473ml"],
  ["Energético Bally 2L", "Energéticos", 13.00, "Garrafa 2L"],
  ["Energético Vibe", "Energéticos", 11.00, "Garrafa 2L"],

  // Bebidas Prontas, Ice, Beats & Vinhos
  ["Mansão Maromba Sabores", "Bebidas Prontas, Ice, Beats & Vinhos", 17.00, "Garrafa 1L"],
  ["Ice Sabores (Unidade)", "Bebidas Prontas, Ice, Beats & Vinhos", 7.00, "Long Neck 275ml"],
  ["Skol Beats Long Neck Sabores", "Bebidas Prontas, Ice, Beats & Vinhos", 10.00, "Long Neck 269ml"],
  ["Skol Beats Lata Sabores", "Bebidas Prontas, Ice, Beats & Vinhos", 7.00, "Lata 269ml"],
  ["Vinho São Tomé", "Bebidas Prontas, Ice, Beats & Vinhos", 21.00, "Garrafa 1L"],
  ["Vinho Dom Bosco", "Bebidas Prontas, Ice, Beats & Vinhos", 16.00, "Garrafa 750ml"],
  ["Vinho Pérgola", "Bebidas Prontas, Ice, Beats & Vinhos", 28.00, "Garrafa 1L"],
  ["Vinho Cantinho do Vale", "Bebidas Prontas, Ice, Beats & Vinhos", 7.00, "Garrafa 880ml"],

  // Refrigerantes, Sucos & Águas
  ["Coca-Cola 2L", "Refrigerantes, Sucos & Águas", 13.00, "Garrafa 2L"],
  ["Coca-Cola Lata 350ml", "Refrigerantes, Sucos & Águas", 5.00, "Lata 350ml"],
  ["Coca-Cola Mini 200ml", "Refrigerantes, Sucos & Águas", 3.00, "Mini 200ml"],
  ["Guaraná Antarctica 2L", "Refrigerantes, Sucos & Águas", 10.00, "Garrafa 2L"],
  ["Guaraná Antarctica Lata", "Refrigerantes, Sucos & Águas", 5.00, "Lata 350ml"],
  ["Fanta Sabores 2L", "Refrigerantes, Sucos & Águas", 10.00, "Garrafa 2L"],
  ["Sukita Sabores 2L", "Refrigerantes, Sucos & Águas", 8.00, "Garrafa 2L"],
  ["Dolly Sabores 2L", "Refrigerantes, Sucos & Águas", 7.00, "Garrafa 2L"],
  ["Campos Sabores 2L", "Refrigerantes, Sucos & Águas", 7.00, "Garrafa 2L"],
  ["Guaraviton", "Refrigerantes, Sucos & Águas", 4.00, "Garrafa 500ml"],
  ["Água Tônica", "Refrigerantes, Sucos & Águas", 5.00, "Lata 350ml"],
  ["Suco Del Valle Lata Sabores", "Refrigerantes, Sucos & Águas", 6.00, "Lata 290ml"],
  ["Suco Maratá 2L", "Refrigerantes, Sucos & Águas", 8.00, "Garrafa 2L"],

  // Cachaças, Xaropes & Outros
  ["Cachaça Velho Barreiro 1L", "Cachaças, Xaropes & Outros", 14.00, "Garrafa 910ml"],
  ["Cachaça 51 1L", "Cachaças, Xaropes & Outros", 13.00, "Garrafa 965ml"],
  ["Mel Xarope Itajai", "Cachaças, Xaropes & Outros", 13.00, "Garrafa 500ml"],
  ["Gaseguinhas", "Cachaças, Xaropes & Outros", 22.00, "Unidade"],
  ["Busca Brisa", "Cachaças, Xaropes & Outros", 38.00, "Garrafa"],
  ["Brisa Mágica", "Cachaças, Xaropes & Outros", 30.00, "Garrafa"],
  ["Drink Ball", "Cachaças, Xaropes & Outros", 5.00, "Unidade"],

  // Gelo & Petiscos
  ["Gelo Filtrado em Cubos 5kg", "Gelo", 14.90, "Saco 5kg"],
  ["Gelo de Coco Especial", "Gelo", 12.00, "Pacote 10un"],
  ["Batata Ruffles 76g", "Petiscos", 9.00, "Pacote 76g"],
  ["Amendoim Dori 150g", "Petiscos", 8.00, "Pacote 150g"],
  ["Balas Dori 100g", "Petiscos", 5.00, "Pacote 100g"],
];

export const FALLBACK_CATALOG_PRODUCTS: CatalogProduct[] = RAW_FALLBACK_ITEMS.map(
  ([name, category, price, description], index) => ({
    id: `fallback-${index + 1}`,
    name,
    category,
    price,
    description,
    sort_order: index + 1,
    image_path: null,
    image_url: getProductPhoto({ name, description, image_url: null }),
    stock_quantity: 50,
  }),
);
