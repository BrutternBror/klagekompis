import { getRule } from '../library';
import { formatSections } from '../sections';
import { composeLetter, REMEDY_TEXT, type Letter, type LetterContext } from './common';

/** Reminder 14 days after the complaint. Rules: R12. */
export function reminderLetter(ctx: LetterContext): Letter {
  return composeLetter('reminder', ctx, `Påminnelse: reklamasjon på ${ctx.productName}`, (b) => [
    b.greeting(),
    `Jeg sendte en reklamasjon på ${ctx.productName} (ordrenr. ${b.order}) ${b.sentDate}, men har ikke fått svar.`,
    b.cite('R12'),
    b.signOff(),
  ]);
}

/**
 * Text for the complaint form at Forbrukertilsynet.
 * Cites the paragraphs of the rules the assessment relied on (ctx.ruleIds) and R12.
 */
export function forbrukertilsynetLetter(ctx: LetterContext): Letter {
  return composeLetter(
    'forbrukertilsynet',
    ctx,
    `Klage på ${ctx.storeName?.trim() || '[BUTIKK]'} – ${ctx.productName}`,
    (b) => {
      const ruleIds = (ctx.ruleIds ?? []).filter((id) => getRule(id).sections.length > 0);
      ruleIds.forEach((id) => b.markCited(id));
      b.markCited('R12');
      const sections = ruleIds.flatMap((id) => getRule(id).sections);
      return [
        `Jeg kjøpte ${ctx.productName} hos ${b.store} ${b.purchaseDate} (ordrenr. ${b.order}). ${b.pron} har en feil: ${b.problem}.`,
        `Jeg reklamerte ${b.sentDate} og krevde ${REMEDY_TEXT[ctx.remedy]} uten kostnad. Butikken har avslått kravet. Butikkens begrunnelse: [BUTIKKENS BEGRUNNELSE].`,
        sections.length > 0
          ? `Jeg mener butikken er ansvarlig for mangelen. Kravet mitt bygger på forbrukerkjøpsloven ${formatSections(sections)}.`
          : 'Jeg mener butikken er ansvarlig for mangelen.',
        'Jeg har prøvd å løse saken direkte med butikken og ber om mekling. Jeg har kvittering, klagen min og butikkens svar som dokumentasjon.',
        `Vennlig hilsen\n${b.name}`,
      ];
    },
  );
}
