from app import app
import time

client = app.test_client()
auth_headers = {"X-Adega-Api-Key": "adega_sec_2026_eletrica_master_key"}

print("--- 1. Testing GET /api/health (Público) ---")
r = client.get("/api/health")
print(r.status_code, r.get_json())
assert r.status_code == 200

print("\n--- 2. Testing GET /api/produtos (Público) ---")
r = client.get("/api/produtos")
produtos = r.get_json()
print(f"Status: {r.status_code}, Total produtos: {len(produtos)}")
assert r.status_code == 200 and len(produtos) > 0

print("\n--- 3. Testing SEGURANÇA: Bloqueio sem autenticação ---")
r_unauth = client.get("/api/clientes")
print(f"Tentativa não autorizada em /api/clientes -> Status: {r_unauth.status_code}")
assert r_unauth.status_code == 401

r_unauth_vendas = client.get("/api/vendas")
print(f"Tentativa não autorizada em /api/vendas -> Status: {r_unauth_vendas.status_code}")
assert r_unauth_vendas.status_code == 401

print("\n--- 4. Testing GET /api/clientes (Com Chave da Adega) ---")
r = client.get("/api/clientes?q=Samuel", headers=auth_headers)
clientes = r.get_json()
print(f"Status: {r.status_code}, Clientes encontrados: {len(clientes)}")
assert r.status_code == 200 and len(clientes) > 0
cliente_id = clientes[0]["id"]

print("\n--- 5. Testing POST /api/clientes (Com Chave da Adega) ---")
ts = int(time.time())
r = client.post("/api/clientes", json={
    "nome": f"Cliente Teste {ts}",
    "email": f"teste_{ts}@adega.com",
    "telefone": f"(11) 9{ts % 100000000:08d}"
}, headers=auth_headers)
print(r.status_code, r.get_json())
assert r.status_code == 201
novo_cliente_id = r.get_json()["cliente"]["id"]

print("\n--- 6. Testing POST /api/vendas (Sucesso e Baixa de Estoque) ---")
p1 = produtos[0]
p1_id = p1["id"]
estoque_antes = p1["estoque_atual"]

payload_venda = {
    "cliente_id": novo_cliente_id,
    "tipo_venda": "balcao_pdv",
    "forma_pagamento": "pix",
    "subtotal": p1["preco_venda"] * 2,
    "taxa_entrega": 0.0,
    "total": p1["preco_venda"] * 2,
    "itens": [
        {"produto_id": p1_id, "quantidade": 2, "preco_unitario": p1["preco_venda"]}
    ]
}
r = client.post("/api/vendas", json=payload_venda, headers=auth_headers)
print(r.status_code, r.get_json())
assert r.status_code == 201

# Verifica estoque após a venda
r_p = client.get("/api/produtos")
p1_depois = next(p for p in r_p.get_json() if p["id"] == p1_id)
assert p1_depois["estoque_atual"] == estoque_antes - 2

print("\n--- 7. Testing POST /api/vendas (Rollback por Estoque Insuficiente) ---")
payload_venda_erro = {
    "cliente_id": novo_cliente_id,
    "tipo_venda": "balcao_pdv",
    "forma_pagamento": "dinheiro",
    "subtotal": 9999,
    "itens": [
        {"produto_id": p1_id, "quantidade": 999999, "preco_unitario": p1["preco_venda"]}
    ]
}
r_err = client.post("/api/vendas", json=payload_venda_erro, headers=auth_headers)
print(r_err.status_code, r_err.get_json())
assert r_err.status_code == 400

print("\n--- 8. Testing GET /api/clientes/<id>/relatorio-mensal ---")
r_rel = client.get(f"/api/clientes/{novo_cliente_id}/relatorio-mensal", headers=auth_headers)
relatorio = r_rel.get_json()
print(f"Status: {r_rel.status_code}")
assert r_rel.status_code == 200 and relatorio["quantidade_pedidos"] >= 1

print("\n🎉 TODOS OS TESTES DE SEGURANÇA E NEGÓCIO DO BACKEND PASSARAM COM SUCESSO!")
