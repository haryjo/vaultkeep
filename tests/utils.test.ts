import { describe, expect, it } from "vitest";
import { cn, safeExternalUrl } from "@/lib/utils";
import { FIELD_LIMITS, monogramHue, sanitizeItemData } from "@/lib/types";

describe("safeExternalUrl", () => {
  it.each([
    ["github.com", "https://github.com/"],
    ["https://exemple.mg/connexion", "https://exemple.mg/connexion"],
    ["http://localhost:3000", "http://localhost:3000/"],
    ["  www.canthor.mg  ", "https://www.canthor.mg/"],
  ])("%s → %s", (input, expected) => {
    expect(safeExternalUrl(input)).toBe(expected);
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(document.cookie)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "",
    "   ",
  ])("bloque %s", (input) => {
    expect(safeExternalUrl(input)).toBeNull();
  });
});

describe("cn", () => {
  it("fusionne et résout les conflits Tailwind", () => {
    expect(cn("p-2", false && "hidden", "p-4")).toBe("p-4");
  });
});

describe("sanitizeItemData", () => {
  it("force les types et applique les valeurs par défaut", () => {
    const data = sanitizeItemData({ name: "X", favorite: 1, category: "" });
    expect(data).toEqual({
      name: "X",
      username: "",
      password: "",
      url: "",
      notes: "",
      category: "Général",
      favorite: false,
      totp: "",
    });
  });

  it("tronque les champs trop longs", () => {
    const data = sanitizeItemData({ notes: "a".repeat(50_000) });
    expect(data.notes).toHaveLength(FIELD_LIMITS.notes);
  });

  it("gère les entrées non objet", () => {
    expect(sanitizeItemData(null).name).toBe("");
    expect(sanitizeItemData("texte").name).toBe("");
  });
});

describe("monogramHue", () => {
  it("est déterministe et borné", () => {
    expect(monogramHue("GitHub")).toBe(monogramHue("GitHub"));
    expect(monogramHue("GitHub")).toBeGreaterThanOrEqual(0);
    expect(monogramHue("GitHub")).toBeLessThan(360);
  });
});
