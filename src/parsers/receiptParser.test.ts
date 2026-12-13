import { isValidOrgNumber, parseReceipt } from './receiptParser';

const TODAY = new Date('2026-12-12T12:00:00');

type Expected = {
  storeName: string | null;
  storeOrgNumber: string | null;
  purchaseDate: string | null;
  orderNumber: string | null;
  total: number | null;
  items: { name: string; price: number }[];
};

const texts = import.meta.glob('../../tests/fixtures/receipts/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const expectations = import.meta.glob('../../tests/fixtures/receipts/*.json', {
  import: 'default',
  eager: true,
}) as Record<string, Expected>;

const fixtures = Object.entries(texts).map(([path, text]) => {
  const expected = expectations[path.replace(/\.txt$/, '.json')];
  if (!expected) throw new Error(`Missing expected result for ${path}`);
  return { name: path.split('/').pop()!, text, expected };
});

const fold = (s: string) => s.toLowerCase().replace(/\s+/g, ' ');

/** Scores one receipt: each field and each expected item counts 1; extra items count as errors. */
function score(text: string, expected: Expected) {
  const r = parseReceipt(text, TODAY);
  const results: { field: string; ok: boolean; got: unknown; want: unknown }[] = [];
  const check = (f: string, got: unknown, want: unknown) =>
    results.push({ field: f, ok: got === want, got, want });
  check('storeName', r.storeName.value, expected.storeName);
  check('storeOrgNumber', r.storeOrgNumber.value, expected.storeOrgNumber);
  check('purchaseDate', r.purchaseDate.value, expected.purchaseDate);
  check('orderNumber', r.orderNumber.value, expected.orderNumber);
  check('total', r.total.value, expected.total);
  const unmatched = [...r.items];
  for (const want of expected.items) {
    const i = unmatched.findIndex(
      (it) => it.price === want.price && fold(it.name).includes(fold(want.name)),
    );
    results.push({
      field: `item:${want.name}`,
      ok: i >= 0,
      got: i >= 0 ? unmatched[i] : null,
      want,
    });
    if (i >= 0) unmatched.splice(i, 1);
  }
  for (const extra of unmatched)
    results.push({ field: 'extra item', ok: false, got: extra, want: null });
  return results;
}

describe('receiptParser on the fixture set', () => {
  it('has at least 15 fixtures', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(15);
  });

  it('gets at least 90 % of fields right', () => {
    let correct = 0;
    let total = 0;
    const failures: string[] = [];
    for (const f of fixtures) {
      for (const r of score(f.text, f.expected)) {
        total++;
        if (r.ok) correct++;
        else
          failures.push(
            `${f.name} ${r.field}: got ${JSON.stringify(r.got)}, want ${JSON.stringify(r.want)}`,
          );
      }
    }
    const accuracy = correct / total;
    console.info(`receiptParser: ${correct}/${total} = ${(accuracy * 100).toFixed(1)} %`);
    if (failures.length) console.info(failures.join('\n'));
    expect(accuracy).toBeGreaterThanOrEqual(0.9);
  });
});

describe('receiptParser details', () => {
  it('validates org numbers with mod 11', () => {
    expect(isValidOrgNumber('952601814')).toBe(true);
    expect(isValidOrgNumber('952601815')).toBe(false);
    expect(isValidOrgNumber('12345')).toBe(false);
  });

  it('never picks a future date', () => {
    const r = parseReceipt('Butikk\n01.01.2030\n12.12.2026\nVare 10,00', TODAY);
    expect(r.purchaseDate.value).toBe('2026-12-12');
  });

  it('marks fields with OCR fixes as low confidence', () => {
    const r = parseReceipt('Biltema\nDato: 12.O3.2025\nVare 10,00', TODAY);
    expect(r.purchaseDate).toEqual({ value: '2025-03-12', confidence: 'low' });
  });

  it('returns empty fields for text without receipt content', () => {
    const r = parseReceipt('', TODAY);
    expect(r.storeName.value).toBeNull();
    expect(r.items).toEqual([]);
    expect(r.total.value).toBeNull();
  });

  it('excludes discounts, bags, deposits and payment lines', () => {
    const r = parseReceipt(
      'Butikk\nTV 1 000,00\nRabatt -100,00\nPose 2,00\nPant 3,00\nVipps 905,00\nSum 905,00',
      TODAY,
    );
    expect(r.items.map((i) => i.name)).toEqual(['TV']);
  });
});

