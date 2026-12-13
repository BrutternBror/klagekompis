import type { AppSettings, Complaint, StoreReply } from '../../db/db';
import type { PurchaseView } from '../../db/hooks';
import { getProblems } from '../../rules/problems';
import { forbrukertilsynetLetter, suggestReply, type LetterContext } from '../../rules/templates';
import { fillUserDetails } from '../../rules/templates/fill';
import type { ReasonCode } from '../../rules/types';
import { assessReply } from '../../rules/verdicts';

/** The details letters need, from the item, the complaint and the settings. */
export function letterContextFor(
  view: PurchaseView,
  complaint: Complaint,
  settings: AppSettings,
): LetterContext {
  const { purchase, receipt, deadline } = view;
  return {
    productName: purchase.name,
    storeName: receipt.storeName,
    purchaseDate: receipt.purchaseDate,
    orderNumber: receipt.orderNumber,
    pronoun: purchase.pronoun,
    problem: getProblems(purchase.category).find((p) => p.id === complaint.problem) ?? null,
    remedy: complaint.remedy,
    userName: settings.name,
    deadline,
    complaintSentAt: complaint.sentAt,
  };
}

export type ReplyChoice = { reasonCodes: ReasonCode[]; feeAgreed: boolean | null };

/** Assessment and suggested reply for what the user confirmed the store said. */
export function assessFor(
  view: PurchaseView,
  complaint: Complaint,
  settings: AppSettings,
  choice: ReplyChoice,
) {
  const assessment = assessReply({
    reasonCodes: choice.reasonCodes,
    deadline: view.deadline,
    complainedAt: complaint.sentAt,
    feeAgreed: choice.feeAgreed,
  });
  const ctx = letterContextFor(view, complaint, settings);
  const suggestion = suggestReply(assessment, ctx);
  const letterBody =
    suggestion.kind === 'letter'
      ? fillUserDetails(suggestion.letter.body, { name: settings.name })
      : null;
  return { assessment, suggestion, letterBody };
}

/** The letter to Forbrukertilsynet, with the store's reason filled in when we know it. */
export function escalationLetter(
  view: PurchaseView,
  complaint: Complaint,
  settings: AppSettings,
  reply: StoreReply | null,
) {
  const assessment = reply
    ? assessReply({
        reasonCodes: reply.reasonCodes,
        deadline: view.deadline,
        complainedAt: complaint.sentAt,
        feeAgreed: reply.feeAgreed ?? null,
      })
    : null;
  const letter = forbrukertilsynetLetter({
    ...letterContextFor(view, complaint, settings),
    ruleIds: assessment?.ruleIds ?? [],
  });
  return { letter, body: fillUserDetails(letter.body, { name: settings.name }) };
}
