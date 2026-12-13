import { CATEGORY_IDS, type CategoryId } from '../categories';
import { computeDeadline, type DeadlineResult } from '../deadline';
import { ALL_RULES, getRule } from '../library';
import { getProblems } from '../problems';
import { extractSections } from '../sections';
import { countWords } from '../text';
import { REASON_CODES, type Pronoun, type Remedy, type RuleId } from '../types';
import { assessReply } from '../verdicts';
import {
  firstComplaintLetter,
  forbrukertilsynetLetter,
  REPLY_TEMPLATES,
  reminderLetter,
  suggestReply,
  type Letter,
  type LetterContext,
} from './index';

const day = (iso: string) => new Date(`${iso}T12:00:00`);
const TODAY = day('2026-12-12');

/** Every § that exists anywhere in the rule library. */
const ALLOWED_SECTIONS = new Set(ALL_RULES.flatMap((r) => r.sections));
const FORBIDDEN = [
  /garantert/i,
  /du vinner/i,
  /advokat/i,
  /søksmål/i,
  /saksøk/i,
  /rettssak/i,
  /domstol/i,
  /inkasso/i,
];
const MAX_WORDS = 180;

type Scenario = { label: string; deadline: DeadlineResult; complaintSentAt: string };

/** Different legal situations: presumption on/off, 2/5 years, uncertain, old rules. */
function scenarios(category: CategoryId): Scenario[] {
  return [
    {
      label: 'recent',
      deadline: computeDeadline({ purchaseDate: '2025-08-15', category }, TODAY),
      complaintSentAt: '2026-11-20',
    },
    {
      label: 'old rules, after presumption',
      deadline: computeDeadline({ purchaseDate: '2023-11-28', category }, TODAY),
      complaintSentAt: '2025-06-01',
    },
    {
      label: 'past two years',
      deadline: computeDeadline({ purchaseDate: '2023-06-01', category }, TODAY),
      complaintSentAt: '2026-11-01',
    },
  ];
}

const PRONOUNS: Pronoun[] = ['den', 'det', 'de'];
const REMEDIES: Remedy[] = ['repair', 'replacement'];

function* contexts(): Generator<LetterContext> {
  for (const category of CATEGORY_IDS) {
    for (const s of scenarios(category)) {
      for (const problem of getProblems(category)) {
        for (const pronoun of PRONOUNS) {
          for (const remedy of REMEDIES) {
            for (const filled of [true, false]) {
              yield {
                productName: 'Testvare 123',
                storeName: filled ? 'Elkjøp' : null,
                purchaseDate: filled ? s.deadline.startDate : null,
                orderNumber: filled ? '12345' : null,
                userName: filled ? 'Kari Nordmann' : null,
                pronoun,
                remedy,
                problem,
                deadline: s.deadline,
                complaintSentAt: s.complaintSentAt,
                followUpRemedy: filled ? 'cancellation' : null,
                ruleIds: ['R01', 'R03', 'R04', 'R05', 'R09', 'R12'],
                today: TODAY,
              };
            }
          }
        }
      }
    }
  }
}

function allLetters(): { letter: Letter; ctx: LetterContext }[] {
  const out: { letter: Letter; ctx: LetterContext }[] = [];
  for (const ctx of contexts()) {
    out.push({ letter: firstComplaintLetter(ctx), ctx });
    out.push({ letter: reminderLetter(ctx), ctx });
    out.push({ letter: forbrukertilsynetLetter(ctx), ctx });
    for (const t of Object.values(REPLY_TEMPLATES)) out.push({ letter: t.build(ctx), ctx });
  }
  return out;
}

const LETTERS = allLetters();

describe('all templates × all combinations', () => {
  it('generates many letters', () => {
    expect(LETTERS.length).toBeGreaterThan(5000);
  });

  it('only cites § from the rules the letter used, and from the allowed list', () => {
    for (const { letter } of LETTERS) {
      const used = new Set(letter.ruleIds.flatMap((id) => getRule(id).sections));
      for (const s of extractSections(letter.body)) {
        expect(ALLOWED_SECTIONS.has(s), `${letter.templateId}: § ${s}`).toBe(true);
        expect(used.has(s), `${letter.templateId}: § ${s} not from its rules`).toBe(true);
      }
    }
  });

  it('never uses forbidden words', () => {
    for (const { letter } of LETTERS) {
      for (const re of FORBIDDEN) {
        expect(re.test(letter.body), `${letter.templateId}: ${re}`).toBe(false);
        expect(re.test(letter.subject), `${letter.templateId} subject: ${re}`).toBe(false);
      }
    }
  });

  it(`is at most ${MAX_WORDS} words`, () => {
    let longest = 0;
    for (const { letter } of LETTERS) {
      const words = countWords(letter.body);
      longest = Math.max(longest, words);
      expect(words, letter.templateId).toBeLessThanOrEqual(MAX_WORDS);
    }
    expect(longest).toBeGreaterThan(50);
  });

  it('letters to the store end with a 14-day deadline for a written answer', () => {
    for (const { letter } of LETTERS) {
      // The Forbrukertilsynet text goes in their form, not to the store.
      if (letter.templateId === 'forbrukertilsynet') continue;
      expect(letter.body, letter.templateId).toContain('skriftlig svar innen 14 dager');
    }
  });

  it('has no unfilled {tokens} and no "undefined"/"null"', () => {
    for (const { letter } of LETTERS) {
      expect(letter.body).not.toMatch(/\{\w+\}|undefined|null|NaN/);
    }
  });

  it('uses placeholders when information is missing', () => {
    const missing = LETTERS.filter(({ ctx }) => !ctx.orderNumber);
    for (const { letter } of missing) {
      expect(letter.body).toContain('[ORDRENUMMER]');
      if (letter.templateId !== 'forbrukertilsynet') expect(letter.body).toContain('[DITT NAVN]');
    }
  });

  it('uses [BESKRIV FEILEN] when "Annet" is chosen', () => {
    const other = LETTERS.find(
      ({ ctx, letter }) => ctx.problem?.id === 'other' && letter.templateId === 'first_complaint',
    );
    expect(other?.letter.body).toContain('[BESKRIV FEILEN]');
  });
});

