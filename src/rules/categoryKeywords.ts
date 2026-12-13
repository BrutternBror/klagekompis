import { CATEGORIES, type CategoryId } from './categories';
import type { Pronoun } from './types';

/**
 * How a keyword matches the product name:
 * - word: a whole word ("tv", "pc")
 * - prefix / suffix: start or end of a word ("sokk" → "sokker", "sko" → "joggesko")
 * - contains: anywhere in a word (default for keywords of 4+ letters)
 * - phrase: several words in a row ("galaxy tab")
 */
type MatchKind = 'word' | 'prefix' | 'suffix' | 'contains' | 'phrase';

type KeywordEntry = {
  kw: string;
  category: CategoryId;
  match?: MatchKind;
  /** Higher wins. Used so "iphone deksel" becomes accessories, not mobile. */
  priority?: number;
  pronoun?: Pronoun;
};

const k = (
  category: CategoryId,
  words: (string | [string, Omit<KeywordEntry, 'kw' | 'category'>])[],
  defaults: Omit<KeywordEntry, 'kw' | 'category'> = {},
): KeywordEntry[] =>
  words.map((w) =>
    typeof w === 'string'
      ? { kw: w, category, ...defaults }
      : { kw: w[0], category, ...defaults, ...w[1] },
  );

export const CATEGORY_KEYWORDS: KeywordEntry[] = [
  ...k('mobile', [
    'iphone',
    'galaxy',
    ['pixel', { match: 'word' }],
    ['mobil', { match: 'prefix' }],
    'smarttelefon',
    'oneplus',
    'xiaomi',
    'huawei',
    'nokia',
    'motorola',
  ]),
  ...k('computer', [
    'macbook',
    'bærbar',
    'laptop',
    ['pc', { match: 'word' }],
    ['imac', { match: 'word' }],
    'chromebook',
    'thinkpad',
    'ideapad',
    'vivobook',
    'zenbook',
    // Laptop brands: on receipts they are almost always computers.
    ['lenovo', { match: 'word' }],
    ['acer', { match: 'word' }],
    ['asus', { match: 'word' }],
    ['msi', { match: 'word' }],
    'stasjonær',
    'datamaskin',
  ]),
  ...k('tablet', ['ipad', 'nettbrett', ['galaxy tab', { priority: 2 }]], { pronoun: 'det' }),
  ...k('tv', [['tv', { match: 'word' }], 'oled', 'qled', 'fjernsyn']),
  ...k(
    'appliance',
    [
      ['kjøleskap', { pronoun: 'det' }],
      ['kombiskap', { pronoun: 'det' }],
      'fryser',
      'fryseboks',
      'vaskemaskin',
      'oppvaskmaskin',
      'tørketrommel',
      'komfyr',
      'stekeovn',
      'platetopp',
      'induksjonstopp',
    ],
    { priority: 2 },
  ),
  ...k('furniture', [
    'sofa',
    ['stol', { match: 'suffix' }],
    ['bord', { match: 'suffix', pronoun: 'det' }],
    ['seng', { match: 'suffix' }],
    ['skap', { match: 'suffix', pronoun: 'det' }],
    'madrass',
    'kommode',
    'hylle',
    ['reol', { match: 'suffix' }],
    ['tv benk', { priority: 2 }],
    ['tvbenk', { priority: 2 }],
  ]),
  ...k('bicycle', [['sykkel', { match: 'suffix' }], 'sparkesykkel']),
  ...k('ebike', ['elsykkel', 'el sykkel', 'elektrisk sykkel'], { priority: 2 }),
  ...k('e_scooter', ['elsparkesykkel', 'el sparkesykkel', 'elscooter', 'el scooter'], {
    priority: 3,
  }),
  ...k('camera', ['kamera', 'gopro', 'speilrefleks'], { pronoun: 'det' }),
  ...k('game_console', [
    'playstation',
    ['ps5', { match: 'word' }],
    ['ps4', { match: 'word' }],
    'xbox',
    'nintendo',
    'spillkonsoll',
    'steam deck',
  ]),
  ...k(
    'building',
    [
      'parkett',
      'laminat',
      'fliser',
      'vindu',
      ['dør', { match: 'word' }],
      'kledning',
      'takstein',
      'byggevare',
      ['terrassebord', { priority: 2 }],
    ],
    { pronoun: 'de' },
  ),
  ...k('speakers', ['høyttaler', 'soundbar', 'sonos']),
  ...k(
    'headphones',
    [
      'hodetelefon',
      'øretelefon',
      'headset',
      'airpods',
      'ørepropp',
      ['galaxy buds', { priority: 2 }],
    ],
    { pronoun: 'de' },
  ),
  ...k('smartwatch', [
    'smartklokke',
    'garmin',
    ['apple watch', { priority: 2 }],
    ['galaxy watch', { priority: 2 }],
  ]),
  ...k('kitchen_machine', [
    'kjøkkenmaskin',
    'blender',
    'kaffemaskin',
    'espressomaskin',
    'airfryer',
    'mikrobølgeovn',
    'foodprocessor',
    'stavmikser',
  ]),
  ...k('vacuum', ['støvsuger', 'roomba']),
  ...k(
    'tools',
    [
      'drill',
      'skrutrekker',
      ['sag', { match: 'suffix' }],
      'slipemaskin',
      'verktøy',
      'gressklipper',
      'høytrykkspyler',
    ],
    { pronoun: 'det' },
  ),
  ...k('clothing', [
    'skjorte',
    'genser',
    'jakke',
    'bukse',
    'kjole',
    ['sokk', { match: 'prefix', pronoun: 'de' }],
    'truse',
    ['bh', { match: 'word' }],
    ['jeans', { pronoun: 'de' }],
    ['shorts', { pronoun: 'de' }],
    ['lue', { match: 'word' }],
    'skjerf',
    ['votter', { pronoun: 'de' }],
    ['hanske', { pronoun: 'de' }],
    'skjørt',
    ['dress', { match: 'word' }],
  ]),
  ...k('shoes', [['sko', { match: 'suffix' }], 'støvle', 'sandal', 'sneakers', 'tøfler'], {
    pronoun: 'de',
  }),
  ...k(
    'accessories',
    [
      'kabel',
      'deksel',
      'lader',
      'skjermbeskytter',
      'etui',
      'adapter',
      ['usb', { match: 'word' }],
      'cover',
      'veske',
      // Straps and bags for cameras and other gear ("Peak Design Leash", "kamerastropp").
      'stropp',
      'strap',
      'leash',
      'reim',
      'kamerabag',
      'kameraveske',
      'objektivdeksel',
      'linsedeksel',
      'minnekort',
      ['sd kort', { match: 'phrase' }],
      ['peak design', { match: 'phrase' }],
      'tilbehør',
    ],
    { priority: 2 },
  ),
  ...k('consumables', ['blekk', 'toner', 'lyspære', ['batterier', { pronoun: 'de' }]]),
  ...k(
    'small_electronics',
    [
      'powerbank',
      'vannkoker',
      'brødrister',
      'hårføner',
      'krølltang',
      'rettetang',
      'barbermaskin',
      'lommelykt',
      'tannbørste',
    ],
    { priority: 2 },
  ),
];

