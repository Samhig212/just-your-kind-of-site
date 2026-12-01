-- Migração 0007: Catálogo completo de novas bebidas da Adega Elétrica
-- Inserção 100% idempotente (verifica nome case-insensitive para NUNCA gerar duplicidade)

WITH novos_produtos (name, category, price, description, sort_order) AS (
  VALUES
    -- ENERGÉTICOS
    ('Red Bull Morango e Pêssego', 'Energéticos', 12.00, 'Lata 250ml', 201),
    ('Red Bull Tradicional e Sabores', 'Energéticos', 10.00, 'Lata 250ml', 202),
    ('Energético Bally 2L', 'Energéticos', 13.00, 'Garrafa 2L', 203),
    ('Energético Monster', 'Energéticos', 12.00, 'Lata 473ml', 204),
    ('Energético Vibe', 'Energéticos', 11.00, 'Garrafa 2L', 205),

    -- GIN
    ('Gin Eternity Sabores', 'Gin', 25.00, 'Garrafa 900ml', 210),
    ('Gin Beefeater Tradicional', 'Gin', 110.00, 'Garrafa 750ml', 211),
    ('Gin Beefeater Pink', 'Gin', 110.00, 'Garrafa 750ml', 212),
    ('Gin Tanqueray Bossa Nova', 'Gin', 130.00, 'Garrafa 750ml', 213),
    ('Gin Tanqueray Tradicional', 'Gin', 100.00, 'Garrafa 750ml', 214),
    ('Gin Tanqueray Sevilla', 'Gin', 125.00, 'Garrafa 750ml', 215),
    ('Gin Tanqueray Royale', 'Gin', 125.00, 'Garrafa 750ml', 216),

    -- VODKA
    ('Vodka Absolut Tradicional', 'Vodka', 80.00, 'Garrafa 1L', 220),
    ('Vodka Absolut Citron', 'Vodka', 85.00, 'Garrafa 1L', 221),
    ('Vodka Absolut Raspberri', 'Vodka', 85.00, 'Garrafa 1L', 222),
    ('Vodka Smirnoff', 'Vodka', 40.00, 'Garrafa 998ml', 223),

    -- WHISKY
    ('Whisky Passport', 'Whisky', 50.00, 'Garrafa 1L', 230),
    ('Whisky Bells', 'Whisky', 50.00, 'Garrafa 700ml', 231),
    ('Whisky Jack Daniel''s Tradicional', 'Whisky', 130.00, 'Garrafa 1L', 232),
    ('Whisky Jack Daniel''s Maçã Verde', 'Whisky', 150.00, 'Garrafa 1L', 233),
    ('Whisky Jack Daniel''s Honey', 'Whisky', 145.00, 'Garrafa 1L', 234),
    ('Whisky Cavalo Branco (White Horse)', 'Whisky', 72.00, 'Garrafa 1L', 235),
    ('Whisky Red Label', 'Whisky', 85.00, 'Garrafa 1L', 236),

    -- BEBIDAS PRONTAS, ICE, BEATS & VINHOS
    ('Mansão Maromba Sabores', 'Bebidas Prontas, Ice, Beats & Vinhos', 17.00, 'Garrafa 1L', 240),
    ('Ice Sabores (Unidade)', 'Bebidas Prontas, Ice, Beats & Vinhos', 7.00, 'Long Neck 275ml', 241),
    ('Skol Beats Long Neck Sabores', 'Bebidas Prontas, Ice, Beats & Vinhos', 10.00, 'Long Neck 269ml', 242),
    ('Skol Beats Lata Sabores', 'Bebidas Prontas, Ice, Beats & Vinhos', 7.00, 'Lata 269ml', 243),
    ('Vinho São Tomé', 'Bebidas Prontas, Ice, Beats & Vinhos', 21.00, 'Garrafa 1L', 244),
    ('Vinho Dom Bosco', 'Bebidas Prontas, Ice, Beats & Vinhos', 16.00, 'Garrafa 750ml', 245),
    ('Vinho Pérgola', 'Bebidas Prontas, Ice, Beats & Vinhos', 28.00, 'Garrafa 1L', 246),
    ('Vinho Cantinho do Vale', 'Bebidas Prontas, Ice, Beats & Vinhos', 7.00, 'Garrafa 880ml', 247),

    -- REFRIGERANTES, SUCOS & ÁGUAS
    ('Sukita Sabores 2L', 'Refrigerantes, Sucos & Águas', 8.00, 'Garrafa 2L', 250),
    ('Dolly Sabores 2L', 'Refrigerantes, Sucos & Águas', 7.00, 'Garrafa 2L', 251),
    ('Campos Sabores 2L', 'Refrigerantes, Sucos & Águas', 7.00, 'Garrafa 2L', 252),
    ('Guaraná Antarctica 2L', 'Refrigerantes, Sucos & Águas', 10.00, 'Garrafa 2L', 253),
    ('Fanta Sabores 2L', 'Refrigerantes, Sucos & Águas', 10.00, 'Garrafa 2L', 254),
    ('Coca-Cola 2L', 'Refrigerantes, Sucos & Águas', 13.00, 'Garrafa 2L', 255),
    ('Guaraviton', 'Refrigerantes, Sucos & Águas', 4.00, 'Garrafa 500ml', 256),
    ('Água Tônica', 'Refrigerantes, Sucos & Águas', 5.00, 'Lata 350ml', 257),
    ('Coca-Cola Lata 350ml', 'Refrigerantes, Sucos & Águas', 5.00, 'Lata 350ml', 258),
    ('Coca-Cola Mini 200ml', 'Refrigerantes, Sucos & Águas', 3.00, 'Mini 200ml', 259),
    ('Guaraná Antarctica Lata', 'Refrigerantes, Sucos & Águas', 5.00, 'Lata 350ml', 260),
    ('Suco Del Valle Lata Sabores', 'Refrigerantes, Sucos & Águas', 6.00, 'Lata 290ml', 261),
    ('Suco Maratá 2L', 'Refrigerantes, Sucos & Águas', 8.00, 'Garrafa 2L', 262),

    -- CACHAÇAS, XAROPES & OUTROS
    ('Mel Xarope Itajai', 'Cachaças, Xaropes & Outros', 13.00, 'Garrafa 500ml', 270),
    ('Cachaça Velho Barreiro 1L', 'Cachaças, Xaropes & Outros', 14.00, 'Garrafa 910ml', 271),
    ('Cachaça 51 1L', 'Cachaças, Xaropes & Outros', 13.00, 'Garrafa 965ml', 272),
    ('Gaseguinhas', 'Cachaças, Xaropes & Outros', 22.00, 'Unidade', 273),
    ('Busca Brisa', 'Cachaças, Xaropes & Outros', 38.00, 'Garrafa', 274),
    ('Brisa Mágica', 'Cachaças, Xaropes & Outros', 30.00, 'Garrafa', 275),
    ('Drink Ball', 'Cachaças, Xaropes & Outros', 5.00, 'Unidade', 276),

    -- COMBOS (ACOMPANHAM 4 RED BULL + 4 GELOS NO SACO COM GELO)
    ('Combo Jack Daniel''s Tradicional (4 Red Bull + 4 Gelos)', 'Combos', 175.00, '1L + 4 Red Bull + 4 Gelos no saco com gelo', 280),
    ('Combo Jack Daniel''s Maçã Verde (4 Red Bull + 4 Gelos)', 'Combos', 200.00, '1L + 4 Red Bull + 4 Gelos no saco com gelo', 281),
    ('Combo Jack Daniel''s Mel / Honey (4 Red Bull + 4 Gelos)', 'Combos', 200.00, '1L + 4 Red Bull + 4 Gelos no saco com gelo', 282),
    ('Combo Red Label (4 Red Bull + 4 Gelos)', 'Combos', 140.00, '1L + 4 Red Bull + 4 Gelos no saco com gelo', 283),
    ('Combo Cavalo Branco (4 Red Bull + 4 Gelos)', 'Combos', 115.00, '1L + 4 Red Bull + 4 Gelos no saco com gelo', 284),
    ('Combo Absolut Tradicional (4 Red Bull + 4 Gelos)', 'Combos', 140.00, '1L + 4 Red Bull + 4 Gelos no saco com gelo', 285),
    ('Combo Absolut Citron (4 Red Bull + 4 Gelos)', 'Combos', 150.00, '1L + 4 Red Bull + 4 Gelos no saco com gelo', 286),
    ('Combo Absolut Raspberri (4 Red Bull + 4 Gelos)', 'Combos', 150.00, '1L + 4 Red Bull + 4 Gelos no saco com gelo', 287),
    ('Combo Tanqueray Tradicional (4 Red Bull + 4 Gelos)', 'Combos', 155.00, '750ml + 4 Red Bull + 4 Gelos no saco com gelo', 288)
)
INSERT INTO public.products (name, category, price, description, active, stock_quantity, sort_order)
SELECT np.name, np.category, np.price, np.description, true, 10, np.sort_order
FROM novos_produtos np
WHERE NOT EXISTS (
  SELECT 1
  FROM public.products p
  WHERE lower(trim(p.name)) = lower(trim(np.name))
);
