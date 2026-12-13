import { differenceInCalendarDays, parseISO } from 'date-fns';
import { isWaitingTooLong } from '../db/complaints';
import type { AppSettings, Complaint } from '../db/db';
import type { PurchaseView } from '../db/hooks';
import { SOON_DAYS } from './format';

/** Days between reminders to take a backup (chapter 7). */
export const BACKUP_REMINDER_DAYS = 30;

export type HomeAlert =
  | {
      kind: 'deadline';
      purchaseId: number;
      itemName: string;
      /** The date that is coming up. */
      date: string;
      daysLeft: number;
      /** True when this is the 2-year date and the deadline may be 5 years. */
      mayBeLonger: boolean;
    }
  | {
      kind: 'no_reply';
      purchaseId: number;
      itemName: string;
      storeName: string;
      followUpAt: string;
    };

/**
 * Warnings for the top of the home screen (chapter 8): a deadline less than 60 days away,
 * or a complaint the store hasn't answered in 14 days. Most urgent first.
 */
export function homeAlerts(
  views: PurchaseView[],
  complaints: Complaint[],
  today = new Date(),
): HomeAlert[] {
  const latestByPurchase = new Map<number, Complaint>();
  for (const c of complaints) {
    const prev = latestByPurchase.get(c.purchaseId);
    if (!prev || (c.id ?? 0) > (prev.id ?? 0)) latestByPurchase.set(c.purchaseId, c);
  }

  const noReply: HomeAlert[] = [];
  const deadlines: HomeAlert[] = [];
  for (const { purchase, receipt, deadline } of views) {
    const complaint = latestByPurchase.get(purchase.id);
    if (complaint && isWaitingTooLong(complaint, today) && complaint.followUpAt) {
      noReply.push({
        kind: 'no_reply',
        purchaseId: purchase.id,
        itemName: purchase.name,
        storeName: receipt.storeName,
        followUpAt: complaint.followUpAt,
      });
    }
    // Once a complaint is sent or the case is closed, the deadline no longer matters.
    if (purchase.status !== 'ok') continue;
    const twoYearsLeft = differenceInCalendarDays(parseISO(deadline.deadline), today);
    const uncertain =
      deadline.certainty === 'usikker' && deadline.deadline !== deadline.longestDeadline;
    const date = uncertain && twoYearsLeft >= 0 ? deadline.deadline : deadline.longestDeadline;
    const daysLeft = differenceInCalendarDays(parseISO(date), today);
    if (daysLeft >= 0 && daysLeft <= SOON_DAYS) {
      deadlines.push({
        kind: 'deadline',
        purchaseId: purchase.id,
        itemName: purchase.name,
        date,
        daysLeft,
        mayBeLonger: uncertain && date === deadline.deadline,
      });
    }
  }
  deadlines.sort((a, b) =>
    a.kind === 'deadline' && b.kind === 'deadline' ? a.daysLeft - b.daysLeft : 0,
  );
  return [...noReply, ...deadlines];
}

/**
 * True when it's time to remind the user to take a backup: there is data, and it's at least
 * 30 days since the last backup, the last "Ikke nå", or (never backed up) the first receipt.
 */
export function backupReminderDue(
  settings: Pick<AppSettings, 'lastBackupAt' | 'backupReminderSnoozedAt'>,
  firstDataAt: string | null,
  today = new Date(),
): boolean {
  if (!firstDataAt) return false;
  const since = [settings.lastBackupAt, settings.backupReminderSnoozedAt, firstDataAt]
    .filter((d): d is string => !!d)
    .sort()
    .at(-1);
  if (!since) return false;
  return differenceInCalendarDays(today, parseISO(since)) >= BACKUP_REMINDER_DAYS;
}
