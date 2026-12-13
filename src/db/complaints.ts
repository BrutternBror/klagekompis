import { addDays, format } from 'date-fns';
import {
  db as defaultDb,
  toStoredImage,
  type Complaint,
  type KlagekompisDb,
  type StoreReply,
} from './db';
import type { AssessmentLevel, ReasonCode, Remedy, RuleId } from '../rules/types';

/** The store should answer within 14 days (the letters ask for that). */
export const REPLY_DAYS = 14;

export type SentComplaintInput = {
  purchaseId: number;
  /** Problem option id from rules/problems.ts. */
  problem: string;
  remedy: Remedy;
  letterText: string;
};

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/** Saves a complaint the user has sent, and marks the item as having an open complaint. */
export async function markComplaintSent(
  input: SentComplaintInput,
  database: KlagekompisDb = defaultDb,
  today = new Date(),
): Promise<number> {
  return database.transaction('rw', database.complaints, database.purchases, async () => {
    const id = (await database.complaints.add({
      ...input,
      sentAt: iso(today),
      status: 'sent',
      followUpAt: iso(addDays(today, REPLY_DAYS)),
    })) as number;
    await database.purchases.update(input.purchaseId, { status: 'complaint_open' });
    return id;
  });
}

/** The user says the case is settled (repaired, replaced or refunded). */
export async function resolveComplaint(
  complaintId: number,
  database: KlagekompisDb = defaultDb,
): Promise<void> {
  await database.transaction('rw', database.complaints, database.purchases, async () => {
    const complaint = await database.complaints.get(complaintId);
    if (!complaint) return;
    await database.complaints.update(complaintId, { status: 'resolved' });
    await database.purchases.update(complaint.purchaseId, { status: 'resolved' });
  });
}

/** Removes a complaint (e.g. marked as sent by mistake). The item goes back to normal. */
export async function deleteComplaint(
  complaintId: number,
  database: KlagekompisDb = defaultDb,
): Promise<void> {
  await database.transaction(
    'rw',
    [database.complaints, database.purchases, database.storeReplies],
    async () => {
      const complaint = await database.complaints.get(complaintId);
      if (!complaint) return;
      await database.storeReplies.where('complaintId').equals(complaintId).delete();
      await database.complaints.delete(complaintId);
      const others = await database.complaints
        .where('purchaseId')
        .equals(complaint.purchaseId)
        .count();
      if (others === 0) await database.purchases.update(complaint.purchaseId, { status: 'ok' });
    },
  );
}

/** The newest complaint for an item, or null. */
export async function latestComplaint(
  purchaseId: number,
  database: KlagekompisDb = defaultDb,
): Promise<(Complaint & { id: number }) | null> {
  const all = await database.complaints.where('purchaseId').equals(purchaseId).sortBy('id');
  const last = all.at(-1);
  return last ? (last as Complaint & { id: number }) : null;
}

/** True when the store has had 14 days without the user marking a reply. */
export function isWaitingTooLong(complaint: Complaint, today = new Date()): boolean {
  return (
    complaint.status === 'sent' &&
    complaint.followUpAt !== null &&
    iso(today) >= complaint.followUpAt
  );
}

export type StoreReplyInput = {
  complaintId: number;
  rawText: string;
  image?: Blob | null;
  reasonCodes: ReasonCode[];
  /** What the classifier found before the user confirmed or changed it. */
  detectedReasonCodes?: ReasonCode[];
  feeAgreed?: boolean | null;
  verdict: AssessmentLevel;
  ruleIds: RuleId[];
  suggestedReply: string | null;
};

/** Saves the store's reply after the user has confirmed what it says. */
export async function saveStoreReply(
  input: StoreReplyInput,
  database: KlagekompisDb = defaultDb,
  today = new Date(),
): Promise<number> {
  const { image, ...rest } = input;
  // Convert outside the transaction: IndexedDB transactions close on unrelated awaits.
  const imageBlob = image ? await toStoredImage(image) : null;
  return database.transaction('rw', database.complaints, database.storeReplies, async () => {
    const id = (await database.storeReplies.add({
      ...rest,
      imageBlob,
      confirmedByUser: true,
      createdAt: iso(today),
    })) as number;
    await database.complaints.update(input.complaintId, { status: 'store_replied' });
    return id;
  });
}

/** The newest reply to a complaint, or null. */
export async function latestStoreReply(
  complaintId: number,
  database: KlagekompisDb = defaultDb,
): Promise<(StoreReply & { id: number }) | null> {
  const all = await database.storeReplies.where('complaintId').equals(complaintId).sortBy('id');
  const last = all.at(-1);
  return last ? (last as StoreReply & { id: number }) : null;
}

/** The user has sent the case to Forbrukertilsynet. */
export async function markEscalated(
  complaintId: number,
  database: KlagekompisDb = defaultDb,
): Promise<void> {
  await database.complaints.update(complaintId, { status: 'escalated' });
}
