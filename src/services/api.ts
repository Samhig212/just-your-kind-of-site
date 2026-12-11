/**
 * Serviço centralizado da Adega Elétrica conectado diretamente ao Supabase
 * respeitando rigorosamente o schema `public`, políticas RLS e a RPC `criar_pedido_site`.
 */

import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { getProductPhoto } from "@/lib/product-photos";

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

export interface TaxaEntregaBackend {
  id: number;
  regiao: string;
  valor: number;
  ativo: boolean;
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
  tipo_venda?: "balcao_pdv" | "site_retirada" | "site_entrega";
  forma_pagamento: string;
  subtotal?: number;
  taxa_entrega?: number;
  total?: number;
  endereco_entrega?: string | null;
  observacoes?: string | null;
  request_key?: string | null;
  itens: VendaItemPayload[];
}

export interface VendaResponse {
  mensagem: string;
  venda_id: number;
  valor_total: number;
  venda: any;
}

export interface PedidoSitePayload {
  itens: Array<{ produto_id: number; quantidade: number }>;
  forma_pagamento: "pix" | "dinheiro";
  request_key: string;
  regiao_entrega?: string | null;
  endereco_entrega?: string | null;
  observacoes?: string | null;
}

export interface PedidoSiteResponse {
  venda_id: number;
  subtotal?: number | undefined;
  taxa_entrega?: number | undefined;
  valor_total: number;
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

function mapProdutoRow(row: any, sugestoesIds: number[] = []): ProdutoBackend {
  const nome = String(row.nome ?? "");
  const descricao = String(row.descricao ?? "");
  const categoria = String(row.categoria ?? "Geral");
  const preco = Number(row.preco_venda ?? 0);
  const estoque = Number(row.estoque_atual ?? 0);
  const photo =
    getProductPhoto({
      name: nome,
      description: descricao || null,
      image_url: row.imagem_url || null,
    }) ||
    row.imagem_url ||
    "";

  return {
    id: Number(row.id),
    nome,
    categoria,
    preco_venda: preco,
    custo_compra: row.custo_compra !== null && row.custo_compra !== undefined ? Number(row.custo_compra) : null,
    estoque_atual: estoque,
    estoque_minimo: Number(row.estoque_minimo ?? 5),
    codigo_barras: row.codigo_barras ?? null,
    ativo: Boolean(row.ativo ?? true),
    descricao,
    imagem_url: photo,
    sugestoes_ids: sugestoesIds,
    // Aliases
    name: nome,
    category: categoria,
    price: preco,
    stock_quantity: estoque,
    description: descricao,
    image_url: photo,
  };
}

// ============================================================================
// VITRINE PÚBLICA: PRODUTOS, SUGESTÕES E TAXAS DE ENTREGA (ANON / AUTH)
// ============================================================================

export async function getProdutos(params?: {
  categoria?: string;
  busca?: string;
  incluirInativos?: boolean;
}): Promise<ProdutoBackend[]> {
  if (!isSupabaseConfigured) return [];

  let query = supabase
    .from("produtos")
    .select("id, nome, categoria, preco_venda, custo_compra, estoque_atual, estoque_minimo, codigo_barras, ativo, descricao, imagem_url")
    .order("categoria", { ascending: true })
    .order("nome", { ascending: true });

  if (!params?.incluirInativos) {
    query = query.eq("ativo", true);
  }
  if (params?.categoria && params.categoria !== "Todos") {
    query = query.eq("categoria", params.categoria);
  }

  const [{ data: produtosData, error: prodErr }, { data: sugData }] = await Promise.all([
    query,
    supabase.from("produto_sugestoes").select("produto_id, sugestao_produto_id"),
  ]);

  if (prodErr) {
    throw new Error(prodErr.message || "Não foi possível carregar os produtos.");
  }

  const sugMap = new Map<number, number[]>();
  for (const row of sugData ?? []) {
    const pid = Number(row.produto_id);
    const sid = Number(row.sugestao_produto_id);
    const current = sugMap.get(pid) ?? [];
    current.push(sid);
    sugMap.set(pid, current);
  }

  let list = (produtosData ?? []).map((row) => mapProdutoRow(row, sugMap.get(Number(row.id)) ?? []));

  if (params?.busca && params.busca.trim()) {
    const q = params.busca
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    list = list.filter((p) => {
      const hay = `${p.nome} ${p.categoria || ""} ${p.descricao || ""} ${p.codigo_barras || ""} ${p.id}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return hay.includes(q);
    });
  }

  return list;
}

export async function getTaxasEntrega(): Promise<TaxaEntregaBackend[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("taxas_entrega")
    .select("id, regiao, valor, ativo")
    .eq("ativo", true)
    .order("valor", { ascending: true });

  if (error) {
    throw new Error(error.message || "Não foi possível carregar as taxas de entrega.");
  }

  return (data ?? []).map((r) => ({
    id: Number(r.id),
    regiao: String(r.regiao),
    valor: Number(r.valor ?? 0),
    ativo: Boolean(r.ativo ?? true),
  }));
}

// ============================================================================
// CHECKOUT PÚBLICO DO SITE VIA RPC `criar_pedido_site` (SECURITY DEFINER)
// ============================================================================

export async function criarPedidoSite(payload: PedidoSitePayload): Promise<PedidoSiteResponse> {
  const { data, error } = await supabase.rpc("criar_pedido_site", {
    _itens: payload.itens.map((i) => ({
      produto_id: Number(i.produto_id),
      quantidade: Number(i.quantidade),
    })),
    _forma_pagamento: payload.forma_pagamento,
    _request_key: payload.request_key,
    _regiao_entrega: payload.regiao_entrega || null,
    _endereco_entrega: payload.endereco_entrega || null,
    _observacoes: payload.observacoes || null,
  });

  if (error) {
    throw new Error(error.message || "Não foi possível registrar o pedido.");
  }

  const res = (data ?? {}) as Record<string, unknown>;
  return {
    venda_id: Number(res["venda_id"] ?? 0),
    subtotal: res["subtotal"] !== undefined ? Number(res["subtotal"]) : undefined,
    taxa_entrega: res["taxa_entrega"] !== undefined ? Number(res["taxa_entrega"]) : undefined,
    valor_total: Number(res["valor_total"] ?? 0),
  };
}

// ============================================================================
// ADMIN / PDV: CRUD DE PRODUTOS, SUGESTÕES, CLIENTES, VENDAS E CAIXA
// ============================================================================

export async function upsertProdutoBackend(payload: {
  id?: number;
  nome: string;
  categoria?: string;
  preco_venda: number;
  custo_compra?: number | null;
  estoque_atual?: number;
  estoque_minimo?: number;
  codigo_barras?: string | null;
  ativo?: boolean;
  descricao?: string;
  imagem_url?: string;
  sugestoes_ids?: number[];
}): Promise<{ mensagem: string; produto: ProdutoBackend }> {
  const rowData: Record<string, unknown> = {
    nome: payload.nome.trim(),
    categoria: payload.categoria?.trim() || "Geral",
    preco_venda: Number(payload.preco_venda),
    custo_compra: payload.custo_compra !== undefined ? payload.custo_compra : null,
    estoque_atual: Number(payload.estoque_atual ?? 10),
    estoque_minimo: Number(payload.estoque_minimo ?? 5),
    codigo_barras: payload.codigo_barras?.trim() || null,
    ativo: payload.ativo !== undefined ? payload.ativo : true,
    descricao: payload.descricao?.trim() || "",
    imagem_url: payload.imagem_url?.trim() || null,
  };

  let savedRow: any;
  if (payload.id) {
    const { data, error } = await supabase
      .from("produtos")
      .update(rowData)
      .eq("id", payload.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message || "Erro ao atualizar produto.");
    savedRow = data;
  } else {
    const { data, error } = await supabase
      .from("produtos")
      .insert(rowData)
      .select("*")
      .single();
    if (error) throw new Error(error.message || "Erro ao cadastrar produto.");
    savedRow = data;
  }

  const savedId = Number(savedRow.id);
  if (Array.isArray(payload.sugestoes_ids)) {
    await saveProdutoSugestoes(savedId, payload.sugestoes_ids);
  }

  return {
    mensagem: "Produto salvo com sucesso!",
    produto: mapProdutoRow(savedRow, payload.sugestoes_ids ?? []),
  };
}

export async function deleteProdutoBackend(produtoId: number): Promise<{ ok: boolean; id: number }> {
  const { error } = await supabase
    .from("produtos")
    .update({ ativo: false })
    .eq("id", produtoId);
  if (error) throw new Error(error.message || "Erro ao remover produto.");
  return { ok: true, id: produtoId };
}

export async function saveProdutoSugestoes(
  produtoId: number,
  sugestoesIds: number[],
): Promise<{ mensagem: string; produto_id: number; sugestoes_ids: number[] }> {
  const clean = Array.from(
    new Set(sugestoesIds.map(Number).filter((sid) => sid > 0 && sid !== produtoId)),
  );

  const { error: delErr } = await supabase
    .from("produto_sugestoes")
    .delete()
    .eq("produto_id", produtoId);
  if (delErr) throw new Error(delErr.message || "Erro ao limpar sugestões antigas.");

  if (clean.length > 0) {
    const { error: insErr } = await supabase
      .from("produto_sugestoes")
      .insert(clean.map((sid) => ({ produto_id: produtoId, sugestao_produto_id: sid })));
    if (insErr) throw new Error(insErr.message || "Erro ao salvar sugestões.");
  }

  return { mensagem: "Sugestões salvas com sucesso!", produto_id: produtoId, sugestoes_ids: clean };
}

export async function getProdutoSugestoes(
  produtoId: number,
): Promise<{ produto_id: number; sugestoes_ids: number[]; sugestoes: ProdutoBackend[] }> {
  const { data: links } = await supabase
    .from("produto_sugestoes")
    .select("sugestao_produto_id")
    .eq("produto_id", produtoId);

  const ids = (links ?? []).map((r) => Number(r.sugestao_produto_id));
  if (!ids.length) return { produto_id: produtoId, sugestoes_ids: [], sugestoes: [] };

  const { data: prods } = await supabase
    .from("produtos")
    .select("*")
    .in("id", ids)
    .eq("ativo", true)
    .gt("estoque_atual", 0);

  return {
    produto_id: produtoId,
    sugestoes_ids: ids,
    sugestoes: (prods ?? []).map((p) => mapProdutoRow(p)),
  };
}

export async function getSugestoesParaCarrinho(produtoIds: number[]): Promise<ProdutoBackend[]> {
  if (!produtoIds.length) return [];
  const { data: links } = await supabase
    .from("produto_sugestoes")
    .select("sugestao_produto_id")
    .in("produto_id", produtoIds);

  const inCart = new Set(produtoIds.map(Number));
  const targetIds = Array.from(
    new Set((links ?? []).map((r) => Number(r.sugestao_produto_id)).filter((id) => !inCart.has(id))),
  );
  if (!targetIds.length) return [];

  const { data: prods } = await supabase
    .from("produtos")
    .select("*")
    .in("id", targetIds)
    .eq("ativo", true)
    .gt("estoque_atual", 0);

  return (prods ?? []).map((p) => mapProdutoRow(p));
}

export async function getClientes(busca?: string): Promise<ClienteBackend[]> {
  let query = supabase.from("clientes").select("*").order("id", { ascending: false }).limit(100);
  if (busca && busca.trim()) {
    const q = busca.trim();
    query = query.or(`nome.ilike.%${q}%,telefone.ilike.%${q}%,email.ilike.%${q}%,cpf.ilike.%${q}%`);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message || "Não foi possível carregar os clientes.");
  return (data ?? []).map((c) => ({
    id: Number(c.id),
    nome: String(c.nome),
    email: c.email ?? null,
    telefone: c.telefone ?? null,
    cpf: c.cpf ?? null,
    criado_em: c.criado_em ?? undefined,
  }));
}

export async function createCliente(payload: {
  nome: string;
  email?: string;
  telefone?: string;
  cpf?: string;
}): Promise<{ mensagem: string; cliente: ClienteBackend; existing?: boolean }> {
  const cleanEmail = payload.email?.trim().toLowerCase() || null;
  const cleanPhone = payload.telefone?.trim() || null;
  const cleanCpf = payload.cpf?.trim() || null;

  // Reconhece automaticamente se o cliente já possui cadastro por CPF, E-mail ou Telefone
  const filters: string[] = [];
  if (cleanCpf) filters.push(`cpf.eq.${cleanCpf}`);
  if (cleanEmail) filters.push(`email.ilike.${cleanEmail}`);
  if (cleanPhone) filters.push(`telefone.eq.${cleanPhone}`);

  if (filters.length > 0) {
    const { data: existingRows } = await supabase
      .from("clientes")
      .select("*")
      .or(filters.join(","))
      .limit(1);

    if (existingRows && existingRows.length > 0) {
      const existing = existingRows[0];
      return {
        mensagem: "Cliente já cadastrado! Dados recuperados automaticamente.",
        existing: true,
        cliente: {
          id: Number(existing.id),
          nome: String(existing.nome),
          email: existing.email ?? null,
          telefone: existing.telefone ?? null,
          cpf: existing.cpf ?? null,
          criado_em: existing.criado_em ?? undefined,
        },
      };
    }
  }

  const { data, error } = await supabase
    .from("clientes")
    .insert({
      nome: payload.nome.trim(),
      email: cleanEmail,
      telefone: cleanPhone,
      cpf: cleanCpf,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message || "Erro ao cadastrar cliente.");
  return {
    mensagem: "Cliente cadastrado com sucesso!",
    cliente: {
      id: Number(data.id),
      nome: String(data.nome),
      email: data.email ?? null,
      telefone: data.telefone ?? null,
      cpf: data.cpf ?? null,
      criado_em: data.criado_em ?? undefined,
    },
  };
}

export async function getVendas(dataFiltro?: string): Promise<any[]> {
  let query = supabase
    .from("vendas")
    .select("*, clientes(nome), itens_venda(id, produto_id, quantidade, preco_unitario, total_item, produtos(nome))")
    .order("data_venda", { ascending: false })
    .limit(200);

  if (dataFiltro) {
    query = query.gte("data_venda", `${dataFiltro}T00:00:00`).lte("data_venda", `${dataFiltro}T23:59:59`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message || "Erro ao carregar vendas.");

  return (data ?? []).map((v: any) => ({
    ...v,
    id: Number(v.id),
    cliente_nome: v.clientes?.nome || "Cliente Balcão",
    valor_total: Number(v.valor_total ?? 0),
    subtotal: Number(v.subtotal ?? 0),
    taxa_entrega: Number(v.taxa_entrega ?? 0),
    // Aliases para compatibilidade com gráficos/cards
    total: Number(v.valor_total ?? 0),
    payment_method: v.forma_pagamento,
    source: v.tipo_venda === "balcao_pdv" ? "pdv" : "site",
    status: v.status_venda === "pendente" ? "pending" : v.status_venda === "cancelada" ? "cancelled" : "confirmed",
    created_at: v.data_venda,
    customer_name: v.clientes?.nome || "Cliente Balcão",
    itens: (v.itens_venda ?? []).map((it: any) => ({
      id: Number(it.id),
      produto_id: Number(it.produto_id),
      produto_nome: it.produtos?.nome || `Produto #${it.produto_id}`,
      quantidade: Number(it.quantidade),
      preco_unitario: Number(it.preco_unitario),
      total_item: Number(it.total_item),
    })),
  }));
}

