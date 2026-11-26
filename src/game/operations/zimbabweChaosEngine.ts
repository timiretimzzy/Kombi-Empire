import { roundCurrency } from '../economy/finance';
import { HARARE_ROUTES } from '../routes/harareRoutes';
import { SeededRng, type SeededRngState } from '../simulation/prng';

export type RoadSurfaceStatus = 'good' | 'potholed' | 'severe_potholes' | 'flooded';

export type HarareSeasonId =
  | 'school_opening'
  | 'standard_commute'
  | 'rainy_downpour'
  | 'mid_month_lull'
  | 'month_end_payday'
  | 'festive_rush';

export type ChaosIncidentCategory =
  | 'rank_politics'
  | 'zimbabwe_roads'
  | 'fuel_crisis'
  | 'passengers'
  | 'mechanics'
  | 'crew_conduct'
  | 'currency_cash'
  | 'theft_security'
  | 'positive_harare';

export interface CorridorRoadCondition {
  routeId: string;
  surface: RoadSurfaceStatus;
  wearMultiplier: number; // 0.95..1.85
  speedMultiplier: number; // 0.74..1.0
  note: string;
}

export interface HarareSeasonSnapshot {
  id: HarareSeasonId;
  label: string;
  demandMultiplier: number;
  rainyWeather: boolean;
  description: string;
}

export interface FuelMarketSnapshot {
  retailPriceMultiplier: number; // 0.90..1.34
  shortageActive: boolean;
  stationQueueDelayMins: number;
  selectedSource: 'depot_bowser' | 'formal_forecourt' | 'express_vendor';
  note: string;
}

export interface CurrencyRealitySnapshot {
  usdMixPct: number; // e.g., 78% USD / 22% ZiG
  changeFloatRemaining: number; // 0..100 (low => boarding friction & commuter disputes)
  boardingEfficiencyMult: number; // 0.88..1.02
  note: string;
}

export interface ZimbabweIncidentChoice {
  id: string;
  label: string;
  cashDelta: number;
  reputationDelta: number;
  moraleDelta?: number;
  conditionDelta?: number;
  changeFloatDelta?: number;
  outcomeText: string;
}

export interface ZimbabweIncident {
  id: string;
  templateId: string;
  category: ChaosIncidentCategory;
  title: string;
  description: string;
  day: number;
  timeText: string;
  isPositive: boolean;
  resolved: boolean;
  chosenLabel: string | null;
  outcomeText: string | null;
  choices: ZimbabweIncidentChoice[];
}

export interface ZimbabweChaosState {
  rngState: SeededRngState;
  nextIncidentSeq: number;
  cooldownSimMinutes: number;
  season: HarareSeasonSnapshot;
  roadConditions: Record<string, CorridorRoadCondition>;
  fuelMarket: FuelMarketSnapshot;
  currency: CurrencyRealitySnapshot;
  activeIncident: ZimbabweIncident | null;
  history: Array<{
    id: string;
    day: number;
    category: ChaosIncidentCategory;
    title: string;
    outcomeText: string;
    isPositive: boolean;
  }>;
}

export function getHarareSeasonForDay(day: number): HarareSeasonSnapshot {
  const dom = ((Math.max(1, day) - 1) % 30) + 1;
  if (dom <= 3) {
    return {
      id: 'school_opening',
      label: 'School Opening Rush',
      demandMultiplier: 1.14,
      rainyWeather: false,
      description: 'Uniformed students and parents crowd morning Harare corridors (+14% demand).',
    };
  }
  if (dom >= 25) {
    return {
      id: 'month_end_payday',
      label: 'Month-End Payday Surge',
      demandMultiplier: 1.24,
      rainyWeather: false,
      description: 'Payday shoppers and CBD workers pack Mbare, Copacabana & 4th Street (+24% demand).',
    };
  }
  if (dom >= 12 && dom <= 15) {
    return {
      id: 'rainy_downpour',
      label: 'Harare Rainy Spell',
      demandMultiplier: 1.16,
      rainyWeather: true,
      description: 'Heavy afternoon downpours spike commuter demand (+16%) while worsening potholes.',
    };
  }
  if (dom >= 17 && dom <= 20) {
    return {
      id: 'mid_month_lull',
      label: 'Mid-Month Tight Pockets',
      demandMultiplier: 0.93,
      rainyWeather: false,
      description: 'Commuters watch every dollar mid-month (-7% demand; fair pricing wins loyalty).',
    };
  }
  return {
    id: 'standard_commute',
    label: 'Steady Harare Commute',
    demandMultiplier: 1.0,
    rainyWeather: false,
    description: 'Normal Harare weekday commuter flow across central & suburban ranks.',
  };
}

