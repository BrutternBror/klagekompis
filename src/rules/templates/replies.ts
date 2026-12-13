import { isPresumptionActiveAt } from '../deadline';
import type { ReplyAssessment } from '../verdicts';
import type { ReasonCode } from '../types';
import {
  composeLetter,
  deadlineSentence,
  type Letter,
  type LetterBuilder,
  type LetterContext,
  type TemplateId,
} from './common';

const subject = (ctx: LetterContext) => `Sv: Reklamasjon på ${ctx.productName}`;

function presumptionSentence(b: LetterBuilder): string {
  return isPresumptionActiveAt(b.ctx.deadline, b.relevantDate)
    ? b.cite('R03', { presumptionPeriod: b.ctx.deadline.presumptionPeriod })
    : '';
}

const join = (...parts: string[]) => parts.filter(Boolean).join(' ');

/** Rules: R03 (if active), R04, R05. */
export function moistureReply(ctx: LetterContext): Letter {
  return composeLetter('reply_moisture', ctx, subject(ctx), (b) => {
    const presumption = presumptionSentence(b);
    return [
      b.greeting(),
      b.replyIntro(),
      'Så vidt jeg vet, er varen ikke utsatt for fukt eller annen ytre påvirkning, og jeg godtar ikke avslaget slik det står nå.',
      presumption
        ? join(
            presumption,
            'Jeg ber derfor om den skriftlige tekniske rapporten og bilder som viser skaden.',
          )
        : 'Feilen skyldes etter min mening en mangel ved varen. Før jeg tar stilling til avslaget, ber jeg om den skriftlige tekniske rapporten og bilder som viser skaden.',
      join(
        b.cite('R04', { remedyText: b.remedyText }),
        b.cite('R05'),
        'Jeg har ikke fått beskjed om at jeg selv må betale for undersøkelsen.',
      ),
      b.signOff(),
    ];
  });
}

/** Rules: R07, R04, R05. */
export function manufacturerReply(ctx: LetterContext): Letter {
  return composeLetter('reply_manufacturer', ctx, subject(ctx), (b) => [
    b.greeting(),
    b.replyIntro(),
    join(
      'Jeg har reklamert etter forbrukerkjøpsloven, ikke på produsentens garanti.',
      b.cite('R07'),
      'Jeg ønsker derfor å forholde meg til dere.',
    ),
    join(
      b.cite('R04', { remedyText: b.remedyText }),
      b.cite('R05'),
      'Gi meg beskjed om hvordan jeg kan levere varen.',
    ),
    b.signOff(),
  ]);
}

/** Rules: R08, R01, R03 (if active). */
export function warrantyReply(ctx: LetterContext): Letter {
  return composeLetter('reply_warranty', ctx, subject(ctx), (b) => [
    b.greeting(),
    b.replyIntro(),
    join(b.cite('R08'), deadlineSentence(b, ctx.deadline, true)),
    presumptionSentence(b),
    `Jeg krever ${b.remedyText} uten kostnad for meg.`,
    b.signOff(),
  ]);
}

/** Rules: R09, R05. */
export function feeReply(ctx: LetterContext): Letter {
  return composeLetter('reply_fee', ctx, subject(ctx), (b) => [
    b.greeting(),
    b.replyIntro(),
    join(b.cite('R09'), 'Jeg krever derfor å få varen tilbake uten kostnad.'),
    'Feilen er der fortsatt. Jeg legger ved [BILDER ELLER VIDEO] som viser den, og ber om at varen undersøkes på nytt.',
    b.cite('R05'),
    b.signOff(),
  ]);
}

/** Rules: R10, R03 (if active). */
export function wearReply(ctx: LetterContext): Letter {
  return composeLetter('reply_wear', ctx, subject(ctx), (b) => [
    b.greeting(),
    b.replyIntro(),
    join(
      'Jeg er uenig i at dette er normal slitasje. Varen er brukt på vanlig måte i [HVOR LENGE], og en slik feil er ikke noe man kan forvente etter så kort tid.',
      b.cite('R10'),
    ),
    join(presumptionSentence(b), 'Jeg ber om en skriftlig begrunnelse for vurderingen.'),
    `Jeg krever ${b.remedyText} uten kostnad for meg.`,
    b.signOff(),
  ]);
}

