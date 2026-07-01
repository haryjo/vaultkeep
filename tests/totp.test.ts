import { afterEach, describe, expect, it, vi } from "vitest";
import {
  extractTotpSecret,
  generateTotp,
  isValidTotpSecret,
  totpRemaining,
} from "@/lib/totp";

// Secret de test de la RFC 6238 (SHA-1) : "12345678901234567890" en base32.
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("generateTotp — vecteurs de la RFC 6238 (SHA-1, 8 chiffres)", () => {
  it.each([
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
    [20000000000, "65353130"],
  ])("t = %i s → %s", async (seconds, expected) => {
    expect(await generateTotp(RFC_SECRET, 30, 8, seconds * 1000)).toBe(expected);
  });

  it("produit 6 chiffres par défaut", async () => {
    expect(await generateTotp(RFC_SECRET, 30, 6, 59_000)).toBe("287082");
  });
});

describe("generateTotp — entrées invalides", () => {
  it("renvoie une chaîne vide pour un secret vide", async () => {
    expect(await generateTotp("")).toBe("");
  });

  it("refuse un nombre de chiffres ou une période absurde", async () => {
    expect(await generateTotp(RFC_SECRET, 30, 2)).toBe("");
    expect(await generateTotp(RFC_SECRET, 0, 6)).toBe("");
  });
});

describe("extractTotpSecret / isValidTotpSecret", () => {
  it("extrait le secret d'une URI otpauth://", () => {
    const uri =
      "otpauth://totp/VaultKeep:ny@example.com?secret=JBSW Y3DP EHPK 3PXP&issuer=VaultKeep";
    expect(extractTotpSecret(uri)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("retire les espaces d'un secret brut", () => {
    expect(extractTotpSecret("  jbsw y3dp ehpk 3pxp ")).toBe("jbswy3dpehpk3pxp");
  });

  it("renvoie une chaîne vide pour une URI malformée", () => {
    expect(extractTotpSecret("otpauth://%%%")).toBe("");
  });

  it("valide les secrets base32 et rejette le reste", () => {
    expect(isValidTotpSecret("JBSWY3DPEHPK3PXP")).toBe(true);
    expect(isValidTotpSecret("court")).toBe(false);
    expect(isValidTotpSecret("ABCDEFGH1890")).toBe(false); // 0, 1, 8, 9 hors base32
  });
});

describe("totpRemaining", () => {
  afterEach(() => vi.useRealTimers());

  it("compte les secondes avant la rotation", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(1_700_000_010_000)); // 10 s après un multiple de 30
    expect(totpRemaining(30)).toBe(30 - (1_700_000_010 % 30));
  });
});