export function createInitialZimbabweChaosState(seed: number = 20262424): ZimbabweChaosState {
  const rng = new SeededRng(seed);
  const roadConditions: Record<string, CorridorRoadCondition> = {};
  for (const r of HARARE_ROUTES) {
    const roughCorridor =
      r.id === 'epworth-cbd' || r.id === 'glen-view-cbd' || r.id === 'chitungwiza-cbd';
    roadConditions[r.id] = {
      routeId: r.id,
      surface: roughCorridor ? 'potholed' : 'good',
      wearMultiplier: roughCorridor ? 1.22 : 1.0,
      speedMultiplier: roughCorridor ? 0.93 : 1.0,
      note: roughCorridor
        ? 'Uneven tar & roadside potholes increasing tyre/suspension wear.'
        : 'Clear arterial tarmac.',
    };
  }

  return {
    rngState: rng.getState(),
    nextIncidentSeq: 1,
    cooldownSimMinutes: 210,
    season: getHarareSeasonForDay(1),
    roadConditions,
    fuelMarket: {
      retailPriceMultiplier: 1.0,
      shortageActive: false,
      stationQueueDelayMins: 0,
      selectedSource: 'formal_forecourt',
      note: 'Harare service stations flowing normally at standard ZERA pump rates.',
    },
    currency: {
      usdMixPct: 78,
      changeFloatRemaining: 85,
      boardingEfficiencyMult: 1.0,
      note: 'Small USD coins & ZiG change float healthy across conductors.',
    },
    activeIncident: null,
    history: [],
  };
}

export function cloneZimbabweChaosState(state: ZimbabweChaosState): ZimbabweChaosState {
  const roadConditions: Record<string, CorridorRoadCondition> = {};
  for (const [k, v] of Object.entries(state.roadConditions)) {
    roadConditions[k] = { ...v };
  }
  return {
    rngState: { ...state.rngState },
    nextIncidentSeq: state.nextIncidentSeq,
    cooldownSimMinutes: state.cooldownSimMinutes,
    season: { ...state.season },
    roadConditions,
    fuelMarket: { ...state.fuelMarket },
    currency: { ...state.currency },
    activeIncident: state.activeIncident
      ? {
          ...state.activeIncident,
          choices: state.activeIncident.choices.map((c) => ({ ...c })),
        }
      : null,
    history: state.history.map((h) => ({ ...h })),
  };
}

/**
 * Daily rollover for Zimbabwean seasonality, road surface conditions, fuel market,
 * and USD/ZiG change float consumption.
 */
