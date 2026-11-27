/**
 * Kombi Empire — Progressive First-Session Onboarding Guide (KE-PLAY1)
 * --------------------------------------------------------------------
 * Pure TypeScript simulation module — ZERO DOM / Canvas / Three.js / React imports.
 * Guides new players through one complete real passenger journey:
 *   1. Take the wheel (enter Driving Mode)
 *   2. Board waiting commuters at Harare Central Rank
 *   3. Follow the amber GPS directions on the road
 *   4. Deliver passengers at their destination stop and collect fares
 *   5. Return to Management Mode to review earnings and grow your fleet
 */

export type OnboardingStepId =
  | 'enter_driving'
  | 'board_passengers'
  | 'follow_gps'
  | 'deliver_passengers'
  | 'return_manage';

export const ONBOARDING_STEP_ORDER: readonly OnboardingStepId[] = [
  'enter_driving',
  'board_passengers',
  'follow_gps',
  'deliver_passengers',
  'return_manage',
];

export interface OnboardingGuideState {
  completedSteps: OnboardingStepId[];
  skipped: boolean;
  minimized: boolean;
  completedAtDay: number | null;
}

export interface OnboardingStepPresentation {
  id: OnboardingStepId;
  stepNumber: number;
  totalSteps: number;
  title: string;
  hint: string;
  mode: 'management' | 'driving';
}

export function createInitialOnboardingGuideState(alreadyCompleted = false): OnboardingGuideState {
  if (alreadyCompleted) {
    return {
      completedSteps: [...ONBOARDING_STEP_ORDER],
      skipped: false,
      minimized: true,
      completedAtDay: 1,
    };
  }
  return {
    completedSteps: [],
    skipped: false,
    minimized: false,
    completedAtDay: null,
  };
}

export function cloneOnboardingGuideState(
  state: Partial<OnboardingGuideState> | undefined | null,
  defaultCompleted = false
): OnboardingGuideState {
  if (!state || typeof state !== 'object') {
    return createInitialOnboardingGuideState(defaultCompleted);
  }
  const validIds = new Set<string>(ONBOARDING_STEP_ORDER);
  const completedSteps = Array.isArray(state.completedSteps)
    ? state.completedSteps.filter(
        (id): id is OnboardingStepId => typeof id === 'string' && validIds.has(id)
      )
    : defaultCompleted
      ? [...ONBOARDING_STEP_ORDER]
      : [];

  return {
    completedSteps: Array.from(new Set(completedSteps)),
    skipped: Boolean(state.skipped),
    minimized: Boolean(state.minimized),
    completedAtDay:
      typeof state.completedAtDay === 'number' && Number.isFinite(state.completedAtDay)
        ? state.completedAtDay
        : null,
  };
}

export function isOnboardingComplete(state: OnboardingGuideState): boolean {
  if (state.skipped) return true;
  return ONBOARDING_STEP_ORDER.every((step) => state.completedSteps.includes(step));
}

export function markOnboardingStepComplete(
  state: OnboardingGuideState,
  stepId: OnboardingStepId,
  currentDay: number
): boolean {
  if (state.completedSteps.includes(stepId)) return false;

  // Completing a later milestone naturally satisfies earlier prerequisite milestones
  const idx = ONBOARDING_STEP_ORDER.indexOf(stepId);
  for (let i = 0; i <= idx; i += 1) {
    const id = ONBOARDING_STEP_ORDER[i];
    if (!state.completedSteps.includes(id)) {
      state.completedSteps.push(id);
    }
  }

  if (ONBOARDING_STEP_ORDER.every((step) => state.completedSteps.includes(step))) {
    state.completedAtDay = currentDay;
  }
  return true;
}

export function getActiveOnboardingStep(
  state: OnboardingGuideState,
  context?: {
    pickupName?: string;
    destinationName?: string;
    inDrivingMode?: boolean;
  }
): OnboardingStepPresentation | null {
  if (state.skipped) return null;
  const nextId = ONBOARDING_STEP_ORDER.find((id) => !state.completedSteps.includes(id));
  if (!nextId) return null;

  const stepNumber = ONBOARDING_STEP_ORDER.indexOf(nextId) + 1;
  const totalSteps = ONBOARDING_STEP_ORDER.length;
  const pickup = context?.pickupName ?? 'Harare Central Rank';
  const dest = context?.destinationName ?? 'Mbare Musika Terminus';

  switch (nextId) {
    case 'enter_driving':
      return {
        id: nextId,
        stepNumber,
        totalSteps,
        title: 'Take the wheel of your kombi',
        hint: 'Click Drive at the top to drive onto Harare streets and run your first fare.',
        mode: 'management',
      };
    case 'board_passengers':
      return {
        id: nextId,
        stepNumber,
        totalSteps,
        title: `Board passengers at ${pickup}`,
        hint: context?.inDrivingMode
          ? `Pull up to ${pickup} and press [E] to load waiting commuters.`
          : 'Click Drive to pick up waiting commuters at Harare Central Rank.',
        mode: 'driving',
      };
    case 'follow_gps':
      return {
        id: nextId,
        stepNumber,
        totalSteps,
        title: `Follow GPS toward ${dest}`,
        hint: `Use WASD or Arrow keys and follow the amber GPS route to ${dest}.`,
        mode: 'driving',
      };
    case 'deliver_passengers':
      return {
        id: nextId,
        stepNumber,
        totalSteps,
        title: `Drop off passengers at ${dest}`,
        hint: `Stop inside ${dest} and press [E] to drop off commuters and collect fares.`,
        mode: 'driving',
      };
    case 'return_manage':
      return {
        id: nextId,
        stepNumber,
        totalSteps,
        title: 'Return to Management Mode',
        hint: context?.inDrivingMode
          ? 'Click Manage (or press Tab) to review your cash and expand your fleet.'
          : 'Great run! Check your Cashflow, Fleet, or Routes to grow your company.',
        mode: 'driving',
      };
  }
}
