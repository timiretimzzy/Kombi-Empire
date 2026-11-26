/**
 * Pure-TS Driving Mastery & Operator Skill Progression (`KE-BETA1`)
 * ------------------------------------------------------------------
 * Earned strictly through real open-world Harare driving performance (zero button-mashing XP!):
 *   1. Smooth Operator  — clean km driven without collisions or pothole slams -> cuts wear & adds passenger tips
 *   2. Harare Navigator — districts explored (1..16) & contracts finished     -> unlocks premium charters & pay bonus
 *   3. Diesel Saver     — real km driven obeying speed limits & smooth cruise -> cuts real driving diesel burn
 *   4. Lawful Pro       — clean ZRP/VID checkpoints & zero wrong-way runs     -> extra reputation on clean stops
 *
 * ZERO Three.js / DOM / Canvas imports — 100% deterministic & Vitest-testable.
 */

export interface DrivingMasteryState {
  cleanKmDriven: number;
  zeroDamageMissionsCompleted: number;
  cleanZrpCheckpointsPassed: number;
  wrongWayViolations: number;
  potholesAvoidedStreakKm: number;
  totalContractsCompleted: number;
  /** Anti-farming map: contractId -> last gameDay completed */
  contractCooldownByDay: Record<string, number>;
}

export interface DrivingMasteryLevels {
  smoothOperatorLevel: number; // 1..5
  harareNavigatorLevel: number; // 1..5
  dieselSaverLevel: number; // 1..5
  lawfulProLevel: number; // 1..5
  overallRankTitle: string;
  drivingFuelSavingPct: number; // 0..0.16
  drivingWearReductionPct: number; // 0..0.24
  drivenFareTipBonusPct: number; // 0..0.16
  contractPayBonusPct: number; // 0..0.20
  cleanZrpRepBonus: number; // 0..0.8
}

export function createInitialDrivingMasteryState(): DrivingMasteryState {
  return {
    cleanKmDriven: 0,
    zeroDamageMissionsCompleted: 0,
    cleanZrpCheckpointsPassed: 0,
    wrongWayViolations: 0,
    potholesAvoidedStreakKm: 0,
    totalContractsCompleted: 0,
    contractCooldownByDay: {},
  };
}

export function cloneDrivingMasteryState(
  s?: Partial<DrivingMasteryState> | null
): DrivingMasteryState {
  const base = createInitialDrivingMasteryState();
  if (!s) return base;
  return {
    cleanKmDriven: Number(s.cleanKmDriven ?? 0),
    zeroDamageMissionsCompleted: Number(s.zeroDamageMissionsCompleted ?? 0),
    cleanZrpCheckpointsPassed: Number(s.cleanZrpCheckpointsPassed ?? 0),
    wrongWayViolations: Number(s.wrongWayViolations ?? 0),
    potholesAvoidedStreakKm: Number(s.potholesAvoidedStreakKm ?? 0),
    totalContractsCompleted: Number(s.totalContractsCompleted ?? 0),
    contractCooldownByDay: { ...(s.contractCooldownByDay ?? {}) },
  };
}

function tierFromThresholds(val: number, thresholds: readonly [number, number, number, number]): number {
  let lvl = 1;
  for (const t of thresholds) {
    if (val >= t) lvl += 1;
  }
  return lvl;
}

export function evaluateDrivingMastery(
  state: DrivingMasteryState,
  discoveredDistrictCount: number
): DrivingMasteryLevels {
  const smoothScore = state.cleanKmDriven + state.zeroDamageMissionsCompleted * 6;
  const smoothOperatorLevel = tierFromThresholds(smoothScore, [3, 12, 28, 60]);

  const navScore = discoveredDistrictCount + state.totalContractsCompleted * 2;
  const harareNavigatorLevel = tierFromThresholds(navScore, [3, 7, 13, 22]);

  const dieselSaverLevel = tierFromThresholds(state.potholesAvoidedStreakKm + state.cleanKmDriven * 0.6, [
    2,
    10,
    24,
    50,
  ]);

  const lawScore = Math.max(0, state.cleanZrpCheckpointsPassed * 2 - state.wrongWayViolations);
  const lawfulProLevel = tierFromThresholds(lawScore, [2, 6, 12, 20]);

  const avg = (smoothOperatorLevel + harareNavigatorLevel + dieselSaverLevel + lawfulProLevel) / 4;
  let overallRankTitle = 'Rookie Kombi Driver';
  if (avg >= 4.25) overallRankTitle = 'Harare Road Legend';
  else if (avg >= 3.25) overallRankTitle = 'Master Corridor Captain';
  else if (avg >= 2.25) overallRankTitle = 'Trusted Harare Driver';
  else if (avg >= 1.5) overallRankTitle = 'Rank-Tested Operator';

  return {
    smoothOperatorLevel,
    harareNavigatorLevel,
    dieselSaverLevel,
    lawfulProLevel,
    overallRankTitle,
    drivingFuelSavingPct: Number(((dieselSaverLevel - 1) * 0.04).toFixed(3)),
    drivingWearReductionPct: Number(((smoothOperatorLevel - 1) * 0.06).toFixed(3)),
    drivenFareTipBonusPct: Number(((smoothOperatorLevel - 1) * 0.04).toFixed(3)),
    contractPayBonusPct: Number(((harareNavigatorLevel - 1) * 0.05).toFixed(3)),
    cleanZrpRepBonus: Number(((lawfulProLevel - 1) * 0.2).toFixed(2)),
  };
}
