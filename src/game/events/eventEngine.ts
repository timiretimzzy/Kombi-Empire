import { roundCurrency } from '../economy/finance';
import { SeededRng, type SeededRngState } from '../simulation/prng';
import { KE01_EVENT_CATALOG, type RandomEventCategory } from './types';

export interface EventChoiceOption {
  id: string;
  label: string;
  cashDelta: number;
  reputationDelta: number;
  mitigatesSpeedPenalty?: boolean;
  mitigatesFuelSpike?: boolean;
  mitigatesDemandDrop?: boolean;
  endsEventImmediately?: boolean;
  outcomeSummary: string;
}

export interface ActiveHarareEvent {
  instanceId: string;
  definitionId: string;
  title: string;
  category: RandomEventCategory;
  description: string;
  startedDay: number;
  startedTimeText: string;
  remainingSimMinutes: number;
  totalDurationSimMinutes: number;
  demandMultiplier: number;
  fuelPriceMultiplier: number;
  trafficSpeedMultiplier: number;
  boardingSpeedMultiplier: number;
  priceCutActive: boolean;
  disruptedSegmentIds: string[];
  choices: EventChoiceOption[];
  chosenOptionId: string | null;
  chosenSummary: string | null;
}

export interface PastHarareEvent {
  instanceId: string;
  definitionId: string;
  title: string;
  category: RandomEventCategory;
  startedDay: number;
  outcome: string;
}

export interface ActiveEventModifiers {
  demandMultiplier: number;
  fuelPriceMultiplier: number;
  trafficSpeedMultiplier: number;
  boardingSpeedMultiplier: number;
  priceCutActive: boolean;
  disruptedSegmentIds: string[];
}

export interface EventSystemState {
  rngState: SeededRngState;
  nextEventSeq: number;
  cooldownSimMinutes: number;
  activeEvent: ActiveHarareEvent | null;
  history: PastHarareEvent[];
}

export interface EventActionResult {
  ok: boolean;
  cashDelta: number;
  reputationDelta: number;
  message: string;
  error?: string;
}

export const EVENT_SYSTEM_CONFIG = {
  initialCooldownSimMinutes: 260,
  minCooldownAfterEventSimMinutes: 240,
  maxCooldownAfterEventSimMinutes: 460,
  maxHistoryLength: 20,
} as const;

export function createInitialEventSystemState(
  seed: number = 20260707
): EventSystemState {
  const rng = new SeededRng(seed);
  return {
    rngState: rng.getState(),
    nextEventSeq: 1,
    cooldownSimMinutes: EVENT_SYSTEM_CONFIG.initialCooldownSimMinutes,
    activeEvent: null,
    history: [],
  };
}

export function cloneEventSystemState(state: EventSystemState): EventSystemState {
  return {
    rngState: { ...state.rngState },
    nextEventSeq: state.nextEventSeq,
    cooldownSimMinutes: state.cooldownSimMinutes,
    activeEvent: state.activeEvent
      ? {
          ...state.activeEvent,
          disruptedSegmentIds: [...state.activeEvent.disruptedSegmentIds],
          choices: state.activeEvent.choices.map((c) => ({ ...c })),
        }
      : null,
    history: state.history.map((h) => ({ ...h })),
  };
}

