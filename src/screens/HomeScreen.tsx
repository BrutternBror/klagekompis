import { Link } from 'react-router-dom';
import {
  CategoryIcon,
  ChevronRight,
  PlusIcon,
  ReceiptIcon,
  SettingsIcon,
} from '../components/Icons';
import {
  useAllComplaints,
  useAllPurchases,
  useFirstDataAt,
  useSettings,
  type PurchaseView,
} from '../db/hooks';
import { backupReminderDue, homeAlerts } from '../lib/alerts';
import { BackupReminder, HomeAlerts } from './HomeAlerts';
import { deadlineState, formatNok, shortTimeLeft } from '../lib/format';

function sortViews(views: PurchaseView[], today: Date): PurchaseView[] {
  return [...views].sort((a, b) => {
    const ea = deadlineState(a.deadline, today) === 'expired' ? 1 : 0;
    const eb = deadlineState(b.deadline, today) === 'expired' ? 1 : 0;
    if (ea !== eb) return ea - eb;
    return a.deadline.longestDeadline.localeCompare(b.deadline.longestDeadline);
  });
}

export function HomeScreen() {
  const views = useAllPurchases();
  const complaints = useAllComplaints();
  const settings = useSettings();
  const firstDataAt = useFirstDataAt();
  const today = new Date();
  const alerts = views && complaints ? homeAlerts(views, complaints, today) : [];
  const showBackup =
    settings !== undefined &&
    firstDataAt !== undefined &&
    backupReminderDue(settings, firstDataAt, today);
  const sorted = views ? sortViews(views, today) : [];
  const active = sorted.filter((v) => deadlineState(v.deadline, today) !== 'expired');
  const expired = sorted.filter((v) => deadlineState(v.deadline, today) === 'expired');

  return (
    <main className="screen">
      <div className="top-bar">
        <h1>Klagekompis</h1>
        <Link to="/innstillinger" className="icon-button" aria-label="Innstillinger">
          <SettingsIcon />
        </Link>
      </div>

      {views === undefined ? null : views.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <Summary views={active} />
          <HomeAlerts alerts={alerts} />
          {showBackup && <BackupReminder />}
          {active.length > 0 && (
            <>
              <h2 className="section-title">Dine varer</h2>
              <ItemList views={active} today={today} />
            </>
          )}
          {expired.length > 0 && (
            <>
              <h2 className="section-title">Fristen er ute</h2>
              <ItemList views={expired} today={today} />
            </>
          )}
        </>
      )}

      <div className="sticky-action">
        <Link to="/legg-til" className="btn">
          <PlusIcon />
          <span>Legg til kvittering</span>
        </Link>
      </div>
    </main>
  );
}

function EmptyState() {
  return (
    <div className="card empty">
      <div className="empty__art">
        <ReceiptIcon />
      </div>
      <h3>Ingen kvitteringer ennå</h3>
      <p>
        Legg inn noe du har kjøpt, så holder vi styr på hvor lenge du kan klage. Start gjerne med
        mobil, PC eller TV.
      </p>
    </div>
  );
}

function Summary({ views }: { views: PurchaseView[] }) {
  const value = views.reduce((sum, v) => sum + (v.purchase.price ?? 0), 0);
  const open = views.filter((v) => v.purchase.status === 'complaint_open').length;
  return (
    <section className="hero" aria-label="Oversikt">
      <span className="hero__label">Du har klagerett på varer for</span>
      <span className="hero__value">{formatNok(value)}</span>
      <div className="hero__chips">
        <span className="hero__chip">
          {views.length} {views.length === 1 ? 'vare' : 'varer'}
        </span>
        {open > 0 && (
          <span className="hero__chip">
            {open} {open === 1 ? 'klage' : 'klager'} sendt
          </span>
        )}
      </div>
    </section>
  );
}

function ItemList({ views, today }: { views: PurchaseView[]; today: Date }) {
  return (
    <ul className="group">
      {views.map((v) => (
        <li key={v.purchase.id}>
          <ItemRow view={v} today={today} />
        </li>
      ))}
    </ul>
  );
}

function ItemRow({ view, today }: { view: PurchaseView; today: Date }) {
  const { purchase, receipt, deadline } = view;
  const state = deadlineState(deadline, today);
  const left = shortTimeLeft(deadline, today);
  const sub =
    purchase.status === 'complaint_open'
      ? `${receipt.storeName} · Klage sendt`
      : [receipt.storeName, purchase.price != null ? formatNok(purchase.price) : null]
          .filter(Boolean)
          .join(' · ');
  const tone =
    state === 'soon' ? ' tile-icon--soon' : state === 'expired' ? ' tile-icon--muted' : '';
  const valueTone =
    state === 'soon'
      ? ' group-row__value--soon'
      : state === 'expired'
        ? ' group-row__value--muted'
        : '';
  return (
    <Link to={`/vare/${purchase.id}`} className="group-row">
      <span className={`tile-icon${tone}`}>
        <CategoryIcon category={purchase.category} />
      </span>
      <span className="group-row__main">
        <span className="group-row__title">{purchase.name}</span>
        <span className="group-row__sub">{sub}</span>
      </span>
      <span className="group-row__end">
        <span className={`group-row__value${valueTone}`}>{left.value}</span>
        <span className="group-row__hint">{left.hint}</span>
      </span>
      <span className="group-row__chevron">
        <ChevronRight />
      </span>
    </Link>
  );
}
