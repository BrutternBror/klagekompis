import type { Certainty, Pronoun } from './types';

export const CATEGORY_IDS = [
  'mobile',
  'computer',
  'tablet',
  'tv',
  'appliance',
  'furniture',
  'bicycle',
  'ebike',
  'e_scooter',
  'camera',
  'game_console',
  'building',
  'speakers',
  'headphones',
  'smartwatch',
  'kitchen_machine',
  'vacuum',
  'tools',
  'clothing',
  'shoes',
  'accessories',
  'consumables',
  'small_electronics',
  'other',
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export type Category = {
  id: CategoryId;
  /** Shown in the category picker. */
  label: string;
  /** Used to start explanation sentences: "En mobiltelefon er ment å …". */
  subject: string;
  years: 2 | 5;
  certainty: Certainty;
  hasBattery: boolean;
  defaultPronoun: Pronoun;
};

const c = (
  id: CategoryId,
  label: string,
  subject: string,
  years: 2 | 5,
  certainty: Certainty,
  hasBattery: boolean,
  defaultPronoun: Pronoun,
): Category => ({ id, label, subject, years, certainty, hasBattery, defaultPronoun });

export const CATEGORIES: Readonly<Record<CategoryId, Category>> = {
  mobile: c('mobile', 'Mobiltelefon', 'En mobiltelefon', 5, 'sikker', true, 'den'),
  computer: c('computer', 'PC / bærbar PC', 'En PC', 5, 'sikker', true, 'den'),
  tablet: c('tablet', 'Nettbrett', 'Et nettbrett', 5, 'sikker', true, 'det'),
  tv: c('tv', 'TV', 'En TV', 5, 'sikker', false, 'den'),
  appliance: c(
    'appliance',
    'Hvitevarer (kjøleskap, vaskemaskin, oppvaskmaskin, komfyr)',
    'Hvitevarer',
    5,
    'sikker',
    false,
    'den',
  ),
  furniture: c('furniture', 'Møbler', 'Møbler', 5, 'sikker', false, 'den'),
  bicycle: c('bicycle', 'Sykkel / sparkesykkel', 'En sykkel', 5, 'trolig', false, 'den'),
  ebike: c('ebike', 'Elsykkel', 'En elsykkel', 5, 'trolig', true, 'den'),
  e_scooter: c('e_scooter', 'Elsparkesykkel', 'En elsparkesykkel', 5, 'trolig', true, 'den'),
  camera: c('camera', 'Kamera', 'Et kamera', 5, 'trolig', true, 'det'),
  game_console: c('game_console', 'Spillkonsoll', 'En spillkonsoll', 5, 'trolig', false, 'den'),
  building: c('building', 'Byggevarer', 'Byggevarer', 5, 'trolig', false, 'de'),
  speakers: c('speakers', 'Høyttalere', 'Høyttalere', 5, 'trolig', false, 'den'),
  headphones: c('headphones', 'Hodetelefoner', 'Hodetelefoner', 5, 'trolig', true, 'de'),
  smartwatch: c('smartwatch', 'Smartklokke', 'En smartklokke', 5, 'trolig', true, 'den'),
  kitchen_machine: c(
    'kitchen_machine',
    'Kjøkkenmaskin',
    'Kjøkkenmaskiner',
    5,
    'trolig',
    false,
    'den',
  ),
  vacuum: c('vacuum', 'Støvsuger', 'En støvsuger', 5, 'trolig', true, 'den'),
  tools: c('tools', 'Verktøy', 'Verktøy', 5, 'trolig', true, 'det'),
  clothing: c('clothing', 'Klær', 'Klær til daglig bruk', 2, 'trolig', false, 'den'),
  shoes: c('shoes', 'Sko', 'Sko til daglig bruk', 2, 'trolig', false, 'de'),
  accessories: c(
    'accessories',
    'Tilbehør (kabel, deksel, lader)',
    'Rimelig tilbehør',
    2,
    'trolig',
    false,
    'den',
  ),
  consumables: c('consumables', 'Forbruksvarer', 'Forbruksvarer', 2, 'trolig', false, 'den'),
  small_electronics: c(
    'small_electronics',
    'Rimelig småelektronikk',
    'Rimelig småelektronikk',
    2,
    'trolig',
    true,
    'den',
  ),
  other: c('other', 'Annet / vet ikke', 'Denne varen', 2, 'usikker', false, 'den'),
};

export function getCategory(id: CategoryId): Category {
  return CATEGORIES[id];
}
