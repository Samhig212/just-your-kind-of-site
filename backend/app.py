import os
from datetime import datetime, date
from decimal import Decimal
from functools import wraps
from flask import Flask, request, jsonify
from flask_cors import CORS
from config import Config
from models import db, Cliente, Produto, ProdutoSugestao, Venda, ItemVenda, SessaoCaixa

def require_auth(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        expected_key = os.environ.get("ADEGA_API_KEY", getattr(Config, "ADEGA_API_KEY", "adega_sec_2026_eletrica_master_key"))
        auth_header = request.headers.get("Authorization", "").strip()
        custom_key = request.headers.get("X-Adega-Api-Key", "").strip()

        token = ""
        if auth_header.startswith("Bearer "):
            token = auth_header[7:].strip()

        if (custom_key and custom_key == expected_key) or (token and token == expected_key):
            return f(*args, **kwargs)

        return jsonify({
            "erro": "Acesso não autorizado. Apenas o sistema autenticado da Adega pode acessar estes dados."
        }), 401
    return decorated_function

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # Habilita CORS para permitir integração com o React (Vite / TanStack Start)
    CORS(
        app,
        resources={r"/*": {"origins": "*"}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization", "Accept", "X-Adega-Api-Key"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    )

    db.init_app(app)

    with app.app_context():
        # Cria todas as tabelas no MySQL se não existirem (InnoDB, utf8mb4)
        # Protegido contra falha de conexão no cold start serverless (Vercel)
        try:
            db.create_all()
        except Exception as init_err:
            print(f"[backend] Aviso ao inicializar tabelas MySQL no startup: {init_err}")

    # =========================================================================
    # ENDPOINTS DE SAÚDE E DIAGNÓSTICO
    # =========================================================================
    @app.route("/health", methods=["GET"])
    @app.route("/api/health", methods=["GET"])
    def health():
        try:
            # Testa conexão com MySQL
            db.session.execute(db.text("SELECT 1"))
            return jsonify({
                "status": "online",
                "database": "MySQL (InnoDB)",
                "timestamp": datetime.utcnow().isoformat()
            }), 200
        except Exception as e:
            return jsonify({
                "status": "erro",
                "detalhes": str(e)
            }), 500

    # =========================================================================
    # 1. GET /api/produtos: LISTAGEM DE PRODUTOS ATIVOS
    # =========================================================================
    @app.route("/produtos", methods=["GET"])
    @app.route("/api/produtos", methods=["GET"])
    def listar_produtos():
        try:
            categoria = request.args.get("categoria")
            busca = request.args.get("busca")

            query = Produto.query.filter_by(ativo=True)
            if categoria and categoria != "Todos":
                query = query.filter_by(categoria=categoria)
            if busca:
                termo = f"%{busca.strip()}%"
                query = query.filter(
                    (Produto.nome.ilike(termo)) |
                    (Produto.codigo_barras.ilike(termo)) |
                    (Produto.categoria.ilike(termo))
                )

            produtos = query.order_by(Produto.categoria, Produto.nome).all()
            return jsonify([p.to_dict() for p in produtos]), 200
        except Exception as e:
            return jsonify({"erro": "Falha ao listar produtos", "detalhes": str(e)}), 500

    def _sync_produto_sugestoes(produto_id, sugestoes_ids):
        if sugestoes_ids is None:
            return
        ids_limpos = []
        for raw_id in sugestoes_ids:
            try:
                sid = int(raw_id)
                if sid != produto_id and sid not in ids_limpos:
                    ids_limpos.append(sid)
            except (TypeError, ValueError):
                continue

        ProdutoSugestao.query.filter_by(produto_id=produto_id).delete()
        if ids_limpos:
            existentes = {
                p.id for p in Produto.query.filter(Produto.id.in_(ids_limpos)).all()
            }
            for sid in ids_limpos:
                if sid in existentes:
                    db.session.add(ProdutoSugestao(produto_id=produto_id, sugestao_produto_id=sid))

    @app.route("/produtos", methods=["POST"])
    @app.route("/api/produtos", methods=["POST"])
    @require_auth
    def criar_produto():
        try:
            dados = request.get_json() or {}
            nome = str(dados.get("nome") or dados.get("name") or "").strip()
            if not nome:
                return jsonify({"erro": "O campo 'nome' é obrigatório."}), 400

            preco_raw = dados.get("preco_venda", dados.get("price", 0))
            preco_venda = Decimal(str(preco_raw))
            if preco_venda < 0:
                return jsonify({"erro": "Preço de venda inválido."}), 400

            custo_raw = dados.get("custo_compra")
            custo_compra = Decimal(str(custo_raw)) if custo_raw not in (None, "") else None
            estoque_atual = int(dados.get("estoque_atual", dados.get("stock_quantity", 0)) or 0)
            codigo_barras = str(dados.get("codigo_barras") or "").strip() or None

            produto = Produto(
                nome=nome,
                categoria=str(dados.get("categoria") or dados.get("category") or "Geral").strip(),
                preco_venda=preco_venda,
                custo_compra=custo_compra,
                estoque_atual=estoque_atual,
                codigo_barras=codigo_barras,
                ativo=bool(dados.get("ativo", dados.get("active", True))),
                descricao=str(dados.get("descricao") or dados.get("description") or "").strip(),
                imagem_url=str(dados.get("imagem_url") or dados.get("image_url") or "").strip(),
            )
            db.session.add(produto)
            db.session.flush()

            if "sugestoes_ids" in dados and isinstance(dados["sugestoes_ids"], list):
                _sync_produto_sugestoes(produto.id, dados["sugestoes_ids"])

            db.session.commit()
            return jsonify({"mensagem": "Produto cadastrado com sucesso!", "produto": produto.to_dict()}), 201
        except Exception as e:
            db.session.rollback()
            return jsonify({"erro": "Falha ao cadastrar produto", "detalhes": str(e)}), 500

    @app.route("/produtos/<int:produto_id>", methods=["PUT"])
    @app.route("/api/produtos/<int:produto_id>", methods=["PUT"])
    @require_auth
    def atualizar_produto(produto_id):
        try:
            produto = Produto.query.get(produto_id)
            if not produto:
                return jsonify({"erro": f"Produto #{produto_id} não encontrado."}), 404

            dados = request.get_json() or {}
            if "nome" in dados or "name" in dados:
                nome = str(dados.get("nome") or dados.get("name") or "").strip()
                if nome:
                    produto.nome = nome
            if "categoria" in dados or "category" in dados:
                produto.categoria = str(dados.get("categoria") or dados.get("category") or "Geral").strip()
            if "preco_venda" in dados or "price" in dados:
                produto.preco_venda = Decimal(str(dados.get("preco_venda", dados.get("price", produto.preco_venda))))
            if "custo_compra" in dados:
                custo_raw = dados.get("custo_compra")
                produto.custo_compra = Decimal(str(custo_raw)) if custo_raw not in (None, "") else None
            if "estoque_atual" in dados or "stock_quantity" in dados:
                produto.estoque_atual = int(dados.get("estoque_atual", dados.get("stock_quantity", produto.estoque_atual)) or 0)
            if "codigo_barras" in dados:
                produto.codigo_barras = str(dados.get("codigo_barras") or "").strip() or None
            if "ativo" in dados or "active" in dados:
                produto.ativo = bool(dados.get("ativo", dados.get("active", True)))
            if "descricao" in dados or "description" in dados:
                produto.descricao = str(dados.get("descricao") or dados.get("description") or "").strip()
            if "imagem_url" in dados or "image_url" in dados:
                produto.imagem_url = str(dados.get("imagem_url") or dados.get("image_url") or "").strip()

            if "sugestoes_ids" in dados and isinstance(dados["sugestoes_ids"], list):
                _sync_produto_sugestoes(produto.id, dados["sugestoes_ids"])

            db.session.commit()
            return jsonify({"mensagem": "Produto atualizado com sucesso!", "produto": produto.to_dict()}), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"erro": "Falha ao atualizar produto", "detalhes": str(e)}), 500

    @app.route("/api/produtos/<int:produto_id>/sugestoes", methods=["GET"])
    def listar_sugestoes_produto(produto_id):
        try:
            produto = Produto.query.get(produto_id)
            if not produto:
                return jsonify({"erro": f"Produto #{produto_id} não encontrado."}), 404

            sugestoes = [
                rel.sugestao_produto
                for rel in produto.sugestoes_rel
                if rel.sugestao_produto and rel.sugestao_produto.ativo
            ]
            # Prioriza itens com estoque disponível
            sugestoes.sort(key=lambda p: (0 if (p.estoque_atual or 0) > 0 else 1, -(p.estoque_atual or 0), p.nome))
            return jsonify({
                "produto_id": produto_id,
                "sugestoes_ids": [p.id for p in sugestoes],
                "sugestoes": [p.to_dict() for p in sugestoes],
            }), 200
        except Exception as e:
            return jsonify({"erro": "Falha ao consultar sugestões do produto", "detalhes": str(e)}), 500

    @app.route("/api/produtos/<int:produto_id>/sugestoes", methods=["PUT"])
    @require_auth
    def salvar_sugestoes_produto(produto_id):
        try:
            produto = Produto.query.get(produto_id)
            if not produto:
                return jsonify({"erro": f"Produto #{produto_id} não encontrado."}), 404

            dados = request.get_json() or {}
            sugestoes_ids = dados.get("sugestoes_ids", [])
            if not isinstance(sugestoes_ids, list):
                return jsonify({"erro": "O campo 'sugestoes_ids' deve ser uma lista de IDs."}), 400

            _sync_produto_sugestoes(produto.id, sugestoes_ids)
            db.session.commit()

            return jsonify({
                "mensagem": "Sugestões atualizadas com sucesso!",
                "produto_id": produto.id,
                "sugestoes_ids": [s.sugestao_produto_id for s in produto.sugestoes_rel],
            }), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"erro": "Falha ao salvar sugestões do produto", "detalhes": str(e)}), 500

    @app.route("/api/sugestoes", methods=["GET"])
    def consultar_sugestoes_carrinho():
        try:
            raw_ids = request.args.get("produto_ids", "").strip()
            if not raw_ids:
                return jsonify([]), 200

            cart_ids = []
            for part in raw_ids.split(","):
                part = part.strip()
                if part.isdigit():
                    cart_ids.append(int(part))

            if not cart_ids:
                return jsonify([]), 200

            rels = ProdutoSugestao.query.filter(ProdutoSugestao.produto_id.in_(cart_ids)).all()
            seen = set(cart_ids)
            candidatos = []
            for rel in rels:
                p = rel.sugestao_produto
                if p and p.ativo and p.id not in seen:
                    seen.add(p.id)
                    candidatos.append(p)

            # Prioriza itens com estoque disponível
            candidatos.sort(key=lambda p: (0 if (p.estoque_atual or 0) > 0 else 1, -(p.estoque_atual or 0), p.nome))
            return jsonify([p.to_dict() for p in candidatos[:8]]), 200
        except Exception as e:
            return jsonify({"erro": "Falha ao consultar sugestões", "detalhes": str(e)}), 500

    # =========================================================================
    # 2. CLIENTES: GET (Busca/Autocomplete) e POST (Cadastro Rápido)
    # =========================================================================
    @app.route("/clientes", methods=["GET"])
    @app.route("/api/clientes", methods=["GET"])
    @require_auth
    def listar_ou_buscar_clientes():
        try:
            termo = request.args.get("q", "").strip()
            if termo:
                filtro = f"%{termo}%"
                clientes = Cliente.query.filter(
                    (Cliente.nome.ilike(filtro)) |
                    (Cliente.telefone.ilike(filtro)) |
                    (Cliente.cpf.ilike(filtro)) |
                    (Cliente.email.ilike(filtro))
                ).limit(20).all()
            else:
                clientes = Cliente.query.order_by(Cliente.id.desc()).limit(50).all()

            return jsonify([c.to_dict() for c in clientes]), 200
        except Exception as e:
            return jsonify({"erro": "Falha ao buscar clientes", "detalhes": str(e)}), 500

    @app.route("/clientes", methods=["POST"])
    @app.route("/api/clientes", methods=["POST"])
    @require_auth
    def cadastrar_cliente():
        try:
            dados = request.get_json() or {}
            nome = dados.get("nome", "").strip()

            if not nome:
                return jsonify({"erro": "O campo 'nome' é obrigatório."}), 400

            email = dados.get("email", "").strip() or None
            telefone = dados.get("telefone", "").strip() or None
            cpf = dados.get("cpf", "").strip() or None

            # Validações de unicidade
            if email and Cliente.query.filter_by(email=email).first():
                return jsonify({"erro": f"Já existe um cliente cadastrado com o e-mail '{email}'."}), 409
            if cpf and Cliente.query.filter_by(cpf=cpf).first():
                return jsonify({"erro": f"Já existe um cliente cadastrado com o CPF '{cpf}'."}), 409

            novo_cliente = Cliente(
                nome=nome,
                email=email,
                telefone=telefone,
                cpf=cpf,
                criado_em=datetime.utcnow()
            )
            db.session.add(novo_cliente)
            db.session.commit()

            return jsonify({
                "mensagem": "Cliente cadastrado com sucesso!",
                "cliente": novo_cliente.to_dict()
            }), 201
        except Exception as e:
            db.session.rollback()
            return jsonify({"erro": "Falha ao cadastrar cliente", "detalhes": str(e)}), 500

    # =========================================================================
    # 3. POST /api/vendas: TRANSAÇÃO ATÔMICA ACID (COM BAIXA DE ESTOQUE)
    # =========================================================================
    @app.route("/vendas", methods=["POST"])
    @app.route("/api/vendas", methods=["POST"])
    @require_auth
    def registrar_venda():
        """
        Payload esperado:
        {
            "cliente_id": 1, // ou null para venda anônima
            "tipo_venda": "balcao_pdv", // 'balcao_pdv' ou 'site_retirada'
            "forma_pagamento": "pix", // 'dinheiro', 'pix', 'debito', 'credito'
            "subtotal": 50.00,
            "taxa_entrega": 0.00,
            "total": 50.00,
            "itens": [
                { "produto_id": 10, "quantidade": 2, "preco_unitario": 25.00 }
            ]
        }
        """
        dados = request.get_json() or {}
        itens_dados = dados.get("itens", [])

        if not itens_dados or len(itens_dados) == 0:
            return jsonify({"erro": "A venda deve conter pelo menos 1 item."}), 400

        forma_pagamento = dados.get("forma_pagamento", "dinheiro")
        tipo_venda = dados.get("tipo_venda", "balcao_pdv")
        cliente_id = dados.get("cliente_id")

        if cliente_id:
            cliente = Cliente.query.get(cliente_id)
            if not cliente:
                cliente_id = None  # Evita erro de integridade se id não existir

        try:
            subtotal = Decimal(str(dados.get("subtotal", 0)))
            taxa_entrega = Decimal(str(dados.get("taxa_entrega", 0)))
            total = Decimal(str(dados.get("total", subtotal + taxa_entrega)))
        except Exception:
            return jsonify({"erro": "Valores numéricos de subtotal ou total inválidos."}), 400

        # Início da Transação Atômica ACID
        try:
            nova_venda = Venda(
                cliente_id=cliente_id,
                tipo_venda=tipo_venda,
                status_venda="concluida",
                forma_pagamento=forma_pagamento,
                subtotal=subtotal,
                taxa_entrega=taxa_entrega,
                valor_total=total,
                data_venda=datetime.utcnow()
            )
            db.session.add(nova_venda)
            db.session.flush()  # Obtém nova_venda.id sem efetivar commit

            total_itens_calculado = Decimal("0.00")

            # Validação rigorosa de estoque para cada item
            for item in itens_dados:
                p_id = item.get("produto_id")
                qtd = int(item.get("quantidade", 0))

                if qtd <= 0:
                    db.session.rollback()
                    return jsonify({"erro": f"Quantidade inválida para o produto ID {p_id}."}), 400

                # Busca produto com bloqueio de linha se suportado (lock for update)
                produto = Produto.query.filter_by(id=p_id).with_for_update().first()
                if not produto:
                    db.session.rollback()
                    return jsonify({"erro": f"Produto com ID {p_id} não encontrado."}), 404

                # REGRA CRÍTICA: Se faltar estoque em algum item -> Rollback imediato e 400
                if produto.estoque_atual < qtd:
                    db.session.rollback()
                    return jsonify({
                        "erro": "Estoque insuficiente para conclusão da venda.",
                        "produto": produto.nome,
                        "produto_id": produto.id,
                        "disponivel": produto.estoque_atual,
                        "solicitado": qtd
                    }), 400

                # Deduz estoque atual
                produto.estoque_atual -= qtd

                preco_unitario = Decimal(str(item.get("preco_unitario", produto.preco_venda)))
                total_item = preco_unitario * qtd
                total_itens_calculado += total_item

                item_venda = ItemVenda(
                    venda_id=nova_venda.id,
                    produto_id=produto.id,
                    quantidade=qtd,
                    preco_unitario=preco_unitario,
                    total_item=total_item
                )
                db.session.add(item_venda)

            # Se subtotal enviado for 0 ou divergente, sincroniza com cálculo dos itens
            if nova_venda.subtotal == 0:
                nova_venda.subtotal = total_itens_calculado
                nova_venda.valor_total = total_itens_calculado + nova_venda.taxa_entrega

            # Commit de toda a transação ACID
            db.session.commit()

            return jsonify({
                "mensagem": "Venda realizada e registrada com sucesso!",
                "venda_id": nova_venda.id,
                "valor_total": float(nova_venda.valor_total),
                "itens_qtd": len(itens_dados),
                "venda": nova_venda.to_dict()
            }), 201

        except Exception as e:
            db.session.rollback()
            return jsonify({
                "erro": "Erro durante a transação de venda. Rollback executado.",
                "detalhes": str(e)
            }), 500

    # =========================================================================
    # 4. GET /api/clientes/<id>/relatorio-mensal: RELATÓRIO MENSAL POR CLIENTE
    # =========================================================================
    @app.route("/api/clientes/<int:cliente_id>/relatorio-mensal", methods=["GET"])
    @require_auth
    def relatorio_mensal_cliente(cliente_id):
        try:
            cliente = Cliente.query.get(cliente_id)
            if not cliente:
                return jsonify({"erro": f"Cliente #{cliente_id} não encontrado."}), 404

            # Mês e ano correntes como padrão (ou informados via query param)
            hoje = date.today()
            mes = int(request.args.get("mes", hoje.month))
            ano = int(request.args.get("ano", hoje.year))

            # Filtra todas as vendas concluídas do cliente no mês e ano especificados
            vendas = Venda.query.filter(
                Venda.cliente_id == cliente_id,
                Venda.status_venda == "concluida",
                db.extract("month", Venda.data_venda) == mes,
                db.extract("year", Venda.data_venda) == ano
            ).order_by(Venda.data_venda.desc()).all()

            total_gasto = sum(float(v.valor_total) for v in vendas)
            quantidade_pedidos = len(vendas)

            pedidos_detalhados = [v.to_dict(include_itens=True) for v in vendas]

            return jsonify({
                "cliente": cliente.to_dict(),
                "mes": mes,
                "ano": ano,
                "total_gasto": round(total_gasto, 2),
                "total_gasto_formatado": f"R$ {total_gasto:,.2f}".replace(",", "X").replace(".", ",").replace("X", "."),
                "quantidade_pedidos": quantidade_pedidos,
                "pedidos": pedidos_detalhados
            }), 200

        except Exception as e:
            return jsonify({
                "erro": "Falha ao gerar relatório mensal do cliente",
                "detalhes": str(e)
            }), 500

    # =========================================================================
    # ENDPOINTS ADICIONAIS: HISTÓRICO DE VENDAS DO DIA E SESSÕES DE CAIXA
    # =========================================================================
    @app.route("/vendas", methods=["GET"])
    @app.route("/api/vendas", methods=["GET"])
    @require_auth
    def listar_vendas():
        try:
            limite = int(request.args.get("limit", 100))
            data_filtro = request.args.get("data")  # 'YYYY-MM-DD'

            query = Venda.query
            if data_filtro:
                dt = datetime.strptime(data_filtro, "%Y-%m-%d").date()
                query = query.filter(db.func.date(Venda.data_venda) == dt)

            vendas = query.order_by(Venda.data_venda.desc()).limit(limite).all()
            return jsonify([v.to_dict(include_itens=True) for v in vendas]), 200
        except Exception as e:
            return jsonify({"erro": "Falha ao listar vendas", "detalhes": str(e)}), 500

    @app.route("/api/sessoes-caixa", methods=["GET", "POST"])
    @require_auth
    def sessoes_caixa():
        if request.method == "GET":
            sessoes = SessaoCaixa.query.order_by(SessaoCaixa.id.desc()).limit(10).all()
            return jsonify([s.to_dict() for s in sessoes]), 200
        else:
            dados = request.get_json() or {}
            saldo_inicial = Decimal(str(dados.get("saldo_inicial", 0)))
            sessao = SessaoCaixa(
                saldo_inicial=saldo_inicial,
                status="aberto",
                data_abertura=datetime.utcnow()
            )
            db.session.add(sessao)
            db.session.commit()
            return jsonify(sessao.to_dict()), 201

    @app.route("/produtos/<int:produto_id>", methods=["DELETE"])
    @app.route("/api/produtos/<int:produto_id>", methods=["DELETE"])
    @require_auth
    def remover_produto(produto_id):
        try:
            produto = Produto.query.get(produto_id)
            if not produto:
                return jsonify({"erro": f"Produto ID {produto_id} não encontrado."}), 404
            ProdutoSugestao.query.filter(
                (ProdutoSugestao.produto_id == produto_id) |
                (ProdutoSugestao.sugestao_produto_id == produto_id)
            ).delete(synchronize_session=False)
            produto.ativo = False
            db.session.commit()
            return jsonify({"ok": True, "id": produto_id}), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"erro": "Falha ao excluir produto", "detalhes": str(e)}), 500

    @app.route("/caixa/atual", methods=["GET"])
    @app.route("/api/caixa/atual", methods=["GET"])
    @require_auth
    def caixa_atual():
        try:
            sessao = (
                SessaoCaixa.query
                .filter_by(status="aberto")
                .order_by(SessaoCaixa.id.desc())
                .first()
            )
            if not sessao:
                return jsonify({"aberto": False, "sessao": None}), 200
            return jsonify({"aberto": True, "sessao": sessao.to_dict()}), 200
        except Exception as e:
            return jsonify({"erro": "Falha ao consultar caixa atual", "detalhes": str(e)}), 500

    @app.route("/caixa/abrir", methods=["POST"])
    @app.route("/api/caixa/abrir", methods=["POST"])
    @require_auth
    def abrir_caixa():
        try:
            aberta = SessaoCaixa.query.filter_by(status="aberto").first()
            if aberta:
                return jsonify({"erro": "Já existe uma sessão de caixa aberta.", "sessao": aberta.to_dict()}), 409
            dados = request.get_json() or {}
            saldo_inicial = Decimal(str(dados.get("saldo_inicial", 0)))
            sessao = SessaoCaixa(
                saldo_inicial=saldo_inicial,
                status="aberto",
                data_abertura=datetime.utcnow()
            )
            db.session.add(sessao)
            db.session.commit()
            return jsonify(sessao.to_dict()), 201
        except Exception as e:
            db.session.rollback()
            return jsonify({"erro": "Falha ao abrir caixa", "detalhes": str(e)}), 500

    @app.route("/caixa/fechar", methods=["POST"])
    @app.route("/api/caixa/fechar", methods=["POST"])
    @require_auth
    def fechar_caixa():
        try:
            sessao = (
                SessaoCaixa.query
                .filter_by(status="aberto")
                .order_by(SessaoCaixa.id.desc())
                .first()
            )
            if not sessao:
                return jsonify({"erro": "Nenhuma sessão de caixa aberta no momento."}), 404
            dados = request.get_json() or {}
            if "saldo_final" in dados and dados["saldo_final"] is not None:
                sessao.saldo_final = Decimal(str(dados["saldo_final"]))
            sessao.status = "fechado"
            sessao.data_fechamento = datetime.utcnow()
            db.session.commit()
            return jsonify(sessao.to_dict()), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"erro": "Falha ao fechar caixa", "detalhes": str(e)}), 500

    return app

app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"⚡ Servidor Flask da Adega Elétrica rodando em http://localhost:{port}")
    app.run(host="0.0.0.0", port=port, debug=True)

