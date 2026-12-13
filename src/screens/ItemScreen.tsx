import { Link, useNavigate, useParams } from 'react-router-dom';
import { BackLink } from '../components/BackLink';
import { CalendarButton } from '../components/CalendarButton';
import { deadlineEvents, icsFileName } from '../calendar/ics';
import { CategoryIcon } from '../components/Icons';
import { DeadlineBar } from '../components/DeadlineBar';
import { badgeClass } from '../lib/badge';
import { RuleLink } from '../components/RuleLink';
import { ReceiptImage } from './receipt/PhotoReceipt';
import { useLatestComplaint, usePurchase } from '../db/hooks';
import { ComplaintCard } from './complaint/ComplaintCard';
import { deletePurchase } from '../db/repo';
import { CATEGORIES } from '../rules/categories';
import { explainDeadline, explainPresumption } from '../rules/deadline';
import {
  deadlineLeftText,
  deadlineState,
  elapsedPercent,
  formatDateNo,
  formatNok,
  yearsBadge,
} from '../lib/format';

export function ItemScreen() {
  const { id } = useParams();
  const view = usePurchase(Number(id));
  const complaint = useLatestComplaint(Number(id));
  const navigate = useNavigate();

  if (view === undefined) return <main className="screen" />;
  if (view === null) {
    return (
      <main className="screen">
        <BackLink to="/" label="Kvitteringer" />
        <h2>Fant ikke varen</h2>
        <p className="muted">Den kan være slettet.</p>
      </main>
    );
  }

  const { purchase, receipt, deadline, image: receiptImage } = view;
  const today = new Date();
  const state = deadlineState(deadline, today);
  const proof = explainPresumption(deadline);
  const meta = [
    receipt.storeName,
    `kjøpt ${formatDateNo(receipt.purchaseDate)}`,
    purchase.price != null ? formatNok(purchase.price) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const yearsWord =
    deadline.certainty === 'usikker' ? '2 eller 5 år' : deadline.years === 5 ? 'fem år' : 'to år';

  async function remove() {
    if (!window.confirm(`Vil du slette «${purchase.name}»? Dette kan ikke angres.`)) return;
    await deletePurchase(purchase.id);
    navigate('/', { replace: true });
  }

  const canComplain = state !== 'expired' && (!complaint || complaint.status === 'resolved');

  return (
    <main className="screen">
      <BackLink to="/" label="Kvitteringer" />
      <div className="page-head">
        <span className="tile-icon tile-icon--lg">
          <CategoryIcon category={purchase.category} size={26} />
        </span>
        <div className="page-head__text">
          <h2>{purchase.name}</h2>
          <span className="meta">{meta}</span>
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="small muted">
            {state === 'expired' ? 'Fristen gikk ut' : 'Du kan klage til'}
          </span>
          <span className={badgeClass(state)}>{yearsBadge(deadline)}</span>
        </div>
        <span className="big-date">{formatDateNo(deadline.deadline)}</span>
        <DeadlineBar percent={elapsedPercent(deadline, today)} state={state} large />
        <span className={`left${state === 'soon' ? ' left--soon' : ''}`} style={{ fontSize: 14 }}>
          {deadlineLeftText(deadline, today)}
        </span>
        {state !== 'expired' && purchase.status === 'ok' && (
          <CalendarButton
            fileName={icsFileName('frist', purchase.name)}
            events={deadlineEvents(
              {
                purchaseId: purchase.id,
                itemName: purchase.name,
                storeName: receipt.storeName,
                deadline: deadline.longestDeadline,
                uncertain: deadline.certainty === 'usikker',
              },
              today,
            )}
          />
        )}
      </div>

      {complaint && (
        <ComplaintCard
          complaint={complaint}
          purchaseId={purchase.id}
          itemName={purchase.name}
          storeName={receipt.storeName}
        />
      )}
      {canComplain && (
        <Link to={`/vare/${purchase.id}/klag`} className="btn">
          {complaint ? 'Ny feil? Klag igjen' : 'Noe er galt – klag'}
        </Link>
      )}

      <div className="info-list">
        <details className="disclosure">
          <summary>Hvorfor {yearsWord}?</summary>
          <div className="disclosure__body">
            <p>{explainDeadline(deadline, purchase.category)}</p>
            {state !== 'expired' && (
              <p>Oppdager du en feil, si fra innen to måneder. Da er du alltid tidsnok.</p>
            )}
            <p className="small muted">Kategori: {CATEGORIES[purchase.category].label}</p>
            <RuleLink id="R01" />
          </div>
        </details>
        {state !== 'expired' && (
          <details className="disclosure">
            <summary>{proof.title}</summary>
            <div className="disclosure__body">
              <p>{proof.text}</p>
              <RuleLink id="R03" />
            </div>
          </details>
        )}
        {receiptImage && (
          <details className="disclosure">
            <summary>Vis kvitteringen</summary>
            <div className="disclosure__body">
              <ReceiptImage blob={receiptImage} alt="Kvitteringen" />
            </div>
          </details>
        )}
      </div>

      <div className="quiet-links">
        <Link to={`/vare/${purchase.id}/rediger`} className="text-button">
          Rediger varen
        </Link>
        <button type="button" className="text-button text-button--danger" onClick={remove}>
          Slett varen
        </button>
      </div>
    </main>
  );
}
