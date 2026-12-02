from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

class Cliente(db.Model):
    __tablename__ = "clientes"
    __table_args__ = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4"}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    nome = db.Column(db.String(150), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=True)
    telefone = db.Column(db.String(20), nullable=True)
    cpf = db.Column(db.String(14), unique=True, nullable=True)
    criado_em = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    # Relacionamento com Vendas
    vendas = db.relationship("Venda", back_populates="cliente", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "nome": self.nome,
            "email": self.email,
            "telefone": self.telefone,
            "cpf": self.cpf,
            "criado_em": self.criado_em.isoformat() if self.criado_em else None,
        }


class Produto(db.Model):
    __tablename__ = "produtos"
    __table_args__ = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4"}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    nome = db.Column(db.String(150), nullable=False)
    categoria = db.Column(db.String(80), nullable=True)
    preco_venda = db.Column(db.Numeric(10, 2), nullable=False)
    custo_compra = db.Column(db.Numeric(10, 2), nullable=True)
    estoque_atual = db.Column(db.Integer, nullable=False, default=0)
    estoque_minimo = db.Column(db.Integer, default=5)
    codigo_barras = db.Column(db.String(50), unique=True, nullable=True)
    ativo = db.Column(db.Boolean, default=True)

    # Campos complementares para o catálogo visual do PDV/Site
    descricao = db.Column(db.String(255), nullable=True)
    imagem_url = db.Column(db.String(500), nullable=True)

    sugestoes_rel = db.relationship(
        "ProdutoSugestao",
        foreign_keys="ProdutoSugestao.produto_id",
        cascade="all, delete-orphan",
        lazy="select",
    )

    def to_dict(self):
        sugestoes_ids = [s.sugestao_produto_id for s in self.sugestoes_rel]
        return {
            "id": self.id,
            "nome": self.nome,
            "categoria": self.categoria,
            "preco_venda": float(self.preco_venda) if self.preco_venda is not None else 0.0,
            "custo_compra": float(self.custo_compra) if self.custo_compra is not None else None,
            "estoque_atual": self.estoque_atual,
            "estoque_minimo": self.estoque_minimo,
            "codigo_barras": self.codigo_barras,
            "ativo": self.ativo,
            "descricao": self.descricao or "",
            "imagem_url": self.imagem_url or "",
            "sugestoes_ids": sugestoes_ids,
            # Aliases para compatibilidade total com o front-end existente
            "name": self.nome,
            "category": self.categoria,
            "price": float(self.preco_venda) if self.preco_venda is not None else 0.0,
            "stock_quantity": self.estoque_atual,
            "description": self.descricao or "",
            "image_url": self.imagem_url or "",
        }


class ProdutoSugestao(db.Model):
    __tablename__ = "produto_sugestoes"
    __table_args__ = (
        db.UniqueConstraint("produto_id", "sugestao_produto_id", name="uq_produto_sugestao"),
        {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4"},
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    produto_id = db.Column(db.Integer, db.ForeignKey("produtos.id", ondelete="CASCADE"), nullable=False)
    sugestao_produto_id = db.Column(db.Integer, db.ForeignKey("produtos.id", ondelete="CASCADE"), nullable=False)

    sugestao_produto = db.relationship("Produto", foreign_keys=[sugestao_produto_id], lazy="select")


class Venda(db.Model):
    __tablename__ = "vendas"
    __table_args__ = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4"}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    cliente_id = db.Column(db.Integer, db.ForeignKey("clientes.id", ondelete="SET NULL"), nullable=True)
    tipo_venda = db.Column(db.String(30), default="balcao_pdv")  # 'balcao_pdv' ou 'site_retirada'
    status_venda = db.Column(db.String(30), default="concluida")  # 'concluida', 'pendente', 'cancelada'
    forma_pagamento = db.Column(db.String(30), nullable=False)  # 'dinheiro', 'pix', 'debito', 'credito'
    subtotal = db.Column(db.Numeric(10, 2), nullable=False)
    taxa_entrega = db.Column(db.Numeric(10, 2), default=0.00)
    valor_total = db.Column(db.Numeric(10, 2), nullable=False)
    endereco_entrega = db.Column(db.String(255), nullable=True)
    observacoes = db.Column(db.String(255), nullable=True)
    request_key = db.Column(db.String(64), unique=True, nullable=True)
    data_venda = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    cliente = db.relationship("Cliente", back_populates="vendas")
    itens = db.relationship("ItemVenda", back_populates="venda", cascade="all, delete-orphan", lazy="select")

    def to_dict(self, include_itens=True):
        data = {
            "id": self.id,
            "cliente_id": self.cliente_id,
            "cliente_nome": self.cliente.nome if self.cliente else "Cliente Balcão",
            "tipo_venda": self.tipo_venda,
            "status_venda": self.status_venda,
            "forma_pagamento": self.forma_pagamento,
            "subtotal": float(self.subtotal) if self.subtotal is not None else 0.0,
            "taxa_entrega": float(self.taxa_entrega) if self.taxa_entrega is not None else 0.0,
            "valor_total": float(self.valor_total) if self.valor_total is not None else 0.0,
            "endereco_entrega": self.endereco_entrega or "",
            "observacoes": self.observacoes or "",
            "data_venda": self.data_venda.isoformat() if self.data_venda else None,
        }
        if include_itens:
            data["itens"] = [item.to_dict() for item in self.itens]
        return data


class ItemVenda(db.Model):
    __tablename__ = "itens_venda"
    __table_args__ = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4"}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    venda_id = db.Column(db.Integer, db.ForeignKey("vendas.id", ondelete="CASCADE"), nullable=False)
    produto_id = db.Column(db.Integer, db.ForeignKey("produtos.id"), nullable=False)
    quantidade = db.Column(db.Integer, nullable=False)
    preco_unitario = db.Column(db.Numeric(10, 2), nullable=False)
    total_item = db.Column(db.Numeric(10, 2), nullable=False)

    venda = db.relationship("Venda", back_populates="itens")
    produto = db.relationship("Produto", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "venda_id": self.venda_id,
            "produto_id": self.produto_id,
            "produto_nome": self.produto.nome if self.produto else f"Produto #{self.produto_id}",
            "quantidade": self.quantidade,
            "preco_unitario": float(self.preco_unitario) if self.preco_unitario is not None else 0.0,
            "total_item": float(self.total_item) if self.total_item is not None else 0.0,
        }


class SessaoCaixa(db.Model):
    __tablename__ = "sessoes_caixa"
    __table_args__ = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4"}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    data_abertura = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    data_fechamento = db.Column(db.DateTime, nullable=True)
    saldo_inicial = db.Column(db.Numeric(10, 2), default=0.00)
    saldo_final = db.Column(db.Numeric(10, 2), nullable=True)
    status = db.Column(db.String(20), default="aberto")  # 'aberto', 'fechado'

    def to_dict(self):
        return {
            "id": self.id,
            "data_abertura": self.data_abertura.isoformat() if self.data_abertura else None,
            "data_fechamento": self.data_fechamento.isoformat() if self.data_fechamento else None,
            "saldo_inicial": float(self.saldo_inicial) if self.saldo_inicial is not None else 0.0,
            "saldo_final": float(self.saldo_final) if self.saldo_final is not None else None,
            "status": self.status,
        }

