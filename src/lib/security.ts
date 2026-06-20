/**
 * security.ts — Audit de sécurité du coffre, exécuté côté client.
 * Détecte : mots de passe faibles, réutilisés, et (optionnel) compromis dans
 * des fuites connues via l'API « Have I Been Pwned » en k-anonymat.
 */
import { estimateStrength } from "./password";
import type { VaultItem } from "./types";

export interface AuditEntry {
  item: VaultItem;
  weak: boolean;
  reused: boolean;
}

export interface AuditResult {
  entries: AuditEntry[];
  weak: VaultItem[];
  reused: VaultItem[];
  /** Score global de santé du coffre, 0–100. */
  score: number;
  total: number;
}

export function analyzeVault(items: VaultItem[]): AuditResult {
  const withPassword = items.filter((i) => i.password);

  // Compte les occurrences de chaque mot de passe pour la réutilisation.
  const counts = new Map<string, number>();
  for (const i of withPassword) {
    counts.set(i.password, (counts.get(i.password) ?? 0) + 1);
  }

  const entries: AuditEntry[] = withPassword.map((item) => {
    const weak = estimateStrength(item.password).score <= 2;
    const reused = (counts.get(item.password) ?? 0) > 1;
    return { item, weak, reused };
  });

  const weak = entries.filter((e) => e.weak).map((e) => e.item);
  const reused = entries.filter((e) => e.reused).map((e) => e.item);

  const total = withPassword.length;
  const problems = entries.filter((e) => e.weak || e.reused).length;
  const score =
    total === 0 ? 100 : Math.round(((total - problems) / total) * 100);

  return { entries, weak, reused, score, total };
}

export function scoreLabel(score: number): string {
  if (score >= 90) return "Excellente";
  if (score >= 70) return "Correcte";
  if (score >= 40) return "À renforcer";
  return "Vulnérable";
}

/* ------------------------------------------------------------------ */
/* Have I Been Pwned — vérification par k-anonymat                     */
/* Seuls les 5 premiers caractères du SHA-1 sont envoyés ; le mot de   */
/* passe complet ne quitte jamais l'appareil.                          */
/* ------------------------------------------------------------------ */

async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-1",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

/** Retourne le nombre de fuites où ce mot de passe apparaît (0 si aucune). */
export async function checkBreached(password: string): Promise<number> {
  const hash = await sha1Hex(password);
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
    headers: { "Add-Padding": "true" },
  });
  if (!res.ok) throw new Error("Service indisponible");

  const text = await res.text();
  for (const line of text.split("\n")) {
    const [hashSuffix, count] = line.trim().split(":");
    if (hashSuffix === suffix) return parseInt(count, 10) || 0;
  }
  return 0;
}
