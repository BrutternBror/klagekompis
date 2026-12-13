import { ALL_RULES, RULE_LIBRARY } from './library';
import { extractSections } from './sections';

describe('rule library', () => {
  it('has the 12 rules R01–R12', () => {
    expect(ALL_RULES.map((r) => r.id)).toEqual([
      'R01',
      'R02',
      'R03',
      'R04',
      'R05',
      'R06',
      'R07',
      'R08',
      'R09',
      'R10',
      'R11',
      'R12',
    ]);
  });

  it.each(ALL_RULES)('$id cites only its own paragraphs in letter texts', (rule) => {
    const texts = [rule.letterText, ...Object.values(rule.letterVariants ?? {})];
    for (const text of texts) {
      for (const section of extractSections(text)) {
        expect(rule.sections).toContain(section);
      }
    }
  });

  it.each(ALL_RULES)('$id links to lovdata.no and has text', (rule) => {
    expect(rule.lovdataUrl).toMatch(/^https:\/\/lovdata\.no\//);
    expect(rule.plainText.length).toBeGreaterThan(20);
    expect(rule.letterText.length).toBeGreaterThan(20);
  });

  it('R09 cites § 30 femte ledd', () => {
    expect(RULE_LIBRARY.R09.sections).toEqual(['30']);
    expect(extractSections(RULE_LIBRARY.R09.letterText)).toEqual(['30']);
  });
});
