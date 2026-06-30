import { create } from "zustand";
import { createClient } from "@/lib/supabase/client";
import {
  createVerifier,
  decryptJSON,
  deriveKey,
  encryptJSON,
  generateSalt,
  itemAad,
  verifyKey,
  KDF_ITERATIONS,
  type EncryptedPayload,
} from "@/lib/crypto";
import {
  sanitizeItemData,
  type VaultItem,
  type VaultItemData,
  type VaultItemRow,
} from "@/lib/types";

/** Message affichable, sans détail technique venant de la base. */
function userMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message.length < 120 ? e.message : fallback;
}

interface VaultState {
  /** Clé de chiffrement dérivée — UNIQUEMENT en mémoire, jamais persistée. */
  key: CryptoKey | null;
  unlocked: boolean;
  loading: boolean;
  items: VaultItem[];
  error: string | null;

  setupMasterPassword: (master: string) => Promise<boolean>;
  unlock: (master: string) => Promise<boolean>;
  hasMasterPassword: () => Promise<boolean>;
  lock: () => void;

  loadItems: () => Promise<void>;
  saveItem: (data: VaultItemData, id?: string) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  /** Importe en masse des entrées ; renvoie le nombre importé. */
  importItems: (entries: VaultItemData[]) => Promise<number>;
}

/**
 * Déchiffre une ligne. Les entrées récentes sont liées à leur id via l'AAD ;
 * les anciennes (créées avant cette protection) sont lues sans AAD puis
 * ré-enregistrées avec AAD à leur prochaine modification.
 */
export async function decryptRow(
  key: CryptoKey,
  row: VaultItemRow,
): Promise<VaultItem> {
  const payload: EncryptedPayload = { iv: row.iv, ciphertext: row.ciphertext };
  let raw: unknown;
  try {
    raw = await decryptJSON<unknown>(key, payload, itemAad(row.id));
  } catch {
    raw = await decryptJSON<unknown>(key, payload);
  }
  const data = sanitizeItemData(raw);
  return {
    ...data,
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const useVaultStore = create<VaultState>((set, get) => ({
  key: null,
  unlocked: false,
  loading: false,
  items: [],
  error: null,

  hasMasterPassword: async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("vault_keys")
      .select("user_id")
      .maybeSingle();
    return !!data;
  },

  setupMasterPassword: async (master) => {
    set({ loading: true, error: null });
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Session expirée.");

      const salt = generateSalt();
      const key = await deriveKey(master, salt, KDF_ITERATIONS);
      const verifier = await createVerifier(key);

      const { error } = await supabase.from("vault_keys").insert({
        user_id: user.id,
        salt,
        kdf_iterations: KDF_ITERATIONS,
        verifier_iv: verifier.iv,
        verifier_ct: verifier.ciphertext,
      });
      if (error) throw error;

      set({ key, unlocked: true, loading: false });
      await get().loadItems();
      return true;
    } catch (e) {
      set({
        loading: false,
        error: userMessage(e, "Échec de la configuration."),
      });
      return false;
    }
  },

  unlock: async (master) => {
    set({ loading: true, error: null });
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("vault_keys")
        .select("salt, kdf_iterations, verifier_iv, verifier_ct")
        .single();
      if (error || !data) throw new Error("Coffre introuvable.");

      const key = await deriveKey(master, data.salt, data.kdf_iterations);
      const ok = await verifyKey(key, {
        iv: data.verifier_iv,
        ciphertext: data.verifier_ct,
      });
      if (!ok) {
        set({ loading: false, error: "Mot de passe maître incorrect." });
        return false;
      }

      set({ key, unlocked: true, loading: false });
      await get().loadItems();
      return true;
    } catch (e) {
      set({
        loading: false,
        error: userMessage(e, "Échec du déverrouillage."),
      });
      return false;
    }
  },

  lock: () => set({ key: null, unlocked: false, items: [], error: null }),

  loadItems: async () => {
    const { key } = get();
    if (!key) return;
    set({ loading: true });
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("vault_items")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;

      // Une ligne illisible (corrompue ou altérée) ne bloque pas tout le coffre.
      const results = await Promise.allSettled(
        (data as VaultItemRow[]).map((row) => decryptRow(key, row)),
      );
      const items = results
        .filter((r): r is PromiseFulfilledResult<VaultItem> => r.status === "fulfilled")
        .map((r) => r.value);
      const failed = results.length - items.length;
      set({
        items,
        loading: false,
        error: failed > 0 ? `${failed} entrée(s) illisible(s) ignorée(s).` : null,
      });
    } catch (e) {
      set({
        loading: false,
        error: userMessage(e, "Échec du chargement."),
      });
    }
  },

  saveItem: async (data, id) => {
    const { key } = get();
    if (!key) throw new Error("Coffre verrouillé.");
    const supabase = createClient();
    const clean = sanitizeItemData(data);

    if (id) {
      const payload = await encryptJSON(key, clean, itemAad(id));
      const { error } = await supabase
        .from("vault_items")
        .update({ iv: payload.iv, ciphertext: payload.ciphertext })
        .eq("id", id);
      if (error) throw error;
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Session expirée.");
      // L'id est généré côté client pour pouvoir servir d'AAD dès l'insertion.
      const newId = crypto.randomUUID();
      const payload = await encryptJSON(key, clean, itemAad(newId));
      const { error } = await supabase.from("vault_items").insert({
        id: newId,
        user_id: user.id,
        iv: payload.iv,
        ciphertext: payload.ciphertext,
      });
      if (error) throw error;
    }
    await get().loadItems();
  },

  deleteItem: async (id) => {
    if (!get().key) throw new Error("Coffre verrouillé.");
    const supabase = createClient();
    const { error } = await supabase.from("vault_items").delete().eq("id", id);
    if (error) throw error;
    set((s) => ({ items: s.items.filter((i) => i.id !== id) }));
  },

  importItems: async (entries) => {
    const { key } = get();
    if (!key) throw new Error("Coffre verrouillé.");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Session expirée.");

    const rows = await Promise.all(
      entries.map(async (entry) => {
        const id = crypto.randomUUID();
        const payload = await encryptJSON(key, sanitizeItemData(entry), itemAad(id));
        return {
          id,
          user_id: user.id,
          iv: payload.iv,
          ciphertext: payload.ciphertext,
        };
      }),
    );
    if (rows.length > 0) {
      const { error } = await supabase.from("vault_items").insert(rows);
      if (error) throw error;
    }
    await get().loadItems();
    return rows.length;
  },
}));
