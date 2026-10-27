import { ImageOff } from "lucide-react";
export function ProductPhoto({
  url,
  name,
  className = "",
}: {
  url?: string | null;
  name: string;
  className?: string;
}) {
  return (
    <div
      className={`grid shrink-0 place-items-center overflow-hidden rounded-lg bg-accent ${className}`}
    >
      {url ? (
        <img src={url} alt={name} loading="lazy" className="h-full w-full object-contain" />
      ) : (
        <ImageOff aria-label={`Sem foto: ${name}`} className="h-8 w-8 text-muted-foreground" />
      )}
    </div>
  );
}
