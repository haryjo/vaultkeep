import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeVault, checkBreached, scoreLabel } from "@/lib/security";
import type { VaultItem } from "@/lib/types";

let n = 0;
const item = (password: string): VaultItem => ({
  id: String(++n),
  createdAt: "",
  updatedAt: "",
  name: `Entrée ${n}`,
  username: "",
  password,
  url: "",
  notes: "",
  category: "Général",
  favorite: false,
});

describe("analyzeVault", () => {
  it("renvoie 100 pour un coffre vide", () => {
    expect(analyzeVault([]).score).toBe(100);
  });

  it("détecte les mots de passe faibles et réutilisés", () => {
    const strong = "X7#kP!q9@Lm2$vR8&wZ4";
    const result = analyzeVault([
      item("123456"),
      item(strong),
      item(strong),
      item("Unique&Robuste#Pass2026!"),
      item(""), // sans mot de passe : ignoré
    ]);
    expect(result.total).toBe(4);
    expect(result.weak).toHaveLength(1);
    expect(result.reused).toHaveLength(2);
    expect(result.score).toBe(25);
  });
});

describe("scoreLabel", () => {
  it.each([
    [100, "Excellente"],
    [75, "Correcte"],
    [50, "À renforcer"],
    [10, "Vulnérable"],
  ])("%i → %s", (score, label) => {
    expect(scoreLabel(score)).toBe(label);
  });
});

describe("checkBreached (k-anonymat)", () => {
  afterEach(() => vi.unstubAllGlobals());

  // SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
  it("n'envoie que les 5 premiers caractères du hash", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("1E4C9B93F3F0682250B6CF8331B7EE68FD8:9545824\r\nABCDEF:1"),
    );
    vi.stubGlobal("fetch", fetchMock);

    expect(await checkBreached("password")).toBe(9545824);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.pwnedpasswords.com/range/5BAA6");
    expect(init.headers["Add-Padding"]).toBe("true");
  });

  it("renvoie 0 si le suffixe est absent", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("AAAA:3")));
    expect(await checkBreached("password")).toBe(0);
  });

  it("lève une erreur si le service répond mal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 503 })),
    );
    await expect(checkBreached("password")).rejects.toThrow(/indisponible/);
  });
});
