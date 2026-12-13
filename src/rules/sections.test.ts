import { extractSections, formatSections } from './sections';

describe('extractSections', () => {
  it.each([
    ['jf. forbrukerkjøpsloven § 27 annet ledd.', ['27']],
    ['jf. forbrukerkjøpsloven §§ 29 og 30.', ['29', '30']],
    ['jf. forbrukerkjøpsloven §§ 3 og 18 a.', ['3', '18 a']],
    ['§ 18a', ['18 a']],
    ['etter § 35, endrer ikke dette', ['35']],
    ['§§ 18, 29 og 30', ['18', '29', '30']],
    ['ingen paragrafer her', []],
  ])('%s', (text, expected) => {
    expect(extractSections(text)).toEqual(expected);
  });
});

describe('formatSections', () => {
  it('formats one, two and many', () => {
    expect(formatSections(['27'])).toBe('§ 27');
    expect(formatSections(['29', '30'])).toBe('§§ 29 og 30');
    expect(formatSections(['18', '29', '30', '29'])).toBe('§§ 18, 29 og 30');
    expect(formatSections([])).toBe('');
  });
});
