import { KlagekompisDb } from '../db/db';
import { suggestCategory } from '../rules/categoryKeywords';
import {
  countLearned,
  EMPTY_LEARNED,
  forgetCorrections,
  learnedStoreName,
  loadLearned,
  rememberCorrections,
  suggestWithLearning,
} from './corrections';

let db: KlagekompisDb;
let n = 0;
beforeEach(() => {
  db = new KlagekompisDb(`learning-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

describe('remembered categories', () => {
  it('uses the keyword suggestion when nothing is learned', () => {
    const s = suggestWithLearning('iPhone 15', EMPTY_LEARNED);
    expect(s.category).toBe(suggestCategory('iPhone 15').category);
    expect(s.learned).toBe(false);
  });

  it('remembers a changed category and uses it for the same name next time', async () => {
    expect(suggestCategory('Bøtte og spade').category).toBe('other');
    await rememberCorrections(
      { items: [{ name: 'Bøtte og spade', category: 'accessories', pronoun: 'de' }] },
      db,
    );
    const learned = await loadLearned(db);
    // Case and punctuation don't matter.
    const s = suggestWithLearning('BØTTE OG SPADE!', learned);
    expect(s).toMatchObject({ category: 'accessories', pronoun: 'de', learned: true });
    expect(suggestWithLearning('Spade', learned).learned).toBe(false);
  });

  it('forgets again when the user goes back to what the keywords suggest', async () => {
    const keyword = suggestCategory('iPhone 15');
    await rememberCorrections(
      { items: [{ name: 'iPhone 15', category: 'other', pronoun: 'den' }] },
      db,
    );
    expect(await countLearned(db)).toBe(1);
    await rememberCorrections(
      { items: [{ name: 'iPhone 15', category: keyword.category, pronoun: keyword.pronoun }] },
      db,
    );
    expect(await countLearned(db)).toBe(0);
  });

  it('does not learn from an item without a name', async () => {
    await rememberCorrections({ items: [{ name: '  ', category: 'other', pronoun: 'den' }] }, db);
    expect(await countLearned(db)).toBe(0);
  });
});

describe('remembered store names', () => {
  it('remembers a misread store name', async () => {
    await rememberCorrections({ items: [], readStoreName: 'POLWER', savedStoreName: 'Power' }, db);
    const learned = await loadLearned(db);
    expect(learnedStoreName('polwer', learned)).toBe('Power');
    expect(learnedStoreName('Elkjøp', learned)).toBeNull();
    expect(learnedStoreName(null, learned)).toBeNull();
  });

  it('learns nothing when the store was read right, and forgets an old correction', async () => {
    await rememberCorrections({ items: [], readStoreName: 'Powr', savedStoreName: 'Power' }, db);
    await rememberCorrections({ items: [], readStoreName: 'Powr', savedStoreName: 'POWR' }, db);
    expect(await countLearned(db)).toBe(0);
  });

  it('learns nothing for manual entry (nothing was read)', async () => {
    await rememberCorrections({ items: [], readStoreName: null, savedStoreName: 'Power' }, db);
    expect(await countLearned(db)).toBe(0);
  });
});

it('forgets everything on request', async () => {
  await rememberCorrections(
    {
      items: [{ name: 'Bøtte', category: 'accessories', pronoun: 'den' }],
      readStoreName: 'POLWER',
      savedStoreName: 'Power',
    },
    db,
  );
  expect(await countLearned(db)).toBe(2);
  await forgetCorrections(db);
  expect(await countLearned(db)).toBe(0);
});
