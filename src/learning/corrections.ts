import { db as defaultDb, type KlagekompisDb, type LearnedItem, type LearnedStore } from '../db/db';
import type { PurchaseInput } from '../db/repo';
import {
  normalizeProductName,
  suggestCategory,
  type CategorySuggestion,
} from '../rules/categoryKeywords';

/**
 * Corrections remembered on this phone only. Nothing here leaves the device: when the user
 * changes a category or a misread store name, the next receipt with the same text gets the
 * corrected value.
 */
export type Learned = {
  items: ReadonlyMap<string, LearnedItem>;
  stores: ReadonlyMap<string, LearnedStore>;
};

export const EMPTY_LEARNED: Learned = { items: new Map(), stores: new Map() };

/** "PEAK DESIGN Leash!" and "peak design leash" are the same item. */
export const learningKey = (text: string): string => normalizeProductName(text);

export type LearnedSuggestion = CategorySuggestion & { learned: boolean };

/** The category the user chose before for this name, or else the keyword suggestion. */
export function suggestWithLearning(name: string, learned: Learned): LearnedSuggestion {
  const hit = learned.items.get(learningKey(name));
  if (hit)
    return { category: hit.category, pronoun: hit.pronoun, matchedKeyword: null, learned: true };
  return { ...suggestCategory(name), learned: false };
}

/** The store name the user corrected this OCR text to before, if any. */
export function learnedStoreName(read: string | null, learned: Learned): string | null {
  if (!read) return null;
  return learned.stores.get(learningKey(read))?.storeName ?? null;
}

export async function loadLearned(database: KlagekompisDb = defaultDb): Promise<Learned> {
  const [items, stores] = await Promise.all([
    database.learnedItems.toArray(),
    database.learnedStores.toArray(),
  ]);
  return {
    items: new Map(items.map((x) => [x.key, x])),
    stores: new Map(stores.map((x) => [x.key, x])),
  };
}

export type SavedForLearning = {
  items: Pick<PurchaseInput, 'name' | 'category' | 'pronoun'>[];
  /** The store name OCR read (null for manual entry or when nothing was found). */
  readStoreName?: string | null;
  savedStoreName?: string;
};

/**
 * Remembers what the user chose. An item whose category differs from the keyword suggestion
 * is remembered; one that matches it is forgotten again (the keywords already get it right).
 */
export async function rememberCorrections(
  saved: SavedForLearning,
  database: KlagekompisDb = defaultDb,
  now: Date = new Date(),
): Promise<void> {
  const updatedAt = now.toISOString();
  await database.transaction('rw', database.learnedItems, database.learnedStores, async () => {
    for (const item of saved.items) {
      const key = learningKey(item.name);
      if (!key) continue;
      const keyword = suggestCategory(item.name);
      if (item.category === keyword.category && item.pronoun === keyword.pronoun) {
        await database.learnedItems.delete(key);
      } else {
        await database.learnedItems.put({
          key,
          category: item.category,
          pronoun: item.pronoun,
          updatedAt,
        });
      }
    }
    const read = saved.readStoreName?.trim();
    const store = saved.savedStoreName?.trim();
    if (read && store) {
      const key = learningKey(read);
      if (!key) return;
      if (key === learningKey(store)) await database.learnedStores.delete(key);
      else await database.learnedStores.put({ key, storeName: store, updatedAt });
    }
  });
}

export async function countLearned(database: KlagekompisDb = defaultDb): Promise<number> {
  const [items, stores] = await Promise.all([
    database.learnedItems.count(),
    database.learnedStores.count(),
  ]);
  return items + stores;
}

export async function forgetCorrections(database: KlagekompisDb = defaultDb): Promise<void> {
  await database.transaction('rw', database.learnedItems, database.learnedStores, async () => {
    await Promise.all([database.learnedItems.clear(), database.learnedStores.clear()]);
  });
}
