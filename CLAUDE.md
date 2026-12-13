# Klagekompis – byggeoppskrift for Claude Code (gratisversjon)

> **Slik bruker du denne filen:** Lag en tom mappe (f.eks. `klagekompis`), legg denne filen i den som `CLAUDE.md`, åpne mappen i Claude Code og skriv: *«Les CLAUDE.md og start med fase 0.»* Claude Code bygger én fase om gangen og stopper etter hver fase så du kan teste.

> **Kostnad: 0 kr.** Appen er en webapp (PWA) som kjører i nettleseren og kan legges på hjemskjermen som en app. All data lagres på brukerens egen telefon. Det finnes ingen server, ingen betalte API-er og ingen appbutikk-avgifter.

---

## 1. Hva vi bygger

Klagekompis er en norsk webapp som hjelper forbrukere å bruke reklamasjonsretten sin etter forbrukerkjøpsloven:

1. **Kvitteringer:** Brukeren tar bilde av en kvittering (eller legger inn manuelt). Appen leser teksten med gratis tekstgjenkjenning i nettleseren og foreslår butikk, dato, varer og pris. Brukeren kontrollerer og retter.
2. **Frister:** Appen beregner reklamasjonsfristen (2 eller 5 år) for hver vare og viser hvor lenge man kan klage.
3. **Påminnelser:** Brukeren kan legge fristen inn i kalenderen sin med én knapp (.ics-fil), og appen viser varsler når den åpnes.
4. **Klagebrev:** Brukeren velger feil og krav (reparasjon eller ny vare), og appen fyller ut et ferdig klagebrev fra faste maler.
5. **Svar på butikkens svar:** Brukeren limer inn teksten eller tar bilde av butikkens svar. Appen gjenkjenner hva butikken sier (fuktskade, garanti, produsent osv.), vurderer om butikken har rett, og fyller ut et forslag til motsvar.
6. **Videre klage:** Hvis butikken fortsatt sier nei, hjelper appen brukeren med å sende saken til Forbrukertilsynet for mekling (mot et lite saksbehandlingsgebyr).

Klikkbar prototype med alle skjermene (bruk den som fasit for flyt og utseende):
https://claude.ai/artifact/Sm69yrFWcANsLHZzdq3qME#play-Klagerett

### Ikke med i gratisversjonen
- Innlogging, brukerkontoer og synkronisering mellom enheter (data ligger lokalt; brukeren kan ta sikkerhetskopi).
- Språkmodell / AI. Alt gjøres med regler, maler og gratis tekstgjenkjenning. Arkitekturen skal likevel gjøre det enkelt å koble på AI senere (kapittel 12).
- Kjøp mellom privatpersoner (reguleres av kjøpsloven), tjenester, bil, bolig, digitale abonnementer og kjøp fra utenlandske butikker. Appen skal si tydelig fra og ikke hjelpe med slike kjøp.
- Automatisk sending av e-post. Appen åpner brukerens e-postapp med ferdig tekst (`mailto:`) eller kopierer teksten.
- Abonnement og betaling.

---

## 2. Arbeidsregler for Claude Code

- Bygg **én fase om gangen** (kapittel 11). Stopp etter hver fase, oppsummer hva som er gjort og hvordan jeg tester det, og vent på «fortsett».
- **Ingenting som koster penger.** Ikke bruk betalte API-er, betalte tjenester eller avhengigheter som krever konto med betalingskort. Spør meg hvis noe ser ut til å kreve det.
- **Ingen data forlater telefonen.** Ingen analyse- eller sporingsverktøy, ingen eksterne skrifttype- eller CDN-kall i produksjon. Alt (inkludert skrifttyper og språkdata for tekstgjenkjenning) serveres fra vår egen side.
- TypeScript med `strict: true`. Ingen `any` uten begrunnelse i kommentar.
- Skriv tester for all juridisk logikk og all tekstgjenkjenning-tolkning før du bygger skjermer som bruker den.
- All tekst brukeren ser skal være på norsk bokmål. Kode, variabelnavn og kommentarer på engelsk.
- Ikke push til GitHub eller publiser uten å spørre meg først.

