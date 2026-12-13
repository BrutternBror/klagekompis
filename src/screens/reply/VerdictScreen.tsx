import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BackLink } from '../../components/BackLink';
import { LetterActions } from '../../components/LetterActions';
import { LetterTextarea } from '../../components/LetterTextarea';
import { RuleLink } from '../../components/RuleLink';
import { resolveComplaint } from '../../db/complaints';
import { useLatestComplaint, useLatestReply, usePurchase, useSettings } from '../../db/hooks';
import { getRule } from '../../rules/library';
import { ASSESSMENT_DISCLAIMER } from '../../rules/texts';
import { FeedbackLink } from '../../components/FeedbackLink';
import type { AssessmentLevel, RuleId } from '../../rules/types';
import { LEVEL_LABELS } from '../../rules/verdicts';
import { assessFor } from './assess';

const LEVEL_TONE: Record<AssessmentLevel, string> = {
  sterk: 'verdict--good',
  ingen_konflikt: 'verdict--good',
  delvis: 'verdict--mixed',
  usikker: 'verdict--mixed',
  butikken_trolig_rett: 'verdict--store',
};

/** Our assessment of the store's reply, with the rules it builds on and a suggested answer. */
export function VerdictScreen() {
  const { id } = useParams();
  const purchaseId = Number(id);
  const view = usePurchase(purchaseId);
  const complaint = useLatestComplaint(purchaseId);
  const reply = useLatestReply(complaint?.id);
  const settings = useSettings();
  const [edited, setEdited] = useState<string | null>(null);

  if (view === undefined || complaint === undefined || reply === undefined || !settings) {
    return <main className="screen" />;
  }
  if (!view || !complaint || !reply) {
    return (
      <main className="screen">
        <BackLink to={`/vare/${purchaseId}`} label="Tilbake" />
        <h2>Fant ingen svar fra butikken</h2>
      </main>
    );
  }

  const { assessment, suggestion, letterBody } = assessFor(view, complaint, settings, {
    reasonCodes: reply.reasonCodes,
    feeAgreed: reply.feeAgreed ?? null,
  });
  const { primary } = assessment;
  const others = assessment.items.filter((i) => i !== primary);
  const store = view.receipt.storeName || 'butikken';
  const body = edited ?? letterBody ?? '';
  const canEscalate =
    complaint.status !== 'resolved' &&
    assessment.level !== 'ingen_konflikt' &&
    assessment.level !== 'butikken_trolig_rett';

  return (
    <main className="screen">
      <BackLink to={`/vare/${purchaseId}`} label={view.purchase.name} />

      <div className={`verdict ${LEVEL_TONE[assessment.level]}`}>
        <span className="verdict__label">Vår vurdering</span>
        <h2>{LEVEL_LABELS[assessment.level]}</h2>
      </div>

      <div className="card">
        <h3>{primary.title}</h3>
        <p>{primary.explanation}</p>
        <RuleList ids={primary.ruleIds} />
      </div>

      {others.map((item) => (
        <div key={item.reasonCode} className="card">
          <h3>{item.title}</h3>
          <p>{item.explanation}</p>
          <RuleList ids={item.ruleIds} />
        </div>
      ))}

      {suggestion.kind === 'letter' && (
        <>
          <h3 className="section-title">Forslag til svar</h3>
          <div className="field">
            <label htmlFor="v-letter" className="visually-hidden">
              Svaret (du kan endre teksten)
            </label>
            <LetterTextarea id="v-letter" value={body} onChange={setEdited} />
          </div>
          <LetterActions subject={suggestion.letter.subject} body={body} />
        </>
      )}

      {suggestion.kind === 'none' && complaint.status !== 'resolved' && (
        <button type="button" className="btn" onClick={() => void resolveComplaint(complaint.id)}>
          Saken er løst
        </button>
      )}

      {canEscalate && (
        <div className="card card--sand">
          <h3>Sier {store} fortsatt nei?</h3>
          <p>
            Da kan du sende saken til Forbrukertilsynet. De mekler mellom deg og butikken. Det
            koster et lite gebyr.
          </p>
          <Link to={`/vare/${purchaseId}/forbrukertilsynet`} className="btn btn--secondary">
            Send saken videre
          </Link>
        </div>
      )}

      <details className="disclosure">
        <summary>Svaret fra {store}</summary>
        <div className="disclosure__body">
          <p className="reply-text">{reply.rawText || 'Du valgte grunnen selv.'}</p>
          <Link to={`/vare/${purchaseId}/svar`} className="text-button">
            Legg inn et nytt svar
          </Link>
        </div>
      </details>

      <p className="small muted">{ASSESSMENT_DISCLAIMER}</p>
      <FeedbackLink
        context={[
          `Vare: ${view.purchase.name} (${view.purchase.category})`,
          `Butikken sier: ${reply.reasonCodes.join(', ')}`,
          ...(reply.detectedReasonCodes &&
          reply.detectedReasonCodes.join() !== reply.reasonCodes.join()
            ? [
                `Appen leste først: ${reply.detectedReasonCodes.join(', ') || '(ingenting)'}`,
                `Svaret fra butikken:\n${reply.rawText.trim().slice(0, 800)}`,
              ]
            : []),
          `Vurdering: ${LEVEL_LABELS[assessment.level]}`,
        ].join('\n')}
      />
    </main>
  );
}

function RuleList({ ids }: { ids: RuleId[] }) {
  const withSection = ids.filter((id) => getRule(id).sections.length > 0);
  if (withSection.length === 0) return null;
  return (
    <div className="rule-links">
      {withSection.map((id) => (
        <RuleLink key={id} id={id} />
      ))}
    </div>
  );
}