/** Lower case, and everything that isn't a letter or digit becomes a space. */
export function normalizeProductName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function matches(entry: KeywordEntry, normalized: string, words: string[]): boolean {
  const kind: MatchKind =
    entry.match ?? (entry.kw.includes(' ') ? 'phrase' : entry.kw.length <= 3 ? 'word' : 'contains');
  switch (kind) {
    case 'phrase':
      return ` ${normalized} `.includes(` ${entry.kw} `) || normalized.includes(entry.kw);
    case 'word':
      return words.includes(entry.kw);
    case 'prefix':
      return words.some((w) => w.startsWith(entry.kw));
    case 'suffix':
      return words.some((w) => w.endsWith(entry.kw));
    case 'contains':
      return words.some((w) => w.includes(entry.kw));
  }
}

export type CategorySuggestion = {
  category: CategoryId;
  pronoun: Pronoun;
  /** The keyword that decided the category, or null if nothing matched. */
  matchedKeyword: string | null;
};

/** Suggests a category from the product name. The user can always change it. */
export function suggestCategory(productName: string): CategorySuggestion {
  const normalized = normalizeProductName(productName);
  const words = normalized.split(' ').filter(Boolean);
  let best: KeywordEntry | null = null;
  for (const entry of CATEGORY_KEYWORDS) {
    if (!matches(entry, normalized, words)) continue;
    const priority = entry.priority ?? 1;
    const bestPriority = best?.priority ?? 1;
    // Higher priority wins; on equal priority the longer (more specific) keyword wins.
    if (
      !best ||
      priority > bestPriority ||
      (priority === bestPriority && entry.kw.length > best.kw.length)
    ) {
      best = entry;
    }
  }
  if (!best) {
    return { category: 'other', pronoun: CATEGORIES.other.defaultPronoun, matchedKeyword: null };
  }
  return {
    category: best.category,
    pronoun: best.pronoun ?? CATEGORIES[best.category].defaultPronoun,
    matchedKeyword: best.kw,
  };
}
