import type { PurchaseInput, ReceiptInput } from '../db/repo';
import { formatDateNo, formatNok } from '../lib/format';
import { CATEGORIES } from '../rules/categories';

/** What a receipt looked like: as the app read it, or as the user saved it. */
export type ReceiptSnapshot = {
  storeName: string;
  purchaseDate: string;
  orderNumber: string | null;
  storeOrgNumber: string | null;
  items: Pick<PurchaseInput, 'name' | 'price' | 'category'>[];
};

export function snapshot(
  receipt: Pick<ReceiptInput, 'storeName' | 'purchaseDate' | 'orderNumber' | 'storeOrgNumber'>,
  items: Pick<PurchaseInput, 'name' | 'price' | 'category'>[],
): ReceiptSnapshot {
  return {
    storeName: receipt.storeName,
    purchaseDate: receipt.purchaseDate,
    orderNumber: receipt.orderNumber,
    storeOrgNumber: receipt.storeOrgNumber,
    items: items.map(({ name, price, category }) => ({ name, price, category })),
  };
}

const show = (value: string | null | undefined): string =>
  value && value.trim() ? `«${value.trim()}»` : '(tomt)';
const showPrice = (value: number | null): string => (value === null ? '(tomt)' : formatNok(value));
const showDate = (value: string): string => (value ? formatDateNo(value) : '(tomt)');
const same = (a: string | null, b: string | null) => (a ?? '').trim() === (b ?? '').trim();

/**
 * The fields the user changed after the app read the receipt, in plain Norwegian, e.g.
 * "Butikk: «POLWER» → «Power»". Empty when nothing was corrected.
 */
export function listCorrections(read: ReceiptSnapshot, saved: ReceiptSnapshot): string[] {
  const out: string[] = [];
  if (!same(read.storeName, saved.storeName))
    out.push(`Butikk: ${show(read.storeName)} → ${show(saved.storeName)}`);
  if (read.purchaseDate !== saved.purchaseDate)
    out.push(`Kjøpsdato: ${showDate(read.purchaseDate)} → ${showDate(saved.purchaseDate)}`);
  if (!same(read.orderNumber, saved.orderNumber))
    out.push(`Ordrenummer: ${show(read.orderNumber)} → ${show(saved.orderNumber)}`);
  if (!same(read.storeOrgNumber, saved.storeOrgNumber))
    out.push(`Org.nr.: ${show(read.storeOrgNumber)} → ${show(saved.storeOrgNumber)}`);

  const count = Math.max(read.items.length, saved.items.length);
  for (let i = 0; i < count; i++) {
    const a = read.items[i];
    const b = saved.items[i];
    const label = count > 1 ? `Vare ${i + 1}` : 'Vare';
    if (!a && b) {
      out.push(`${label}: lagt til ${show(b.name)}`);
      continue;
    }
    if (a && !b) {
      out.push(`${label}: fjernet ${show(a.name)}`);
      continue;
    }
    if (!a || !b) continue;
    // An empty name means the app found no item line at all.
    if (!same(a.name, b.name)) out.push(`${label}, navn: ${show(a.name)} → ${show(b.name)}`);
    if (a.price !== b.price)
      out.push(`${label}, pris: ${showPrice(a.price)} → ${showPrice(b.price)}`);
    if (a.category !== b.category)
      out.push(
        `${label}, type vare: ${CATEGORIES[a.category].label} → ${CATEGORIES[b.category].label}`,
      );
  }
  return out;
}

/** Longest OCR text we put in a report. Receipts are short; this keeps the e-mail readable. */
export const REPORT_TEXT_MAX = 3000;

export const READING_REPORT_SUBJECT = 'Feilrapport: Klagekompis leste en kvittering feil';

/**
 * The error report the user can send: what was corrected and the text the app read. The user
 * sees it before sending and can remove anything private.
 */
export function buildReadingReport(input: {
  rawText: string;
  corrections: string[];
  date?: Date;
}): string {
  const text = input.rawText.trim();
  const clipped = text.length > REPORT_TEXT_MAX ? `${text.slice(0, REPORT_TEXT_MAX)}\n[…]` : text;
  const day = (input.date ?? new Date()).toISOString().slice(0, 10);
  return [
    'Feilrapport fra Klagekompis – lesing av kvittering',
    `Dato: ${day}`,
    '',
    'Dette leste appen feil:',
    ...input.corrections.map((c) => `- ${c}`),
    '',
    'Teksten appen leste:',
    '---',
    clipped || '(ingen tekst)',
    '---',
  ].join('\n');
}