function buildEventInstance(
  definitionId: string,
  seq: number,
  day: number,
  timeText: string
): ActiveHarareEvent {
  const def =
    KE01_EVENT_CATALOG.find((e) => e.id === definitionId) ?? KE01_EVENT_CATALOG[0];

  let demandMultiplier = def.demandMultiplier ?? 1.0;
  let fuelPriceMultiplier = def.fuelPriceMultiplier ?? 1.0;
  let trafficSpeedMultiplier = 1.0;
  let boardingSpeedMultiplier = 1.0;
  let priceCutActive = false;
  let disruptedSegmentIds: string[] = [];
  let choices: EventChoiceOption[] = [];

  switch (def.id) {
    case 'ev-fuel-hike':
      choices = [
        {
          id: 'bulk_hedge',
          label: 'Pre-Buy Bulk Depot Diesel (-$95, halves spike)',
          cashDelta: -95,
          reputationDelta: 0.5,
          mitigatesFuelSpike: true,
          outcomeSummary: 'Secured discounted depot drums, cutting the pump surge in half.',
        },
        {
          id: 'absorb_pump',
          label: 'Pay Pump Rate (Keep Cash Liquid)',
          cashDelta: 0,
          reputationDelta: 0,
          outcomeSummary: 'Operating at higher Harare pump rates until wholesale supply normalizes.',
        },
      ];
      break;
    case 'ev-breakdown':
      trafficSpeedMultiplier = 0.92;
      choices = [
        {
          id: 'express_tow',
          label: 'Dispatch Mobile Mechanic (-$65, Instant Fix)',
          cashDelta: -65,
          reputationDelta: 1.5,
          endsEventImmediately: true,
          outcomeSummary: 'Mobile mechanic replaced the fan belt in 20 minutes; commuters praised the rescue.',
        },
        {
          id: 'limp_depot',
          label: 'Slow Limp to Depot (No Fee, Slower Fleet)',
          cashDelta: 0,
          reputationDelta: -1.5,
          outcomeSummary: 'Delayed service while repairs complete at base.',
        },
      ];
      break;
    case 'ev-absent-driver':
      boardingSpeedMultiplier = 0.88;
      choices = [
        {
          id: 'relief_driver',
          label: 'Call Standby Relief Driver (-$45)',
          cashDelta: -45,
          reputationDelta: 1.0,
          endsEventImmediately: true,
          outcomeSummary: 'Relief driver covered the morning run with zero cancelled departures.',
        },
        {
          id: 'cover_shifts',
          label: 'Stretch Remaining Crew',
          cashDelta: 0,
          reputationDelta: -1.0,
          outcomeSummary: 'Morning departures slowed slightly while crew doubled up.',
        },
      ];
      break;
    case 'ev-road-closure':
      trafficSpeedMultiplier = 0.84;
      disruptedSegmentIds = ['seg_samora_w', 'seg_samora_e'];
      choices = [
        {
          id: 'marshal_detour',
          label: 'Deploy Route Spotters (-$40, Faster Detour)',
          cashDelta: -40,
          reputationDelta: 1.0,
          mitigatesSpeedPenalty: true,
          outcomeSummary: 'Spotters guided kombis smoothly onto alternate Harare avenues.',
        },
        {
          id: 'standard_reroute',
          label: 'Use Automated Road-Graph Detour',
          cashDelta: 0,
          reputationDelta: 0,
          outcomeSummary: 'Fleet automatically rerouting around Samora Machel resurfacing.',
        },
      ];
      break;
    case 'ev-demand-surge':
      demandMultiplier = 1.45;
      choices = [
        {
          id: 'express_marshals',
          label: 'Hire Extra Rank Marshals (-$55, +20% Boarding)',
          cashDelta: -55,
          reputationDelta: 2.0,
          outcomeSummary: 'Payday crowds loaded smoothly with fast turnaround and rising reputation!',
        },
        {
          id: 'standard_surge',
          label: 'Run Standard Dispatch',
          cashDelta: 0,
          reputationDelta: 0.5,
          outcomeSummary: 'Capturing strong month-end ridership across all CBD bays.',
        },
      ];
      break;
    case 'ev-rival-entry':
      priceCutActive = true;
      choices = [
        {
          id: 'loyalty_promo',
          label: 'Commuter Loyalty Campaign (-$70, Protect Share)',
          cashDelta: -70,
          reputationDelta: 2.5,
          mitigatesDemandDrop: true,
          outcomeSummary: 'Regular commuters stayed loyal despite rival undercutting.',
        },
        {
          id: 'hold_margin',
          label: 'Hold Fares & Protect Margin',
          cashDelta: 0,
          reputationDelta: -0.5,
          outcomeSummary: 'Maintained healthy trip margins while rivals ran thin.',
        },
      ];
      break;
    case 'ev-fender-bender':
      trafficSpeedMultiplier = 0.88;
      disruptedSegmentIds = ['seg_nyerere_s'];
      choices = [
        {
          id: 'settle_quick',
          label: 'Quick Roadside Settlement (-$85, Clear Now)',
          cashDelta: -85,
          reputationDelta: 1.0,
          endsEventImmediately: true,
          outcomeSummary: 'Cleared Julius Nyerere Way immediately and kept schedules intact.',
        },
        {
          id: 'police_report',
          label: 'Wait for Full Police Report (-$25, Delay)',
          cashDelta: -25,
          reputationDelta: -1.0,
          outcomeSummary: 'Paperwork completed; southern arterial slowed until lane reopened.',
        },
      ];
      break;
    case 'ev-rank-dispute':
      boardingSpeedMultiplier = 0.78;
      choices = [
        {
          id: 'mediate_rank',
          label: 'Mediate & Pay Association Levy (-$50)',
          cashDelta: -50,
          reputationDelta: 1.5,
          endsEventImmediately: true,
          outcomeSummary: 'Loading bay harmony restored immediately at Harare Central Rank.',
        },
        {
          id: 'wait_out',
          label: 'Wait Out Dispute (Slower Boarding)',
          cashDelta: 0,
          reputationDelta: -1.0,
          outcomeSummary: 'Loading temporarily slowed while rank marshals settled bay order.',
        },
      ];
      break;
    case 'ev-stadium-match':
      demandMultiplier = 1.65;
      choices = [
        {
          id: 'matchday_shuttle',
          label: 'Sponsor Matchday Shuttle Signs (-$45, +2.5 Rep)',
          cashDelta: -45,
          reputationDelta: 2.5,
          outcomeSummary: 'Rufaro Stadium fans packed your kombis with huge goodwill!',
        },
        {
          id: 'normal_matchday',
          label: 'Operate Regular Corridors',
          cashDelta: 0,
          reputationDelta: 0.5,
          outcomeSummary: 'Strong football derby crowds surging across Harare CBD.',
        },
      ];
      break;
    case 'ev-harare-rains':
      demandMultiplier = 1.35;
      trafficSpeedMultiplier = 0.85;
      choices = [
        {
          id: 'rain_safety',
          label: 'Issue Rain Gear & Wiper Check (-$35, Safer Speed)',
          cashDelta: -35,
          reputationDelta: 1.5,
          mitigatesSpeedPenalty: true,
          outcomeSummary: 'Fleet handled the Harare downpour safely while capturing rain-surge demand.',
        },
        {
          id: 'careful_crawl',
          label: 'Drive Cautiously in Storm',
          cashDelta: 0,
          reputationDelta: 0.5,
          outcomeSummary: 'Reduced speeds kept commuters dry and safe during the storm.',
        },
      ];
      break;
  }

  return {
    instanceId: `evt-${seq}`,
    definitionId: def.id,
    title: def.title,
    category: def.category,
    description: def.description,
    startedDay: day,
    startedTimeText: timeText,
    remainingSimMinutes: def.durationSimMinutes,
    totalDurationSimMinutes: def.durationSimMinutes,
    demandMultiplier,
    fuelPriceMultiplier,
    trafficSpeedMultiplier,
    boardingSpeedMultiplier,
    priceCutActive,
    disruptedSegmentIds,
    choices,
    chosenOptionId: null,
    chosenSummary: null,
  };
}

