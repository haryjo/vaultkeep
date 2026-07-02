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
import { sanitizeItemData, type VaultItem, type VaultItemData } from "./types";

export const BACKUP_FORMAT = "vaultkeep.backup";
export const BACKUP_VERSION = 1;
/** Taille maximale d'un fichier importé (10 Mo). */
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
/** Nombre maximal d'entrées par import. */
export const MAX_BACKUP_ITEMS = 5_000;
/** AAD : lie le contenu chiffré au format et à sa version. */
const BACKUP_AAD = `${BACKUP_FORMAT}:v${BACKUP_VERSION}`;

interface BackupFile {
  format: typeof BACKUP_FORMAT;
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
  const payload = await encryptString(
    key,
    JSON.stringify(items.map(toData)),
    BACKUP_AAD,
  );

  const file: BackupFile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    salt,
    iterations: KDF_ITERATIONS,
    iv: payload.iv,
    ciphertext: payload.ciphertext,
  };
  return JSON.stringify(file, null, 2);
}

function parseBackupFile(content: string): BackupFile {
  if (content.length > MAX_BACKUP_BYTES) {
    throw new Error("Fichier trop volumineux.");
  }
  let file: unknown;
  try {
    file = JSON.parse(content);
  } catch {
    throw new Error("Fichier illisible.");
  }
  const f = file as Partial<BackupFile> | null;
  if (!f || typeof f !== "object" || f.format !== BACKUP_FORMAT) {
    throw new Error("Format de fichier invalide.");
  }
  if (f.version !== BACKUP_VERSION) {
    throw new Error("Version de sauvegarde non prise en charge.");
  }
  if (
    typeof f.salt !== "string" ||
    typeof f.iv !== "string" ||
    typeof f.ciphertext !== "string" ||
    typeof f.iterations !== "number"
  ) {
    throw new Error("Format de fichier invalide.");
  }
  return f as BackupFile;
}

/** Déchiffre une sauvegarde et renvoie les entrées à importer. */
export async function importBackup(
  content: string,
  passphrase: string,
): Promise<VaultItemData[]> {
  const file = parseBackupFile(content);

  // deriveKey refuse les itérations hors bornes (fichier forgé).
  const key = await deriveKey(passphrase, file.salt, file.iterations);
  const payload = { iv: file.iv, ciphertext: file.ciphertext };
  let json: string;
  try {
    json = await decryptString(key, payload, BACKUP_AAD);
  } catch {
    try {
      // Sauvegardes produites avant l'ajout de l'AAD.
      json = await decryptString(key, payload);
    } catch {
      throw new Error("Mot de passe de sauvegarde incorrect.");
    }
  }

  const entries: unknown = JSON.parse(json);
  if (!Array.isArray(entries)) throw new Error("Contenu de sauvegarde invalide.");
  if (entries.length > MAX_BACKUP_ITEMS) {
    throw new Error("Trop d'entrées dans la sauvegarde.");
  }
  return entries.map(sanitizeItemData);
}
