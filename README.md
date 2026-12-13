# Klagekompis

En gratis webapp (PWA) som hjelper deg å bruke reklamasjonsretten etter forbrukerkjøpsloven.
All data lagres bare på din egen enhet.

## Kom i gang

Du trenger Node.js (LTS). Åpne Terminal i prosjektmappen og kjør:

```bash
npm install
```

### Kjør appen på PC-en

```bash
npm run dev
```

Åpne adressen som vises (vanligvis http://localhost:5173).

### Åpne appen på telefonen

1. Telefonen og PC-en må være på **samme Wi-Fi**.
2. Start utviklingsserveren slik at den er synlig på nettverket:

   ```bash
   npm run dev -- --host
   ```

3. Terminalen viser en linje som `Network: http://192.168.x.x:5173/`. Skriv den adressen i nettleseren på telefonen.

Får du ikke kontakt, kan det hende brannmuren på Mac-en blokkerer. Godta da spørsmålet om innkommende tilkoblinger for Node.

## Kommandoer

| Kommando          | Hva den gjør                           |
| ----------------- | -------------------------------------- |
| `npm run dev`     | Starter appen lokalt                   |
| `npm test`        | Kjører alle tester                     |
| `npm run lint`    | Sjekker koden med ESLint               |
| `npm run format`  | Formaterer koden med Prettier          |
| `npm run build`   | Bygger appen for publisering (`dist/`) |
| `npm run preview` | Viser det ferdige bygget lokalt        |

## Mappestruktur

```
src/
  rules/       lovregler, frister, vurderinger, brevmaler
  ocr/         bildebehandling og Tesseract-oppsett
  parsers/     tolking av kvitteringer og butikksvar
  db/          lokal database (IndexedDB via Dexie)
  calendar/    kalenderfiler (.ics)
  screens/     skjermene
  components/  gjenbrukbare komponenter
public/
  tesseract/   tekstgjenkjenning og norsk språkdata (kopieres automatisk, se under)
  fonts/       skrifttyper
tests/fixtures/ testdata for kvitteringer og butikksvar
docs/          LOVSJEKK.md m.m.
```

## Tekstgjenkjenning (kvitteringer)

Kvitteringer leses med Tesseract.js rett i nettleseren. Bildet sendes aldri noe sted.
Filene Tesseract trenger (ca. 13 MB) kopieres fra `node_modules` til `public/tesseract/`
automatisk når du kjører `npm run dev` eller `npm run build` (skriptet
`scripts/copy-ocr-assets.mjs`). De lastes bare ned på telefonen første gang noen tar bilde
av en kvittering, og lagres deretter så de virker uten nett.

Testsettet for kvitteringstolkeren ligger i `tests/fixtures/receipts/`: én `.txt` med tekst
slik Tesseract leser den, og én `.json` med riktig svar. Kjør `npm test` for å se
treffsikkerheten.

## Publisering (GitHub Pages)

Appen publiseres automatisk til https://brutternbror.github.io/klagekompis/ hver gang koden sendes til `main` på GitHub. Oppsettet ligger i `.github/workflows/deploy.yml`, og det kjører lint, tester og bygg før noe publiseres.

Første gang:

1. Lag et **offentlig** repo som heter `klagekompis` på github.com (uten README, .gitignore eller lisens).
2. I repoet: **Settings → Pages → Source: «GitHub Actions»**.
3. Send koden til GitHub (se under). Etter 1–2 minutter ligger appen ute.

```bash
git remote add origin https://github.com/BrutternBror/klagekompis.git
git push -u origin main
```

Git bruker GitHubs skjulte e-postadresse (`…@users.noreply.github.com`), så din egen e-post vises ikke i koden.

**Eget domene senere** (f.eks. klagekompis.no): legg domenet inn under Settings → Pages → Custom domain, og endre `BASE_PATH` i `.github/workflows/deploy.yml` til `/`.

**Prøv bygget lokalt:** `npm run build` og så `npm run preview`, åpne http://localhost:4173/klagekompis/.

**Uten nett:** Etter første besøk virker appen i flymodus. Tekstgjenkjenningen (rundt 6 MB) lagres første gang du leser en kvittering, så les én kvittering med nett før du prøver det i flymodus.