describe('receiptParser OCR quirks', () => {
  it('reads a slashed zero next to digits as 0, but keeps ø in words', () => {
    const r = parseReceipt('Butikk\nBatterier AA 1Ø-pk 89,90\nSkjøteledning 199,90', TODAY);
    expect(r.items.map((i) => i.name)).toEqual(['Batterier AA 10-pk', 'Skjøteledning']);
  });
});

describe('receiptParser on photos of real receipts', () => {
  it('reads English month-first dates', () => {
    expect(parseReceipt('Butikk\nTime: Aug 21, 2026 13:51', TODAY).purchaseDate.value).toBe(
      '2026-08-21',
    );
    expect(parseReceipt('Butikk\nDate: March 3 2025', TODAY).purchaseDate.value).toBe('2025-03-03');
  });

  it('skips payment lines but keeps items that merely contain a payment word', () => {
    const r = parseReceipt(
      'Butikk\nSD-kort 64GB 199,00\nCard 199,00 NOK\nBetalt med Vipps 199,00\nVisa ****1234 199,00',
      TODAY,
    );
    expect(r.items.map((i) => i.name)).toEqual(['SD-kort 64GB']);
  });

  it('does not read a phone number as a price', () => {
    const r = parseReceipt('Butikk\nTel: 21 65 98 40\nHammer 600g 249 00', TODAY);
    expect(r.items.map((i) => [i.name, i.price])).toEqual([['Hammer 600g', 249]]);
  });

  it('removes article numbers, quantities and VAT rates from item names', () => {
    const r = parseReceipt('Butikk\n1 1035602 - Peak Design Leash 25% 429,00', TODAY);
    expect(r.items[0]?.name).toBe('Peak Design Leash');
  });

  it('repairs a stray letter in the org number only if the check digit then fits', () => {
    expect(parseReceipt('ORG NR 98B1 920 775 VAT', TODAY).storeOrgNumber).toEqual({
      value: '981920775',
      confidence: 'low',
    });
    // A later, exactly read number wins over a repaired one.
    const r = parseReceipt('ORG NR 98B1 920 775\nOrg. nr. 981 920 775', TODAY);
    expect(r.storeOrgNumber).toEqual({ value: '981920775', confidence: 'high' });
  });

  it('uses the company line when the store is unknown, fixing words from the logo', () => {
    const r = parseReceipt('Sales receipt\nFotohuset\nVare 10,00\nFot0huset Bergen AS', TODAY);
    expect(r.storeName).toEqual({ value: 'Fotohuset Bergen AS', confidence: 'low' });
  });

  it('reads order ids with symbols OCR uses for E', () => {
    expect(parseReceipt('Order ID: 894£DEB2', TODAY).orderNumber).toEqual({
      value: '894EDEB2',
      confidence: 'low',
    });
  });
});

describe('receiptParser on a two-column Power receipt', () => {
  it('reads prices with a VAT mark after them and drops the quantity column', () => {
    const r = parseReceipt(
      'POWER\nACER ANV15-52-5948 15,6" 15/16             1 11.999,00”\nKabel USB-C  2 49,00\'',
      TODAY,
    );
    expect(r.items.map((i) => [i.name, i.price])).toEqual([
      ['ACER ANV15-52-5948 15,6" 15/16', 11999],
      ['Kabel USB-C', 49],
    ]);
  });

  it('reads "8 990,00" in a price column as 8 990 kr, not quantity 8', () => {
    const r = parseReceipt('Butikk\niPhone 15            8 990,00', TODAY);
    expect(r.items.map((i) => [i.name, i.price])).toEqual([['iPhone 15', 8990]]);
  });

  it('keeps model numbers that are part of the name', () => {
    const r = parseReceipt('Butikk\niPhone 15 1 899,00\nNintendo Switch 2 3 990,00', TODAY);
    expect(r.items.map((i) => i.name)).toEqual(['iPhone 15', 'Nintendo Switch 2']);
  });

  it('skips credited (negative) lines', () => {
    const r = parseReceipt("POWER\nLENOVO LOQ 15IRX11            -1 -11.999,00'", TODAY);
    expect(r.items).toEqual([]);
  });
});

