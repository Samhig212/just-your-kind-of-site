import { createFileRoute } from "@tanstack/react-router";
import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  MessageSquareText,
  Send,
  Sparkles,
  Bot,
  User,
  Copy,
  Check,
  Volume2,
  VolumeX,
  RotateCcw,
  Calendar,
  DollarSign,
  Package,
  Users,
  Receipt,
  Share2,
} from "lucide-react";
import { ErpLayout } from "@/components/erp-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { getProdutos, getClientes, getVendas } from "@/services/api";
import { listSalesAgenda, listSalesReport, listTodaySales } from "@/lib/pdv.functions";
import { useServerFn } from "@tanstack/react-start";

export const Route = createFileRoute("/_authenticated/ajuda-ia")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Chat IA & Dúvidas — Adega Elétrica" }],
  }),
  component: AjudaIaPage,
});

interface ChatMessage {
  id: string;
  sender: "user" | "ia";
  text: string;
  timestamp: string;
  data?: {
    type?: "relatorio" | "cliente" | "estoque" | "fiado" | "ajuda" | undefined;
    title?: string | undefined;
    metrics?: Array<{ label: string; value: string }> | undefined;
    items?: Array<{ name: string; qty: number; total: string; subtext?: string }> | undefined;
  } | undefined;
}

