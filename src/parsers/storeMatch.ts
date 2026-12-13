import { KNOWN_STORES } from './stores';

/** Lower case, æøå folded, common OCR digit/letter mix-ups folded, symbols removed. */
export function normalizeStoreText(text: string): string {
  return text
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/[øö]/g, 'o')
    .replace(/[åä]/g, 'a')
    .replace(/0/g, 'o')
    .replace(/[1|!]/g, 'l')
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length]!;
}

/** Short names (≤ 5 letters, e.g. XXL, Power, Jula) must match a whole word to avoid false hits. */
const SHORT = 5;

export type StoreMatch = { store: string; score: number };

/** Finds the known store that best matches a line of text. Score 0–1. */
/**
 * `nearTop`: the line is among the first lines (logo). Short names (XXL, Ice, Power) are only
 * trusted there, since short words easily appear elsewhere on a receipt.
 */
export function matchStoreInLine(line: string, nearTop = true): StoreMatch | null {
  const norm = normalizeStoreText(line);
  if (!norm) return null;
  const words = norm.split(' ');
  const joined = words.join('');
  let best: StoreMatch | null = null;

  for (const store of KNOWN_STORES) {
    const target = normalizeStoreText(store).replace(/ /g, '');
    let score = 0;
    if (target.length <= SHORT) {
      if (!nearTop) continue;
      // Whole word, or two neighbouring words written together ("h m" → "hm").
      const candidates = [...words, ...words.slice(1).map((w, i) => words[i] + w)];
      if (candidates.includes(target)) score = 1;
      else if (
        target.length >= 4 &&
        // One letter wrong, missing or extra: "P0WER", "POLWER".
        candidates.some(
          (w) => Math.abs(w.length - target.length) <= 1 && levenshtein(w, target) === 1,
        )
      )
        score = 0.8;
    } else {
      // Slide a window of the store name's length over the line. The window must start at
      // the start of a word and end near the end of a word, so "Sportshuset" ≠ "Sport 1".
      const starts = new Set<number>();
      const ends = new Set<number>();
      let pos = 0;
      for (const w of words) {
        starts.add(pos);
        pos += w.length;
        ends.add(pos);
      }
      const nearEnd = (e: number) => ends.has(e) || ends.has(e - 1) || ends.has(e + 1);
      for (let len = target.length - 1; len <= target.length + 1; len++) {
        for (const i of starts) {
          if (i + len > joined.length || !nearEnd(i + len)) continue;
          const s = 1 - levenshtein(joined.slice(i, i + len), target) / target.length;
          if (s > score) score = s;
        }
      }
    }
    if (score > (best?.score ?? 0)) best = { store, score };
  }
  return best && best.score >= 0.8 ? best : null;
}
