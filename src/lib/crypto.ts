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
/**
 * Bornes acceptées pour des paramètres de dérivation venant de l'extérieur
 * (base Supabase, fichier de sauvegarde). Sans plancher, un serveur compromis
 * pourrait renvoyer `iterations = 1` et rendre le mot de passe maître trivial
 * à attaquer hors ligne. Le plafond évite un gel du navigateur (DoS).
 */
const MIN_KDF_ITERATIONS = 100_000;
const MAX_KDF_ITERATIONS = 5_000_000;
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

/**
 * Vérifie que les paramètres de dérivation sont sûrs avant de les utiliser.
 * Lève une erreur explicite si le sel est trop court ou si le nombre
 * d'itérations sort des bornes autorisées.
 */
export function assertKdfParams(saltBase64: string, iterations: number): void {
  if (
    !Number.isInteger(iterations) ||
    iterations < MIN_KDF_ITERATIONS ||
    iterations > MAX_KDF_ITERATIONS
  ) {
    throw new Error("Paramètres de chiffrement invalides (itérations).");
  }
  let saltBytes: number;
  try {
    saltBytes = base64ToBuffer(saltBase64).byteLength;
  } catch {
    throw new Error("Paramètres de chiffrement invalides (sel).");
  }
  if (saltBytes < SALT_BYTES) {
    throw new Error("Paramètres de chiffrement invalides (sel).");
  }
}

/**
 * Dérive une clé AES-GCM à partir du mot de passe maître et du sel.
 * La clé n'est pas exportable : elle ne peut pas fuiter hors mémoire.
 */
export async function deriveKey(
  masterPassword: string,
  saltBase64: string,
  iterations: number = KDF_ITERATIONS,
): Promise<CryptoKey> {
  assertKdfParams(saltBase64, iterations);
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(masterPassword),
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: base64ToBuffer(saltBase64),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: KEY_LENGTH },
    false, // non exportable
    ["encrypt", "decrypt"],
  );
}

/* ------------------------------------------------------------------ */
/* Chiffrement / déchiffrement                                         */
/* ------------------------------------------------------------------ */

export interface EncryptedPayload {
  iv: string; // base64
  ciphertext: string; // base64
}

/** Paramètres AES-GCM, avec données associées (AAD) facultatives. */
function gcmParams(iv: Uint8Array<ArrayBuffer>, aad?: string): AesGcmParams {
  return aad === undefined
    ? { name: "AES-GCM", iv }
    : { name: "AES-GCM", iv, additionalData: encoder.encode(aad) };
}

/**
 * AAD d'une entrée du coffre : lie le texte chiffré à son identifiant.
 * Le serveur ne peut ainsi pas échanger le contenu chiffré de deux lignes
 * sans que le déchiffrement échoue.
 */
export function itemAad(id: string): string {
  return `vaultkeep:item:${id}`;
}

/**
 * Chiffre une chaîne de texte avec un IV aléatoire unique.
 * `aad` (facultatif) est authentifié mais non chiffré.
 */
export async function encryptString(
  key: CryptoKey,
  plaintext: string,
  aad?: string,
): Promise<EncryptedPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt(
    gcmParams(iv, aad),
    key,
    encoder.encode(plaintext),
  );
  return {
    iv: bufferToBase64(iv.buffer),
    ciphertext: bufferToBase64(ciphertext),
  };
}

/** Déchiffre une charge utile produite par encryptString. */
export async function decryptString(
  key: CryptoKey,
  payload: EncryptedPayload,
  aad?: string,
): Promise<string> {
  const iv = new Uint8Array(base64ToBuffer(payload.iv));
  if (iv.byteLength !== IV_BYTES) throw new Error("IV invalide.");
  const plaintext = await crypto.subtle.decrypt(
    gcmParams(iv, aad),
    key,
    base64ToBuffer(payload.ciphertext),
  );
  return decoder.decode(plaintext);
}

/** Chiffre/déchiffre un objet JSON quelconque. */
export async function encryptJSON<T>(
  key: CryptoKey,
  data: T,
  aad?: string,
): Promise<EncryptedPayload> {
  return encryptString(key, JSON.stringify(data), aad);
}

export async function decryptJSON<T>(
  key: CryptoKey,
  payload: EncryptedPayload,
  aad?: string,
): Promise<T> {
  return JSON.parse(await decryptString(key, payload, aad)) as T;
}

/* ------------------------------------------------------------------ */
/* Vérificateur de mot de passe maître                                 */
/* ------------------------------------------------------------------ */

/** Crée le vérificateur chiffré, généré une seule fois à la configuration. */
export async function createVerifier(
  key: CryptoKey,
): Promise<EncryptedPayload> {
  return encryptString(key, VERIFIER_PLAINTEXT);
}

/**
 * Vérifie un mot de passe maître en tentant de déchiffrer le vérificateur.
 * Retourne true uniquement si le déchiffrement réussit et correspond.
 */
export async function verifyKey(
  key: CryptoKey,
  verifier: EncryptedPayload,
): Promise<boolean> {
  try {
    const decrypted = await decryptString(key, verifier);
    return decrypted === VERIFIER_PLAINTEXT;
  } catch {
    return false;
  }
}

export { KDF_ITERATIONS, MIN_KDF_ITERATIONS, MAX_KDF_ITERATIONS };
