import type { ReasonCode } from '../rules/types';
import { DOCUMENT_WORDS, foldNorwegian, NEGATIONS, REPLY_KEYWORDS } from './replyKeywords';
import type { Confidence } from './types';

export type MatchedPhrase = {
  reasonCode: Exclude<ReasonCode, 'other'>;
  /** The words as they stand in the original text. */
  text: string;
  /** Position in the original text, for highlighting. */
  start: number;
  end: number;
};

export type ClassifiedReply = {
  /** Most likely reasons first. ['other'] when nothing known was found. */
  reasonCodes: ReasonCode[];
  amountsDemandedNok: number[];
  /** Documents the store mentions: 'rapport', 'bilder', 'skjema'. */
  documents: string[];
  matchedPhrases: MatchedPhrase[];
  confidence: Confidence;
  rawText: string;
};

export interface ReplyClassifier {
  classify(text: string): ClassifiedReply;
}

/**
 * Lower case and single spaces, with the same length as the input so positions map back.
 * Fixes common OCR confusions inside words (0→o, 1/|→l) and line-break hyphens.
 */
export function normalizeReply(text: string): string {
  let s = text.normalize('NFC').toLowerCase();
  // Digits and bars between letters are OCR errors: "f0rbruker", "sl1tasje", "gebyr|".
  s = s.replace(/(?<=[a-zæøå])[0](?=[a-zæøå])/g, 'o');
  s = s.replace(/(?<=[a-zæøå])[1|](?=[a-zæøå])/g, 'l');
  // Line breaks and tabs become spaces (same length); compact() joins hyphenated words.
  s = s.replace(/[\t\r\n\u00a0]/g, ' ');
  return s;
}

/**
 * Collapses spaces and line-break hyphens and folds æ/ø/å, keeping a map from each new
 * index to the old one.
 */
function compact(s: string): { text: string; map: number[] } {
  const out: string[] = [];
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    const folded = foldNorwegian(ch);
    if (folded !== ch) {
      for (const f of folded) {
        out.push(f);
        map.push(i);
      }
      continue;
    }
    // "slita- sje" (hyphen at a line break) → "slitasje"
    if (ch === '-' && /[a-zæøå]/.test(s[i - 1] ?? '') && s[i + 1] === ' ') {
      let j = i + 1;
      while (s[j] === ' ') j++;
      if (/[a-zæøå]/.test(s[j] ?? '')) {
        i = j - 1;
        continue;
      }
    }
    if (ch === ' ' && out[out.length - 1] === ' ') continue;
    out.push(ch);
    map.push(i);
  }
  return { text: out.join(''), map };
}

function isNegated(text: string, index: number): boolean {
  // Up to five words before the phrase, in the same sentence and clause
  // ("ingen tegn til fukt eller ytre skade", but not "ingen feil, men fuktskade").
  const before = text.slice(Math.max(0, index - 60), index);
  const clause = before.split(/[.!?;:,]| men /).pop() ?? '';
  const words = clause.trim().split(' ').slice(-5).join(' ');
  return NEGATIONS.test(words);
}

const AMOUNT =
  /(?:kr\.?|nok)\s*(\d{1,3}(?:[ .]\d{3})+|\d+)(?:,(?:\d{2}|-))?|(\d{1,3}(?:[ .]\d{3})+|\d+)(?:,(\d{2}))?\s*(?:kr(?![a-zæøå])|kroner|nok(?![a-zæøå])|,-)/g;

function findAmounts(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    const digits = (m[1] ?? m[2] ?? '').replace(/[ .]/g, '');
    const value = Number(digits) + (m[3] ? Number(m[3]) / 100 : 0);
    if (value > 0 && value < 1_000_000 && !out.includes(value)) out.push(value);
  }
  return out;
}

/**
 * Reads a store's reply and finds what the store says, with rules and keyword lists only.
 * The user always confirms the result before anything is assessed.
 */
export function classifyReply(rawText: string): ClassifiedReply {
  const { text, map } = compact(normalizeReply(rawText));
  const matched: MatchedPhrase[] = [];

  for (const [code, phrases] of Object.entries(REPLY_KEYWORDS) as [
    Exclude<ReasonCode, 'other'>,
    (typeof REPLY_KEYWORDS)[keyof typeof REPLY_KEYWORDS],
  ][]) {
    for (const phrase of phrases) {
      for (const m of text.matchAll(phrase.re)) {
        const at = m.index;
        if (phrase.negatable !== false && isNegated(text, at)) continue;
        const startOrig = map[at]!;
        // Extend to the end of the word for nicer highlighting ("fukt" → "fuktskade").
        let endCompact = at + m[0].length;
        while (endCompact < text.length && /[a-z]/.test(text[endCompact]!)) endCompact++;
        const endOrig = map[endCompact - 1]! + 1;
        if (matched.some((x) => x.start < endOrig && startOrig < x.end && x.reasonCode === code)) {
          continue;
        }
        matched.push({
          reasonCode: code,
          text: rawText.slice(startOrig, endOrig),
          start: startOrig,
          end: endOrig,
        });
      }
    }
  }

  // A phrase inside a longer phrase for another reason counts only for the longer one
  // ("ingen feil funnet" is not acceptance; "samme feil" is not "fant ingen feil").
  const kept = matched.filter(
    (a) =>
      !matched.some(
        (b) =>
          b !== a &&
          b.reasonCode !== a.reasonCode &&
          b.start <= a.start &&
          a.end <= b.end &&
          b.end - b.start > a.end - a.start,
      ),
  );
  kept.sort((a, b) => a.start - b.start);

  const keptCounts = new Map<Exclude<ReasonCode, 'other'>, number>();
  for (const k of kept) keptCounts.set(k.reasonCode, (keptCounts.get(k.reasonCode) ?? 0) + 1);

  let codes = [...keptCounts.keys()];
  // Acceptance next to a refusal is usually part of the refusal ("vi kan tilby reparasjon, men
  // ikke bytte"). Keep it only when it is the only thing the store says.
  if (codes.length > 1) codes = codes.filter((c) => c !== 'accepted');
  // Most mentioned first, then the one mentioned earliest.
  codes.sort(
    (a, b) =>
      (keptCounts.get(b) ?? 0) - (keptCounts.get(a) ?? 0) ||
      kept.findIndex((k) => k.reasonCode === a) - kept.findIndex((k) => k.reasonCode === b),
  );

  const documents = DOCUMENT_WORDS.filter((d) => d.re.test(text)).map((d) => d.label);
  const reasonCodes: ReasonCode[] = codes.length > 0 ? codes : ['other'];
  const confidence: Confidence = codes.length > 0 && codes.length <= 2 ? 'high' : 'low';

  return {
    reasonCodes,
    amountsDemandedNok: findAmounts(text),
    documents,
    matchedPhrases: kept.filter((k) => codes.includes(k.reasonCode)),
    confidence,
    rawText,
  };
}

export const ruleBasedReplyClassifier: ReplyClassifier = { classify: classifyReply };
