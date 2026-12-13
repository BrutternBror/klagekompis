/** Purchases the app does not help with (chapter 1). R11: the law covers business-to-consumer sales. */
export const OUT_OF_SCOPE = [
  {
    id: 'private_sale',
    label: 'Kjøp fra en privatperson (f.eks. Finn.no)',
    explanation:
      'Kjøp mellom privatpersoner følger kjøpsloven, ikke forbrukerkjøpsloven. Reglene er andre, og Klagekompis kan ikke hjelpe med slike kjøp.',
  },
  {
    id: 'business',
    label: 'Kjøp gjort av en bedrift',
    explanation:
      'Kjøper en bedrift varen, for eksempel med org.nr. på kvitteringen, gjelder kjøpsloven, ikke forbrukerkjøpsloven. Klagekompis hjelper bare privatpersoner.',
  },
  {
    id: 'service',
    label: 'Tjenester (håndverker, reparasjon, rens)',
    explanation:
      'Tjenester følger håndverkertjenesteloven og andre regler. Klagekompis hjelper bare med kjøp av varer.',
  },
  {
    id: 'car',
    label: 'Bil',
    explanation: 'Bilkjøp har egne regler og ofte store beløp. Kontakt Forbrukerrådet for råd.',
  },
  {
    id: 'housing',
    label: 'Bolig',
    explanation:
      'Boligkjøp følger avhendingsloven eller bustadoppføringslova, ikke forbrukerkjøpsloven.',
  },
  {
    id: 'digital',
    label: 'Digitale tjenester og abonnementer',
    explanation:
      'Digitale tjenester og abonnementer har egne regler. Klagekompis hjelper bare med fysiske varer.',
  },
  {
    id: 'foreign',
    label: 'Kjøp fra utenlandsk butikk',
    explanation:
      'Kjøp fra utenlandske butikker kan følge andre lands regler. Klagekompis hjelper bare med kjøp fra norske butikker. Forbrukereuropa kan hjelpe med kjøp fra EU/EØS.',
  },
] as const;

export type OutOfScopeId = (typeof OUT_OF_SCOPE)[number]['id'];
