import type { ReasonCode } from '../rules/types';

/**
 * Phrases that point to each reason in a store's reply. Matched against normalised text
 * (lower case, single spaces). Each phrase must start at a word start; the end is open, so
 * "fukt" also matches "fuktskade" and "fuktighet".
 *
 * `negatable: false` is for phrases that already contain a negation ("ingen feil funnet").
 * Others are skipped when a negation word stands just before them ("ikke fuktskade").
 */
export type ReplyPhrase = { re: RegExp; negatable?: boolean };

/**
 * æ, ø and å are often read as "ae", "o" and "a" by OCR, so both the text and the phrases are
 * folded to plain letters before matching.
 */
export function foldNorwegian(s: string): string {
  return s.replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a');
}

const p = (source: string, negatable = true): ReplyPhrase => ({
  re: new RegExp(`(?<![a-z0-9])(?:${foldNorwegian(source)})`, 'g'),
  negatable,
});

export const REPLY_KEYWORDS: Record<Exclude<ReasonCode, 'other'>, ReplyPhrase[]> = {
  moisture_or_user_damage: [
    p('fukt'),
    p('væske'),
    p('vannskade'),
    p('vann ?inntrenging'),
    p('kontakt med vann'),
    p('oksid'),
    p('korrosjon'),
    p('korrodert'),
    p('ytre påvirkning'),
    p('ytre belastning'),
    p('ytre skade'),
    p('støtskade'),
    p('slagskade'),
    p('fallskade'),
    p('mistet i bakken'),
    p('har blitt mistet'),
    p('brukerfeil'),
    p('feil bruk'),
    p('feilaktig bruk'),
    p('uforsiktig'),
    p('mekanisk skade'),
    p('mekaniske skader'),
    p('knust'),
    p('sprekk i skjerm'),
    p('skadet av bruker'),
    p('egen ?skyld'),
    p('ikke dekket av reklamasjon(?:sretten)? fordi'),
  ],
  refer_to_manufacturer: [
    p('kontakt(?:e|er)? (?:med )?produsent'),
    p('kontakte (?:merke)?leverandør'),
    p('ta kontakt med (?:produsent|leverandør|merke)'),
    p('produsentens garanti'),
    p('produsentgaranti'),
    p('henvende deg til (?:produsent|leverandør|merke)'),
    p('henvise(?:r)? (?:deg )?til produsent'),
    p('leverandøren direkte'),
    p('produsenten direkte'),
    p('(?:apple|samsung|sony|lg|huawei|xiaomi)s? (?:support|kundeservice|kundestøtte)'),
    p('autorisert (?:service|verksted)'),
    p('produsentens (?:service|verksted|kundeservice)'),
    p('sendes til produsent'),
    p('må gå via produsent'),
  ],
  warranty_expired: [
    p('garantien er (?:gått )?ut'),
    p('garantien har (?:gått )?ut'),
    p('garantien er utløpt'),
    p('garantien utløp'),
    p('utenfor garanti'),
    p('ikke lenger garanti', false),
    p('ikke lenger dekket av garanti', false),
    p('garantitiden'),
    p('garantiperioden'),
    p('(?:ett|1|ett års|1 års|ettårs|12 måneders) ?(?:års )?garanti'),
    p('garantien gjelder (?:kun|bare) i'),
  ],
  no_fault_found_fee: [
    p('ingen feil funnet', false),
    p('fant ingen feil', false),
    p('finner ingen feil', false),
    p('ikke funnet feil', false),
    p('ikke finne(?:r)? (?:noen )?feil', false),
    p('ikke kunne (?:finne|påvise|gjenskape|reprodusere) (?:noen )?feil', false),
    p('kunne ikke (?:finne|påvise|gjenskape|reprodusere)', false),
    p('ingen feil (?:ble )?(?:påvist|registrert|oppdaget)', false),
    p('fungerer som (?:den|det) skal'),
    p('virker som normalt'),
    p('undersøkelsesgebyr'),
    p('feilsøkingsgebyr'),
    p('feilsøkgebyr'),
    p('testgebyr'),
    p('kontrollgebyr'),
    p('diagnosegebyr'),
    p('verkstedgebyr'),
    p('gebyr for (?:undersøkelse|feilsøk|kontroll|testing|diagnose)'),
  ],
  normal_wear: [
    p('normal slitasje'),
    p('vanlig slitasje'),
    p('bruksslitasje'),
    p('naturlig slitasje'),
    p('alminnelig slitasje'),
    p('slitasjeskade'),
    p('påregnelig slitasje'),
    p('regnes som slitasje'),
    p('slitedel'),
    p('forbruksdel'),
    p('batteriet er en forbruksvare'),
  ],
  complaint_too_late: [
    p('reklamert for sent'),
    p('klaget for sent'),
    p('for sent reklamert'),
    p('reklamasjonen kom for sent'),
    p('(?:reklamasjons)?fristen (?:er |har )?(?:ute|utløpt|passert|overskredet)'),
    p('reklamasjonsfristen har gått ut'),
    p('utenfor reklamasjonsfristen'),
    p('utenfor reklamasjonstiden'),
    p('reklamasjonsretten er (?:utløpt|ute|bortfalt)'),
    p('ikke reklamert innen rimelig tid'),
    p('innen rimelig tid etter'),
  ],
  offered_repair_not_replacement: [
    p('tilbyr (?:deg )?(?:å )?(?:en )?reparasjon'),
    p('tilbyr (?:oss å|vi å) reparere'),
    p('kan (?:vi )?(?:kun|bare) (?:tilby )?(?:en )?reparasjon'),
    p('kan (?:vi )?(?:kun|bare) reparere'),
    p('kan ikke bytte', false),
    p('kan ikke byttes', false),
    p('ikke mulig (?:å )?bytte', false),
    p('bytte er ikke mulig', false),
    p('bytte er ikke aktuelt', false),
    p('innvilger ikke bytte', false),
    p('ikke grunnlag for (?:bytte|ny vare|omlevering)', false),
    p('vil bli reparert i stedet'),
    p('repareres i stedet'),
    p('sendes til reparasjon i stedet'),
    p('tilbyr (?:deg )?(?:en )?ny vare i stedet'),
    p('reparasjon er ikke (?:mulig|lønnsomt)'),
  ],
  repair_failed_again: [
    p('samme feil'),
    p('oppstått igjen'),
    p('oppstått på nytt'),
    p('kommet tilbake'),
    p('tredje gang'),
    p('andre gang (?:den|varen|produktet)'),
    p('allerede (?:blitt )?reparert'),
    p('tidligere reparasjon'),
    p('feilen vedvarer'),
    p('etter forrige reparasjon'),
  ],
  accepted: [
    p('godkjent'),
    p('godkjenner'),
    p('innvilget'),
    p('innvilger'),
    p('byttes'),
    p('bytter (?:den|varen|produktet)'),
    p('vil bli byttet'),
    p('får (?:en )?ny'),
    p('sender (?:deg )?(?:en )?ny'),
    p('kreditert'),
    p('krediterer'),
    p('refundert'),
    p('refunderer'),
    p('pengene tilbake'),
    p('vi dekker'),
    p('dekkes av (?:reklamasjon|oss)'),
    p('repareres kostnadsfritt'),
    p('repareres uten kostnad'),
    p('kostnadsfri reparasjon'),
    p('reparasjon uten kostnad'),
  ],
};

/** Words that turn a phrase around when they come just before it. */
export const NEGATIONS = /(?<![a-z])(?:ikke|ingen|uten|aldri|intet|ikkje|verken)(?![a-z])/;

/** Documents the store refers to. */
export const DOCUMENT_WORDS: { re: RegExp; label: string }[] = [
  { re: /(?<![a-z])(?:service|verksteds?|tekniker|teknisk |test)?rapport/, label: 'rapport' },
  { re: /(?<![a-z])(?:bilde|bilder|foto|fotografi)/, label: 'bilder' },
  { re: /(?<![a-z])(?:innleveringsskjema|serviceskjema|arbeidsordre)/, label: 'skjema' },
];
