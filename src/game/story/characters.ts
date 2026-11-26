import type { StoryCharacterId, StoryCharacterProfile } from './types';

export const HARARE_STORY_CAST: readonly StoryCharacterProfile[] = [
  {
    id: 'mai_rudo',
    name: 'Auntie Mai Rudo',
    roleTitle: 'Veteran Rank Businesswoman & Mentor',
    monogram: 'MR',
    accentColor: '#A95637',
    bio: 'Ran Mbare food stalls and two HiAces through two decades of Harare rank shifts. Knows every marshal, route rumor, and commuter rhythm.',
    ambition: 'See a disciplined, community-respecting Zimbabwean operator build something that outlasts quick-cash hustlers.',
    initialRelationship: 35,
  },
  {
    id: 'tee_moyo',
    name: 'Tawanda "Tee" Moyo',
    roleTitle: 'Master Kombi Mechanic',
    monogram: 'TM',
    accentColor: '#579B4B',
    bio: 'Can diagnose an ageing 1998 H100 cylinder head by sound alone. Fiercely proud of his craft and tired of owners skipping preventative maintenance.',
    ambition: 'Build Harare’s sharpest independent commuter fleet workshop — with or without your backing.',
    initialRelationship: 25,
  },
  {
    id: 'chipo_dube',
    name: 'Chipo Dube',
    roleTitle: 'Bookkeeper & Financial Advisor',
    monogram: 'CD',
    accentColor: '#3E84A8',
    bio: 'Sharp former microfinance analyst who tracks every US dollar of fare revenue, fuel burn, and loan interest.',
    ambition: 'Prove a Harare kombi operator can run clean books, disciplined credit, and bankable expansion.',
    initialRelationship: 20,
  },
  {
    id: 'big_sam',
    name: 'Big Sam Chikwava',
    roleTitle: 'Veteran Harare Kombi Driver',
    monogram: 'BS',
    accentColor: '#D97706',
    bio: 'Twenty years navigating Simon Mazorodze, Bulawayo Rd, and Seke Highway. Commands instant respect from younger crews, but speaks his mind.',
    ambition: 'Earn fair wages, decent shifts, and eventually lead driver training for a respected fleet.',
    initialRelationship: 15,
  },
  {
    id: 'kuda_chari',
    name: 'Kuda Chari',
    roleTitle: 'Ambitious Rival (Mbare Kings)',
    monogram: 'KC',
    accentColor: '#C84B31',
    bio: 'Charismatic young operator running Mbare Kings Transport. Starts ahead of you, faces his own bank pressure, and watches your moves closely.',
    ambition: 'Dominate Greater Harare’s high-density trunk corridors — unless a smarter partnership beats a fare war.',
    initialRelationship: -15,
  },
  {
    id: 'tariro',
    name: 'Tariro Mupfumi',
    roleTitle: 'Commuter & Neighbourhood Advocate',
    monogram: 'TA',
    accentColor: '#7C3AED',
    bio: 'Organizes daily commuters from Glen View, Highfield, and Chitungwiza. Vocal when fares jump unfairly or broken kombis strand workers.',
    ambition: 'Champion reliable, dignified, and safe commuter transport for working Harare families.',
    initialRelationship: 5,
  },
  {
    id: 'chairman_gondo',
    name: 'Chairman Gondo',
    roleTitle: 'Harare Operators Association Chair',
    monogram: 'CG',
    accentColor: '#475569',
    bio: 'Brokers bay disputes, route charters, and association etiquette across Central Rank and outer termini.',
    ambition: 'Keep rank operations orderly and ensure growing operators respect association standards.',
    initialRelationship: 0,
  },
  {
    id: 'officer_makoni',
    name: 'Inspector Makoni',
    roleTitle: 'Municipal Transport Compliance Officer',
    monogram: 'OM',
    accentColor: '#0F766E',
    bio: 'Strict but fair municipal inspector overseeing roadworthiness, route permits, and safe commuter loading.',
    ambition: 'Raise mechanical safety and formal compliance across Harare’s private transport fleets.',
    initialRelationship: 5,
  },
];

export function getCharacterById(id: StoryCharacterId): StoryCharacterProfile {
  return HARARE_STORY_CAST.find((c) => c.id === id) ?? HARARE_STORY_CAST[0];
}

export function getRelationshipStandingLabel(score: number): string {
  if (score >= 60) return 'Trusted Ally';
  if (score >= 25) return 'Supportive';
  if (score >= -10) return 'Neutral';
  if (score >= -40) return 'Wary';
  return 'Hostile Rival';
}
