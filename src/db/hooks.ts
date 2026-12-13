import { useLiveQuery } from 'dexie-react-hooks';
import { computeDeadline, type DeadlineResult } from '../rules/deadline';
import { latestComplaint, latestStoreReply } from './complaints';
import { countLearned, EMPTY_LEARNED, loadLearned, type Learned } from '../learning/corrections';
import {
  db,
  DEFAULT_SETTINGS,
  imageToBlob,
  type AppSettings,
  type Complaint,
  type Purchase,
  type Receipt,
  type StoreReply,
} from './db';

export type PurchaseView = {
  purchase: Purchase & { id: number };
  receipt: Receipt & { id: number };
  deadline: DeadlineResult;
  /** The receipt photo, ready to show. */
  image: Blob | null;
};

/** Deadlines are recomputed on display so "days left" is always correct today. */
export function toView(purchase: Purchase, receipt: Receipt, today = new Date()): PurchaseView {
  return {
    purchase: purchase as Purchase & { id: number },
    receipt: receipt as Receipt & { id: number },
    image: imageToBlob(receipt.imageBlob),
    deadline: computeDeadline(
      {
        purchaseDate: receipt.purchaseDate,
        deliveryDate: receipt.deliveryDate,
        category: purchase.category,
        price: purchase.price,
      },
      today,
    ),
  };
}

export function useAllPurchases(): PurchaseView[] | undefined {
  return useLiveQuery(async () => {
    const [purchases, receipts] = await Promise.all([
      db.purchases.toArray(),
      db.receipts.toArray(),
    ]);
    const byId = new Map(receipts.map((r) => [r.id, r]));
    return purchases.flatMap((p) => {
      const r = byId.get(p.receiptId);
      return r ? [toView(p, r)] : [];
    });
  });
}

/** undefined while loading, null if not found. */
export function usePurchase(id: number): PurchaseView | null | undefined {
  return useLiveQuery(async () => {
    const p = await db.purchases.get(id);
    if (!p) return null;
    const r = await db.receipts.get(p.receiptId);
    return r ? toView(p, r) : null;
  }, [id]);
}

/** undefined while loading. */
export function useSettings(): AppSettings | undefined {
  return useLiveQuery(async () => ({ ...DEFAULT_SETTINGS, ...(await db.settings.get('app')) }));
}

/** The newest store reply to a complaint. undefined while loading, null if none. */
export function useLatestReply(
  complaintId: number | null | undefined,
): (StoreReply & { id: number }) | null | undefined {
  return useLiveQuery(
    async () => (complaintId ? latestStoreReply(complaintId) : null),
    [complaintId],
  );
}

/** All complaints. undefined while loading. */
export function useAllComplaints(): Complaint[] | undefined {
  return useLiveQuery(() => db.complaints.toArray());
}

/** When the first receipt was saved, or null if there is none. undefined while loading. */
export function useFirstDataAt(): string | null | undefined {
  return useLiveQuery(
    async () => (await db.receipts.orderBy('createdAt').first())?.createdAt ?? null,
  );
}

/** The newest complaint for an item. undefined while loading, null if none. */
export function useLatestComplaint(
  purchaseId: number,
): (Complaint & { id: number }) | null | undefined {
  return useLiveQuery(() => latestComplaint(purchaseId), [purchaseId]);
}

/** Corrections remembered on this phone. Empty while loading. */
export function useLearned(): Learned {
  return useLiveQuery(() => loadLearned(db)) ?? EMPTY_LEARNED;
}

/** How many corrections are remembered (for Innstillinger). */
export function useLearnedCount(): number | undefined {
  return useLiveQuery(() => countLearned(db));
}
