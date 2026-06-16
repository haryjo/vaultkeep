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
