/**
 * Serviço de API Centralizado para comunicação do Front-end (React/Vite)
 * com o Back-end Flask e Banco de Dados MySQL (InnoDB).
 */

import { getProductPhoto } from "@/lib/product-photos";

const getBaseUrl = (): string => {
  // Lê VITE_API_URL configurado no .env (padrão: http://localhost:5000)
  const metaEnv = import.meta.env as Record<string, string | undefined>;
  const envUrl = metaEnv["VITE_API_URL"];
  if (envUrl && typeof envUrl === "string") {
    return envUrl.replace(/\/+$/, "");
  }
  return "http://localhost:5000";
};

export const API_BASE_URL = getBaseUrl();

export interface ProdutoBackend {
  id: number;
  nome: string;
  categoria?: string;
  preco_venda: number;
  custo_compra?: number | null;
  estoque_atual: number;
  estoque_minimo?: number;
  codigo_barras?: string | null;
  ativo?: boolean;
  descricao?: string;
  imagem_url?: string;
  sugestoes_ids?: number[];
  // Campos de compatibilidade com o front-end existente
  name?: string;
  category?: string;
  price?: number;
  stock_quantity?: number;
  description?: string;
  image_url?: string;
}

export interface ClienteBackend {
  id: number;
  nome: string;
  email?: string | null;
  telefone?: string | null;
  cpf?: string | null;
  criado_em?: string;
}

export interface ItemVendaPayload {
  produto_id: number;
  quantidade: number;
  preco_unitario: number;
}

export interface VendaPayload {
  cliente_id?: number | null;
  tipo_venda?: "balcao_pdv" | "site_retirada" | string;
  forma_pagamento: "dinheiro" | "pix" | "debito" | "credito" | string;
  subtotal: number;
  taxa_entrega?: number;
  total: number;
  itens: ItemVendaPayload[];
}

export interface VendaResponse {
  mensagem: string;
  venda_id: number;
  valor_total: number;
  itens_qtd: number;
  venda: {
    id: number;
    cliente_id: number | null;
    cliente_nome: string;
    tipo_venda: string;
    status_venda: string;
    forma_pagamento: string;
    subtotal: number;
    taxa_entrega: number;
    valor_total: number;
    data_venda: string;
    itens: Array<{
      id: number;
      produto_id: number;
      produto_nome: string;
      quantidade: number;
      preco_unitario: number;
      total_item: number;
    }>;
  };
}

export interface RelatorioMensalCliente {
  cliente: ClienteBackend;
  mes: number;
  ano: number;
  total_gasto: number;
  total_gasto_formatado: string;
  quantidade_pedidos: number;
  pedidos: Array<{
    id: number;
    data_venda: string;
    forma_pagamento: string;
    tipo_venda: string;
    subtotal: number;
    taxa_entrega: number;
    valor_total: number;
    itens: Array<{
      id: number;
      produto_id: number;
      produto_nome: string;
      quantidade: number;
      preco_unitario: number;
      total_item: number;
    }>;
  }>;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
  const isPublicEndpoint =
    endpoint.startsWith("/api/produtos") && (!options.method || options.method === "GET") ||
    endpoint.startsWith("/api/sugestoes") ||
    endpoint.startsWith("/api/health");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  // Somente envia credenciais em rotas administrativas (nunca expõe chave fixa no código do cliente)
  if (!isPublicEndpoint) {
    const metaEnv = import.meta.env as Record<string, string | undefined>;
    const apiKey = metaEnv["VITE_ADEGA_API_KEY"];
    if (apiKey) {
      headers["X-Adega-Api-Key"] = apiKey;
    }
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        headers["Authorization"] = `Bearer ${data.session.access_token}`;
      }
    } catch {
      // Ignora se não houver sessão ativa
    }
  }

  try {
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const msg = data?.erro || data?.message || `Erro HTTP ${res.status}: ${res.statusText}`;
      const err = new Error(msg);
      (err as any).data = data;
      (err as any).status = res.status;
      throw err;
    }

    return data as T;
  } catch (err: any) {
    if (err.message?.includes("Failed to fetch") || err.message?.includes("NetworkError")) {
      throw new Error(
        `Não foi possível conectar ao back-end Flask (${API_BASE_URL}). Verifique se o servidor Python está rodando na porta 5000.`
      );
    }
    throw err;
  }
}

/**
 * 1. GET /api/produtos: Retorna produtos ativos do MySQL
 */
export async function getProdutos(params?: { categoria?: string; busca?: string }): Promise<ProdutoBackend[]> {
  const query = new URLSearchParams();
  if (params?.categoria && params.categoria !== "Todos") {
    query.set("categoria", params.categoria);
  }
  if (params?.busca) {
    query.set("busca", params.busca);
  }
  const qs = query.toString();
  const list = await request<ProdutoBackend[]>(`/api/produtos${qs ? `?${qs}` : ""}`);
  return (list ?? []).map((p) => {
    const photo = getProductPhoto({
      name: p.nome || p.name || "",
      description: p.descricao || p.description || null,
      image_url: p.imagem_url || p.image_url || null,
    });
    return {
      ...p,
      image_url: photo || p.image_url || p.imagem_url || "",
      imagem_url: photo || p.imagem_url || p.image_url || "",
    };
  });
}

/**
 * 2. GET /api/clientes: Busca clientes por nome, telefone ou CPF (autocomplete)
 */
export async function getClientes(termo?: string): Promise<ClienteBackend[]> {
  const qs = termo ? `?q=${encodeURIComponent(termo)}` : "";
  return request<ClienteBackend[]>(`/api/clientes${qs}`);
}

