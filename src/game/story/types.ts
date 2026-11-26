import type { MetropolitanDistrictId } from '../world/metropolitanHarare';

export type StoryCharacterId =
  | 'mai_rudo'
  | 'tee_moyo'
  | 'chipo_dube'
  | 'big_sam'
  | 'kuda_chari'
  | 'tariro'
  | 'chairman_gondo'
  | 'officer_makoni';

export type CompanyPhilosophyId =
  | 'undecided'
  | 'commuter_champion'
  | 'fleet_industrialist'
  | 'crew_cooperative'
  | 'contract_specialist'
  | 'diversified_empire';

export type CampaignSeasonNumber = 1 | 2 | 3 | 4;

export interface StoryCharacterProfile {
  id: StoryCharacterId;
  name: string;
  roleTitle: string;
  monogram: string;
  accentColor: string;
  bio: string;
  ambition: string;
  initialRelationship: number; // -100..+100
}

export interface CharacterRelationshipState {
  characterId: StoryCharacterId;
  score: number; // -100..+100
  rememberedNotes: string[];
}

export type StoryObjectiveKind =
  | 'journeys_completed'
  | 'routes_owned'
  | 'fleet_count'
  | 'reputation_min'
  | 'rank_level'
  | 'operational_structures'
  | 'mechanic_hired'
  | 'staff_count'
  | 'offscreen_trips'
  | 'districts_unlocked'
  | 'driving_contracts_completed'
  | 'districts_discovered';

export interface StoryObjectiveDef {
  id: string;
  label: string;
  kind: StoryObjectiveKind;
  target: number;
}

export interface StoryObjectiveStatus {
  id: string;
  label: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface StoryDecisionChoice {
  id: string;
  label: string;
  tradeoffHint: string;
  /** Explicit mechanical consequence preview shown in UI — never promise unimplemented effects */
  consequenceSummary?: string;
  /** Optional prerequisite story flag (e.g., reconciliation option if Tab was deferred) */
  requiresFlag?: string;
  /** Optional mutually exclusive story flag */
  excludesFlag?: string;
  cashDelta: number;
  reputationDelta: number;
  relationshipDeltas: Partial<Record<StoryCharacterId, number>>;
  setFlags: string[];
  /** Optional flags to remove when a prior obligation is settled (e.g. paying Tee's deferred tab) */
  clearFlags?: string[];
  unlockDistrictIds?: MetropolitanDistrictId[];
  setPhilosophy?: CompanyPhilosophyId;
  outcomeText: string;
  memoryNote: string;
}

export interface StoryDecisionDef {
  id: string;
  chapterNumber: number;
  speakerId: StoryCharacterId;
  title: string;
  dialogue: string;
  /** Optional reactive dialogue override when player holds a specific earlier flag */
  reactiveDialogues?: Array<{
    requiresFlag: string;
    dialogue: string;
  }>;
  choices: StoryDecisionChoice[];
}

export interface StoryChapterDef {
  chapterNumber: number; // 1..12 across 4 Seasons
  seasonNumber?: CampaignSeasonNumber;
  seasonTitle?: string;
  /** Transparently distinguishes fully authored playable Act I (Ch.1–4) from structured Act II–IV framework */
  arcTier?: 'playable_act1' | 'structured_framework';
  monthLabel: string;
  title: string;
  subtitle: string;
  leadSpeakerId: StoryCharacterId;
  openingBrief: string;
  /** Reactive brief overrides triggered by persistent choices from earlier chapters */
  reactiveBriefs?: Array<{
    requiresFlag: string;
    brief: string;
  }>;
  onboardingTip: string;
  decision: StoryDecisionDef;
  /** Optional mid-chapter character relationship / business dilemma (fully authored in Chapters 1–4) */
  secondaryDecision?: StoryDecisionDef;
  objectives: StoryObjectiveDef[];
  rewardCash: number;
  rewardReputation: number;
  unlockDistrictIds: MetropolitanDistrictId[];
  completionSummary: string;
}

export interface StoryHistoryEntry {
  day: number;
  chapterNumber: number;
  speakerId: StoryCharacterId;
  title: string;
  summary: string;
}

export interface StoryState {
  currentChapterNumber: number; // 1..12
  storyCompleted: boolean;
  companyPhilosophy: CompanyPhilosophyId;
  onboardingDismissed: boolean;
  claimedChapterIds: number[];
  resolvedDecisionIds: string[];
  flags: string[];
  relationships: Record<StoryCharacterId, CharacterRelationshipState>;
  history: StoryHistoryEntry[];
}

export interface StoryMetricsInput {
  journeysCompleted: number;
  routesOwned: number;
  fleetCount: number;
  reputation: number;
  rankLevel: 1 | 2 | 3;
  operationalStructures: number;
  mechanicCount: number;
  staffCount: number;
  offscreenTripsCompleted: number;
  districtsUnlocked: number;
  drivingContractsCompleted?: number;
  districtsDiscovered?: number;
  currentDay: number;
}
