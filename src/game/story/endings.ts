import type { StoryState } from './types';

/**
 * KE-BETA2 Multi-Dimensional Campaign Ending Assessment & Post-Campaign Mastery
 * -----------------------------------------------------------------------------
 * Evaluates the player's actual Harare empire across 6 operational & narrative
 * dimensions instead of a single cash threshold, cites real choices made during
 * the campaign, and tracks optional Endless Mastery challenges after Ch.12.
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
  overallLegacyScore: number; // 0..100
  dimensions: EmpireLegacyDimension[];
  definingDecisionsCited: string[];
  act1Complete: boolean;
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
          (storyState.flags.includes('ch4_gold_safety') ? 15 : 0)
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

  if (
    storyState.companyPhilosophy === 'commuter_champion' ||
    (repScore >= 78 && complianceScore >= 80 && storyState.relationships.tariro?.score >= 40)
  ) {
    recommendedArchetypeTitle = 'Commuter-First Harare Champion';
    recommendedArchetypeSummary =
      'Harare commuters trust your colours first — built on fair fares, safe brakes, and standing with Mai Rudo and Tariro.';
  } else if (
    storyState.companyPhilosophy === 'crew_cooperative' ||
    (storyState.relationships.big_sam?.score >= 45 && storyState.relationships.tee_moyo?.score >= 45)
  ) {
    recommendedArchetypeTitle = 'Crew-Built Cooperative Empire';
    recommendedArchetypeSummary =
      'Drivers and mechanics stay with you for years — powered by Big Sam’s shift discipline and Tee Moyo’s workshop craft.';
  } else if (
    storyState.companyPhilosophy === 'fleet_industrialist' ||
    (financeScore >= 75 && fleetCount >= 6)
  ) {
    recommendedArchetypeTitle = 'Metropolitan Fleet Industrialist';
    recommendedArchetypeSummary =
      'A disciplined, capital-strong Harare transport house commanding multi-corridor volume with Chipo Dube’s clean books.';
  } else if (
    storyState.companyPhilosophy === 'contract_specialist' ||
    (complianceScore >= 85 && drivingContractsCompleted >= 4)
  ) {
    recommendedArchetypeTitle = 'Zero-Defect Contract Specialist';
    recommendedArchetypeSummary =
      'Known across CBD, Southerton, and Borrowdale for immaculate VID compliance and reliable specialist runs.';
  } else if (fleetCount >= 4 && operationalStructuresCount >= 2 && ownedRouteCount >= 4) {
    recommendedArchetypeTitle = 'Diversified Harare Operator';
    recommendedArchetypeSummary =
      'Balancing depots, corridors, and kombi models across Greater Harare with steady commercial footing.';
  }

  const definingDecisionsCited = storyState.history
    .filter((h) => !h.title.startsWith('Completed Ch.'))
    .slice(0, 5)
    .map((h) => `Day ${h.day} (Ch.${h.chapterNumber}): ${h.title} — ${h.summary}`);

  return {
    recommendedArchetypeTitle,
    recommendedArchetypeSummary,
    overallLegacyScore,
    dimensions,
    definingDecisionsCited,
    act1Complete: storyState.claimedChapterIds.includes(4),
  };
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
