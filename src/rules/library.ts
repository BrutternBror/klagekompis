import type { RuleId } from './types';

export const FKJL_URL = 'https://lovdata.no/dokument/NL/lov/2002-06-21-34';
export const FORBRUKERKLAGELOVEN_URL = 'https://lovdata.no/dokument/NL/lov/2020-06-23-98';

const fkjl = (section: string) => `${FKJL_URL}/§${section.replace(' ', '')}`;

export type Rule = {
  id: RuleId;
  /** Short heading shown in the app. */
  title: string;
  /** Legal basis as shown in the app, e.g. "fkjl. § 27 annet ledd". */
  paragraph: string;
  /** Paragraph numbers a letter may cite when it uses this rule. Empty = cite no §. */
  sections: string[];
  lovdataUrl: string;
  /** What the app shows the user. */
  plainText: string;
  /** Default sentence used in letters. May contain {tokens}. */
  letterText: string;
  /** Alternative letter sentences for specific situations. */
  letterVariants?: Record<string, string>;
};

const RULES: Rule[] = [
  {
    id: 'R01',
    title: 'Reklamasjonsfristen er 2 eller 5 år',
    paragraph: 'fkjl. § 27 annet ledd',
    sections: ['27'],
    lovdataUrl: fkjl('27'),
    plainText:
      'Du kan klage i 2 år etter at du fikk varen. Er varen, eller deler av den, ment å vare vesentlig lenger enn 2 år, kan du klage i 5 år.',
    letterText:
      'Etter forbrukerkjøpsloven § 27 annet ledd er reklamasjonsfristen for denne varen {yearsWord} år, og den går ut {deadline}.',
    letterVariants: {
      five: 'Varen er ment å vare vesentlig lenger enn to år, så reklamasjonsfristen er fem år, jf. forbrukerkjøpsloven § 27 annet ledd.',
      two: 'Reklamasjonsfristen er to år, jf. forbrukerkjøpsloven § 27 annet ledd, og den er ikke ute.',
      fiveDeadline:
        'Varen er ment å vare vesentlig lenger enn to år. Etter forbrukerkjøpsloven § 27 annet ledd er reklamasjonsfristen da fem år, og den går ut {deadline}.',
    },
  },
  {
    id: 'R02',
    title: 'Si fra innen rimelig tid',
    paragraph: 'fkjl. § 27 første ledd',
    sections: ['27'],
    lovdataUrl: fkjl('27'),
    plainText:
      'Du må si fra innen rimelig tid etter at du oppdaget feilen. Sier du fra innen 2 måneder, er det alltid i tide.',
    letterText:
      'Jeg oppdaget feilen [DATO] og sa fra innen rimelig tid, jf. forbrukerkjøpsloven § 27 første ledd.',
  },
  {
    id: 'R03',
    title: 'Butikken må bevise',
    paragraph: 'fkjl. § 18 annet ledd',
    sections: ['18'],
    lovdataUrl: fkjl('18'),
    plainText:
      'Viser feilen seg innen 2 år etter at du fikk varen, regnes den som å ha vært der fra starten. Da er det butikken som må bevise noe annet, med mindre dette ikke passer med typen vare eller feil. For kjøp før 1.1.2024 gjelder dette bare de første 6 månedene.',
    letterText:
      'Feilen har vist seg innen {presumptionPeriod} etter at jeg fikk varen. Etter forbrukerkjøpsloven § 18 annet ledd regnes den da som å ha vært der ved levering, med mindre dere beviser noe annet.',
  },
  {
    id: 'R04',
    title: 'Du velger reparasjon eller ny vare',
    paragraph: 'fkjl. § 29',
    sections: ['29'],
    lovdataUrl: fkjl('29'),
    plainText:
      'Du kan velge mellom reparasjon og ny vare, med mindre det du velger er umulig eller gir butikken uforholdsmessig store kostnader.',
    letterText: 'Jeg krever {remedyText}, jf. forbrukerkjøpsloven § 29.',
  },
  {
    id: 'R05',
    title: 'Uten kostnad for deg',
    paragraph: 'fkjl. § 30',
    sections: ['30'],
    lovdataUrl: fkjl('30'),
    plainText:
      'Reparasjon eller ny vare skal skje uten kostnad for deg, innen rimelig tid og uten vesentlig ulempe. Har du behov for varen, teller det med om butikken låner deg en erstatning mens den repareres.',
    letterText:
      'Retting og omlevering skal skje uten kostnad for meg og innen rimelig tid, jf. forbrukerkjøpsloven § 30.',
  },
  {
    id: 'R06',
    title: 'Prisavslag eller heving',
    paragraph: 'fkjl. § 30 fjerde ledd og §§ 31 og 32',
    sections: ['30', '31', '32'],
    lovdataUrl: fkjl('31'),
    plainText:
      'Klarer ikke butikken å rette feilen slik loven krever, kan du kreve prisavslag eller heve kjøpet (få pengene tilbake). Kommer feilen tilbake etter en reparasjon, kan du som regel si nei til flere forsøk. Du kan ikke heve hvis butikken viser at feilen er uvesentlig.',
    letterText:
      'Når dere ikke har fått rettet feilen, kan jeg kreve prisavslag eller heve kjøpet, jf. forbrukerkjøpsloven §§ 31 og 32.',
  },
  {
    id: 'R07',
    title: 'Butikken har ansvaret',
    paragraph: 'fkjl. §§ 26 og 35',
    sections: ['26', '35'],
    lovdataUrl: fkjl('35'),
    plainText:
      'Det er butikken som solgte varen, som er ansvarlig. Butikken kan ikke kreve at du klager til produsenten, men du kan selv velge å gjøre det.',
    letterText:
      'Det er dere som selger som er ansvarlig for mangelen, jf. forbrukerkjøpsloven § 26. At jeg også kan rette krav mot produsenten etter § 35, endrer ikke dette.',
  },
  {
    id: 'R08',
    title: 'Garanti kommer i tillegg',
    paragraph: 'fkjl. §§ 3 og 18 a',
    sections: ['3', '18 a'],
    lovdataUrl: fkjl('18a'),
    plainText:
      'En garanti kommer i tillegg til rettighetene dine etter loven. Den kan aldri gi deg dårligere rettigheter.',
    letterText:
      'Jeg har reklamert etter forbrukerkjøpsloven, ikke på garantien. En garanti kommer i tillegg til rettighetene mine etter loven og kan ikke gi meg dårligere rettigheter, jf. forbrukerkjøpsloven §§ 3 og 18 a.',
  },
  {
    id: 'R09',
    title: 'Gebyr bare hvis butikken sa fra først',
    paragraph: 'fkjl. § 30 femte ledd',
    sections: ['30'],
    lovdataUrl: fkjl('30'),
    plainText:
      'Finner butikken ingen feil, kan den bare kreve betaling for undersøkelsen hvis den tydelig sa fra på forhånd at du selv måtte betale.',
    letterText:
      'Etter forbrukerkjøpsloven § 30 femte ledd kan dere bare kreve betaling for undersøkelsen hvis dere uttrykkelig gjorde meg oppmerksom på det på forhånd. Det ble jeg ikke.',
  },
  {
    id: 'R10',
    title: 'Vanlig slitasje er ikke en feil',
    paragraph: 'fkjl. §§ 15 og 16',
    sections: ['15', '16'],
    lovdataUrl: fkjl('15'),
    plainText:
      'Vanlig slitasje er ikke en feil. Men varen skal vare så lenge som det er vanlig for slike varer.',
    letterText:
      'Varen skal ha den holdbarheten som er vanlig for slike varer, jf. forbrukerkjøpsloven §§ 15 og 16.',
  },
  {
    id: 'R11',
    title: 'Gjelder kjøp fra næringsdrivende',
    paragraph: 'fkjl. § 1',
    sections: ['1'],
    lovdataUrl: fkjl('1'),
    plainText:
      'Loven gjelder bare når du som privatperson kjøper fra en butikk eller en annen næringsdrivende.',
    letterText: 'Kjøpet er et forbrukerkjøp etter forbrukerkjøpsloven § 1.',
  },
  {
    id: 'R12',
    title: 'Mekling hos Forbrukertilsynet',
    paragraph: 'forbrukerklageloven §§ 2 og 9',
    sections: [],
    lovdataUrl: FORBRUKERKLAGELOVEN_URL,
    plainText:
      'Blir dere ikke enige, kan du sende saken til Forbrukertilsynet for mekling. Det koster et lite saksbehandlingsgebyr. Du må først ha prøvd å løse saken med butikken. Fører ikke meklingen frem, kan saken gå videre til Forbrukerklageutvalget.',
    letterText: 'Blir vi ikke enige, vil jeg be Forbrukertilsynet om mekling.',
  },
];

export const RULE_LIBRARY: Readonly<Record<RuleId, Rule>> = Object.fromEntries(
  RULES.map((rule) => [rule.id, rule]),
) as Record<RuleId, Rule>;

export const ALL_RULES: readonly Rule[] = RULES;

export function getRule(id: RuleId): Rule {
  return RULE_LIBRARY[id];
}