export async function createVenda(payload: VendaPayload): Promise<VendaResponse> {
  let subtotalCalc = 0;
  for (const item of payload.itens) {
    subtotalCalc += Number(item.preco_unitario ?? 0) * Number(item.quantidade);
  }
  const taxa = Number(payload.taxa_entrega ?? 0);
  const totalFinal = Number(payload.total ?? subtotalCalc + taxa);

  const { data: venda, error: vendaErr } = await supabase
    .from("vendas")
    .insert({
      cliente_id: payload.cliente_id ?? null,
      tipo_venda: payload.tipo_venda || "balcao_pdv",
      status_venda: "concluida",
      forma_pagamento: payload.forma_pagamento || "dinheiro",
      subtotal: Number(payload.subtotal ?? subtotalCalc),
      taxa_entrega: taxa,
      valor_total: totalFinal,
      endereco_entrega: payload.endereco_entrega ?? null,
      observacoes: payload.observacoes ?? null,
      request_key: payload.request_key ?? null,
    })
    .select("*")
    .single();

  if (vendaErr) throw new Error(vendaErr.message || "Erro ao registrar venda.");

  const vendaId = Number(venda.id);

  const itensRows = payload.itens.map((i) => {
    const unit = Number(i.preco_unitario ?? 0);
    return {
      venda_id: vendaId,
      produto_id: Number(i.produto_id),
      quantidade: Number(i.quantidade),
      preco_unitario: unit,
      total_item: Number((unit * Number(i.quantidade)).toFixed(2)),
    };
  });

  if (itensRows.length > 0) {
    const { error: itensErr } = await supabase.from("itens_venda").insert(itensRows);
    if (itensErr) throw new Error(itensErr.message || "Erro ao gravar itens da venda.");

    // Baixa estoque no Supabase (permitido para admin via RLS)
    for (const item of payload.itens) {
      const { data: prod } = await supabase
        .from("produtos")
        .select("estoque_atual")
        .eq("id", item.produto_id)
        .single();
      if (prod) {
        const novoEstoque = Math.max(0, Number(prod.estoque_atual ?? 0) - Number(item.quantidade));
        await supabase
          .from("produtos")
          .update({ estoque_atual: novoEstoque })
          .eq("id", item.produto_id);
      }
    }
  }

  return {
    mensagem: "Venda registrada com sucesso!",
    venda_id: vendaId,
    valor_total: totalFinal,
    venda,
  };
}

