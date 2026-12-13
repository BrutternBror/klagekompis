import { KlagekompisDb } from './db';
import { addReceipt } from './repo';
import {
  deleteComplaint,
  isWaitingTooLong,
  latestComplaint,
  latestStoreReply,
  markComplaintSent,
  markEscalated,
  resolveComplaint,
  saveStoreReply,
} from './complaints';

let db: KlagekompisDb;
let n = 0;
beforeEach(() => {
  db = new KlagekompisDb(`complaints-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

async function addPhone(): Promise<number> {
  const receiptId = await addReceipt(
    {
      storeName: 'Elkjøp',
      storeOrgNumber: null,
      purchaseDate: '2025-08-15',
      deliveryDate: null,
      orderNumber: null,
      total: null,
    },
    [{ name: 'iPhone 15', category: 'mobile', pronoun: 'den', price: 9990 }],
    db,
  );
  const purchase = await db.purchases.where('receiptId').equals(receiptId).first();
  return purchase!.id!;
}

const TODAY = new Date(2026, 11, 12);
const input = (purchaseId: number) => ({
  purchaseId,
  problem: 'battery',
  remedy: 'repair' as const,
  letterText: 'Hei Elkjøp, …',
});

describe('complaints', () => {
  it('saves a sent complaint with a follow-up date 14 days later', async () => {
    const purchaseId = await addPhone();
    const id = await markComplaintSent(input(purchaseId), db, TODAY);
    const c = await db.complaints.get(id);
    expect(c).toMatchObject({
      status: 'sent',
      sentAt: '2026-12-12',
      followUpAt: '2026-12-26',
      problem: 'battery',
    });
    expect((await db.purchases.get(purchaseId))?.status).toBe('complaint_open');
    expect((await latestComplaint(purchaseId, db))?.id).toBe(id);
  });

  it('resolves a complaint and the item', async () => {
    const purchaseId = await addPhone();
    const id = await markComplaintSent(input(purchaseId), db, TODAY);
    await resolveComplaint(id, db);
    expect((await db.complaints.get(id))?.status).toBe('resolved');
    expect((await db.purchases.get(purchaseId))?.status).toBe('resolved');
  });

  it('deleting the only complaint puts the item back to ok', async () => {
    const purchaseId = await addPhone();
    const id = await markComplaintSent(input(purchaseId), db, TODAY);
    await deleteComplaint(id, db);
    expect(await latestComplaint(purchaseId, db)).toBeNull();
    expect((await db.purchases.get(purchaseId))?.status).toBe('ok');
  });

  it('latestComplaint returns the newest', async () => {
    const purchaseId = await addPhone();
    await markComplaintSent(input(purchaseId), db, TODAY);
    const second = await markComplaintSent(input(purchaseId), db, TODAY);
    expect((await latestComplaint(purchaseId, db))?.id).toBe(second);
  });

  it('knows when the store has waited too long', () => {
    const c = {
      purchaseId: 1,
      problem: 'x',
      remedy: 'repair' as const,
      letterText: '',
      sentAt: '2026-12-12',
      status: 'sent' as const,
      followUpAt: '2026-12-26',
    };
    expect(isWaitingTooLong(c, new Date(2026, 11, 25))).toBe(false);
    expect(isWaitingTooLong(c, new Date(2026, 11, 26))).toBe(true);
    expect(isWaitingTooLong({ ...c, status: 'resolved' }, new Date(2027, 0, 30))).toBe(false);
  });
});

describe('store replies', () => {
  it('saves a confirmed reply and marks the complaint as answered', async () => {
    const purchaseId = await addPhone();
    const complaintId = await markComplaintSent(input(purchaseId), db, TODAY);
    expect(await latestStoreReply(complaintId, db)).toBeNull();

    await saveStoreReply(
      {
        complaintId,
        rawText: 'Fuktskade.',
        image: new Blob(['x'], { type: 'image/jpeg' }),
        reasonCodes: ['moisture_or_user_damage'],
        verdict: 'sterk',
        ruleIds: ['R03', 'R04', 'R05'],
        suggestedReply: 'Hei',
      },
      db,
      TODAY,
    );
    const reply = await latestStoreReply(complaintId, db);
    expect(reply).toMatchObject({
      rawText: 'Fuktskade.',
      confirmedByUser: true,
      verdict: 'sterk',
      createdAt: '2026-12-12',
    });
    expect(reply!.imageBlob).not.toBeInstanceOf(Blob);
    expect((await db.complaints.get(complaintId))!.status).toBe('store_replied');
  });

  it('marks a complaint as sent to Forbrukertilsynet', async () => {
    const purchaseId = await addPhone();
    const complaintId = await markComplaintSent(input(purchaseId), db, TODAY);
    await markEscalated(complaintId, db);
    expect((await db.complaints.get(complaintId))!.status).toBe('escalated');
  });

  it('deletes replies with the complaint', async () => {
    const purchaseId = await addPhone();
    const complaintId = await markComplaintSent(input(purchaseId), db, TODAY);
    await saveStoreReply(
      {
        complaintId,
        rawText: '',
        reasonCodes: ['other'],
        verdict: 'usikker',
        ruleIds: [],
        suggestedReply: null,
      },
      db,
    );
    await deleteComplaint(complaintId, db);
    expect(await db.storeReplies.count()).toBe(0);
  });
});
