import { useState } from 'react';
import { copyText, findPlaceholders, mailtoLink } from '../lib/share';

const PLACEHOLDER_HELP: Record<string, string> = {
  '[DATO]': 'datoen',
  '[ORDRENUMMER]': 'ordrenummeret',
  '[DITT NAVN]': 'navnet ditt',
  '[BESKRIV FEILEN]': 'hva som er feil',
  '[BUTIKK]': 'navnet på butikken',
  '[KJØPSDATO]': 'kjøpsdatoen',
  '[BUTIKKENS BEGRUNNELSE]': 'hva butikken svarte',
  '[HVOR LENGE]': 'hvor lenge du har brukt varen, f.eks. «ett år»',
  '[PRISAVSLAG ELLER HEVING]': 'om du vil ha prisavslag eller pengene tilbake (heving)',
  '[BILDER ELLER VIDEO]': 'bilder eller video av feilen, eller fjern setningen',
};

/** "Åpne i e-post" and "Kopier" for a finished letter, with a check for unfilled placeholders. */
export function LetterActions({ subject, body }: { subject: string; body: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const mail = mailtoLink(subject, body);
  const missing = findPlaceholders(body);

  async function copy() {
    const ok = await copyText(`${body}`);
    setMessage(ok ? 'Brevet er kopiert.' : 'Kunne ikke kopiere. Merk teksten og kopier den selv.');
  }

  async function openMailWithoutBody() {
    const ok = await copyText(body);
    setMessage(
      ok
        ? 'Brevet er for langt til å legges rett inn. Det er kopiert: lim det inn i e-posten.'
        : 'Brevet er for langt til å legges rett inn. Kopier det, og lim det inn i e-posten.',
    );
    window.location.href = mail.href;
  }

  return (
    <div className="stack">
      {missing.length > 0 && (
        <div className="card card--warn" role="status">
          <p>
            <strong>Fyll inn før du sender:</strong>{' '}
            {missing.map((p) => `${p} (${PLACEHOLDER_HELP[p] ?? 'mangler'})`).join(', ')}
          </p>
        </div>
      )}
      {mail.includesBody ? (
        <a className="btn" href={mail.href}>
          Åpne i e-post
        </a>
      ) : (
        <button type="button" className="btn" onClick={openMailWithoutBody}>
          Åpne i e-post
        </button>
      )}
      <button type="button" className="btn btn--secondary" onClick={copy}>
        Kopier brevet
      </button>
      {message && (
        <p className="status" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
