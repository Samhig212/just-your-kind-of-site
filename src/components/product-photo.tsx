import { useState } from "react";
import { ImageOff } from "lucide-react";
import { getProductPhoto } from "@/lib/product-photos";

export function ProductPhoto({
  url,
  name,
  className = "",
  description = "",
  objectFit = "cover",
}: {
  url?: string | null;
  name: string;
  className?: string;
  description?: string;
  objectFit?: "cover" | "contain";
}) {
  const [hasError, setHasError] = useState(false);
  const resolvedUrl = getProductPhoto({ name, description, image_url: url ?? null });

  return (
    <div
      className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-[#07090e] ${className}`}
    >
      {resolvedUrl && !hasError ? (
        <img
          src={resolvedUrl}
          alt={name}
          loading="lazy"
          onError={() => setHasError(true)}
          className={`transition-all duration-300 ${
            objectFit === "cover"
              ? "h-full w-full object-cover"
              : "max-h-full max-w-full object-contain p-1"
          }`}
        />
      ) : (
        <ImageOff aria-label={`Sem foto: ${name}`} className="h-8 w-8 text-muted-foreground" />
      )}
    </div>
  );
}
