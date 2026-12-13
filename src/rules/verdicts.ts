import {
  deadlineStatusAt,
  isPresumptionActiveAt,
  toIsoDate,
  type DeadlineResult,
  type DeadlineStatus,
} from './deadline';
import type { AssessmentLevel, ReasonCode, RuleId } from './types';
import { formatDateNo } from './text';

export const LEVEL_LABELS: Record<AssessmentLevel, string> = {
  sterk: 'Butikken har ikke rett',
  delvis: 'Kommer an på',
  butikken_trolig_rett: 'Butikken har trolig rett',
  usikker: 'Vi er usikre',
  ingen_konflikt: 'Butikken har godtatt kravet',
};

export const REASON_LABELS: Record<ReasonCode, string> = {
  moisture_or_user_damage: 'Fuktskade eller skade du har gjort',
  refer_to_manufacturer: 'Du må kontakte produsenten',
  warranty_expired: 'Garantien er ute',
  no_fault_found_fee: 'Ingen feil funnet – gebyr',
  normal_wear: 'Normal slitasje',
  complaint_too_late: 'Du har klaget for sent',
  offered_repair_not_replacement: 'Tilbyr noe annet enn du ba om',
  repair_failed_again: 'Samme feil etter reparasjon',
  accepted: 'Butikken godtar kravet',
  other: 'Noe annet',
};

export type AssessmentInput = {
  reasonCodes: ReasonCode[];
  deadline: DeadlineResult;
  /** ISO date the complaint was sent. Defaults to today. */
  complainedAt?: string | null;
  /** For no_fault_found_fee: did the user accept a fee in advance? null = unknown. */
  feeAgreed?: boolean | null;
  today?: Date;
};

export type CodeAssessment = {
  reasonCode: ReasonCode;
  level: AssessmentLevel;
  ruleIds: RuleId[];
  title: string;
  explanation: string;
};

export type ReplyAssessment = {
  /** The overall level: the least favourable for the user among the reasons. */
  level: AssessmentLevel;
  /** The reason that decides the level and the reply letter. */
  primary: CodeAssessment;
  items: CodeAssessment[];
  /** All rules the assessment relies on. */
  ruleIds: RuleId[];
};

/** Lower = less favourable for the user. */
const LEVEL_RANK: Record<AssessmentLevel, number> = {
  butikken_trolig_rett: 0,
  usikker: 1,
  delvis: 2,
  sterk: 3,
  ingen_konflikt: 4,
};

function deadlineText(d: DeadlineResult): string {
  if (d.certainty === 'usikker') {
    return `minst to år (til ${formatDateNo(d.deadline)}), kanskje fem år (til ${formatDateNo(d.longestDeadline)})`;
  }
  return `${d.years === 5 ? 'fem' : 'to'} år og varer til ${formatDateNo(d.deadline)}`;
}

type Ctx = {
  d: DeadlineResult;
  presumption: boolean;
  status: DeadlineStatus;
  feeAgreed: boolean | null;
};

