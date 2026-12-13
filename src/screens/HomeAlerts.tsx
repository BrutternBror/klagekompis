import { Link } from 'react-router-dom';
import { BellIcon, ChevronRight, ShieldIcon } from '../components/Icons';
import { updateSettings } from '../db/repo';
import type { HomeAlert } from '../lib/alerts';
import { formatDateNo } from '../lib/format';

/** How many warnings we show before "og N til", so the home screen stays calm. */
const MAX_SHOWN = 3;

function alertText(a: HomeAlert): { title: string; sub: string } {
  if (a.kind === 'no_reply') {
    const store = a.storeName || 'Butikken';
    return {
      title: `${store} har ikke svart`,
      sub: `${a.itemName} · send en påminnelse`,
    };
  }
  const when =
    a.daysLeft === 0 ? 'i dag' : a.daysLeft === 1 ? 'i morgen' : `om ${a.daysLeft} dager`;
  return {
    title: `${a.mayBeLonger ? 'Fristen kan gå ut' : 'Fristen går ut'} ${when}`,
    sub: `${a.itemName} · ${formatDateNo(a.date)}`,
  };
}

/** Warnings at the top of the home screen (chapter 8). */
export function HomeAlerts({ alerts }: { alerts: HomeAlert[] }) {
  if (alerts.length === 0) return null;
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
      </ul>
      {more > 0 && (
        <p className="small muted alerts-more">
          Og {more} {more === 1 ? 'varsel' : 'varsler'} til i listen under.
        </p>
      )}
    </section>
  );
}

/** Reminder every 30 days to take a backup, since the data only lives on this phone. */
export function BackupReminder() {
  return (
    <section className="card backup-reminder" aria-label="Sikkerhetskopi">
      <div className="backup-reminder__head">
        <span className="tile-icon">
          <ShieldIcon />
        </span>
        <div>
          <h3>Ta en sikkerhetskopi</h3>
          <p className="small muted">
            Kvitteringene dine ligger bare på denne telefonen. Slettes nettleserdataene, blir de
            borte.
          </p>
        </div>
      </div>
      <div className="backup-reminder__actions">
        <Link to="/innstillinger" className="btn btn--small">
          Ta kopi nå
        </Link>
        <button
          type="button"
          className="btn btn--secondary btn--small"
          onClick={() => void updateSettings({ backupReminderSnoozedAt: new Date().toISOString() })}
        >
          Ikke nå
        </button>
      </div>
    </section>
  );
}
