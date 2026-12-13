import { addMonths, addYears, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import { CATEGORIES, type CategoryId } from './categories';
import type { Certainty, RuleId } from './types';
import { formatDateNo } from './text';

/** Purchases on or after this date get a 2-year presumption (R03); earlier ones 6 months. */
export const PRESUMPTION_CHANGE_DATE = '2024-01-01';

/**
 * Price is only a supporting factor (chapter 5.2). It can make a result less certain,
 * but never moves an item from 2 to 5 years with 'sikker'.
 */
export const PRICE_HIGH_FOR_TWO_YEAR_ITEM = 5000;
export const PRICE_LOW_FOR_FIVE_YEAR_ITEM = 1000;

export type DeadlineInput = {
  purchaseDate: string;
  deliveryDate?: string | null;
  category: CategoryId;
  price?: number | null;
};

export type DeadlineResult = {
  years: 2 | 5;
  certainty: Certainty;
  /** ISO date: start date + `years`. */
  deadline: string;
  presumptionUntil: string | null;
  presumptionActive: boolean;
  ruleIds: RuleId[];
  /** The date the deadline is counted from. */
  startDate: string;
  /** True when the delivery date was missing and the purchase date was used. */
  startDateIsPurchaseDate: boolean;
  /** When uncertain: start date + 5 years. Use this for reminders. Otherwise same as `deadline`. */
  longestDeadline: string;
  /** Days from today until `deadline` (negative when passed). */
  daysLeft: number;
  /** True when even `longestDeadline` has passed. */
  expired: boolean;
  /** Presumption period in words for letters: "to år" or "seks måneder". */
  presumptionPeriod: 'to år' | 'seks måneder';
};

const ISO = 'yyyy-MM-dd';

export function toIsoDate(date: Date): string {
  return format(date, ISO);
}

function parseIsoDate(value: string, field: string): Date {
  const date = parseISO(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !isValid(date)) {
    throw new Error(`Invalid ${field}: ${value}`);
  }
  return date;
}

function resolveYearsAndCertainty(
  category: CategoryId,
  price: number | null | undefined,
): { years: 2 | 5; certainty: Certainty } {
  const cat = CATEGORIES[category];
  if (cat.certainty === 'usikker') return { years: 2, certainty: 'usikker' };
  if (price != null) {
    if (cat.years === 2 && price >= PRICE_HIGH_FOR_TWO_YEAR_ITEM) {
      // Expensive for its kind: maybe meant to last longer. Shown as "2 år, kanskje 5 år".
      return { years: 2, certainty: 'usikker' };
    }
    if (cat.years === 5 && cat.certainty === 'trolig' && price < PRICE_LOW_FOR_FIVE_YEAR_ITEM) {
      // Cheap version of a usually long-lasting item (e.g. budget headphones).
      return { years: 2, certainty: 'usikker' };
    }
  }
  return { years: cat.years, certainty: cat.certainty };
}

export function computeDeadline(purchase: DeadlineInput, today: Date = new Date()): DeadlineResult {
  const purchaseDate = parseIsoDate(purchase.purchaseDate, 'purchaseDate');
  const deliveryDate = purchase.deliveryDate
    ? parseIsoDate(purchase.deliveryDate, 'deliveryDate')
    : null;
  const start = deliveryDate ?? purchaseDate;

  const { years, certainty } = resolveYearsAndCertainty(purchase.category, purchase.price);
  const deadline = toIsoDate(addYears(start, years));
  const longestDeadline = certainty === 'usikker' ? toIsoDate(addYears(start, 5)) : deadline;

  const newRules = purchase.purchaseDate >= PRESUMPTION_CHANGE_DATE;
  const presumptionUntil = toIsoDate(newRules ? addYears(start, 2) : addMonths(start, 6));
  const todayIso = toIsoDate(today);

  return {
    years,
    certainty,
    deadline,
    presumptionUntil,
    presumptionActive: todayIso <= presumptionUntil,
    ruleIds: ['R01', 'R02', 'R03'],
    startDate: toIsoDate(start),
    startDateIsPurchaseDate: deliveryDate === null,
    longestDeadline,
    daysLeft: differenceInCalendarDays(parseISO(deadline), parseISO(todayIso)),
    expired: todayIso > longestDeadline,
    presumptionPeriod: newRules ? 'to år' : 'seks måneder',
  };
}

/** Whether the R03 presumption applies at a given date (e.g. when the complaint was sent). */
export function isPresumptionActiveAt(result: DeadlineResult, dateIso: string): boolean {
  return result.presumptionUntil !== null && dateIso <= result.presumptionUntil;
}

/**
 * Where a date falls relative to the deadline:
 * - within: inside the deadline
 * - only_if_five: past 2 years, but inside 5 years for an uncertain item
 * - outside: past the longest possible deadline
 */
export type DeadlineStatus = 'within' | 'only_if_five' | 'outside';

export function deadlineStatusAt(result: DeadlineResult, dateIso: string): DeadlineStatus {
  if (dateIso <= result.deadline) return 'within';
  if (dateIso <= result.longestDeadline) return 'only_if_five';
  return 'outside';
}

/** Text for "Hvorfor 2/5 år?" on the item screen. */
export function explainDeadline(result: DeadlineResult, category: CategoryId): string {
  const cat = CATEGORIES[category];
  const parts: string[] = [];
  if (result.certainty === 'usikker') {
    parts.push(
      `Vi vet ikke sikkert om denne varen er ment å vare vesentlig lenger enn to år. Fristen er minst to år (til ${formatDateNo(result.deadline)}), kanskje fem år (til ${formatDateNo(result.longestDeadline)}). I påminnelser bruker vi den lengste fristen, men klag helst innen to år for å være trygg.`,
    );
  } else if (result.years === 5 && result.certainty === 'sikker') {
    parts.push(
      `${cat.subject} er ment å vare vesentlig lenger enn to år. Da er reklamasjonsfristen fem år etter forbrukerkjøpsloven §\u00a027.`,
    );
  } else if (result.years === 5) {
    parts.push(
      `${cat.subject} er vanligvis ment å vare vesentlig lenger enn to år, og da er reklamasjonsfristen fem år etter forbrukerkjøpsloven §\u00a027. Det er ikke helt sikkert for alle varer av denne typen.`,
    );
  } else {
    parts.push(
      `${cat.subject} har vanligvis to års reklamasjonsfrist etter forbrukerkjøpsloven §\u00a027.`,
    );
  }
  if (result.startDateIsPurchaseDate) {
    parts.push(
      'Vi regner fra kjøpsdatoen fordi leveringsdatoen mangler. Fikk du varen senere, kan du legge inn leveringsdatoen.',
    );
  }
  return parts.join(' ');
}

/** Text for "Hvem må bevise?" on the item screen. */
export function explainPresumption(result: DeadlineResult): { title: string; text: string } {
  if (result.presumptionActive && result.presumptionUntil) {
    return {
      title: 'Butikken må bevise',
      text: `Feil som viser seg innen ${formatDateNo(result.presumptionUntil)}, regnes som å ha vært der fra starten. Det er butikken som må bevise noe annet.`,
    };
  }
  return {
    title: 'Du må sannsynliggjøre feilen',
    text: 'Det er gått så lang tid at du må vise at feilen skyldes en mangel ved varen, ikke vanlig slitasje. Ta bilder og beskriv hva som skjer.',
  };
}