export function triggerEventById(params: {
  state: EventSystemState;
  definitionId: string;
  day: number;
  timeText: string;
}): ActiveHarareEvent {
  const { state, definitionId, day, timeText } = params;
  const evt = buildEventInstance(definitionId, state.nextEventSeq++, day, timeText);
  state.activeEvent = evt;
  return evt;
}

export function getActiveEventModifiers(state: EventSystemState): ActiveEventModifiers {
  const ev = state.activeEvent;
  if (!ev) {
    return {
      demandMultiplier: 1.0,
      fuelPriceMultiplier: 1.0,
      trafficSpeedMultiplier: 1.0,
      boardingSpeedMultiplier: 1.0,
      priceCutActive: false,
      disruptedSegmentIds: [],
    };
  }
  return {
    demandMultiplier: ev.demandMultiplier,
    fuelPriceMultiplier: ev.fuelPriceMultiplier,
    trafficSpeedMultiplier: ev.trafficSpeedMultiplier,
    boardingSpeedMultiplier: ev.boardingSpeedMultiplier,
    priceCutActive: ev.priceCutActive,
    disruptedSegmentIds: [...ev.disruptedSegmentIds],
  };
}

export function tickEventSystem(params: {
  state: EventSystemState;
  dtSimMinutes: number;
  day: number;
  timeText: string;
}): {
  startedEvent: ActiveHarareEvent | null;
  endedEvent: ActiveHarareEvent | null;
} {
  const { state, dtSimMinutes, day, timeText } = params;
  if (dtSimMinutes <= 0) return { startedEvent: null, endedEvent: null };

  const rng = new SeededRng(state.rngState);
  let startedEvent: ActiveHarareEvent | null = null;
  let endedEvent: ActiveHarareEvent | null = null;

  if (state.activeEvent) {
    state.activeEvent.remainingSimMinutes = Math.max(
      0,
      Number((state.activeEvent.remainingSimMinutes - dtSimMinutes).toFixed(2))
    );
    if (state.activeEvent.remainingSimMinutes <= 0) {
      endedEvent = state.activeEvent;
      state.history.unshift({
        instanceId: endedEvent.instanceId,
        definitionId: endedEvent.definitionId,
        title: endedEvent.title,
        category: endedEvent.category,
        startedDay: endedEvent.startedDay,
        outcome: endedEvent.chosenSummary ?? 'Event concluded naturally.',
      });
      if (state.history.length > EVENT_SYSTEM_CONFIG.maxHistoryLength) {
        state.history.length = EVENT_SYSTEM_CONFIG.maxHistoryLength;
      }
      state.activeEvent = null;
      state.cooldownSimMinutes = rng.nextInt(
        EVENT_SYSTEM_CONFIG.minCooldownAfterEventSimMinutes,
        EVENT_SYSTEM_CONFIG.maxCooldownAfterEventSimMinutes
      );
    }
  } else {
    state.cooldownSimMinutes = Math.max(0, state.cooldownSimMinutes - dtSimMinutes);
    if (state.cooldownSimMinutes <= 0) {
      const def = KE01_EVENT_CATALOG[rng.nextInt(0, KE01_EVENT_CATALOG.length - 1)];
      startedEvent = buildEventInstance(def.id, state.nextEventSeq++, day, timeText);
      state.activeEvent = startedEvent;
    }
  }

  state.rngState = rng.getState();
  return { startedEvent, endedEvent };
}

