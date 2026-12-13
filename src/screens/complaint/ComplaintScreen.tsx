import { format } from 'date-fns';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BackButton, BackLink } from '../../components/BackLink';
import { LetterTextarea } from '../../components/LetterTextarea';
import { LetterActions } from '../../components/LetterActions';
import { ChevronRight } from '../../components/Icons';
import { RuleLink } from '../../components/RuleLink';
import { markComplaintSent } from '../../db/complaints';
import { usePurchase, useSettings } from '../../db/hooks';
import { updateSettings } from '../../db/repo';
import { deadlineStatusAt } from '../../rules/deadline';
import { getProblems, OTHER_PROBLEM_ID, type ProblemOption } from '../../rules/problems';
import { firstComplaintLetter, REMEDY_SHORT } from '../../rules/templates';
import { fillUserDetails } from '../../rules/templates/fill';
import { formatDateNo } from '../../rules/text';
import type { Remedy } from '../../rules/types';

type Step = 'problem' | 'remedy' | 'letter';

const REMEDIES: { id: Remedy; title: string; sub: string }[] = [
  { id: 'repair', title: 'Reparasjon', sub: 'Butikken fikser varen uten kostnad' },
  { id: 'replacement', title: 'Ny vare', sub: 'Du får en ny, lik vare' },
];

/** Days between two ISO dates (b − a). */
function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

