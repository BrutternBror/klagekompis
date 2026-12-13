import { imageToBlob, KlagekompisDb } from './db';
import {
  addReceipt,
  deletePurchase,
  getSettings,
  updateReceiptAndPurchase,
  updateSettings,
} from './repo';
import {
  backupFileName,
  deleteAllData,
  exportBackup,
  importBackup,
  validateBackup,
} from './backup';

let db: KlagekompisDb;
let n = 0;
beforeEach(() => {
  db = new KlagekompisDb(`test-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

const receipt = {
  storeName: 'Elkjøp',
  storeOrgNumber: null,
  purchaseDate: '2025-08-15',
  deliveryDate: null,
  orderNumber: '123',
  total: 14990,
};

describe('repo', () => {
  it('saves a receipt with items and computes deadlines', async () => {
    const id = await addReceipt(
      receipt,
      [
        { name: 'MacBook Air', category: 'computer', pronoun: 'den', price: 14990 },
        { name: 'USB-C kabel', category: 'accessories', pronoun: 'den', price: 199 },
      ],
      db,
    );
    const purchases = await db.purchases.where('receiptId').equals(id).toArray();
    expect(purchases.map((p) => [p.name, p.deadline, p.deadlineYears])).toEqual([
      ['MacBook Air', '2030-08-15', 5],
      ['USB-C kabel', '2027-08-15', 2],
    ]);
    expect((await db.receipts.get(id))?.source).toBe('manual');
  });

  it('refuses a receipt without items', async () => {
    await expect(addReceipt(receipt, [], db)).rejects.toThrow();
  });

  it('updates receipt dates and recomputes deadlines for all items', async () => {
    const id = await addReceipt(
      receipt,
      [
        { name: 'MacBook Air', category: 'computer', pronoun: 'den', price: 14990 },
        { name: 'Kabel', category: 'accessories', pronoun: 'den', price: 199 },
      ],
      db,
    );
    const [mac] = await db.purchases.where('receiptId').equals(id).toArray();
    await updateReceiptAndPurchase(
      id,
      { ...receipt, deliveryDate: '2025-08-20' },
      { id: mac!.id!, name: 'MacBook Air M3', category: 'computer', pronoun: 'den', price: 14990 },
      db,
    );
    const after = await db.purchases.where('receiptId').equals(id).sortBy('id');
    expect(after[0]?.name).toBe('MacBook Air M3');
    expect(after[0]?.deadline).toBe('2030-08-20');
    expect(after[1]?.deadline).toBe('2027-08-20');
  });

  it('deletes the receipt with its last item', async () => {
    const id = await addReceipt(
      receipt,
      [{ name: 'TV', category: 'tv', pronoun: 'den', price: 8990 }],
      db,
    );
    const [p] = await db.purchases.toArray();
    await deletePurchase(p!.id!, db);
    expect(await db.purchases.count()).toBe(0);
    expect(await db.receipts.get(id)).toBeUndefined();
  });

  it('stores settings with defaults', async () => {
    expect((await getSettings(db)).welcomeSeen).toBe(false);
    await updateSettings({ name: 'Kari' }, db);
    expect(await getSettings(db)).toMatchObject({ name: 'Kari', welcomeSeen: false });
  });
});

describe('backup', () => {
  it('exports and imports everything, including images', async () => {
    await addReceipt(
      { ...receipt, imageBlob: new Blob([new Uint8Array([1, 2, 3, 255])], { type: 'image/jpeg' }) },
      [{ name: 'MacBook Air', category: 'computer', pronoun: 'den', price: 14990 }],
      db,
    );
    await updateSettings({ name: 'Kari', welcomeSeen: true }, db);

    const backup = JSON.parse(JSON.stringify(await exportBackup(db)));
    expect(backup.receipts[0].imageBlob).toBe('data:image/jpeg;base64,AQID/w==');

    await deleteAllData(db);
    expect(await db.purchases.count()).toBe(0);

    const result = await importBackup(backup, db);
    expect(result).toEqual({ receipts: 1, purchases: 1 });
    const [r] = await db.receipts.toArray();
    expect(r?.storeName).toBe('Elkjøp');
    // Stored as bytes, not as a Blob (Safari private browsing can't store Blobs).
    expect(r!.imageBlob).not.toBeInstanceOf(Blob);
    const bytes = new Uint8Array(await imageToBlob(r!.imageBlob)!.arrayBuffer());
    expect([...bytes]).toEqual([1, 2, 3, 255]);
    expect(imageToBlob(r!.imageBlob)!.type).toBe('image/jpeg');
    expect((await getSettings(db)).name).toBe('Kari');
  });

  it('keeps remembered corrections, and still reads backups from before they existed', async () => {
    await db.learnedStores.put({ key: 'polwer', storeName: 'Power', updatedAt: 'x' });
    await db.learnedItems.put({ key: 'botte', category: 'other', pronoun: 'den', updatedAt: 'x' });
    const backup = JSON.parse(JSON.stringify(await exportBackup(db)));
    await deleteAllData(db);
    expect(await db.learnedStores.count()).toBe(0);
    await importBackup(backup, db);
    expect((await db.learnedStores.get('polwer'))?.storeName).toBe('Power');
    expect(await db.learnedItems.count()).toBe(1);

    const old = { ...backup, version: 1 };
    delete old.learnedItems;
    delete old.learnedStores;
    await importBackup(old, db);
    expect(await db.learnedStores.count()).toBe(0);
  });

  it('import replaces existing data', async () => {
    const empty = JSON.parse(JSON.stringify(await exportBackup(db)));
    await addReceipt(receipt, [{ name: 'TV', category: 'tv', pronoun: 'den', price: 1 }], db);
    await importBackup(empty, db);
    expect(await db.purchases.count()).toBe(0);
  });

  it.each([
    [null, 'ikke en sikkerhetskopi'],
    [{ format: 'noe annet' }, 'ikke en sikkerhetskopi'],
    [{ format: 'klagekompis-backup', version: 99 }, 'nyere versjon'],
    [{ format: 'klagekompis-backup', version: 1, receipts: [] }, 'ufullstendig'],
  ])('rejects invalid files with a readable message', (data, message) => {
    expect(() => validateBackup(data)).toThrow(message);
  });

  it('names the file with the date', () => {
    expect(backupFileName(new Date('2026-12-12T10:00:00Z'))).toBe(
      'klagekompis-sikkerhetskopi-2026-12-12.json',
    );
  });
});

describe('photos', () => {
  it('are stored as bytes, and older Blob data can still be read', async () => {
    await addReceipt(
      { ...receipt, imageBlob: new Blob([new Uint8Array([9, 8])], { type: 'image/jpeg' }) },
      [{ name: 'TV', category: 'tv', pronoun: 'den', price: 1 }],
      db,
    );
    const [r] = await db.receipts.toArray();
    expect(r!.imageBlob).toMatchObject({ type: 'image/jpeg' });
    expect(r!.imageBlob).not.toBeInstanceOf(Blob);
    const old = new Blob([new Uint8Array([7])], { type: 'image/png' });
    expect(imageToBlob(old)).toBe(old);
    expect(imageToBlob(null)).toBeNull();
  });
});
