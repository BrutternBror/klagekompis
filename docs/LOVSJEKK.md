# Lovsjekk – Klagekompis

**Kontrollert av Claude (KI) 13.12.2026** mot lovteksten på lovdata.no: forbrukerkjøpsloven slik den gjelder fra 01.07.2024, forbrukerklageloven slik den gjelder fra 01.01.2025, og endringsloven LOV-2023-06-16-60. Gebyret for mekling er sjekket på forbrukertilsynet.no.

Claude er ikke advokat. Kontrollen sjekker at paragrafnumrene stemmer, og at teksten i appen sier det samme som loven. Den sier ikke hvordan domstoler eller Forbrukerklageutvalget bruker reglene i praksis. Før lansering er det lurt at noen med juridisk kompetanse leser gjennom, for eksempel Forbrukerrådet eller en jusstudent (mange studentrettshjelper er gratis).

- Forbrukerkjøpsloven: https://lovdata.no/dokument/NL/lov/2002-06-21-34
- Forbrukerklageloven: https://lovdata.no/dokument/NL/lov/2020-06-23-98

Teksten under er hentet fra `src/rules/library.ts`. Endrer du noe der, må du oppdatere denne filen også (en test sjekker at teksten stemmer).

Avkrysset = kontrollert og riktig (etter rettelsene). Står det **Rettet**, var det en feil som nå er fikset i appen.

## R01 – Reklamasjonsfristen er 2 eller 5 år

**Hjemmel:** fkjl. § 27 annet ledd  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§27

**Det appen viser:**

> Du kan klage i 2 år etter at du fikk varen. Er varen, eller deler av den, ment å vare vesentlig lenger enn 2 år, kan du klage i 5 år.

**Setning i brev:**

> Etter forbrukerkjøpsloven § 27 annet ledd er reklamasjonsfristen for denne varen {yearsWord} år, og den går ut {deadline}.

**Variant (five):**

> Varen er ment å vare vesentlig lenger enn to år, så reklamasjonsfristen er fem år, jf. forbrukerkjøpsloven § 27 annet ledd.

**Variant (two):**

> Reklamasjonsfristen er to år, jf. forbrukerkjøpsloven § 27 annet ledd, og den er ikke ute.

**Variant (fiveDeadline):**

> Varen er ment å vare vesentlig lenger enn to år. Etter forbrukerkjøpsloven § 27 annet ledd er reklamasjonsfristen da fem år, og den går ut {deadline}.

**Resultat av kontrollen:**

- Stemmer med § 27 annet ledd: to år fra levering, fem år hvis tingen eller deler av den ved vanlig bruk er ment å vare vesentlig lenger.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R02 – Si fra innen rimelig tid

**Hjemmel:** fkjl. § 27 første ledd  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§27

**Det appen viser:**

> Du må si fra innen rimelig tid etter at du oppdaget feilen. Sier du fra innen 2 måneder, er det alltid i tide.

**Setning i brev:**

> Jeg oppdaget feilen [DATO] og sa fra innen rimelig tid, jf. forbrukerkjøpsloven § 27 første ledd.

**Resultat av kontrollen:**

- Stemmer med § 27 første ledd. Loven sier også «burde ha oppdaget». Fristen er aldri kortere enn to måneder fra feilen ble oppdaget.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R03 – Butikken må bevise

**Hjemmel:** fkjl. § 18 annet ledd  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§18

**Det appen viser:**

> Viser feilen seg innen 2 år etter at du fikk varen, regnes den som å ha vært der fra starten. Da er det butikken som må bevise noe annet, med mindre dette ikke passer med typen vare eller feil. For kjøp før 1.1.2024 gjelder dette bare de første 6 månedene.

**Setning i brev:**

> Feilen har vist seg innen {presumptionPeriod} etter at jeg fikk varen. Etter forbrukerkjøpsloven § 18 annet ledd regnes den da som å ha vært der ved levering, med mindre dere beviser noe annet.

**Resultat av kontrollen:**

- Stemmer med § 18 annet ledd (to år etter levering).
- **Rettet:** Loven gjør unntak når regelen er «uforenlig med varens eller mangelens art». Dette er nå nevnt i teksten.
- Overgangsregelen er bekreftet: endringsloven (LOV-2023-06-16-60, del III nr. 2) gjelder ikke avtaler inngått før 1.1.2024. Appen bruker kjøpsdatoen, og det er riktig.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R04 – Du velger reparasjon eller ny vare

