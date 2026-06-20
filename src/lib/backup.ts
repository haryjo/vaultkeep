/**
 * backup.ts — Export / import chiffré du coffre.
 * Le fichier exporté est lui-même chiffré avec un mot de passe choisi par
 * l'utilisateur (indépendant du mot de passe maître), de sorte qu'une
 * sauvegarde reste inutilisable sans ce mot de passe.
 */
import {
  deriveKey,
  encryptString,
  decryptString,
  generateSalt,
  KDF_ITERATIONS,
} from "./crypto";
import type { VaultItem, VaultItemData } from "./types";

const FORMAT = "vaultkeep.backup";
const VERSION = 1;

interface BackupFile {
  format: typeof FORMAT;
  version: number;
  createdAt: string;
  salt: string;
  iterations: number;
  iv: string;
  ciphertext: string;
}

function toData(item: VaultItem): VaultItemData {
  return {
    name: item.name,
    username: item.username,
    password: item.password,
    url: item.url,
    notes: item.notes,
    category: item.category,
    favorite: item.favorite,
    totp: item.totp ?? "",
  };
}

/** Produit le contenu JSON d'une sauvegarde chiffrée. */
export async function exportBackup(
  items: VaultItem[],
  passphrase: string,
): Promise<string> {
  const salt = generateSalt();
  const key = await deriveKey(passphrase, salt, KDF_ITERATIONS);
  const payload = await encryptString(key, JSON.stringify(items.map(toData)));

  const file: BackupFile = {
    format: FORMAT,
    version: VERSION,
    createdAt: new Date().toISOString(),
    salt,
    iterations: KDF_ITERATIONS,
    iv: payload.iv,
    ciphertext: payload.ciphertext,
  };
  return JSON.stringify(file, null, 2);
}

/** Déchiffre une sauvegarde et renvoie les entrées à importer. */
export async function importBackup(
  content: string,
  passphrase: string,
): Promise<VaultItemData[]> {
  let file: BackupFile;
  try {
    file = JSON.parse(content);
  } catch {
    throw new Error("Fichier illisible.");
  }
  if (file.format !== FORMAT) throw new Error("Format de fichier invalide.");

  const key = await deriveKey(passphrase, file.salt, file.iterations);
  let json: string;
  try {
    json = await decryptString(key, { iv: file.iv, ciphertext: file.ciphertext });
  } catch {
    throw new Error("Mot de passe de sauvegarde incorrect.");
  }
  return JSON.parse(json) as VaultItemData[];
}
