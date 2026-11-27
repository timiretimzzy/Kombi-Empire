import { getCharacterById } from './characters';
import type {
  EndingEligibilityStatus,
  StoryDecisionChoice,
  StoryState,
} from './types';

/**
 * KE-BETA2 / KE-BETA3 Multi-Dimensional Campaign Ending Assessment, Earned Eligibility
 * & Post-Campaign Endless Mastery
 * ------------------------------------------------------------------------------------
 * Evaluates the player's actual Harare empire across 6 operational & narrative
 * dimensions instead of a single cash threshold, cites real choices made during
 * the campaign, enforces EARNED Chapter 12 Ending Eligibility (with a non-softlock
 * best-fit fallback so no player is trapped), and tracks Endless Mastery challenges.
 *
 * ZERO DOM / Three.js imports — 100% pure TypeScript & Vitest-testable.
 */

export interface EmpireLegacyDimension {
  id: string;
  label: string;
  score: number; // 0..100
  summary: string;
}

export interface EmpireLegacyAssessment {
  recommendedArchetypeTitle: string;
  recommendedArchetypeSummary: string;
  recommendedEndingChoiceId: string;
  overallLegacyScore: number; // 0..100
  dimensions: EmpireLegacyDimension[];
  definingDecisionsCited: string[];
  act1Complete: boolean;
  act2Complete: boolean;
  act3Complete: boolean;
  campaignComplete: boolean;
}

