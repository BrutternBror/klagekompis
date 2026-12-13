import { useState } from 'react';
import { FEEDBACK_EMAIL } from '../config';
import { READING_REPORT_SUBJECT } from '../learning/report';
import { copyText, mailtoLink } from '../lib/share';
import { CheckIcon } from './Icons';

/** At most this many corrections are listed; the report itself has all of them. */
const MAX_LISTED = 4;

/**
 * Shown after saving a photo receipt the user had to correct. Tells the user the app remembers
 * the correction on this phone, and offers an error report so the reading can be improved for
 * everyone. Nothing is sent unless the user sends it themselves.
 */
export function ReadingReport({
  corrections,
  report,
  onDone,
}: {
  corrections: string[];
  report: string;
  onDone: () => void;
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'copy_failed' | 'opened'>('idle');
  const listed = corrections.slice(0, MAX_LISTED);
  const more = corrections.length - listed.length;

  async function send() {
    const link = mailtoLink(READING_REPORT_SUBJECT, report, FEEDBACK_EMAIL);
    if (!link.includesBody) {
      const ok = await copyText(report);
      setStatus(ok ? 'copied' : 'copy_failed');
    } else {
      setStatus('opened');
    }
    window.location.href = link.href;
  }

  async function copy() {
    setStatus((await copyText(report)) ? 'copied' : 'copy_failed');
  }

  return (
    <div className="stack-lg">
      <div className="done-head">
        <div className="sent-check" aria-hidden="true">
          <CheckIcon />
        </div>
        <h2>Kvitteringen er lagret</h2>
        <p className="muted">
          Du rettet noe appen leste feil. Appen husker rettelsen på denne telefonen.
        </p>
      </div>

      <div className="card stack">
        <h3>Vil du sende en feilrapport?</h3>
        <ul className="list small">
          {listed.map((c) => (
            <li key={c}>{c}</li>
          ))}
          {more > 0 && <li>Og {more} til</li>}
        </ul>
        <p className="small muted">
          Med rapporten kan vi gjøre lesingen bedre for alle. Den inneholder teksten fra
          kvitteringen, så se over den før du sender.
        </p>
        <details className="disclosure">
          <summary>Se hva rapporten inneholder</summary>
          <div className="disclosure__body">
            <textarea
              className="ocr-text"
              readOnly
              value={report}
              rows={10}
              aria-label="Feilrapporten"
            />
          </div>
        </details>
        {FEEDBACK_EMAIL ? (
          <>
            <button type="button" className="btn" onClick={() => void send()}>
              Send feilrapport
            </button>
            <button type="button" className="text-button" onClick={() => void copy()}>
              Kopier i stedet
            </button>
          </>
        ) : (
          <button type="button" className="btn" onClick={() => void copy()}>
            Kopier feilrapport
          </button>
        )}
        <p className="small muted" role="status">
          {status === 'copied' &&
            (FEEDBACK_EMAIL
              ? `Rapporten er kopiert. Lim den inn i en e-post til ${FEEDBACK_EMAIL}.`
              : 'Rapporten er kopiert. Send den til den som ga deg appen, for eksempel på SMS.')}
          {status === 'copy_failed' &&
            'Vi fikk ikke kopiert. Åpne «Se hva rapporten inneholder» og kopier teksten der.'}
        </p>
      </div>

      <button type="button" className="btn btn--secondary" onClick={onDone}>
        {status === 'idle' ? 'Nei takk, ferdig' : 'Ferdig'}
      </button>
    </div>
  );
}
