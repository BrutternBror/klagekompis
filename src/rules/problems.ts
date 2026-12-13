import type { CategoryId } from './categories';
import type { Pronoun } from './types';
import { fillTokens } from './text';

export type ProblemOption = {
  id: string;
  /** Button text on the "Hva er feil?" screen. */
  label: string;
  /** Phrase used in the letter after "… har en feil: ". May contain {pron}. */
  letterText: string;
};

export const BATTERY_PROBLEM_ID = 'battery';
export const OTHER_PROBLEM_ID = 'other';

const P = {
  stops_working: { label: 'Slutter å virke', letterText: '{pron} har sluttet å virke' },
  battery: {
    label: 'Batteriet holder ikke',
    letterText: 'batteriet holder langt kortere enn det skal',
  },
  screen: { label: 'Feil på skjermen', letterText: 'skjermen har feil i bildet' },
  charging: { label: 'Lader ikke', letterText: '{pron} lader ikke' },
  keys: {
    label: 'Tastatur/knapper virker ikke',
    letterText: 'tastaturet eller knappene virker ikke som de skal',
  },
  no_power: { label: 'Slår seg ikke på', letterText: '{pron} slår seg ikke på' },
  picture: { label: 'Feil i bildet', letterText: 'bildet har striper, flimmer eller døde punkter' },
  no_sound: { label: 'Ingen lyd', letterText: 'lyden har falt ut' },
  leaks: { label: 'Lekker vann', letterText: '{pron} lekker vann' },
  temperature: {
    label: 'Varmer/kjøler ikke',
    letterText: '{pron} varmer eller kjøler ikke som {pron} skal',
  },
  noise: { label: 'Lager unormal lyd', letterText: '{pron} lager unormal lyd' },
  seam: { label: 'Sømmen går opp', letterText: 'sømmen har gått opp' },
  hole_tear: { label: 'Hull eller rift', letterText: 'det har gått hull eller rift i stoffet' },
  zipper: { label: 'Glidelåsen er ødelagt', letterText: 'glidelåsen har gått i stykker' },
  color: { label: 'Fargen smitter eller falmer', letterText: 'fargen smitter eller falmer' },
  sole: { label: 'Sålen løsner', letterText: 'sålen har løsnet ved vanlig bruk' },
  hole_crack: {
    label: 'Hull eller sprekk',
    letterText: 'det har gått hull eller sprekk i materialet',
  },
  loose: { label: 'Noe har løsnet', letterText: 'en del har løsnet ved vanlig bruk' },
  crack: { label: 'Sprekk eller brudd', letterText: 'det har oppstått en sprekk eller et brudd' },
  surface: {
    label: 'Stoffet eller overflaten er ødelagt',
    letterText: 'stoffet eller overflaten har gått i stykker',
  },
  brakes: { label: 'Bremsene svikter', letterText: 'bremsene virker ikke som de skal' },
  gears: { label: 'Girene virker ikke', letterText: 'girene virker ikke som de skal' },
  broken: {
    label: 'Noe har gått i stykker',
    letterText: 'en del har gått i stykker ved vanlig bruk',
  },
  overheating: {
    label: 'Blir varm og slår seg av',
    letterText: '{pron} overopphetes og slår seg av',
  },
  controller: {
    label: 'Kontrolleren virker ikke',
    letterText: 'kontrolleren virker ikke som den skal',
  },
  sound_quality: { label: 'Lyden hakker eller skurrer', letterText: 'lyden hakker eller skurrer' },
  connection: {
    label: 'Kobler ikke til',
    letterText: '{pron} kobler seg ikke til eller mister forbindelsen',
  },
  suction: { label: 'Suger dårlig', letterText: '{pron} suger mye dårligere enn {pron} skal' },
} as const satisfies Record<string, Omit<ProblemOption, 'id'>>;

type ProblemKey = keyof typeof P;

export const OTHER_PROBLEM: ProblemOption = {
  id: OTHER_PROBLEM_ID,
  label: 'Annet',
  letterText: '[BESKRIV FEILEN]',
};

const LISTS: Record<CategoryId, ProblemKey[]> = {
  mobile: ['stops_working', 'battery', 'screen', 'charging', 'keys'],
  computer: ['stops_working', 'battery', 'screen', 'charging', 'keys'],
  tablet: ['stops_working', 'battery', 'screen', 'charging', 'keys'],
  tv: ['no_power', 'picture', 'no_sound'],
  appliance: ['stops_working', 'leaks', 'temperature', 'noise'],
  furniture: ['loose', 'crack', 'surface'],
  bicycle: ['gears', 'brakes', 'loose', 'broken'],
  ebike: ['stops_working', 'battery', 'brakes', 'loose'],
  e_scooter: ['stops_working', 'battery', 'brakes', 'loose'],
  camera: ['stops_working', 'battery', 'screen'],
  game_console: ['stops_working', 'overheating', 'controller'],
  building: ['crack', 'loose', 'surface'],
  speakers: ['stops_working', 'sound_quality', 'connection'],
  headphones: ['stops_working', 'battery', 'sound_quality', 'connection'],
  smartwatch: ['stops_working', 'battery', 'screen', 'charging'],
  kitchen_machine: ['stops_working', 'noise', 'broken'],
  vacuum: ['stops_working', 'battery', 'suction', 'noise'],
  tools: ['stops_working', 'battery', 'broken'],
  clothing: ['seam', 'hole_tear', 'zipper', 'color'],
  shoes: ['sole', 'seam', 'hole_crack'],
  accessories: ['stops_working', 'broken', 'loose'],
  consumables: ['stops_working', 'broken', 'loose'],
  small_electronics: ['stops_working', 'battery', 'charging', 'broken'],
  other: ['stops_working', 'loose', 'broken'],
};

/** Problem choices for a category. "Annet" is always last. */
export function getProblems(category: CategoryId): ProblemOption[] {
  return [...LISTS[category].map((key) => ({ id: key, ...P[key] })), OTHER_PROBLEM];
}

/** The problem phrase for the letter, with the right pronoun. */
export function problemLetterText(problem: ProblemOption | null | undefined, pronoun: Pronoun) {
  return fillTokens((problem ?? OTHER_PROBLEM).letterText, { pron: pronoun });
}
