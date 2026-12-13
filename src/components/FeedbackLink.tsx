import { useState } from 'react';
import { FEEDBACK_EMAIL } from '../config';
import { copyText, mailtoLink } from '../lib/share';

/**
 * «Meld fra om feil»: opens the user's e-mail app with what the app concluded, so mistakes in
 * the rules can be fixed. Only what is shown here is sent, and only if the user sends it.
 * Hidden until FEEDBACK_EMAIL is set.
 */
export function FeedbackLink({ context }: { context: string }) {
  const [copied, setCopied] = useState(false);
  if (!FEEDBACK_EMAIL) return null;
  const body = `Hei! Jeg tror det kan være en feil i Klagekompis.\n\n${context}\n\nHva er feil:\n`;
  const { href, includesBody } = mailtoLink('Feil i Klagekompis', body, FEEDBACK_EMAIL);
  return (
    <p className="small">
      <a
        href={href}
        onClick={() => {
          // Too long for a mailto: link: copy the text so the user can paste it.
          if (!includesBody) void copyText(body).then(setCopied);
        }}
      >
        Meld fra om feil
      </a>
      {copied && <span className="muted"> – teksten er kopiert, lim den inn i e-posten.</span>}
    </p>
  );
}
