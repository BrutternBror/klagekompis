import { buildReadingReport, listCorrections, REPORT_TEXT_MAX, snapshot } from './report';

const read = snapshot(
  {
    storeName: 'bien ten ert',
    purchaseDate: '2026-12-12',
    orderNumber: null,
    storeOrgNumber: '981920775',
  },
  [{ name: 'Ammanlt G1Ls5', price: 424, category: 'other' }],
);

describe('listCorrections', () => {
  it('lists nothing when the user changed nothing', () => {
    expect(listCorrections(read, read)).toEqual([]);
  });

  it('lists each corrected field in plain Norwegian', () => {
    const saved = snapshot(
      {
        storeName: 'Scandinavian Photo',
        purchaseDate: '2026-08-21',
        orderNumber: '517ADAC6',
        storeOrgNumber: '981920775',
      },
      [{ name: 'Peak Design Leash', price: 429, category: 'accessories' }],
    );
    const list = listCorrections(read, saved);
    expect(list).toEqual([
      'Butikk: «bien ten ert» → «Scandinavian Photo»',
      'Kjøpsdato: 12.12.2026 → 21.08.2026',
      'Ordrenummer: (tomt) → «517ADAC6»',
      'Vare, navn: «Ammanlt G1Ls5» → «Peak Design Leash»',
      'Vare, pris: 424 kr → 429 kr',
      expect.stringMatching(/^Vare, type vare: .+ → .+$/),
    ]);
  });

  it('ignores spaces around values', () => {
    const saved = snapshot({ ...read, storeName: ' bien ten ert ' }, read.items);
    expect(listCorrections(read, saved)).toEqual([]);
  });

  it('numbers items and reports added and removed ones', () => {
    const two = snapshot(read, [
      { name: 'A', price: 10, category: 'other' },
      { name: 'B', price: 20, category: 'other' },
    ]);
    const one = snapshot(read, [{ name: 'A', price: 10, category: 'other' }]);
    expect(listCorrections(two, one)).toEqual(['Vare 2: fjernet «B»']);
    expect(listCorrections(one, two)).toEqual(['Vare 2: lagt til «B»']);
  });
});

describe('buildReadingReport', () => {
  it('has the corrections and the text the app read', () => {
    const report = buildReadingReport({
      rawText: 'POLWER\nORG NR 977 047 838\n',
      corrections: ['Butikk: «POLWER» → «Power»'],
      date: new Date('2026-12-13T10:00:00Z'),
    });
    expect(report).toContain('Dato: 2026-12-13');
    expect(report).toContain('- Butikk: «POLWER» → «Power»');
    expect(report).toContain('POLWER\nORG NR 977 047 838\n---');
  });

  it('cuts very long text', () => {
    const report = buildReadingReport({
      rawText: 'x'.repeat(REPORT_TEXT_MAX + 500),
      corrections: [],
    });
    expect(report).toContain('[…]');
    expect(report.length).toBeLessThan(REPORT_TEXT_MAX + 300);
  });
});