---

## 3. Teknologivalg (alt gratis)

| Del | Valg | Hvorfor |
|---|---|---|
| App | **Vite + React + TypeScript** | Raskt, enkelt, gratis. |
| Installerbar app | **vite-plugin-pwa** (manifest + service worker) | Brukeren kan «Legg til på Hjem-skjerm» på iPhone og «Installer app» på Android. Fungerer uten nett etter første besøk. |
| Navigasjon | React Router (hash-ruter, så det virker på GitHub Pages) | |
| Lagring | **IndexedDB via Dexie** | All data på brukerens telefon. Ingen server, ingen kostnad, godt personvern. |
| Tekstgjenkjenning | **Tesseract.js** med norsk språkdata (`nor`) | Gratis, kjører i nettleseren. Språkdata og worker-filer legges i `public/` og serveres selv. |
| Bildebehandling | Canvas API | Gjør bildet gråtone, øker kontrast og skalerer før tekstgjenkjenning. |
| Kamera | `<input type="file" accept="image/*" capture="environment">` | Fungerer i alle mobilnettlesere uten ekstra tillatelser. |
| Påminnelser | **.ics-kalenderfiler** generert i appen + varsler i appen ved åpning | Ekte push-varsler krever server. Kalenderen på telefonen gjør jobben gratis og pålitelig. |
| Datoer | date-fns | |
| Tester | Vitest + React Testing Library | |
| Hosting | **GitHub Pages** (gratis), bygget med GitHub Actions | Adresse: `https://<brukernavn>.github.io/klagekompis/`. |

---

## 4. Arkitektur

```
Telefonens nettleser (PWA)
  │
  ├─ Kamera / bilde ──► Forbehandling (canvas) ──► Tesseract.js (lokalt) ──► rå tekst
  │                                                                          │
  │                                       Tolkere (regler/regex) ◄───────────┘
  │                                         - receiptParser
  │                                         - replyClassifier
  │                                                │
  │                              Brukeren kontrollerer og retter
  │                                                │
  ├─ Regelmotor (ren TypeScript) ◄─────────────────┘
  │    - frister, bevisbyrde, vurdering av butikksvar
  │
  ├─ Brevmaler ◄── regler regelmotoren har valgt
  │
  └─ IndexedDB (Dexie)  ── eksport/import av sikkerhetskopi (JSON)
```

**Hovedprinsipp:** Lovreglene ligger fast i koden og er testet. Ingenting «gjettes». Når tekstgjenkjenningen er usikker, spør appen brukeren i stedet for å anta.

Mappestruktur:
```
src/
  rules/        regelbibliotek, kategorier, frister, vurderinger, maler (ingen UI-kode)
  ocr/          forbehandling, Tesseract-oppsett
  parsers/      receiptParser, replyClassifier (rene funksjoner: tekst inn, struktur ut)
  db/           Dexie-skjema og spørringer
  calendar/     .ics-generering
  screens/      skjermene
  components/
public/
  tesseract/    worker, core og nor.traineddata
  fonts/
```

`parsers/` skal ha grensesnitt (`ReceiptParser`, `ReplyClassifier`) slik at de senere kan byttes ut med en AI-versjon uten å endre resten (kapittel 12).

---

## 5. Regelmotoren (den juridiske kjernen)

### 5.1 Regelbibliotek

Lag `src/rules/library.ts` med reglene under. Hver regel har `id`, `paragraph`, `plainText` (det appen viser) og `letterText` (setningen som brukes i brev). **Vurderinger og brev får bare sitere regler fra dette biblioteket.**

