import { monogramHue } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Avatar monogramme à couleur déterministe (dérivée du nom).
 * Aucune requête réseau : préserve la confidentialité (pas de favicon distant).
 */
export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const hue = monogramHue(name || "?");
  const letter = (name.trim()[0] ?? "?").toUpperCase();

  const dims = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-12 w-12 text-base",
  }[size];

  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-xl font-display font-semibold",
        dims,
        className,
      )}
      style={{
        backgroundColor: `hsl(${hue} 42% 88% / 1)`,
        color: `hsl(${hue} 55% 32%)`,
      }}
      aria-hidden
    >
      {letter}
    </span>
  );
}
