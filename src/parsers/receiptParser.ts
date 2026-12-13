import { isValid, parse as parseDate } from 'date-fns';
import { toIsoDate } from '../rules/deadline';
import { levenshtein, matchStoreInLine } from './storeMatch';
import type { Confidence, ParsedField, ParsedLine, ParsedReceipt, ReceiptParser } from './types';

// ---------- helpers ----------

const field = <T>(value: T, confidence: Confidence): ParsedField<T> => ({ value, confidence });

/** Words that mean a line is not an item (chapter 6.1), plus a few more. */
const NOT_ITEM = new RegExp(
  String.raw`(?<![\p{L}\d])(` +
    [
      'sum',
      'subtotal',
      'total[a-zæøå]*',
      'mva',
      'moms',
      'rabatt',
      'pant',
      'b[æa]repose',
      'pose',
      'frakt',
      'betale',
      'avrunding',
      'grunnlag',
      'netto',
      'bel[øo]p',
      'tilbake',
      'saldo',
      'bonus',
      'trumf',
      'gavekort',
      'gebyr',
      'forsikring',
      'levering',
      'innbetalt',
      'tlf',
      'tel',
      'telefon',
      'phone',
      'fax',
      'www',
      'org',
      'dato',
      // English receipts
      'vat',
      'tax',
      'net',
      'gross',
      'amount',
      'discount',
      'balance',
      'tip',
      'receipt',
    ].join('|') +
    String.raw`)(?![\p{L}])`,
  'iu',
);

/**
 * Payment lines: "Kort 429,00", "Card 429,00 NOK", "Betalt med Vipps", "Visa ****1234".
 * Only when the line *starts* with a payment word, so "SD-kort 64GB" is still an item.
 */
const PAYMENT_LINE =
  /^(?:betalt\s+(?:med\s+)?)?(?:kort[a-zæøå]*|card|bank\s*kort|betalingskort|kredittkort|bankaxept|bax|visa|master\s*card|amex|vipps|kontant[a-z]*|cash|veksel[a-z]*|change|tilbake|gavekort|debit|credit|betalt|paid|innbetalt)(?![\p{L}])/iu;

/** Fixes common OCR mix-ups inside things that should be numbers. */
function fixDigits(s: string): string {
  return s.replace(/[Oo]/g, '0').replace(/[lI|!]/g, '1');
}

/** Fixes OCR letters inside amount-like tokens: "249,OO" → "249,00", "1 l99,00" → "1 199,00". */
function fixAmounts(line: string): string {
  return line.replace(
    /(?<![\p{L}\d.,/-])[\dOolI|]{1,6}(?:[ .][\dOolI|]{3})*[,.][\dOolI|]{2}(?![\p{L}\d]|[./-][\dOolI])/gu,
    (m) => (/\d/.test(m) ? fixDigits(m) : m),
  );
}

