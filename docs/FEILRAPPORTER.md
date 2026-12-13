# Feilrapporter – slik gjør vi appen bedre

Klagekompis har ingen server, så appen kan ikke lære av andres feil av seg selv. Den lærer på to måter.

## 1. På hver telefon (automatisk)

Når en bruker retter noe etter å ha lest en kvittering, husker appen det **på den telefonen**:

- **Type vare:** Endrer brukeren «Peak Design Leash» fra «Annet» til «Tilbehør», foreslås «Tilbehør» neste gang samme vare legges inn.
- **Butikknavn:** Retter brukeren «POLWER» til «Power», brukes «Power» neste gang appen leser «POLWER».

Rettelsene ligger bare på telefonen. De er med i sikkerhetskopien. Brukeren kan se hvor mange det er og glemme dem under **Innstillinger → Rettelser**.

## 2. For alle (via feilrapporter)

Har brukeren rettet noe etter å ha lest en kvittering fra bilde, spør appen etter lagring om brukeren vil sende en feilrapport. Rapporten inneholder:

- hva appen leste feil, og hva brukeren rettet det til
- teksten tekstgjenkjenningen fant i bildet (ikke selve bildet)

Brukeren ser rapporten før den sendes, og sender den selv.

- **Uten e-postadresse** (slik det er nå): brukeren trykker «Kopier feilrapport» og sender teksten til deg, for eksempel på SMS.
- **Med e-postadresse:** sett `FEEDBACK_EMAIL` i `src/config.ts`. Da åpner «Send feilrapport» e-postappen med rapporten ferdig utfylt.

### Hva du gjør med en rapport

1. Åpne Claude Code i prosjektmappen.
2. Lim inn rapporten og skriv: _«Legg inn denne feilrapporten i testsettet og forbedre lesingen.»_
3. Claude legger teksten inn i `tests/fixtures/receipts/`, uten personopplysninger, og retter tolkningen. Testene sjekker at ingenting som virket før, blir ødelagt.
4. Når du har sagt ja til å publisere, får alle brukere forbedringen neste gang de åpner appen.

**Personvern:** Rapporter kan inneholde navn, kortnummer (de siste sifrene) eller ordrenumre. Slike opplysninger byttes ut med oppdiktede verdier før teksten havner i testsettet, fordi koden er offentlig.

## Svar fra butikker

Endrer brukeren hva appen leste i et svar fra butikken, tar «Meld fra om feil» på vurderingen med både det appen leste først og selve svaret. Den lenken vises når `FEEDBACK_EMAIL` er satt. Slike rapporter behandles på samme måte, men legges i `tests/fixtures/replies/`.
