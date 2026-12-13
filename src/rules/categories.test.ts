import { CATEGORIES, CATEGORY_IDS } from './categories';
import { suggestCategory } from './categoryKeywords';
import { BATTERY_PROBLEM_ID, getProblems, OTHER_PROBLEM_ID, problemLetterText } from './problems';

describe('suggestCategory', () => {
  it.each([
    ['iPhone 15 Pro 128GB', 'mobile'],
    ['Samsung Galaxy S24', 'mobile'],
    ['MacBook Air 13"', 'computer'],
    ['Bærbar PC Lenovo', 'computer'],
    ['ACER ANV15-52-5948 15,6" I5/16', 'computer'],
    ['LENOVO LOQ 15IRX11', 'computer'],
    ['Peak Design Leash', 'accessories'],
    ['Kamerastropp Canon', 'accessories'],
    ['Kameraveske', 'accessories'],
    ['SD-kort 64GB', 'accessories'],
    ['Samsung 55" TV', 'tv'],
    ['LG OLED55C3', 'tv'],
    ['Kjøleskap Bosch', 'appliance'],
    ['Sofa 3-seter', 'furniture'],
    ['Terrengsykkel 29"', 'bicycle'],
    ['Sparkesykkel', 'bicycle'],
    ['Elsparkesykkel Xiaomi', 'e_scooter'],
    ['El-sykkel Crescent', 'ebike'],
    ['Galaxy Tab S9', 'tablet'],
    ['Galaxy Buds 2', 'headphones'],
    ['Apple Watch SE', 'smartwatch'],
    ['Sokker 5-pk', 'clothing'],
    ['T-skjorte', 'clothing'],
    ['USB-C kabel 1m', 'accessories'],
    ['iPhone deksel', 'accessories'],
    ['Lader 20W', 'accessories'],
    ['Joggesko Nike', 'shoes'],
    ['Vinterstøvler', 'shoes'],
    ['Robotstøvsuger', 'vacuum'],
    ['Kontorstol', 'furniture'],
    ['TV-benk eik', 'furniture'],
    ['Vannkoker', 'small_electronics'],
    ['Noe helt ukjent', 'other'],
  ])('%s → %s', (name, expected) => {
    expect(suggestCategory(name).category).toBe(expected);
  });

  it('suggests pronouns', () => {
    expect(suggestCategory('Joggesko').pronoun).toBe('de');
    expect(suggestCategory('Kjøleskap').pronoun).toBe('det');
    expect(suggestCategory('iPhone 15').pronoun).toBe('den');
    expect(suggestCategory('Sokker').pronoun).toBe('de');
  });

  it('reports no keyword when nothing matched', () => {
    expect(suggestCategory('xyz').matchedKeyword).toBeNull();
  });
});

describe('problems per category', () => {
  it.each(CATEGORY_IDS)('%s has at least three choices plus "Annet" last', (id) => {
    const problems = getProblems(id);
    const other = problems[problems.length - 1];
    expect(other?.id).toBe(OTHER_PROBLEM_ID);
    expect(other?.label).toBe('Annet');
    expect(problems.length - 1).toBeGreaterThanOrEqual(3);
    expect(new Set(problems.map((p) => p.id)).size).toBe(problems.length);
  });

  it.each(CATEGORY_IDS.filter((id) => !CATEGORIES[id].hasBattery))(
    '%s (no battery) has no battery choice',
    (id) => {
      expect(getProblems(id).map((p) => p.id)).not.toContain(BATTERY_PROBLEM_ID);
    },
  );

  it('shoes never offer battery', () => {
    expect(getProblems('shoes').map((p) => p.label)).not.toContain('Batteriet holder ikke');
  });

  it('"Annet" gives the [BESKRIV FEILEN] placeholder', () => {
    expect(problemLetterText(null, 'den')).toBe('[BESKRIV FEILEN]');
  });

  it('fills the pronoun', () => {
    const stops = getProblems('mobile').find((p) => p.id === 'stops_working');
    expect(problemLetterText(stops, 'de')).toBe('de har sluttet å virke');
  });
});
