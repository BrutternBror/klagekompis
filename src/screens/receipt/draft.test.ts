import { draftToInput, newItemDraft, validateDraft, type ReceiptDraft } from './draft';

const today = new Date('2026-12-12T12:00:00');
const receipt: ReceiptDraft = {
  storeName: 'Elkjøp',
  purchaseDate: '2026-11-01',
  deliveryDate: '',
  orderNumber: '',
  storeOrgNumber: '',
};
const item = newItemDraft({ name: 'TV', price: '8 990', category: 'tv' });

describe('validateDraft', () => {
  it('accepts a valid receipt', () => {
    expect(validateDraft(receipt, [item], today)).toEqual({});
  });

  it('requires store, date and item name', () => {
    const errors = validateDraft(
      { ...receipt, storeName: ' ', purchaseDate: '' },
      [newItemDraft()],
      today,
    );
    expect(Object.keys(errors).sort()).toEqual(['items.0.name', 'purchaseDate', 'storeName']);
  });

  it('rejects future dates and delivery before purchase', () => {
    expect(
      validateDraft({ ...receipt, purchaseDate: '2027-01-01' }, [item], today).purchaseDate,
    ).toMatch(/fremtiden/);
    expect(
      validateDraft({ ...receipt, deliveryDate: '2026-10-01' }, [item], today).deliveryDate,
    ).toMatch(/før/);
  });

  it('checks price and org number', () => {
    const errors = validateDraft(
      { ...receipt, storeOrgNumber: '123' },
      [newItemDraft({ name: 'x', price: 'gratis' })],
      today,
    );
    expect(errors['items.0.price']).toBeDefined();
    expect(errors.storeOrgNumber).toBeDefined();
  });
});

describe('draftToInput', () => {
  it('converts and sums the total', () => {
    const out = draftToInput({ ...receipt, storeOrgNumber: '123 456 789' }, [
      item,
      newItemDraft({ name: ' Kabel ', price: '199,50', category: 'accessories' }),
    ]);
    expect(out.receipt).toMatchObject({
      total: 9189.5,
      deliveryDate: null,
      storeOrgNumber: '123456789',
    });
    expect(out.items[1]).toMatchObject({ name: 'Kabel', price: 199.5 });
  });

  it('has no total when a price is missing', () => {
    expect(draftToInput(receipt, [newItemDraft({ name: 'x' })]).receipt.total).toBeNull();
  });
});
