import { useState } from 'react';
import { Link } from 'react-router-dom';
import { followUpEvent, icsFileName } from '../../calendar/ics';
import { CalendarButton } from '../../components/CalendarButton';
import { deleteComplaint, isWaitingTooLong, resolveComplaint } from '../../db/complaints';
import type { Complaint } from '../../db/db';
import { copyText } from '../../lib/share';
import { REMEDY_SHORT } from '../../rules/templates';
import { formatDateNo } from '../../rules/text';

/** The complaint on the item screen: status, the letter, and what to do next. */
export function ComplaintCard({
  complaint,
  purchaseId,
  itemName,
  storeName,
}: {
  complaint: Complaint & { id: number };
  purchaseId: number;
  itemName: string;
  storeName: string;
}) {
  const [copied, setCopied] = useState(false);
  const sent = complaint.sentAt ? formatDateNo(complaint.sentAt) : '';

  if (complaint.status === 'resolved') {
    return (
      <div className="card">
        <span className="pill pill--ok">
          <span className="pill__dot" />
          Saken er løst
        </span>
        <p>Du klaget {sent}.</p>
      </div>
    );
  }

  const late = isWaitingTooLong(complaint);
  const replied = complaint.status === 'store_replied';
  const escalated = complaint.status === 'escalated';
  const pill = escalated
    ? 'Sendt til Forbrukertilsynet'
    : replied
      ? 'Butikken har svart'
      : late
        ? 'Ingen svar ennå'
        : 'Venter på svar';
  return (
    <div className="card">
      <span className={`pill${late ? ' pill--warn' : ''}`}>
        <span className="pill__dot" />
        {pill}
      </span>
      <h3>Klage sendt {sent}</h3>
      <p>
        Du ba om {REMEDY_SHORT[complaint.remedy]}.{!replied && !escalated && ' '}
        {!replied &&
          !escalated &&
          (late
            ? 'Butikken har ikke svart på 14 dager. Send en påminnelse.'
            : complaint.followUpAt &&
              `Butikken bør svare innen ${formatDateNo(complaint.followUpAt)}.`)}
      </p>

      {replied || escalated ? (
        <Link to={`/vare/${purchaseId}/vurdering`} className="btn">
          Se vurderingen
        </Link>
      ) : (
        <Link to={`/vare/${purchaseId}/svar`} className={late ? 'btn btn--secondary' : 'btn'}>
          Fått svar fra butikken?
        </Link>
      )}
      {late && (
        <Link to={`/vare/${purchaseId}/purring`} className="btn">
          Lag påminnelse
        </Link>
      )}
      {complaint.status === 'sent' && !late && complaint.followUpAt && (
        <CalendarButton
          label="Påminnelse i kalenderen"
          fileName={icsFileName('svar', itemName)}
          events={[
            followUpEvent({
              complaintId: complaint.id,
              itemName,
              storeName,
              followUpAt: complaint.followUpAt,
            }),
          ]}
        />
      )}

      <details className="disclosure">
        <summary>Se brevet</summary>
        <div className="disclosure__body">
          <p className="letter-text">{complaint.letterText}</p>
          <button
            type="button"
            className="btn btn--secondary btn--small"
            onClick={async () => setCopied(await copyText(complaint.letterText))}
          >
            {copied ? 'Kopiert' : 'Kopier brevet'}
          </button>
        </div>
      </details>

      <button
        type="button"
        className="btn btn--secondary"
        onClick={() => {
          if (window.confirm('Er saken løst? Da markerer vi klagen som ferdig.')) {
            void resolveComplaint(complaint.id);
          }
        }}
      >
        Saken er løst
      </button>
      <button
        type="button"
        className="text-button text-button--quiet"
        onClick={() => {
          if (
            window.confirm(
              'Vil du slette klagen? Brevet du har sendt, blir ikke borte hos butikken.',
            )
          ) {
            void deleteComplaint(complaint.id);
          }
        }}
      >
        Slett klagen
      </button>
    </div>
  );
}
