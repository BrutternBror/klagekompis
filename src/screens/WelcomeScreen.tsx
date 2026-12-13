import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ReceiptIcon } from '../components/Icons';
import { updateSettings } from '../db/repo';

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="group-row" style={{ cursor: 'default' }}>
      <span className="tile-icon">{icon}</span>
      <span className="group-row__main">
        <span className="group-row__title">{title}</span>
        <span className="feature-text">{text}</span>
      </span>
    </div>
  );
}

const icon = (d: string) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

export function WelcomeScreen() {
  const navigate = useNavigate();

  async function start() {
    await updateSettings({ welcomeSeen: true });
    navigate('/', { replace: true });
  }

  return (
    <main className="screen">
      <div className="welcome-head">
        <span className="tile-icon tile-icon--xl">
          <ReceiptIcon size={34} />
        </span>
        <h1>Klagekompis</h1>
        <p className="lead">
          Hjelper deg å bruke reklamasjonsretten når noe du har kjøpt, går i stykker.
        </p>
      </div>

      <div className="group">
        <Feature
          icon={<ReceiptIcon size={22} />}
          title="Kvitteringer og frister"
          text="Ta vare på kvitteringene og se hvor lenge du kan klage."
        />
        <Feature
          icon={icon('M4 6l8 6 8-6M4 6h16v12H4z')}
          title="Ferdig klagebrev"
          text="Velg hva som er feil, så skriver appen brevet."
        />
        <Feature
          icon={icon('M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z')}
          title="Bare på telefonen din"
          text="Ingenting sendes til noen server, og det er ingen sporing."
        />
      </div>

      <div className="info-list">
        <details className="disclosure">
          <summary>Legg appen på hjemskjermen – iPhone</summary>
          <div className="disclosure__body">
            <ol className="steps">
              <li>Åpne siden i Safari, ikke i privat surfing.</li>
              <li>Trykk på Del-knappen (firkanten med pil opp).</li>
              <li>Velg «Legg til på Hjem-skjerm», og trykk «Legg til».</li>
            </ol>
          </div>
        </details>
        <details className="disclosure">
          <summary>Legg appen på hjemskjermen – Android</summary>
          <div className="disclosure__body">
            <ol className="steps">
              <li>Åpne siden i Chrome.</li>
              <li>Trykk på menyen (de tre prikkene) øverst til høyre.</li>
              <li>Velg «Installer app» eller «Legg til på startskjermen».</li>
            </ol>
          </div>
        </details>
      </div>

      <div className="sticky-action">
        <button type="button" className="btn" onClick={start}>
          Kom i gang
        </button>
        <p className="small muted" style={{ textAlign: 'center', marginTop: 12 }}>
          Veiledning basert på forbrukerkjøpsloven, ikke juridisk rådgivning.
        </p>
      </div>
    </main>
  );
}