function assessCode(code: ReasonCode, ctx: Ctx): CodeAssessment {
  const { d, presumption, status } = ctx;
  const a = (
    level: AssessmentLevel,
    ruleIds: RuleId[],
    title: string,
    explanation: string,
  ): CodeAssessment => ({ reasonCode: code, level, ruleIds, title, explanation });

  switch (code) {
    case 'moisture_or_user_damage':
      return presumption
        ? a(
            'sterk',
            ['R03', 'R04', 'R05'],
            'Butikken må bevise skaden',
            `Feilen viste seg innen ${d.presumptionPeriod} etter at du fikk varen. Da regnes den som å ha vært der fra starten, og det er butikken som må bevise at feilen skyldes fukt, støt eller feil bruk. Be om skriftlig begrunnelse, teknisk rapport og bilder.`,
          )
        : a(
            'delvis',
            ['R03', 'R04', 'R05'],
            'Krev dokumentasjon før du godtar',
            `Det er gått mer enn ${d.presumptionPeriod} siden du fikk varen, så du må gjøre det sannsynlig at feilen er en mangel. En påstand om fukt eller skade bør likevel dokumenteres med rapport og bilder før du godtar den eller betaler noe.`,
          );

    case 'refer_to_manufacturer':
      return a(
        'sterk',
        ['R07', 'R04', 'R05'],
        'Det er butikken som har ansvaret',
        'Butikken som solgte varen, skal behandle klagen. Den kan ikke kreve at du går til produsenten, men du kan selv velge å gjøre det.',
      );

    case 'warranty_expired':
      if (status === 'within') {
        return a(
          'sterk',
          ['R08', 'R01', 'R03'],
          'Garanti er ikke det samme som reklamasjonsrett',
          `En garanti kommer i tillegg til rettighetene dine etter loven. Reklamasjonsfristen for denne varen er ${deadlineText(d)}, uansett hva garantien sier.`,
        );
      }
      if (status === 'only_if_five') {
        return a(
          'usikker',
          ['R08', 'R01'],
          'Kommer an på om fristen er fem år',
          'Garantien har ingenting å si for reklamasjonsretten. Men det er gått mer enn to år, så du kan bare klage hvis varen er ment å vare vesentlig lenger enn to år. Det er vi usikre på for denne varen.',
        );
      }
      return a(
        'butikken_trolig_rett',
        ['R01', 'R08'],
        'Reklamasjonsfristen er trolig ute',
        `Reklamasjonsfristen for denne varen gikk ut ${formatDateNo(d.longestDeadline)}. Da har du trolig ikke lenger krav etter forbrukerkjøpsloven, selv om feilen er en mangel. Sjekk om produsentens garanti eller forsikringen din dekker noe.`,
      );

    case 'no_fault_found_fee':
      if (ctx.feeAgreed === false) {
        return a(
          'sterk',
          ['R09', 'R05'],
          'Butikken sa ikke fra om gebyret',
          'Butikken kan bare kreve betaling for undersøkelsen hvis den tydelig sa fra på forhånd at du selv måtte betale. Det gjorde den ikke, så du har trolig krav på å få varen tilbake uten kostnad.',
        );
      }
      if (ctx.feeAgreed === true) {
        return a(
          'butikken_trolig_rett',
          ['R09'],
          'Butikken kan trolig kreve gebyret',
          'Butikken sa tydelig fra om gebyret før du leverte varen. Da kan butikken trolig kreve det når den ikke finner noen feil. Er feilen der fortsatt, kan du be om at varen undersøkes på nytt eller få den undersøkt et annet sted.',
        );
      }
      return a(
        'delvis',
        ['R09', 'R05'],
        'Bare hvis butikken sa fra om gebyret først',
        'Finner butikken ingen feil, har du normalt krav på å få varen tilbake uten kostnad. Unntaket er hvis butikken tydelig sa fra på forhånd at du selv måtte betale. Sjekk innleveringsskjemaet.',
      );

    case 'normal_wear':
      return a(
        'delvis',
        ['R10', 'R03'],
        'Kan stemme – det kommer an på feilen',
        `Vanlig slitasje er ikke en mangel. Men er varen slitt mye raskere enn den burde etter vanlig bruk, eller har noe løsnet tidlig, er det trolig en mangel. ${
          presumption
            ? 'Feilen viste seg tidlig nok til at det er butikken som må bevise at det er slitasje.'
            : 'Det er gått så lang tid at du må vise at det er mer enn vanlig slitasje.'
        }`,
      );

    case 'complaint_too_late':
      if (status === 'within') {
        return a(
          'sterk',
          ['R01', 'R02'],
          'Du har trolig klaget i tide',
          `Reklamasjonsfristen for denne varen er ${deadlineText(d)}. Sa du fra innen rimelig tid etter at du oppdaget feilen, er du i tide. Sier du fra innen to måneder, er det alltid i tide.`,
        );
      }
      if (status === 'only_if_five') {
        return a(
          'usikker',
          ['R01', 'R02'],
          'Kommer an på om fristen er fem år',
          'Det er gått mer enn to år. Du er bare i tide hvis varen er ment å vare vesentlig lenger enn to år. Det er vi usikre på for denne varen.',
        );
      }
      return a(
        'butikken_trolig_rett',
        ['R01', 'R02'],
        'Reklamasjonsfristen er trolig ute',
        `Reklamasjonsfristen for denne varen gikk ut ${formatDateNo(d.longestDeadline)}. Etter det kan du trolig ikke klage etter forbrukerkjøpsloven. Sjekk om produsentens garanti eller forsikringen din dekker noe.`,
      );

    case 'offered_repair_not_replacement':
      return a(
        'delvis',
        ['R04'],
        'Kommer an på kostnadene',
        'Du kan velge mellom reparasjon og ny vare. Butikken kan bare velge noe annet hvis det du ber om er umulig, eller gir butikken urimelige kostnader sammenlignet med det andre. Be om en begrunnelse.',
      );

    case 'repair_failed_again':
      return a(
        'sterk',
        ['R06'],
        'Du kan kreve prisavslag eller heving',
        'Når butikken ikke har fått rettet feilen, kan du kreve prisavslag eller å heve kjøpet (få pengene tilbake). Heving gjelder ikke hvis feilen er uvesentlig.',
      );

    case 'accepted':
      return a(
        'ingen_konflikt',
        [],
        'Butikken har godtatt kravet',
        'Sørg for å få avtalen skriftlig, og ta vare på kvitteringen og svaret. Følg med på at reparasjonen eller den nye varen kommer innen rimelig tid.',
      );

    case 'other':
      return a(
        'usikker',
        ['R04', 'R05'],
        'Be om en skriftlig begrunnelse',
        'Vi fant ikke en kjent grunn i svaret. Be butikken om en skriftlig begrunnelse, så kan du vurdere den.',
      );
  }
}

/** Assesses the store's reply after the user has confirmed the reasons. */
export function assessReply(input: AssessmentInput): ReplyAssessment {
  const date = input.complainedAt ?? toIsoDate(input.today ?? new Date());
  const ctx: Ctx = {
    d: input.deadline,
    presumption: isPresumptionActiveAt(input.deadline, date),
    status: deadlineStatusAt(input.deadline, date),
    feeAgreed: input.feeAgreed ?? null,
  };

  let codes = [...new Set(input.reasonCodes)];
  if (codes.length === 0) codes = ['other'];
  // "Accepted" only counts when there is nothing else in the reply.
  if (codes.length > 1) codes = codes.filter((c) => c !== 'accepted');

  const items = codes.map((code) => assessCode(code, ctx));
  const primary = items.reduce((worst, item) =>
    LEVEL_RANK[item.level] < LEVEL_RANK[worst.level] ? item : worst,
  );
  const ruleIds = [...new Set(items.flatMap((i) => i.ruleIds))];
  return { level: primary.level, primary, items, ruleIds };
}
