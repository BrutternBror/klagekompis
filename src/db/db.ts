import Dexie, { type EntityTable } from 'dexie';
import type { CategoryId } from '../rules/categories';
import type {
  Certainty,
  Pronoun,
  ReasonCode,
  Remedy,
  RuleId,
  AssessmentLevel,
} from '../rules/types';

/**
 * A photo as stored in the database. New photos are stored as bytes, because Safari cannot store
 * Blob objects in IndexedDB in private browsing ("UnknownError"). Data saved by earlier versions
 * of the app may still hold a Blob, so both are read.
 */
export type StoredImage = { type: string; bytes: ArrayBuffer } | Blob;

export async function toStoredImage(blob: Blob | null | undefined): Promise<StoredImage | null> {
  if (!blob) return null;
  return { type: blob.type || 'image/jpeg', bytes: await blob.arrayBuffer() };
}

export function imageToBlob(image: StoredImage | null | undefined): Blob | null {
  if (!image) return null;
  if (image instanceof Blob) return image;
  return new Blob([image.bytes], { type: image.type });
}

// Data model from chapter 7. All dates are ISO strings (yyyy-mm-dd), timestamps are ISO date-times.

export type Receipt = {
  id?: number;
  storeName: string;
  storeOrgNumber: string | null;
  purchaseDate: string;
  deliveryDate: string | null;
  orderNumber: string | null;
  total: number | null;
  imageBlob: StoredImage | null;
  source: 'photo' | 'manual';
  createdAt: string;
};

export type PurchaseStatus = 'ok' | 'complaint_open' | 'resolved' | 'expired';

export type Purchase = {
  id?: number;
  receiptId: number;
  name: string;
  category: CategoryId;
  pronoun: Pronoun;
  price: number | null;
  deadline: string;
  deadlineYears: 2 | 5;
  deadlineCertainty: Certainty;
  presumptionUntil: string | null;
  status: PurchaseStatus;
};

export type ComplaintStatus = 'draft' | 'sent' | 'store_replied' | 'resolved' | 'escalated';

export type Complaint = {
  id?: number;
  purchaseId: number;
  problem: string;
  remedy: Remedy;
  letterText: string;
  sentAt: string | null;
  status: ComplaintStatus;
  followUpAt: string | null;
};

export type StoreReply = {
  id?: number;
  complaintId: number;
  rawText: string;
  imageBlob: StoredImage | null;
  reasonCodes: ReasonCode[];
  /** What the app read before the user confirmed or changed it (for error reports). */
  detectedReasonCodes?: ReasonCode[];
  /** For a fee: did the user accept it in advance? null = doesn't know. */
  feeAgreed?: boolean | null;
  confirmedByUser: boolean;
  verdict: AssessmentLevel | null;
  ruleIds: RuleId[];
  suggestedReply: string | null;
  createdAt: string;
};

/**
 * A category the user picked for an item name, remembered on this phone so the same name gets
 * the same category next time. Key: the normalized item name.
 */
export type LearnedItem = {
  key: string;
  category: CategoryId;
  pronoun: Pronoun;
  updatedAt: string;
};

/**
 * A store name the user corrected after a photo, e.g. "POLWER" → "Power". Key: the normalized
 * text OCR read.
 */
export type LearnedStore = {
  key: string;
  storeName: string;
  updatedAt: string;
};

export type AppSettings = {
  key: 'app';
  name: string;
  email: string;
  lastBackupAt: string | null;
  /** When the user last tapped «Ikke nå» on the backup reminder. */
  backupReminderSnoozedAt?: string | null;
  welcomeSeen: boolean;
  persistRequested: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  key: 'app',
  name: '',
  email: '',
  lastBackupAt: null,
  backupReminderSnoozedAt: null,
  welcomeSeen: false,
  persistRequested: false,
};

export class KlagekompisDb extends Dexie {
  receipts!: EntityTable<Receipt, 'id'>;
  purchases!: EntityTable<Purchase, 'id'>;
  complaints!: EntityTable<Complaint, 'id'>;
  storeReplies!: EntityTable<StoreReply, 'id'>;
  settings!: EntityTable<AppSettings, 'key'>;
  learnedItems!: EntityTable<LearnedItem, 'key'>;
  learnedStores!: EntityTable<LearnedStore, 'key'>;

  constructor(name = 'klagekompis') {
    super(name);
    this.version(1).stores({ settings: 'key' });
    this.version(2).stores({
      receipts: '++id, purchaseDate, createdAt',
      purchases: '++id, receiptId, status, deadline',
      complaints: '++id, purchaseId, status',
      storeReplies: '++id, complaintId',
      settings: 'key',
    });
    this.version(3).stores({ learnedItems: 'key', learnedStores: 'key' });
  }
}

export const db = new KlagekompisDb();