/** Rules: R01, R02. */
export function tooLateReply(ctx: LetterContext): Letter {
  return composeLetter('reply_too_late', ctx, subject(ctx), (b) => [
    b.greeting(),
    b.replyIntro(),
    'Dere skriver at jeg har reklamert for sent. Det er jeg uenig i.',
    join(deadlineSentence(b, ctx.deadline, true), b.cite('R02')),
    `Jeg krever ${b.remedyText} uten kostnad for meg.`,
    b.signOff(),
  ]);
}

/** Rules: R04. */
export function remedyReply(ctx: LetterContext): Letter {
  return composeLetter('reply_remedy', ctx, subject(ctx), (b) => [
    b.greeting(),
    b.replyIntro(),
    'Dere tilbyr en annen løsning enn den jeg har bedt om. Jeg kan velge mellom retting og omlevering, med mindre valget mitt er umulig eller gir dere urimelige kostnader. Mener dere det, ber jeg om en skriftlig begrunnelse.',
    b.cite('R04', { remedyText: b.remedyText }),
    b.signOff(),
  ]);
}

const FOLLOW_UP_TEXT = {
  price_reduction: 'et forholdsmessig prisavslag',
  cancellation: 'å heve kjøpet og få pengene tilbake',
} as const;

/** Rules: R06. */
export function repairFailedReply(ctx: LetterContext): Letter {
  return composeLetter('reply_repair_failed', ctx, subject(ctx), (b) => [
    b.greeting(),
    b.replyIntro(),
    join('Varen ble reparert [DATO], men den samme feilen har kommet tilbake.', b.cite('R06')),
    `Jeg krever derfor ${ctx.followUpRemedy ? FOLLOW_UP_TEXT[ctx.followUpRemedy] : '[PRISAVSLAG ELLER HEVING]'}.`,
    b.signOff(),
  ]);
}

/** Rules: R04, R05. */
export function otherReply(ctx: LetterContext): Letter {
  return composeLetter('reply_other', ctx, subject(ctx), (b) => [
    b.greeting(),
    b.replyIntro(),
    'Jeg har ikke fått en begrunnelse jeg kan ta stilling til. Jeg ber om en skriftlig begrunnelse for avslaget og den dokumentasjonen dere bygger på.',
    join(b.cite('R04', { remedyText: b.remedyText }), b.cite('R05')),
    b.signOff(),
  ]);
}

export const REPLY_TEMPLATES: Record<
  Exclude<ReasonCode, 'accepted'>,
  { id: TemplateId; build: (ctx: LetterContext) => Letter }
> = {
  moisture_or_user_damage: { id: 'reply_moisture', build: moistureReply },
  refer_to_manufacturer: { id: 'reply_manufacturer', build: manufacturerReply },
  warranty_expired: { id: 'reply_warranty', build: warrantyReply },
  no_fault_found_fee: { id: 'reply_fee', build: feeReply },
  normal_wear: { id: 'reply_wear', build: wearReply },
  complaint_too_late: { id: 'reply_too_late', build: tooLateReply },
  offered_repair_not_replacement: { id: 'reply_remedy', build: remedyReply },
  repair_failed_again: { id: 'reply_repair_failed', build: repairFailedReply },
  other: { id: 'reply_other', build: otherReply },
};

export type ReplySuggestion =
  | { kind: 'letter'; letter: Letter }
  /** The store is probably right: no counter-letter, just an honest explanation. */
  | { kind: 'explanation'; title: string; text: string }
  /** The store accepted: no conflict. */
  | { kind: 'none'; title: string; text: string };

/** Suggests a reply based on the assessment. Never writes a counter-letter when the store is probably right. */
export function suggestReply(assessment: ReplyAssessment, ctx: LetterContext): ReplySuggestion {
  const { primary } = assessment;
  if (primary.level === 'butikken_trolig_rett') {
    return { kind: 'explanation', title: primary.title, text: primary.explanation };
  }
  if (primary.reasonCode === 'accepted' || primary.level === 'ingen_konflikt') {
    return { kind: 'none', title: primary.title, text: primary.explanation };
  }
  return { kind: 'letter', letter: REPLY_TEMPLATES[primary.reasonCode].build(ctx) };
}
