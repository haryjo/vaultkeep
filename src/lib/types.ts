/** Le contenu déchiffré d'une entrée du coffre. */
export interface VaultItemData {
  name: string;
  username: string;
  password: string;
  url: string;
  notes: string;
  category: string;
  favorite: boolean;
  /** Secret TOTP (base32) pour l'authentification à deux facteurs, optionnel. */
  totp?: string;
}

/** Une entrée du coffre déchiffrée, telle que manipulée dans l'UI. */
export interface VaultItem extends VaultItemData {
  id: string;
  createdAt: string;
  updatedAt: string;
}

/** La forme brute (chiffrée) stockée dans Supabase. */
export interface VaultItemRow {
  id: string;
  user_id: string;
  iv: string;
  ciphertext: string;
  created_at: string;
  updated_at: string;
}

export const EMPTY_ITEM: VaultItemData = {
  name: "",
  username: "",
  password: "",
  url: "",
  notes: "",
  category: "Général",
  favorite: false,
  totp: "",
};

export const CATEGORIES = [
  "Général",
  "Réseaux sociaux",
  "Travail",
  "Banque & finance",
  "E-mail",
  "Achats",
  "Divertissement",
] as const;

/**
 * Couleur déterministe (teinte HSL) dérivée du nom, pour les avatars
 * monogrammes. Stable d'une session à l'autre, sans stockage.
 */
export function monogramHue(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 360;
  }
  return hash;
}

/** Longueurs maximales acceptées par champ (protège l'UI et la base). */
export const FIELD_LIMITS = {
  name: 200,
  username: 500,
  password: 2_000,
  url: 2_000,
  notes: 10_000,
  category: 100,
  totp: 500,
} as const;

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/**
 * Normalise une entrée de provenance non fiable (fichier importé, ancienne
 * version du format) : types forcés, champs inconnus ignorés, longueurs bornées.
 */
export function sanitizeItemData(raw: unknown): VaultItemData {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    name: str(o.name, FIELD_LIMITS.name),
    username: str(o.username, FIELD_LIMITS.username),
    password: str(o.password, FIELD_LIMITS.password),
    url: str(o.url, FIELD_LIMITS.url),
    notes: str(o.notes, FIELD_LIMITS.notes),
    category: str(o.category, FIELD_LIMITS.category) || EMPTY_ITEM.category,
    favorite: o.favorite === true,
    totp: str(o.totp, FIELD_LIMITS.totp),
  };
}
