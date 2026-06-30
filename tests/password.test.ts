import { describe, expect, it } from "vitest";
import {
  DEFAULT_GENERATOR_OPTIONS,
  estimateStrength,
  generateSecret,
  type GeneratorOptions,
} from "@/lib/password";
import { WORDLIST } from "@/lib/wordlist";

const opts = (patch: Partial<GeneratorOptions>): GeneratorOptions => ({
  ...DEFAULT_GENERATOR_OPTIONS,
  ...patch,
});

describe("generateSecret — mode mot de passe", () => {
  it("respecte la longueur demandée", () => {
    for (const length of [8, 18, 32, 64]) {
      expect(generateSecret(opts({ length }))).toHaveLength(length);
    }
  });

  it("contient au moins un caractère de chaque jeu activé", () => {
    for (let i = 0; i < 200; i++) {
      const pw = generateSecret(opts({ length: 8 }));
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[2-9]/);
      expect(pw).toMatch(/[^a-zA-Z0-9]/);
    }
  });

  it("n'utilise que les jeux activés", () => {
    const pw = generateSecret(
      opts({ length: 40, uppercase: false, numbers: false, symbols: false }),
    );
    expect(pw).toMatch(/^[a-z]{40}$/);
  });

  it("exclut les chiffres ambigus 0 et 1", () => {
    const pw = generateSecret(
      opts({ length: 500, lowercase: false, uppercase: false, symbols: false }),
    );
    expect(pw).not.toMatch(/[01]/);
  });

  it("renvoie une chaîne vide si aucun jeu n'est actif", () => {
    expect(
      generateSecret(
        opts({ lowercase: false, uppercase: false, numbers: false, symbols: false }),
      ),
    ).toBe("");
  });

  it("ne produit pas de doublons sur 1000 tirages", () => {
    const set = new Set(Array.from({ length: 1000 }, () => generateSecret(opts({}))));
    expect(set.size).toBe(1000);
  });
});

describe("generateSecret — mode phrase de passe", () => {
  it("assemble le nombre de mots demandé avec le séparateur", () => {
    const phrase = generateSecret(
      opts({ mode: "passphrase", words: 5, separator: ".", capitalize: false, includeNumber: false }),
    );
    const parts = phrase.split(".");
    expect(parts).toHaveLength(5);
    for (const w of parts) expect(WORDLIST).toContain(w);
  });

  it("met une majuscule et ajoute un nombre si demandé", () => {
    const phrase = generateSecret(
      opts({ mode: "passphrase", words: 3, separator: "-", capitalize: true, includeNumber: true }),
    );
    const parts = phrase.split("-");
    expect(parts).toHaveLength(4);
    expect(parts[0][0]).toBe(parts[0][0].toUpperCase());
    expect(Number(parts[3])).toBeGreaterThanOrEqual(0);
    expect(Number(parts[3])).toBeLessThan(100);
  });
});

describe("estimateStrength", () => {
  it("renvoie « vide » pour une chaîne vide", () => {
    expect(estimateStrength("").level).toBe("vide");
  });

  it.each([
    ["abc", "faible"],
    ["motdepasse", "moyen"],
    ["Motdepasse2024", "bon"],
    ["X7#kP!q9@Lm2$vR8&wZ4", "excellent"],
  ])("« %s » est %s", (pw, level) => {
    expect(estimateStrength(pw).level).toBe(level);
  });

  it("un mot de passe généré par défaut est excellent", () => {
    expect(estimateStrength(generateSecret(DEFAULT_GENERATOR_OPTIONS)).score).toBe(4);
  });
});
