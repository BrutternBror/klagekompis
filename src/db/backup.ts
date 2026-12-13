import { CATEGORY_IDS } from '../rules/categories';
import {
  db as defaultDb,
  imageToBlob,
  type AppSettings,
  type StoredImage,
  type Complaint,
  type KlagekompisDb,
  type LearnedItem,
  type LearnedStore,
  type Purchase,
  type Receipt,
  type StoreReply,
} from './db';

export const BACKUP_FORMAT = 'klagekompis-backup';
/** Version 2 added the remembered corrections; version 1 files can still be imported. */
export const BACKUP_VERSION = 2;

/** A blob stored as a data URL ("data:image/jpeg;base64,…"), so the backup is plain JSON. */
type EncodedBlob = string | null;

type WithEncodedImage<T> = Omit<T, 'imageBlob'> & { imageBlob: EncodedBlob };

export type BackupFile = {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  receipts: WithEncodedImage<Receipt>[];
  purchases: Purchase[];
  complaints: Complaint[];
  storeReplies: WithEncodedImage<StoreReply>[];
  settings: AppSettings[];
  learnedItems?: LearnedItem[];
  learnedStores?: LearnedStore[];
};

async function blobToDataUrl(image: StoredImage | null): Promise<EncodedBlob> {
  const blob = imageToBlob(image);
  if (!blob) return null;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`;
}

function dataUrlToImage(value: EncodedBlob): StoredImage | null {
  if (!value) return null;
  const match = /^data:([^;,]*);base64,(.*)$/.exec(value);
  if (!match) throw new BackupError('Ugyldig bilde i sikkerhetskopien.');
  const binary = atob(match[2] ?? '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { type: match[1] || 'application/octet-stream', bytes: bytes.buffer };
}

/** Errors with a message that can be shown to the user (Norwegian). */
export class BackupError extends Error {}

export async function exportBackup(database: KlagekompisDb = defaultDb): Promise<BackupFile> {
  const [receipts, purchases, complaints, storeReplies, settings, learnedItems, learnedStores] =
    await Promise.all([
      database.receipts.toArray(),
      database.purchases.toArray(),
      database.complaints.toArray(),
      database.storeReplies.toArray(),
      database.settings.toArray(),
      database.learnedItems.toArray(),
      database.learnedStores.toArray(),
    ]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    receipts: await Promise.all(
      receipts.map(async (r) => ({ ...r, imageBlob: await blobToDataUrl(r.imageBlob) })),
    ),
    purchases,
    complaints,
    storeReplies: await Promise.all(
      storeReplies.map(async (r) => ({ ...r, imageBlob: await blobToDataUrl(r.imageBlob) })),
    ),
    settings,
    learnedItems,
    learnedStores,
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Checks the structure of a parsed backup file. Throws BackupError with a readable message. */
export function validateBackup(data: unknown): BackupFile {
  if (!isObject(data) || data.format !== BACKUP_FORMAT) {
    throw new BackupError('Filen er ikke en sikkerhetskopi fra Klagekompis.');
  }
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) {
    throw new BackupError(
      'Sikkerhetskopien er laget med en nyere versjon av Klagekompis. Oppdater appen og prøv igjen.',
    );
  }
  for (const key of ['receipts', 'purchases', 'complaints', 'storeReplies', 'settings'] as const) {
    if (!Array.isArray(data[key])) throw new BackupError('Sikkerhetskopien er ufullstendig.');
  }
  const purchases = data.purchases as unknown[];
  for (const p of purchases) {
    if (
      !isObject(p) ||
      typeof p.name !== 'string' ||
      typeof p.receiptId !== 'number' ||
      !(CATEGORY_IDS as readonly unknown[]).includes(p.category)
    ) {
      throw new BackupError('Sikkerhetskopien inneholder en vare som ikke kan leses.');
    }
  }
  for (const r of data.receipts as unknown[]) {
    if (!isObject(r) || typeof r.id !== 'number' || typeof r.purchaseDate !== 'string') {
      throw new BackupError('Sikkerhetskopien inneholder en kvittering som ikke kan leses.');
    }
  }
  for (const key of ['learnedItems', 'learnedStores'] as const) {
    if (data[key] !== undefined && !Array.isArray(data[key])) {
      throw new BackupError('Sikkerhetskopien er ufullstendig.');
    }
  }
  for (const x of (data.learnedItems as unknown[] | undefined) ?? []) {
    if (
      !isObject(x) ||
      typeof x.key !== 'string' ||
      !(CATEGORY_IDS as readonly unknown[]).includes(x.category)
    ) {
      throw new BackupError('Sikkerhetskopien inneholder en rettelse som ikke kan leses.');
    }
  }
  return data as unknown as BackupFile;
}

/** Replaces all data with the backup. */
export async function importBackup(
  data: unknown,
  database: KlagekompisDb = defaultDb,
): Promise<{ receipts: number; purchases: number }> {
  const backup = validateBackup(data);
  const receipts: Receipt[] = backup.receipts.map((r) => ({
    ...r,
    imageBlob: dataUrlToImage(r.imageBlob),
  }));
  const storeReplies: StoreReply[] = backup.storeReplies.map((r) => ({
    ...r,
    imageBlob: dataUrlToImage(r.imageBlob),
  }));
  await database.transaction('rw', database.tables, async () => {
    await Promise.all(database.tables.map((t) => t.clear()));
    await database.receipts.bulkAdd(receipts);
    await database.purchases.bulkAdd(backup.purchases);
    await database.complaints.bulkAdd(backup.complaints);
    await database.storeReplies.bulkAdd(storeReplies);
    await database.settings.bulkAdd(backup.settings);
    await database.learnedItems.bulkAdd(backup.learnedItems ?? []);
    await database.learnedStores.bulkAdd(backup.learnedStores ?? []);
  });
  return { receipts: receipts.length, purchases: backup.purchases.length };
}

export async function deleteAllData(database: KlagekompisDb = defaultDb): Promise<void> {
  await database.transaction('rw', database.tables, async () => {
    await Promise.all(database.tables.map((t) => t.clear()));
  });
}

export function backupFileName(date = new Date()): string {
  return `klagekompis-sikkerhetskopi-${date.toISOString().slice(0, 10)}.json`;
}
