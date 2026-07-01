/**
 * totp.ts — Codes TOTP (RFC 6238) générés localement via Web Crypto (HMAC-SHA1).
 * Permet de stocker un secret 2FA dans une entrée et d'afficher le code à 6
 * chiffres, comme une application d'authentification.
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Décode une chaîne base32 (secret otpauth) en octets. */
function base32Decode(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/=+$/, "").replace(/\s/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}

/** Normalise un secret saisi (accepte aussi une URI otpauth://). */
export function extractTotpSecret(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.toLowerCase().startsWith("otpauth://")) {
    try {
      const url = new URL(trimmed);
      return (url.searchParams.get("secret") ?? "").replace(/\s/g, "");
    } catch {
      return "";
    }
  }
  return trimmed.replace(/\s/g, "");
}

export function isValidTotpSecret(secret: string): boolean {
  const clean = extractTotpSecret(secret);
  return clean.length >= 8 && /^[A-Z2-7]+$/i.test(clean);
}

/** Génère le code TOTP courant (6 chiffres, période 30 s). */
export async function generateTotp(
  secret: string,
  period = 30,
  digits = 6,
  timestampMs: number = Date.now(),
): Promise<string> {
  if (!Number.isInteger(digits) || digits < 6 || digits > 8) return "";
  if (!Number.isInteger(period) || period <= 0) return "";
  const key = base32Decode(extractTotpSecret(secret));
  if (key.length === 0) return "";

  const counter = Math.floor(timestampMs / 1000 / period);
  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);
  // Compteur 64 bits big-endian, écrit en deux moitiés de 32 bits.
  view.setUint32(0, Math.floor(counter / 2 ** 32), false);
  view.setUint32(4, counter >>> 0, false);

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key.buffer as ArrayBuffer,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const hmac = new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, buffer));

  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return (binary % 10 ** digits).toString().padStart(digits, "0");
}

/** Secondes restantes avant rotation du code. */
export function totpRemaining(period = 30): number {
  return period - (Math.floor(Date.now() / 1000) % period);
}
