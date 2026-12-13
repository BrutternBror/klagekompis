import { classifyReply, normalizeReply } from './replyClassifier';
import { REASON_CODES, type ReasonCode } from '../rules/types';

const texts = import.meta.glob('../../tests/fixtures/replies/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const fixtures = Object.entries(texts).map(([path, raw]) => {
  const [head, ...rest] = raw.split('\n');
  const m = /^# forventet: (.+)$/.exec(head ?? '');
  if (!m) throw new Error(`Missing "# forventet:" line in ${path}`);
  const expected = m[1]!.split(',').map((c) => c.trim()) as ReasonCode[];
  for (const c of expected) {
    if (!REASON_CODES.includes(c)) throw new Error(`Unknown reason ${c} in ${path}`);
  }
  return { name: path.split('/').pop()!, text: rest.join('\n'), expected };
});

const same = (a: ReasonCode[], b: ReasonCode[]) =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

describe('replyClassifier on the test set', () => {
  it('has at least 30 fixtures', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(30);
  });

  it('gets at least 90 % of replies exactly right', () => {
    const wrong = fixtures
      .map((f) => ({ ...f, got: classifyReply(f.text).reasonCodes }))
      .filter((f) => !same(f.got, f.expected));
    const score = 1 - wrong.length / fixtures.length;
    console.log(
      `replyClassifier: ${fixtures.length - wrong.length}/${fixtures.length} = ${(score * 100).toFixed(1)} %`,
      wrong.map((w) => `${w.name}: got ${w.got.join(',')} want ${w.expected.join(',')}`),
    );
    expect(score).toBeGreaterThanOrEqual(0.9);
  });
});

describe('classifyReply', () => {
  it('returns other with low confidence when nothing is found', () => {
    const r = classifyReply('Hei, vi kan dessverre ikke hjelpe deg. Mvh butikken');
    expect(r.reasonCodes).toEqual(['other']);
    expect(r.confidence).toBe('low');
    expect(r.matchedPhrases).toEqual([]);
  });

  it('gives the matched words with positions in the original text', () => {
    const text = 'Hei! Verkstedet fant FUKTSKADE på kortet.';
    const r = classifyReply(text);
    expect(r.reasonCodes).toEqual(['moisture_or_user_damage']);
    const m = r.matchedPhrases[0]!;
    expect(text.slice(m.start, m.end)).toBe('FUKTSKADE');
    expect(m.text).toBe('FUKTSKADE');
  });

  it('maps positions right after æ/ø/å and extra spaces', () => {
    const text = 'Vi   så på   saken.  Det   er   normal\nslitasje.';
    const r = classifyReply(text);
    const m = r.matchedPhrases[0]!;
    expect(text.slice(m.start, m.end)).toBe('normal\nslitasje');
  });

  it('skips negated phrases', () => {
    expect(classifyReply('Vi fant ingen tegn til fukt.').reasonCodes).toEqual(['other']);
    expect(classifyReply('Reklamasjonen er ikke godkjent.').reasonCodes).toEqual(['other']);
  });

  it('reads OCR text without æ, ø and å', () => {
    expect(classifyReply('Det er pavist vaeskeskade og ytre pavirkning.').reasonCodes).toEqual([
      'moisture_or_user_damage',
    ]);
  });

  it('joins words split by a line-break hyphen', () => {
    expect(classifyReply('Dette er normal slita-\nsje.').reasonCodes).toEqual(['normal_wear']);
  });

  it('drops acceptance when the store also refuses', () => {
    const r = classifyReply('Vi kan ikke bytte, men vi dekker en reparasjon.');
    expect(r.reasonCodes).toEqual(['offered_repair_not_replacement']);
  });

  it('finds amounts in kroner', () => {
    expect(classifyReply('Gebyr 690 kr.').amountsDemandedNok).toEqual([690]);
    expect(classifyReply('Gebyr kr 1 290,-').amountsDemandedNok).toEqual([1290]);
    expect(classifyReply('Gebyr på 450,-').amountsDemandedNok).toEqual([450]);
    expect(classifyReply('Kostnad 1.499,50 kr').amountsDemandedNok).toEqual([1499.5]);
  });

  it('finds documents the store mentions', () => {
    expect(classifyReply('Se vedlagt servicerapport og bilder.').documents).toEqual([
      'rapport',
      'bilder',
    ]);
  });

  it('fixes digits read as letters inside words', () => {
    expect(normalizeReply('f0rbruker sl1tasje')).toBe('forbruker slltasje');
    expect(classifyReply('Dette er n0rmal slitasje.').reasonCodes).toEqual(['normal_wear']);
  });
});
