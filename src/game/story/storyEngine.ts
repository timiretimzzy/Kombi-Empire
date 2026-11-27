import { roundCurrency } from '../economy/finance';
import type { MetropolitanDistrictId } from '../world/metropolitanHarare';
import { getChapterByNumber, HARARE_STORY_CHAPTERS } from './chapters';
import { HARARE_STORY_CAST } from './characters';
import { evaluateEndingChoicesEligibility, type EmpireLegacyInput } from './endings';
import type {
  CharacterRelationshipState,
  EndingEligibilityStatus,
  StoryCharacterId,
  StoryChapterDef,
  StoryDecisionChoice,
  StoryDecisionDef,
  StoryMetricsInput,
  StoryObjectiveDef,
  StoryObjectiveStatus,
  StoryState,
} from './types';

export interface StoryChoiceActionResult {
  ok: boolean;
  cashDelta: number;
  reputationDelta: number;
  unlockDistrictIds: MetropolitanDistrictId[];
  message: string;
  error?: string;
}

export interface StoryEvaluationResult {
  chapterCompleted: StoryChapterDef | null;
  cashReward: number;
  reputationReward: number;
  unlockDistrictIds: MetropolitanDistrictId[];
  objectiveStatuses: StoryObjectiveStatus[];
  decisionPending: boolean;
  secondaryDecisionPending: boolean;
}

export function resolveDynamicChapterBrief(chapter: StoryChapterDef, state: StoryState): string {
  if (chapter.reactiveBriefs) {
    for (const rb of chapter.reactiveBriefs) {
      if (state.flags.includes(rb.requiresFlag)) {
        return rb.brief;
      }
    }
  }
  return chapter.openingBrief;
}

export function resolveDynamicDecisionDialogue(
  decision: StoryDecisionDef,
  state: StoryState
): string {
  if (decision.reactiveDialogues) {
    for (const rd of decision.reactiveDialogues) {
      if (state.flags.includes(rd.requiresFlag)) {
        return rd.dialogue;
      }
    }
  }
  return decision.dialogue;
}

export function getAvailableChoicesForDecision(
  decision: StoryDecisionDef,
  state: StoryState
): StoryDecisionChoice[] {
  return decision.choices.filter((c) => {
    if (c.requiresFlag && !state.flags.includes(c.requiresFlag)) return false;
    if (c.excludesFlag && state.flags.includes(c.excludesFlag)) return false;
    return true;
  });
}

export function getDecisionEndingEligibilities(
  decision: StoryDecisionDef,
  legacyInput?: EmpireLegacyInput
): Record<string, EndingEligibilityStatus> {
  if (!legacyInput) return {};
  const hasGatedChoice = decision.choices.some((c) => Boolean(c.endingEligibility));
  if (!hasGatedChoice) return {};
  return evaluateEndingChoicesEligibility(decision.choices, legacyInput);
}

export interface StoryRelationshipPerks {
  boardingSpeedBonusPct: number; // Mai Rudo >= 50 -> +6%
  repairDiscountPct: number; // Tee Moyo >= 50 -> -10%
  creditScoreBonus: number; // Chipo Dube >= 50 -> +35
  fatigueReductionPct: number; // Big Sam >= 50 -> -8%
  passengerPatienceBonusPct: number; // Tariro >= 50 -> +5%
  inspectionReliefActive: boolean; // Inspector Makoni >= 50
  activeAllyNames: string[];
}

/**
 * KE-BETA1 Tangible Character Relationship Consequences:
 * Earning Trusted Ally standing (>= 50) with Harare characters unlocks real operational perks.
 */
export function computeStoryRelationshipPerks(state: StoryState): StoryRelationshipPerks {
  const score = (id: StoryCharacterId) => state.relationships[id]?.score ?? 0;
  const activeAllyNames: string[] = [];
  const maiAlly = score('mai_rudo') >= 50;
  const teeAlly = score('tee_moyo') >= 50;
  const chipoAlly = score('chipo_dube') >= 50;
  const samAlly = score('big_sam') >= 50;
  const tariroAlly = score('tariro') >= 50;
  const makoniAlly = score('officer_makoni') >= 50;

  if (maiAlly) activeAllyNames.push('Mai Rudo (+6% Boarding)');
  if (teeAlly) activeAllyNames.push('Tee Moyo (-10% Repairs)');
  if (chipoAlly) activeAllyNames.push('Chipo Dube (+35 Credit)');
  if (samAlly) activeAllyNames.push('Big Sam (-8% Fatigue)');
  if (tariroAlly) activeAllyNames.push('Tariro (+5% Patience)');
  if (makoniAlly) activeAllyNames.push('Insp. Makoni (Fast VID)');

  return {
    boardingSpeedBonusPct: maiAlly ? 0.06 : 0,
    repairDiscountPct: teeAlly ? 0.1 : 0,
    creditScoreBonus: chipoAlly ? 35 : 0,
    fatigueReductionPct: samAlly ? 0.08 : 0,
    passengerPatienceBonusPct: tariroAlly ? 0.05 : 0,
    inspectionReliefActive: makoniAlly,
    activeAllyNames,
  };
}

