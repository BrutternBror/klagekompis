import { PLACEHOLDERS } from './common';
import { formatDateNo } from '../text';

export type UserDetails = {
  /** ISO date the fault was discovered. Replaces [DATO]. */
  discoveredAt?: string | null;
  /** The user's own words when they picked "Annet". Replaces [BESKRIV FEILEN]. */
  problemDescription?: string | null;
  /** Replaces [DITT NAVN]. */
  name?: string | null;
};

/**
 * Fills in what the user typed on the complaint screen. Placeholders the user left empty stay,
 * so they are easy to spot before sending. A missing order number is left out entirely:
 * many receipts from physical stores have none.
 */
export function fillUserDetails(body: string, details: UserDetails): string {
  let text = body.replace(` (ordrenr. ${PLACEHOLDERS.orderNumber})`, '');
  if (details.discoveredAt) {
    text = text.replaceAll(PLACEHOLDERS.date, formatDateNo(details.discoveredAt));
  }
  const description = details.problemDescription?.trim().replace(/[.!\s]+$/, '');
  if (description) {
    // The placeholder follows "har en feil: ", so start lowercase like the other problem phrases.
    const phrase = description.charAt(0).toLowerCase() + description.slice(1);
    text = text.replaceAll(PLACEHOLDERS.problem, phrase);
  }
  if (details.name?.trim()) text = text.replaceAll(PLACEHOLDERS.name, details.name.trim());
  return text;
}
