import { parseReceipt } from '../../parsers/receiptParser';
import { formatPriceInput, parsedToDraft } from './fromParsed';

const TODAY = new Date('2026-12-12T12:00:00');

describe('parsedToDraft', () => {
  it('formats prices for the input field', () => {
    expect(formatPriceInput(14990)).toBe('14990');
    expect(formatPriceInput(89.9)).toBe('89,90');
  });

  it('fills the form from a clear receipt and only uses picked lines', () => {
    const parsed = parseReceipt(
      'ELKJØP\nOrg.nr 952 601 814\nKvitt.nr: 4471-2208\n15.08.2025\nMacBook Air 14 990,00\nAdapter 299,00\nSum 15 289,00',
      TODAY,
    );
    const draft = parsedToDraft(parsed, [0], TODAY);
    expect(draft.receipt).toMatchObject({
      storeName: 'Elkjøp',
      purchaseDate: '2025-08-15',
      orderNumber: '4471-2208',
      storeOrgNumber: '952601814',
    });
    expect(draft.items).toHaveLength(1);
    expect(draft.items[0]).toMatchObject({
      name: 'MacBook Air',
      price: '14990',
      category: 'computer',
    });
    expect(draft.uncertain.size).toBe(0);
  });

  it('flags missing and uncertain fields, and falls back to today and one empty item', () => {
    const parsed = parseReceipt('noe uleselig tekst', TODAY);
    const draft = parsedToDraft(parsed, [], TODAY);
    expect(draft.receipt.purchaseDate).toBe('2026-12-12');
    expect(draft.items).toHaveLength(1);
    expect([...draft.uncertain].sort()).toEqual(['items.0.name', 'purchaseDate', 'storeName']);
  });
});
