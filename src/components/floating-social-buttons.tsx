import { MessageCircle } from "lucide-react";
import { WHATSAPP_PHONE, INSTAGRAM_URL, INSTAGRAM_HANDLE } from "@/lib/cart";

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6 text-white">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6 text-white">
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.78 14.07c-.24.68-1.2 1.25-1.88 1.33-.49.06-1.12.1-3.27-.79-2.75-1.14-4.52-3.95-4.66-4.13-.14-.19-1.12-1.49-1.12-2.85 0-1.36.71-2.03.96-2.31.25-.28.55-.35.73-.35.18 0 .36 0 .52.01.17.01.39-.06.61.47.23.55.78 1.91.85 2.05.07.14.12.31.02.5-.09.19-.14.31-.28.47-.14.16-.3.35-.43.47-.14.14-.29.29-.12.58.17.29.74 1.22 1.59 1.98 1.09.98 2.01 1.28 2.3 1.42.29.14.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.38-.24.64-.14.26.1.1.66 1.88.94.22.12.37.18.42.27.06.09.06.53-.18 1.21z" />
    </svg>
  );
}

export function FloatingSocialButtons() {
  const whatsappUrl = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent("Olá! Gostaria de mais informações sobre os produtos da Adega.")}`;

  return (
    <div className="fixed bottom-24 left-3 z-30 flex flex-col gap-2.5 sm:bottom-6 sm:left-5 sm:z-40 sm:gap-3">
      {/* Botão Instagram */}
      <a
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Abrir Instagram da Adega"
        title="Siga nossa adega no Instagram"
        className="group relative grid h-10 w-10 sm:h-12 sm:w-12 place-items-center rounded-full bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] shadow-lg transition-transform hover:scale-110 active:scale-95"
      >
        <InstagramIcon />
        <span className="pointer-events-none hidden sm:block absolute left-14 whitespace-nowrap rounded-lg bg-black/85 px-2.5 py-1 text-xs font-bold text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
          Instagram {INSTAGRAM_HANDLE}
        </span>
      </a>

      {/* Botão WhatsApp */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar no WhatsApp da Adega"
        title="Fale conosco no WhatsApp"
        className="group relative grid h-10 w-10 sm:h-12 sm:w-12 place-items-center rounded-full bg-[#25D366] shadow-lg transition-transform hover:scale-110 active:scale-95"
      >
        <WhatsAppIcon />
        <span className="pointer-events-none hidden sm:block absolute left-14 whitespace-nowrap rounded-lg bg-black/85 px-2.5 py-1 text-xs font-bold text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
          WhatsApp (11) 93375-1995
        </span>
      </a>
    </div>
  );
}

