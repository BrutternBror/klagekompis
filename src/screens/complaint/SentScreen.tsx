import { Link, useParams } from 'react-router-dom';
import { followUpEvent, icsFileName } from '../../calendar/ics';
import { CalendarButton } from '../../components/CalendarButton';
import { CheckIcon } from '../../components/Icons';
import { useLatestComplaint, usePurchase } from '../../db/hooks';
import { formatDateNo } from '../../rules/text';

export function SentScreen() {
  const { id } = useParams();
  const purchaseId = Number(id);
  const view = usePurchase(purchaseId);
  const complaint = useLatestComplaint(purchaseId);
  if (view === undefined || complaint === undefined) return <main className="screen" />;

  const store = view?.receipt.storeName || 'butikken';
  const replyBy = complaint?.followUpAt ? formatDateNo(complaint.followUpAt) : null;

  return (
    <main className="screen">
      <div className="done-head">
        <div className="sent-check" aria-hidden="true">
          <CheckIcon />
        </div>
        <h2>Klagen er sendt</h2>
        <p className="muted">
          Bra jobbet! Vi har lagret klagen{view ? ` på ${view.purchase.name}` : ''}.
          {replyBy && ` ${store} bør svare skriftlig innen ${replyBy}.`}
        </p>
      </div>
      <div className="card">
        <h3>Hva nå?</h3>
        <ol className="steps">
          <li>Vent på svar fra {store}.</li>
          <li>
            Har du ikke fått svar innen {replyBy ?? '14 dager'}, kan du sende en påminnelse fra
            varen.
          </li>
          <li>Når du får svar, trykk «Fått svar fra butikken?» på varen, så vurderer vi svaret.</li>
        </ol>
      </div>
      {complaint?.followUpAt && view && (
        <CalendarButton
          label="Legg påminnelse i kalenderen"
          fileName={icsFileName('svar', view.purchase.name)}
          events={[
            followUpEvent({
              complaintId: complaint.id,
              itemName: view.purchase.name,
              storeName: view.receipt.storeName,
              followUpAt: complaint.followUpAt,
            }),
          ]}
        />
      )}
      <Link to={`/vare/${purchaseId}`} className="btn">
        Tilbake til varen
      </Link>
      <Link to="/" className="btn btn--secondary">
        Til kvitteringene
      </Link>
    </main>
  );
}
