-- ============================================================================
-- SEED INICIAL DE PRODUTOS — ADEGA ELÉTRICA (MySQL)
-- Compatível com backend/schema.sql e backend/models.py
-- ============================================================================

USE adega_eletrica;

INSERT INTO produtos (nome, categoria, preco_venda, estoque_atual, estoque_minimo, ativo, descricao)
VALUES
  -- ENERGÉTICOS
  ('Red Bull Morango e Pêssego', 'Energéticos', 12.00, 10, 5, 1, 'Lata 250ml'),
  ('Red Bull Tradicional e Sabores', 'Energéticos', 10.00, 10, 5, 1, 'Lata 250ml'),
  ('Energético Bally 2L', 'Energéticos', 13.00, 10, 5, 1, 'Garrafa 2L'),
  ('Energético Monster', 'Energéticos', 12.00, 10, 5, 1, 'Lata 473ml'),
  ('Energético Vibe', 'Energéticos', 11.00, 10, 5, 1, 'Garrafa 2L'),

  -- GIN
  ('Gin Eternity Sabores', 'Gin', 25.00, 10, 5, 1, 'Garrafa 900ml'),
  ('Gin Beefeater Tradicional', 'Gin', 110.00, 10, 5, 1, 'Garrafa 750ml'),
  ('Gin Beefeater Pink', 'Gin', 110.00, 10, 5, 1, 'Garrafa 750ml'),
  ('Gin Tanqueray Bossa Nova', 'Gin', 130.00, 10, 5, 1, 'Garrafa 750ml'),
  ('Gin Tanqueray Tradicional', 'Gin', 100.00, 10, 5, 1, 'Garrafa 750ml'),
  ('Gin Tanqueray Sevilla', 'Gin', 125.00, 10, 5, 1, 'Garrafa 750ml'),
  ('Gin Tanqueray Royale', 'Gin', 125.00, 10, 5, 1, 'Garrafa 750ml'),

  -- VODKA
  ('Vodka Absolut Tradicional', 'Vodka', 80.00, 10, 5, 1, 'Garrafa 1L'),
  ('Vodka Absolut Citron', 'Vodka', 85.00, 10, 5, 1, 'Garrafa 1L'),
  ('Vodka Absolut Raspberri', 'Vodka', 85.00, 10, 5, 1, 'Garrafa 1L'),
  ('Vodka Smirnoff', 'Vodka', 40.00, 10, 5, 1, 'Garrafa 998ml'),

  -- WHISKY
  ('Whisky Passport', 'Whisky', 50.00, 10, 5, 1, 'Garrafa 1L'),
  ('Whisky Bells', 'Whisky', 50.00, 10, 5, 1, 'Garrafa 700ml'),
  ('Whisky Jack Daniel''s Tradicional', 'Whisky', 130.00, 10, 5, 1, 'Garrafa 1L'),
  ('Whisky Jack Daniel''s Maçã Verde', 'Whisky', 150.00, 10, 5, 1, 'Garrafa 1L'),
  ('Whisky Jack Daniel''s Honey', 'Whisky', 145.00, 10, 5, 1, 'Garrafa 1L'),
  ('Whisky Cavalo Branco (White Horse)', 'Whisky', 72.00, 10, 5, 1, 'Garrafa 1L'),
  ('Whisky Red Label', 'Whisky', 85.00, 10, 5, 1, 'Garrafa 1L'),

  -- BEBIDAS PRONTAS, ICE, BEATS & VINHOS
  ('Mansão Maromba Sabores', 'Bebidas Prontas, Ice, Beats & Vinhos', 17.00, 10, 5, 1, 'Garrafa 1L'),
  ('Ice Sabores (Unidade)', 'Bebidas Prontas, Ice, Beats & Vinhos', 7.00, 10, 5, 1, 'Long Neck 275ml'),
  ('Skol Beats Long Neck Sabores', 'Bebidas Prontas, Ice, Beats & Vinhos', 10.00, 10, 5, 1, 'Long Neck 269ml'),
  ('Skol Beats Lata Sabores', 'Bebidas Prontas, Ice, Beats & Vinhos', 7.00, 10, 5, 1, 'Lata 269ml'),
  ('Vinho São Tomé', 'Bebidas Prontas, Ice, Beats & Vinhos', 21.00, 10, 5, 1, 'Garrafa 1L'),
  ('Vinho Dom Bosco', 'Bebidas Prontas, Ice, Beats & Vinhos', 16.00, 10, 5, 1, 'Garrafa 750ml'),
  ('Vinho Pérgola', 'Bebidas Prontas, Ice, Beats & Vinhos', 28.00, 10, 5, 1, 'Garrafa 1L'),
  ('Vinho Cantinho do Vale', 'Bebidas Prontas, Ice, Beats & Vinhos', 7.00, 10, 5, 1, 'Garrafa 880ml'),

  -- REFRIGERANTES, SUCOS & ÁGUAS
  ('Sukita Sabores 2L', 'Refrigerantes, Sucos & Águas', 8.00, 10, 5, 1, 'Garrafa 2L'),
  ('Dolly Sabores 2L', 'Refrigerantes, Sucos & Águas', 7.00, 10, 5, 1, 'Garrafa 2L'),
  ('Campos Sabores 2L', 'Refrigerantes, Sucos & Águas', 7.00, 10, 5, 1, 'Garrafa 2L'),
  ('Guaraná Antarctica 2L', 'Refrigerantes, Sucos & Águas', 10.00, 10, 5, 1, 'Garrafa 2L'),
  ('Fanta Sabores 2L', 'Refrigerantes, Sucos & Águas', 10.00, 10, 5, 1, 'Garrafa 2L'),
  ('Coca-Cola 2L', 'Refrigerantes, Sucos & Águas', 13.00, 10, 5, 1, 'Garrafa 2L'),
  ('Guaraviton', 'Refrigerantes, Sucos & Águas', 4.00, 10, 5, 1, 'Garrafa 500ml'),
  ('Água Tônica', 'Refrigerantes, Sucos & Águas', 5.00, 10, 5, 1, 'Lata 350ml'),
  ('Coca-Cola Lata 350ml', 'Refrigerantes, Sucos & Águas', 5.00, 10, 5, 1, 'Lata 350ml'),
  ('Coca-Cola Mini 200ml', 'Refrigerantes, Sucos & Águas', 3.00, 10, 5, 1, 'Mini 200ml'),
  ('Guaraná Antarctica Lata', 'Refrigerantes, Sucos & Águas', 5.00, 10, 5, 1, 'Lata 350ml'),
  ('Suco Del Valle Lata Sabores', 'Refrigerantes, Sucos & Águas', 6.00, 10, 5, 1, 'Lata 290ml'),
  ('Suco Maratá 2L', 'Refrigerantes, Sucos & Águas', 8.00, 10, 5, 1, 'Garrafa 2L'),

  -- CACHAÇAS, XAROPES & OUTROS
  ('Mel Xarope Itajai', 'Cachaças, Xaropes & Outros', 13.00, 10, 5, 1, 'Garrafa 500ml'),
  ('Cachaça Velho Barreiro 1L', 'Cachaças, Xaropes & Outros', 14.00, 10, 5, 1, 'Garrafa 910ml'),
  ('Cachaça 51 1L', 'Cachaças, Xaropes & Outros', 13.00, 10, 5, 1, 'Garrafa 965ml'),
  ('Gaseguinhas', 'Cachaças, Xaropes & Outros', 22.00, 10, 5, 1, 'Unidade'),
  ('Busca Brisa', 'Cachaças, Xaropes & Outros', 38.00, 10, 5, 1, 'Garrafa'),
  ('Brisa Mágica', 'Cachaças, Xaropes & Outros', 30.00, 10, 5, 1, 'Garrafa'),
  ('Drink Ball', 'Cachaças, Xaropes & Outros', 5.00, 10, 5, 1, 'Unidade'),

  -- COMBOS (ACOMPANHAM 4 RED BULL + 4 GELOS NO SACO COM GELO)
  ('Combo Jack Daniel''s Tradicional (4 Red Bull + 4 Gelos)', 'Combos', 175.00, 10, 5, 1, '1L + 4 Red Bull + 4 Gelos no saco com gelo'),
  ('Combo Jack Daniel''s Maçã Verde (4 Red Bull + 4 Gelos)', 'Combos', 200.00, 10, 5, 1, '1L + 4 Red Bull + 4 Gelos no saco com gelo'),
  ('Combo Jack Daniel''s Mel / Honey (4 Red Bull + 4 Gelos)', 'Combos', 200.00, 10, 5, 1, '1L + 4 Red Bull + 4 Gelos no saco com gelo'),
  ('Combo Red Label (4 Red Bull + 4 Gelos)', 'Combos', 140.00, 10, 5, 1, '1L + 4 Red Bull + 4 Gelos no saco com gelo'),
  ('Combo Cavalo Branco (4 Red Bull + 4 Gelos)', 'Combos', 115.00, 10, 5, 1, '1L + 4 Red Bull + 4 Gelos no saco com gelo'),
  ('Combo Absolut Tradicional (4 Red Bull + 4 Gelos)', 'Combos', 140.00, 10, 5, 1, '1L + 4 Red Bull + 4 Gelos no saco com gelo'),
  ('Combo Absolut Citron (4 Red Bull + 4 Gelos)', 'Combos', 150.00, 10, 5, 1, '1L + 4 Red Bull + 4 Gelos no saco com gelo'),
  ('Combo Absolut Raspberri (4 Red Bull + 4 Gelos)', 'Combos', 150.00, 10, 5, 1, '1L + 4 Red Bull + 4 Gelos no saco com gelo'),
  ('Combo Tanqueray Tradicional (4 Red Bull + 4 Gelos)', 'Combos', 155.00, 10, 5, 1, '750ml + 4 Red Bull + 4 Gelos no saco com gelo');
