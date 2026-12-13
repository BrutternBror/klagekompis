import {
  computeDeadline,
  deadlineStatusAt,
  explainDeadline,
  explainPresumption,
  isPresumptionActiveAt,
} from './deadline';

const day = (iso: string) => new Date(`${iso}T12:00:00`);

describe('computeDeadline', () => {
  it('gives 5 years for a phone, counted from delivery', () => {
    const r = computeDeadline(
      { purchaseDate: '2025-08-10', deliveryDate: '2025-08-15', category: 'mobile' },
      day('2026-01-01'),
    );
    expect(r.years).toBe(5);
    expect(r.certainty).toBe('sikker');
    expect(r.deadline).toBe('2030-08-15');
    expect(r.longestDeadline).toBe('2030-08-15');
    expect(r.startDate).toBe('2025-08-15');
    expect(r.startDateIsPurchaseDate).toBe(false);
    expect(r.ruleIds).toEqual(['R01', 'R02', 'R03']);
  });

  it('uses purchase date when delivery date is missing, and says so', () => {
    const r = computeDeadline({ purchaseDate: '2025-01-20', category: 'shoes' }, day('2026-01-01'));
    expect(r.years).toBe(2);
    expect(r.certainty).toBe('trolig');
    expect(r.deadline).toBe('2027-01-20');
    expect(r.startDateIsPurchaseDate).toBe(true);
    expect(explainDeadline(r, 'shoes')).toContain('kjøpsdatoen');
  });

  it('is uncertain for "other": 2 years, maybe 5, longest used for reminders', () => {
    const r = computeDeadline({ purchaseDate: '2025-03-01', category: 'other' }, day('2025-06-01'));
    expect(r.years).toBe(2);
    expect(r.certainty).toBe('usikker');
    expect(r.deadline).toBe('2027-03-01');
    expect(r.longestDeadline).toBe('2030-03-01');
    expect(explainDeadline(r, 'other')).toContain('kanskje fem år');
  });

  describe('presumption (R03)', () => {
    it('is 2 years for purchases from 1.1.2024', () => {
      const r = computeDeadline({ purchaseDate: '2024-01-01', category: 'tv' }, day('2025-12-31'));
      expect(r.presumptionUntil).toBe('2026-01-01');
      expect(r.presumptionActive).toBe(true);
      expect(r.presumptionPeriod).toBe('to år');
    });

    it('is 6 months for purchases before 1.1.2024', () => {
      const r = computeDeadline({ purchaseDate: '2023-12-31', category: 'tv' }, day('2024-03-01'));
      expect(r.presumptionUntil).toBe('2024-06-30');
      expect(r.presumptionActive).toBe(true);
      expect(r.presumptionPeriod).toBe('seks måneder');
    });

    it('uses purchase date for the 2024 cut-off but counts from delivery', () => {
      const r = computeDeadline(
        { purchaseDate: '2023-12-20', deliveryDate: '2024-01-05', category: 'tv' },
        day('2024-03-01'),
      );
      expect(r.presumptionUntil).toBe('2024-07-05');
    });

    it('is inactive after the period', () => {
      const r = computeDeadline({ purchaseDate: '2023-11-28', category: 'tv' }, day('2026-12-12'));
      expect(r.presumptionActive).toBe(false);
      expect(explainPresumption(r).title).toBe('Du må sannsynliggjøre feilen');
    });

    it('is active on the last day and inactive the day after', () => {
      const r = computeDeadline(
        { purchaseDate: '2024-06-05', category: 'mobile' },
        day('2026-06-05'),
      );
      expect(r.presumptionActive).toBe(true);
      expect(isPresumptionActiveAt(r, '2026-06-06')).toBe(false);
      expect(explainPresumption(r).title).toBe('Butikken må bevise');
    });
  });

  it('handles leap day purchases', () => {
    const r = computeDeadline(
      { purchaseDate: '2024-02-29', category: 'clothing' },
      day('2024-03-01'),
    );
    expect(r.deadline).toBe('2026-02-28');
  });

  it('counts days left and expiry', () => {
    const r = computeDeadline({ purchaseDate: '2025-01-20', category: 'shoes' }, day('2026-12-11'));
    expect(r.daysLeft).toBe(40);
    expect(r.expired).toBe(false);
    const old = computeDeadline(
      { purchaseDate: '2020-01-01', category: 'shoes' },
      day('2026-01-01'),
    );
    expect(old.expired).toBe(true);
    expect(old.daysLeft).toBeLessThan(0);
  });

  describe('price as a supporting factor', () => {
    it('never makes a 2-year item "sikker" 5 years', () => {
      const r = computeDeadline(
        { purchaseDate: '2025-01-01', category: 'clothing', price: 12000 },
        day('2025-02-01'),
      );
      expect(r.years).toBe(2);
      expect(r.certainty).toBe('usikker');
      expect(r.longestDeadline).toBe('2030-01-01');
    });

    it('makes cheap "trolig" 5-year items uncertain', () => {
      const r = computeDeadline(
        { purchaseDate: '2025-01-01', category: 'headphones', price: 299 },
        day('2025-02-01'),
      );
      expect(r.certainty).toBe('usikker');
      expect(r.years).toBe(2);
    });

    it('does not affect "sikker" categories', () => {
      const r = computeDeadline(
        { purchaseDate: '2025-01-01', category: 'mobile', price: 500 },
        day('2025-02-01'),
      );
      expect(r.years).toBe(5);
      expect(r.certainty).toBe('sikker');
    });
  });

  it('rejects invalid dates', () => {
    expect(() => computeDeadline({ purchaseDate: '15.08.2025', category: 'tv' })).toThrow();
    expect(() => computeDeadline({ purchaseDate: '2025-13-40', category: 'tv' })).toThrow();
  });

  it('gives deadline status for a date', () => {
    const r = computeDeadline({ purchaseDate: '2022-01-01', category: 'other' }, day('2025-01-01'));
    expect(deadlineStatusAt(r, '2023-06-01')).toBe('within');
    expect(deadlineStatusAt(r, '2025-06-01')).toBe('only_if_five');
    expect(deadlineStatusAt(r, '2027-06-01')).toBe('outside');
  });
});
