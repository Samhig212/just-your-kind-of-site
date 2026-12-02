-- ============================================================================
-- SCHEMA OFICIAL MYSQL (InnoDB / utf8mb4) — ADEGA ELÉTRICA
-- Espelha exatamente os modelos SQLAlchemy em backend/models.py
-- ============================================================================

CREATE DATABASE IF NOT EXISTS adega_eletrica
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE adega_eletrica;

-- 1. CLIENTES
CREATE TABLE IF NOT EXISTS clientes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(150) NULL UNIQUE,
  telefone VARCHAR(20) NULL,
  cpf VARCHAR(14) NULL UNIQUE,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. PRODUTOS
CREATE TABLE IF NOT EXISTS produtos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  categoria VARCHAR(80) NULL,
  preco_venda DECIMAL(10, 2) NOT NULL,
  custo_compra DECIMAL(10, 2) NULL,
  estoque_atual INT NOT NULL DEFAULT 0,
  estoque_minimo INT DEFAULT 5,
  codigo_barras VARCHAR(50) NULL UNIQUE,
  ativo TINYINT(1) DEFAULT 1,
  descricao VARCHAR(255) NULL,
  imagem_url VARCHAR(500) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. PRODUTO_SUGESTOES (vínculo N:N de sugestões por item)
CREATE TABLE IF NOT EXISTS produto_sugestoes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  produto_id INT NOT NULL,
  sugestao_produto_id INT NOT NULL,
  CONSTRAINT uq_produto_sugestao UNIQUE (produto_id, sugestao_produto_id),
  CONSTRAINT fk_produto_sugestoes_produto
    FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE,
  CONSTRAINT fk_produto_sugestoes_sugestao
    FOREIGN KEY (sugestao_produto_id) REFERENCES produtos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. VENDAS
CREATE TABLE IF NOT EXISTS vendas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cliente_id INT NULL,
  tipo_venda VARCHAR(30) DEFAULT 'balcao_pdv',
  status_venda VARCHAR(30) DEFAULT 'concluida',
  forma_pagamento VARCHAR(30) NOT NULL,
  subtotal DECIMAL(10, 2) NOT NULL,
  taxa_entrega DECIMAL(10, 2) DEFAULT 0.00,
  valor_total DECIMAL(10, 2) NOT NULL,
  endereco_entrega VARCHAR(255) NULL,
  observacoes VARCHAR(255) NULL,
  request_key VARCHAR(64) NULL UNIQUE,
  data_venda DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vendas_cliente
    FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. ITENS_VENDA
CREATE TABLE IF NOT EXISTS itens_venda (
  id INT AUTO_INCREMENT PRIMARY KEY,
  venda_id INT NOT NULL,
  produto_id INT NOT NULL,
  quantidade INT NOT NULL,
  preco_unitario DECIMAL(10, 2) NOT NULL,
  total_item DECIMAL(10, 2) NOT NULL,
  CONSTRAINT fk_itens_venda_venda
    FOREIGN KEY (venda_id) REFERENCES vendas(id) ON DELETE CASCADE,
  CONSTRAINT fk_itens_venda_produto
    FOREIGN KEY (produto_id) REFERENCES produtos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. SESSOES_CAIXA
CREATE TABLE IF NOT EXISTS sessoes_caixa (
  id INT AUTO_INCREMENT PRIMARY KEY,
  data_abertura DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  data_fechamento DATETIME NULL,
  saldo_inicial DECIMAL(10, 2) DEFAULT 0.00,
  saldo_final DECIMAL(10, 2) NULL,
  status VARCHAR(20) DEFAULT 'aberto'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