**Hjemmel:** fkjl. § 29  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§29

**Det appen viser:**

> Du kan velge mellom reparasjon og ny vare, med mindre det du velger er umulig eller gir butikken uforholdsmessig store kostnader.

**Setning i brev:**

> Jeg krever {remedyText}, jf. forbrukerkjøpsloven § 29.

**Resultat av kontrollen:**

- Stemmer med § 29 første ledd.
- **Rettet:** Loven sier «uforholdsmessig store kostnader», ikke «urimelige kostnader». Teksten bruker nå lovens ord.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R05 – Uten kostnad for deg

**Hjemmel:** fkjl. § 30  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§30

**Det appen viser:**

> Reparasjon eller ny vare skal skje uten kostnad for deg, innen rimelig tid og uten vesentlig ulempe. Har du behov for varen, teller det med om butikken låner deg en erstatning mens den repareres.

**Setning i brev:**

> Retting og omlevering skal skje uten kostnad for meg og innen rimelig tid, jf. forbrukerkjøpsloven § 30.

**Resultat av kontrollen:**

- Stemmer med § 30 første ledd: uten kostnad, uten vesentlig ulempe og innen rimelig tid.
- **Rettet:** Lånevare er ikke en rett, men noe som teller med i vurderingen («skal det blant annet legges vekt på»). Teksten var for sterk og er mildnet.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R06 – Prisavslag eller heving

**Hjemmel:** fkjl. § 30 fjerde ledd og §§ 31 og 32  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§31

**Det appen viser:**

> Klarer ikke butikken å rette feilen slik loven krever, kan du kreve prisavslag eller heve kjøpet (få pengene tilbake). Kommer feilen tilbake etter en reparasjon, kan du som regel si nei til flere forsøk. Du kan ikke heve hvis butikken viser at feilen er uvesentlig.

**Setning i brev:**

> Når dere ikke har fått rettet feilen, kan jeg kreve prisavslag eller heve kjøpet, jf. forbrukerkjøpsloven §§ 31 og 32.

**Resultat av kontrollen:**

- Stemmer med §§ 31 og 32. Ved heving er det butikken som må bevise at feilen er uvesentlig. Teksten sier nå det.
- **Rettet:** Den gamle regelen om «to forsøk» finnes ikke lenger. Nå gjelder § 30 fjerde ledd: viser feilen seg igjen etter reparasjon, kan forbrukeren si nei til flere forsøk, med mindre det er rimelig at butikken får et nytt forsøk. Lagt til i teksten og i hjemmelen.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R07 – Butikken har ansvaret

**Hjemmel:** fkjl. §§ 26 og 35  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§35

**Det appen viser:**

> Det er butikken som solgte varen, som er ansvarlig. Butikken kan ikke kreve at du klager til produsenten, men du kan selv velge å gjøre det.

**Setning i brev:**

> Det er dere som selger som er ansvarlig for mangelen, jf. forbrukerkjøpsloven § 26. At jeg også kan rette krav mot produsenten etter § 35, endrer ikke dette.

**Resultat av kontrollen:**

- **Rettet:** § 27 handler om å reklamere, ikke om hvem som er ansvarlig. Hjemmelen er byttet til § 26, som sier hvilke krav forbrukeren har mot selgeren. § 35 (krav mot produsent og tidligere salgsledd) stemmer.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R08 – Garanti kommer i tillegg

**Hjemmel:** fkjl. §§ 3 og 18 a  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§18a

**Det appen viser:**

> En garanti kommer i tillegg til rettighetene dine etter loven. Den kan aldri gi deg dårligere rettigheter.

**Setning i brev:**

> Jeg har reklamert etter forbrukerkjøpsloven, ikke på garantien. En garanti kommer i tillegg til rettighetene mine etter loven og kan ikke gi meg dårligere rettigheter, jf. forbrukerkjøpsloven §§ 3 og 18 a.

**Resultat av kontrollen:**

- Stemmer med § 18 a fjerde ledd og § 3 første ledd: en garanti begrenser ikke rettighetene etter loven.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R09 – Gebyr bare hvis butikken sa fra først

**Hjemmel:** fkjl. § 30 femte ledd  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§30

**Det appen viser:**

> Finner butikken ingen feil, kan den bare kreve betaling for undersøkelsen hvis den tydelig sa fra på forhånd at du selv måtte betale.

**Setning i brev:**

