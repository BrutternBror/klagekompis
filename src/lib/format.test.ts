import { computeDeadline } from '../rules/deadline';
import {
  deadlineLeftText,
  deadlineState,
  elapsedPercent,
  formatNok,
  parseNok,
  timeLeftText,
  yearsBadge,
  shortTimeLeft,
} from './format';

const day = (iso: string) => new Date(`${iso}T12:00:00`);

describe('formatNok / parseNok', () => {
  it('formats with space and kr', () => {
    expect(formatNok(14990)).toBe('14 990 kr');
    expect(formatNok(199.5)).toBe('199,50 kr');
  });

  it.each([
    ['14990', 14990],
    ['14 990', 14990],
    ['14 990,00', 14990],
    ['14.990,-', 14990],
    ['199,50 kr', 199.5],
    ['1.5', 1.5],
    ['', null],
    ['abc', null],
    ['12,345', null],
  ])('parses %s', (input, expected) => {
    expect(parseNok(input)).toBe(expected);
  });
});

describe('timeLeftText', () => {
  it.each([
    ['2030-08-15', '2026-12-12', '3 år og 8 mnd igjen'],
    ['2027-01-21', '2026-12-12', '40 dager igjen'],
    ['2026-12-13', '2026-12-12', '1 dag igjen'],
    ['2026-12-12', '2026-12-12', 'Siste dag i dag'],
    ['2026-12-01', '2026-12-12', 'Fristen gikk ut 01.12.2026'],
    ['2027-06-12', '2026-12-12', '6 mnd igjen'],
    ['2028-12-12', '2026-12-12', '2 år igjen'],
  ])('%s from %s → %s', (deadline, today, expected) => {
    expect(timeLeftText(deadline, day(today))).toBe(expected);
  });
});

describe('deadline display', () => {
  it('marks soon and adds a nudge', () => {
    const d = computeDeadline({ purchaseDate: '2025-01-20', category: 'shoes' }, day('2026-12-11'));
    expect(deadlineState(d, day('2026-12-11'))).toBe('soon');
    expect(deadlineLeftText(d, day('2026-12-11'))).toBe(
      '40 dager igjen – klag nå hvis noe er galt',
    );
    expect(yearsBadge(d)).toBe('2 år');
  });

  it('shows uncertain items as 2–5 år and "minst"', () => {
    const d = computeDeadline({ purchaseDate: '2025-01-01', category: 'other' }, day('2025-06-01'));
    expect(yearsBadge(d)).toBe('2–5 år');
    expect(deadlineLeftText(d, day('2025-06-01'))).toMatch(/^Minst 1 år og \d+ mnd igjen$/);
    expect(deadlineLeftText(d, day('2027-06-01'))).toBe('To år er gått. Kanskje til 01.01.2030');
    expect(deadlineState(d, day('2027-06-01'))).toBe('ok');
  });

  it('is expired after the longest deadline', () => {
    const d = computeDeadline({ purchaseDate: '2020-01-01', category: 'shoes' }, day('2026-01-01'));
    expect(deadlineState(d, day('2026-01-01'))).toBe('expired');
  });

  it('computes elapsed percent', () => {
    const d = computeDeadline({ purchaseDate: '2025-01-01', category: 'shoes' }, day('2026-01-01'));
    expect(elapsedPercent(d, day('2026-01-01'))).toBe(50);
    expect(elapsedPercent(d, day('2030-01-01'))).toBe(100);
    expect(elapsedPercent(d, day('2024-01-01'))).toBe(0);
  });
});

describe('shortTimeLeft', () => {
  const at = (iso: string) => new Date(`${iso}T12:00:00`);
  const d = (deadline: string, longest = deadline, certainty: 'sikker' | 'usikker' = 'sikker') =>
    ({ deadline, longestDeadline: longest, certainty }) as Parameters<typeof shortTimeLeft>[0];

  it('shows years and months, days near the end, and expired', () => {
    expect(shortTimeLeft(d('2031-09-05'), at('2026-12-13'))).toEqual({
      value: '4 år 8 mnd',
      hint: 'igjen',
    });
    expect(shortTimeLeft(d('2027-02-10'), at('2026-12-13'))).toEqual({
      value: '59 dager',
      hint: 'igjen',
    });
    expect(shortTimeLeft(d('2026-12-13'), at('2026-12-13'))).toEqual({
      value: 'Siste dag',
      hint: 'i dag',
    });
    expect(shortTimeLeft(d('2026-01-01'), at('2026-12-13'))).toEqual({
      value: 'Utløpt',
      hint: '01.01.2026',
    });
  });

  it('says "minst" when the deadline may be five years', () => {
    expect(shortTimeLeft(d('2028-06-01', '2031-06-01', 'usikker'), at('2026-12-13')).hint).toBe(
      'minst',
    );
  });
});
