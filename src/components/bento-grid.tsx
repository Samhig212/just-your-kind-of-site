import { Zap, Snowflake, CreditCard, ShieldCheck, MessageCircle, Star, Sparkles, MapPin, ExternalLink } from "lucide-react";
import { STORE_ADDRESS, STORE_MAPS_URL } from "@/lib/cart";

interface BentoGridProps {
  onSelectRegion?: (name: string) => void;
}

export function BentoGrid({ onSelectRegion }: BentoGridProps) {
  return (
    <section aria-labelledby="bento-title" className="mx-auto max-w-6xl px-5 py-8 md:py-14">
      {/* Cabeçalho da Seção com Tipografia Expressiva e Gradientes Sutis */}
      <div className="mb-8 text-center sm:text-left">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-primary backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 animate-pulse" />
          Padrão Willian Adega Elétrica
        </div>
        <h2 id="bento-title" className="mt-3 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl md:text-4xl">
          A experiência mais <span className="text-electric">rápida e gelada</span> da região.
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Projetada para você não esperar nem um segundo a mais quando a sede bate. Conheça nossos diferenciais:
        </p>
      </div>

      {/* Grid Bento Modular */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Card 1: Destaque Principal - Entrega Express (Ocupa 2 colunas no desktop) */}
        <div className="group relative col-span-1 flex flex-col justify-between overflow-hidden rounded-3xl border border-border/80 bg-card/85 p-6 shadow-sm backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-primary/60 hover:shadow-xl sm:col-span-2">
          {/* Fundo com gradiente sutil decorativo */}
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/15 blur-3xl transition-opacity group-hover:opacity-100" />
          
          <div>
            <div className="flex items-center justify-between">
              <span className="grid h-12 w-12 place-items-center rounded-2xl border border-primary/30 bg-primary/10 text-primary shadow-sm transition-transform duration-300 group-hover:scale-110">
                <Zap className="h-6 w-6 fill-current text-primary" />
              </span>
              <span className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-500">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Entrega Flash Ativa
              </span>
            </div>

            <h3 className="mt-5 font-display text-xl font-extrabold text-foreground sm:text-2xl">
              Bebida na sua porta em 30 a 45 minutos
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Nossa equipe de entregadores opera em pontos estratégicos para garantir o menor tempo de espera com bebida estalando de gelada.
            </p>
            <div className="mt-3">
              <a
                href={STORE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                title="Abrir rota no Google Maps"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Base de Saída: {STORE_ADDRESS} · Marsilac</span>
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            </div>
          </div>

          {/* Regiões atendidas com pílulas interativas */}
          <div className="mt-6 border-t border-border/60 pt-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Regiões atendidas com frete fixo:
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {[
                { name: "Vargem Grande", price: "R$ 5,00" },
                { name: "Silveira", price: "R$ 6,00" },
                { name: "Colônia", price: "R$ 7,00" },
                { name: "Parelheiros", price: "R$ 10,00" },
              ].map((reg) => (
                <button
                  type="button"
                  key={reg.name}
                  onClick={() => onSelectRegion?.(reg.name)}
                  className="flex items-center gap-1.5 rounded-xl border border-border/80 bg-background/70 px-3 py-1.5 text-xs font-bold text-foreground transition hover:border-primary hover:bg-card hover:text-primary"
                  title={`Calcular frete para ${reg.name}`}
                >
                  <MapPin className="h-3 w-3 text-primary" />
                  <span>{reg.name}</span>
                  <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-extrabold text-primary">
                    {reg.price}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Temperatura Subzero 0°C */}
        <div className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-border/80 bg-card/85 p-6 shadow-sm backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/50 hover:shadow-xl">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-cyan-500/10 blur-2xl" />
          
          <div>
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shadow-sm transition-transform duration-300 group-hover:scale-110">
              <Snowflake className="h-6 w-6" />
            </span>
            <h3 className="mt-5 font-display text-lg font-extrabold text-foreground sm:text-xl">
              Zero Grau Garantido
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Bebidas armazenadas em câmara fria profissional na temperatura perfeita. Não precisa esperar gelar!
            </p>
          </div>

          <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-400">
            <span>❄️ Temperatura ideal para consumo imediato</span>
          </div>
        </div>

        {/* Card 3: Pagamento Facilitado */}
        <div className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-border/80 bg-card/85 p-6 shadow-sm backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-primary/60 hover:shadow-xl">
          <div>
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-primary/30 bg-primary/10 text-primary shadow-sm transition-transform duration-300 group-hover:scale-110">
              <CreditCard className="h-6 w-6" />
            </span>
            <h3 className="mt-5 font-display text-lg font-extrabold text-foreground sm:text-xl">
              Pague como Preferir
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Pix com confirmação ágil, Cartão de Crédito e Débito no balcão ou com maquininha sem fio na entrega, e Dinheiro com troco certinho.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 text-[11px] font-bold text-muted-foreground">
            <span className="rounded-lg bg-secondary px-2.5 py-1">Pix</span>
            <span className="rounded-lg bg-secondary px-2.5 py-1">Crédito</span>
            <span className="rounded-lg bg-secondary px-2.5 py-1">Débito</span>
            <span className="rounded-lg bg-secondary px-2.5 py-1">Dinheiro</span>
          </div>
        </div>

        {/* Card 4: WhatsApp Integrado com Comanda Oficial */}
        <div className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-border/80 bg-card/85 p-6 shadow-sm backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-emerald-500/50 hover:shadow-xl">
          <div>
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shadow-sm transition-transform duration-300 group-hover:scale-110">
              <MessageCircle className="h-6 w-6" />
            </span>
            <h3 className="mt-5 font-display text-lg font-extrabold text-foreground sm:text-xl">
              Comanda no WhatsApp
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Ao montar seu pedido, geramos automaticamente um recibo detalhado que vai direto para o atendente da adega.
            </p>
          </div>

          <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500">
            <span>⚡ Sem erros e sem perda de tempo</span>
          </div>
        </div>

        {/* Card 5: Confiança & Avaliação */}
        <div className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-border/80 bg-card/85 p-6 shadow-sm backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-primary/60 hover:shadow-xl">
          <div>
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400 shadow-sm transition-transform duration-300 group-hover:scale-110">
              <Star className="h-6 w-6 fill-amber-400 text-amber-400" />
            </span>
            <h3 className="mt-5 font-display text-lg font-extrabold text-foreground sm:text-xl">
              Qualidade & Confiança
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Atendimento de primeira, produtos originais lacrados e o carinho de quem é referência no bairro todos os dias até as 02h.
            </p>
          </div>

          <div className="mt-6 flex items-center gap-2">
            <div className="flex text-amber-400">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="h-4 w-4 fill-current" />
              ))}
            </div>
            <span className="text-xs font-bold text-foreground">5.0 de Avaliação</span>
          </div>
        </div>
      </div>
    </section>
  );
}

