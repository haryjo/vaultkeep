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
