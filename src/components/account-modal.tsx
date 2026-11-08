import { useEffect, useState, type FormEvent } from "react";
import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
  Save,
  LogOut,
  ChevronRight,
  ArrowLeft,
  FileText,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  getSavedCustomer,
  saveCustomer,
  getCustomerSession,
  saveCustomerSession,
  formatPhone,
  formatCep,
  formatCpfCnpj,
  type CustomerProfile,
} from "@/lib/cart";

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
}

export function AccountModal({ open, onClose, onSignOut }: AccountModalProps) {
  const [profile, setProfile] = useState<CustomerProfile>(() => getSavedCustomer());
  const [activeTab, setActiveTab] = useState<"menu" | "dados" | "enderecos">("menu");
  const [saving, setSaving] = useState(false);
  const [searchingCep, setSearchingCep] = useState(false);

  useEffect(() => {
    if (open) {
      const saved = getSavedCustomer();
      const session = getCustomerSession();
      setProfile({
        ...saved,
        name: saved.name || session?.name || "",
        email: saved.email || session?.email || "",
        phone: saved.phone || session?.phone || "",
        document: saved.document || "",
      });
      setActiveTab("menu");
    }
  }, [open]);

  if (!open) return null;

  const firstLetter = (profile.name.trim()[0] || profile.email.trim()[0] || "C").toUpperCase();

  const updateField = (patch: Partial<CustomerProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  };

  const searchCep = async (cepValue: string) => {
    const clean = cepValue.replace(/\D/g, "");
    if (clean.length !== 8) return;
    setSearchingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const data = await res.json();
      if (!data.erro) {
        updateField({
          street: data.logradouro || profile.street,
          neighborhood: data.bairro || profile.neighborhood,
          city: data.localidade || profile.city,
        });
        toast.success("Endereço preenchido pelo CEP!");
      }
    } catch {
      // ignore network error
    } finally {
      setSearchingCep(false);
    }
  };

  const handleSavePersonalData = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile.name.trim()) {
      toast.error("Informe seu nome completo.");
      return;
    }
    setSaving(true);
    try {
      saveCustomer(profile);
      saveCustomerSession({
        isLoggedIn: true,
        email: profile.email,
        name: profile.name,
        phone: profile.phone,
      });

      await supabase.auth
        .updateUser({
          data: {
            full_name: profile.name,
            name: profile.name,
            phone: profile.phone,
            document: profile.document,
          },
        })
        .catch(() => {});

      toast.success("Dados pessoais atualizados com sucesso!");
      setActiveTab("menu");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAddress = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      saveCustomer(profile);

      await supabase.auth
        .updateUser({
          data: {
            cep: profile.cep,
            street: profile.street,
            number: profile.number,
            complement: profile.complement,
            neighborhood: profile.neighborhood,
            city: profile.city,
            reference: profile.reference,
          },
        })
        .catch(() => {});

      toast.success("Endereço de entrega atualizado com sucesso!");
      setActiveTab("menu");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOutClick = () => {
    onClose();
    onSignOut();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-border/80 bg-card p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full bg-secondary text-muted-foreground transition hover:text-foreground"
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </button>

        {/* ============================================================ */}
        {/* TELA 1: MENU PRINCIPAL (ESTILO REFERÊNCIA ENVIADA PELO USUÁRIO) */}
        {/* ============================================================ */}
        {activeTab === "menu" && (
          <div>
            {/* Cabeçalho da Conta */}
            <div className="flex items-center gap-4 border-b border-border/60 pb-5">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-primary bg-electric font-display text-xl font-black text-primary-foreground shadow-glow">
                {firstLetter}
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                  <CheckCircle2 className="h-3 w-3" /> Conta Conectada
                </span>
                <h2 id="account-modal-title" className="mt-1 truncate font-display text-xl font-extrabold text-foreground">
                  {profile.name || "Minha Conta"}
                </h2>
                <p className="truncate text-xs text-muted-foreground">{profile.email || "Cliente cadastrado"}</p>
              </div>
            </div>

            {/* Lista de Opções Principais: Dados pessoais & Endereços */}
            <div className="mt-6 space-y-3.5">
              {/* Card 1: Dados pessoais */}
              <button
                type="button"
                onClick={() => setActiveTab("dados")}
                className="group flex w-full items-center justify-between rounded-2xl border border-border/80 bg-secondary/50 p-4 text-left transition-all duration-200 hover:border-primary/70 hover:bg-secondary"
              >
                <div className="flex items-center gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card text-muted-foreground transition-colors group-hover:text-primary">
                    <User className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-bold text-foreground text-base">Dados pessoais</h3>
                    <p className="text-xs text-muted-foreground">Nome, e-mail, telefone, cpf/cnpj</p>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </button>

              {/* Card 2: Endereços */}
              <button
                type="button"
                onClick={() => setActiveTab("enderecos")}
                className="group flex w-full items-center justify-between rounded-2xl border border-border/80 bg-secondary/50 p-4 text-left transition-all duration-200 hover:border-primary/70 hover:bg-secondary"
              >
                <div className="flex items-center gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card text-muted-foreground transition-colors group-hover:text-primary">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-bold text-foreground text-base">Endereços</h3>
                    <p className="text-xs text-muted-foreground">Endereços de entrega</p>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </button>
            </div>

            {/* Opção: Encerrar sessão */}
            <div className="mt-8 border-t border-border/60 pt-5">
              <button
                type="button"
                onClick={handleSignOutClick}
                className="inline-flex items-center gap-2.5 text-sm font-semibold text-muted-foreground transition hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                <span>Encerrar sessão</span>
              </button>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TELA 2: FORMULÁRIO DE DADOS PESSOAIS                          */}
        {/* ============================================================ */}
        {activeTab === "dados" && (
          <form onSubmit={handleSavePersonalData}>
            <div className="flex items-center justify-between border-b border-border/60 pb-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("menu")}
                  className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-muted-foreground hover:text-foreground"
                  aria-label="Voltar para opções"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <h3 className="font-display text-lg font-extrabold text-foreground">Dados pessoais</h3>
                  <p className="text-xs text-muted-foreground">Gerencie suas informações de cadastro</p>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={profile.name}
                  onChange={(e) => updateField({ name: e.target.value })}
                  placeholder="Seu nome completo"
                  className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Mail className="mr-1 inline h-3.5 w-3.5" /> E-mail de Cadastro *
                </label>
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => updateField({ email: e.target.value })}
                  placeholder="seu@email.com"
                  className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <Phone className="mr-1 inline h-3.5 w-3.5" /> WhatsApp / Telefone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={profile.phone}
                    onChange={(e) => updateField({ phone: formatPhone(e.target.value) })}
                    placeholder="(11) 99999-9999"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <FileText className="mr-1 inline h-3.5 w-3.5" /> CPF / CNPJ
                  </label>
                  <input
                    type="text"
                    value={profile.document || ""}
                    onChange={(e) => updateField({ document: formatCpfCnpj(e.target.value) })}
                    placeholder="000.000.000-00"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 flex justify-end gap-3 border-t border-border/60 pt-5">
              <Button type="button" variant="outline" onClick={() => setActiveTab("menu")} className="rounded-xl">
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-electric font-bold text-primary-foreground shadow-glow gap-2"
              >
                <Save className="h-4 w-4" />
                {saving ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </div>
          </form>
        )}

        {/* ============================================================ */}
        {/* TELA 3: FORMULÁRIO DE ENDEREÇOS DE ENTREGA                   */}
        {/* ============================================================ */}
        {activeTab === "enderecos" && (
          <form onSubmit={handleSaveAddress}>
            <div className="flex items-center justify-between border-b border-border/60 pb-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("menu")}
                  className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-muted-foreground hover:text-foreground"
                  aria-label="Voltar para opções"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <h3 className="font-display text-lg font-extrabold text-foreground">Endereços de entrega</h3>
                  <p className="text-xs text-muted-foreground">Configure o endereço para receber seus pedidos</p>
                </div>
              </div>
              {searchingCep && (
                <span className="text-xs font-semibold text-primary animate-pulse">Buscando CEP...</span>
              )}
            </div>

            <div className="mt-6 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">CEP</label>
                  <input
                    type="text"
                    value={profile.cep}
                    onChange={(e) => {
                      const formatted = formatCep(e.target.value);
                      updateField({ cep: formatted });
                      if (formatted.replace(/\D/g, "").length === 8) {
                        searchCep(formatted);
                      }
                    }}
                    placeholder="00000-000"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Rua / Avenida
                  </label>
                  <input
                    type="text"
                    value={profile.street}
                    onChange={(e) => updateField({ street: e.target.value })}
                    placeholder="Ex: Rua Coleirinha"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Número</label>
                  <input
                    type="text"
                    value={profile.number}
                    onChange={(e) => updateField({ number: e.target.value })}
                    placeholder="65A"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Complemento
                  </label>
                  <input
                    type="text"
                    value={profile.complement}
                    onChange={(e) => updateField({ complement: e.target.value })}
                    placeholder="Casa / Apto / Bloco"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Bairro</label>
                  <input
                    type="text"
                    value={profile.neighborhood}
                    onChange={(e) => updateField({ neighborhood: e.target.value })}
                    placeholder="Marsilac / Vargem Grande"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Cidade</label>
                  <input
                    type="text"
                    value={profile.city}
                    onChange={(e) => updateField({ city: e.target.value })}
                    placeholder="São Paulo"
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Ponto de Referência
                  </label>
                  <input
                    type="text"
                    value={profile.reference}
                    onChange={(e) => updateField({ reference: e.target.value })}
                    placeholder="Próximo à pracinha..."
                    className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 flex justify-end gap-3 border-t border-border/60 pt-5">
              <Button type="button" variant="outline" onClick={() => setActiveTab("menu")} className="rounded-xl">
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-electric font-bold text-primary-foreground shadow-glow gap-2"
              >
                <Save className="h-4 w-4" />
                {saving ? "Salvando..." : "Salvar Endereço"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