export function createInitialStoryState(): StoryState {
  const relationships = {} as Record<StoryCharacterId, CharacterRelationshipState>;
  for (const profile of HARARE_STORY_CAST) {
    relationships[profile.id] = {
      characterId: profile.id,
      score: profile.initialRelationship,
      rememberedNotes: [],
    };
  }
  return {
    currentChapterNumber: 1,
    storyCompleted: false,
    companyPhilosophy: 'undecided',
    onboardingDismissed: false,
    claimedChapterIds: [],
    resolvedDecisionIds: [],
    flags: [],
    relationships,
    history: [
      {
        day: 1,
        chapterNumber: 1,
        speakerId: 'mai_rudo',
        title: 'Chapter 1: One Key, One Bay',
        summary:
          '06:00 AM at Harare Central Rank. Auntie Mai Rudo hands you Uncle Tendai’s worn HiAce keys and points toward the Mbare morning queue.',
      },
    ],
  };
}

export function cloneStoryState(state: StoryState): StoryState {
  const relationships = {} as Record<StoryCharacterId, CharacterRelationshipState>;
  for (const [k, v] of Object.entries(state.relationships) as [
    StoryCharacterId,
    CharacterRelationshipState,
  ][]) {
    relationships[k] = {
      characterId: v.characterId,
      score: v.score,
      rememberedNotes: [...v.rememberedNotes],
    };
  }
  return {
    currentChapterNumber: state.currentChapterNumber,
    storyCompleted: state.storyCompleted,
    companyPhilosophy: state.companyPhilosophy,
    onboardingDismissed: state.onboardingDismissed,
    claimedChapterIds: [...state.claimedChapterIds],
    resolvedDecisionIds: [...state.resolvedDecisionIds],
    flags: [...state.flags],
    relationships,
    history: state.history.map((h) => ({ ...h })),
  };
}

export function evaluateObjective(
  obj: StoryObjectiveDef,
  metrics: StoryMetricsInput
): StoryObjectiveStatus {
  let current = 0;
  switch (obj.kind) {
    case 'journeys_completed':
      current = metrics.journeysCompleted;
      break;
    case 'routes_owned':
      current = metrics.routesOwned;
      break;
    case 'fleet_count':
      current = metrics.fleetCount;
      break;
    case 'reputation_min':
      current = Math.round(metrics.reputation);
      break;
    case 'rank_level':
      current = metrics.rankLevel;
      break;
    case 'operational_structures':
      current = metrics.operationalStructures;
      break;
    case 'mechanic_hired':
      current = metrics.mechanicCount;
      break;
    case 'staff_count':
      current = metrics.staffCount;
      break;
    case 'offscreen_trips':
      current = metrics.offscreenTripsCompleted;
      break;
    case 'districts_unlocked':
      current = metrics.districtsUnlocked;
      break;
    case 'driving_contracts_completed':
      current = metrics.drivingContractsCompleted ?? 0;
      break;
    case 'districts_discovered':
      current = metrics.districtsDiscovered ?? 1;
      break;
  }

  return {
    id: obj.id,
    label: obj.label,
    current,
    target: obj.target,
    completed: current >= obj.target,
  };
}

export function evaluateStoryProgress(
  state: StoryState,
  metrics: StoryMetricsInput
): StoryEvaluationResult {
  const chapter = getChapterByNumber(state.currentChapterNumber);
  const objectiveStatuses = chapter.objectives.map((o) => evaluateObjective(o, metrics));
  const decisionResolved = state.resolvedDecisionIds.includes(chapter.decision.id);
  const secondaryResolved = chapter.secondaryDecision
    ? state.resolvedDecisionIds.includes(chapter.secondaryDecision.id)
    : true;
  const allObjectivesDone = objectiveStatuses.every((o) => o.completed);

  if (
    !state.storyCompleted &&
    decisionResolved &&
    allObjectivesDone &&
    !state.claimedChapterIds.includes(chapter.chapterNumber)
  ) {
    state.claimedChapterIds.push(chapter.chapterNumber);
    state.history.unshift({
      day: metrics.currentDay,
      chapterNumber: chapter.chapterNumber,
      speakerId: chapter.leadSpeakerId,
      title: `Completed Ch.${chapter.chapterNumber}: ${chapter.title}`,
      summary: chapter.completionSummary,
    });
    if (state.history.length > 50) state.history.length = 50;

    if (chapter.chapterNumber < HARARE_STORY_CHAPTERS.length) {
      state.currentChapterNumber = chapter.chapterNumber + 1;
    } else {
      state.storyCompleted = true;
    }

    return {
      chapterCompleted: chapter,
      cashReward: chapter.rewardCash,
      reputationReward: chapter.rewardReputation,
      unlockDistrictIds: [...chapter.unlockDistrictIds],
      objectiveStatuses,
      decisionPending: false,
      secondaryDecisionPending: false,
    };
  }

  return {
    chapterCompleted: null,
    cashReward: 0,
    reputationReward: 0,
    unlockDistrictIds: [],
    objectiveStatuses,
    decisionPending: !state.storyCompleted && !decisionResolved,
    secondaryDecisionPending:
      !state.storyCompleted &&
      decisionResolved &&
      Boolean(chapter.secondaryDecision) &&
      !secondaryResolved,
  };
}

