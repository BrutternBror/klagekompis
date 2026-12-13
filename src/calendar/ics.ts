import { addDays, format, parseISO } from 'date-fns';
import { formatDateNo } from '../rules/text';

/** One all-day calendar event with a morning alarm. */
export type CalendarEvent = {
  /** Stable id, so importing the same reminder again updates it instead of adding a copy. */
  uid: string;
  /** ISO date (yyyy-mm-dd) the event is on. */
  date: string;
  title: string;
  description: string;
};

/** Hour of the day (local time) the alarm goes off on the event's day. */
export const ALARM_HOUR = 9;

/** Days before the deadline we remind the user (chapter 8). */
export const DEADLINE_REMINDER_DAYS = [90, 30, 7] as const;

/** Escapes text for an iCalendar TEXT value (RFC 5545 3.3.11). */
export function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Folds a content line so no line is longer than 75 bytes (RFC 5545 3.1). Counts UTF-8
 * bytes, since æ, ø and å take two, and never splits a character.
 */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    // Continuation lines start with a space, which counts toward their 75 bytes.
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

function compactDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function utcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** Builds an .ics file. Lines end with CRLF, as the standard requires. */
export function buildIcs(events: CalendarEvent[], now = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Klagekompis//Påminnelser//NO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];
  for (const e of events) {
    const next = format(addDays(parseISO(e.date), 1), 'yyyy-MM-dd');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART;VALUE=DATE:${compactDate(e.date)}`,
      `DTEND;VALUE=DATE:${compactDate(next)}`,
      `SUMMARY:${escapeText(e.title)}`,
      `DESCRIPTION:${escapeText(e.description)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(e.title)}`,
      // An all-day event starts at midnight, so this rings at 09:00 the same day.
      `TRIGGER:PT${ALARM_HOUR}H`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export type DeadlineReminderInput = {
  purchaseId: number;
  itemName: string;
  storeName: string;
  /** The deadline to remind about. When uncertain, the longest possible one. */
  deadline: string;
  uncertain: boolean;
};

/**
 * Reminders 90, 30 and 7 days before the deadline. Reminders that have already passed are
 * left out; if all of them have, one reminder on the deadline day itself (if still ahead).
 */
export function deadlineEvents(input: DeadlineReminderInput, today = new Date()): CalendarEvent[] {
  const todayIso = format(today, 'yyyy-MM-dd');
  const dateNo = formatDateNo(input.deadline);
  const title = `Reklamasjonsfrist for ${input.itemName} går ut ${dateNo}`;
  const description = [
    `Fristen for å klage på ${input.itemName}${input.storeName ? ` fra ${input.storeName}` : ''} går ut ${dateNo}.`,
    input.uncertain
      ? 'Det er usikkert om fristen er 2 eller 5 år. Dette er den lengste mulige fristen. Har du fått en feil, klag så snart du kan.'
      : 'Har varen fått en feil, kan du klage i Klagekompis.',
  ].join('\n\n');

  const events: CalendarEvent[] = DEADLINE_REMINDER_DAYS.map((days) => ({
    uid: `klagekompis-vare-${input.purchaseId}-frist-${days}@klagekompis`,
    date: format(addDays(parseISO(input.deadline), -days), 'yyyy-MM-dd'),
    title,
    description,
  })).filter((e) => e.date > todayIso);

  if (events.length === 0 && input.deadline >= todayIso) {
    events.push({
      uid: `klagekompis-vare-${input.purchaseId}-frist-0@klagekompis`,
      date: input.deadline,
      title: `Reklamasjonsfrist for ${input.itemName} går ut i dag`,
      description,
    });
  }
  return events;
}

export type FollowUpReminderInput = {
  complaintId: number;
  itemName: string;
  storeName: string;
  /** ISO date 14 days after the complaint was sent. */
  followUpAt: string;
};

/** Reminder 14 days after the complaint was sent. */
export function followUpEvent(input: FollowUpReminderInput): CalendarEvent {
  const store = input.storeName || 'butikken';
  return {
    uid: `klagekompis-klage-${input.complaintId}-svar@klagekompis`,
    date: input.followUpAt,
    title: `Har ${store} svart på klagen om ${input.itemName}?`,
    description: `Du klaget på ${input.itemName} for 14 dager siden. Har ${store} ikke svart, kan du sende en påminnelse fra varen i Klagekompis. Har de svart, legg inn svaret der, så vurderer vi det.`,
  };
}

/** A safe file name, e.g. "frist-iphone-15.ics". */
export function icsFileName(prefix: string, itemName: string): string {
  const slug = itemName
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${prefix}${slug ? `-${slug}` : ''}.ics`;
}