> Etter forbrukerkjøpsloven § 30 femte ledd kan dere bare kreve betaling for undersøkelsen hvis dere uttrykkelig gjorde meg oppmerksom på det på forhånd. Det ble jeg ikke.

**Resultat av kontrollen:**

- **Rettet, viktig:** Dette er ikke bare praksis. Siden 1.1.2024 står det i § 30 femte ledd. Butikken kan bare kreve betaling hvis den har gjort forbrukeren **uttrykkelig oppmerksom** på det. Loven krever ikke at forbrukeren «godtok» gebyret. Spørsmålet i appen og brevteksten er endret til dette.
- For kjøp før 1.1.2024 gjelder den gamle loven. Der var regelen ikke skrevet i loven.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R10 – Vanlig slitasje er ikke en feil

**Hjemmel:** fkjl. §§ 15 og 16  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§15

**Det appen viser:**

> Vanlig slitasje er ikke en feil. Men varen skal vare så lenge som det er vanlig for slike varer.

**Setning i brev:**

> Varen skal ha den holdbarheten som er vanlig for slike varer, jf. forbrukerkjøpsloven §§ 15 og 16.

**Resultat av kontrollen:**

- Stemmer med § 15 tredje ledd bokstav b (holdbarhet som er vanlig for slike ting) og § 16.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R11 – Gjelder kjøp fra næringsdrivende

**Hjemmel:** fkjl. § 1  
**Lenke:** https://lovdata.no/dokument/NL/lov/2002-06-21-34/§1

**Det appen viser:**

> Loven gjelder bare når du som privatperson kjøper fra en butikk eller en annen næringsdrivende.

**Setning i brev:**

> Kjøpet er et forbrukerkjøp etter forbrukerkjøpsloven § 1.

**Resultat av kontrollen:**

- Stemmer med § 1: selgeren opptrer i næringsvirksomhet, og forbrukeren er en fysisk person som ikke hovedsakelig handler i næring.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## R12 – Mekling hos Forbrukertilsynet

**Hjemmel:** forbrukerklageloven §§ 2 og 9  
**Lenke:** https://lovdata.no/dokument/NL/lov/2020-06-23-98

**Det appen viser:**

> Blir dere ikke enige, kan du sende saken til Forbrukertilsynet for mekling. Det koster et lite saksbehandlingsgebyr. Du må først ha prøvd å løse saken med butikken. Fører ikke meklingen frem, kan saken gå videre til Forbrukerklageutvalget.

**Setning i brev:**

> Blir vi ikke enige, vil jeg be Forbrukertilsynet om mekling.

**Resultat av kontrollen:**

- **Rettet:** Lenken gikk til feil lov (godkjenningsloven). Forbrukerklageloven er LOV-2020-06-23-98. § 2: Forbrukertilsynet mekler. § 9 bokstav a: klagen kan avvises hvis forbrukeren ikke har prøvd å løse saken med selgeren. § 3: Forbrukerklageutvalget behandler saker som er meklet.
- **Rettet, viktig:** Mekling er **ikke gratis**. Forbrukertilsynet tar et saksbehandlingsgebyr (269 kr ifølge forbrukertilsynet.no 13.12.2026), og det betales ikke tilbake. «Gratis» er fjernet fra appen.

- [x] Paragrafnummeret stemmer
- [x] Innholdet stemmer
- [x] Brevteksten er riktig og ikke for sterk

## Andre ting å sjekke

### Fristtabell (kategorier)

Appen foreslår frist ut fra kategori. «Trolig» og «usikker» vises til brukeren.

| Kategori                                                   | Frist           | Sikkerhet |
| ---------------------------------------------------------- | --------------- | --------- |
| Mobiltelefon                                               | 5 år            | sikker    |
| PC / bærbar PC                                             | 5 år            | sikker    |
| Nettbrett                                                  | 5 år            | sikker    |
| TV                                                         | 5 år            | sikker    |
| Hvitevarer (kjøleskap, vaskemaskin, oppvaskmaskin, komfyr) | 5 år            | sikker    |
| Møbler                                                     | 5 år            | sikker    |
| Sykkel / sparkesykkel                                      | 5 år            | trolig    |
| Elsykkel                                                   | 5 år            | trolig    |
| Elsparkesykkel                                             | 5 år            | trolig    |
| Kamera                                                     | 5 år            | trolig    |
| Spillkonsoll                                               | 5 år            | trolig    |
| Byggevarer                                                 | 5 år            | trolig    |
| Høyttalere                                                 | 5 år            | trolig    |
| Hodetelefoner                                              | 5 år            | trolig    |
| Smartklokke                                                | 5 år            | trolig    |
| Kjøkkenmaskin                                              | 5 år            | trolig    |
| Støvsuger                                                  | 5 år            | trolig    |
| Verktøy                                                    | 5 år            | trolig    |
| Klær                                                       | 2 år            | trolig    |
| Sko                                                        | 2 år            | trolig    |
| Tilbehør (kabel, deksel, lader)                            | 2 år            | trolig    |
| Forbruksvarer                                              | 2 år            | trolig    |
| Rimelig småelektronikk                                     | 2 år            | trolig    |
| Annet / vet ikke                                           | 2 år, kanskje 5 | usikker   |

