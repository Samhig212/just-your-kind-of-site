import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Users,
  UserPlus,
  Search,
  FileText,
  Phone,
  Mail,
  CreditCard,
  Send,
  Calendar,
  DollarSign,
} from "lucide-react";
import { ErpLayout } from "@/components/erp-layout";
import { getClientes, createCliente, type ClienteBackend } from "@/services/api";
import { PdvClientReportModal } from "@/components/pdv-client-report-modal";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/clientes")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Clientes & Fiado — PDV Adega Elétrica" }],
  }),
  component: ClientesPage,
});

function ClientesPage() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [selectedClientForReport, setSelectedClientForReport] = useState<ClienteBackend | null>(null);

  // New client form states
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formCpf, setFormCpf] = useState("");

  const { data: rawClients = [], isLoading, refetch } = useQuery({
    queryKey: ["clientes-erp", search],
    queryFn: async () => {
      try {
        const res = await getClientes(search);
        return Array.isArray(res) ? res : [];
      } catch (e) {
        console.warn("Backend offline, retornando array vazio:", e);
        return [];
      }
    },
    staleTime: 5000,
  });

  const clients = useMemo(() => (Array.isArray(rawClients) ? rawClients : []), [rawClients]);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!formName.trim()) throw new Error("O nome do cliente é obrigatório");
      const payload: { nome: string; email?: string; telefone?: string; cpf?: string } = {
        nome: formName.trim(),
      };
      if (formEmail.trim()) payload.email = formEmail.trim();
      if (formPhone.trim()) payload.telefone = formPhone.trim();
      if (formCpf.trim()) payload.cpf = formCpf.trim();
      return await createCliente(payload);
    },
    onSuccess: () => {
      toast.success("Cliente cadastrado com sucesso!");
      setNewModalOpen(false);
      setFormName("");
      setFormEmail("");
      setFormPhone("");
      setFormCpf("");
      queryClient.invalidateQueries({ queryKey: ["clientes-erp"] });
    },
    onError: (err: any) => toast.error(err.message || "Erro ao cadastrar cliente"),
  });

  const handleOpenReport = (client: ClienteBackend) => {
    setSelectedClientForReport(client);
    setReportModalOpen(true);
  };

  const handleSendWhatsApp = (client: ClienteBackend) => {
    if (!client.telefone) {
      toast.error("Cliente não possui telefone cadastrado");
      return;
    }
    const cleanPhone = client.telefone.replace(/\D/g, "");
    const text = encodeURIComponent(
      `Olá ${client.nome}! Aqui é da Willian Adega Elétrica. Segue o extrato de compras e atendimento da sua conta conosco. Conte sempre com a gente!`
    );
    window.open(`https://wa.me/55${cleanPhone}?text=${text}`, "_blank");
  };

  return (
    <ErpLayout>
      <div className="space-y-4 max-w-7xl mx-auto">
        {/* Topo do Módulo */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0c0e14] border border-[#1e2330] rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black text-white">Clientes & Fiado</h1>
              <p className="text-xs text-[#94a3b8]">Cadastro, histórico de compras mensais e emissão de extratos</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#facc15] hover:bg-amber-300 px-4 py-2 text-xs font-black text-[#090b10] shadow-[0_4px_16px_rgba(250,204,21,0.25)] transition"
          >
            <UserPlus className="h-4 w-4" />
            <span>Novo Cliente</span>
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Base de Clientes</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-black text-white">{clients.length}</span>
              <Users className="h-4 w-4 text-[#facc15]" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Clientes com Telefone</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-black text-emerald-400">
                {clients.filter((c) => !!c.telefone).length}
              </span>
              <Phone className="h-4 w-4 text-emerald-400" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] p-3.5">
            <span className="text-[11px] font-bold uppercase text-[#94a3b8]">Disparos de Relatórios</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-black text-[#facc15]">Ativo (MySQL)</span>
              <FileText className="h-4 w-4 text-[#facc15]" />
            </div>
          </div>
        </div>

        {/* Busca */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#94a3b8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, telefone ou CPF..."
            className="h-10 w-full rounded-xl border border-[#1e2330] bg-[#0c0e14] pl-9 pr-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
          />
        </div>

        {/* Tabela de Clientes */}
        <div className="rounded-2xl border border-[#1e2330] bg-[#0c0e14] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#94a3b8]">
              <thead className="bg-[#07090e] border-b border-[#181c28] text-[11px] uppercase font-bold text-[#64748b]">
                <tr>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Telefone</th>
                  <th className="px-4 py-3">E-mail</th>
                  <th className="px-4 py-3">CPF</th>
                  <th className="px-4 py-3 text-right">Ações & Relatórios</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#181c28]">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      Carregando clientes do banco MySQL...
                    </td>
                  </tr>
                ) : clients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      Nenhum cliente cadastrado ainda. Clique em "+ Novo Cliente" para cadastrar.
                    </td>
                  </tr>
                ) : (
                  clients.map((c) => (
                    <tr key={c.id} className="hover:bg-[#121622] transition">
                      <td className="px-4 py-3 font-bold text-white flex items-center gap-2">
                        <div className="h-7 w-7 rounded-full bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400 text-xs">
                          {c.nome.charAt(0).toUpperCase()}
                        </div>
                        <span>{c.nome}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-white">
                        {c.telefone || "—"}
                      </td>
                      <td className="px-4 py-3 text-[11px]">
                        {c.email || "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {c.cpf || "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenReport(c)}
                            className="flex items-center gap-1.5 rounded-lg border border-[#1e2330] bg-[#07090e] px-2.5 py-1.5 text-[11px] font-bold text-[#facc15] hover:bg-[#facc15]/10 hover:border-[#facc15] transition"
                            title="Ver relatório mensal de compras"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Relatório Mensal</span>
                          </button>

                          {c.telefone && (
                            <button
                              type="button"
                              onClick={() => handleSendWhatsApp(c)}
                              className="h-7 w-7 rounded-lg border border-emerald-500/30 bg-emerald-950/20 grid place-items-center text-emerald-400 hover:bg-emerald-900/30 hover:text-emerald-300 transition"
                              title="Enviar mensagem no WhatsApp"
                            >
                              <Send className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal de Cadastro de Cliente */}
      <Dialog open={newModalOpen} onOpenChange={setNewModalOpen}>
        <DialogContent className="max-w-md rounded-2xl border-[#1e2330] bg-[#0c0e14] text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-black">
              <UserPlus className="h-5 w-5 text-[#facc15]" />
              Novo Cliente
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                Nome Completo *
              </label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Carlos Eduardo da Silva"
                className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                  Telefone / WhatsApp
                </label>
                <input
                  type="text"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                  CPF
                </label>
                <input
                  type="text"
                  value={formCpf}
                  onChange={(e) => setFormCpf(e.target.value)}
                  placeholder="000.000.000-00"
                  className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#94a3b8] uppercase mb-1">
                E-mail (Opcional)
              </label>
              <input
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="cliente@email.com"
                className="h-9 w-full rounded-xl border border-[#1e2330] bg-[#07090e] px-3 text-xs text-white placeholder:text-[#64748b] focus:border-[#facc15] outline-none"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNewModalOpen(false)}
              className="border-[#1e2330] bg-transparent text-[#94a3b8] hover:text-white"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate()}
              className="bg-[#facc15] text-[#090b10] hover:bg-amber-300 font-bold"
            >
              {createMutation.isPending ? "Cadastrando..." : "Cadastrar Cliente"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Relatório Mensal do Cliente */}
      <PdvClientReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        cliente={selectedClientForReport}
      />
    </ErpLayout>
  );
}