describe('receiptParser business buyers', () => {
  const fixture = (name: string) => texts[`../../tests/fixtures/receipts/${name}.txt`]!;

  it('flags a receipt with a second org number for the buyer', () => {
    const r = parseReceipt(fixture('20-ekte-foto-power-kolonner'), TODAY);
    expect(r.businessBuyer.detected).toBe(true);
    expect(r.businessBuyer.reason).toMatch(/to ulike organisasjonsnumre/);
    expect(r.storeOrgNumber.value).toBe('977047838');
  });

  it('does not flag the same org number printed twice, or a misread copy of it', () => {
    for (const name of ['18-ekte-foto-engelsk', '19-ekte-foto-uskarp', '01-elkjop-macbook']) {
      expect(parseReceipt(fixture(name), TODAY).businessBuyer.detected).toBe(false);
    }
  });

  it('flags business words, but not member numbers', () => {
    expect(parseReceipt('Butikk\nFakturamottaker: Firma AS', TODAY).businessBuyer.detected).toBe(
      true,
    );
    expect(parseReceipt('Butikk\nKundenr: 123456', TODAY).businessBuyer.detected).toBe(false);
  });

  it('no fixture except the Power one looks like a business purchase', () => {
    const flagged = fixtures.filter((f) => parseReceipt(f.text, TODAY).businessBuyer.detected);
    expect(flagged.map((f) => f.name)).toEqual(['20-ekte-foto-power-kolonner.txt']);
  });
});

describe('receiptParser org numbers read badly', () => {
  it.each([
    ['0rg.nr: 977 047 838', '977047838'],
    ['Drg nr 977047838', '977047838'],
    ['Ora.nr: 977 047 838 HVA', '977047838'],
    ['Foretaksregisteret 977 047 838', '977047838'],
    ['Åsveien 11  977 047 838', '977047838'],
  ])('%s → %s', (line, org) => {
    expect(parseReceipt(`POWER\n${line}`, TODAY).storeOrgNumber.value).toBe(org);
  });

  it('does not take spaced numbers without a label unless the check digit fits', () => {
    expect(parseReceipt('Butikk\nRef 123 456 789', TODAY).storeOrgNumber.value).toBeNull();
    expect(parseReceipt('Butikk\nTLF: 21 00 40 00', TODAY).storeOrgNumber.value).toBeNull();
  });
});

describe('receiptParser business buyer when an org number is misread', () => {
  const power = (storeOrgLine: string) =>
    [
      'POWER',
      'TLF: 21 00 40 00',
      storeOrgLine,
      'Salgskvittering',
      'Eksempel Bygg AS',
      'Dato....: 05.09.26',
      'Ordrenr.: X598476',
      'Org.nr..: 910433210',
      'ACER ANV15-52-5948 15,6"   1 11.999,00',
    ].join('\n');

  it('still warns when the store number is misread, and does not take the buyer number', () => {
    const r = parseReceipt(power('Org.nr: 977 O47 83B MVA'), TODAY);
    expect(r.businessBuyer.detected).toBe(true);
    expect(r.storeOrgNumber.value).not.toBe('910433210');
  });

  it('warns when both numbers are read correctly, and keeps the store number', () => {
    const r = parseReceipt(power('Org.nr: 977 047 838 MVA'), TODAY);
    expect(r.businessBuyer.detected).toBe(true);
    expect(r.storeOrgNumber.value).toBe('977047838');
  });

  it('does not warn when the store number is printed twice, once misread', () => {
    const r = parseReceipt(
      'POWER\nOrg.nr: 977 047 838 MVA\nTV 4 990,00\nForetaksregisteret NO 977 047 836 MVA',
      TODAY,
    );
    expect(r.businessBuyer.detected).toBe(false);
  });
});