export function ComplaintScreen() {
  const { id } = useParams();
  const purchaseId = Number(id);
  const view = usePurchase(purchaseId);
  const settings = useSettings();
  const navigate = useNavigate();
  const todayIso = format(new Date(), 'yyyy-MM-dd');

  const [step, setStep] = useState<Step>('problem');
  const [problem, setProblem] = useState<ProblemOption | null>(null);
  const [remedy, setRemedy] = useState<Remedy>('repair');
  const [discoveredAt, setDiscoveredAt] = useState(todayIso);
  const [description, setDescription] = useState('');
  const [name, setName] = useState<string | null>(null);
  const [editedLetter, setEditedLetter] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (view === undefined || settings === undefined) return <main className="screen" />;
  const back = <BackLink to={`/vare/${purchaseId}`} label="Tilbake" />;
  if (view === null) {
    return (
      <main className="screen">
        <BackLink to="/" label="Kvitteringer" />
        <h2>Fant ikke varen</h2>
      </main>
    );
  }

  const { purchase, receipt, deadline } = view;
  const deadlineStatus = deadlineStatusAt(deadline, todayIso);

  if (deadlineStatus === 'outside') {
    return (
      <main className="screen">
        {back}
        <h2>Fristen for å klage er ute</h2>
        <div className="card">
          <p>
            Reklamasjonsfristen for {purchase.name} gikk ut {formatDateNo(deadline.longestDeadline)}
            . Etter fristen har du ikke lenger krav etter forbrukerkjøpsloven, og butikken kan
            avvise klagen.
          </p>
          <p className="small muted">
            Du kan likevel spørre butikken pent om de vil hjelpe. Noen butikker gjør det.
          </p>
          <RuleLink id="R01" />
        </div>
      </main>
    );
  }

  const userName = name ?? settings.name;
  const isOther = problem?.id === OTHER_PROBLEM_ID;
  const letter = firstComplaintLetter({
    productName: purchase.name,
    storeName: receipt.storeName,
    purchaseDate: receipt.purchaseDate,
    orderNumber: receipt.orderNumber,
    pronoun: purchase.pronoun,
    problem,
    remedy,
    userName,
    deadline,
  });
  const generated = fillUserDetails(letter.body, {
    discoveredAt,
    problemDescription: isOther ? description : null,
    name: userName,
  });
  const body = editedLetter ?? generated;
  const daysSinceDiscovery = discoveredAt ? daysBetween(discoveredAt, todayIso) : 0;

  async function sent() {
    if (!problem || saving) return;
    setSaving(true);
    if (name !== null && name.trim() !== settings?.name) {
      await updateSettings({ name: name.trim() });
    }
    await markComplaintSent({ purchaseId, problem: problem.id, remedy, letterText: body });
    navigate(`/vare/${purchaseId}/sendt`, { replace: true });
  }

  return (
    <main className="screen">
      {step === 'problem' ? (
        back
      ) : (
        <BackButton
          label="Tilbake"
          onClick={() => setStep(step === 'letter' ? 'remedy' : 'problem')}
        />
      )}

      {step === 'problem' && (
        <>
          <StepHeader step={1} title="Hva er feil?" sub={`Klage på ${purchase.name}`} />
          <div className="group">
            {getProblems(purchase.category).map((p) => (
              <button
                key={p.id}
                type="button"
                className="group-row"
                onClick={() => {
                  setProblem(p);
                  setEditedLetter(null);
                  setStep('remedy');
                }}
              >
                <span className="group-row__main">
                  <span className="group-row__title">{p.label}</span>
                </span>
                <span className="group-row__chevron">
                  <ChevronRight />
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 'remedy' && (
        <>
          <StepHeader step={2} title="Hva vil du ha?" sub={problem?.label ?? ''} />
          <div className="group">
            {REMEDIES.map((r) => (
              <button
                key={r.id}
                type="button"
                className="group-row"
                onClick={() => {
                  setRemedy(r.id);
                  setEditedLetter(null);
                  setStep('letter');
                }}
              >
                <span className="group-row__main">
                  <span className="group-row__title">{r.title}</span>
                  <span className="group-row__sub">{r.sub}</span>
                </span>
                <span className="group-row__chevron">
                  <ChevronRight />
                </span>
              </button>
            ))}
          </div>
          <p className="small muted">
            Du velger selv. Butikken kan bare velge noe annet hvis ditt valg er umulig eller blir
            urimelig dyrt for dem.
          </p>
        </>
      )}

      {step === 'letter' && problem && (
        <>
          <StepHeader
            step={3}
            title="Klagebrevet ditt"
            sub={`${problem.label} · ${REMEDY_SHORT[remedy]}`}
          />

          {deadlineStatus === 'only_if_five' && (
            <div className="card card--warn">
              <p>
                Det er over to år siden du fikk varen. Du kan bare klage hvis den er ment å vare
                vesentlig lenger enn to år. Da er fristen fem år.
              </p>
            </div>
          )}

          <div className="card">
            {isOther && (
              <div className="field">
                <label htmlFor="c-desc">Hva er feil?</label>
                <input
                  id="c-desc"
                  value={description}
                  placeholder="For eksempel: Hælen har løsnet"
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setEditedLetter(null);
                  }}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="c-date">Når oppdaget du feilen?</label>
              <input
                id="c-date"
                type="date"
                value={discoveredAt}
                min={receipt.purchaseDate}
                max={todayIso}
                onChange={(e) => {
                  setDiscoveredAt(e.target.value);
                  setEditedLetter(null);
                }}
              />
              {daysSinceDiscovery > 60 && (
                <span className="field__hint">
                  Det er over to måneder siden. Send klagen så snart du kan.
                </span>
              )}
            </div>
            <div className="field">
              <label htmlFor="c-name">Navnet ditt</label>
              <input
                id="c-name"
                value={userName}
                autoComplete="name"
                onChange={(e) => {
                  setName(e.target.value);
                  setEditedLetter(null);
                }}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="c-letter">Brevet (du kan endre teksten)</label>
            <LetterTextarea id="c-letter" value={body} onChange={setEditedLetter} />
            {editedLetter !== null && (
              <button type="button" className="text-button" onClick={() => setEditedLetter(null)}>
                Tilbakestill brevet
              </button>
            )}
          </div>

          <p className="small muted">
            Send brevet til butikkens kundeservice. E-postadressen står ofte på kvitteringen eller
            nettsiden deres.
          </p>
          <LetterActions subject={letter.subject} body={body} />

          <hr className="divider" />
          <button type="button" className="btn btn--dark" onClick={sent} disabled={saving}>
            Jeg har sendt klagen
          </button>
        </>
      )}
    </main>
  );
}

/** "Steg 1 av 3" with a small progress bar, the question and what it is about. */
function StepHeader({ step, title, sub }: { step: number; title: string; sub: string }) {
  return (
    <div className="step-head">
      <div className="steps-bar" aria-label={`Steg ${step} av 3`}>
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= step ? 'is-done' : ''} />
        ))}
      </div>
      <h2>{title}</h2>
      {sub && <span className="meta">{sub}</span>}
    </div>
  );
}