/**
 * 2. POST /api/clientes: Cadastro rápido de novo cliente
 */
export async function createCliente(payload: {
  nome: string;
  email?: string;
  telefone?: string;
  cpf?: string;
}): Promise<{ mensagem: string; cliente: ClienteBackend }> {
  return request<{ mensagem: string; cliente: ClienteBackend }>("/api/clientes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * 3. POST /api/vendas: Transação Atômica ACID com baixa de estoque
 */
export async function createVenda(payload: VendaPayload): Promise<VendaResponse> {
  return request<VendaResponse>("/api/vendas", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * 4. GET /api/clientes/<id>/relatorio-mensal: Relatório mensal detalhado do cliente
 */
export async function getRelatorioMensalCliente(
  clienteId: number,
  mes?: number,
  ano?: number
): Promise<RelatorioMensalCliente> {
  const query = new URLSearchParams();
  if (mes) query.set("mes", mes.toString());
  if (ano) query.set("ano", ano.toString());
  const qs = query.toString();
  return request<RelatorioMensalCliente>(`/api/clientes/${clienteId}/relatorio-mensal${qs ? `?${qs}` : ""}`);
}

/**
 * GET /api/vendas: Histórico recente de vendas do PDV
 */
export async function getVendas(dataFiltro?: string): Promise<any[]> {
  const qs = dataFiltro ? `?data=${encodeURIComponent(dataFiltro)}` : "";
  return request<any[]>(`/api/vendas${qs}`);
}

/**
 * GET /api/health: Verificação de status do servidor e conexão MySQL
 */
export async function checkBackendHealth(): Promise<{ status: string; database: string }> {
  return request<{ status: string; database: string }>("/api/health");
}

/**
 * POST /api/produtos e PUT /api/produtos/<id>: Cria ou atualiza produto (com sugestões vinculadas)
 */
export async function upsertProdutoBackend(payload: {
  id?: number;
  nome: string;
  categoria?: string;
  preco_venda: number;
  custo_compra?: number | null;
  estoque_atual?: number;
  codigo_barras?: string | null;
  ativo?: boolean;
  descricao?: string;
  imagem_url?: string;
  sugestoes_ids?: number[];
}): Promise<{ mensagem: string; produto: ProdutoBackend }> {
  if (payload.id) {
    return request<{ mensagem: string; produto: ProdutoBackend }>(`/api/produtos/${payload.id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  }
  return request<{ mensagem: string; produto: ProdutoBackend }>("/api/produtos", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * PUT /api/produtos/<id>/sugestoes: Salva os IDs de produtos sugeridos para um item
 */
export async function saveProdutoSugestoes(
  produtoId: number,
  sugestoesIds: number[]
): Promise<{ mensagem: string; produto_id: number; sugestoes_ids: number[] }> {
  return request<{ mensagem: string; produto_id: number; sugestoes_ids: number[] }>(
    `/api/produtos/${produtoId}/sugestoes`,
    {
      method: "PUT",
      body: JSON.stringify({ sugestoes_ids: sugestoesIds }),
    }
  );
}

/**
 * GET /api/produtos/<id>/sugestoes: Consulta os produtos sugeridos de um item
 */
export async function getProdutoSugestoes(
  produtoId: number
): Promise<{ produto_id: number; sugestoes_ids: number[]; sugestoes: ProdutoBackend[] }> {
  return request<{ produto_id: number; sugestoes_ids: number[]; sugestoes: ProdutoBackend[] }>(
    `/api/produtos/${produtoId}/sugestoes`
  );
}

/**
 * GET /api/sugestoes?produto_ids=...: Consulta sugestões consolidadas para os itens do carrinho/comanda
 */
export async function getSugestoesParaCarrinho(produtoIds: number[]): Promise<ProdutoBackend[]> {
  if (!produtoIds.length) return [];
  const qs = encodeURIComponent(produtoIds.join(","));
  return request<ProdutoBackend[]>(`/api/sugestoes?produto_ids=${qs}`);
}

/**
 * DELETE /api/produtos/<id>: Remove (desativa) um produto no MySQL
 */
export async function deleteProdutoBackend(produtoId: number): Promise<{ ok: boolean; id: number }> {
  return request<{ ok: boolean; id: number }>(`/api/produtos/${produtoId}`, {
    method: "DELETE",
  });
}

export interface SessaoCaixaBackend {
  id: number;
  data_abertura: string;
  data_fechamento?: string | null;
  saldo_inicial: number;
  saldo_final?: number | null;
  status: "aberto" | "fechado";
}

/**
 * GET /api/caixa/atual: Retorna a sessão de caixa aberta atualmente
 */
export async function getCaixaAtual(): Promise<{ aberto: boolean; sessao: SessaoCaixaBackend | null }> {
  return request<{ aberto: boolean; sessao: SessaoCaixaBackend | null }>("/api/caixa/atual");
}

/**
 * POST /api/caixa/abrir: Abre uma nova sessão de caixa
 */
export async function abrirCaixa(saldoInicial: number = 0): Promise<SessaoCaixaBackend> {
  return request<SessaoCaixaBackend>("/api/caixa/abrir", {
    method: "POST",
    body: JSON.stringify({ saldo_inicial: saldoInicial }),
  });
}

/**
 * POST /api/caixa/fechar: Fecha a sessão de caixa atual
 */
export async function fecharCaixa(saldoFinal?: number): Promise<SessaoCaixaBackend> {
  return request<SessaoCaixaBackend>("/api/caixa/fechar", {
    method: "POST",
    body: JSON.stringify(saldoFinal !== undefined ? { saldo_final: saldoFinal } : {}),
  });
}

