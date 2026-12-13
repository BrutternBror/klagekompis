import { levenshtein, matchStoreInLine, normalizeStoreText } from './storeMatch';

describe('store matching', () => {
  it('normalizes OCR mix-ups and Norwegian letters', () => {
    expect(normalizeStoreText('ELKJ0P Norge AS')).toBe('elkjop norge as');
    expect(normalizeStoreText('Kjell & Company')).toBe('kjell company');
    expect(normalizeStoreText('H&M')).toBe('hm');
  });

  it('computes edit distance', () => {
    expect(levenshtein('elkjop', 'elkiop')).toBe(1);
    expect(levenshtein('', 'abc')).toBe(3);
  });

  it.each([
    ['ELKJ0P', 'Elkjøp'],
    ['EIkjøp Norge AS', 'Elkjøp'],
    ['P0WER', 'Power'],
    ['Clas 0hlson AS', 'Clas Ohlson'],
    ['XXL Sport & Villmark', 'XXL'],
    ['Komplett.no', 'Komplett'],
    ['H&M Hennes & Mauritz AS', 'H&M'],
    ['Kjell & C0mpany', 'Kjell & Company'],
    ['NET0NNET AS', 'NetOnNet'],
    ['IKEA AS Furuset', 'IKEA'],
  ])('%s → %s', (line, store) => {
    expect(matchStoreInLine(line)?.store).toBe(store);
  });

  it.each(['Powerbank 10000 mAh', 'Sum 299,00', 'Takk for handelen', 'Julaften'])(
    'does not match %s',
    (line) => {
      expect(matchStoreInLine(line)).toBeNull();
    },
  );
});

describe('store matching position', () => {
  it('accepts one extra letter in a short name at the top', () => {
    expect(matchStoreInLine('POLWER')?.store).toBe('Power');
  });

  it('ignores short names further down the receipt', () => {
    expect(matchStoreInLine('ice/re', false)).toBeNull();
    expect(matchStoreInLine('Clas Ohlson AS', false)?.store).toBe('Clas Ohlson');
  });
});
