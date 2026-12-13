import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BackLink } from '../../components/BackLink';
import { LetterActions } from '../../components/LetterActions';
import { LetterTextarea } from '../../components/LetterTextarea';
import { RuleLink } from '../../components/RuleLink';
import { markEscalated } from '../../db/complaints';
import { useLatestComplaint, useLatestReply, usePurchase, useSettings } from '../../db/hooks';
import { escalationLetter } from './assess';

const FORBRUKERTILSYNET_URL = 'https://www.forbrukertilsynet.no/';

/** Help to send the case to Forbrukertilsynet for free mediation (R12). */
export function EscalateScreen() {
  const { id } = useParams();
  const purchaseId = Number(id);
  const navigate = useNavigate();
  const view = usePurchase(purchaseId);
  const complaint = useLatestComplaint(purchaseId);
  const reply = useLatestReply(complaint?.id);
  const settings = useSettings();
  const [edited, setEdited] = useState<string | null>(null);

  if (view === undefined || complaint === undefined || reply === undefined || !settings) {
    return <main className="screen" />;
  }
  if (!view || !complaint) {
    return (
      <main className="screen">
        <BackLink to={`/vare/${purchaseId}`} label="Tilbake" />
        <h2>Fant ingen klage</h2>
      </main>
    );
  }
  const { letter, body: generated } = escalationLetter(view, complaint, settings, reply);
  const body = edited ?? generated;
  const store = view.receipt.storeName || 'butikken';

  return (
    <main className="screen">
      <BackLink to={`/vare/${purchaseId}/vurdering`} label="Tilbake" />
      <div className="step-head">
        <h2>Send saken til Forbrukertilsynet</h2>
        <span className="meta">Mekling mellom deg og {store}</span>
      </div>

      <div className="card">
        <ol className="steps">
          <li>Gå til forbrukertilsynet.no og finn skjemaet for å klage på et kjøp.</li>
          <li>Lim inn teksten under når du skal beskrive saken.</li>
          <li>Legg ved kvitteringen, klagen din og svaret fra {store}.</li>
        </ol>
        <a
          href={FORBRUKERTILSYNET_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn--secondary"
        >
          Åpne forbrukertilsynet.no
        </a>
        <RuleLink id="R12" />
      </div>

      <h3 className="section-title">Teksten til klagen</h3>
      <div className="field">
        <label htmlFor="e-letter" className="visually-hidden">
          Teksten (du kan endre den)
        </label>
        <LetterTextarea id="e-letter" value={body} onChange={setEdited} />
      </div>
      <LetterActions subject={letter.subject} body={body} />

      {complaint.status !== 'escalated' && (
        <button
          type="button"
          className="btn btn--dark"
          onClick={async () => {
            await markEscalated(complaint.id);
            navigate(`/vare/${purchaseId}`);
          }}
        >
          Jeg har sendt saken
        </button>
      )}
    </main>
  );
}
