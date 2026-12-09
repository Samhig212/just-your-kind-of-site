/**
 * Serviço centralizado de dados da Adega Elétrica.
 * Modo 100% Front-end / Offline-first via localStorage (storageService.ts),
 * sem chamadas externas a localhost:5000 que causem erro na Vercel.
 * Estrutura pronta para reconectar Supabase/API no futuro.
 */

import {
  getLocalProdutos,
  upsertLocalProduto,
  deleteLocalProduto,
  saveLocalSugestoes,
  getLocalSugestoesDoProduto,
  getLocalSugestoesParaCarrinho,
  getLocalClientes,
  createLocalCliente,
  getLocalVendas,
  createLocalVenda,
  getLocalRelatorioMensalCliente,
  getLocalCaixaAtual,
  abrirLocalCaixa,
  fecharLocalCaixa,
} from "./storageService";

export interface ProdutoBackend {
  id: number;
  nome: string;
  categoria?: string;
  preco_venda: number;
  custo_compra?: number | null;
  estoque_atual: number;
  estoque_minimo?: number;
  codigo_barras?: string | null;
  ativo: boolean;
  descricao?: string;
  imagem_url?: string;
  sugestoes_ids?: number[];
  // Aliases de compatibilidade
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

export interface VendaItemPayload {
  produto_id: number;
  quantidade: number;
  preco_unitario?: number;
}

export interface VendaPayload {
  cliente_id?: number | null;
  tipo_venda?: "balcao_pdv" | "site_retirada";
  forma_pagamento: string;
  subtotal?: number;
  taxa_entrega?: number;
  total?: number;
  itens: VendaItemPayload[];
}

export interface VendaResponse {
  mensagem: string;
  venda_id: number;
  valor_total: number;
  venda: any;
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

export interface SessaoCaixaBackend {
  id: number;
  data_abertura: string;
  data_fechamento?: string | null;
  saldo_inicial: number;
  saldo_final?: number | null;
  status: "aberto" | "fechado";
}

export async function getProdutos(params?: {
  categoria?: string;
  busca?: string;
}): Promise<ProdutoBackend[]> {
  return getLocalProdutos(params);
}

export async function getClientes(busca?: string): Promise<ClienteBackend[]> {
  return getLocalClientes(busca);
}

export async function createCliente(payload: {
  nome: string;
  email?: string;
  telefone?: string;
  cpf?: string;
}): Promise<{ mensagem: string; cliente: ClienteBackend }> {
  return createLocalCliente(payload);
}

export async function createVenda(payload: VendaPayload): Promise<VendaResponse> {
  return createLocalVenda(payload);
}

export async function getRelatorioMensalCliente(
  clienteId: number,
  mes?: number,
  ano?: number,
): Promise<RelatorioMensalCliente> {
  return getLocalRelatorioMensalCliente(clienteId, mes, ano);
}

export async function getVendas(dataFiltro?: string): Promise<any[]> {
  return getLocalVendas(dataFiltro);
}

export async function checkBackendHealth(): Promise<{ status: string; database: string }> {
  return { status: "online", database: "LocalStorage (Offline-First)" };
}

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
  return upsertLocalProduto(payload);
}

export async function saveProdutoSugestoes(
  produtoId: number,
  sugestoesIds: number[],
): Promise<{ mensagem: string; produto_id: number; sugestoes_ids: number[] }> {
  return saveLocalSugestoes(produtoId, sugestoesIds);
}

export async function getProdutoSugestoes(
  produtoId: number,
): Promise<{ produto_id: number; sugestoes_ids: number[]; sugestoes: ProdutoBackend[] }> {
  return getLocalSugestoesDoProduto(produtoId);
}

export async function getSugestoesParaCarrinho(produtoIds: number[]): Promise<ProdutoBackend[]> {
  return getLocalSugestoesParaCarrinho(produtoIds);
}

export async function deleteProdutoBackend(produtoId: number): Promise<{ ok: boolean; id: number }> {
  return deleteLocalProduto(produtoId);
}

export async function getCaixaAtual(): Promise<{ aberto: boolean; sessao: SessaoCaixaBackend | null }> {
  return getLocalCaixaAtual();
}

export async function abrirCaixa(saldoInicial: number = 0): Promise<SessaoCaixaBackend> {
  return abrirLocalCaixa(saldoInicial);
}

export async function fecharCaixa(saldoFinal?: number): Promise<SessaoCaixaBackend> {
  return fecharLocalCaixa(saldoFinal);
}
