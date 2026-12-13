import doc from '../../docs/LOVSJEKK.md?raw';
import { ALL_RULES } from './library';

// docs/LOVSJEKK.md is reviewed by hand. This test makes sure it matches the rule texts in the app.

describe('docs/LOVSJEKK.md', () => {
  it.each(ALL_RULES)('contains $id with the same texts and link', (rule) => {
    expect(doc).toContain(`## ${rule.id} – ${rule.title}`);
    expect(doc).toContain(rule.paragraph);
    expect(doc).toContain(rule.lovdataUrl);
    expect(doc).toContain(rule.plainText);
    expect(doc).toContain(rule.letterText);
    for (const variant of Object.values(rule.letterVariants ?? {})) expect(doc).toContain(variant);
  });
});
