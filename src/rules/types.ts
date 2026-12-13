export type RuleId =
  'R01' | 'R02' | 'R03' | 'R04' | 'R05' | 'R06' | 'R07' | 'R08' | 'R09' | 'R10' | 'R11' | 'R12';

/** How the letter refers to the item: "Den har en feil", "Det har …", "De har …". */
export type Pronoun = 'den' | 'det' | 'de';

export type Remedy = 'repair' | 'replacement';

export type Certainty = 'sikker' | 'trolig' | 'usikker';

export const REASON_CODES = [
  'moisture_or_user_damage',
  'refer_to_manufacturer',
  'warranty_expired',
  'no_fault_found_fee',
  'normal_wear',
  'complaint_too_late',
  'offered_repair_not_replacement',
  'repair_failed_again',
  'accepted',
  'other',
] as const;

export type ReasonCode = (typeof REASON_CODES)[number];

export type VerdictLevel = 'sterk' | 'delvis' | 'butikken_trolig_rett' | 'usikker';

/** 'ingen_konflikt' is used when the store has accepted the claim. */
export type AssessmentLevel = VerdictLevel | 'ingen_konflikt';