export async function getRelatorioMensalCliente(
  clienteId: number,
  mes?: number,
  ano?: number,
): Promise<RelatorioMensalCliente> {
  const now = new Date();
  const targetMes = mes ?? now.getMonth() + 1;
  const targetAno = ano ?? now.getFullYear();

  const { data: clienteRow } = await supabase
    .from("clientes")
    .select("*")
    .eq("id", clienteId)
    .single();

  const startStr = `${targetAno}-${String(targetMes).padStart(2, "0")}-01T00:00:00`;
  const nextMonth = targetMes === 12 ? 1 : targetMes + 1;
  const nextYear = targetMes === 12 ? targetAno + 1 : targetAno;
  const endStr = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00`;

  const { data: vendasData } = await supabase
    .from("vendas")
    .select("*, itens_venda(id, produto_id, quantidade, preco_unitario, total_item, produtos(nome))")
    .eq("cliente_id", clienteId)
    .gte("data_venda", startStr)
    .lt("data_venda", endStr)
    .order("data_venda", { ascending: false });

  const pedidos = (vendasData ?? []).map((v: any) => ({
    id: Number(v.id),
    data_venda: String(v.data_venda),
    forma_pagamento: String(v.forma_pagamento),
    tipo_venda: String(v.tipo_venda),
    subtotal: Number(v.subtotal ?? 0),
    taxa_entrega: Number(v.taxa_entrega ?? 0),
    valor_total: Number(v.valor_total ?? 0),
    itens: (v.itens_venda ?? []).map((it: any) => ({
      id: Number(it.id),
      produto_id: Number(it.produto_id),
      produto_nome: it.produtos?.nome || `Produto #${it.produto_id}`,
      quantidade: Number(it.quantidade),
      preco_unitario: Number(it.preco_unitario),
      total_item: Number(it.total_item),
    })),
  }));

  const totalGasto = pedidos.reduce((sum, p) => sum + p.valor_total, 0);

  return {
    cliente: clienteRow
      ? {
          id: Number(clienteRow.id),
          nome: String(clienteRow.nome),
          email: clienteRow.email ?? null,
          telefone: clienteRow.telefone ?? null,
          cpf: clienteRow.cpf ?? null,
        }
      : { id: clienteId, nome: `Cliente #${clienteId}` },
    mes: targetMes,
    ano: targetAno,
    total_gasto: Number(totalGasto.toFixed(2)),
    total_gasto_formatado: totalGasto.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
    quantidade_pedidos: pedidos.length,
    pedidos,
  };
}

