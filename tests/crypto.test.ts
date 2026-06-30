import { describe, expect, it } from "vitest";
import {
  assertKdfParams,
  base64ToBuffer,
  bufferToBase64,
  createVerifier,
  decryptJSON,
  decryptString,
  deriveKey,
  encryptJSON,
  encryptString,
  generateSalt,
  itemAad,
  verifyKey,
  KDF_ITERATIONS,
  MIN_KDF_ITERATIONS,
  MAX_KDF_ITERATIONS,
} from "@/lib/crypto";

const MASTER = "correct horse battery staple";

describe("base64", () => {
  it("fait un aller-retour sans perte sur tous les octets", () => {
    const bytes = new Uint8Array(256).map((_, i) => i);
    const back = new Uint8Array(base64ToBuffer(bufferToBase64(bytes.buffer)));
    expect(Array.from(back)).toEqual(Array.from(bytes));
  });
});

describe("generateSalt", () => {
  it("produit 16 octets aléatoires et uniques", () => {
    const a = generateSalt();
    const b = generateSalt();
    expect(base64ToBuffer(a).byteLength).toBe(16);
    expect(a).not.toBe(b);
  });
});

describe("assertKdfParams", () => {
  const salt = generateSalt();

  it("accepte les paramètres par défaut", () => {
    expect(() => assertKdfParams(salt, KDF_ITERATIONS)).not.toThrow();
  });

  it.each([0, 1, 1000, MIN_KDF_ITERATIONS - 1, MAX_KDF_ITERATIONS + 1, 1.5, NaN])(
    "refuse %s itérations (attaque par rétrogradation ou DoS)",
    (it_) => {
      expect(() => assertKdfParams(salt, it_)).toThrow(/itérations/);
    },
  );

  it("refuse un sel trop court ou invalide", () => {
    expect(() => assertKdfParams(btoa("court"), KDF_ITERATIONS)).toThrow(/sel/);
    expect(() => assertKdfParams("%%%pas-du-base64", KDF_ITERATIONS)).toThrow(/sel/);
  });
});

describe("chiffrement AES-GCM", () => {
  it("chiffre puis déchiffre une chaîne", async () => {
    const key = await deriveKey(MASTER, generateSalt());
    const payload = await encryptString(key, "secret 🔐 éàü");
    expect(payload.ciphertext).not.toContain("secret");
    expect(await decryptString(key, payload)).toBe("secret 🔐 éàü");
  });

  it("utilise un IV différent à chaque chiffrement", async () => {
    const key = await deriveKey(MASTER, generateSalt());
    const a = await encryptString(key, "même texte");
    const b = await encryptString(key, "même texte");
    expect(a.iv).not.toBe(b.iv);
    expect(a.ciphertext).not.toBe(b.ciphertext);
  });

  it("échoue avec une mauvaise clé", async () => {
    const salt = generateSalt();
    const good = await deriveKey(MASTER, salt);
    const bad = await deriveKey("mauvais mot de passe", salt);
    const payload = await encryptString(good, "données");
    await expect(decryptString(bad, payload)).rejects.toThrow();
  });

  it("détecte une altération du texte chiffré", async () => {
    const key = await deriveKey(MASTER, generateSalt());
    const payload = await encryptString(key, "données");
    const bytes = new Uint8Array(base64ToBuffer(payload.ciphertext));
    bytes[0] ^= 0xff;
    await expect(
      decryptString(key, { ...payload, ciphertext: bufferToBase64(bytes.buffer) }),
    ).rejects.toThrow();
  });

  it("refuse un IV de taille incorrecte", async () => {
    const key = await deriveKey(MASTER, generateSalt());
    const payload = await encryptString(key, "données");
    await expect(
      decryptString(key, { ...payload, iv: bufferToBase64(new Uint8Array(8).buffer) }),
    ).rejects.toThrow(/IV/);
  });

  it("lie le contenu à son AAD (anti-échange de lignes)", async () => {
    const key = await deriveKey(MASTER, generateSalt());
    const payload = await encryptJSON(key, { a: 1 }, itemAad("id-1"));
    expect(await decryptJSON(key, payload, itemAad("id-1"))).toEqual({ a: 1 });
    await expect(decryptJSON(key, payload, itemAad("id-2"))).rejects.toThrow();
    await expect(decryptJSON(key, payload)).rejects.toThrow();
  });

  it("la clé dérivée n'est pas exportable", async () => {
    const key = await deriveKey(MASTER, generateSalt());
    expect(key.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("raw", key)).rejects.toThrow();
  });
});

describe("vérificateur du mot de passe maître", () => {
  it("valide le bon mot de passe et rejette le mauvais", async () => {
    const salt = generateSalt();
    const key = await deriveKey(MASTER, salt);
    const verifier = await createVerifier(key);

    expect(await verifyKey(await deriveKey(MASTER, salt), verifier)).toBe(true);
    expect(await verifyKey(await deriveKey("autre", salt), verifier)).toBe(false);
  });

  it("rejette un vérificateur chiffré avec un autre texte", async () => {
    const key = await deriveKey(MASTER, generateSalt());
    const forged = await encryptString(key, "autre-chose");
    expect(await verifyKey(key, forged)).toBe(false);
  });
});
