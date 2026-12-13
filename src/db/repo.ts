import { computeDeadline } from '../rules/deadline';
import type { CategoryId } from '../rules/categories';
import type { Pronoun } from '../rules/types';
import {
  db as defaultDb,
  toStoredImage,
  DEFAULT_SETTINGS,
  type AppSettings,
  type KlagekompisDb,
  type Purchase,
  type Receipt,
} from './db';

export type ReceiptInput = Omit<Receipt, 'id' | 'createdAt' | 'imageBlob' | 'source'> & {
  imageBlob?: Blob | null;
  source?: Receipt['source'];
};

export type PurchaseInput = {
  id?: number;
  name: string;
  category: CategoryId;
  pronoun: Pronoun;
  price: number | null;
};

/** Computes and fills the stored deadline fields for a purchase. */
export function withDeadline(
  receipt: Pick<Receipt, 'purchaseDate' | 'deliveryDate'>,
  item: PurchaseInput,
  receiptId: number,
  status: Purchase['status'] = 'ok',
  today = new Date(),
): Purchase {
  const d = computeDeadline(
    {
      purchaseDate: receipt.purchaseDate,
      deliveryDate: receipt.deliveryDate,
      category: item.category,
      price: item.price,
    },
    today,
  );
  return {
    ...(item.id !== undefined ? { id: item.id } : {}),
    receiptId,
    name: item.name.trim(),
    category: item.category,
    pronoun: item.pronoun,
    price: item.price,
    deadline: d.deadline,
    deadlineYears: d.years,
    deadlineCertainty: d.certainty,
    presumptionUntil: d.presumptionUntil,
    status,
  };
}

/** Saves a new receipt with its items. Returns the receipt id. */
export async function addReceipt(
  receipt: ReceiptInput,
  items: PurchaseInput[],
  database: KlagekompisDb = defaultDb,
): Promise<number> {
  if (items.length === 0) throw new Error('A receipt needs at least one item');
  // Converted before the transaction: an IndexedDB transaction closes while awaiting other work.
  const image = await toStoredImage(receipt.imageBlob);
  const id = await database.transaction('rw', database.receipts, database.purchases, async () => {
    const receiptId = (await database.receipts.add({
      ...receipt,
      imageBlob: image,
      source: receipt.source ?? 'manual',
      createdAt: new Date().toISOString(),
    })) as number;
    await database.purchases.bulkAdd(items.map((item) => withDeadline(receipt, item, receiptId)));
    return receiptId;
  });
  void requestPersistentStorage(database);
  return id;
}

/** Updates a receipt and one of its items, and recomputes deadlines for all its items. */
export async function updateReceiptAndPurchase(
  receiptId: number,
  receipt: ReceiptInput,
  item: PurchaseInput & { id: number },
  database: KlagekompisDb = defaultDb,
): Promise<void> {
  const newImage = await toStoredImage(receipt.imageBlob);
  await database.transaction('rw', database.receipts, database.purchases, async () => {
    const existing = await database.receipts.get(receiptId);
    if (!existing) throw new Error(`Receipt ${receiptId} not found`);
    const updated: Receipt = {
      ...existing,
      ...receipt,
      imageBlob: newImage ?? existing.imageBlob,
      source: existing.source,
    };
    await database.receipts.put(updated);
    const purchases = await database.purchases.where('receiptId').equals(receiptId).toArray();
    for (const p of purchases) {
      const input: PurchaseInput = p.id === item.id ? item : p;
      await database.purchases.put(withDeadline(updated, input, receiptId, p.status));
    }
  });
}

/** Deletes an item, and its receipt when no items are left. Also deletes its complaints. */
export async function deletePurchase(
  purchaseId: number,
  database: KlagekompisDb = defaultDb,
): Promise<void> {
  await database.transaction(
    'rw',
    [database.receipts, database.purchases, database.complaints, database.storeReplies],
    async () => {
      const purchase = await database.purchases.get(purchaseId);
      if (!purchase) return;
      const complaints = await database.complaints.where('purchaseId').equals(purchaseId).toArray();
      const complaintIds = complaints.flatMap((c) => (c.id !== undefined ? [c.id] : []));
      await database.storeReplies.where('complaintId').anyOf(complaintIds).delete();
      await database.complaints.bulkDelete(complaintIds);
      await database.purchases.delete(purchaseId);
      const left = await database.purchases.where('receiptId').equals(purchase.receiptId).count();
      if (left === 0) await database.receipts.delete(purchase.receiptId);
    },
  );
}

export async function getSettings(database: KlagekompisDb = defaultDb): Promise<AppSettings> {
  return { ...DEFAULT_SETTINGS, ...(await database.settings.get('app')) };
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'key'>>,
  database: KlagekompisDb = defaultDb,
): Promise<void> {
  // In a transaction so concurrent updates don't overwrite each other.
  await database.transaction('rw', database.settings, async () => {
    const current = await getSettings(database);
    await database.settings.put({ ...current, ...patch, key: 'app' });
  });
}

/** Asks the browser not to delete our data when space is low. Asked once, on first save. */
export async function requestPersistentStorage(
  database: KlagekompisDb = defaultDb,
): Promise<boolean | null> {
  const settings = await getSettings(database);
  if (settings.persistRequested) return null;
  await updateSettings({ persistRequested: true }, database);
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return null;
  try {
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
