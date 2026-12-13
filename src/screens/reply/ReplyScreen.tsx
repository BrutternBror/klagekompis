import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BackButton, BackLink } from '../../components/BackLink';
import { saveStoreReply } from '../../db/complaints';
import { useLatestComplaint, usePurchase, useSettings } from '../../db/hooks';
import { prepareImage } from '../../ocr/preprocess';
import { recognizeText, warmUpOcr } from '../../ocr/tesseract';
import { classifyReply, type ClassifiedReply } from '../../parsers/replyClassifier';
import { REASON_CODES, type ReasonCode } from '../../rules/types';
import { REASON_LABELS } from '../../rules/verdicts';
import { assessFor } from './assess';

type Step = 'input' | 'reading' | 'confirm' | 'choose' | 'fee';

/** "Fått svar fra butikken?": paste or photograph the reply, then confirm what it says. */
export function ReplyScreen() {
  const { id } = useParams();
  const purchaseId = Number(id);
  const navigate = useNavigate();
  const view = usePurchase(purchaseId);
  const complaint = useLatestComplaint(purchaseId);
  const settings = useSettings();

  const [step, setStep] = useState<Step>('input');
  const [text, setText] = useState('');
  const [image, setImage] = useState<Blob | null>(null);
  const [result, setResult] = useState<ClassifiedReply | null>(null);
  const [codes, setCodes] = useState<ReasonCode[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const readId = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => warmUpOcr(), []);

  if (view === undefined || complaint === undefined || settings === undefined) {
    return <main className="screen" />;
  }
  if (!view || !complaint) {
    return (
      <main className="screen">
        <BackLink to={`/vare/${purchaseId}`} label="Tilbake" />
        <h2>Fant ingen klage</h2>
        <p>Du må sende en klage før du kan legge inn svaret fra butikken.</p>
      </main>
    );
  }
  const store = view.receipt.storeName || 'butikken';

  function read(value: string) {
    const r = classifyReply(value);
    setResult(r);
    if (r.reasonCodes[0] === 'other') {
      setCodes([]);
      setStep('choose');
    } else {
      setCodes(r.reasonCodes);
      setStep('confirm');
    }
  }

  async function readImage(file: File) {
    const myId = ++readId.current;
    setError(null);
    setProgress(0);
    setStep('reading');
    try {
      const prepared = await prepareImage(file);
      const ocr = await recognizeText(prepared.ocrImage, (p) => setProgress(p.progress));
      if (myId !== readId.current) return; // cancelled
      setImage(prepared.storedImage);
      setText(ocr.trim());
      if (ocr.trim().length < 20) {
        setError(
          'Vi fant nesten ingen tekst i bildet. Prøv et skarpere bilde, eller lim inn teksten.',
        );
        setStep('input');
        return;
      }
      read(ocr);
    } catch {
      if (myId !== readId.current) return;
      setError(
        navigator.onLine
          ? 'Vi klarte ikke å lese bildet. Prøv igjen, eller lim inn teksten.'
          : 'Telefonen er uten nett, og tekstgjenkjenningen er ikke lastet ned ennå. Lim inn teksten, eller prøv igjen med nett.',
      );
      setStep('input');
    }
  }

  async function finish(feeAgreed: boolean | null) {
    if (!view || !complaint || !settings || saving) return;
    setSaving(true);
    const reasonCodes: ReasonCode[] = codes.length > 0 ? codes : ['other'];
    const { assessment, letterBody } = assessFor(view, complaint, settings, {
      reasonCodes,
      feeAgreed,
    });
    await saveStoreReply({
      complaintId: complaint.id,
      rawText: text,
      image,
      reasonCodes,
      detectedReasonCodes: result?.reasonCodes ?? [],
      feeAgreed,
      verdict: assessment.level,
      ruleIds: assessment.ruleIds,
      suggestedReply: letterBody,
    });
    navigate(`/vare/${purchaseId}/vurdering`, { replace: true });
  }

  function confirmed() {
    if (codes.includes('no_fault_found_fee')) setStep('fee');
    else void finish(null);
  }

  const back =
    step === 'input' ? (
      <BackLink to={`/vare/${purchaseId}`} label="Avbryt" />
    ) : (
      <BackButton
        label={step === 'reading' ? 'Avbryt' : 'Tilbake'}
        onClick={() => {
          readId.current++;
          setStep(
            step === 'fee' ? (result?.reasonCodes[0] === 'other' ? 'choose' : 'confirm') : 'input',
          );
        }}
      />
    );

  return (
    <main className="screen">
      {back}

      {step === 'input' && (
        <>
          <div className="step-head">
            <h2>Hva svarte {store}?</h2>
            <span className="meta">Klage på {view.purchase.name}</span>
          </div>
          <div className="field">
            <label htmlFor="reply-text">Lim inn svaret</label>
            <textarea
              id="reply-text"
              className="reply-input"
              rows={7}
              value={text}
              placeholder="Kopier teksten fra e-posten og lim den inn her."
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          {error && (
            <p className="status status--error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="btn"
            disabled={text.trim().length === 0}
            onClick={() => read(text)}
          >
            Les svaret
          </button>
          <div className="or-divider">
            <span>eller</span>
          </div>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => fileRef.current?.click()}
          >
            Bruk et bilde eller skjermbilde
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void readImage(file);
            }}
          />
          <button
            type="button"
            className="text-button text-button--quiet"
            onClick={() => {
              setResult(null);
              setCodes([]);
              setStep('choose');
            }}
          >
            Velg selv hva butikken sier
          </button>
        </>
      )}

      {step === 'reading' && (
        <div className="card reading" role="status">
          <h3>Leser svaret …</h3>
          <div className="bar" aria-hidden="true">
            <div className="bar__fill" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="small muted">Bildet leses på telefonen din og sendes ikke noe sted.</p>
        </div>
      )}

      {step === 'confirm' && result && (
        <>
          <div className="step-head">
            <h2>Stemmer dette?</h2>
            <span className="meta">Vi leste at {store} sier:</span>
          </div>
          <div className="group">
            {codes.map((c) => (
              <div key={c} className="group-row" style={{ cursor: 'default' }}>
                <span className="group-row__main">
                  <span className="group-row__title">{REASON_LABELS[c]}</span>
                </span>
              </div>
            ))}
          </div>
          {result.rawText.trim() && (
            <div className="card">
              <span className="meta">Fra svaret</span>
              <p className="reply-text reply-text--clamp">
                <Highlighted text={result.rawText} marks={result.matchedPhrases} />
              </p>
            </div>
          )}
          <button type="button" className="btn" onClick={confirmed} disabled={saving}>
            Ja, det stemmer
          </button>
          <button type="button" className="btn btn--secondary" onClick={() => setStep('choose')}>
            Nei, jeg velger selv
          </button>
        </>
      )}

      {step === 'choose' && (
        <>
          <div className="step-head">
            <h2>Hva sier {store}?</h2>
            <span className="meta">
              {result
                ? 'Vi fant ingen kjente grunner i svaret. Velg det som passer best.'
                : 'Velg det som passer best. Du kan velge flere.'}
            </span>
          </div>
          <div className="group">
            {REASON_CODES.filter((c) => c !== 'other').map((c) => (
              <label key={c} className="group-row check-row">
                <input
                  type="checkbox"
                  checked={codes.includes(c)}
                  onChange={(e) =>
                    setCodes(e.target.checked ? [...codes, c] : codes.filter((x) => x !== c))
                  }
                />
                <span className="group-row__title">{REASON_LABELS[c]}</span>
              </label>
            ))}
          </div>
          <button type="button" className="btn" onClick={confirmed} disabled={saving}>
            {codes.length === 0 ? 'Ingen av disse' : 'Se vurderingen'}
          </button>
        </>
      )}

      {step === 'fee' && (
        <>
          <div className="step-head">
            <h2>Sa butikken fra om gebyret først?</h2>
            <span className="meta">
              Fikk du tydelig beskjed om at du selv måtte betale for undersøkelsen, før du leverte
              varen? Sjekk gjerne innleveringsskjemaet.
            </span>
          </div>
          <div className="group">
            <ChoiceRow onClick={() => void finish(true)}>Ja, de sa fra</ChoiceRow>
            <ChoiceRow onClick={() => void finish(false)}>Nei</ChoiceRow>
            <ChoiceRow onClick={() => void finish(null)}>Vet ikke</ChoiceRow>
          </div>
          <p className="small muted">
            Se på innleveringsskjemaet eller kvitteringen du fikk da du leverte varen.
          </p>
        </>
      )}
    </main>
  );
}

function ChoiceRow({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="group-row" onClick={onClick}>
      <span className="group-row__main">
        <span className="group-row__title">{children}</span>
      </span>
    </button>
  );
}

/** The reply text with the words we reacted to marked. */
function Highlighted({ text, marks }: { text: string; marks: { start: number; end: number }[] }) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const m of [...marks].sort((a, b) => a.start - b.start)) {
    if (m.start < at) continue;
    parts.push(text.slice(at, m.start));
    parts.push(<mark key={m.start}>{text.slice(m.start, m.end)}</mark>);
    at = m.end;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}
