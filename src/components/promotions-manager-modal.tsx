import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Flame,
  Check,
  RotateCcw,
  Sparkles,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import {
  getSitePromotions,
  saveSitePromotions,
  DEFAULT_PROMO_CONFIGS,
  type SitePromotionConfig,
} from "@/lib/promotions";
import { getProductPhoto } from "@/lib/product-photos";

export interface PromoProductOption {
  id: string;
  name: string;
  category?: string;
  price: number;
  image_url?: string | null;
  description?: string;
}

interface PromotionsManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: PromoProductOption[];
}

const BADGE_PRESETS = [
  "🔥 MAIS VENDIDO",
  "⚡ OFERTA LIMITADA",
  "DESCONTO ESPECIAL",
  "💥 IMPERDÍVEL",
  "🍺 PACK ECONÔMICO",
  "🥃 CLUBE DO WHISKY",
];

export function PromotionsManagerModal({
  open,
  onOpenChange,
  products,
}: PromotionsManagerModalProps) {
  const [promos, setPromos] = useState<SitePromotionConfig[]>([]);

  useEffect(() => {
    if (open) {
      const current = getSitePromotions();
      // Garante sempre 4 slots
      const filled: SitePromotionConfig[] = [];
      for (let i = 0; i < 4; i++) {
        const curItem = current[i];
        const defItem = DEFAULT_PROMO_CONFIGS[i];
        const prodItem = products[i];
        if (curItem) {
          filled.push({ ...curItem });
        } else if (defItem) {
          filled.push({ ...defItem });
        } else if (prodItem) {
          filled.push({
            productId: prodItem.id,
            badge: "DESCONTO ESPECIAL",
            promoPrice: prodItem.price,
            originalPrice: prodItem.price * 1.15,
          });
        }
      }
      setPromos(filled);
    }
  }, [open, products]);

  const handleUpdateSlot = (index: number, updates: Partial<SitePromotionConfig>) => {
    setPromos((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = { ...next[index], ...updates };
      }
      return next;
    });
  };

  const handleSelectProduct = (index: number, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    handleUpdateSlot(index, {
      productId: prod.id,
      promoPrice: prod.price,
      originalPrice: Number((prod.price * 1.15).toFixed(2)),
    });
  };

  const handleSave = () => {
    saveSitePromotions(promos);
    toast.success("Promoções da vitrine salvas com sucesso!", {
      description: "As ofertas da página inicial foram atualizadas em tempo real.",
    });
    onOpenChange(false);
  };

  const handleResetDefaults = () => {
    setPromos([...DEFAULT_PROMO_CONFIGS]);
    saveSitePromotions(DEFAULT_PROMO_CONFIGS);
    toast.info("Promoções restauradas para o padrão oficial da Adega Elétrica.");
  };

  const brl = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-6 overflow-hidden bg-[#0a0d14] border-white/10 text-white">
        <DialogHeader className="border-b border-white/10 pb-3 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-white flex items-center gap-2">
                  Gerenciar Ofertas da Vitrine Principal
                </DialogTitle>
                <DialogDescription className="text-xs text-[#94a3b8]">
                  Personalize os 4 destaques da seção "🔥 OFERTAS QUE NÃO DÃO PRA PERDER" na página inicial.
                </DialogDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetDefaults}
                className="text-[#94a3b8] hover:text-white hover:bg-white/5 text-xs h-8"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                Padrão
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                className="bg-[#facc15] hover:bg-amber-300 text-[#090b10] font-black text-xs h-8 px-4 rounded-xl shadow-md"
              >
                <Check className="h-4 w-4 mr-1" />
                Salvar Vitrine
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Grade dos 4 Slots de Destaque */}
        <div className="flex-1 overflow-y-auto py-2 pr-1 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {promos.map((slot, idx) => {
              const matchedProduct = products.find((p) => p.id === slot.productId);
              const photo = matchedProduct ? getProductPhoto(matchedProduct) : null;

              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-white/10 bg-[#111622]/90 p-4 space-y-3 relative group hover:border-amber-400/40 transition-colors"
                >
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <span className="text-xs font-black uppercase tracking-wider text-[#facc15] flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" /> Destaque #{idx + 1}
                    </span>
                    <span className="text-[10px] text-[#94a3b8] font-bold">
                      {matchedProduct?.category || "Bebida"}
                    </span>
                  </div>

                  {/* Seleção do Produto */}
                  <div>
                    <label className="text-[11px] font-bold text-[#94a3b8] mb-1 block">
                      Produto Selecionado
                    </label>
                    <select
                      value={slot.productId}
                      onChange={(e) => handleSelectProduct(idx, e.target.value)}
                      className="w-full bg-[#07090e] border border-white/10 text-xs text-white rounded-xl p-2.5 focus:border-[#facc15] outline-none"
                    >
                      <option value="">Selecione um produto...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {brl(p.price)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Foto e Prévia Compacta */}
                  {matchedProduct && (
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#07090e] border border-white/5">
                      <div className="h-12 w-12 rounded-lg overflow-hidden bg-[#0a0d14] border border-white/10 shrink-0 flex items-center justify-center">
                        {photo ? (
                          <img
                            src={photo}
                            alt={matchedProduct.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ShoppingBag className="h-5 w-5 text-[#64748b]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">
                          {matchedProduct.name}
                        </p>
                        <p className="text-[11px] text-[#facc15] font-extrabold">
                          Preço Catálogo: {brl(matchedProduct.price)}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Badge da Oferta */}
                  <div>
                    <label className="text-[11px] font-bold text-[#94a3b8] mb-1 block">
                      Etiqueta / Badge
                    </label>
                    <Input
                      value={slot.badge}
                      onChange={(e) => handleUpdateSlot(idx, { badge: e.target.value })}
                      placeholder="Ex: 🔥 MAIS VENDIDO"
                      className="bg-[#07090e] border-white/10 text-xs text-white h-8 rounded-lg"
                    />
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {BADGE_PRESETS.map((badgeText) => (
                        <button
                          key={badgeText}
                          type="button"
                          onClick={() => handleUpdateSlot(idx, { badge: badgeText })}
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-md transition-all ${
                            slot.badge === badgeText
                              ? "bg-rose-500 text-white"
                              : "bg-white/5 text-[#94a3b8] hover:text-white"
                          }`}
                        >
                          {badgeText}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Preços Promocionais */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-[11px] font-bold text-[#94a3b8] mb-1 block">
                        Preço Promocional (R$)
                      </label>
                      <Input
                        type="number"
                        step="0.50"
                        value={slot.promoPrice ?? matchedProduct?.price ?? 0}
                        onChange={(e) =>
                          handleUpdateSlot(idx, { promoPrice: parseFloat(e.target.value) || 0 })
                        }
                        className="bg-[#07090e] border-white/10 text-xs text-[#facc15] font-bold h-8 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-[#94a3b8] mb-1 block">
                        Preço De / Tachado (R$)
                      </label>
                      <Input
                        type="number"
                        step="0.50"
                        value={slot.originalPrice ?? ((matchedProduct?.price ?? 0) * 1.15)}
                        onChange={(e) =>
                          handleUpdateSlot(idx, {
                            originalPrice: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="bg-[#07090e] border-white/10 text-xs text-[#64748b] h-8 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

