import { differenceInCalendarDays, intervalToDuration, parseISO, startOfDay } from 'date-fns';
import type { DeadlineResult } from '../rules/deadline';
import { formatDateNo } from '../rules/text';

export { formatDateNo };

/** Days before the deadline when an item is shown as "soon" (chapter 8). */
export const SOON_DAYS = 60;

const nokWhole = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0 });
const nokOre = new Intl.NumberFormat('nb-NO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 14990 → "14 990 kr", 199.5 → "199,50 kr" (with a normal space, so it copies well). */
export function formatNok(value: number): string {
  const f = Number.isInteger(value) ? nokWhole : nokOre;
  return `${f.format(value).replace(/\s/g, ' ').replace('−', '-')} kr`;
}

/** Parses Norwegian amounts: "14 990", "14 990,00", "14.990,-", "199,50 kr". Returns null if invalid. */
export function parseNok(input: string): number | null {
  let s = input
    .trim()
    .toLowerCase()
    .replace(/kr|nok|,-|\.-/g, '')
    .replace(/\s/g, '');
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Number(s);
}

export type DeadlineState = 'ok' | 'soon' | 'expired';

/** Uses the longest deadline when uncertain, so the user isn't told it's over when it might not be. */
export function deadlineState(d: DeadlineResult, today: Date = new Date()): DeadlineState {
  const end = d.longestDeadline;
  const days = differenceInCalendarDays(parseISO(end), today);
  if (days < 0) return 'expired';
  if (days <= SOON_DAYS) return 'soon';
  return 'ok';
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** "3 år og 8 mnd igjen", "40 dager igjen", "Siste dag i dag", "Fristen gikk ut 15.08.2027". */
export function timeLeftText(deadlineIso: string, today: Date = new Date()): string {
  const end = parseISO(deadlineIso);
  const days = differenceInCalendarDays(end, today);
  if (days < 0) return `Fristen gikk ut ${formatDateNo(deadlineIso)}`;
  if (days === 0) return 'Siste dag i dag';
  if (days <= SOON_DAYS) return `${plural(days, 'dag', 'dager')} igjen`;
  const { years = 0, months = 0 } = intervalToDuration({ start: startOfDay(today), end });
  if (years === 0) return `${months} mnd igjen`;
  if (months === 0) return `${plural(years, 'år', 'år')} igjen`;
  return `${years} år og ${months} mnd igjen`;
}

/** Text under the deadline bar, including the "kanskje 5 år" case. */
export function deadlineLeftText(d: DeadlineResult, today: Date = new Date()): string {
  const state = deadlineState(d, today);
  if (d.certainty === 'usikker' && d.deadline !== d.longestDeadline) {
    const twoLeft = differenceInCalendarDays(parseISO(d.deadline), today);
    if (twoLeft >= 0) {
      const base = timeLeftText(d.deadline, today);
      return state === 'soon'
        ? `${base} – klag nå hvis noe er galt`
        : `Minst ${base.toLowerCase()}`;
    }
    if (state === 'expired') return timeLeftText(d.longestDeadline, today);
    return `To år er gått. Kanskje til ${formatDateNo(d.longestDeadline)}`;
  }
  const base = timeLeftText(d.deadline, today);
  return state === 'soon' ? `${base} – klag nå hvis noe er galt` : base;
}

/** Badge text: "5 år", "2 år" or "2–5 år". */
export function yearsBadge(d: DeadlineResult): string {
  return d.certainty === 'usikker' ? '2–5 år' : `${d.years} år`;
}

/** How much of the period has passed, 0–100. */
export function elapsedPercent(d: DeadlineResult, today: Date = new Date()): number {
  const start = parseISO(d.startDate);
  const end = parseISO(d.deadline);
  const total = differenceInCalendarDays(end, start);
  const passed = differenceInCalendarDays(today, start);
  if (total <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((passed / total) * 100)));
}

/** Compact "time left" for lists: { value: "4 år 8 mnd", hint: "igjen" }. */
export function shortTimeLeft(
  d: DeadlineResult,
  today: Date = new Date(),
): { value: string; hint: string } {
  const state = deadlineState(d, today);
  if (state === 'expired') return { value: 'Utløpt', hint: formatDateNo(d.longestDeadline) };
  const uncertain = d.certainty === 'usikker' && d.deadline !== d.longestDeadline;
  const twoYearsLeft = differenceInCalendarDays(parseISO(d.deadline), today) >= 0;
  const end = uncertain && twoYearsLeft ? d.deadline : d.longestDeadline;
  const hint = uncertain ? (twoYearsLeft ? 'minst' : 'kanskje') : 'igjen';
  const days = differenceInCalendarDays(parseISO(end), today);
  if (days === 0) return { value: 'Siste dag', hint: 'i dag' };
  if (days <= SOON_DAYS) return { value: plural(days, 'dag', 'dager'), hint };
  const { years = 0, months = 0 } = intervalToDuration({
    start: startOfDay(today),
    end: parseISO(end),
  });
  const parts = [years > 0 ? `${years} år` : '', months > 0 ? `${months} mnd` : ''].filter(Boolean);
  return { value: parts.join(' ') || '1 mnd', hint };
}