export interface PostCampaignChallenge {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface EmpireLegacyInput {
  cash: number;
  totalDebt: number;
  lifetimeRevenue: number;
  reputation: number;
  fleetCount: number;
  distinctArchetypesOwned: number;
  ownedRouteCount: number;
  unlockedDistrictCount: number;
  discoveredDistrictCount: number;
  drivingContractsCompleted: number;
  operationalStructuresCount: number;
  totalComplianceViolations: number;
  storyState: StoryState;
}

export function evaluateEmpireLegacy(input: EmpireLegacyInput): EmpireLegacyAssessment {
  const {
    cash,
    totalDebt,
    lifetimeRevenue,
    reputation,
    fleetCount,
    distinctArchetypesOwned,
    ownedRouteCount,
    unlockedDistrictCount,
    discoveredDistrictCount,
    drivingContractsCompleted,
    operationalStructuresCount,
    totalComplianceViolations,
    storyState,
  } = input;

  const netLiquidity = cash - totalDebt;
  const financeScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        Math.min(45, (lifetimeRevenue / 25000) * 45) +
          Math.min(35, Math.max(0, (netLiquidity / 12000) * 35)) +
          (totalDebt === 0 ? 20 : Math.max(0, 20 - (totalDebt / 8000) * 20))
      )
    )
  );

  const repScore = Math.max(0, Math.min(100, Math.round(reputation)));

  const allyCount = Object.values(storyState.relationships).filter((r) => r.score >= 50).length;
  const supportiveCount = Object.values(storyState.relationships).filter((r) => r.score >= 22).length;
  const allianceScore = Math.min(100, Math.round(allyCount * 16 + supportiveCount * 4));

  const fleetScore = Math.min(
    100,
    Math.round(
      Math.min(50, (fleetCount / 8) * 50) +
        Math.min(25, (distinctArchetypesOwned / 3) * 25) +
        Math.min(25, (operationalStructuresCount / 3) * 25)
    )
  );

  const complianceScore = Math.max(
    15,
    Math.min(
      100,
      Math.round(
        85 -
          totalComplianceViolations * 8 +
          (storyState.flags.includes('ch4_gold_safety') ? 10 : 0) +
          (storyState.flags.includes('ch10_makoni_corridor_board') ? 5 : 0)
      )
    )
  );

  const roadScore = Math.min(
    100,
    Math.round(
      Math.min(50, (discoveredDistrictCount / 16) * 50) +
        Math.min(35, (drivingContractsCompleted / 8) * 35) +
        Math.min(15, (ownedRouteCount / 8) * 15)
    )
  );

  const dimensions: EmpireLegacyDimension[] = [
    {
      id: 'finance',
      label: 'Financial Discipline',
      score: financeScore,
      summary: `US$${Math.round(lifetimeRevenue).toLocaleString()} lifetime rev · US$${Math.round(totalDebt).toLocaleString()} debt`,
    },
    {
      id: 'reputation',
      label: 'Commuter Trust',
      score: repScore,
      summary: `Reputation ${Math.round(reputation)}/100 across ${ownedRouteCount} routes`,
    },
    {
      id: 'alliances',
      label: 'Harare Relationships',
      score: allianceScore,
      summary: `${allyCount} Trusted Allies · ${supportiveCount} Supportive contacts`,
    },
    {
      id: 'fleet',
      label: 'Fleet & Depot Scale',
      score: fleetScore,
      summary: `${fleetCount} kombis (${distinctArchetypesOwned} models) · ${operationalStructuresCount} depots`,
    },
    {
      id: 'compliance',
      label: 'Safety & Compliance',
      score: complianceScore,
      summary: `${totalComplianceViolations} violations recorded`,
    },
    {
      id: 'roadcraft',
      label: 'Harare Road Mastery',
      score: roadScore,
      summary: `${discoveredDistrictCount}/16 driven · ${unlockedDistrictCount}/16 metro districts`,
    },
  ];

  const overallLegacyScore = Math.round(
    dimensions.reduce((sum, d) => sum + d.score, 0) / dimensions.length
  );

  let recommendedArchetypeTitle = 'Resilient Harare Hustler';
  let recommendedArchetypeSummary =
    'You survived the tough early months at Bay 1 and kept your kombis rolling through sheer grit.';
  let recommendedEndingChoiceId = 'ch12_dominant_private';

  if (
    storyState.companyPhilosophy === 'commuter_champion' ||
    (repScore >= 76 && complianceScore >= 78 && (storyState.relationships.tariro?.score ?? 0) >= 40)
  ) {
    recommendedArchetypeTitle = 'Commuter-First Harare Champion';
    recommendedArchetypeSummary =
      'Harare commuters trust your colours first — built on fair fares, safe brakes, and standing with Mai Rudo and Tariro.';
    recommendedEndingChoiceId = 'ch12_commuter_first';
  } else if (
    storyState.companyPhilosophy === 'crew_cooperative' ||
    ((storyState.relationships.big_sam?.score ?? 0) >= 45 &&
      (storyState.relationships.tee_moyo?.score ?? 0) >= 45)
  ) {
    recommendedArchetypeTitle = 'Crew-Built Cooperative Empire';
    recommendedArchetypeSummary =
      'Drivers and mechanics stay with you for years — powered by Big Sam’s shift discipline and Tee Moyo’s workshop craft.';
    recommendedEndingChoiceId = 'ch12_cooperative_empire';
  } else if (
    storyState.companyPhilosophy === 'contract_specialist' ||
    (complianceScore >= 82 && drivingContractsCompleted >= 4)
  ) {
    recommendedArchetypeTitle = 'Zero-Defect Contract Specialist';
    recommendedArchetypeSummary =
      'Known across CBD, Southerton, and Borrowdale for immaculate VID compliance and reliable specialist runs.';
    recommendedEndingChoiceId = 'ch12_contract_specialist';
  } else if (
    storyState.companyPhilosophy === 'diversified_empire' ||
    (fleetCount >= 5 && operationalStructuresCount >= 3 && ownedRouteCount >= 5)
  ) {
    recommendedArchetypeTitle = 'Diversified Harare Operator';
    recommendedArchetypeSummary =
      'Balancing depots, corridors, and kombi models across Greater Harare with steady commercial footing.';
    recommendedEndingChoiceId = 'ch12_diversified_company';
  } else if (
    storyState.companyPhilosophy === 'fleet_industrialist' ||
    (financeScore >= 65 && fleetCount >= 5)
  ) {
    recommendedArchetypeTitle = 'Metropolitan Fleet Industrialist';
    recommendedArchetypeSummary =
      'A disciplined, capital-strong Harare transport house commanding multi-corridor volume with Chipo Dube’s clean books.';
    recommendedEndingChoiceId = 'ch12_dominant_private';
  }

  const definingDecisionsCited = storyState.history
    .filter((h) => !h.title.startsWith('Completed Ch.'))
    .slice(0, 8)
    .map((h) => `Day ${h.day} (Ch.${h.chapterNumber}): ${h.title} — ${h.summary}`);

  return {
    recommendedArchetypeTitle,
    recommendedArchetypeSummary,
    recommendedEndingChoiceId,
    overallLegacyScore,
    dimensions,
    definingDecisionsCited,
    act1Complete: storyState.claimedChapterIds.includes(4),
    act2Complete: storyState.claimedChapterIds.includes(6),
    act3Complete: storyState.claimedChapterIds.includes(9),
    campaignComplete: storyState.storyCompleted,
  };
}

