import { useId, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BackLink } from '../components/BackLink';
import { ChevronRight } from '../components/Icons';
import { useLearnedCount, useSettings } from '../db/hooks';
import { forgetCorrections } from '../learning/corrections';
import { updateSettings } from '../db/repo';
import {
  BackupError,
  backupFileName,
  deleteAllData,
  exportBackup,
  importBackup,
} from '../db/backup';
import { formatDateNo } from '../lib/format';

type Status = { kind: 'ok' | 'error'; text: string } | null;

async function saveFile(json: string, fileName: string): Promise<'shared' | 'downloaded'> {
  const file = new File([json], fileName, { type: 'application/json' });
  // On phones, the share sheet lets the user save the file to Files / Drive.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Klagekompis – sikkerhetskopi' });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      // Fall through to a normal download.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

export function SettingsScreen() {
  const settings = useSettings();
  const navigate = useNavigate();
  const uid = useId();
  const [backupStatus, setBackupStatus] = useState<Status>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function exportData() {
    setBusy(true);
    setBackupStatus(null);
    try {
      const backup = await exportBackup();
      const how = await saveFile(JSON.stringify(backup), backupFileName());
      await updateSettings({ lastBackupAt: new Date().toISOString() });
      setBackupStatus({
        kind: 'ok',
        text:
          how === 'shared'
            ? 'Sikkerhetskopien er klar. Lagre den et trygt sted, f.eks. i Filer eller på Google Disk.'
            : 'Sikkerhetskopien er lastet ned. Flytt den gjerne til et trygt sted.',
      });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        setBackupStatus({ kind: 'error', text: 'Kunne ikke lage sikkerhetskopi. Prøv igjen.' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function importData(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupStatus(null);
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      setBackupStatus({
        kind: 'error',
        text: 'Filen kunne ikke leses. Velg en .json-fil fra Klagekompis.',
      });
      return;
    }
    const ok = window.confirm(
      'Dette erstatter alle data på denne enheten med innholdet i sikkerhetskopien. Vil du fortsette?',
    );
    if (!ok) return;
    setBusy(true);
    try {
      const result = await importBackup(data);
      setBackupStatus({
        kind: 'ok',
        text: `Hentet inn ${result.purchases} ${result.purchases === 1 ? 'vare' : 'varer'} fra ${result.receipts} ${result.receipts === 1 ? 'kvittering' : 'kvitteringer'}.`,
      });
    } catch (err) {
      setBackupStatus({
        kind: 'error',
        text: err instanceof BackupError ? err.message : 'Kunne ikke hente inn sikkerhetskopien.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function deleteEverything() {
    const ok = window.confirm(
      'Vil du slette alle kvitteringer, varer, klager og innstillinger på denne enheten? Dette kan ikke angres. Ta en sikkerhetskopi først hvis du vil beholde noe.',
    );
    if (!ok) return;
    await deleteAllData();
    navigate('/velkommen', { replace: true });
  }

  return (
    <main className="screen">
      <BackLink to="/" label="Kvitteringer" />
      <h2>Innstillinger</h2>

      {settings && (
        // Re-mounts with fresh values when settings change (e.g. after import).
        <ProfileForm
          saved={profileSaved}
          onSavedChange={setProfileSaved}
          key={`${settings.name}|${settings.email}`}
          name={settings.name}
          email={settings.email}
        />
      )}

      <h3 className="section-title">Sikkerhetskopi</h3>
      <div className="card">
        <p>
          Alt ligger bare på denne telefonen. Sletter du nettleserdata, bruker privat surfing eller
          mister telefonen, forsvinner det. Ta en kopi innimellom og lagre filen et trygt sted.
        </p>
        <p className="small muted">
          {settings?.lastBackupAt
            ? `Sist sikkerhetskopiert ${formatDateNo(settings.lastBackupAt.slice(0, 10))}.`
            : 'Du har ikke tatt sikkerhetskopi ennå.'}
        </p>
        <button type="button" className="btn" onClick={exportData} disabled={busy}>
          Eksporter alle data
        </button>
        <label className="btn btn--secondary" htmlFor={`${uid}-import`}>
          Importer sikkerhetskopi
        </label>
        <input
          id={`${uid}-import`}
          type="file"
          accept=".json,application/json"
          className="visually-hidden"
          onChange={importData}
          disabled={busy}
        />
        {backupStatus && (
          <p
            className={`status${backupStatus.kind === 'error' ? ' status--error' : ''}`}
            role={backupStatus.kind === 'error' ? 'alert' : 'status'}
          >
            {backupStatus.text}
          </p>
        )}
      </div>

      <LearnedCorrections />

      <h3 className="section-title">Om appen</h3>
      <div className="group">
        {[
          ['/om', 'Om Klagekompis'],
          ['/personvern', 'Personvern'],
          ['/om-vurderingene', 'Om vurderingene'],
          ['/velkommen', 'Legg appen på hjemskjermen'],
        ].map(([to, label]) => (
          <Link key={to} to={to!} className="group-row group-row--compact">
            <span className="group-row__main">
              <span className="group-row__title">{label}</span>
            </span>
            <span className="group-row__chevron">
              <ChevronRight />
            </span>
          </Link>
        ))}
      </div>

      <div className="group">
        <button type="button" className="group-row group-row--compact" onClick={deleteEverything}>
          <span className="group-row__main">
            <span className="group-row__title group-row--danger">Slett alle data</span>
          </span>
        </button>
      </div>
    </main>
  );
}

/** Corrections remembered on this phone, with a way to forget them. Hidden when there are none. */
function LearnedCorrections() {
  const count = useLearnedCount();
  if (!count) return null;
  return (
    <>
      <h3 className="section-title">Rettelser</h3>
      <div className="card">
        <p>
          Appen husker {count} {count === 1 ? 'rettelse' : 'rettelser'} du har gjort, for eksempel
          type vare eller et butikknavn som ble lest feil. De brukes neste gang, og ligger bare på
          denne telefonen.
        </p>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            if (window.confirm('Vil du at appen skal glemme rettelsene dine?')) {
              void forgetCorrections();
            }
          }}
        >
          Glem rettelsene
        </button>
      </div>
    </>
  );
}

function ProfileForm(props: {
  name: string;
  email: string;
  saved: boolean;
  onSavedChange: (saved: boolean) => void;
}) {
  const uid = useId();
  const [name, setName] = useState(props.name);
  const [email, setEmail] = useState(props.email);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    await updateSettings({ name: name.trim(), email: email.trim() });
    props.onSavedChange(true);
  }

  return (
    <>
      <h3 className="section-title">Dine opplysninger</h3>
      <form className="card" onSubmit={saveProfile}>
        <p className="small muted">Brukes bare i brevene appen lager. Begge er valgfrie.</p>
        <div className="field">
          <label htmlFor={`${uid}-name`}>Navn</label>
          <input
            id={`${uid}-name`}
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              props.onSavedChange(false);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor={`${uid}-email`}>E-post</label>
          <input
            id={`${uid}-email`}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              props.onSavedChange(false);
            }}
          />
        </div>
        {props.saved && (
          <p className="status" role="status">
            Lagret.
          </p>
        )}
        <button type="submit" className="btn btn--secondary">
          Lagre
        </button>
      </form>
    </>
  );
}
