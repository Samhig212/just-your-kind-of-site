import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { RefreshCw, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dailySales, setOrderStatus } from "@/lib/store.functions";
import { summarizeSales } from "@/lib/store-rules";
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function SalesReport() {
  const [day, setDay] = useState(() =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()),
  );
  const [source, setSource] = useState("all");
  const fetchSales = useServerFn(dailySales);
  const update = useServerFn(setOrderStatus);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["dailySales", day],
    queryFn: () => fetchSales({ data: { day } }),
    refetchInterval: 30000,
  });
  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "confirmed" | "cancelled" }) =>
      update({ data: { id, status } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dailySales"] });
      qc.invalidateQueries({ queryKey: ["todaySales"] });
      toast.success("Pedido atualizado.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const sales = (q.data ?? []).filter((s) => source === "all" || s.source === source);
  const summary = summarizeSales(sales);
  return (
    <section className="mt-8 border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg">Vendas por dia</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-label="Data do relatório"
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="rounded-lg border bg-background px-3 py-2"
          />
          <select
            aria-label="Origem das vendas"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="rounded-lg border bg-background px-3 py-2"
          >
            <option value="all">Todas as origens</option>
            <option value="site">Site</option>
            <option value="pdv">PDV</option>
          </select>
          <Button
            variant="outline"
            size="icon"
            aria-label="Atualizar relatório"
            onClick={() => q.refetch()}
          >
            <RefreshCw />
          </Button>
        </div>
      </div>
      <dl className="my-5 grid grid-cols-3 gap-3">
        <div>
          <dt className="text-sm text-muted-foreground">Faturamento confirmado</dt>
          <dd className="text-xl font-bold text-primary">{brl(summary.revenue)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Pedidos</dt>
          <dd className="text-xl font-bold">{summary.orders}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Itens vendidos</dt>
          <dd className="text-xl font-bold">{summary.items}</dd>
        </div>
      </dl>
      {summary.best.length > 0 && (
        <div className="mb-5">
          <h3 className="font-bold">Mais vendidos</h3>
          <p className="text-sm text-muted-foreground">
            {summary.best
              .slice(0, 5)
              .map(([name, qty]) => `${name} (${qty})`)
              .join(" · ")}
          </p>
        </div>
      )}
      {q.isPending && <p>Carregando vendas...</p>}
      {q.error && <p className="text-destructive">Não foi possível carregar o relatório.</p>}
      {!q.isPending && !sales.length && (
        <p className="text-muted-foreground">Nenhum pedido nesta data.</p>
      )}
      <div className="space-y-3">
        {sales.map((s) => (
          <article key={s.id} className="rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-bold">
                  Pedido {s.id.slice(0, 8).toUpperCase()} · {s.source === "site" ? "Site" : "PDV"}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {new Date(s.created_at).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}{" "}
                  · {s.payment_method}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold">{brl(s.total)}</p>
                <p className="text-sm text-primary">
                  {s.status === "pending"
                    ? "Pendente"
                    : s.status === "confirmed"
                      ? "Confirmado"
                      : "Cancelado"}
                </p>
              </div>
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {s.sale_items.map((i, n) => (
                <li key={n} className="flex justify-between gap-3">
                  <span>
                    {i.quantity}× {i.name} · {brl(i.unit_price)}
                  </span>
                  <span className="shrink-0">{brl(i.unit_price * i.quantity)}</span>
                </li>
              ))}
            </ul>
            {s.status === "pending" && (
              <div className="mt-3 flex gap-2">
                <Button
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate({ id: s.id, status: "confirmed" })}
                >
                  <Check />
                  Confirmar venda
                </Button>
                <Button
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate({ id: s.id, status: "cancelled" })}
                >
                  <X />
                  Cancelar pedido
                </Button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