export function respondToActiveEvent(params: {
  state: EventSystemState;
  optionId: string;
  availableCash: number;
}): EventActionResult {
  const { state, optionId, availableCash } = params;
  const ev = state.activeEvent;
  if (!ev) {
    return { ok: false, cashDelta: 0, reputationDelta: 0, message: '', error: 'No active city event.' };
  }
  if (ev.chosenOptionId) {
    return { ok: false, cashDelta: 0, reputationDelta: 0, message: '', error: 'Already responded to this event.' };
  }
  const opt = ev.choices.find((c) => c.id === optionId);
  if (!opt) {
    return { ok: false, cashDelta: 0, reputationDelta: 0, message: '', error: 'Invalid response choice.' };
  }
  if (opt.cashDelta < 0 && availableCash < Math.abs(opt.cashDelta)) {
    return {
      ok: false,
      cashDelta: 0,
      reputationDelta: 0,
      message: '',
      error: `Need US$${Math.abs(opt.cashDelta)} to execute "${opt.label}".`,
    };
  }

  ev.chosenOptionId = opt.id;
  ev.chosenSummary = opt.outcomeSummary;

  if (opt.mitigatesFuelSpike) {
    ev.fuelPriceMultiplier = roundCurrency(1 + (ev.fuelPriceMultiplier - 1) * 0.45);
  }
  if (opt.mitigatesSpeedPenalty) {
    ev.trafficSpeedMultiplier = Number(
      Math.min(1.0, ev.trafficSpeedMultiplier + 0.1).toFixed(2)
    );
  }
  if (opt.mitigatesDemandDrop) {
    ev.priceCutActive = false;
  }
  if (ev.definitionId === 'ev-demand-surge' && opt.id === 'express_marshals') {
    ev.boardingSpeedMultiplier = 1.2;
  }

  if (opt.endsEventImmediately) {
    state.history.unshift({
      instanceId: ev.instanceId,
      definitionId: ev.definitionId,
      title: ev.title,
      category: ev.category,
      startedDay: ev.startedDay,
      outcome: opt.outcomeSummary,
    });
    if (state.history.length > EVENT_SYSTEM_CONFIG.maxHistoryLength) {
      state.history.length = EVENT_SYSTEM_CONFIG.maxHistoryLength;
    }
    state.activeEvent = null;
    state.cooldownSimMinutes = EVENT_SYSTEM_CONFIG.minCooldownAfterEventSimMinutes;
  }

  return {
    ok: true,
    cashDelta: opt.cashDelta,
    reputationDelta: opt.reputationDelta,
    message: `${ev.title}: ${opt.outcomeSummary}`,
  };
}
