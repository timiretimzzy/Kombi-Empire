import type { StoryCharacterId, StoryCharacterProfile } from './types';

/**
 * KE-BETA1 Grounded Zimbabwean Story Cast — "Roads of Harare: From One Key to an Empire"
 * Every character has distinct ambitions, flaws, hidden pressures, and real mechanical perks
 * unlocked when you earn their trust (Standing >= 50 · Trusted Ally).
 */
export const HARARE_STORY_CAST: readonly StoryCharacterProfile[] = [
  {
    id: 'mai_rudo',
    name: 'Auntie Mai Rudo',
    roleTitle: 'Mbare Rank Matriarch & Mentor',
    monogram: 'MR',
    accentColor: '#A95637',
    bio: 'Worked beside your late Uncle Tendai at Bay 1 for nineteen years. Warm with commuters, sharp-tongued with lazy marshals, and fiercely protective of the rank’s reputation.',
    ambition: 'See Uncle Tendai’s worn HiAce grow into a clean, community-respected Harare fleet rather than get swallowed by Mbare Kings. (Ally Perk: +6% rank boarding speed)',
    initialRelationship: 38,
  },
  {
    id: 'tee_moyo',
    name: 'Tawanda "Tee" Moyo',
    roleTitle: 'Southerton Diesel & Gearbox Mechanic',
    monogram: 'TM',
    accentColor: '#579B4B',
    bio: 'Kept "First Light" alive through two cylinder-head rebuilds on trust alone. Brilliant with Toyota 3L engines, allergic to owners who promise payment "next Friday."',
    ambition: 'Turn his rented Southerton grease pit into Harare’s premier independent kombi workshop — backed by an operator who actually respects preventative maintenance. (Ally Perk: -10% fleet repairs)',
    initialRelationship: 24,
  },
  {
    id: 'chipo_dube',
    name: 'Chipo Dube',
    roleTitle: 'Former Bank Analyst & Bookkeeper',
    monogram: 'CD',
    accentColor: '#3E84A8',
    bio: 'Walked out of a downtown lender after refusing to rubber-stamp predatory fleet loans. Tracks every US dollar, ZiG small-change float, and fuel receipt with razor precision.',
    ambition: 'Prove a local Harare kombi business can run clean books, beat debt traps, and earn prime bank credit. (Ally Perk: +35 credit score)',
    initialRelationship: 18,
  },
  {
    id: 'big_sam',
    name: 'Big Sam Chikwava',
    roleTitle: '20-Year Seke Highway Veteran Driver',
    monogram: 'BS',
    accentColor: '#D97706',
    bio: 'Knows every pothole between Simon Mazorodze and Makoni Rank. Left Mbare Kings after Kuda forced drivers onto 16-hour double shifts without brakes checked.',
    ambition: 'Build a disciplined crew academy where Harare drivers earn decent shifts and bring commuters home alive. (Ally Perk: -8% crew fatigue)',
    initialRelationship: 14,
  },
  {
    id: 'kuda_chari',
    name: 'Kuda Chari',
    roleTitle: 'Flashy Rival (Mbare Kings Transport)',
    monogram: 'KC',
    accentColor: '#C84B31',
    bio: 'Drives a spotless Quantum and talks loud at Central Rank, but quietly carries crushing First Street Bank installments that force him to chase aggressive peak-hour territory.',
    ambition: 'Lock down every high-margin Harare trunk route before his lenders call in his fleet — unless a shrewd rival forces a timetable truce.',
    initialRelationship: -18,
  },
  {
    id: 'tariro',
    name: 'Tariro Mupfumi',
    roleTitle: 'Glen View Clinic Nurse & Commuter Voice',
    monogram: 'TA',
    accentColor: '#7C3AED',
    bio: 'Rides the 05:30 AM kombi every morning and speaks for hundreds of working Harare families tired of sudden rain-day fare hikes and stranded evening shifts.',
    ambition: 'Hold operators publicly accountable until safe, predictable commuter service is the norm across Greater Harare. (Ally Perk: +5% passenger patience)',
    initialRelationship: 8,
  },
  {
    id: 'chairman_gondo',
    name: 'Chairman Gondo',
    roleTitle: 'Harare Operators Association (HCOA) Chair',
    monogram: 'CG',
    accentColor: '#475569',
    bio: 'Polite, calculating broker of bay allocations and route charters across Central Rank. Respects operators who pay dues on time and keep police away from rank disputes.',
    ambition: 'Preserve HCOA authority across Greater Harare’s sixteen districts while balancing old guard loyalties and rising fleets.',
    initialRelationship: 0,
  },
  {
    id: 'officer_makoni',
    name: 'Inspector Makoni',
    roleTitle: 'VID & Municipal Compliance Officer',
    monogram: 'OM',
    accentColor: '#0F766E',
    bio: 'Incorruptible, dry-humored inspector who has seen too many bald tyres on wet tarmac. Hard on shortcuts, genuinely encouraging toward clean, compliant operators.',
    ambition: 'Set a citywide zero-defect safety benchmark for private commuter fleets. (Ally Perk: lower routine inspection friction)',
    initialRelationship: 6,
  },
];

export function getCharacterById(id: StoryCharacterId): StoryCharacterProfile {
  return HARARE_STORY_CAST.find((c) => c.id === id) ?? HARARE_STORY_CAST[0];
}

export function getRelationshipStandingLabel(score: number): string {
  if (score >= 50) return 'Trusted Ally';
  if (score >= 22) return 'Supportive';
  if (score >= -10) return 'Neutral';
  if (score >= -40) return 'Wary';
  return 'Hostile Rival';
}