export function advanceDailyZimbabweChaos(params: {
  state: ZimbabweChaosState;
  currentDay: number;
  hasBulkFuelBowser: boolean;
  fleetCount: number;
}): string[] {
  const { state, currentDay, hasBulkFuelBowser, fleetCount } = params;
  const rng = new SeededRng(state.rngState);
  const notes: string[] = [];

  // 1. Season update
  state.season = getHarareSeasonForDay(currentDay);

  // 2. Corridor road conditions (worsen slightly during rainy spells, municipal patching heals some)
  for (const r of HARARE_ROUTES) {
    const cond = state.roadConditions[r.id];
    if (!cond) continue;
    const roll = rng.nextFloat();
    if (state.season.rainyWeather && roll < 0.25) {
      cond.surface = roll < 0.08 ? 'flooded' : 'severe_potholes';
      cond.wearMultiplier = cond.surface === 'flooded' ? 1.55 : 1.48;
      cond.speedMultiplier = cond.surface === 'flooded' ? 0.78 : 0.85;
      cond.note =
        cond.surface === 'flooded'
          ? 'Waterlogged drainage slowing buses & stressing brakes.'
          : 'Rain-widened potholes pounding tyres & suspension.';
    } else if (!state.season.rainyWeather && cond.surface !== 'good' && roll < 0.35) {
      cond.surface = cond.surface === 'severe_potholes' || cond.surface === 'flooded' ? 'potholed' : 'good';
      cond.wearMultiplier = cond.surface === 'potholed' ? 1.2 : 1.0;
      cond.speedMultiplier = cond.surface === 'potholed' ? 0.94 : 1.0;
      cond.note =
        cond.surface === 'good'
          ? 'City patching crew restored smooth tarmac.'
          : 'Partial patching completed; watch shoulder potholes.';
    }
  }

  // 3. Fuel market fluctuation (occasional shortages ~15% of days, never constant)
  const fuelRoll = rng.nextFloat();
  if (currentDay >= 3 && fuelRoll < 0.16) {
    state.fuelMarket.shortageActive = true;
    state.fuelMarket.retailPriceMultiplier = roundCurrency(1.16 + rng.nextFloat() * 0.12);
    state.fuelMarket.stationQueueDelayMins = 14;
    state.fuelMarket.selectedSource = hasBulkFuelBowser ? 'depot_bowser' : 'formal_forecourt';
    state.fuelMarket.note = hasBulkFuelBowser
      ? 'Retail forecourts have diesel queues — your Depot Bulk Fuel Bowser keeps kombis rolling!'
      : 'Long diesel queues across Harare forecourts (+16–28% pump pressure).';
    notes.push(state.fuelMarket.note);
  } else {
    state.fuelMarket.shortageActive = false;
    state.fuelMarket.retailPriceMultiplier = roundCurrency(0.95 + rng.nextFloat() * 0.12);
    state.fuelMarket.stationQueueDelayMins = 0;
    state.fuelMarket.selectedSource = hasBulkFuelBowser ? 'depot_bowser' : 'formal_forecourt';
    state.fuelMarket.note = 'Harare fuel supply steady at ZERA benchmark rates.';
  }

  // 4. USD / ZiG small-change float gradually depletes as fleet collects fares
  const drain = Math.min(28, 6 + fleetCount * 2.5);
  state.currency.changeFloatRemaining = Math.max(0, Math.round(state.currency.changeFloatRemaining - drain));
  if (state.currency.changeFloatRemaining < 25) {
    state.currency.boardingEfficiencyMult = 0.91;
    state.currency.note = 'Low USD coins & ZiG small notes — conductors spending extra time sorting passenger change (-9% boarding).';
  } else {
    state.currency.boardingEfficiencyMult = 1.0;
    state.currency.note = 'Healthy USD / ZiG small-change float — smooth commuter boarding.';
  }

  state.rngState = rng.getState();
  return notes;
}

export function restockSmallChangeFloat(state: ZimbabweChaosState): { cost: number; message: string } {
  state.currency.changeFloatRemaining = 100;
  state.currency.boardingEfficiencyMult = 1.02;
  state.currency.note = 'Fresh bank roll of small USD & ZiG notes issued to all conductors (+2% boarding).';
  return {
    cost: 35,
    message: 'Issued fresh USD/ZiG small-change float to conductors (-$35 · smooth boarding restored).',
  };
}

export function setFuelPurchasingSource(
  state: ZimbabweChaosState,
  source: FuelMarketSnapshot['selectedSource'],
  hasBulkFuelBowser: boolean
): { ok: boolean; message: string; error?: string } {
  if (source === 'depot_bowser' && !hasBulkFuelBowser) {
    return {
      ok: false,
      message: '',
      error: 'Build a Depot Bulk Fuel Bowser in the Build menu to unlock wholesale depot refueling.',
    };
  }
  state.fuelMarket.selectedSource = source;
  return {
    ok: true,
    message:
      source === 'depot_bowser'
        ? 'Switched fleet refueling to Depot Bulk Fuel Bowser (bypasses station queues!).'
        : source === 'express_vendor'
          ? 'Switched to Express Bulk Vendor (no queue delay, +12% fuel cost).'
          : 'Switched to Standard Formal Forecourts (ZERA pump rate).',
  };
}

/**
 * Generates contextual, recognizable Zimbabwean operating decisions — balanced between
 * authentic operational challenges and rewarding positive Harare moments.
 */