const AMOUNT_AT_END =
  /(?:^|\s)(-?)(\d{1,3}(?:[ .]\d{3})+|\d+)[,.](\d{2})(?:\s*(?:kr|nok|,-))?(?:\s+[A-Z*]{1,2})?\s*['’”"`´*]?\s*$/i;
/** "1499 00" – the comma was not read. */
const AMOUNT_NO_COMMA = /(?:^|\s)(\d{2,})\s(\d{2})\s*$/;

type Amount = {
  value: number;
  index: number;
  confidence: Confidence;
  /** "iPhone 15 199,00" can be 15 199 or 199: the reading where the first group belongs to the name. */
  alternative?: { value: number; index: number };
};

function amountAtEnd(line: string): Amount | null {
  const m = AMOUNT_AT_END.exec(line);
  if (m) {
    const whole = m[2]!.replace(/[ .]/g, '');
    const sign = m[1] ? -1 : 1;
    const value = Number(`${whole}.${m[3]}`) * sign;
    const groups = m[2]!.split(' ');
    const amount: Amount = { value, index: m.index, confidence: 'high' };
    if (groups.length > 1 && !m[1]) {
      const rest = groups.slice(1).join('');
      const offset = m[0].indexOf(groups[0]!) + groups[0]!.length;
      amount.alternative = { value: Number(`${rest}.${m[3]}`), index: m.index + offset };
    }
    return amount;
  }
  const n = AMOUNT_NO_COMMA.exec(line);
  // "Hammer 600g 249 00" is a price; "Tel: 21 65 98 40" is not.
  const before = n ? (line.slice(0, n.index).trim().split(' ').pop() ?? '') : '';
  if (n && /\p{L}/u.test(before))
    return { value: Number(`${n[1]}.${n[2]}`), index: n.index, confidence: 'low' };
  return null;
}

const letters = (s: string) => (s.match(/\p{L}/gu) ?? []).length;

function cleanLine(line: string): string {
  return (
    line
      // Fonts with a slashed zero: "1Ø-pk" → "10-pk".
      .replace(/(?<=\d)[ØøΘ]|[ØøΘ](?=\d)/g, '0')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/** Removes quantities and leftover codes: "1 x 1 799,00", "2 stk", "x1", trailing "A". */
function cleanItemName(name: string): string {
  return (
    name
      // "1 1035602 - Peak Design Leash", "2 stk Kabel", "1035602 Peak Design Leash"
      .replace(/^\d{1,2}\s*(?:x|stk|pk)\.?\s+/i, '')
      .replace(/^(?:\d{1,2}\s+)?\d{5,}\s*[-–:]?\s+(?=\p{L})/u, '')
      // "… 25%" (VAT rate printed before the price)
      .replace(/\s\d{1,2}(?:[,.]\d)?\s?%$/, '')
      .replace(/(?:^|\s)\d+\s*(?:x|stk|pk)\s+[\d .,]+$/i, ' ')
      .replace(/(?:^|\s)\d+\s*(?:stk|x)\.?$/i, ' ')
      .replace(/(?:^|\s)x\s*\d+$/i, ' ')
      .replace(/\s[*#]+$/, '')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

const DATE_IN_LINE = /\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/;
const TIME_IN_LINE = /\b(?:kl\.?\s*)?\d{1,2}:\d{2}\b/i;

// ---------- fields ----------

/** Header lines that are never the store name. */
const GENERIC_HEADER =
  /^(?:sales\s*receipt|receipt|kvittering|salgskvittering|kopi|copy|faktura|invoice|ordrebekreftelse|velkommen.*|takk.*|welcome.*)$/i;
const COMPANY_SUFFIX = /\s+(?:AS|ASA|AB|A\/S|ANS|DA|ENK|NUF|Ltd|GmbH)\.?$/;

/** Fixes OCR'd words in `name` using similar, better-read words from the logo lines. */
function fixWordsFrom(name: string, reference: string[]): string {
  const refWords = reference.flatMap((l) => l.split(' ')).filter((w) => w.length >= 5);
  return name
    .split(' ')
    .map((word) => {
      if (word.length < 5) return word;
      const better = refWords.find(
        (r) =>
          r.toLowerCase() !== word.toLowerCase() &&
          levenshtein(r.toLowerCase(), word.toLowerCase()) <= 2,
      );
      return better ?? word;
    })
    .join(' ');
}

function findStore(lines: string[]): ParsedField<string | null> {
  const top = lines.slice(0, 4);
  // 1. A known chain in the top lines (the logo can be split over two lines).
  for (let i = 0; i < top.length; i++) {
    for (const text of [top[i]!, top[i + 1] ? `${top[i]} ${top[i + 1]}` : null]) {
      if (!text) continue;
      const m = matchStoreInLine(text);
      if (m) return field(m.store, m.score >= 0.85 ? 'high' : 'low');
    }
  }
  // 2. A known chain further down (e.g. the company address at the bottom).
  for (const line of lines.slice(top.length)) {
    const m = matchStoreInLine(line, false);
    if (m && m.score >= 0.9) return field(m.store, 'low');
  }
  // 3. The company line: "Sportshuset Voss AS".
  const company = lines.find((l) => COMPANY_SUFFIX.test(l) && letters(l) >= 5 && !amountAtEnd(l));
  if (company) {
    const name = fixWordsFrom(company.replace(COMPANY_SUFFIX, ''), top);
    return field(`${name}${company.match(COMPANY_SUFFIX)![0]}`, 'low');
  }
  // 4. The first line that looks like a name.
  const first = top.find((l) => letters(l) >= 3 && !amountAtEnd(l) && !GENERIC_HEADER.test(l));
  return field(first ?? null, 'low');
}

/** Norwegian org numbers have a mod-11 check digit. */
export function isValidOrgNumber(n: string): boolean {
  if (!/^\d{9}$/.test(n)) return false;
  const weights = [3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((s, w, i) => s + w * Number(n[i]), 0);
  const rest = sum % 11;
  const check = rest === 0 ? 0 : 11 - rest;
  return check !== 10 && check === Number(n[8]);
}

/** "Org.nr", and how OCR reads it: "0rg", "Drg", "Ora nr", "MVA" as "HVA". */
const ORG_LABEL = /[od0]r[gyqa9]\.?\s*n[rm]|[o0]rg|foretaksregister|\b[mh]va\b|\bvat\b|\bNO\b/i;
/** "977 047 838": the usual way to print an org number, even when the label is unreadable. */
const SPACED_ORG = /(?<!\d)(\d{3})[ .](\d{3})[ .](\d{3})(?![\d])/;
const NINE_DIGITS = /(?<!\d)((?:\d[ .]?){8}\d)(?!\d)/;

/** `line` is the line index, so numbers read from the same line can be told apart from others. */
type OrgCandidate = { digits: string; valid: boolean; exact: boolean; line: number };

/** Every org number on lines that look like org-number lines, also after fixing OCR letters. */
function orgCandidates(lines: string[]): OrgCandidate[] {
  const found: OrgCandidate[] = [];
  for (const [index, line] of lines.entries()) {
    if (!ORG_LABEL.test(line)) continue;
    const variants = [
      line,
      line.replace(/(?<=[\d ])[OolI|](?=[\d ])/g, (c) => fixDigits(c)),
      // "98B1 920 775": a stray letter read inside the number.
      line.replace(/(?<=\d)[A-Za-z](?=\d)/g, ''),
      // "977 O47 83B": letters that look like digits, inside a group of digits.
      line.replace(
        /(?<=[\d ][\dOolI|BSZ]*)[OolI|BSZ](?=[\dOolI|BSZ]*(?:[\s.]|$))/g,
        (c) => ({ B: '8', S: '5', Z: '2' })[c] ?? fixDigits(c),
      ),
    ];
    const before = found.length;
    for (const [i, variant] of variants.entries()) {
      const m = NINE_DIGITS.exec(variant);
      if (!m) continue;
      const digits = m[1]!.replace(/[ .]/g, '');
      found.push({ digits, valid: isValidOrgNumber(digits), exact: i === 0, line: index });
    }
    // Unreadable, but clearly an org number line (label + most of the digits): it still counts
    // when deciding if there are two different org numbers. Never used as the store's number.
    const digitsOnLine = line.replace(/\D/g, '');
    const looksLikeAmount = /%|\d[,.]\d{2}(?!\d)/.test(line); // "Herav mva 25%  3 057,80"
    if (
      found.length === before &&
      !looksLikeAmount &&
      digitsOnLine.length >= 7 &&
      digitsOnLine.length <= 10
    ) {
      found.push({ digits: digitsOnLine, valid: false, exact: false, line: index });
    }
  }
  // Without a readable label: only spaced numbers whose check digit fits.
  for (const [index, line] of lines.entries()) {
    if (ORG_LABEL.test(line)) continue;
    const m = SPACED_ORG.exec(line);
    const digits = m ? `${m[1]}${m[2]}${m[3]}` : '';
    if (m && isValidOrgNumber(digits))
      found.push({ digits, valid: true, exact: true, line: index });
  }
  return found;
}

/** How many digits differ: a number misread in one or two places is still the same number. */
function digitDistance(a: string, b: string): number {
  let d = Math.abs(a.length - b.length);
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) d++;
  return d;
}

/**
 * One number per org-number line (the valid reading if there is one), with readings of the
 * same number (a copy printed twice, or misread in a digit or two) counted once.
 * Ordered top to bottom.
 */
function orgNumbersByLine(candidates: OrgCandidate[]): { digits: string; line: number }[] {
  const lineIds = [...new Set(candidates.map((c) => c.line))].sort((a, b) => a - b);
  const result: { digits: string; line: number }[] = [];
  for (const line of lineIds) {
    const onLine = candidates.filter((c) => c.line === line);
    const best = onLine.find((c) => c.valid) ?? onLine.find((c) => c.exact) ?? onLine[0]!;
    if (result.every((r) => digitDistance(r.digits, best.digits) > 2)) {
      result.push({ digits: best.digits, line });
    }
  }
  return result;
}

function findOrgNumber(allCandidates: OrgCandidate[]): ParsedField<string | null> {
  // With two different org numbers, the store's is the first one (in the header). The other
  // belongs to the buyer and must not be used, even if the store's was misread.
  const numbers = orgNumbersByLine(allCandidates);
  const candidates =
    numbers.length >= 2 ? allCandidates.filter((c) => c.line === numbers[0]!.line) : allCandidates;
  // Best: read exactly and valid. Then: valid after fixing OCR letters. Last: any 9 digits read.
  const exact = candidates.find((c) => c.valid && c.exact);
  if (exact) return field(exact.digits, 'high');
  const repaired = candidates.find((c) => c.valid);
  if (repaired) return field(repaired.digits, 'low');
  return field(candidates.find((c) => c.exact && c.digits.length === 9)?.digits ?? null, 'low');
}

/** Words that only appear when a business is the buyer. "Kundenr" is not one: shops use it for members. */
const BUSINESS_BUYER =
  /(?<![\p{L}])(?:kundens\s+org|kunde\s*org|bedriftskunde|firmakunde|fakturamottaker|faktura\s+til|deres\s+ref|customer\s+(?:vat|org))/iu;

function findBusinessBuyer(
  candidates: OrgCandidate[],
  lines: string[],
): ParsedReceipt['businessBuyer'] {
  // Counted per line, not only valid numbers: OCR often misreads one of the two.
  if (orgNumbersByLine(candidates).length >= 2) {
    return {
      detected: true,
      reason: 'Kvitteringen har to ulike organisasjonsnumre: ett for butikken og ett for kjøperen.',
    };
  }
  if (lines.some((l) => BUSINESS_BUYER.test(l))) {
    return { detected: true, reason: 'Kvitteringen har kundeopplysninger for en bedrift.' };
  }
  return { detected: false, reason: null };
}

const MONTHS: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  mai: '05',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  okt: '10',
  oct: '10',
  nov: '11',
  des: '12',
  dec: '12',
};

function toIso(day: string, month: string, year: string): string | null {
  const y = year.length === 2 ? `20${year}` : year;
  const d = parseDate(
    `${y}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`,
    'yyyy-MM-dd',
    new Date(),
  );
  return isValid(d) ? toIsoDate(d) : null;
}

function findDate(lines: string[], today: Date): ParsedField<string | null> {
  const todayIso = toIsoDate(today);
  const D = '[\\dOolI]';
  const patterns: { re: RegExp; get: (m: RegExpExecArray) => string | null }[] = [
    {
      re: new RegExp(`(?<![\\d])(${D}{4})-(${D}{2})-(${D}{2})(?![\\d])`),
      get: (m) => toIso(fixDigits(m[3]!), fixDigits(m[2]!), fixDigits(m[1]!)),
    },
    {
      re: new RegExp(`(?<![\\d])(${D}{1,2})[./-](${D}{1,2})[./-](${D}{4}|${D}{2})(?![\\d])`),
      get: (m) => toIso(fixDigits(m[1]!), fixDigits(m[2]!), fixDigits(m[3]!)),
    },
    {
      re: /(?<!\d)(\d{1,2})\.?\s*(jan|feb|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|des|dec)[a-zæøå]*\.?\s+(\d{4})/i,
      get: (m) => toIso(m[1]!, MONTHS[m[2]!.toLowerCase()]!, m[3]!),
    },
    {
      re: /(?<![\p{L}])(jan|feb|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|des|dec)[a-zæøå]*\.?\s+(\d{1,2}),?\s+(\d{4})/iu,
      get: (m) => toIso(m[2]!, MONTHS[m[1]!.toLowerCase()]!, m[3]!),
    },
  ];
  for (const line of lines) {
    for (const { re, get } of patterns) {
      const m = re.exec(line);
      if (!m) continue;
      const iso = get(m);
      if (!iso || iso > todayIso || iso < '2000-01-01') continue;
      const hadFixes = /[OolI]/.test(m[0]) && !/[a-z]{3}/i.test(m[0]);
      return field(iso, hadFixes ? 'low' : 'high');
    }
  }
  return field(null, 'low');
}

const ORDER_RE =
  /(?<![\p{L}])(?:ordre[\s-]*(?:id|nr|nummer)?|order[\s-]*(?:id|no|nr|number)|receipt\s*(?:no|nr|number)|kvitt(?:ering)?s?\.?\s*(?:nr|nummer)?|bong\s*(?:nr)?|salgs?\s*nr|transaksjon\s*(?:nr)?)\.?\s*[:#]?\s*([A-Z0-9][A-Z0-9£€$ÉÈ-]{2,})/iu;

/** Symbols OCR reads instead of letters in codes: "894£DEB2" → "894EDEB2". */
function fixCodeSymbols(s: string): string {
  return s.replace(/[£€ÉÈ]/g, 'E').replace(/\$/g, 'S');
}

function findOrderNumber(lines: string[]): ParsedField<string | null> {
  for (const line of lines) {
    const m = ORDER_RE.exec(line);
    if (!m) continue;
    const read = m[1]!;
    let value = fixCodeSymbols(read);
    if (DATE_IN_LINE.test(value) || /^\d{4}-\d{2}-\d{2}$/.test(value)) continue;
    // Mostly digits: letters O/l are OCR mistakes.
    const digitCount = (value.match(/\d/g) ?? []).length;
    if (digitCount === 0) continue;
    const mostlyDigits = digitCount >= value.replace(/-/g, '').length - 2;
    const fixed = mostlyDigits ? fixDigits(value) : value;
    const confidence: Confidence = fixed === read && value.length >= 4 ? 'high' : 'low';
    value = fixed;
    return field(value, confidence);
  }
  return field(null, 'low');
}

const TOTAL_PRIORITY: [RegExp, number][] = [
  [/(?:å|a)\s*betale/i, 3],
  [/(?<![\p{L}])total[a-z]*(?![\p{L}])/iu, 2],
  [/(?<![\p{L}])sum(?![\p{L}])/iu, 1],
];

function findTotal(lines: string[], itemSum: number): ParsedField<number | null> {
  const candidates: { value: number; priority: number }[] = [];
  lines.forEach((line, i) => {
    const hit = TOTAL_PRIORITY.find(([re]) => re.test(line));
    if (/herav|grunnlag|subtotal|rabatt/i.test(line)) return;
    // "Herav mva 25 %" is VAT, but "Totalt inkl. mva" is the total.
    if (/mva|moms/i.test(line) && !hit) return;
    if (!hit) return;
    const amount = amountAtEnd(line) ?? (lines[i + 1] ? amountAtEnd(lines[i + 1]!) : null);
    if (amount && amount.value > 0) candidates.push({ value: amount.value, priority: hit[1] });
  });
  if (candidates.length === 0) return field(null, 'low');
  candidates.sort((a, b) => b.priority - a.priority || b.value - a.value);
  const best = candidates[0]!.value;
  const matchesItems = Math.abs(best - itemSum) < 1;
  const agree = candidates.every((c) => c.value === best);
  return field(best, matchesItems || agree ? 'high' : 'low');
}

type ItemCandidate = ParsedLine & { alternative?: { name: string; price: number } };

/** Removes a trailing quantity from an item name ("ACER … 15/16 1" → "ACER … 15/16"). */
function stripQuantity(name: string, inQtyColumn: boolean): string {
  // In a column: always. Otherwise only "1", and only if the name has other numbers
  // (so "iPhone 15" and "Nintendo Switch 2" keep their numbers).
  if (inQtyColumn) return name.replace(/\s-?\d{1,3}$/, '');
  const m = /\s1$/.exec(name);
  return m && /\d/.test(name.slice(0, m.index)) ? name.slice(0, m.index) : name;
}

function findItems(lines: string[], qtyColumn: ReadonlySet<number> = new Set()): ItemCandidate[] {
  const items: ItemCandidate[] = [];
  let pendingName: { text: string; raw: string } | null = null;
  for (const [index, line] of lines.entries()) {
    if (
      NOT_ITEM.test(line) ||
      PAYMENT_LINE.test(line) ||
      DATE_IN_LINE.test(line) ||
      TIME_IN_LINE.test(line) ||
      ORDER_RE.test(line)
    ) {
      pendingName = null;
      continue;
    }
    const amount = amountAtEnd(line);
    if (!amount) {
      // Could be an item name with the price on the next line.
      pendingName = letters(line) >= 3 ? { text: line, raw: line } : null;
      continue;
    }
    let name = stripQuantity(cleanItemName(line.slice(0, amount.index)), qtyColumn.has(index));
    let raw = line;
    if (letters(name) < 2 && pendingName) {
      name = cleanItemName(pendingName.text);
      raw = `${pendingName.raw}\n${line}`;
    }
    pendingName = null;
    if (amount.value <= 0 || letters(name) < 2) continue;
    const item: ItemCandidate = {
      name,
      price: amount.value,
      confidence: amount.confidence === 'high' && letters(name) >= 3 ? 'high' : 'low',
      raw,
    };
    if (amount.alternative && raw === line) {
      item.alternative = {
        name: cleanItemName(line.slice(0, amount.alternative.index)),
        price: amount.alternative.value,
      };
    }
    items.push(item);
  }
  return items;
}

/**
 * Some amounts can be read two ways ("iPhone 15 199,00"). If the items don't add up to the total,
 * try the other readings and keep the combination that matches. Marks changed items as low.
 */
function reconcileWithTotal(items: ItemCandidate[], total: number | null): ParsedLine[] {
  const strip = (i: ItemCandidate): ParsedLine => ({
    name: i.name,
    price: i.price,
    confidence: i.confidence,
    raw: i.raw,
  });
  const ambiguous = items.map((it, idx) => (it.alternative ? idx : -1)).filter((i) => i >= 0);
  const sum = items.reduce((s, i) => s + i.price, 0);
  if (
    total === null ||
    Math.abs(sum - total) < 1 ||
    ambiguous.length === 0 ||
    ambiguous.length > 8
  ) {
    return items.map(strip);
  }
  for (let mask = 1; mask < 1 << ambiguous.length; mask++) {
    const swap = new Set(ambiguous.filter((_, bit) => mask & (1 << bit)));
    const tried = items.map((it, idx) =>
      swap.has(idx) && it.alternative
        ? {
            ...strip(it),
            name: it.alternative.name,
            price: it.alternative.price,
            confidence: 'low' as const,
          }
        : strip(it),
    );
    // Items may not add up exactly (bags, discounts), so only accept an exact match.
    if (Math.abs(tried.reduce((s, i) => s + i.price, 0) - total) < 0.01) return tried;
  }
  return items.map(strip);
}

// ---------- parser ----------

/**
 * "…  15/16        1 11.999,00": a quantity in its own column, before the price. Only when the
 * two can't be one number: "8 990,00" could be 8 990 kr, so that is left alone.
 */
const QTY_COLUMN = /\s{2,}-?\d{1,3}\s+-?(?!\d{3}[,.]\d{2})\d[\d.]*[,.]\d{2}\S?\s*$/;

export function parseReceipt(text: string, today: Date = new Date()): ParsedReceipt {
  const raw = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const lines = raw.map((l) => fixAmounts(cleanLine(l)));
  const qtyColumn = new Set(raw.flatMap((l, i) => (QTY_COLUMN.test(l) ? [i] : [])));
  const candidates = findItems(lines, qtyColumn);
  const orgs = orgCandidates(lines);
  const firstSum = candidates.reduce((s, i) => s + i.price, 0);
  const total = findTotal(lines, firstSum);
  const items = reconcileWithTotal(candidates, total.value);
  const itemSum = items.reduce((s, i) => s + i.price, 0);
  if (total.value !== null && Math.abs(itemSum - total.value) < 1) total.confidence = 'high';
  return {
    storeName: findStore(lines),
    storeOrgNumber: findOrgNumber(orgs),
    businessBuyer: findBusinessBuyer(orgs, lines),
    purchaseDate: findDate(lines, today),
    orderNumber: findOrderNumber(lines),
    total,
    items,
    rawText: text,
  };
}

export const ruleBasedReceiptParser: ReceiptParser = { parse: parseReceipt };
