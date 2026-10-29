import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";

interface ThemeToggleProps {
  className?: string;
  variant?: "ghost" | "outline" | "default";
}

export function ThemeToggle({ className, variant = "ghost" }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <Button
      type="button"
      variant={variant}
      size="icon"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Mudar para modo cinza" : "Mudar para modo escuro"}
      title={theme === "dark" ? "Modo Cinza" : "Modo Escuro"}
      className={`relative grid h-10 w-10 place-items-center rounded-full border border-border/70 bg-card/80 text-foreground transition-all duration-300 hover:border-primary/70 hover:text-primary hover:scale-105 ${
        className || ""
      }`}
    >
      <Sun
        className={`h-4 w-4 transition-transform duration-500 ${
          theme === "dark" ? "rotate-90 scale-0 opacity-0 absolute" : "rotate-0 scale-100 opacity-100 text-amber-500"
        }`}
      />
      <Moon
        className={`h-4 w-4 transition-transform duration-500 ${
          theme === "dark" ? "rotate-0 scale-100 opacity-100 text-primary" : "-rotate-90 scale-0 opacity-0 absolute"
        }`}
      />
    </Button>
  );
}

