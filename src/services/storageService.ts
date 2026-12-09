import { FALLBACK_CATALOG_PRODUCTS } from "@/lib/fallback-catalog";
import { getProductPhoto } from "@/lib/product-photos";
import type {
  ProdutoBackend,
  ClienteBackend,
  VendaPayload,
  VendaResponse,
  RelatorioMensalCliente,
  SessaoCaixaBackend,
} from "./api";

const KEYS = {
  PRODUTOS: "adega_local_produtos_v1",
  CLIENTES: "adega_local_clientes_v1",
  VENDAS: "adega_local_vendas_v1",
  CAIXA: "adega_local_caixa_v1",
  SUGESTOES: "adega_local_sugestoes_v1",
} as const;

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readJson<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function buildInitialProdutos(): ProdutoBackend[] {
  const base: ProdutoBackend[] = FALLBACK_CATALOG_PRODUCTS.map((p, idx) => ({
    id: idx + 1,
    nome: p.name,
    categoria: p.category,
    preco_venda: p.price,
    custo_compra: Number((p.price * 0.65).toFixed(2)),
    estoque_atual: p.stock_quantity ?? 50,
    estoque_minimo: 5,
    codigo_barras: `789000${String(idx + 1).padStart(7, "0")}`,
    ativo: true,
    descricao: p.description,
    imagem_url: p.image_url || getProductPhoto({ name: p.name, description: p.description, image_url: null }) || "",
    sugestoes_ids: [],
    name: p.name,
    category: p.category,
    price: p.price,
    stock_quantity: p.stock_quantity ?? 50,
    description: p.description,
    image_url: p.image_url || "",
  }));

  // Adiciona itens iniciais de Tabacaria caso ainda não existam
  const tabacaria: Array<[string, number, string]> = [
    ["Essência Zomo Sabores 50g", 15.0, "Tabacaria · 50g"],
    ["Carvão de Coco para Narguilé (Caixa 250g)", 18.0, "Tabacaria · 250g"],
    ["Seda Smoking King Size", 8.0, "Tabacaria · Unidade"],
    ["Isqueiro BIC Grande", 7.0, "Tabacaria · Unidade"],
  ];

  let nextId = base.length + 1;
  for (const [nome, preco, desc] of tabacaria) {
    const photo = getProductPhoto({ name: nome, description: desc, image_url: null }) || "";
    base.push({
      id: nextId,
      nome,
      categoria: "Tabacaria",
      preco_venda: preco,
      custo_compra: Number((preco * 0.6).toFixed(2)),
      estoque_atual: 30,
      estoque_minimo: 5,
      codigo_barras: `789000${String(nextId).padStart(7, "0")}`,
      ativo: true,
      descricao: desc,
      imagem_url: photo,
      sugestoes_ids: [],
      name: nome,
      category: "Tabacaria",
      price: preco,
      stock_quantity: 30,
      description: desc,
      image_url: photo,
    });
    nextId++;
  }

  return base;
}

const INITIAL_CLIENTES: ClienteBackend[] = [
  {
    id: 1,
    nome: "Cliente Balcão",
    telefone: "(11) 93375-1995",
    email: null,
    cpf: null,
    criado_em: new Date().toISOString(),
  },
];