describe('first complaint', () => {
  const deadline = computeDeadline({ purchaseDate: '2025-08-15', category: 'shoes' }, TODAY);
  const base: LetterContext = {
    productName: 'Løpesko',
    storeName: 'Intersport',
    purchaseDate: '2025-08-15',
    pronoun: 'de',
    problem: getProblems('shoes')[0],
    remedy: 'replacement',
    deadline,
    today: TODAY,
  };

  it('inflects by pronoun: "De har en feil" for shoes', () => {
    const l = firstComplaintLetter(base);
    expect(l.body).toContain('De har en feil: sålen har løsnet ved vanlig bruk.');
    expect(l.body).toContain('Hei Intersport,');
    expect(l.body).toContain('15.08.2025');
    expect(l.body).toContain('Jeg krever å få en ny vare, jf. forbrukerkjøpsloven § 29.');
    expect(l.subject).toBe('Reklamasjon på Løpesko');
  });

  it('"Den har en feil" for one thing', () => {
    expect(firstComplaintLetter({ ...base, pronoun: 'den' }).body).toContain('Den har en feil');
  });

  it('cites R03 while the presumption is active, and not after', () => {
    expect(firstComplaintLetter(base).ruleIds).toEqual(['R01', 'R03', 'R04', 'R05']);
    const old = computeDeadline({ purchaseDate: '2023-11-28', category: 'tv' }, TODAY);
    const l = firstComplaintLetter({ ...base, deadline: old, purchaseDate: '2023-11-28' });
    expect(l.ruleIds).toEqual(['R01', 'R04', 'R05']);
    expect(l.body).toContain('fem år');
  });
});

describe('suggestReply', () => {
  const ctxFor = (deadline: DeadlineResult): LetterContext => ({
    productName: 'Testvare',
    pronoun: 'den',
    remedy: 'repair',
    deadline,
    complaintSentAt: '2026-12-01',
    today: TODAY,
  });
  const recent = computeDeadline({ purchaseDate: '2025-08-15', category: 'computer' }, TODAY);
  const old = computeDeadline({ purchaseDate: '2023-11-28', category: 'tv' }, TODAY);
  const expired = computeDeadline({ purchaseDate: '2022-01-10', category: 'shoes' }, TODAY);

  it('does not write a counter-letter when the store is probably right', () => {
    const a = assessReply({
      reasonCodes: ['warranty_expired'],
      deadline: expired,
      complainedAt: '2026-12-01',
    });
    const s = suggestReply(a, ctxFor(expired));
    expect(s.kind).toBe('explanation');
  });

  it('returns no letter when accepted', () => {
    const a = assessReply({
      reasonCodes: ['accepted'],
      deadline: recent,
      complainedAt: '2026-12-01',
    });
    expect(suggestReply(a, ctxFor(recent)).kind).toBe('none');
  });

  it('reply letters only cite rules the assessment selected', () => {
    for (const deadline of [recent, old, expired]) {
      for (const code of REASON_CODES) {
        for (const feeAgreed of [null, false]) {
          const a = assessReply({
            reasonCodes: [code],
            deadline,
            complainedAt: '2026-12-01',
            feeAgreed,
          });
          const s = suggestReply(a, ctxFor(deadline));
          if (s.kind !== 'letter') continue;
          for (const id of s.letter.ruleIds) {
            expect(a.ruleIds as RuleId[], `${code}: ${id}`).toContain(id);
          }
        }
      }
    }
  });

  it('moisture reply asks for documentation and cites § 18 when presumption is active', () => {
    const a = assessReply({
      reasonCodes: ['moisture_or_user_damage'],
      deadline: recent,
      complainedAt: '2026-12-01',
    });
    const s = suggestReply(a, ctxFor(recent));
    expect(s.kind).toBe('letter');
    if (s.kind === 'letter') {
      expect(s.letter.body).toContain('§ 18 annet ledd');
      expect(s.letter.body).toContain('tekniske rapporten');
    }
  });
});