| ID | Regel (kort) | Hjemmel |
|---|---|---|
| R01 | Absolutt reklamasjonsfrist er 2 år fra brukeren overtok varen. Er varen (eller deler av den) ment å vare vesentlig lenger enn 2 år, er fristen 5 år. | fkjl. § 27 annet ledd |
| R02 | Brukeren må si fra innen rimelig tid etter at feilen ble oppdaget. Sier man fra innen 2 måneder, er det alltid i tide. | fkjl. § 27 første ledd |
| R03 | Kjøp **fra og med 1.1.2024**: En mangel som viser seg innen 2 år etter levering, formodes å ha eksistert ved levering, hvis ikke selgeren beviser noe annet. Kjøp **før 1.1.2024**: samme regel, men bare 6 måneder. | fkjl. § 18 annet ledd |
| R04 | Forbrukeren kan velge mellom retting (reparasjon) og omlevering (ny vare), med mindre det valgte er umulig eller gir selgeren urimelige kostnader. | fkjl. § 29 |
| R05 | Retting og omlevering skal skje uten kostnad for forbrukeren, innen rimelig tid og uten vesentlig ulempe. Forbrukeren kan i noen tilfeller kreve erstatningsgjenstand mens varen repareres. | fkjl. § 30 |
| R06 | Får ikke selgeren rettet feilen i samsvar med loven, kan forbrukeren kreve prisavslag eller heving (heving ikke ved uvesentlig mangel). | fkjl. §§ 31 og 32 |
| R07 | Det er selgeren (butikken) som er ansvarlig. Butikken kan ikke kreve at forbrukeren klager til produsenten. Forbrukeren kan selv velge å gå til produsenten. | fkjl. §§ 26 og 35 |
| R08 | En garanti kommer i tillegg til rettighetene etter loven og kan ikke gi forbrukeren dårligere rettigheter. | fkjl. §§ 3 og 18 a |
| R09 | Finner butikken ingen feil, kan den bare kreve betaling for undersøkelsen hvis den uttrykkelig gjorde forbrukeren oppmerksom på det på forhånd. | fkjl. § 30 femte ledd |
| R10 | Normal slitasje er ikke en mangel. Varen skal ha den holdbarheten som er vanlig for slike varer. | fkjl. §§ 15 og 16 |
| R11 | Loven gjelder bare kjøp fra en næringsdrivende til en forbruker. | fkjl. § 1 |
| R12 | Uenige parter kan sende saken til Forbrukertilsynet for mekling (saksbehandlingsgebyr). Forbrukeren må først ha prøvd å løse saken direkte med butikken. Fører ikke meklingen frem, kan saken gå til Forbrukerklageutvalget. | forbrukerklageloven (LOV-2020-06-23-98) §§ 2 og 9 |

