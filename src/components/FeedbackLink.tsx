import { FEEDBACK_EMAIL } from '../config';
import { mailtoLink } from '../lib/share';

/**
 * «Meld fra om feil»: opens the user's e-mail app with what the app concluded, so mistakes in
 * the rules can be fixed. Only what is shown here is sent, and only if the user sends it.
 * Hidden until FEEDBACK_EMAIL is set.
 */
export function FeedbackLink({ context }: { context: string }) {
  if (!FEEDBACK_EMAIL) return null;
  const body = `Hei! Jeg tror det kan være en feil i Klagekompis.\n\n${context}\n\nHva er feil:\n`;
  const { href } = mailtoLink('Feil i Klagekompis', body, FEEDBACK_EMAIL);
  return (
    <a href={href} className="small">
      Meld fra om feil
    </a>
  );
}
