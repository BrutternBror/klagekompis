import { suggestCategory } from '../../rules/categoryKeywords';
import { toIsoDate } from '../../rules/deadline';
import type { ParsedReceipt } from '../../parsers/types';
import { newItemDraft, type ItemDraft, type ReceiptDraft } from './draft';

/** 1499 → "1499", 89.9 → "89,90" (the format the price field expects). */
export function formatPriceInput(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace('.', ',');
}

export type ReviewDraft = {
  receipt: ReceiptDraft;
  items: ItemDraft[];
  /** Field names (as in DraftErrors) the user should check: low confidence or not found. */
  uncertain: Set<string>;
};

/** Turns what OCR found into a form draft. Only the item lines the user picked become items. */
export function parsedToDraft(
  parsed: ParsedReceipt,
  pickedItems: number[],
  today: Date = new Date(),
): ReviewDraft {
  const uncertain = new Set<string>();
  const mark = (name: string, field: { value: unknown; confidence: string }) => {
    if (field.value === null || field.confidence === 'low') uncertain.add(name);
  };
  mark('storeName', parsed.storeName);
  mark('purchaseDate', parsed.purchaseDate);
  // Optional fields: only flag what was found but is uncertain, not what is missing.
  if (parsed.orderNumber.value !== null) mark('orderNumber', parsed.orderNumber);
  if (parsed.storeOrgNumber.value !== null) mark('storeOrgNumber', parsed.storeOrgNumber);

  const lines = pickedItems
    .map((i) => parsed.items[i])
    .filter((x): x is NonNullable<typeof x> => x !== undefined);
  const items = lines.map((line, i) => {
    const suggestion = suggestCategory(line.name);
    if (line.confidence === 'low') {
      uncertain.add(`items.${i}.name`);
      uncertain.add(`items.${i}.price`);
    }
    return newItemDraft({
      name: line.name,
      price: formatPriceInput(line.price),
      category: suggestion.category,
      pronoun: suggestion.pronoun,
    });
  });
  if (items.length === 0) {
    items.push(newItemDraft());
    uncertain.add('items.0.name');
  }

  return {
    receipt: {
      storeName: parsed.storeName.value ?? '',
      purchaseDate: parsed.purchaseDate.value ?? toIsoDate(today),
      deliveryDate: '',
      orderNumber: parsed.orderNumber.value ?? '',
      storeOrgNumber: parsed.storeOrgNumber.value ?? '',
    },
    items,
    uncertain,
  };
}
