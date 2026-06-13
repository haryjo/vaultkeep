/**
 * password.ts — Génération de mots de passe / phrases de passe et estimation
 * de la force. Utilise crypto.getRandomValues pour une sélection sûre.
 */
import { WORDLIST } from "./wordlist";

const SETS = {
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  numbers: "23456789", // exclut 0/1 (ambigus)
  symbols: "!@#$%^&*()-_=+[]{};:,.?",
};

export type GeneratorMode = "password" | "passphrase";

export interface GeneratorOptions {
  mode: GeneratorMode;
  // mode "password"
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  numbers: boolean;
  symbols: boolean;
  // mode "passphrase"
  words: number;
  separator: string;
  capitalize: boolean;
  includeNumber: boolean;
}

export const DEFAULT_GENERATOR_OPTIONS: GeneratorOptions = {
  mode: "password",
  length: 18,
  lowercase: true,
  uppercase: true,
  numbers: true,
  symbols: true,
  words: 4,
  separator: "-",
  capitalize: true,
  includeNumber: true,
};

/** Entier aléatoire non biaisé dans [0, max) via rejection sampling. */
function secureRandomInt(max: number): number {
  const limit = Math.floor(0xffffffff / max) * max;
  const buf = new Uint32Array(1);
  let value: number;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % max;
}

function generateRandomPassword(o: GeneratorOptions): string {
  const pools: string[] = [];
  if (o.lowercase) pools.push(SETS.lowercase);
  if (o.uppercase) pools.push(SETS.uppercase);
  if (o.numbers) pools.push(SETS.numbers);
  if (o.symbols) pools.push(SETS.symbols);
  if (pools.length === 0) return "";

  const all = pools.join("");
  const chars: string[] = [];
  for (const pool of pools) chars.push(pool[secureRandomInt(pool.length)]);
  for (let i = chars.length; i < o.length; i++) {
    chars.push(all[secureRandomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function generatePassphrase(o: GeneratorOptions): string {
  const words: string[] = [];
  for (let i = 0; i < o.words; i++) {
    let w = WORDLIST[secureRandomInt(WORDLIST.length)];
    if (o.capitalize) w = w.charAt(0).toUpperCase() + w.slice(1);
    words.push(w);
  }
  let phrase = words.join(o.separator || "-");
  if (o.includeNumber) phrase += (o.separator || "-") + secureRandomInt(100);
  return phrase;
}

export function generateSecret(o: GeneratorOptions): string {
  return o.mode === "passphrase"
    ? generatePassphrase(o)
    : generateRandomPassword(o);
}

/* ------------------------------------------------------------------ */
/* Estimation de la force                                              */
/* ------------------------------------------------------------------ */

export type StrengthLevel = "vide" | "faible" | "moyen" | "bon" | "excellent";

export interface StrengthResult {
  level: StrengthLevel;
  score: number; // 0..4
  label: string;
  entropy: number;
}

/** Estimation basée sur l'entropie (longueur × taille de l'alphabet). */
export function estimateStrength(password: string): StrengthResult {
  if (!password)
    return { level: "vide", score: 0, label: "—", entropy: 0 };

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 28;

  const entropy = Math.round(password.length * Math.log2(poolSize || 1));

  if (entropy < 40) return { level: "faible", score: 1, label: "Faible", entropy };
  if (entropy < 60) return { level: "moyen", score: 2, label: "Moyen", entropy };
  if (entropy < 90) return { level: "bon", score: 3, label: "Bon", entropy };
  return { level: "excellent", score: 4, label: "Excellent", entropy };
}
