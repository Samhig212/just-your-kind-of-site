# Back-end Flask & MySQL (InnoDB) - Willian Adega Elétrica

Este módulo fornece a API REST do back-end para o sistema PDV da Adega Elétrica, conectado ao MySQL com engine **InnoDB** e suporte a transações atômicas (ACID).

---

## 📦 Tecnologias
- **Python 3.10+**
- **Flask** & **Flask-CORS**
- **Flask-SQLAlchemy**
- **PyMySQL** & **cryptography**
- **python-dotenv**
- **MySQL 8.0** com engine `InnoDB` e charset `utf8mb4`

---

## 🚀 Como Iniciar o Servidor

1. Instale as dependências:
   ```bash
   pip install -r requirements.txt
   ```

2. Configure o arquivo `.env` (se necessário, copie de `.env.example`):
   ```env
   DB_USER=root
   DB_PASSWORD=1234
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=adega_eletrica
   ```

3. (Opcional) Popule o banco com o catálogo oficial da adega e dados iniciais:
   ```bash
   python seed.py
   ```

4. Execute o servidor:
   ```bash
   python app.py
   ```
   O servidor estará escutando em `http://localhost:5000`.

5. Execute os testes automatizados da API:
   ```bash
   python test_backend.py
   ```

---

## 🔌 Endpoints Disponíveis

- `GET /api/health`: Status do servidor e conectividade com MySQL InnoDB.
- `GET /api/produtos`: Listagem dos produtos ativos com estoque em tempo real.
- `GET /api/clientes?q=termo`: Busca de clientes por nome, telefone ou CPF (para autocomplete no PDV).
- `POST /api/clientes`: Cadastro rápido de clientes no PDV.
- `POST /api/vendas`: Registro de venda com transação atômica ACID (validação de estoque, dedução e rollback automático caso falte estoque).
- `GET /api/clientes/<id>/relatorio-mensal`: Relatório mensal de compras, total gasto e lista detalhada de pedidos do cliente.

