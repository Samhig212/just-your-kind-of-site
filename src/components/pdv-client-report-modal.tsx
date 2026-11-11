import { useState, useEffect } from "react";
import {
  FileText,
  Calendar,
  ShoppingBag,
  CreditCard,
  X,
  Share2,
  Clock,
  Printer,
  ChevronLeft,
  ChevronRight,
  Loader2,
  User,
  Phone,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getRelatorioMensalCliente,
  type ClienteBackend,
  type RelatorioMensalCliente,
} from "@/services/api";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

interface PdvClientReportModalProps {
  open: boolean;
  onClose: () => void;
  cliente: ClienteBackend | null;
}

export function PdvClientReportModal({ open, onClose, cliente }: PdvClientReportModalProps) {
  const hoje = new Date();
  const [selectedMonth, setSelectedMonth] = useState(hoje.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(hoje.getFullYear());
  const [report, setReport] = useState<RelatorioMensalCliente | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!open || !cliente) return;

    let isMounted = true;
    setIsLoading(true);

    getRelatorioMensalCliente(cliente.id, selectedMonth, selectedYear)
      .then((data) => {
        if (isMounted) setReport(data);
      })
      .catch((err) => {
        console.warn("Erro ao buscar relatório mensal:", err);
        toast.error("Não foi possível carregar o relatório mensal do cliente.");
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [open, cliente, selectedMonth, selectedYear]);

  if (!cliente) return null;

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleShareWhatsApp = () => {
    if (!report || report.quantidade_pedidos === 0) {
      toast.info("Não há vendas neste mês para compartilhar.");
      return;
    }

    const linhas = [
      `📊 *RELATÓRIO MENSAL DE COMPRAS - WILLIAN ADEGA ELÉTRICA*`,
      `👤 *Cliente:* ${cliente.nome}`,
      `📅 *Período:* ${MONTH_NAMES[selectedMonth - 1]} / ${selectedYear}`,
      `────────────────────────`,
      `💰 *Total Gasto no Mês:* ${report.total_gasto_formatado}`,
      `📦 *Quantidade de Pedidos:* ${report.quantidade_pedidos}`,
      `────────────────────────`,
      `📋 *HISTÓRICO DE PEDIDOS:*`,
    ];

    report.pedidos.forEach((p, idx) => {
      const dt = new Date(p.data_venda).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
      linhas.push(
        `\n• *Pedido #${p.id}* em ${dt} (${p.forma_pagamento.toUpperCase()}) - ${brl(p.valor_total)}`
      );
      p.itens.forEach((it) => {
        linhas.push(`   - ${it.quantidade}x ${it.produto_nome} (${brl(it.preco_unitario)}) = ${brl(it.total_item)}`);
      });
    });

    linhas.push(`\n────────────────────────`);
    linhas.push(`_Agradecemos a sua preferência e parceria constante!_`);

    const msg = linhas.join("\n");
    const phone = cliente.telefone?.replace(/\D/g, "");
    const url = phone
      ? `https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;

    window.open(url, "_blank");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl p-6">
        <DialogHeader className="border-b border-border/70 pb-4">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2 text-lg font-extrabold text-foreground">
              <FileText className="h-5 w-5 text-primary" /> Relatório Mensal de Compras
            </DialogTitle>
          </div>

          {/* Dados do Cliente */}
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-card/80 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-foreground">
              <User className="h-4 w-4 text-primary" />
              <span>{cliente.nome}</span>
            </div>
            {cliente.telefone && (
              <span className="flex items-center gap-1 text-muted-foreground">
                <Phone className="h-3.5 w-3.5" /> {cliente.telefone}
              </span>
            )}
            {cliente.email && (
              <span className="flex items-center gap-1 text-muted-foreground">
                <Mail className="h-3.5 w-3.5" /> {cliente.email}
              </span>
            )}
            {cliente.cpf && (
              <span className="rounded bg-secondary px-2 py-0.5 text-[10px] font-bold">
                CPF: {cliente.cpf}
              </span>
            )}
          </div>

          {/* Navegação de Mês e Ano */}
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="grid h-8 w-8 place-items-center rounded-xl border border-border/70 bg-background text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-display text-sm font-extrabold uppercase tracking-wider text-foreground">
                {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
              </span>
              <button
                type="button"
                onClick={handleNextMonth}
                className="grid h-8 w-8 place-items-center rounded-xl border border-border/70 bg-background text-muted-foreground hover:text-foreground"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleShareWhatsApp}
                className="rounded-xl border-green-600/40 text-green-500 hover:bg-green-600/10 hover:text-green-400 font-bold text-xs"
              >
                <Share2 className="h-3.5 w-3.5 mr-1" /> Enviar no WhatsApp
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Corpo do Relatório */}
        {isLoading ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            <Loader2 className="mx-auto h-8 w-8 text-primary animate-spin mb-2" />
            Carregando relatório mensal do MySQL...
          </div>
        ) : !report || report.quantidade_pedidos === 0 ? (
          <div className="py-10 text-center">
            <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground/40 mb-2" />
            <p className="font-bold text-foreground">Nenhuma compra registrada neste mês</p>
            <p className="text-xs text-muted-foreground mt-1">
              {cliente.nome} não possui vendas concluídas em {MONTH_NAMES[selectedMonth - 1]} de {selectedYear}.
            </p>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            {/* Cards de Resumo */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-primary/30 bg-primary/10 p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                  Total Gasto no Mês
                </span>
                <span className="font-display text-2xl font-black text-primary">
                  {report.total_gasto_formatado}
                </span>
              </div>
              <div className="rounded-2xl border border-border/70 bg-card/90 p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                  Pedidos Concluídos
                </span>
                <span className="font-display text-2xl font-black text-foreground">
                  {report.quantidade_pedidos}
                </span>
              </div>
            </div>

            {/* Lista Detalhada de Compras */}
            <div className="space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                Detalhamento dos Pedidos
              </h4>

              {report.pedidos.map((pedido) => (
                <div
                  key={pedido.id}
                  className="rounded-2xl border border-border/80 bg-card/60 p-4 space-y-2.5 transition hover:border-primary/50"
                >
                  <div className="flex items-center justify-between border-b border-border/50 pb-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground">Pedido #{pedido.id}</span>
                      <span className="rounded bg-secondary px-2 py-0.5 text-[10px] font-extrabold text-foreground uppercase">
                        {pedido.forma_pagamento}
                      </span>
                    </div>
                    <span className="text-muted-foreground flex items-center gap-1 text-[11px]">
                      <Clock className="h-3 w-3" />
                      {new Date(pedido.data_venda).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  {/* Itens do Pedido */}
                  <div className="space-y-1">
                    {pedido.itens.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-xs text-foreground py-0.5"
                      >
                        <span className="truncate pr-2">
                          <strong className="text-primary">{item.quantidade}x</strong> {item.produto_nome}
                        </span>
                        <span className="font-semibold shrink-0">{brl(item.total_item)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Subtotal e Total */}
                  <div className="flex items-center justify-between border-t border-border/40 pt-2 text-xs font-bold">
                    <span className="text-muted-foreground">
                      {pedido.taxa_entrega > 0 ? `(Com frete ${brl(pedido.taxa_entrega)})` : "Balcão"}
                    </span>
                    <span className="text-sm font-extrabold text-primary">
                      Total: {brl(pedido.valor_total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

