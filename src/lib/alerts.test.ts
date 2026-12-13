import { describe, expect, it } from 'vitest';
import type { Complaint, Purchase, Receipt } from '../db/db';
import { toView } from '../db/hooks';
import { backupReminderDue, homeAlerts } from './alerts';

const today = new Date(2026, 11, 13); // 13.12.2026

function view(
  id: number,
  purchaseDate: string,
  category: Purchase['category'],
  status: Purchase['status'] = 'ok',
) {
  const receipt = { id, storeName: 'Power', purchaseDate, deliveryDate: null } as Receipt;
  const purchase = {
    id,
    receiptId: id,
    name: `Vare ${id}`,
    category,
    price: 1000,
    status,
  } as Purchase;
  return toView(purchase, receipt, today);
}

function complaint(
  id: number,
  purchaseId: number,
  status: Complaint['status'],
  followUpAt: string,
): Complaint {
  return { id, purchaseId, status, followUpAt, sentAt: '2026-11-01' } as Complaint;
}

describe('homeAlerts', () => {
  it('warns about deadlines less than 60 days away, soonest first', () => {
    const alerts = homeAlerts(
      [
        view(1, '2025-01-20', 'clothing'), // 2 years → 20.01.2027, 38 days
        view(2, '2024-12-20', 'clothing'), // 20.12.2026, 7 days
        view(3, '2026-06-01', 'clothing'), // far away
        view(4, '2024-11-01', 'clothing'), // expired
      ],
      [],
      today,
    );
    expect(alerts.map((a) => a.purchaseId)).toEqual([2, 1]);
    expect(alerts[0]).toMatchObject({ kind: 'deadline', daysLeft: 7, date: '2026-12-20' });
  });

  it('does not warn about deadlines for items with a complaint', () => {
    expect(homeAlerts([view(2, '2024-12-20', 'clothing', 'complaint_open')], [], today)).toEqual(
      [],
    );
  });

  it('warns about the 2-year date when the deadline may be 5 years', () => {
    const [a] = homeAlerts([view(5, '2024-12-20', 'other')], [], today);
    expect(a).toMatchObject({ kind: 'deadline', date: '2026-12-20', mayBeLonger: true });
  });

  it('warns about complaints without a reply after 14 days, first', () => {
    const alerts = homeAlerts(
      [view(1, '2026-06-01', 'mobile', 'complaint_open'), view(2, '2024-12-20', 'clothing')],
      [complaint(1, 1, 'sent', '2026-12-01')],
      today,
    );
    expect(alerts.map((a) => a.kind)).toEqual(['no_reply', 'deadline']);
  });

  it('only looks at the newest complaint, and not replied ones', () => {
    const views = [view(1, '2026-06-01', 'mobile', 'complaint_open')];
    expect(homeAlerts(views, [complaint(1, 1, 'sent', '2026-12-30')], today)).toEqual([]);
    expect(homeAlerts(views, [complaint(1, 1, 'store_replied', '2026-12-01')], today)).toEqual([]);
    expect(
      homeAlerts(
        views,
        [complaint(1, 1, 'sent', '2026-11-01'), complaint(2, 1, 'resolved', '2026-12-01')],
        today,
      ),
    ).toEqual([]);
  });
});

describe('backupReminderDue', () => {
  const none = { lastBackupAt: null, backupReminderSnoozedAt: null };

  it('says nothing when there is no data', () => {
    expect(backupReminderDue(none, null, today)).toBe(false);
  });

  it('reminds 30 days after the first receipt when never backed up', () => {
    expect(backupReminderDue(none, '2026-11-20T10:00:00.000Z', today)).toBe(false);
    expect(backupReminderDue(none, '2026-11-13T10:00:00.000Z', today)).toBe(true);
  });

  it('counts from the last backup or the last «Ikke nå»', () => {
    const first = '2026-01-01T10:00:00.000Z';
    expect(
      backupReminderDue({ ...none, lastBackupAt: '2026-12-01T10:00:00.000Z' }, first, today),
    ).toBe(false);
    expect(
      backupReminderDue({ ...none, lastBackupAt: '2026-10-01T10:00:00.000Z' }, first, today),
    ).toBe(true);
    expect(
      backupReminderDue(
        {
          lastBackupAt: '2026-10-01T10:00:00.000Z',
          backupReminderSnoozedAt: '2026-12-10T10:00:00.000Z',
        },
        first,
        today,
      ),
    ).toBe(false);
  });
});
