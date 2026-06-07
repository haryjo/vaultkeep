/**
 * crypto.ts — Moteur de chiffrement ZERO-KNOWLEDGE (côté navigateur uniquement).
 *
 * Principe :
 *  1. Le mot de passe maître ne quitte JAMAIS l'appareil.
 *  2. Il dérive une clé AES-GCM 256 bits via PBKDF2-SHA-256 (310 000 itérations).
 *  3. Chaque entrée du coffre est chiffrée avec un IV aléatoire unique.
 *  4. Le serveur ne stocke que : sel + données chiffrées (base64).
 *
 * Utilise l'API Web Crypto native — aucune dépendance externe.
 */

const KDF_ITERATIONS = 310_000; // OWASP 2024+ recommandation pour PBKDF2-SHA256
const KEY_LENGTH = 256;
const IV_BYTES = 12; // taille standard d'un IV AES-GCM
const SALT_BYTES = 16;
const VERIFIER_PLAINTEXT = "vaultkeep-verifier-v1";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/* ------------------------------------------------------------------ */
/* Encodage base64 <-> ArrayBuffer                                     */
/* ------------------------------------------------------------------ */

export function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/* ------------------------------------------------------------------ */
/* Génération de sel / clé                                             */
/* ------------------------------------------------------------------ */

export function generateSalt(): string {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  return bufferToBase64(salt.buffer);
}
