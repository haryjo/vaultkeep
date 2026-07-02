import { describe, expect, it } from "vitest";
import {
  BACKUP_FORMAT,
  MAX_BACKUP_BYTES,
  exportBackup,
  importBackup,
} from "@/lib/backup";
import { deriveKey, encryptString } from "@/lib/crypto";
import type { VaultItem } from "@/lib/types";

const item = (patch: Partial<VaultItem> = {}): VaultItem => ({
  id: "1",
  createdAt: "2026-06-01T00:00:00Z",
  updatedAt: "2026-06-01T00:00:00Z",
  name: "GitHub",
  username: "haryjo",
  password: "S3cret!Pass",
  url: "github.com",
  notes: "",
  category: "Travail",
  favorite: true,
  totp: "",
  ...patch,
});

describe("sauvegarde chiffrée", () => {
  it("exporte puis réimporte les entrées à l'identique", async () => {
    const items = [item(), item({ id: "2", name: "Gmail", favorite: false })];
    const file = await exportBackup(items, "phrase-de-sauvegarde");
    const restored = await importBackup(file, "phrase-de-sauvegarde");
    expect(restored.map((r) => r.name)).toEqual(["GitHub", "Gmail"]);
    expect(restored[0].password).toBe("S3cret!Pass");
    // Les métadonnées serveur ne sont pas exportées.
    expect(restored[0]).not.toHaveProperty("id");
  });

  it("ne contient aucune donnée en clair", async () => {
    const file = await exportBackup([item()], "phrase-de-sauvegarde");
    expect(file).not.toContain("S3cret!Pass");
    expect(file).not.toContain("haryjo");
    expect(JSON.parse(file).format).toBe(BACKUP_FORMAT);
  });

  it("refuse un mauvais mot de passe", async () => {
    const file = await exportBackup([item()], "bon-mot-de-passe");
    await expect(importBackup(file, "mauvais")).rejects.toThrow(/incorrect/);
  });

  it("refuse un fichier qui n'est pas du JSON", async () => {
    await expect(importBackup("pas du json", "x")).rejects.toThrow(/illisible/);
  });

  it("refuse un format ou une version inconnus", async () => {
    const file = JSON.parse(await exportBackup([item()], "pp-pp-pp-pp"));
    await expect(
      importBackup(JSON.stringify({ ...file, format: "autre" }), "pp-pp-pp-pp"),
    ).rejects.toThrow(/Format/);
    await expect(
      importBackup(JSON.stringify({ ...file, version: 99 }), "pp-pp-pp-pp"),
    ).rejects.toThrow(/Version/);
  });

  it("refuse un fichier forgé avec trop peu d'itérations", async () => {
    const file = JSON.parse(await exportBackup([item()], "pp-pp-pp-pp"));
    await expect(
      importBackup(JSON.stringify({ ...file, iterations: 1 }), "pp-pp-pp-pp"),
    ).rejects.toThrow(/itérations/);
  });

  it("refuse un fichier trop volumineux", async () => {
    await expect(importBackup("x".repeat(MAX_BACKUP_BYTES + 1), "x")).rejects.toThrow(
      /volumineux/,
    );
  });

  it("nettoie les entrées importées (types et champs inconnus)", async () => {
    const file = JSON.parse(await exportBackup([], "pp-pp-pp-pp"));
    const key = await deriveKey("pp-pp-pp-pp", file.salt, file.iterations);
    const evil = await encryptString(
      key,
      JSON.stringify([{ name: 42, password: "ok", favorite: "yes", __proto__x: 1 }]),
      "vaultkeep.backup:v1",
    );
    const forged = JSON.stringify({ ...file, ...evil });
    const [entry] = await importBackup(forged, "pp-pp-pp-pp");
    expect(entry.name).toBe("");
    expect(entry.password).toBe("ok");
    expect(entry.favorite).toBe(false);
    expect(entry).not.toHaveProperty("__proto__x");
  });

  it("reste compatible avec les sauvegardes sans AAD", async () => {
    const file = JSON.parse(await exportBackup([], "pp-pp-pp-pp"));
    const key = await deriveKey("pp-pp-pp-pp", file.salt, file.iterations);
    const legacy = await encryptString(key, JSON.stringify([{ name: "Ancien" }]));
    const [entry] = await importBackup(
      JSON.stringify({ ...file, ...legacy }),
      "pp-pp-pp-pp",
    );
    expect(entry.name).toBe("Ancien");
  });
});
