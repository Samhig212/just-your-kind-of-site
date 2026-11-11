import urllib.request
import json
from decimal import Decimal
from app import app
from models import db, Produto, Cliente, SessaoCaixa

def seed_database():
    with app.app_context():
        db.create_all()

        # 1. Popula produtos da Adega se tabela estiver vazia
        count_produtos = Produto.query.count()
        if count_produtos == 0:
            print("Populando produtos no MySQL a partir do catálogo oficial...")
            try:
                # Tenta puxar os 56 produtos oficiais do Supabase
                url = 'https://jdypqkwwazvznzbkfwud.supabase.co/rest/v1/products?select=id,name,description,price,category,stock_quantity,image_path&active=eq.true&category=neq.__FRETE__&order=sort_order'
                req = urllib.request.Request(url, headers={'apikey': 'sb_publishable_bZAjpEA2d0RENegtqtCs3g_U2yf-N-U'})
                with urllib.request.urlopen(req, timeout=5) as resp:
                    produtos_supabase = json.loads(resp.read().decode())
                
                for idx, p in enumerate(produtos_supabase, 1):
                    # Se estoque for 0, garante um estoque operacional positivo para o PDV poder vender
                    estoque = p.get('stock_quantity')
                    if estoque is None or estoque <= 0:
                        estoque = 50

                    prod = Produto(
                        nome=p.get('name') or f"Produto #{idx}",
                        categoria=p.get('category') or "Geral",
                        preco_venda=Decimal(str(p.get('price') or 10.0)),
                        custo_compra=Decimal(str(round(float(p.get('price') or 10.0) * 0.6, 2))),
                        estoque_atual=estoque,
                        estoque_minimo=5,
                        codigo_barras=f"789{idx:09d}",
                        ativo=True,
                        descricao=p.get('description') or "",
                        imagem_url=p.get('image_path') or ""
                    )
                    db.session.add(prod)
                
                db.session.commit()
                print(f"✅ {len(produtos_supabase)} produtos oficiais cadastrados com sucesso!")
            except Exception as e:
                print(f"Aviso ao buscar catálogo remoto: {e}. Inserindo produtos essenciais locais...")
                db.session.rollback()
                produtos_padrao = [
                    ("Brahma Duplo Malte 269ml", "CERVEJAS UNIDADE", 4.00, 120, "269ml lata"),
                    ("Skol 269ml Caixa c/ 15", "CAIXAS DE CERVEJAS GELADAS", 45.00, 40, "Caixa c/ 15 latas"),
                    ("Heineken 330ml Long Neck", "CERVEJAS UNIDADE", 8.50, 80, "Long neck gelada"),
                    ("Whisky Red Label 1L", "WHISKY", 95.00, 25, "Garrafa 1 Litro"),
                    ("Whisky Chivas Regal 1L", "WHISKY", 145.00, 15, "12 Anos 1L"),
                    ("Vodka Smirnoff 998ml", "DESTILADOS", 42.00, 30, "Garrafa tradicional"),
                    ("Gin Tanqueray 750ml", "DESTILADOS", 110.00, 20, "London Dry Gin"),
                    ("Energético Red Bull 250ml", "ENERGÉTICOS", 9.50, 100, "Lata tradicional"),
                    ("Energético Monster 473ml", "ENERGÉTICOS", 10.00, 60, "Lata 473ml"),
                    ("Gelo Filtrado 5kg", "GELO", 15.00, 50, "Saco 5kg em cubos"),
                    ("Carvão Vegetal 2.5kg", "ACESSÓRIOS", 18.00, 30, "Saco 2.5kg"),
                    ("Amendoim Japonês Dori", "PETISCOS", 6.00, 50, "Pacote 150g"),
                ]
                for idx, (nome, cat, preco, est, desc) in enumerate(produtos_padrao, 1):
                    prod = Produto(
                        nome=nome,
                        categoria=cat,
                        preco_venda=Decimal(str(preco)),
                        custo_compra=Decimal(str(round(preco * 0.6, 2))),
                        estoque_atual=est,
                        estoque_minimo=5,
                        codigo_barras=f"78900000{idx:04d}",
                        ativo=True,
                        descricao=desc
                    )
                    db.session.add(prod)
                db.session.commit()
                print("✅ Produtos padrão inseridos no MySQL!")
        else:
            print(f"ℹ️ Banco de dados já contém {count_produtos} produtos.")

        # 2. Popula clientes de exemplo se tabela estiver vazia
        if Cliente.query.count() == 0:
            clientes_exemplo = [
                Cliente(nome="Samuel Higino", email="samuel@adega.com", telefone="(11) 93375-1995", cpf="123.456.789-00"),
                Cliente(nome="Willian Santos", email="willian@adega.com", telefone="(11) 98765-4321", cpf="987.654.321-11"),
                Cliente(nome="Maria Oliveira", email="maria@gmail.com", telefone="(11) 97777-8888", cpf="222.333.444-55"),
                Cliente(nome="Lucas Ferreira", email="lucas@outlook.com", telefone="(11) 96666-5555", cpf="333.444.555-66"),
            ]
            db.session.add_all(clientes_exemplo)
            db.session.commit()
            print("✅ Clientes de exemplo cadastrados no MySQL!")

        # 3. Sessão de caixa ativa
        if SessaoCaixa.query.count() == 0:
            caixa = SessaoCaixa(
                saldo_inicial=Decimal("150.00"),
                status="aberto"
            )
            db.session.add(caixa)
            db.session.commit()
            print("✅ Caixa inicial aberto!")

        print("\n🎉 Banco de dados MySQL inicializado e pronto para uso!")

if __name__ == "__main__":
    seed_database()

