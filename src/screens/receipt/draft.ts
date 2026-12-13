import { toIsoDate } from '../../rules/deadline';
import type { CategoryId } from '../../rules/categories';
import type { Pronoun } from '../../rules/types';
import { parseNok } from '../../lib/format';
import type { PurchaseInput, ReceiptInput } from '../../db/repo';

export type ItemDraft = {
  key: string;
  id?: number;
  name: string;
  price: string;
  category: CategoryId;
  /** True once the user has picked a category, so we stop auto-suggesting. */
  categoryTouched: boolean;
  pronoun: Pronoun;
  pronounTouched: boolean;
};

export type ReceiptDraft = {
  storeName: string;
  purchaseDate: string;
  deliveryDate: string;
  orderNumber: string;
  storeOrgNumber: string;
};

export type DraftErrors = Partial<Record<string, string>>;

let nextKey = 0;
export function newItemDraft(partial: Partial<ItemDraft> = {}): ItemDraft {
  return {
    key: `item-${nextKey++}`,
    name: '',
    price: '',
    category: 'other',
    categoryTouched: false,
    pronoun: 'den',
    pronounTouched: false,
    ...partial,
  };
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateDraft(
  receipt: ReceiptDraft,
  items: ItemDraft[],
  today: Date = new Date(),
): DraftErrors {
  const errors: DraftErrors = {};
  const todayIso = toIsoDate(today);
  if (!receipt.storeName.trim()) errors.storeName = 'Skriv hvilken butikk du kjøpte varen hos.';
  if (!receipt.purchaseDate) errors.purchaseDate = 'Velg kjøpsdato.';
  else if (!ISO_RE.test(receipt.purchaseDate)) errors.purchaseDate = 'Datoen er ugyldig.';
  else if (receipt.purchaseDate > todayIso)
    errors.purchaseDate = 'Kjøpsdatoen kan ikke være i fremtiden.';

  if (receipt.deliveryDate) {
    if (!ISO_RE.test(receipt.deliveryDate)) errors.deliveryDate = 'Datoen er ugyldig.';
    else if (receipt.purchaseDate && receipt.deliveryDate < receipt.purchaseDate)
      errors.deliveryDate = 'Leveringsdatoen kan ikke være før kjøpsdatoen.';
    else if (receipt.deliveryDate > todayIso)
      errors.deliveryDate = 'Legg inn leveringsdatoen når du har fått varen.';
  }

  const org = receipt.storeOrgNumber.replace(/\s/g, '');
  if (org && !/^\d{9}$/.test(org)) errors.storeOrgNumber = 'Org.nr. har 9 siffer.';

  items.forEach((item, i) => {
    if (!item.name.trim()) errors[`items.${i}.name`] = 'Skriv hva varen heter.';
    if (item.price.trim() && parseNok(item.price) === null)
      errors[`items.${i}.price`] = 'Skriv prisen som et tall, f.eks. 1499 eller 1 499,90.';
  });
  return errors;
}

export function draftToInput(
  receipt: ReceiptDraft,
  items: ItemDraft[],
): { receipt: ReceiptInput; items: PurchaseInput[] } {
  const purchases: PurchaseInput[] = items.map((item) => ({
    ...(item.id !== undefined ? { id: item.id } : {}),
    name: item.name.trim(),
    price: item.price.trim() ? parseNok(item.price) : null,
    category: item.category,
    pronoun: item.pronoun,
  }));
  const prices = purchases.map((p) => p.price);
  const total = prices.every((p) => p !== null)
    ? prices.reduce<number>((sum, p) => sum + (p ?? 0), 0)
    : null;
  return {
    receipt: {
      storeName: receipt.storeName.trim(),
      purchaseDate: receipt.purchaseDate,
      deliveryDate: receipt.deliveryDate || null,
      orderNumber: receipt.orderNumber.trim() || null,
      storeOrgNumber: receipt.storeOrgNumber.replace(/\s/g, '') || null,
      total,
    },
    items: purchases,
  };
}