function ensureProdutosSeeded(): ProdutoBackend[] {
  const existing = readJson<ProdutoBackend[] | null>(KEYS.PRODUTOS, null);
  if (Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  const seeded = buildInitialProdutos();
  writeJson(KEYS.PRODUTOS, seeded);
  return seeded;
}

function normalizeProduto(p: ProdutoBackend): ProdutoBackend {
  const photo =
    getProductPhoto({
      name: p.nome || p.name || "",
      description: p.descricao || p.description || null,
      image_url: p.imagem_url || p.image_url || null,
    }) ||
    p.imagem_url ||
    p.image_url ||
    "";
  return {
    ...p,
    nome: p.nome || p.name || "",
    name: p.nome || p.name || "",
    categoria: p.categoria || p.category || "Geral",
    category: p.categoria || p.category || "Geral",
    preco_venda: Number(p.preco_venda ?? p.price ?? 0),
    price: Number(p.preco_venda ?? p.price ?? 0),
    estoque_atual: Number(p.estoque_atual ?? p.stock_quantity ?? 0),
    stock_quantity: Number(p.estoque_atual ?? p.stock_quantity ?? 0),
    descricao: p.descricao || p.description || "",
    description: p.descricao || p.description || "",
    imagem_url: photo,
    image_url: photo,
    sugestoes_ids: Array.isArray(p.sugestoes_ids) ? p.sugestoes_ids : [],
  };
}

function getSugestoesStore(): Record<string, number[]> {
  return readJson<Record<string, number[]>>(KEYS.SUGESTOES, {});
}

// ============================================================================
// PRODUTOS & SUGESTÕES
// ============================================================================

export function getLocalProdutos(params?: { categoria?: string; busca?: string }): ProdutoBackend[] {
  const sugMap = getSugestoesStore();
  let list = ensureProdutosSeeded()
    .filter((p) => p.ativo !== false)
    .map((p) => {
      const normalized = normalizeProduto(p);
      const savedSug = sugMap[String(normalized.id)];
      if (Array.isArray(savedSug)) {
        normalized.sugestoes_ids = savedSug;
      }
      return normalized;
    });

  if (params?.categoria && params.categoria !== "Todos") {
    const targetCat = params.categoria.toLowerCase();
    list = list.filter((p) => (p.categoria || "").toLowerCase() === targetCat);
  }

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

export function upsertLocalProduto(payload: {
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
}): { mensagem: string; produto: ProdutoBackend } {
  const list = ensureProdutosSeeded();
  let saved: ProdutoBackend;

  if (payload.id) {
    const idx = list.findIndex((p) => Number(p.id) === Number(payload.id));
    if (idx >= 0) {
      const prev = list[idx]!;
      saved = normalizeProduto({
        ...prev,
        nome: payload.nome.trim(),
        categoria: payload.categoria ?? prev.categoria ?? "Geral",
        preco_venda: Number(payload.preco_venda),
        custo_compra: payload.custo_compra ?? prev.custo_compra ?? null,
        estoque_atual: payload.estoque_atual !== undefined ? Number(payload.estoque_atual) : prev.estoque_atual,
        codigo_barras: payload.codigo_barras !== undefined ? payload.codigo_barras : (prev.codigo_barras ?? null),
        ativo: payload.ativo !== undefined ? payload.ativo : prev.ativo,
        descricao: payload.descricao !== undefined ? payload.descricao : (prev.descricao ?? ""),
        imagem_url: payload.imagem_url !== undefined ? payload.imagem_url : (prev.imagem_url ?? ""),
        sugestoes_ids: payload.sugestoes_ids ?? prev.sugestoes_ids ?? [],
      });
      list[idx] = saved;
    } else {
      const nextId = payload.id;
      saved = normalizeProduto({
        id: nextId,
        nome: payload.nome.trim(),
        categoria: payload.categoria || "Geral",
        preco_venda: Number(payload.preco_venda),
        custo_compra: payload.custo_compra ?? null,
        estoque_atual: Number(payload.estoque_atual ?? 10),
        estoque_minimo: 5,
        codigo_barras: payload.codigo_barras ?? null,
        ativo: payload.ativo ?? true,
        descricao: payload.descricao ?? "",
        imagem_url: payload.imagem_url ?? "",
        sugestoes_ids: payload.sugestoes_ids ?? [],
      });
      list.push(saved);
    }
  } else {
    const maxId = list.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
    saved = normalizeProduto({
      id: maxId + 1,
      nome: payload.nome.trim(),
      categoria: payload.categoria || "Geral",
      preco_venda: Number(payload.preco_venda),
      custo_compra: payload.custo_compra ?? null,
      estoque_atual: Number(payload.estoque_atual ?? 10),
      estoque_minimo: 5,
      codigo_barras: payload.codigo_barras ?? null,
      ativo: payload.ativo ?? true,
      descricao: payload.descricao ?? "",
      imagem_url: payload.imagem_url ?? "",
      sugestoes_ids: payload.sugestoes_ids ?? [],
    });
    list.push(saved);
  }

  writeJson(KEYS.PRODUTOS, list);

  if (Array.isArray(payload.sugestoes_ids)) {
    saveLocalSugestoes(saved.id, payload.sugestoes_ids);
  }

  if (isBrowser()) {
    window.dispatchEvent(new Event("adega-products-updated"));
  }

  return { mensagem: "Produto salvo localmente com sucesso!", produto: saved };
}

export function deleteLocalProduto(produtoId: number): { ok: boolean; id: number } {
  const list = ensureProdutosSeeded();
  const updated = list.map((p) => (Number(p.id) === Number(produtoId) ? { ...p, ativo: false } : p));
  writeJson(KEYS.PRODUTOS, updated);
  return { ok: true, id: produtoId };
}

export function saveLocalSugestoes(
  produtoId: number,
  sugestoesIds: number[],
): { mensagem: string; produto_id: number; sugestoes_ids: number[] } {
  const clean = Array.from(new Set(sugestoesIds.map(Number).filter((id) => id > 0 && id !== produtoId)));
  const store = getSugestoesStore();
  store[String(produtoId)] = clean;
  writeJson(KEYS.SUGESTOES, store);

  const list = ensureProdutosSeeded();
  const idx = list.findIndex((p) => Number(p.id) === Number(produtoId));
  if (idx >= 0) {
    list[idx] = { ...list[idx]!, sugestoes_ids: clean };
    writeJson(KEYS.PRODUTOS, list);
  }

  if (isBrowser()) {
    window.dispatchEvent(new Event("adega-suggestions-updated"));
  }

  return { mensagem: "Sugestões salvas com sucesso!", produto_id: produtoId, sugestoes_ids: clean };
}

export function getLocalSugestoesDoProduto(produtoId: number): {
  produto_id: number;
  sugestoes_ids: number[];
  sugestoes: ProdutoBackend[];
} {
  const store = getSugestoesStore();
  const ids = store[String(produtoId)] ?? [];
  const all = getLocalProdutos();
  const sugestoes = ids
    .map((id) => all.find((p) => Number(p.id) === Number(id)))
    .filter((p): p is ProdutoBackend => Boolean(p && (p.estoque_atual ?? 0) > 0));
  return { produto_id: produtoId, sugestoes_ids: ids, sugestoes };
}

export function getLocalSugestoesParaCarrinho(produtoIds: number[]): ProdutoBackend[] {
  if (!produtoIds.length) return [];
  const store = getSugestoesStore();
  const inCart = new Set(produtoIds.map(Number));
  const targetIds = new Set<number>();

  for (const pid of produtoIds) {
    const linked = store[String(pid)] ?? [];
    for (const sid of linked) {
      if (!inCart.has(sid)) targetIds.add(sid);
    }
  }

  const all = getLocalProdutos();
  return all.filter((p) => targetIds.has(Number(p.id)) && (p.estoque_atual ?? 0) > 0);
}

// ============================================================================
// CLIENTES
// ============================================================================

export function getLocalClientes(busca?: string): ClienteBackend[] {
  let list = readJson<ClienteBackend[] | null>(KEYS.CLIENTES, null);
  if (!Array.isArray(list) || list.length === 0) {
    list = INITIAL_CLIENTES;
    writeJson(KEYS.CLIENTES, list);
  }

  if (busca && busca.trim()) {
    const q = busca.trim().toLowerCase();
    return list.filter(
      (c) =>
        c.nome.toLowerCase().includes(q) ||
        (c.telefone || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.cpf || "").toLowerCase().includes(q),
    );
  }
  return list;
}

export function createLocalCliente(payload: {
  nome: string;
  email?: string;
  telefone?: string;
  cpf?: string;
}): { mensagem: string; cliente: ClienteBackend } {
  const list = getLocalClientes();
  const maxId = list.reduce((m, c) => Math.max(m, Number(c.id) || 0), 0);
  const novo: ClienteBackend = {
    id: maxId + 1,
    nome: payload.nome.trim(),
    email: payload.email?.trim() || null,
    telefone: payload.telefone?.trim() || null,
    cpf: payload.cpf?.trim() || null,
    criado_em: new Date().toISOString(),
  };
  const updated = [novo, ...list];
  writeJson(KEYS.CLIENTES, updated);
  return { mensagem: "Cliente cadastrado com sucesso!", cliente: novo };
}

// ============================================================================
// VENDAS & BAIXA AUTOMÁTICA DE ESTOQUE
// ============================================================================

export interface LocalVendaRecord {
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
  // Aliases para compatibilidade com relatórios/PDV
  total: number;
  payment_method: string;
  source: "pdv" | "site";
  status: string;
  created_at: string;
  customer_name: string;
  itens: Array<{
    id: number;
    produto_id: number;
    produto_nome: string;
    quantidade: number;
    preco_unitario: number;
    total_item: number;
  }>;
}

export function getLocalVendas(dataFiltro?: string): LocalVendaRecord[] {
  const list = readJson<LocalVendaRecord[]>(KEYS.VENDAS, []);
  if (!dataFiltro) return list;
  return list.filter((v) => (v.data_venda || v.created_at || "").startsWith(dataFiltro));
}

export function createLocalVenda(payload: VendaPayload): VendaResponse {
  const produtos = ensureProdutosSeeded();
  const clientes = getLocalClientes();
  const vendas = getLocalVendas();

  const cliente = payload.cliente_id
    ? clientes.find((c) => Number(c.id) === Number(payload.cliente_id)) ?? null
    : null;

  const itensGravados: LocalVendaRecord["itens"] = [];
  let subtotalCalc = 0;

  // Valida e baixa estoque automaticamente
  for (let i = 0; i < payload.itens.length; i++) {
    const item = payload.itens[i]!;
    const pIdx = produtos.findIndex((p) => Number(p.id) === Number(item.produto_id));
    const prod = pIdx >= 0 ? produtos[pIdx]! : null;
    const unitPrice = Number(item.preco_unitario ?? prod?.preco_venda ?? 0);
    const totalItem = Number((unitPrice * item.quantidade).toFixed(2));
    subtotalCalc += totalItem;

    if (prod) {
      const novoEstoque = Math.max(0, Number(prod.estoque_atual ?? 0) - Number(item.quantidade));
      produtos[pIdx] = {
        ...prod,
        estoque_atual: novoEstoque,
        stock_quantity: novoEstoque,
      };
    }

    itensGravados.push({
      id: i + 1,
      produto_id: Number(item.produto_id),
      produto_nome: prod?.nome || `Produto #${item.produto_id}`,
      quantidade: Number(item.quantidade),
      preco_unitario: unitPrice,
      total_item: totalItem,
    });
  }

  writeJson(KEYS.PRODUTOS, produtos);

  const taxa = Number(payload.taxa_entrega ?? 0);
  const totalFinal = Number(payload.total ?? subtotalCalc + taxa);
  const nextId = vendas.reduce((m, v) => Math.max(m, Number(v.id) || 0), 0) + 1;
  const nowIso = new Date().toISOString();

  const novaVenda: LocalVendaRecord = {
    id: nextId,
    cliente_id: cliente?.id ?? null,
    cliente_nome: cliente?.nome || "Cliente Balcão",
    tipo_venda: payload.tipo_venda || "balcao_pdv",
    status_venda: "concluida",
    forma_pagamento: payload.forma_pagamento || "dinheiro",
    subtotal: Number(payload.subtotal ?? subtotalCalc),
    taxa_entrega: taxa,
    valor_total: totalFinal,
    data_venda: nowIso,
    total: totalFinal,
    payment_method: payload.forma_pagamento || "Dinheiro",
    source: payload.tipo_venda === "site_retirada" ? "site" : "pdv",
    status: "confirmed",
    created_at: nowIso,
    customer_name: cliente?.nome || "Cliente Balcão",
    itens: itensGravados,
  };

  writeJson(KEYS.VENDAS, [novaVenda, ...vendas]);

  return {
    mensagem: "Venda registrada com sucesso!",
    venda_id: novaVenda.id,
    valor_total: novaVenda.valor_total,
    venda: novaVenda,
  };
}

export function getLocalRelatorioMensalCliente(
  clienteId: number,
  mes?: number,
  ano?: number,
): RelatorioMensalCliente {
  const now = new Date();
  const targetMes = mes ?? now.getMonth() + 1;
  const targetAno = ano ?? now.getFullYear();
  const cliente = getLocalClientes().find((c) => Number(c.id) === Number(clienteId)) ?? {
    id: clienteId,
    nome: `Cliente #${clienteId}`,
  };

  const pedidos = getLocalVendas().filter((v) => {
    if (Number(v.cliente_id) !== Number(clienteId)) return false;
    const d = new Date(v.data_venda);
    return d.getMonth() + 1 === targetMes && d.getFullYear() === targetAno;
  });

  const totalGasto = pedidos.reduce((sum, p) => sum + Number(p.valor_total || 0), 0);

  return {
    cliente,
    mes: targetMes,
    ano: targetAno,
    total_gasto: Number(totalGasto.toFixed(2)),
    total_gasto_formatado: totalGasto.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
    quantidade_pedidos: pedidos.length,
    pedidos: pedidos.map((p) => ({
      id: p.id,
      data_venda: p.data_venda,
      forma_pagamento: p.forma_pagamento,
      tipo_venda: p.tipo_venda,
      subtotal: p.subtotal,
      taxa_entrega: p.taxa_entrega,
      valor_total: p.valor_total,
      itens: p.itens,
    })),
  };
}

// ============================================================================
// CONTROLE DE SESSÃO DE CAIXA
// ============================================================================

export function getLocalCaixaAtual(): { aberto: boolean; sessao: SessaoCaixaBackend | null } {
  const sessoes = readJson<SessaoCaixaBackend[]>(KEYS.CAIXA, []);
  const aberta = sessoes.find((s) => s.status === "aberto") ?? null;
  return { aberto: Boolean(aberta), sessao: aberta };
}

export function abrirLocalCaixa(saldoInicial: number = 0): SessaoCaixaBackend {
  const sessoes = readJson<SessaoCaixaBackend[]>(KEYS.CAIXA, []);
  const existente = sessoes.find((s) => s.status === "aberto");
  if (existente) return existente;

  const nova: SessaoCaixaBackend = {
    id: sessoes.reduce((m, s) => Math.max(m, s.id), 0) + 1,
    data_abertura: new Date().toISOString(),
    data_fechamento: null,
    saldo_inicial: Number(saldoInicial || 0),
    saldo_final: null,
    status: "aberto",
  };
  writeJson(KEYS.CAIXA, [nova, ...sessoes]);
  return nova;
}

export function fecharLocalCaixa(saldoFinal?: number): SessaoCaixaBackend {
  const sessoes = readJson<SessaoCaixaBackend[]>(KEYS.CAIXA, []);
  const idx = sessoes.findIndex((s) => s.status === "aberto");
  if (idx < 0) {
    const fechada: SessaoCaixaBackend = {
      id: sessoes.reduce((m, s) => Math.max(m, s.id), 0) + 1,
      data_abertura: new Date().toISOString(),
      data_fechamento: new Date().toISOString(),
      saldo_inicial: 0,
      saldo_final: saldoFinal ?? 0,
      status: "fechado",
    };
    writeJson(KEYS.CAIXA, [fechada, ...sessoes]);
    return fechada;
  }

  const atualizada: SessaoCaixaBackend = {
    ...sessoes[idx]!,
    status: "fechado",
    data_fechamento: new Date().toISOString(),
    saldo_final: saldoFinal ?? sessoes[idx]!.saldo_inicial,
  };
  sessoes[idx] = atualizada;
  writeJson(KEYS.CAIXA, sessoes);
  return atualizada;
}