/**
 * KE-BETA3: Evaluates earned eligibility for Chapter 12 legacy endings.
 * Guarantees ZERO softlocks: if a player reaches Ch.12 before satisfying any specialized
 * charter bar, their highest-fit recommended ending unlocks as an Earned Track-Record Legacy
 * while rival charters remain honestly locked until earned.
 */
export function evaluateEndingChoicesEligibility(
  choices: readonly StoryDecisionChoice[],
  input: EmpireLegacyInput
): Record<string, EndingEligibilityStatus> {
  const results: Record<string, EndingEligibilityStatus> = {};
  let anyDirectlyEligible = false;

  for (const choice of choices) {
    const req = choice.endingEligibility;
    if (!req) {
      results[choice.id] = {
        choiceId: choice.id,
        eligible: true,
        viaFallback: false,
        metReasons: ['Unconditional charter'],
        missingReasons: [],
      };
      anyDirectlyEligible = true;
      continue;
    }

    const metReasons: string[] = [];
    const missingReasons: string[] = [];

    if (typeof req.minReputation === 'number') {
      if (input.reputation >= req.minReputation) {
        metReasons.push(`Reputation ${Math.round(input.reputation)}/${req.minReputation}`);
      } else {
        missingReasons.push(`Need Rep ${req.minReputation}+ (now ${Math.round(input.reputation)})`);
      }
    }
    if (typeof req.minFleetCount === 'number') {
      if (input.fleetCount >= req.minFleetCount) {
        metReasons.push(`Fleet ${input.fleetCount}/${req.minFleetCount}`);
      } else {
        missingReasons.push(`Need ${req.minFleetCount}+ kombis (now ${input.fleetCount})`);
      }
    }
    if (typeof req.minLifetimeRevenue === 'number') {
      if (input.lifetimeRevenue >= req.minLifetimeRevenue) {
        metReasons.push(`Revenue US$${Math.round(input.lifetimeRevenue).toLocaleString()}`);
      } else {
        missingReasons.push(
          `Need US$${req.minLifetimeRevenue.toLocaleString()}+ lifetime rev`
        );
      }
    }
    if (typeof req.minOperationalStructures === 'number') {
      if (input.operationalStructuresCount >= req.minOperationalStructures) {
        metReasons.push(`Depots ${input.operationalStructuresCount}/${req.minOperationalStructures}`);
      } else {
        missingReasons.push(
          `Need ${req.minOperationalStructures}+ operational depots (now ${input.operationalStructuresCount})`
        );
      }
    }
    if (typeof req.minDrivingContracts === 'number') {
      if (input.drivingContractsCompleted >= req.minDrivingContracts) {
        metReasons.push(`Driving contracts ${input.drivingContractsCompleted}/${req.minDrivingContracts}`);
      } else {
        missingReasons.push(
          `Need ${req.minDrivingContracts}+ driving contracts (now ${input.drivingContractsCompleted})`
        );
      }
    }
    if (typeof req.maxDebt === 'number') {
      if (input.totalDebt <= req.maxDebt) {
        metReasons.push(`Debt US$${Math.round(input.totalDebt)} <= US$${req.maxDebt}`);
      } else {
        missingReasons.push(
          `Keep debt <= US$${req.maxDebt.toLocaleString()} (now US$${Math.round(input.totalDebt).toLocaleString()})`
        );
      }
    }
    if (typeof req.maxViolations === 'number') {
      if (input.totalComplianceViolations <= req.maxViolations) {
        metReasons.push(`Violations ${input.totalComplianceViolations} <= ${req.maxViolations}`);
      } else {
        missingReasons.push(
          `Max ${req.maxViolations} VID violations (have ${input.totalComplianceViolations})`
        );
      }
    }
    if (req.requiredCharacterScores && req.requiredCharacterScores.length > 0) {
      for (const cs of req.requiredCharacterScores) {
        const score = input.storyState.relationships[cs.characterId]?.score ?? 0;
        const name = getCharacterById(cs.characterId).name;
        if (score >= cs.minScore) {
          metReasons.push(`${name} ${score}/${cs.minScore}`);
        } else {
          missingReasons.push(`${name} standing ${cs.minScore}+ (now ${score})`);
        }
      }
    }
    if (req.qualifyingFlags && req.qualifyingFlags.length > 0) {
      const matched = req.qualifyingFlags.find((f) => input.storyState.flags.includes(f));
      if (matched) {
        metReasons.push(`Backed by campaign history (${matched})`);
      } else {
        missingReasons.push(`Requires aligned Act II–IV charter decision`);
      }
    }

    const eligible = missingReasons.length === 0;
    if (eligible) anyDirectlyEligible = true;
    results[choice.id] = {
      choiceId: choice.id,
      eligible,
      viaFallback: false,
      metReasons,
      missingReasons,
    };
  }

  // Non-softlock guarantee: if no specialized charter is met yet at Ch.12 entry,
  // unlock the player's highest-fit recommended archetype as their Earned Fallback Legacy.
  if (!anyDirectlyEligible && choices.length > 0) {
    const legacy = evaluateEmpireLegacy(input);
    const fallbackId = results[legacy.recommendedEndingChoiceId]
      ? legacy.recommendedEndingChoiceId
      : choices[0].id;
    results[fallbackId] = {
      ...results[fallbackId],
      eligible: true,
      viaFallback: true,
      metReasons: [
        ...results[fallbackId].metReasons,
        `Earned via best-fit Empire Legacy (${legacy.recommendedArchetypeTitle})`,
      ],
    };
  }

  return results;
}

