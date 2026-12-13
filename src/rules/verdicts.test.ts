import { computeDeadline } from './deadline';
import { assessReply } from './verdicts';
import type { ReasonCode } from './types';

const day = (iso: string) => new Date(`${iso}T12:00:00`);
// PC bought 2025-08-15: 5 years, presumption until 2027-08-15.
const recentPc = computeDeadline(
  { purchaseDate: '2025-08-15', category: 'computer' },
  day('2026-12-12'),
);
// TV bought 2023-11-28: 5 years, presumption ended 2024-05-28.
const oldTv = computeDeadline({ purchaseDate: '2023-11-28', category: 'tv' }, day('2026-12-12'));
// Shoes bought 2022-01-10: 2 years, expired 2024-01-10.
const oldShoes = computeDeadline(
  { purchaseDate: '2022-01-10', category: 'shoes' },
  day('2026-12-12'),
);
// Unknown item bought 2023-06-01: 2 years, maybe 5.
const unknown = computeDeadline(
  { purchaseDate: '2023-06-01', category: 'other' },
  day('2026-12-12'),
);

const assess = (codes: ReasonCode[], deadline = recentPc, extra = {}) =>
  assessReply({ reasonCodes: codes, deadline, complainedAt: '2026-12-01', ...extra });

describe('assessReply (table 5.3)', () => {
  it('moisture: sterk while presumption is active', () => {
    const r = assess(['moisture_or_user_damage']);
    expect(r.level).toBe('sterk');
    expect(r.ruleIds).toEqual(['R03', 'R04', 'R05']);
  });

  it('moisture: delvis after presumption', () => {
    expect(assess(['moisture_or_user_damage'], oldTv).level).toBe('delvis');
  });

  it('refer to manufacturer: sterk', () => {
    const r = assess(['refer_to_manufacturer']);
    expect(r.level).toBe('sterk');
    expect(r.ruleIds).toEqual(['R07', 'R04', 'R05']);
  });

  it('warranty expired: sterk within deadline, trolig rett outside', () => {
    expect(assess(['warranty_expired'], oldTv).level).toBe('sterk');
    expect(assess(['warranty_expired'], oldShoes).level).toBe('butikken_trolig_rett');
    expect(assess(['warranty_expired'], unknown).level).toBe('usikker');
  });

  it('fee: delvis when unknown, sterk when not agreed, trolig rett when agreed', () => {
    expect(assess(['no_fault_found_fee']).level).toBe('delvis');
    expect(assess(['no_fault_found_fee'], recentPc, { feeAgreed: false }).level).toBe('sterk');
    expect(assess(['no_fault_found_fee'], recentPc, { feeAgreed: true }).level).toBe(
      'butikken_trolig_rett',
    );
    expect(assess(['no_fault_found_fee']).ruleIds).toEqual(['R09', 'R05']);
  });

  it('normal wear: delvis', () => {
    const r = assess(['normal_wear']);
    expect(r.level).toBe('delvis');
    expect(r.ruleIds).toEqual(['R10', 'R03']);
  });

  it('too late: sterk within, trolig rett outside', () => {
    expect(assess(['complaint_too_late']).level).toBe('sterk');
    expect(assess(['complaint_too_late'], oldShoes).level).toBe('butikken_trolig_rett');
  });

  it('offered repair instead of replacement: delvis', () => {
    expect(assess(['offered_repair_not_replacement']).level).toBe('delvis');
  });

  it('repair failed again: sterk with R06', () => {
    const r = assess(['repair_failed_again']);
    expect(r.level).toBe('sterk');
    expect(r.ruleIds).toEqual(['R06']);
  });

  it('accepted: no conflict', () => {
    expect(assess(['accepted']).level).toBe('ingen_konflikt');
  });

  it('other or nothing: usikker', () => {
    expect(assess(['other']).level).toBe('usikker');
    expect(assess([]).level).toBe('usikker');
  });

  it('uses the least favourable reason as primary', () => {
    const r = assess(['refer_to_manufacturer', 'normal_wear']);
    expect(r.level).toBe('delvis');
    expect(r.primary.reasonCode).toBe('normal_wear');
    expect(r.items).toHaveLength(2);
  });

  it('ignores "accepted" when there are other reasons', () => {
    const r = assess(['accepted', 'no_fault_found_fee']);
    expect(r.items.map((i) => i.reasonCode)).toEqual(['no_fault_found_fee']);
  });

  it('never promises outcomes', () => {
    const all: ReasonCode[] = [
      'moisture_or_user_damage',
      'refer_to_manufacturer',
      'warranty_expired',
      'no_fault_found_fee',
      'normal_wear',
      'complaint_too_late',
      'offered_repair_not_replacement',
      'repair_failed_again',
      'accepted',
      'other',
    ];
    for (const d of [recentPc, oldTv, oldShoes, unknown]) {
      for (const code of all) {
        const text = assess([code], d).primary.explanation.toLowerCase();
        expect(text).not.toMatch(/du får pengene|garantert|du vinner/);
      }
    }
  });
});
