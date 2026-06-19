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