- [ ] Fordelingen mellom 2 og 5 år er rimelig (sjekk gjerne mot Forbrukerrådet og Forbrukerklageutvalgets praksis)

_Claude:_ Loven sier bare «ment å vare vesentlig lenger». Hvilke varer som får fem år, avgjøres i praksis av Forbrukerklageutvalget og domstolene. Det kan ikke kontrolleres mot lovteksten alene, så dette punktet er ikke krysset av. Fordelingen følger det som er vanlig å se i veiledning fra Forbrukerrådet. Appen viser «trolig» og «usikker» der det er tvil.

### Pris som tilleggsmoment

- Vare i en 2-årskategori som koster 5000 kr eller mer: vises som «2 år, kanskje 5».
- Vare i en 5-årskategori med «trolig» som koster under 1000 kr: vises som «2 år, kanskje 5».
- Pris flytter aldri en vare til 5 år med «sikker».

- [ ] Grensene er fornuftige

_Claude:_ Prisgrensene står ikke i loven. De er et skjønn i appen, så du må vurdere dem selv.

### R03 – overgangsregelen

Appen bruker **kjøpsdato** for å avgjøre om det gjelder 2 år (kjøp fra og med 1.1.2024) eller 6 måneder (kjøp før), og regner perioden fra **leveringsdato** (eller kjøpsdato hvis leveringsdato mangler).

- [x] Det er riktig dato å bruke for overgangsregelen (avtaledato/kjøpsdato eller leveringsdato?)

_Claude:_ Ja. LOV-2023-06-16-60 del III nr. 2 sier at endringene ikke gjelder «avtaler som er inngått før lovens ikrafttredelse». Det er avtaledatoen (kjøpsdatoen) som teller.

### Vurdering av butikkens svar

Se tabellen i `CLAUDE.md` kapittel 5.3 og koden i `src/rules/verdicts.ts`. To tillegg i appen:

- Undersøkelsesgebyr: Svarer brukeren at butikken **ikke** sa tydelig fra om gebyret på forhånd, blir vurderingen «Butikken har ikke rett». Svarer brukeren at butikken **sa fra**, blir den «Butikken har trolig rett» (§ 30 femte ledd).
- For varer med usikker frist (2 eller 5 år) som er mellom 2 og 5 år gamle, blir vurderingen «Vi er usikre» for «garantien er ute» og «for sent».

- [x] Vurderingene er riktige

_Claude:_ Vurderingene i `src/rules/verdicts.ts` er lest mot paragrafene over. Gebyrvurderingen er endret til lovens krav («uttrykkelig oppmerksom»).

- [x] R06: Det er riktig å si at forbrukeren kan kreve prisavslag eller heving når samme feil kommer tilbake etter reparasjon (sjekk også § 30 om antall forsøk)

_Claude:_ Ja, med et forbehold. Etter § 30 fjerde ledd kan forbrukeren si nei til flere forsøk, «med mindre det er rimelig at selgeren får et nytt forsøk». Da gjelder § 31 (prisavslag) og § 32 (heving). Det finnes ikke lenger noen fast regel om to forsøk. For kjøp før 1.1.2024 gjelder den gamle loven.

### Brevmaler

Les gjennom alle malene i `src/rules/templates/`. Kjør `npm test` for å se at de er innenfor reglene.

- [ ] Alle brevmaler er lest og godkjent

_Claude:_ Paragrafene i malene er kontrollert av testene. To setninger som påsto noe på brukerens vegne, er mildnet: fuktbrevet sier nå «Så vidt jeg vet, er varen ikke utsatt for fukt …», og «Jeg har ikke avtalt å betale …» er byttet ut. Om tonen passer deg, må du likevel vurdere selv, så dette punktet er ikke krysset av.
