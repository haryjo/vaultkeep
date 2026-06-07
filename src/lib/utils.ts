import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Fusionne des classes Tailwind en résolvant les conflits. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Copie un texte dans le presse-papier, puis l'efface après `clearMs`. */
export async function copyWithAutoClear(
  text: string,
  clearMs = 20_000,
): Promise<void> {
  await navigator.clipboard.writeText(text);
  if (clearMs > 0) {
    window.setTimeout(async () => {
      try {
        const current = await navigator.clipboard.readText();
        if (current === text) await navigator.clipboard.writeText("");
      } catch {
        // lecture du presse-papier refusée — sans gravité
      }
    }, clearMs);
  }
}
