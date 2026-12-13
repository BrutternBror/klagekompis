import { isPresumptionActiveAt } from '../deadline';
import { composeLetter, deadlineSentence, type Letter, type LetterContext } from './common';

/** The first complaint to the store. Rules: R01, R03 (if active), R04, R05. */
export function firstComplaintLetter(ctx: LetterContext): Letter {
  return composeLetter('first_complaint', ctx, `Reklamasjon på ${ctx.productName}`, (b) => {
    const presumption = isPresumptionActiveAt(ctx.deadline, b.relevantDate);
    return [
      b.greeting(),
      `Jeg kjøpte ${ctx.productName} hos dere ${b.purchaseDate} (ordrenr. ${b.order}). ${b.pron} har en feil: ${b.problem}. Jeg oppdaget feilen [DATO].`,
      [
        deadlineSentence(b, ctx.deadline, false),
        presumption ? b.cite('R03', { presumptionPeriod: ctx.deadline.presumptionPeriod }) : '',
      ]
        .filter(Boolean)
        .join(' '),
      `${b.cite('R04', { remedyText: b.remedyText })} ${b.cite('R05')}`,
      b.signOff(),
    ];
  });
}