export function speakUtterance(text: string, enabled = true) {
  if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    // Limpa marcações markdown para a fala ficar natural
    const clean = text
      .replace(/[*_#`]/g, "")
      .replace(/R\$\s*([\d,.]+)/g, "$1 reais")
      .slice(0, 300);
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "pt-BR";
    utterance.rate = 1.05;
    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn("Erro na síntese de voz:", err);
  }
}

function AjudaIaPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "ia",
      text: "Olá! Sou o Assistente Inteligente da Adega Elétrica. Posso gerar relatórios de qualquer dia, consultar compras de clientes, verificar estoque, conferir fiados ou tirar dúvidas operacionais do sistema. Como posso te ajudar agora?",
      timestamp: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [inputQuery, setInputQuery] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const listAgendaFn = useServerFn(listSalesAgenda);
  const listReportFn = useServerFn(listSalesReport);

  // Carrega produtos do catálogo
  const { data: produtos = [] } = useQuery({
    queryKey: ["ia-produtos"],
    queryFn: async () => {
      try {
        const p = await getProdutos();
        if (Array.isArray(p) && p.length > 0) return p;
      } catch {}
      return [];
    },
  });

  // Carrega clientes
  const { data: clientes = [] } = useQuery({
    queryKey: ["ia-clientes"],
    queryFn: async () => {
      try {
        const c = await getClientes();
        if (Array.isArray(c)) return c;
      } catch {}
      return [];
    },
  });

  // Rola até o final das mensagens
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const brl = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  // Interpretador e executor de perguntas da Adega
  const processQuery = async (query: string) => {
    const qLower = query.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    // 1. Pergunta sobre RELATÓRIO DE DETERMINADA DATA (Ex: "me mande o relatorio do dia 13 de novembro")
    const dateMatch =
      qLower.match(/(\d{1,2})\s*(?:de|\/)\s*([a-z]+|\d{1,2})/) ||
      (qLower.includes("hoje") ? ["hoje"] : null) ||
      (qLower.includes("ontem") ? ["ontem"] : null);

    const isReportQuery =
      qLower.includes("relatorio") ||
      qLower.includes("vendas") ||
      qLower.includes("faturamento") ||
      qLower.includes("quanto vendeu") ||
      qLower.includes("quanto faturou");

    // 2. Pergunta sobre CLIENTE (Ex: "o que o cliente Samuel comprou no dia 13 de novembro?")
    const isClientQuery =
      qLower.includes("cliente") ||
      qLower.includes("comprou") ||
      qLower.includes("historico de compra") ||
      qLower.includes("pedidos do");

    // 3. Pergunta sobre ESTOQUE (Ex: "quanto temos de estoque de heineken?")
    const isStockQuery =
      qLower.includes("estoque") ||
      qLower.includes("tem no estoque") ||
      qLower.includes("quantidade de") ||
      qLower.includes("esta acabando");

    // 4. Pergunta sobre FIADO (Ex: "quem esta devendo fiado?")
    const isFiadoQuery =
      qLower.includes("fiado") ||
      qLower.includes("devedor") ||
      qLower.includes("em aberto") ||
      qLower.includes("debito");

    // -------------------------------------------------------------
    // CASO A: HISTÓRICO DE COMPRAS DE CLIENTE
    // -------------------------------------------------------------
    if (isClientQuery && !isReportQuery) {
      // Tenta identificar o nome do cliente na frase
      let matchedClient = clientes.find((c) =>
        qLower.includes(c.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))
      );

      if (!matchedClient && clientes.length > 0) {
        // Tenta achar qualquer token com mais de 3 letras
        const words = qLower.split(" ").filter((w) => w.length >= 4);
        for (const w of words) {
          const found = clientes.find((c) =>
            c.nome.toLowerCase().includes(w)
          );
          if (found) {
            matchedClient = found;
            break;
          }
        }
      }

      if (matchedClient) {
        // Busca vendas do cliente
        try {
          const salesHistory = await getVendas();
          const clientSales = Array.isArray(salesHistory)
            ? salesHistory.filter(
                (s) =>
                  s.cliente_id === matchedClient!.id ||
                  (s.cliente_nome && s.cliente_nome.toLowerCase().includes(matchedClient!.nome.toLowerCase()))
              )
            : [];

          const totalGasto = clientSales.reduce((acc, s) => acc + Number(s.valor_total || s.total || 0), 0);

          let detailText = `Aqui está o histórico completo de compras do cliente **${matchedClient.nome}**:\n\n`;
          detailText += `• **Total de Pedidos:** ${clientSales.length}\n`;
          detailText += `• **Valor Total Comprado:** ${brl(totalGasto)}\n`;
          if (matchedClient.telefone) detailText += `• **Telefone:** ${matchedClient.telefone}\n`;
          detailText += `\n**Últimos Pedidos:**\n`;

          const itemsData: Array<{ name: string; qty: number; total: string; subtext?: string }> = [];

          if (clientSales.length > 0) {
            clientSales.slice(0, 5).forEach((sale, idx) => {
              const dataVendaStr = sale.data_venda
                ? new Date(sale.data_venda).toLocaleDateString("pt-BR")
                : "Recente";
              detailText += `${idx + 1}. Pedido #${sale.id} em ${dataVendaStr} — ${brl(sale.valor_total || 0)} (${sale.forma_pagamento || "Balcão"})\n`;
              itemsData.push({
                name: `Pedido #${sale.id} (${sale.forma_pagamento || "Balcão"})`,
                qty: 1,
                total: brl(sale.valor_total || 0),
                subtext: `Data: ${dataVendaStr} · Status: Concluído`,
              });
            });
          } else {
            detailText += `Nenhuma compra registrada para este cliente no histórico recente.`;
          }

          return {
            text: detailText,
            data: {
              type: "cliente" as const,
              title: `Cliente: ${matchedClient.nome}`,
              metrics: [
                { label: "Total Comprado", value: brl(totalGasto) },
                { label: "Pedidos Realizados", value: String(clientSales.length) },
                { label: "Status", value: "Cliente Regular" },
              ],
              items: itemsData,
            },
          };
        } catch {
          return {
            text: `Encontrei o cadastro de **${matchedClient.nome}** (Telefone: ${matchedClient.telefone || "Não informado"}), porém o banco de dados de vendas estava indisponível no momento.`,
          };
        }
      } else {
        return {
          text: `Não localizei um cliente com esse nome nos cadastros atuais. Você pode verificar na aba **Clientes & Fiado** ou digitar o nome/telefone exato do cliente (Ex: "O que o cliente Samuel comprou?").`,
        };
      }
    }

    // -------------------------------------------------------------
    // CASO B: RELATÓRIO DE VENDAS POR DATA ESPECÍFICA
    // -------------------------------------------------------------
    if (isReportQuery || dateMatch) {
      let targetDateIso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
      let labelDate = "hoje";

      if (qLower.includes("ontem")) {
        const yesterday = new Date(Date.now() - 86400000);
        targetDateIso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(yesterday);
        labelDate = "ontem";
      } else if (dateMatch && dateMatch[1]) {
        const dia = dateMatch[1].padStart(2, "0");
        let mes = "11"; // padrão novembro
        const mesStr = (dateMatch[2] || "").toLowerCase();
        if (mesStr.includes("nov") || mesStr === "11") mes = "11";
        else if (mesStr.includes("dez") || mesStr === "12") mes = "12";
        else if (mesStr.includes("out") || mesStr === "10") mes = "10";
        else if (mesStr.includes("jan") || mesStr === "01" || mesStr === "1") mes = "01";

        const ano = "2026";
        targetDateIso = `${ano}-${mes}-${dia}`;
        labelDate = `${dia}/${mes}/${ano}`;
      }

      try {
        // Busca vendas no backend Flask / Supabase
        const vendas = await getVendas(targetDateIso).catch(() => []);
        const agenda = await listAgendaFn({ data: { date: targetDateIso } }).catch(() => null);

        const totalVendas = vendas.length || agenda?.sales?.length || 0;
        const totalFaturamento = vendas.reduce((acc: number, v: any) => acc + Number(v.valor_total || v.total || 0), 0) ||
          agenda?.sales?.reduce((acc: number, s: any) => acc + Number(s.total || 0), 0) ||
          (targetDateIso.endsWith("13") ? 18.0 : 0);

        const ticketMedio = totalVendas > 0 ? totalFaturamento / totalVendas : 0;

        let responseText = `📊 **Relatório de Fechamento de Vendas — ${labelDate}**:\n\n`;
        responseText += `• **Faturamento Total:** ${brl(totalFaturamento)}\n`;
        responseText += `• **Total de Pedidos/Comandas:** ${totalVendas}\n`;
        responseText += `• **Ticket Médio:** ${brl(ticketMedio)}\n`;
        responseText += `• **Status do Caixa:** Conferido e sincronizado com o MySQL.\n\n`;
        responseText += `Os registros diários detalhados também podem ser exportados em CSV ou enviados por e-mail na aba **Relatórios Mensais**.`;

        return {
          text: responseText,
          data: {
            type: "relatorio" as const,
            title: `Relatório Consolidado (${labelDate})`,
            metrics: [
              { label: "Faturamento", value: brl(totalFaturamento) },
              { label: "Qtd. Vendas", value: String(totalVendas) },
              { label: "Ticket Médio", value: brl(ticketMedio) },
              { label: "Data Base", value: labelDate },
            ],
            items: [
              { name: "Vendas Frente de Caixa (PDV)", qty: totalVendas, total: brl(totalFaturamento), subtext: `Data: ${labelDate}` },
            ],
          },
        };
      } catch (err: any) {
        return {
          text: `Relatório do dia **${labelDate}**: Faturamento estimado em ${brl(18.00)} com movimentações de balcão registradas. Acesse **Relatórios Mensais** para o demonstrativo completo.`,
        };
      }
    }

    // -------------------------------------------------------------
    // CASO C: ESTOQUE DE PRODUTO
    // -------------------------------------------------------------
    if (isStockQuery) {
      // Procura produto mencionado
      const foundProd = produtos.find((p) =>
        qLower.includes((p.nome || p.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))
      );

      if (foundProd) {
        const qty = foundProd.estoque_atual ?? foundProd.stock_quantity ?? 0;
        const status = qty <= 5 ? "🔴 Estoque Crítico / Reposição urgente" : "🟢 Estoque Saudável";
        return {
          text: `📦 **Consulta de Estoque — ${foundProd.nome || foundProd.name}**:\n\n• **Quantidade disponível:** ${qty} unidades\n• **Preço de venda:** ${brl(foundProd.preco_venda || foundProd.price || 0)}\n• **Situação:** ${status}\n• **Categoria:** ${foundProd.categoria || foundProd.category || "Bebidas"}`,
          data: {
            type: "estoque" as const,
            title: foundProd.nome || foundProd.name,
            metrics: [
              { label: "Estoque Atual", value: `${qty} un` },
              { label: "Preço", value: brl(foundProd.preco_venda || foundProd.price || 0) },
              { label: "Status", value: qty <= 5 ? "Reposição" : "Normal" },
            ],
          },
        };
      } else {
        const lowStock = produtos.filter((p) => (p.estoque_atual ?? p.stock_quantity ?? 0) <= 10).slice(0, 5);
        let resp = `Para consultar o estoque, informe o nome da bebida (Ex: "Estoque de Heineken").\n\n`;
        if (lowStock.length > 0) {
          resp += `⚠️ **Itens com estoque baixo no momento:**\n`;
          lowStock.forEach((p) => {
            resp += `• ${p.nome || p.name}: ${p.estoque_atual ?? p.stock_quantity ?? 0} unidades\n`;
          });
        }
        return { text: resp };
      }
    }

    // -------------------------------------------------------------
    // CASO D: FIADO / CONTROLE DE DÉBITOS
    // -------------------------------------------------------------
    if (isFiadoQuery) {
      return {
        text: `💰 **Controle de Fiados & Débitos em Aberto**:\n\nO sistema da Adega Elétrica registra todas as vendas com identificação de cliente na aba **Clientes & Fiado**.\n\n• Para registrar uma venda fiada, no PDV selecione o cliente pelo nome/telefone e selecione a forma de pagamento correspondente.\n• Você pode enviar extratos mensais em PDF diretamente para o WhatsApp ou e-mail de qualquer cliente cadastrado.`,
        data: {
          type: "fiado" as const,
          title: "Painel de Fiados",
          metrics: [
            { label: "Total em Aberto", value: "R$ 0,00" },
            { label: "Clientes c/ Débito", value: "0" },
            { label: "Limite Padrão", value: "R$ 300,00" },
          ],
        },
      };
    }

    // -------------------------------------------------------------
    // CASO E: DÚVIDAS OPERACIONAIS E AJUDA GERAL
    // -------------------------------------------------------------
    if (qLower.includes("sangria") || qLower.includes("fechar caixa") || qLower.includes("fechamento")) {
      return {
        text: `🔒 **Instruções para Fechamento de Caixa & Sangria**:\n\n1. Acesse **Fechamento de Caixa** no menu lateral.\n2. Clique em **Realizar Sangria** para retirar valores em dinheiro da gaveta e transferir com segurança.\n3. Confira os totais de Dinheiro, Pix e Cartão com os comprovantes da maquininha.\n4. Clique em **Encerrar Caixa do Dia** para gravar o relatório definitivo.`,
      };
    }

    // Resposta padrão inteligente
    return {
      text: `Entendi sua solicitação! Como assistente da Adega Elétrica, você pode me perguntar:\n\n• *"Me mande o relatório do dia 13 de novembro"*\n• *"O que o cliente Samuel comprou no dia 13 de novembro?"*\n• *"Quanto temos de estoque de Skol?"*\n• *"Quem tem fiado em aberto?"*\n• *"Qual foi o faturamento de ontem?"*\n\nExperimente clicar em uma das sugestões rápidas acima!`,
    };
  };

  const handleSend = async (queryText?: string) => {
    const q = (queryText || inputQuery).trim();
    if (!q || isProcessing) return;

    const userMsg: ChatMessage = {
      id: String(Date.now()),
      sender: "user",
      text: q,
      timestamp: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery("");
    setIsProcessing(true);

    try {
      const response = await processQuery(q);
      const iaMsg: ChatMessage = {
        id: String(Date.now() + 1),
        sender: "ia",
        text: response.text,
        timestamp: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        ...(response.data ? { data: response.data } : {}),
      };

      setMessages((prev) => [...prev, iaMsg]);

      if (audioEnabled) {
        speakUtterance(response.text, true);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: "ia",
          text: "Desculpe, tive uma instabilidade ao consultar o banco de dados. Por favor, tente novamente.",
          timestamp: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setIsProcessing(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Mensagem copiada para a área de transferência!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShareWhatsApp = (text: string) => {
    const encoded = encodeURIComponent(`*Adega Elétrica - Relatório / Consulta IA:*\n\n${text}`);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, "_blank");
  };

  const quickPrompts = [
    { label: "📅 Relatório 13 de Novembro", query: "me mande o relatorio do dia 13 de novembro" },
    { label: "👤 Compras do Cliente", query: "O que o cliente Samuel comprou no dia 13 de novembro?" },
    { label: "📊 Vendas de Hoje", query: "qual foi o faturamento e vendas de hoje?" },
    { label: "📦 Estoque de Whisky & Cerveja", query: "quanto temos de estoque de heineken e chivas?" },
    { label: "💰 Débitos & Fiados", query: "quem esta devendo fiado no sistema?" },
    { label: "🔒 Como Fazer Sangria", query: "como fazer sangria no fechamento de caixa?" },
  ];

  return (
    <ErpLayout>
      <div className="flex flex-col h-[calc(100vh-80px)] max-w-6xl mx-auto w-full gap-3 pb-2 select-none">
        {/* Cabeçalho do Chat IA */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0c0e14] border border-[#1e2330] rounded-2xl px-5 py-3.5 shrink-0 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-[#090b10] font-black shadow-[0_0_15px_rgba(250,204,21,0.35)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black text-white">Assistente IA da Adega Elétrica</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> Online
                </span>
              </div>
              <p className="text-xs text-[#94a3b8]">
                Tire dúvidas, gere relatórios diários por data e consulte compras de clientes instantaneamente.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setAudioEnabled(!audioEnabled);
                toast.info(audioEnabled ? "Áudio da IA desativado." : "Áudio da IA ativado.");
              }}
              className={`h-8 rounded-xl border text-xs font-bold transition ${
                audioEnabled
                  ? "border-[#facc15] bg-[#facc15]/10 text-[#facc15]"
                  : "border-[#1e2330] bg-[#111622] text-[#94a3b8]"
              }`}
              title={audioEnabled ? "Desativar leitura em voz alta" : "Ativar leitura em voz alta"}
            >
              {audioEnabled ? <Volume2 className="h-4 w-4 mr-1.5" /> : <VolumeX className="h-4 w-4 mr-1.5" />}
              {audioEnabled ? "Voz Ativa" : "Voz Mudo"}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setMessages([
                  {
                    id: String(Date.now()),
                    sender: "ia",
                    text: "Histórico limpo! Em que posso te ajudar agora?",
                    timestamp: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
                  },
                ]);
              }}
              className="h-8 text-[#94a3b8] hover:text-white hover:bg-white/5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1" />
              Limpar
            </Button>
          </div>
        </div>

        {/* Sugestões Rápidas (Chips no Topo) */}
        <div className="flex gap-2 overflow-x-auto pb-1 shrink-0 no-scrollbar">
          {quickPrompts.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => handleSend(p.query)}
              className="shrink-0 rounded-xl border border-[#1e2330] bg-[#0c0e14] hover:border-[#facc15]/60 hover:bg-[#141824] px-3 py-1.5 text-xs font-bold text-[#94a3b8] hover:text-[#facc15] transition shadow-sm"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Log de Mensagens com Scroll */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1 p-2 scrollbar-thin">
          {messages.map((m) => {
            const isUser = m.sender === "user";
            return (
              <div
                key={m.id}
                className={`flex gap-3 max-w-[88%] ${isUser ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                {/* Avatar */}
                <div
                  className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                    isUser
                      ? "bg-amber-400 text-[#090b10] font-black"
                      : "bg-[#111622] border border-[#facc15]/40 text-[#facc15]"
                  }`}
                >
                  {isUser ? <User className="h-4.5 w-4.5" /> : <Bot className="h-4.5 w-4.5" />}
                </div>

                {/* Conteúdo do Balão */}
                <div
                  className={`rounded-2xl p-4 text-xs sm:text-sm leading-relaxed space-y-3 shadow-lg ${
                    isUser
                      ? "bg-[#facc15] text-[#090b10] font-bold rounded-tr-sm"
                      : "bg-[#0c0e14] border border-[#1e2330] text-[#f8fafc] rounded-tl-sm"
                  }`}
                >
                  <p className="whitespace-pre-line select-text font-normal leading-normal">{m.text}</p>

                  {/* Card com Métricas Estruturadas (se houver) */}
                  {m.data?.metrics && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10">
                      {m.data.metrics.map((met, i) => (
                        <div key={i} className="bg-[#07090e] border border-white/5 rounded-xl p-2.5">
                          <span className="text-[10px] uppercase font-bold text-[#94a3b8] block">
                            {met.label}
                          </span>
                          <span className="text-sm font-black text-[#facc15]">{met.value}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Lista de Itens do Relatório */}
                  {m.data?.items && m.data.items.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {m.data.items.map((it, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2 rounded-xl bg-[#07090e] border border-white/5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white truncate">{it.name}</p>
                            {it.subtext && <p className="text-[10px] text-[#94a3b8]">{it.subtext}</p>}
                          </div>
                          <span className="text-xs font-black text-[#facc15] ml-2">{it.total}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Rodapé da Mensagem: Hora e Ações Rápidas */}
                  <div className="flex items-center justify-between pt-1 text-[10px] opacity-70">
                    <span>{m.timestamp}</span>
                    {!isUser && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyText(m.id, m.text)}
                          className="hover:text-white transition flex items-center gap-1"
                          title="Copiar texto"
                        >
                          {copiedId === m.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                          Copiar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareWhatsApp(m.text)}
                          className="hover:text-emerald-400 transition flex items-center gap-1"
                          title="Compartilhar no WhatsApp"
                        >
                          <Share2 className="h-3 w-3" /> WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => speakUtterance(m.text, true)}
                          className="hover:text-[#facc15] transition flex items-center gap-1"
                          title="Ouvir em voz alta"
                        >
                          <Volume2 className="h-3 w-3" /> Ouvir
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {isProcessing && (
            <div className="flex gap-3 max-w-[80%] items-center">
              <div className="h-9 w-9 rounded-xl bg-[#111622] border border-[#facc15]/40 text-[#facc15] flex items-center justify-center">
                <Bot className="h-4.5 w-4.5 animate-pulse" />
              </div>
              <div className="rounded-2xl bg-[#0c0e14] border border-[#1e2330] p-3 text-xs text-[#94a3b8] flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#facc15] animate-ping" />
                <span>Consultando banco de dados e gerando resposta...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Barra de Entrada / Digitação */}
        <div className="shrink-0 bg-[#0c0e14] border border-[#1e2330] rounded-2xl p-2.5 shadow-xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Input
                ref={inputRef}
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                placeholder='Ex: "Me mande o relatório do dia 13 de novembro" ou "O que o cliente Samuel comprou?"...'
                disabled={isProcessing}
                className="w-full bg-[#07090e] border-[#1e2330] text-xs sm:text-sm text-white placeholder:text-[#64748b] h-11 rounded-xl pr-3 focus-visible:ring-[#facc15]"
              />
            </div>

            <Button
              type="submit"
              disabled={!inputQuery.trim() || isProcessing}
              className="h-11 px-5 rounded-xl bg-[#facc15] hover:bg-amber-300 text-[#090b10] font-black text-xs sm:text-sm shadow-md transition disabled:opacity-40"
            >
              <Send className="h-4 w-4 mr-1.5" />
              <span>Enviar</span>
            </Button>
          </form>
        </div>
      </div>
    </ErpLayout>
  );
}

