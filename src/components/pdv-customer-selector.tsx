import { useState, useEffect, useRef } from "react";
import { User, UserPlus, Search, X, Check, FileText, Phone, Mail, CreditCard, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  getClientes,
  createCliente,
  type ClienteBackend,
} from "@/services/api";

interface PdvCustomerSelectorProps {
  selectedCustomer: ClienteBackend | null;
  onSelectCustomer: (cliente: ClienteBackend | null) => void;
  observation: string;
  onChangeObservation: (obs: string) => void;
  onOpenReport?: (cliente: ClienteBackend) => void;
}

export function PdvCustomerSelector({
  selectedCustomer,
  onSelectCustomer,
  observation,
  onChangeObservation,
  onOpenReport,
}: PdvCustomerSelectorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [clients, setClients] = useState<ClienteBackend[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Modal Novo Cliente
  const [modalOpen, setModalOpen] = useState(false);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fecha dropdown ao clicar fora
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Busca clientes conforme o usuário digita
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await getClientes(searchTerm.trim());
        setClients(Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn("Erro ao buscar clientes no backend:", err);
      } finally {
        setIsLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchTerm, isOpen]);

  const handleSelect = (c: ClienteBackend) => {
    onSelectCustomer(c);
    setSearchTerm("");
    setIsOpen(false);
    toast.success(`Cliente ${c.nome} selecionado na comanda!`);
  };

  const handleClearCustomer = () => {
    onSelectCustomer(null);
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      toast.error("O nome do cliente é obrigatório.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: { nome: string; email?: string; telefone?: string; cpf?: string } = {
        nome: nome.trim(),
      };
      if (telefone.trim()) payload.telefone = telefone.trim();
      if (email.trim()) payload.email = email.trim();
      if (cpf.trim()) payload.cpf = cpf.trim();

      const res = await createCliente(payload);

      toast.success(res.mensagem || "Cliente cadastrado com sucesso no MySQL!");
      onSelectCustomer(res.cliente);
      setModalOpen(false);
      setNome("");
      setTelefone("");
      setEmail("");
      setCpf("");
    } catch (err: any) {
      toast.error(err.message || "Falha ao cadastrar cliente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <User className="h-3.5 w-3.5 text-primary" /> Identificação do Cliente
        </label>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
        >
          <UserPlus className="h-3 w-3" /> + Novo Cliente
        </button>
      </div>

      {/* Cliente Selecionado */}
      {selectedCustomer ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/10 p-2 text-xs">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 font-bold text-foreground truncate">
              <span className="truncate">{selectedCustomer.nome}</span>
              {selectedCustomer.cpf && (
                <span className="text-[10px] text-muted-foreground font-normal">
                  ({selectedCustomer.cpf})
                </span>
              )}
            </div>
            {selectedCustomer.telefone && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Phone className="h-2.5 w-2.5" /> {selectedCustomer.telefone}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1">
            {onOpenReport && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onOpenReport(selectedCustomer)}
                className="h-7 px-2 text-[11px] border-primary/30 text-primary hover:bg-primary/20"
                title="Ver Relatório Mensal de Compras"
              >
                <FileText className="h-3 w-3 mr-1" /> Relatório
              </Button>
            )}
            <button
              type="button"
              onClick={handleClearCustomer}
              className="grid h-6 w-6 place-items-center rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
              title="Remover cliente da comanda"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* Campo de Autocomplete / Busca */
        <div className="relative" ref={dropdownRef}>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setIsOpen(true);
              }}
              placeholder="Buscar cliente por nome, telefone ou CPF..."
              className="h-8 w-full rounded-xl border border-border/70 bg-background/80 pl-8 pr-3 text-xs outline-none focus:border-primary placeholder:text-muted-foreground/60"
            />
            {isLoading && (
              <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary animate-spin" />
            )}
          </div>

          {/* Lista de Autocomplete */}
          {isOpen && (
            <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-56 overflow-y-auto rounded-xl border border-border/80 bg-card p-1 shadow-xl backdrop-blur-xl">
              {clients.length === 0 ? (
                <div className="p-3 text-center text-xs text-muted-foreground">
                  {isLoading ? (
                    "Buscando clientes..."
                  ) : (
                    <>
                      Nenhum cliente encontrado.
                      <button
                        type="button"
                        onClick={() => {
                          setNome(searchTerm);
                          setIsOpen(false);
                          setModalOpen(true);
                        }}
                        className="block w-full mt-1.5 font-bold text-primary hover:underline text-xs"
                      >
                        + Cadastrar &quot;{searchTerm || "novo cliente"}&quot;
                      </button>
                    </>
                  )}
                </div>
              ) : (
                clients.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelect(c)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition hover:bg-primary/10 hover:text-primary group"
                  >
                    <div className="truncate">
                      <p className="font-bold text-foreground group-hover:text-primary truncate">
                        {c.nome}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {c.telefone || c.email || c.cpf || "Sem contato informado"}
                      </p>
                    </div>
                    <Check className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 text-primary shrink-0" />
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Campo Opcional de Observação da Comanda */}
      <input
        type="text"
        value={observation}
        onChange={(e) => onChangeObservation(e.target.value)}
        placeholder="Observação da comanda (ex: mesa 4, entregar no portão)..."
        className="h-7 w-full rounded-lg border border-border/60 bg-background/60 px-2.5 text-[11px] outline-none focus:border-primary placeholder:text-muted-foreground/50"
      />

      {/* Modal: Cadastro Rápido de Novo Cliente */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-foreground">
              <UserPlus className="h-5 w-5 text-primary" /> Cadastrar Novo Cliente no PDV
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateCustomer} className="space-y-3 pt-2">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                Nome Completo *
              </label>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: João da Silva"
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Telefone / WhatsApp
                </label>
                <input
                  type="text"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  CPF (Opcional)
                </label>
                <input
                  type="text"
                  value={cpf}
                  onChange={(e) => setCpf(e.target.value)}
                  placeholder="000.000.000-00"
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                E-mail (Opcional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cliente@email.com"
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="rounded-xl"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !nome.trim()}
                className="rounded-xl bg-electric font-bold text-primary-foreground shadow-glow"
              >
                {isSubmitting ? "Salvando..." : "Salvar e Selecionar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