export async function getCaixaAtual(): Promise<{ aberto: boolean; sessao: SessaoCaixaBackend | null }> {
  const { data, error } = await supabase
    .from("sessoes_caixa")
    .select("*")
    .eq("status", "aberto")
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message || "Erro ao consultar caixa atual.");
  if (!data) return { aberto: false, sessao: null };
  return {
    aberto: true,
    sessao: {
      id: Number(data.id),
      data_abertura: String(data.data_abertura),
      data_fechamento: data.data_fechamento ?? null,
      saldo_inicial: Number(data.saldo_inicial ?? 0),
      saldo_final: data.saldo_final !== null && data.saldo_final !== undefined ? Number(data.saldo_final) : null,
      status: data.status as "aberto" | "fechado",
    },
  };
}

export async function abrirCaixa(saldoInicial: number = 0): Promise<SessaoCaixaBackend> {
  const { data, error } = await supabase
    .from("sessoes_caixa")
    .insert({ saldo_inicial: Number(saldoInicial), status: "aberto" })
    .select("*")
    .single();
  if (error) throw new Error(error.message || "Erro ao abrir caixa.");
  return {
    id: Number(data.id),
    data_abertura: String(data.data_abertura),
    data_fechamento: data.data_fechamento ?? null,
    saldo_inicial: Number(data.saldo_inicial ?? 0),
    saldo_final: null,
    status: "aberto",
  };
}