export function maybeTriggerZimbabweIncident(params: {
  state: ZimbabweChaosState;
  dtSimMinutes: number;
  currentDay: number;
  timeText: string;
  hasSecurityGate: boolean;
  hasWorkshop: boolean;
  hasBulkFuelBowser: boolean;
  forceTemplateId?: string;
}): ZimbabweIncident | null {
  const {
    state,
    dtSimMinutes,
    currentDay,
    timeText,
    hasSecurityGate,
    hasWorkshop,
    hasBulkFuelBowser,
    forceTemplateId,
  } = params;

  if (state.activeIncident && !state.activeIncident.resolved) {
    return null;
  }

  if (!forceTemplateId) {
    state.cooldownSimMinutes -= dtSimMinutes;
    if (state.cooldownSimMinutes > 0) return null;
  }

  const rng = new SeededRng(state.rngState);
  const templates: Array<() => Omit<ZimbabweIncident, 'id' | 'day' | 'timeText' | 'resolved' | 'chosenLabel' | 'outcomeText'>> = [
    () => ({
      templateId: 'zim_pothole_tyre',
      category: 'zimbabwe_roads',
      title: 'Deep Pothole Burst Tyre near Mbare',
      description:
        'A kombi clipped a waterlogged pothole on a feeder road — front left tyre and shock absorber need attention.',
      isPositive: false,
      choices: [
        {
          id: 'proper_fix',
          label: hasWorkshop ? 'Fix in Depot Workshop (-$40, Full Restore)' : 'Fit Quality Replacement Tyre (-$70)',
          cashDelta: hasWorkshop ? -40 : -70,
          reputationDelta: 1,
          conditionDelta: 8,
          outcomeText: 'Fitted balanced tyre & shock mount — kombi back on full schedule.',
        },
        {
          id: 'patch_keep_running',
          label: 'Quick Roadside Plug (-$20 · Higher Wear Risk)',
          cashDelta: -20,
          reputationDelta: -0.5,
          conditionDelta: -6,
          outcomeText: 'Quick plug got the kombi rolling, though suspension took extra strain.',
        },
      ],
    }),
    () => ({
      templateId: 'zim_rank_marshal_bay',
      category: 'rank_politics',
      title: 'Central Rank Loading Bay Squeeze',
      description:
        'Rank marshals moved a rival operator closer to the shade shelter, pushing your morning queue back two bays.',
      isPositive: false,
      choices: [
        {
          id: 'negotiate_hcoa',
          label: 'Negotiate Formal Bay Rotation (-$45, +2 Rep)',
          cashDelta: -45,
          reputationDelta: 2,
          outcomeText: 'Marshals restored your front-row loading slot with clean queue order.',
        },
        {
          id: 'accept_back_bay',
          label: 'Accept Back Bay Today (Save Cash, -1 Rep)',
          cashDelta: 0,
          reputationDelta: -1,
          outcomeText: 'Kept cash intact while commuters walked a little further to board.',
        },
      ],
    }),
    () => ({
      templateId: 'zim_mechanic_quote_jump',
      category: 'mechanics',
      title: 'Workshop Quote Revision Surprise',
      description:
        'An outside mechanic quoted US$55 for a clutch job, then called saying the pressure plate is worn and wants US$135.',
      isPositive: false,
      choices: [
        {
          id: 'negotiate_parts',
          label: 'Source Genuine Parts Yourself & Negotiate (-$85)',
          cashDelta: -85,
          reputationDelta: 0.5,
          conditionDelta: 10,
          outcomeText: 'Bought parts along Graniteside yourself — saved $50 with solid reliability!',
        },
        {
          id: 'pay_revised',
          label: 'Approve Full Revised Quote (-$135, Fast Turnaround)',
          cashDelta: -135,
          reputationDelta: 0.5,
          conditionDelta: 14,
          outcomeText: 'Clutch & pressure plate replaced same day with warranty.',
        },
        {
          id: 'delay_job',
          label: 'Decline & Keep Running (No Cost, -8% Condition)',
          cashDelta: 0,
          reputationDelta: -1,
          conditionDelta: -8,
          outcomeText: 'Deferred clutch rebuild; driver reports slipping on steep pulls.',
        },
      ],
    }),
    () => ({
      templateId: 'zim_conductor_remittance',
      category: 'crew_conduct',
      title: 'Conductor Evening Cash Remittance Shortfall',
      description:
        'End-of-shift ticket count shows US$38 missing from cash remitted — conductor blames small-change mix-ups.',
      isPositive: false,
      choices: [
        {
          id: 'audit_and_incentive',
          label: 'Audit Ticket Book & Offer Honest-Remittance Bonus (-$25, +Morale)',
          cashDelta: -25,
          reputationDelta: 1,
          moraleDelta: 6,
          outcomeText: 'Introduced transparent trip tally slips — crew appreciated fair rules and tightened cash accuracy.',
        },
        {
          id: 'recover_shortfall',
          label: 'Deduct Shortfall From Shift Allowance (+$38, -Morale)',
          cashDelta: 38,
          reputationDelta: 0,
          moraleDelta: -7,
          outcomeText: 'Recovered missing US$38, though crew grumbled over the strict deduction.',
        },
      ],
    }),
    () => ({
      templateId: 'zim_usd_zig_change',
      category: 'currency_cash',
      title: 'Morning Peak USD / ZiG Small-Change Crunch',
      description:
        'Half the morning commuters boarded with US$5 notes while conductors are out of coins and small ZiG notes.',
      isPositive: false,
      choices: [
        {
          id: 'issue_change_float',
          label: 'Dispatch Small-Change Float Runner (-$35, +100% Float, +2 Rep)',
          cashDelta: -35,
          reputationDelta: 2,
          changeFloatDelta: 100,
          outcomeText: 'Conductors gave exact change on every seat — commuters praised the smooth ride!',
        },
        {
          id: 'pair_passengers',
          label: 'Ask Commuters to Pair Up Change (No Cost, -1 Rep)',
          cashDelta: 0,
          reputationDelta: -1,
          changeFloatDelta: -10,
          outcomeText: 'Saved float cash, though boarding slowed while passengers sorted change.',
        },
      ],
    }),
    () => ({
      templateId: 'zim_fuel_queue_choice',
      category: 'fuel_crisis',
      title: 'Harare Forecourt Diesel Queue',
      description: hasBulkFuelBowser
        ? 'Service stations along Simon Mazorodze have 40-minute queues, but your Depot Fuel Bowser is stocked.'
        : 'Long diesel queues formed at two main Harare service stations ahead of evening rush.',
      isPositive: hasBulkFuelBowser,
      choices: hasBulkFuelBowser
        ? [
            {
              id: 'use_depot_bowser',
              label: 'Refuel From Your Depot Bulk Bowser (+$45 Saved, +1.5 Rep)',
              cashDelta: 45,
              reputationDelta: 1.5,
              outcomeText: 'Your fleet bypassed the queue completely while competitors sat waiting for diesel!',
            },
          ]
        : [
            {
              id: 'express_fuel',
              label: 'Pay Commercial Bulk Runner (-$60, Zero Downtime)',
              cashDelta: -60,
              reputationDelta: 1,
              outcomeText: 'Kombis stayed on time through evening peak while rivals queued.',
            },
            {
              id: 'queue_wait',
              label: 'Wait in Standard Forecourt Queue (No Extra Cost, -1 Rep)',
              cashDelta: 0,
              reputationDelta: -1,
              outcomeText: 'Avoided surcharge, though two departures ran late.',
            },
          ],
    }),
    () => ({
      templateId: 'zim_overnight_mirror_theft',
      category: 'theft_security',
      title: hasSecurityGate ? 'Security Gate Foiled Overnight Mirror Theft!' : 'Overnight Wing-Mirror & Battery Theft',
      description: hasSecurityGate
        ? 'Your depot Security Gate guard chased away opportunistic parts thieves before they touched a single HiAce!'
        : 'Parked outside an unguarded yard overnight, one kombi lost a wing mirror and spare battery.',
      isPositive: hasSecurityGate,
      choices: hasSecurityGate
        ? [
            {
              id: 'reward_guard',
              label: 'Tip Security Guard (-$15, +2 Rep & +5 Morale)',
              cashDelta: -15,
              reputationDelta: 2,
              moraleDelta: 5,
              outcomeText: 'Night watch morale soared — your Harare depot is known as rock-solid.',
            },
            {
              id: 'commend_guard',
              label: 'Log Commendation (+1 Rep)',
              cashDelta: 0,
              reputationDelta: 1,
              outcomeText: 'Security Gate paid for itself by protecting the fleet.',
            },
          ]
        : [
            {
              id: 'replace_parts',
              label: 'Replace Mirror & Heavy-Duty Battery (-$95)',
              cashDelta: -95,
              reputationDelta: 0,
              conditionDelta: 4,
              outcomeText: 'Replaced stolen parts — consider building a Security Gate in the Build menu.',
            },
            {
              id: 'used_parts',
              label: 'Fit Used Spare Mirror (-$45, Minor Risk)',
              cashDelta: -45,
              reputationDelta: -0.5,
              conditionDelta: -3,
              outcomeText: 'Back on the road cheaply with second-hand spares.',
            },
          ],
    }),
    () => ({
      templateId: 'zim_positive_honest_crew',
      category: 'positive_harare',
      title: 'Lost Commuter Parcel Returned Safely!',
      description:
        'Your conductor found a commuter’s school-fees envelope left on the back seat and returned it untouched at Central Rank. Word spread across Harare!',
      isPositive: true,
      choices: [
        {
          id: 'celebrate_crew',
          label: 'Reward Honest Crew (-$30, +4 Reputation & +8 Morale)',
          cashDelta: -30,
          reputationDelta: 4,
          moraleDelta: 8,
          outcomeText: 'Local commuters praised your brand as Harare’s most trustworthy operator!',
        },
        {
          id: 'public_thank_you',
          label: 'Share Story at Rank Board (+$50 Tip Refused, +2.5 Rep)',
          cashDelta: 0,
          reputationDelta: 2.5,
          moraleDelta: 4,
          outcomeText: 'Commuter trust jumped across all corridors.',
        },
      ],
    }),
    () => ({
      templateId: 'zim_positive_charter_booking',
      category: 'positive_harare',
      title: 'Weekend Church & Wedding Group Hire Offer',
      description:
        'A community group in Warren Park wants to book one off-peak kombi for a clean return charter across Harare.',
      isPositive: true,
      choices: [
        {
          id: 'accept_charter',
          label: 'Accept Group Charter (+$165 Cash, +1.5 Rep)',
          cashDelta: 165,
          reputationDelta: 1.5,
          outcomeText: 'Delivered a spotless charter trip — group promised repeat bookings!',
        },
        {
          id: 'decline_charter',
          label: 'Keep Fleet Focused on Commuter Corridors',
          cashDelta: 0,
          reputationDelta: 0.5,
          outcomeText: 'Prioritized regular daily passengers without interruption.',
        },
      ],
    }),
  ];

  const pickedBuilder = forceTemplateId
    ? templates.find((fn) => fn().templateId === forceTemplateId) ?? templates[0]
    : templates[Math.floor(rng.nextFloat() * templates.length)];

  const built = pickedBuilder();
  const incident: ZimbabweIncident = {
    ...built,
    id: `zim-${state.nextIncidentSeq++}`,
    day: currentDay,
    timeText,
    resolved: false,
    chosenLabel: null,
    outcomeText: null,
  };

  state.activeIncident = incident;
  state.cooldownSimMinutes = 260 + Math.floor(rng.nextFloat() * 190);
  state.rngState = rng.getState();
  return incident;
}

export function resolveZimbabweIncident(
  state: ZimbabweChaosState,
  choiceId: string
): {
  ok: boolean;
  choice?: ZimbabweIncidentChoice;
  incident?: ZimbabweIncident;
  error?: string;
} {
  const inc = state.activeIncident;
  if (!inc || inc.resolved) {
    return { ok: false, error: 'No active Zimbabwe operating decision.' };
  }
  const choice = inc.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { ok: false, error: 'Invalid decision choice.' };
  }
  inc.resolved = true;
  inc.chosenLabel = choice.label;
  inc.outcomeText = choice.outcomeText;

  if (choice.changeFloatDelta) {
    state.currency.changeFloatRemaining = Math.max(
      0,
      Math.min(100, state.currency.changeFloatRemaining + choice.changeFloatDelta)
    );
    state.currency.boardingEfficiencyMult =
      state.currency.changeFloatRemaining >= 25 ? 1.0 : 0.91;
  }

  state.history.unshift({
    id: inc.id,
    day: inc.day,
    category: inc.category,
    title: inc.title,
    outcomeText: choice.outcomeText,
    isPositive: inc.isPositive,
  });
  if (state.history.length > 20) state.history.length = 20;
  return { ok: true, choice, incident: inc };
}
