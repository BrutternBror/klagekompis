import { computeDeadline } from '../deadline';
import { getProblems } from '../problems';
import { firstComplaintLetter } from './firstComplaint';
import { fillUserDetails } from './fill';
import { findPlaceholders } from '../../lib/share';

const TODAY = new Date(2026, 11, 12);
const deadline = computeDeadline(
  { purchaseDate: '2025-08-15', deliveryDate: null, category: 'shoes', price: 1200 },
  TODAY,
);
const other = getProblems('shoes').find((p) => p.id === 'other')!;

function letter(orderNumber: string | null) {
  return firstComplaintLetter({
    productName: 'Løpesko',
    storeName: 'XXL',
    purchaseDate: '2025-08-15',
    orderNumber,
    pronoun: 'de',
    problem: other,
    remedy: 'replacement',
    deadline,
    today: TODAY,
  }).body;
}

describe('fillUserDetails', () => {
  it('fills date, description and name, and leaves nothing behind', () => {
    const text = fillUserDetails(letter('A123'), {
      discoveredAt: '2026-12-01',
      problemDescription: 'Snøret er revnet.',
      name: 'Kari Nordmann',
    });
    expect(text).toContain('De har en feil: snøret er revnet. Jeg oppdaget feilen 01.12.2026.');
    expect(text).toContain('(ordrenr. A123)');
    expect(text).toMatch(/Kari Nordmann$/);
    expect(findPlaceholders(text)).toEqual([]);
  });

  it('drops a missing order number instead of showing a placeholder', () => {
    const text = fillUserDetails(letter(null), {});
    expect(text).toContain('hos dere 15.08.2025. De har en feil');
    expect(text).not.toContain('ORDRENUMMER');
  });

  it('keeps placeholders the user has not filled in, so they can be spotted', () => {
    expect(findPlaceholders(fillUserDetails(letter(null), { problemDescription: '  ' }))).toEqual([
      '[BESKRIV FEILEN]',
      '[DATO]',
      '[DITT NAVN]',
    ]);
  });
});