export async function fecharCaixa(saldoFinal?: number): Promise<SessaoCaixaBackend> {
  const atual = await getCaixaAtual();
  if (!atual.sessao) {
    throw new Error("Nenhuma sessão de caixa aberta no momento.");
  }
  const { data, error } = await supabase
    .from("sessoes_caixa")
    .update({
      status: "fechado",
      data_fechamento: new Date().toISOString(),
      ...(saldoFinal !== undefined ? { saldo_final: Number(saldoFinal) } : {}),
    })
    .eq("id", atual.sessao.id)
    .select("*")
    .single();
  if (error) throw new Error(error.message || "Erro ao fechar caixa.");
  return {
    id: Number(data.id),
    data_abertura: String(data.data_abertura),
    data_fechamento: data.data_fechamento ?? null,
    saldo_inicial: Number(data.saldo_inicial ?? 0),
    saldo_final: data.saldo_final !== null && data.saldo_final !== undefined ? Number(data.saldo_final) : null,
    status: "fechado",
  };
}

export async function checkBackendHealth(): Promise<{ status: string; database: string }> {
  const { error } = await supabase.from("produtos").select("id").limit(1);
  if (error) throw new Error(error.message);
  return { status: "online", database: "Supabase (PostgreSQL + RLS)" };
}