**Viktig:** Lag `docs/LOVSJEKK.md` med alle reglene over og en lenke til hver paragraf på lovdata.no (forbrukerkjøpsloven: https://lovdata.no/dokument/NL/lov/2002-06-21-34), med en avkrysningsboks per regel. Jeg (Leon) går gjennom og bekrefter paragrafnummer og innhold selv før lansering.

### 5.2 Fristberegning

Lag `computeDeadline(purchase)` som returnerer:

```ts
type DeadlineResult = {
  years: 2 | 5;
  certainty: 'sikker' | 'trolig' | 'usikker';
  deadline: string;                 // ISO-dato: overtakelsesdato + 2 eller 5 år
  presumptionUntil: string | null;  // R03: +2 år (kjøp ≥ 2024-01-01) eller +6 mnd (før)
  presumptionActive: boolean;       // i dag <= presumptionUntil
  ruleIds: string[];
};
```

- Start fra **overtakelsesdato** (leveringsdato). Mangler den, bruk kjøpsdato og vis det.
- Varekategori bestemmer fristen. Kategorien foreslås fra varenavnet med en nøkkelordtabell (`src/rules/categoryKeywords.ts`, f.eks. «iphone», «galaxy», «macbook», «bærbar», «tv», «oled», «kjøleskap», «sofa», «sykkel», «sparkesykkel» → 5 år; «sokk», «t-skjorte», «kabel», «deksel», «lader» → 2 år). Brukeren kan alltid velge kategori selv.
- Ved `usikker`: vis «2 år, kanskje 5 år» og forklar hvorfor. Bruk den **lengste** mulige fristen i påminnelser, men si at det er usikkert.

Kategorier (`src/rules/categories.ts`):

| Kategori | Frist | Sikkerhet |
|---|---|---|
| mobiltelefon, PC, nettbrett, TV, hvitevarer (kjøleskap, vaskemaskin, oppvaskmaskin, komfyr), møbler, sykkel, elsparkesykkel, kamera, spillkonsoll, byggevarer | 5 år | sikker / trolig |
| høyttalere, hodetelefoner til høy pris, smartklokker, kjøkkenmaskiner, støvsugere, verktøy | 5 år | trolig |
| klær og sko til daglig bruk, rimelig tilbehør (kabler, deksler, ladere), forbruksvarer, rimelig småelektronikk | 2 år | trolig |
| annet / ukjent | 2 år, kanskje 5 | usikker |

Pris kan brukes som tilleggsmoment, men skal aldri alene flytte en vare fra 2 til 5 år med `sikker`.

### 5.3 Vurdering av butikksvar

`replyClassifier` (kapittel 6.2) gir én eller flere `reasonCode`. Regelmotoren slår opp vurderingen:

| reasonCode | Vurdering | Regler |
|---|---|---|
| `moisture_or_user_damage` (fukt, væske, støt, «ytre påvirkning», brukerfeil) | Hvis `presumptionActive`: **sterk** – butikken må bevise. Ellers: **delvis** – krev dokumentasjon før du godtar. | R03, R04, R05 |
| `refer_to_manufacturer` | **sterk** | R07, R04, R05 |
| `warranty_expired` | **sterk** hvis innenfor `deadline`, ellers **butikken_trolig_rett** | R08, R01, R03 |
| `no_fault_found_fee` | **delvis** – avhenger av om gebyret var avtalt | R09, R05 |
| `normal_wear` | **delvis** | R10, R03 |
| `complaint_too_late` | Innenfor `deadline` → **sterk**; utenfor → **butikken_trolig_rett** | R01, R02 |
| `offered_repair_not_replacement` (eller omvendt) | **delvis** – selger kan velge annet hvis ditt valg gir urimelige kostnader | R04 |
| `repair_failed_again` | **sterk** – kan kreve prisavslag/heving | R06 |
| `accepted` | Ingen konflikt – vis neste steg | – |
| `other` | **usikker** – foreslå å be om skriftlig begrunnelse | R04, R05 |

Vurderingsnivåer i UI: `sterk` = «Butikken har ikke rett», `delvis` = «Kommer an på», `butikken_trolig_rett` = «Butikken har trolig rett» (vær ærlig – appen skal ikke alltid si at man skal kjempe), `usikker` = «Vi er usikre».

### 5.4 Brevmaler

Lag maler i `src/rules/templates/`: første klage, fukt, produsent, garanti, gebyr, slitasje, for sent, ny feil etter reparasjon, purring etter 14 dager, klage til Forbrukertilsynet. Malene fylles med kode fra kjøpsdata og valgte regler. Bruk brevtekstene i prototypen som utgangspunkt.

Regler for alle maler:
- Høflig, saklig og kort (maks ca. 180 ord), bokmål.
- Bare paragrafer fra reglene som er valgt. Ukjent informasjon som plassholdere: `[ORDRENUMMER]`, `[DATO]`, `[BESKRIV FEILEN]`, `[DITT NAVN]`.
- Avslutt med frist for skriftlig svar (14 dager).
- Ingen trusler om søksmål. Det kan nevnes at saken kan sendes til Forbrukertilsynet.
- Ved `butikken_trolig_rett`: ikke lag motsvar. Vis i stedet en kort, ærlig forklaring.

### 5.5 Feilvalg tilpasset produktet

Feilene brukeren kan velge på Klag-skjermen («Hva er feil?») skal alltid passe til varekategorien. Det skal aldri være mulig å velge «Batteriet holder ikke» for sko. Lag `src/rules/problems.ts` med en liste per kategori, der hvert valg har `label` (knappetekst) og `letterText` (setningen i brevet). Eksempler:

| Kategori | Feilvalg |
|---|---|
| mobiltelefon, PC, nettbrett | Slutter å virke · Batteriet holder ikke · Feil på skjermen · Lader ikke · Tastatur/knapper virker ikke · Annet |
| TV | Slår seg ikke på · Feil i bildet · Ingen lyd · Annet |
| hvitevarer | Slutter å virke · Lekker vann · Varmer/kjøler ikke · Lager unormal lyd · Annet |
| klær | Sømmen går opp · Hull eller rift · Glidelåsen er ødelagt · Fargen smitter eller falmer · Annet |
| sko | Sålen løsner · Sømmen går opp · Hull eller sprekk · Annet |
| møbler | Noe har løsnet · Sprekk eller brudd · Stoffet eller overflaten er ødelagt · Annet |
| sykkel, elsparkesykkel | Slutter å virke · Batteriet holder ikke (bare elektrisk) · Bremsene svikter · Noe har løsnet · Annet |
| annet / ukjent | Slutter å virke · Noe har løsnet · Noe har gått i stykker · Annet |

- «Annet» finnes alltid og gir plassholderen `[BESKRIV FEILEN]` i brevet.
- Bytter brukeren vare eller kategori, nullstilles valgt feil.
- Brevet skal bøyes riktig etter varen: «Den har en feil» for én ting, «De har en feil» for par og flertall (sko, hodetelefoner). Lagre `pronoun` sammen med kategorien eller varen, og la brukeren rette det.
- Lag en test som sjekker at hver kategori har minst tre valg pluss «Annet», og at ingen kategori uten batteri har batterivalg.

Lag en test som går gjennom alle maler og alle kombinasjoner og sjekker at ingen `§` utenfor tillatt liste finnes i ferdig tekst, og at ingen ord som «garantert», «du vinner» eller «advokat» brukes.

---

## 6. Tekstgjenkjenning og tolkning (uten AI)

### 6.1 Lese kvitteringer – `src/ocr/` og `src/parsers/receiptParser.ts`

Flyt:
1. Brukeren tar bilde eller velger bilde.
2. **Forbehandling** i canvas: roter etter EXIF, skaler så lengste side er ca. 2000 px, gråtone, øk kontrast, enkel terskling. Vis «Leser kvitteringen …» med fremdrift.
3. **Tesseract.js** med `nor` (fallback `eng`), lastet fra `public/tesseract/`. Kjør i Web Worker så skjermen ikke fryser. Gjenbruk worker mellom bilder.
4. **receiptParser(text)** med regex og heuristikk:
   - **Butikk:** første 1–3 ikke-tomme linjer; sammenlign med en liste over kjente norske kjeder (`src/parsers/stores.ts`: Elkjøp, Power, Komplett, XXL, Intersport, Clas Ohlson, IKEA, Jernia, Europris, Biltema, Jula, Expert, NetOnNet, Kjell & Company, Cubus, H&M, Zalando osv.) med enkel fuzzy-match.
   - **Org.nr.:** 9 siffer etter «Org.nr», «Org nr», «Foretaksregisteret», «MVA» (med eller uten mellomrom).
   - **Dato:** `dd.mm.yyyy`, `dd.mm.yy`, `dd/mm/yyyy`, `yyyy-mm-dd`. Velg den som ligger nærmest toppen, ikke i fremtiden.
   - **Ordrenummer/kvitteringsnr.:** etter «Ordre», «Ordrenr», «Kvittering», «Kvitt.nr», «Bong».
   - **Varelinjer:** linjer som slutter på et beløp (`\d{1,3}( ?\d{3})*[,.]\d{2}`), unntatt linjer med «sum», «total», «mva», «rabatt», «pant», «pose», «frakt», «kort», «vipps», «bankaxept», «veksel».
   - **Total:** linje med «total», «sum», «å betale».
   - Hvert felt får `confidence: 'high' | 'low'`.
5. **Kontrollskjerm:** vis alt som ble funnet i redigerbare felt. Felt med `low` markeres gult. Brukeren velger hvilke linjer som er varer, og kan rette navn, pris og kategori. Ingenting lagres før brukeren trykker «Lagre».
6. Bildet lagres (komprimert JPEG) i IndexedDB sammen med kvitteringen som dokumentasjon.

Test: lag minst 15 tekstfiler i `tests/fixtures/receipts/` som ligner rå Tesseract-tekst fra norske kvitteringer (med typiske lesefeil: O/0, l/1, manglende komma), med forventet resultat. `receiptParser` skal ha ≥ 90 % riktige felt på testsettet.

### 6.2 Lese butikkens svar – `src/parsers/replyClassifier.ts`

Input: tekst limt inn av brukeren (anbefalt, mest presist) eller tekst fra Tesseract på et skjermbilde.

**replyClassifier(text)**:
1. Normaliser: små bokstaver, fjern dobbeltmellomrom, erstatt vanlige OCR-feil.
2. Match mot nøkkelordlister per `reasonCode` (`src/parsers/replyKeywords.ts`). Eksempler:
   - `moisture_or_user_damage`: «fukt», «væske», «vannskade», «oksidering», «korrosjon», «ytre påvirkning», «ytre belastning», «støtskade», «fallskade», «brukerfeil», «feil bruk», «mekanisk skade»
   - `refer_to_manufacturer`: «kontakt produsent», «produsentens garanti», «leverandøren direkte», «henvise til produsent»
   - `warranty_expired`: «garantien er utløpt», «utenfor garanti», «garantitiden», «1 års garanti», «ikke lenger garanti»
   - `no_fault_found_fee`: «ingen feil funnet», «fant ingen feil», «undersøkelsesgebyr», «feilsøkingsgebyr», «testgebyr», «kontrollgebyr»
   - `normal_wear`: «normal slitasje», «vanlig slitasje», «bruksslitasje», «naturlig slitasje»
   - `complaint_too_late`: «reklamert for sent», «fristen er ute», «reklamasjonsfristen er utløpt»
   - `offered_repair_not_replacement`: «tilbyr reparasjon», «kan ikke bytte», «bytte er ikke mulig»
   - `repair_failed_again`: «samme feil», «oppstått igjen», «tredje gang», «på nytt»
   - `accepted`: «godkjent», «byttes», «kreditert», «refundert», «vi dekker»
3. Finn beløp (`\d+[ ,.]?\d* ?(kr|,-)`) og dokumenter som nevnes («rapport», «servicerapport», «bilder»).
4. Returner `reasonCodes`, `amountsDemandedNok`, `matchedPhrases` (de faktiske ordene som ble funnet) og `confidence`.

**Brukeren bekrefter alltid:** Vis «Vi leste at butikken sier: Fuktskade. Stemmer det?» med de funne ordene uthevet i teksten, og la brukeren velge en annen grunn fra en liste. Er ingen nøkkelord funnet, gå rett til listen («Hva sier butikken?»). Først etter bekreftelse lager regelmotoren vurdering og motsvar.

Test: minst 30 realistiske butikksvar i `tests/fixtures/replies/` (fiktive butikker, varierte formuleringer, noen med flere grunner, noen helt uten kjente ord) med forventet `reasonCodes`. Mål: ≥ 90 % riktig på testsettet.

---

## 7. Datamodell (IndexedDB / Dexie)

- `receipts` – id, storeName, storeOrgNumber, purchaseDate, deliveryDate, orderNumber, total, imageBlob, source (`photo`|`manual`), createdAt
- `purchases` – id, receiptId, name, category, price, deadline, deadlineYears, deadlineCertainty, presumptionUntil, status (`ok`|`complaint_open`|`resolved`|`expired`)
- `complaints` – id, purchaseId, problem, remedy, letterText, sentAt, status (`draft`|`sent`|`store_replied`|`resolved`|`escalated`), followUpAt
- `storeReplies` – id, complaintId, rawText, imageBlob, reasonCodes, confirmedByUser, verdict, ruleIds, suggestedReply, createdAt
- `settings` – navn (valgfritt, brukes i brev), e-post (valgfritt), sist sikkerhetskopiert

**Sikkerhetskopi:** «Eksporter alle data» lager én JSON-fil (bilder som base64) som brukeren lagrer selv. «Importer» leser den inn igjen. Vis en påminnelse om sikkerhetskopi hver 30. dag, og forklar at data kan forsvinne hvis nettleserdata slettes. Be om `navigator.storage.persist()` ved første lagring.

---

## 8. Påminnelser

- **Kalender (.ics):** knapp «Legg i kalenderen» på hver vare og hver klage. Lag én `.ics`-fil med hendelser og alarmer:
  - 90, 30 og 7 dager før reklamasjonsfristen: «Reklamasjonsfrist for [vare] går ut [dato]».
  - 14 dager etter sendt klage: «Har [butikk] svart på klagen om [vare]?»
  Filen lastes ned og åpnes i telefonens kalender. Test at den virker i iOS Kalender og Google Kalender.
- **I appen:** banner øverst på startsiden når en frist er under 60 dager unna, eller en klage har ventet over 14 dager.

---

## 9. Skjermer og design

Følg prototypen. Skjermer:

1. **Velkommen** (første gang) – hva appen gjør, at data lagres bare på telefonen, og hvordan man legger appen på hjemskjermen (egen veiledning for iPhone og Android).
2. **Kvitteringer (hjem)** – total verdi med klagerett, varsler, liste med varer og fristlinje, «Legg til kvittering».
3. **Legg til kvittering** – ta bilde / velg bilde / legg inn manuelt. Deretter **kontroller**.
4. **Vare** – frist, «Hvorfor 2/5 år», hvem som må bevise, «Legg i kalenderen», «Noe er galt – klag», «Fått svar fra butikken?».
5. **Klag** – velg feil, velg krav, se brev, «Åpne i e-post» / «Kopier».
6. **Sendt** – bekreftelse, «Legg påminnelse i kalenderen».
7. **Butikkens svar** – lim inn tekst (anbefalt) eller ta bilde. Deretter **bekreft hva butikken sier**.
8. **Vurdering** – vår vurdering med regel og lenke til lovdata.no, forslag til svar, «Åpne i e-post» / «Kopier».
9. **Innstillinger** – navn og e-post til brev, sikkerhetskopi (eksporter/importer), slett alle data, om appen, personvern, «Om vurderingene».

`mailto:`-lenker: fyll inn emne og brødtekst (URL-kodet). Hvis teksten blir for lang for `mailto:`, kopier den og åpne e-postappen med bare emnet.

Designverdier fra prototypen:
- Bakgrunn `#F6F3EC`, tekst `#17171A`, aksent/knapper `#2340C8`, kort hvite med kant `#E2DDD2`, varsel `#FCE6C5` / `#7A3D00`.
- Fonter: Bricolage Grotesque (overskrifter), Inter (tekst). Last ned fontfilene og server dem fra `public/fonts/` (ikke fra Google sine servere).
- Mobil først (360–430 px bredde), men skal også fungere på PC.
- Knapper og trykkflater minst 44 px høye. Kontrast minst 4,5:1. Ekte `<button>`, `<label>` og `<input>`. `aria-label` på ikonknapper.
- App-ikon i flere størrelser for PWA-manifest og `apple-touch-icon`.

---

## 10. Personvern og trygg formidling

- **Personvern:** Skriv en kort side: all data lagres bare på brukerens enhet, appen sender ingenting til noen server, ingen sporing eller analyse, og brukeren kan slette alt i Innstillinger.
- **Om vurderingene** (vis også under hver vurdering):
  «Klagekompis gir veiledning basert på forbrukerkjøpsloven. Vi er ikke advokater, og vurderingene er ikke juridisk rådgivning for din konkrete sak. Sjekk alltid brevet før du sender det. Les loven på lovdata.no, eller kontakt Forbrukerrådet for råd.»
- Appen skal aldri love utfall («du får pengene tilbake»). Bruk «du har trolig krav på», «butikken må bevise».
- Vis alltid hvilken regel og paragraf en vurdering bygger på, med lenke til lovdata.no.
- Lenke «Meld fra om feil» som åpner en `mailto:` til meg med vare og vurdering ferdig utfylt (uten personopplysninger utover det brukeren selv velger å sende).

---

## 11. Faser

Hver fase er ferdig først når alt i «Ferdig når» virker i nettleseren på en ekte telefon.

**Fase 0 – Oppsett**
Vite + React + TypeScript, vite-plugin-pwa, React Router (hash), Dexie, Vitest, ESLint/Prettier, README med hvordan jeg kjører appen lokalt og åpner den på telefonen (samme Wi-Fi, `npm run dev -- --host`).
*Ferdig når:* tom startskjerm vises på telefonen og `npm test` kjører.

**Fase 1 – Regelmotor**
`src/rules/`: regelbibliotek, kategorier, nøkkelord for kategorier, `computeDeadline`, vurderingstabell, brevmaler, alle tester. `docs/LOVSJEKK.md`.
*Ferdig når:* alle tester er grønne og jeg har fått LOVSJEKK.md.

**Fase 2 – Kvitteringer manuelt + frister**
Database, skjermene Velkommen, Kvitteringer, Legg til (manuelt), Vare, Innstillinger med eksport/import og slett alt.
*Ferdig når:* jeg kan legge inn en vare, se riktig frist, lukke nettleseren og se varen igjen, og eksportere/importere data.

**Fase 3 – Kvitteringslesing med bilde**
Kamera/bildevalg, forbehandling, Tesseract.js lokalt, `receiptParser` med testsett, kontrollskjerm.
*Ferdig når:* jeg kan ta bilde av en ekte kvittering og få gode forslag til butikk, dato og varer, og testsettet viser ≥ 90 %.

**Fase 4 – Klagebrev**
Klag-skjerm, maler, `mailto:` og kopier, status på klagen, Sendt-skjerm.
*Ferdig når:* jeg kan lage en klage og åpne den ferdig utfylt i e-postappen.

**Fase 5 – Butikkens svar**
Lim inn / bilde av svar, `replyClassifier` med testsett, bekreftelsesskjerm, vurdering, motsvar.
*Ferdig når:* testsettet viser ≥ 90 % og jeg har testet med ekte svar fra butikker.

**Fase 6 – Påminnelser**
.ics-generering, knapper, varselbanner i appen, påminnelse om sikkerhetskopi.
*Ferdig når:* kalenderfilen virker på både iPhone og Android.

**Fase 7 – PWA og publisering**
Manifest, ikoner, service worker (fungerer uten nett), installasjonsveiledning, personvernside, GitHub Actions som bygger og publiserer til GitHub Pages.
*Ferdig når:* appen ligger på `https://<brukernavn>.github.io/klagekompis/`, kan legges på hjemskjermen og fungerer i flymodus.

---

## 12. Senere oppgradering (ikke nå)

Hvis appen får mange brukere og det blir aktuelt å betale for bedre kvalitet:
- Bytt `ReceiptParser` og `ReplyClassifier` til versjoner som bruker Claude API via en liten server. Regelmotoren og malene beholdes uendret.
- Legg til innlogging og synkronisering.
- Pakk appen som native app for App Store og Google Play.

Ikke bygg noe av dette nå, men hold grensesnittene i `src/parsers/` rene så byttet blir enkelt.

---

## 13. Ting Leon må gjøre selv (alt gratis)

- [ ] Lage gratis konto på GitHub: https://github.com/signup
- [ ] Installere Node.js (LTS-versjon): https://nodejs.org
- [ ] Sjekke at navnet «Klagekompis» er ledig: https://www.navnesok.no
- [ ] **Gå gjennom `docs/LOVSJEKK.md`:** åpne hver paragraf på lovdata.no og kryss av at regelteksten i appen stemmer. Ta 1–2 timer på dette før lansering.
- [ ] Ta bilder av 5–10 av dine egne kvitteringer og test lesingen i fase 3.
- [ ] Samle noen ekte svar fra butikker (egne eller fra venner) og test i fase 5.
- [ ] Lese gjennom alle brevmalene før lansering.
