import { useEffect, useState, type FormEvent } from "react";
import { X, User, Phone, Mail, MapPin, Save, LogOut, CheckCircle2 } from "lucide-react";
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
  type CustomerProfile,
} from "@/lib/cart";

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
}

export function AccountModal({ open, onClose, onSignOut }: AccountModalProps) {
  const [profile, setProfile] = useState<CustomerProfile>(() => getSavedCustomer());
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
      });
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

  const handleSave = async (e: FormEvent) => {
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

      toast.success("Dados da sua conta atualizados com sucesso!");
      onClose();
    } finally {
      setSaving(false);
    }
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

        {/* Cabeçalho Minha Conta */}
        <div className="flex items-center gap-4 border-b border-border/60 pb-5">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-primary bg-electric font-display text-xl font-black text-primary-foreground shadow-glow">
            {firstLetter}
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
              <CheckCircle2 className="h-3 w-3" /> Conta Verificada
            </span>
            <h2 id="account-modal-title" className="mt-1 truncate font-display text-xl font-extrabold text-foreground">
              Minha Conta
            </h2>
            <p className="truncate text-xs text-muted-foreground">{profile.email || "Cliente cadastrado"}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          {/* Dados Pessoais */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
              <User className="h-4 w-4" /> Informações Pessoais
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Nome Completo *</label>
                <input
                  type="text"
                  required
                  value={profile.name}
                  onChange={(e) => updateField({ name: e.target.value })}
                  placeholder="Seu nome completo"
                  className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  <Phone className="mr-1 inline h-3 w-3" /> WhatsApp / Telefone *
                </label>
                <input
                  type="tel"
                  required
                  value={profile.phone}
                  onChange={(e) => updateField({ phone: formatPhone(e.target.value) })}
                  placeholder="(11) 99999-9999"
                  className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                <Mail className="mr-1 inline h-3 w-3" /> E-mail de Cadastro
              </label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => updateField({ email: e.target.value })}
                placeholder="seu@email.com"
                className="mt-1 h-10 w-full rounded-xl border bg-background/60 px-3 text-sm text-muted-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Endereço de Entrega Salvo */}
          <div className="space-y-3 border-t border-border/60 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
                <MapPin className="h-4 w-4" /> Endereço Padrão de Entrega
              </h3>
              {searchingCep && (
                <span className="text-[11px] font-medium text-primary animate-pulse">
                  Buscando CEP...
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">CEP</label>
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
                  className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-muted-foreground">Rua / Avenida</label>
                <input
                  type="text"
                  value={profile.street}
                  onChange={(e) => updateField({ street: e.target.value })}
                  placeholder="Ex: Av. Paulista"
                  className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Número</label>
                <input
                  type="text"
                  value={profile.number}
                  onChange={(e) => updateField({ number: e.target.value })}
                  placeholder="123"
                  className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Complemento</label>
                <input
                  type="text"
                  value={profile.complement}
                  onChange={(e) => updateField({ complement: e.target.value })}
                  placeholder="Apto / Bloco"
                  className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Bairro</label>
                <input
                  type="text"
                  value={profile.neighborhood}
                  onChange={(e) => updateField({ neighborhood: e.target.value })}
                  placeholder="Seu bairro"
                  className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Cidade</label>
                <input
                  type="text"
                  value={profile.city}
                  onChange={(e) => updateField({ city: e.target.value })}
                  placeholder="São Paulo"
                  className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Ponto de Referência</label>
                <input
                  type="text"
                  value={profile.reference}
                  onChange={(e) => updateField({ reference: e.target.value })}
                  placeholder="Próximo a..."
                  className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex flex-col-reverse gap-3 border-t border-border/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignOut();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-bold text-destructive transition hover:bg-destructive/20"
            >
              <LogOut className="h-4 w-4" /> Sair da Conta
            </button>

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose} className="rounded-xl">
                Fechar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-electric font-bold text-primary-foreground shadow-glow gap-2"
              >
                <Save className="h-4 w-4" />
                {saving ? "Salvando..." : "Salvar Informações"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