export function evaluatePostCampaignChallenges(input: EmpireLegacyInput): PostCampaignChallenge[] {
  const allyCount = Object.values(input.storyState.relationships).filter((r) => r.score >= 50).length;
  return [
    {
      id: 'end_all_16_driven',
      title: 'Every Road of Greater Harare',
      description: 'Personally drive into all 16 Greater Harare districts.',
      current: input.discoveredDistrictCount,
      target: 16,
      completed: input.discoveredDistrictCount >= 16,
    },
    {
      id: 'end_debt_free_10',
      title: 'Debt-Free 10-Kombi Flagship',
      description: 'Operate 10+ kombis simultaneously with US$0 loan debt.',
      current: input.totalDebt === 0 ? input.fleetCount : 0,
      target: 10,
      completed: input.totalDebt === 0 && input.fleetCount >= 10,
    },
    {
      id: 'end_five_allies',
      title: 'Council of Harare Legends',
      description: 'Earn Trusted Ally standing (50+) with at least 5 of the 8 Harare cast members.',
      current: allyCount,
      target: 5,
      completed: allyCount >= 5,
    },
    {
      id: 'end_all_3_models',
      title: 'Full HiAce Heritage Lineup',
      description: 'Own an H100, an H200 Siyaya, and a 2018 Quantum Executive at the same time.',
      current: input.distinctArchetypesOwned,
      target: 3,
      completed: input.distinctArchetypesOwned >= 3,
    },
    {
      id: 'end_master_contractor',
      title: 'Harare Road Captain',
      description: 'Complete 10 real open-world driving contracts across the city.',
      current: input.drivingContractsCompleted,
      target: 10,
      completed: input.drivingContractsCompleted >= 10,
    },
    {
      id: 'end_85_rep_network',
      title: 'Citywide Gold Standard',
      description: 'Hold 85+ Operator Reputation across 8+ owned Harare corridors.',
      current: input.ownedRouteCount >= 8 ? Math.round(input.reputation) : 0,
      target: 85,
      completed: input.ownedRouteCount >= 8 && input.reputation >= 85,
    },
  ];
}
