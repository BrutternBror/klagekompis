import { BackLink } from '../components/BackLink';
import { FeedbackLink } from '../components/FeedbackLink';
import { ALL_RULES } from '../rules/library';
import { ASSESSMENT_DISCLAIMER } from '../rules/texts';

export function AboutScreen() {
  return (
    <main className="screen">
      <BackLink to="/innstillinger" label="Innstillinger" />
      <h2>Om Klagekompis</h2>
      <div className="card">
        <p>
          Klagekompis hjelper deg å bruke reklamasjonsretten etter forbrukerkjøpsloven: holde
          oversikt over fristene, skrive klagebrev og svare butikken.
        </p>
        <p>
          Appen er gratis, har ingen reklame og samler ikke inn data. Alt ligger på din egen enhet.
        </p>
        <p>
          Appen gjelder kjøp av varer fra norske butikker og nettbutikker. Den hjelper ikke med kjøp
          fra privatpersoner, tjenester, bil, bolig, digitale abonnementer eller kjøp fra
          utenlandske butikker.
        </p>
      </div>
      <FeedbackLink context="Gjelder: Om Klagekompis" />
      <p className="small muted">
        Skrifttyper: Inter og Bricolage Grotesque (SIL Open Font License).
      </p>
    </main>
  );
}

export function PrivacyScreen() {
  return (
    <main className="screen">
      <BackLink to="/innstillinger" label="Innstillinger" />
      <h2>Personvern</h2>
      <div className="card">
        <ul className="list">
          <li>Alt du legger inn, lagres bare på denne enheten, i nettleserens lagring.</li>
          <li>
            Appen sender ingenting om deg, kvitteringene eller klagene dine til noen server. Det
            finnes ingen server som tar imot slike data.
          </li>
          <li>
            Selve appen lastes ned fra GitHub Pages. Som alle nettsider ser GitHub hvilken
            IP-adresse som henter filene. Etter første besøk virker appen uten nett.
          </li>
          <li>Ingen sporing, ingen analyseverktøy og ingen informasjonskapsler for reklame.</li>
          <li>
            Bilder av kvitteringer og tekst fra butikker leses på telefonen din. De sendes ikke noe
            sted.
          </li>
          <li>Når du sender et brev, åpner appen din egen e-postapp. Det er du som sender det.</li>
          <li>Du kan slette alt i Innstillinger.</li>
        </ul>
      </div>
    </main>
  );
}

export function AboutAssessmentsScreen() {
  return (
    <main className="screen">
      <BackLink to="/innstillinger" label="Innstillinger" />
      <h2>Om vurderingene</h2>
      <div className="card card--warn">
        <p>{ASSESSMENT_DISCLAIMER}</p>
      </div>
      <p className="muted">
        Vurderingene og brevene bygger bare på disse reglene. Appen gjetter ikke: er noe usikkert,
        sier den det.
      </p>
      {ALL_RULES.map((rule) => (
        <div className="card" key={rule.id}>
          <h3>{rule.title}</h3>
          <p>{rule.plainText}</p>
          <a href={rule.lovdataUrl} target="_blank" rel="noopener noreferrer" className="small">
            {rule.paragraph}
            {rule.sections.length > 0 ? ' – les på lovdata.no' : ''}
          </a>
        </div>
      ))}
      <a href="https://www.forbrukerradet.no" target="_blank" rel="noopener noreferrer">
        Forbrukerrådet
      </a>
    </main>
  );
}
