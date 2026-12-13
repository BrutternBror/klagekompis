import { toIsoDate, type DeadlineResult } from '../deadline';
import { getRule } from '../library';
import type { ProblemOption } from '../problems';
import { problemLetterText } from '../problems';
import { extractSections } from '../sections';
import { capitalize, fillTokens, formatDateNo } from '../text';
import type { Pronoun, Remedy, RuleId } from '../types';

export const PLACEHOLDERS = {
  orderNumber: '[ORDRENUMMER]',
  date: '[DATO]',
  problem: '[BESKRIV FEILEN]',
  name: '[DITT NAVN]',
  store: '[BUTIKK]',
  purchaseDate: '[KJØPSDATO]',
} as const;

export type TemplateId =
  | 'first_complaint'
  | 'reply_moisture'
  | 'reply_manufacturer'
  | 'reply_warranty'
  | 'reply_fee'
  | 'reply_wear'
  | 'reply_too_late'
  | 'reply_remedy'
  | 'reply_repair_failed'
  | 'reply_other'
  | 'reminder'
  | 'forbrukertilsynet';

export type LetterContext = {
  productName: string;
  storeName?: string | null;
  /** ISO date. */
  purchaseDate?: string | null;
  orderNumber?: string | null;
  pronoun: Pronoun;
  /** null/undefined → "[BESKRIV FEILEN]". */
  problem?: ProblemOption | null;
  remedy: Remedy;
  userName?: string | null;
  deadline: DeadlineResult;
  /** ISO date the first complaint was sent. */
  complaintSentAt?: string | null;
  /** For repair_failed: what the user now demands. */
  followUpRemedy?: 'price_reduction' | 'cancellation' | null;
  /** For forbrukertilsynet: the rules the assessment relied on. */
  ruleIds?: RuleId[];
  today?: Date;
};

export type Letter = {
  templateId: TemplateId;
  subject: string;
  body: string;
  /** Rules the letter cites. */
  ruleIds: RuleId[];
};

export const REMEDY_TEXT: Record<Remedy, string> = {
  repair: 'at varen repareres',
  replacement: 'å få en ny vare',
};

export const REMEDY_SHORT: Record<Remedy, string> = {
  repair: 'reparasjon',
  replacement: 'ny vare',
};

/** Collects the rules a letter cites, and fills the rule's letter sentence. */
export class LetterBuilder {
  readonly cited: RuleId[] = [];

  constructor(readonly ctx: LetterContext) {}

  cite(id: RuleId, vars: Record<string, string> = {}, variant?: string): string {
    const rule = getRule(id);
    const text = variant ? rule.letterVariants?.[variant] : rule.letterText;
    if (text === undefined) throw new Error(`Rule ${id} has no variant ${variant}`);
    if (!this.cited.includes(id)) this.cited.push(id);
    return fillTokens(text, vars);
  }

  /** Records that the letter relies on a rule without inserting its sentence. */
  markCited(id: RuleId): void {
    if (!this.cited.includes(id)) this.cited.push(id);
  }

  get store(): string {
    return this.ctx.storeName?.trim() || PLACEHOLDERS.store;
  }
  get order(): string {
    return this.ctx.orderNumber?.trim() || PLACEHOLDERS.orderNumber;
  }
  get name(): string {
    return this.ctx.userName?.trim() || PLACEHOLDERS.name;
  }
  get purchaseDate(): string {
    return this.ctx.purchaseDate ? formatDateNo(this.ctx.purchaseDate) : PLACEHOLDERS.purchaseDate;
  }
  get sentDate(): string {
    return this.ctx.complaintSentAt ? formatDateNo(this.ctx.complaintSentAt) : PLACEHOLDERS.date;
  }
  get pron(): string {
    return capitalize(this.ctx.pronoun);
  }
  get problem(): string {
    return problemLetterText(this.ctx.problem, this.ctx.pronoun);
  }
  get remedyText(): string {
    return REMEDY_TEXT[this.ctx.remedy];
  }
  /** The date the legal situation is judged at: when the complaint was sent, else today. */
  get relevantDate(): string {
    return this.ctx.complaintSentAt ?? toIsoDate(this.ctx.today ?? new Date());
  }

  greeting(): string {
    return this.ctx.storeName?.trim() ? `Hei ${this.ctx.storeName.trim()},` : 'Hei,';
  }

  replyIntro(): string {
    return `Takk for svaret på reklamasjonen min på ${this.ctx.productName} (ordrenr. ${this.order}).`;
  }

  signOff(): string {
    return `Jeg ber om skriftlig svar innen 14 dager.\n\nVennlig hilsen\n${this.name}`;
  }
}

/** Builds a letter and checks that it only cites paragraphs from the rules it used. */
export function composeLetter(
  templateId: TemplateId,
  ctx: LetterContext,
  subject: string,
  build: (b: LetterBuilder) => string[],
): Letter {
  const builder = new LetterBuilder(ctx);
  const body = build(builder)
    .filter((p) => p.trim().length > 0)
    .join('\n\n');
  const allowed = new Set(builder.cited.flatMap((id) => getRule(id).sections));
  const illegal = extractSections(body).filter((s) => !allowed.has(s));
  if (illegal.length > 0) {
    throw new Error(`Letter ${templateId} cites § ${illegal.join(', ')} without a rule`);
  }
  return { templateId, subject, body, ruleIds: [...builder.cited] };
}

/** Picks the R01 sentence: five-year argument if we're past two years, else the plain one. */
export function deadlineSentence(b: LetterBuilder, d: DeadlineResult, withDate: boolean): string {
  const pastTwoYears = b.relevantDate > d.deadline;
  const five = d.years === 5 || pastTwoYears;
  if (withDate) {
    return five
      ? b.cite('R01', { deadline: formatDateNo(d.longestDeadline) }, 'fiveDeadline')
      : b.cite('R01', { yearsWord: 'to', deadline: formatDateNo(d.deadline) });
  }
  return b.cite('R01', {}, five ? 'five' : 'two');
}
