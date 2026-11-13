import { useState, useMemo } from "react";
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
  Camera,
  Search,
  Check,
  RotateCcw,
  Upload,
  Link as LinkIcon,
  Sparkles,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  OFFICIAL_GALLERY_PHOTOS,
  getProductPhoto,
  saveCustomProductPhoto,
  removeCustomProductPhoto,
  getCustomProductPhotos,
  type GalleryPhotoItem,
} from "@/lib/product-photos";

export interface PdvProductItem {
  id: string;
  name: string;
  category?: string;
  description?: string;
  price?: number;
  image_url?: string | null;
}

interface PdvPhotoManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: PdvProductItem[];
  initialSelectedProductId?: string | null;
}

export function PdvPhotoManagerModal({
  open,
  onOpenChange,
  products,
  initialSelectedProductId,
}: PdvPhotoManagerModalProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    initialSelectedProductId || (products[0]?.id ?? null)
  );
  const [galleryCategory, setGalleryCategory] = useState<string>("Todas");
  const [customUrlInput, setCustomUrlInput] = useState("");
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);

  // Filtra produtos pelo termo de busca
  const filteredProducts = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        (p.category && p.category.toLowerCase().includes(term))
    );
  }, [products, searchTerm]);

  // Identifica o produto atualmente selecionado para edição
  const currentProduct = useMemo(() => {
    return products.find((p) => p.id === selectedProductId) || products[0] || null;
  }, [products, selectedProductId]);

  // Categorias únicas da galeria
  const galleryCategories = useMemo(() => {
    const cats = new Set(OFFICIAL_GALLERY_PHOTOS.map((p) => p.category));
    return ["Todas", ...Array.from(cats)];
  }, []);

  // Galeria filtrada por categoria
  const filteredGallery = useMemo(() => {
    if (galleryCategory === "Todas") return OFFICIAL_GALLERY_PHOTOS;
    return OFFICIAL_GALLERY_PHOTOS.filter((p) => p.category === galleryCategory);
  }, [galleryCategory]);

  // Foto atual efetiva do produto selecionado
  const currentEffectivePhoto = useMemo(() => {
    if (!currentProduct) return null;
    return getProductPhoto(currentProduct);
  }, [currentProduct, selectedPhotoUrl]);

  // Ao selecionar um produto diferente, atualiza
  const handleSelectProduct = (prod: PdvProductItem) => {
    setSelectedProductId(prod.id);
    setSelectedPhotoUrl(getProductPhoto(prod));
    setCustomUrlInput("");
  };

  // Salvar foto selecionada
  const handleSavePhoto = (photoUrlToSave?: string) => {
    const url = photoUrlToSave || selectedPhotoUrl || customUrlInput;
    if (!currentProduct) {
      toast.error("Nenhum produto selecionado.");
      return;
    }
    if (!url) {
      toast.error("Por favor, selecione uma foto ou insira a URL da imagem.");
      return;
    }

    saveCustomProductPhoto(currentProduct.id, url);
    saveCustomProductPhoto(currentProduct.name, url);
    toast.success(`Foto de "${currentProduct.name}" atualizada com sucesso!`, {
      description: "A imagem já foi aplicada no PDV e na vitrine do site.",
    });
  };

  // Restaurar foto padrão
  const handleResetPhoto = () => {
    if (!currentProduct) return;
    removeCustomProductPhoto(currentProduct.id);
    removeCustomProductPhoto(currentProduct.name);
    setSelectedPhotoUrl(getProductPhoto(currentProduct));
    toast.info(`Foto de "${currentProduct.name}" restaurada para o padrão automático.`);
  };

  // Upload de arquivo local
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Por favor, selecione um arquivo de imagem válido (JPG, PNG, WebP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 5MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setSelectedPhotoUrl(result);
      handleSavePhoto(result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-6 overflow-hidden bg-[#0a0d14] border-white/10 text-white">
        <DialogHeader className="border-b border-white/10 pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/10 text-[#facc15] border border-amber-400/30">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-white flex items-center gap-2">
                Ajustar Fotos dos Produtos (PDV & Vitrine)
              </DialogTitle>
              <DialogDescription className="text-xs text-[#94a3b8]">
                Selecione um produto para trocar sua foto pela galeria oficial neon ou envie uma imagem personalizada.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 flex-1 min-h-0 overflow-hidden pt-2">
          {/* Coluna Esquerda: Lista de Produtos com Busca */}
          <div className="md:col-span-4 flex flex-col border-b md:border-b-0 md:border-r border-white/10 pr-0 md:pr-4 min-h-0">
            <div className="relative mb-3 shrink-0">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748b]" />
              <Input
                placeholder="Buscar produto..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 bg-[#111622] border-white/10 text-xs text-white placeholder:text-[#64748b] h-9 rounded-xl focus-visible:ring-[#facc15]"
              />
            </div>

            <p className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2 shrink-0">
              Produtos ({filteredProducts.length})
            </p>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-[180px]">
              {filteredProducts.map((p) => {
                const isSelected = currentProduct?.id === p.id;
                const photo = getProductPhoto(p);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProduct(p)}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left transition-all ${
                      isSelected
                        ? "bg-[#facc15]/15 border border-[#facc15]/50 text-white"
                        : "hover:bg-white/5 border border-transparent text-[#94a3b8]"
                    }`}
                  >
                    <div className="h-10 w-10 rounded-lg overflow-hidden bg-[#07090e] border border-white/10 shrink-0 flex items-center justify-center">
                      {photo ? (
                        <img
                          src={photo}
                          alt={p.name}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                        />
                      ) : (
                        <ImageIcon className="h-4 w-4 text-[#64748b]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-bold truncate ${isSelected ? "text-[#facc15]" : "text-white"}`}>
                        {p.name}
                      </p>
                      <p className="text-[10px] text-[#64748b] truncate">
                        {p.category || "Bebidas"}
                      </p>
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-[#facc15] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Coluna Direita: Detalhes do Produto & Galeria Oficial de Fotos */}
          <div className="md:col-span-8 flex flex-col min-h-0 overflow-y-auto pr-1">
            {currentProduct ? (
              <div className="space-y-4">
                {/* Produto Ativo Preview */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 p-3.5 rounded-2xl bg-[#111622] border border-white/10 shrink-0">
                  <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-xl overflow-hidden bg-[#07090e] border border-amber-400/40 shadow-[0_0_15px_rgba(250,204,21,0.2)] shrink-0 flex items-center justify-center">
                    {currentEffectivePhoto ? (
                      <img
                        src={selectedPhotoUrl || currentEffectivePhoto}
                        alt={currentProduct.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-8 w-8 text-[#64748b]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#facc15]">
                      {currentProduct.category || "Item Selecionado"}
                    </span>
                    <h3 className="text-base font-extrabold text-white truncate">
                      {currentProduct.name}
                    </h3>
                    <p className="text-xs text-[#94a3b8] line-clamp-1">
                      {currentProduct.description || "Foto aplicada no catálogo online e no PDV."}
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5 shrink-0 w-full sm:w-auto">
                    <Button
                      size="sm"
                      onClick={() => handleSavePhoto()}
                      className="bg-[#facc15] hover:bg-amber-300 text-[#090b10] font-black text-xs h-8 px-3 rounded-xl shadow-md"
                    >
                      <Check className="h-3.5 w-3.5 mr-1" />
                      Salvar Foto
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleResetPhoto}
                      className="text-[#94a3b8] hover:text-white hover:bg-white/5 text-[11px] h-7 px-2"
                      title="Restaurar para foto automática padrão"
                    >
                      <RotateCcw className="h-3 w-3 mr-1" />
                      Restaurar Padrão
                    </Button>
                  </div>
                </div>

                {/* Upload ou URL Personalizada */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
                  <div className="p-3 rounded-xl bg-[#111622]/60 border border-white/5 space-y-2">
                    <label className="text-[11px] font-bold text-white flex items-center gap-1.5">
                      <Upload className="h-3.5 w-3.5 text-[#facc15]" /> Enviar Imagem do Computador
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="block w-full text-xs text-[#94a3b8] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#facc15] file:text-[#090b10] hover:file:bg-amber-300 cursor-pointer"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-[#111622]/60 border border-white/5 space-y-2">
                    <label className="text-[11px] font-bold text-white flex items-center gap-1.5">
                      <LinkIcon className="h-3.5 w-3.5 text-[#facc15]" /> Ou Colar URL da Imagem
                    </label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="https://exemplo.com/foto.jpg"
                        value={customUrlInput}
                        onChange={(e) => setCustomUrlInput(e.target.value)}
                        className="bg-[#0e121b] border-white/10 text-xs text-white h-8 rounded-lg"
                      />
                      <Button
                        size="sm"
                        onClick={() => {
                          if (customUrlInput) {
                            setSelectedPhotoUrl(customUrlInput);
                            handleSavePhoto(customUrlInput);
                          }
                        }}
                        disabled={!customUrlInput}
                        className="bg-[#facc15] hover:bg-amber-300 text-[#090b10] font-bold text-xs h-8 px-2.5 rounded-lg"
                      >
                        Aplicar
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Galeria Oficial Neon da Adega Elétrica */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#facc15]" /> Galeria Oficial Adega Elétrica (Neon Dark)
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {galleryCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setGalleryCategory(cat)}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all ${
                            galleryCategory === cat
                              ? "bg-[#facc15] text-[#090b10]"
                              : "bg-white/5 text-[#94a3b8] hover:text-white"
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 max-h-[260px] overflow-y-auto p-1">
                    {filteredGallery.map((item) => {
                      const isPicked =
                        (selectedPhotoUrl || currentEffectivePhoto) === item.url;
                      return (
                        <button
                          key={item.url}
                          type="button"
                          onClick={() => {
                            setSelectedPhotoUrl(item.url);
                            handleSavePhoto(item.url);
                          }}
                          className={`group relative rounded-xl overflow-hidden border p-1 transition-all ${
                            isPicked
                              ? "border-[#facc15] bg-[#facc15]/20 ring-2 ring-[#facc15]/50 scale-[1.02]"
                              : "border-white/10 bg-[#07090e] hover:border-white/30 hover:scale-105"
                          }`}
                        >
                          <div className="aspect-square w-full rounded-lg overflow-hidden bg-[#05070a] flex items-center justify-center">
                            <img
                              src={item.url}
                              alt={item.label}
                              className="h-full w-full object-cover transition-transform group-hover:scale-110"
                            />
                          </div>
                          <p className="mt-1 text-[10px] font-bold text-[#94a3b8] truncate text-center group-hover:text-white">
                            {item.label}
                          </p>
                          {isPicked && (
                            <div className="absolute top-1.5 right-1.5 h-5 w-5 rounded-full bg-[#facc15] text-[#090b10] flex items-center justify-center shadow-md">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-[#64748b]">
                <ImageIcon className="h-10 w-10 mb-2 opacity-50" />
                <p className="text-sm font-semibold">Nenhum produto selecionado</p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

