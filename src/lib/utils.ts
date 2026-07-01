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

/**
 * Transforme une URL saisie par l'utilisateur en lien externe sûr.
 * Ajoute `https://` si aucun schéma n'est présent et n'accepte que http(s) :
 * `javascript:`, `data:` et autres schémas renvoient `null`.
 */
export function safeExternalUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
  const candidate = hasScheme ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname) return null;
    return url.href;
  } catch {
    return null;
  }
}
