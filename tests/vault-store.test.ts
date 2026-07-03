import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createVerifier,
  deriveKey,
  encryptJSON,
  generateSalt,
  itemAad,
  KDF_ITERATIONS,
} from "@/lib/crypto";
import type { VaultItemRow } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Faux client Supabase en mémoire                                     */
/* ------------------------------------------------------------------ */

type Row = Record<string, unknown>;
const db: { vault_keys: Row[]; vault_items: Row[] } = { vault_keys: [], vault_items: [] };
const USER = { id: "user-1" };

function table(name: keyof typeof db) {
  const filters: [string, unknown][] = [];
  const rows = () => db[name].filter((r) => filters.every(([k, v]) => r[k] === v));
  const api = {
    select: () => api,
    order: () => api,
    eq: (k: string, v: unknown) => (filters.push([k, v]), api),
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    single: async () => {
      const r = rows();
      return r.length === 1
        ? { data: r[0], error: null }
        : { data: null, error: { message: "not found" } };
    },
    then: (resolve: (v: unknown) => void) => resolve({ data: rows(), error: null }),
    insert: async (input: Row | Row[]) => {
      const list = Array.isArray(input) ? input : [input];
      for (const r of list) {
        db[name].push({
          id: r.id ?? crypto.randomUUID(),
          created_at: "2026-06-01T00:00:00Z",
          updated_at: "2026-06-01T00:00:00Z",
          ...r,
        });
      }
      return { error: null };
    },
    update: (patch: Row) => ({
      eq: async (k: string, v: unknown) => {
        db[name].filter((r) => r[k] === v).forEach((r) => Object.assign(r, patch));
        return { error: null };
      },
    }),
    delete: () => ({
      eq: async (k: string, v: unknown) => {
        db[name] = db[name].filter((r) => r[k] !== v);
        return { error: null };
      },
    }),
  };
  return api;
}

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: (name: keyof typeof db) => table(name),
    auth: { getUser: async () => ({ data: { user: USER } }) },
  }),
}));

const { useVaultStore } = await import("@/store/vault");
const store = () => useVaultStore.getState();

const MASTER = "MonMotDePasseMaitre!2026";
const entry = {
  name: "GitHub",
  username: "haryjo",
  password: "S3cret!",
  url: "github.com",
  notes: "",
  category: "Travail",
  favorite: false,
  totp: "",
};

beforeEach(() => {
  db.vault_keys = [];
  db.vault_items = [];
  store().lock();
});

describe("configuration et déverrouillage", () => {
  it("configure le mot de passe maître sans le stocker", async () => {
    expect(await store().hasMasterPassword()).toBe(false);
    expect(await store().setupMasterPassword(MASTER)).toBe(true);
    expect(store().unlocked).toBe(true);
    expect(await store().hasMasterPassword()).toBe(true);
    expect(JSON.stringify(db.vault_keys)).not.toContain(MASTER);
  });

  it("déverrouille avec le bon mot de passe et refuse le mauvais", async () => {
    await store().setupMasterPassword(MASTER);
    store().lock();
    expect(await store().unlock("mauvais")).toBe(false);
    expect(store().error).toMatch(/incorrect/);
    expect(await store().unlock(MASTER)).toBe(true);
    expect(store().key).not.toBeNull();
  });

  it("refuse des paramètres KDF rétrogradés par le serveur", async () => {
    await store().setupMasterPassword(MASTER);
    store().lock();
    db.vault_keys[0].kdf_iterations = 1;
    expect(await store().unlock(MASTER)).toBe(false);
    expect(store().error).toMatch(/itérations/);
  });

  it("le verrouillage efface la clé et les entrées déchiffrées", async () => {
    await store().setupMasterPassword(MASTER);
    await store().saveItem(entry);
    store().lock();
    expect(store().key).toBeNull();
    expect(store().items).toEqual([]);
  });
});

describe("entrées du coffre", () => {
  beforeEach(async () => {
    await store().setupMasterPassword(MASTER);
  });

  it("chiffre les entrées avant l'envoi au serveur", async () => {
    await store().saveItem(entry);
    const raw = JSON.stringify(db.vault_items);
    expect(raw).not.toContain("GitHub");
    expect(raw).not.toContain("S3cret!");
    expect(store().items[0].name).toBe("GitHub");
  });

  it("modifie puis supprime une entrée", async () => {
    await store().saveItem(entry);
    const { id } = store().items[0];
    await store().saveItem({ ...entry, name: "GitHub Pro" }, id);
    expect(store().items[0].name).toBe("GitHub Pro");
    await store().deleteItem(id);
    expect(store().items).toHaveLength(0);
    expect(db.vault_items).toHaveLength(0);
  });

  it("détecte l'échange des contenus chiffrés de deux lignes", async () => {
    await store().saveItem({ ...entry, name: "A" });
    await store().saveItem({ ...entry, name: "B" });
    const [r1, r2] = db.vault_items;
    [r1.ciphertext, r2.ciphertext] = [r2.ciphertext, r1.ciphertext];
    [r1.iv, r2.iv] = [r2.iv, r1.iv];
    await store().loadItems();
    expect(store().items).toHaveLength(0);
    expect(store().error).toMatch(/illisible/);
  });

  it("lit encore les anciennes entrées chiffrées sans AAD", async () => {
    const keyRow = db.vault_keys[0];
    const key = await deriveKey(MASTER, keyRow.salt as string, KDF_ITERATIONS);
    const legacy = await encryptJSON(key, { ...entry, name: "Ancienne" });
    db.vault_items.push({ id: "legacy", user_id: USER.id, ...legacy });
    await store().loadItems();
    expect(store().items.map((i) => i.name)).toContain("Ancienne");
  });

  it("importe des entrées en masse", async () => {
    const count = await store().importItems([entry, { ...entry, name: "Gmail" }]);
    expect(count).toBe(2);
    expect(store().items).toHaveLength(2);
  });

  it("refuse toute opération quand le coffre est verrouillé", async () => {
    await store().saveItem(entry);
    const { id } = store().items[0];
    store().lock();
    await expect(store().saveItem(entry)).rejects.toThrow(/verrouillé/);
    await expect(store().deleteItem(id)).rejects.toThrow(/verrouillé/);
    await expect(store().importItems([entry])).rejects.toThrow(/verrouillé/);
  });
});

describe("decryptRow", () => {
  it("vérifie l'AAD de chaque ligne", async () => {
    const { decryptRow } = await import("@/store/vault");
    const salt = generateSalt();
    const key = await deriveKey(MASTER, salt);
    await createVerifier(key);
    const payload = await encryptJSON(key, entry, itemAad("row-1"));
    const row: VaultItemRow = {
      id: "row-1",
      user_id: USER.id,
      created_at: "",
      updated_at: "",
      ...payload,
    };
    expect((await decryptRow(key, row)).name).toBe("GitHub");
    await expect(decryptRow(key, { ...row, id: "row-2" })).rejects.toThrow();
  });
});