export function resolveStoryDecision(params: {
  state: StoryState;
  decisionId: string;
  choiceId: string;
  availableCash: number;
  currentDay: number;
  legacyInput?: EmpireLegacyInput;
}): StoryChoiceActionResult {
  const { state, decisionId, choiceId, availableCash, currentDay, legacyInput } = params;
  const chapter = getChapterByNumber(state.currentChapterNumber);

  let activeDecision: StoryDecisionDef | null = null;
  if (chapter.decision.id === decisionId) {
    activeDecision = chapter.decision;
  } else if (chapter.secondaryDecision && chapter.secondaryDecision.id === decisionId) {
    activeDecision = chapter.secondaryDecision;
  }

  if (!activeDecision) {
    return {
      ok: false,
      cashDelta: 0,
      reputationDelta: 0,
      unlockDistrictIds: [],
      message: '',
      error: 'This story decision is not currently active.',
    };
  }
  if (state.resolvedDecisionIds.includes(decisionId)) {
    return {
      ok: false,
      cashDelta: 0,
      reputationDelta: 0,
      unlockDistrictIds: [],
      message: '',
      error: 'You have already made this chapter decision.',
    };
  }

  const availableChoices = getAvailableChoicesForDecision(activeDecision, state);
  const choice: StoryDecisionChoice | undefined = availableChoices.find(
    (c) => c.id === choiceId
  );
  if (!choice) {
    return {
      ok: false,
      cashDelta: 0,
      reputationDelta: 0,
      unlockDistrictIds: [],
      message: '',
      error: 'Invalid or locked story choice.',
    };
  }

  // KE-BETA3: Enforce real Earned Ending Eligibility when legacyInput is provided
  if (choice.endingEligibility && legacyInput) {
    const eligMap = evaluateEndingChoicesEligibility(availableChoices, legacyInput);
    const status = eligMap[choice.id];
    if (status && !status.eligible) {
      return {
        ok: false,
        cashDelta: 0,
        reputationDelta: 0,
        unlockDistrictIds: [],
        message: '',
        error: `Ending not yet earned: ${status.missingReasons.join(' · ')}.`,
      };
    }
  }

  if (choice.cashDelta < 0 && availableCash < Math.abs(choice.cashDelta)) {
    return {
      ok: false,
      cashDelta: 0,
      reputationDelta: 0,
      unlockDistrictIds: [],
      message: '',
      error: `Need US$${Math.abs(choice.cashDelta)} to enact "${choice.label}".`,
    };
  }

  state.resolvedDecisionIds.push(decisionId);
  if (choice.clearFlags && choice.clearFlags.length > 0) {
    state.flags = state.flags.filter((f) => !choice.clearFlags!.includes(f));
  }
  for (const flag of choice.setFlags) {
    if (!state.flags.includes(flag)) {
      state.flags.push(flag);
    }
  }
  if (choice.setPhilosophy) {
    state.companyPhilosophy = choice.setPhilosophy;
  }

  for (const [charId, delta] of Object.entries(choice.relationshipDeltas) as [
    StoryCharacterId,
    number,
  ][]) {
    const rel = state.relationships[charId];
    if (rel && typeof delta === 'number') {
      rel.score = Math.max(-100, Math.min(100, roundCurrency(rel.score + delta)));
      rel.rememberedNotes.unshift(`Day ${currentDay}: ${choice.memoryNote}`);
      if (rel.rememberedNotes.length > 8) rel.rememberedNotes.length = 8;
    }
  }

  state.history.unshift({
    day: currentDay,
    chapterNumber: chapter.chapterNumber,
    speakerId: activeDecision.speakerId,
    title: activeDecision.title,
    summary: choice.outcomeText,
  });
  if (state.history.length > 50) state.history.length = 50;

  return {
    ok: true,
    cashDelta: choice.cashDelta,
    reputationDelta: choice.reputationDelta,
    unlockDistrictIds: [...(choice.unlockDistrictIds ?? [])],
    message: `${activeDecision.title}: ${choice.outcomeText}`,
  };
}
