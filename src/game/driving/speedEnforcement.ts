import type { WorldActivityProfile } from './worldActivityTypes';

/**
 * KE-LIFE1 deterministic speeding-observation contract.
 *
 * Pure TypeScript only: no DOM, Three.js, Math.random() or Save V12 fields.
 * A speeding vehicle is not fined automatically every frame — an enforcement
 * source (fixed ZRP post or visible patrol) must observe it, the first offence
 * is a recorded caution, repeat offences escalate through the existing engine
 * cash path, and cooldowns prevent duplicate citations.
 */

export const SPEED_TOLERANCE_KMH = 12;
export const SPEED_CAUTION_COOLDOWN_SEC = 12;
export const SPEED_CITATION_COOLDOWN_SEC = 25;
export const MOBILE_PATROL_MIN_PRESENCE = 0.35;

export type SpeedEnforcementSourceKind = 'fixed_zrp' | 'mobile_patrol';

export interface SpeedEnforcementSource {
  id: string;
  name: string;
  kind: SpeedEnforcementSourceKind;
}

export interface SpeedEnforcementState {
  cautionCount: number;
  citationCount: number;
  lastCautionAtSec: number;
  lastCitationAtSec: number;
  lastSourceId: string | null;
}

export interface SpeedEnforcementDecision {
  kind: 'caution' | 'citation';
  sourceId: string;
  offenceCount: number;
  message: string;
}

export function createInitialSpeedEnforcementState(): SpeedEnforcementState {
  return {
    cautionCount: 0,
    citationCount: 0,
    lastCautionAtSec: -Infinity,
    lastCitationAtSec: -Infinity,
    lastSourceId: null,
  };
}

export function observeSpeedEnforcement(params: {
  state: SpeedEnforcementState;
  source: SpeedEnforcementSource;
  speedKmh: number;
  speedLimitKmh: number;
  elapsedSeconds: number;
  activity?: Pick<WorldActivityProfile, 'enforcementPresence'>;
}): SpeedEnforcementDecision | null {
  const { state, source, speedKmh, speedLimitKmh, elapsedSeconds, activity } = params;
  const excess = speedKmh - speedLimitKmh;
  if (excess <= SPEED_TOLERANCE_KMH) return null;

  // A caller that supplies no activity profile has not proven a visible patrol;
  // mobile citations require explicit enforcement presence.
  if (
    source.kind === 'mobile_patrol' &&
    (activity?.enforcementPresence ?? 0) < MOBILE_PATROL_MIN_PRESENCE
  ) {
    return null;
  }

  if (
    elapsedSeconds - state.lastCautionAtSec < SPEED_CAUTION_COOLDOWN_SEC ||
    elapsedSeconds - state.lastCitationAtSec < SPEED_CITATION_COOLDOWN_SEC
  ) {
    return null;
  }

  state.lastSourceId = source.id;
  if (state.citationCount === 0 && state.cautionCount === 0) {
    state.cautionCount += 1;
    state.lastCautionAtSec = elapsedSeconds;
    return {
      kind: 'caution',
      sourceId: source.id,
      offenceCount: 0,
      message: `${source.name}: ZRP caution — slow to ${Math.round(speedLimitKmh)} km/h or the next stop carries a fine.`,
    };
  }

  state.citationCount += 1;
  state.lastCitationAtSec = elapsedSeconds;
  const ordinal = state.citationCount;
  return {
    kind: 'citation',
    sourceId: source.id,
    offenceCount: ordinal,
    message: `${source.name}: speeding ${Math.round(speedKmh)} in a ${Math.round(speedLimitKmh)} zone.`,
  };
}
