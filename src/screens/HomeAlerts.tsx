import { Link } from 'react-router-dom';
import { BellIcon, ChevronRight, ShieldIcon } from '../components/Icons';
import { updateSettings } from '../db/repo';
import type { HomeAlert } from '../lib/alerts';
import { formatDateNo } from '../lib/format';

/** How many warnings we show, so the home screen stays calm. The list below shows the rest. */
const MAX_SHOWN = 2;

function alertText(a: HomeAlert): { title: string; sub: string } {
  if (a.kind === 'no_reply') {
    const store = a.storeName || 'Butikken';
    return { title: `${store} har ikke svart`, sub: `${a.itemName} · send en påminnelse` };
  }
  const when =
    a.daysLeft === 0 ? 'i dag' : a.daysLeft === 1 ? 'i morgen' : `om ${a.daysLeft} dager`;
  return {
    title: `${a.mayBeLonger ? 'Fristen kan gå ut' : 'Fristen går ut'} ${when}`,
    sub: `${a.itemName} · ${formatDateNo(a.date)}`,
  };
}

/**
 * One card at the top of the home screen with what needs attention (chapters 7 and 8):
 * deadlines less than 60 days away, complaints without a reply, and the backup reminder.
 */
export function HomeAlerts({ alerts, backupDue }: { alerts: HomeAlert[]; backupDue: boolean }) {
  if (alerts.length === 0 && !backupDue) return null;
  const shown = alerts.slice(0, MAX_SHOWN);
  const more = alerts.length - shown.length;
  return (
    <section aria-label="Varsler">
      <ul className="group group--warn">
        {shown.map((a) => {
          const { title, sub } = alertText(a);
          const to =
            a.kind === 'no_reply' ? `/vare/${a.purchaseId}/purring` : `/vare/${a.purchaseId}`;
          return (
            <li key={`${a.kind}-${a.purchaseId}`}>
              <Link to={to} className="group-row">
                <span className="tile-icon tile-icon--soon">
                  <BellIcon />
                </span>
                <span className="group-row__main">
                  <span className="group-row__title">{title}</span>
                  <span className="group-row__sub">{sub}</span>
                </span>
                <span className="group-row__chevron">
                  <ChevronRight />
                </span>
              </Link>
            </li>
          );
        })}
        {backupDue && (
          <li className="backup-row">
            <Link to="/innstillinger" className="group-row">
              <span className="tile-icon">
                <ShieldIcon />
              </span>
              <span className="group-row__main">
                <span className="group-row__title">Ta en sikkerhetskopi</span>
                <span className="group-row__sub">Dataene ligger bare på denne telefonen</span>
              </span>
            </Link>
            <button
              type="button"
              className="text-button backup-row__later"
              onClick={() =>
                void updateSettings({ backupReminderSnoozedAt: new Date().toISOString() })
              }
            >
              Ikke nå
            </button>
          </li>
        )}
      </ul>
      {more > 0 && (
        <p className="small muted alerts-more">
          {more} {more === 1 ? 'frist til' : 'frister til'} er merket i listen under.
        </p>
      )}
    </section>
  );
}
