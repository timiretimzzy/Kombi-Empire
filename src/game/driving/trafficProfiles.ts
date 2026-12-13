import type { MetropolitanDistrictId } from '../world/metropolitanHarare';
import type { WorldActivityProfile, WorldCongestionBand, WorldHourBucket, WorldWeatherBand } from './worldActivityTypes';
import type { CivilianVehicleKind } from './openWorldTraffic';

/**
 * KE-LIFE1 deterministic, bounded traffic profile contract.
 *
 * Pure TypeScript only: no DOM, Three.js, Math.random() or persistence.
 * Profiles are derived from district/hour/weather/congestion inputs and used by
 * openWorldTraffic.ts to shape vehicle mix, density caps and speed factors while
 * preserving one-way legality and player-front spawn safety.
 */

export interface TrafficVehicleMixWeights {
  civ_honda_fit: number;
  civ_corolla_sedan: number;
  civ_hilux_bakkie: number;
  civ_isuzu_truck: number;
  civ_toyota_vitz: number;
  civ_toyota_wish: number;
  civ_zupco_bus: number;
}

export interface TrafficProfile {
  districtId: MetropolitanDistrictId;
  hourBucket: WorldHourBucket;
  weather: WorldWeatherBand;
  congestion: WorldCongestionBand;
  /** Hard upper bound for active civilian agents. */
  maxAgents: number;
  /** Target active agents before hard cap. */
  targetAgents: number;
  /** Multiplier applied to per-vehicle target speed (bounded). */
  speedFactor: number;
  /** Minimum spawn/relocate clearance from player in meters. */
  minSpawnClearanceM: number;
  /** Minimum spacing between spawned AI vehicles in meters. */
  minSpawnSpacingM: number;
  /** Weighted vehicle mix; weights are non-negative and normalised at use. */
  mix: TrafficVehicleMixWeights;
  /** Districts where trucks/buses should be strongly discouraged. */
  preferLightVehicles: boolean;
}

export interface TrafficProfileInput {
  districtId: MetropolitanDistrictId;
  hourBucket?: WorldHourBucket;
  weather?: WorldWeatherBand;
  congestion?: WorldCongestionBand;
  /** Optional base cap from caller; profile clamps to safe bounds. */
  baseMaxAgents?: number;
}

const HOUR_BUCKET_ORDER: readonly WorldHourBucket[] = [
  'dawn',
  'morning_peak',
  'midday',
  'afternoon',
  'evening_peak',
  'night',
];

const DISTRICT_DENSITY_BIAS: Readonly<Record<MetropolitanDistrictId, number>> = {
  cbd: 1.18,
  mbare: 1.22,
  southerton: 1.05,
  highfield: 1.12,
  glen_view: 1.08,
  budiriro: 0.98,
  mufakose: 1.04,
  warren_park: 1.0,
  kuwadzana: 0.98,
  dzivarasekwa: 0.95,
  westgate: 0.92,
  avondale: 0.9,
  mount_pleasant: 0.86,
  vainona: 0.85,
  borrowdale: 0.84,
  mabvuku: 0.96,
  tafara: 0.94,
  chitungwiza: 1.15,
};

const DISTRICT_INDUSTRIAL_BIAS: Readonly<Record<MetropolitanDistrictId, number>> = {
  cbd: 0.6,
  mbare: 0.8,
  southerton: 1.8,
  highfield: 0.7,
  glen_view: 0.55,
  budiriro: 0.45,
  mufakose: 0.5,
  warren_park: 0.55,
  kuwadzana: 0.5,
  dzivarasekwa: 0.45,
  westgate: 0.7,
  avondale: 0.35,
  mount_pleasant: 0.3,
  vainona: 0.28,
  borrowdale: 0.25,
  mabvuku: 0.45,
  tafara: 0.4,
  chitungwiza: 0.65,
};

const HOUR_DENSITY_FACTOR: Readonly<Record<WorldHourBucket, number>> = {
  dawn: 0.62,
  morning_peak: 1.2,
  midday: 0.95,
  afternoon: 0.9,
  evening_peak: 1.25,
  night: 0.48,
};

const HOUR_SPEED_FACTOR: Readonly<Record<WorldHourBucket, number>> = {
  dawn: 1.02,
  morning_peak: 0.84,
  midday: 0.96,
  afternoon: 0.94,
  evening_peak: 0.8,
  night: 1.06,
};

const WEATHER_DENSITY_FACTOR: Readonly<Record<WorldWeatherBand, number>> = {
  dry: 1.0,
  light_rain: 0.92,
  heavy_rain: 0.78,
};

const WEATHER_SPEED_FACTOR: Readonly<Record<WorldWeatherBand, number>> = {
  dry: 1.0,
  light_rain: 0.9,
  heavy_rain: 0.76,
};

const CONGESTION_DENSITY_FACTOR: Readonly<Record<WorldCongestionBand, number>> = {
  quiet: 0.82,
  moderate: 1.0,
  heavy: 1.16,
};

const CONGESTION_SPEED_FACTOR: Readonly<Record<WorldCongestionBand, number>> = {
  quiet: 1.05,
  moderate: 0.95,
  heavy: 0.78,
};

const BASE_MIX: TrafficVehicleMixWeights = {
  civ_honda_fit: 1.2,
  civ_corolla_sedan: 1.1,
  civ_hilux_bakkie: 0.9,
  civ_isuzu_truck: 0.35,
  civ_toyota_vitz: 1.25,
  civ_toyota_wish: 1.0,
  civ_zupco_bus: 0.28,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function normalizeMinuteOfDay(minuteOfDay: number): number {
  if (!Number.isFinite(minuteOfDay)) return 0;
  const minute = Math.floor(minuteOfDay);
  return ((minute % 1440) + 1440) % 1440;
}

export function resolveHourBucket(minuteOfDay: number): WorldHourBucket {
  const minute = normalizeMinuteOfDay(minuteOfDay);
  const hour = Math.floor(minute / 60);
  if (hour >= 5 && hour < 7) return 'dawn';
  if (hour >= 7 && hour < 10) return 'morning_peak';
  if (hour >= 10 && hour < 15) return 'midday';
  if (hour >= 15 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening_peak';
  return 'night';
}

export function resolveWeatherBandFromRain(isRaining: boolean, intensity01 = isRaining ? 0.7 : 0): WorldWeatherBand {
  if (!isRaining) return 'dry';
  return clamp01(intensity01) >= 0.6 ? 'heavy_rain' : 'light_rain';
}

export function resolveCongestionBand(congestionFactor: number): WorldCongestionBand {
  if (!Number.isFinite(congestionFactor)) return 'moderate';
  if (congestionFactor <= 0.9) return 'quiet';
  if (congestionFactor >= 1.25) return 'heavy';
  return 'moderate';
}

export function createWorldActivityProfile(input: {
  districtId: MetropolitanDistrictId;
  minuteOfDay: number;
  isRaining?: boolean;
  rainIntensity01?: number;
  congestionFactor?: number;
  rankActivity?: number;
  streetActivity?: number;
  enforcementPresence?: number;
}): WorldActivityProfile {
  const hourBucket = resolveHourBucket(input.minuteOfDay);
  const weather = resolveWeatherBandFromRain(input.isRaining === true, input.rainIntensity01);
  const congestion = resolveCongestionBand(input.congestionFactor ?? 1);
  const peak = hourBucket === 'morning_peak' || hourBucket === 'evening_peak';
  return {
    districtId: input.districtId,
    minuteOfDay: normalizeMinuteOfDay(input.minuteOfDay),
    hourBucket,
    weather,
    congestion,
    rankActivity: clamp01(input.rankActivity ?? (peak ? 0.85 : hourBucket === 'night' ? 0.2 : 0.55)),
    streetActivity: clamp01(input.streetActivity ?? (peak ? 0.8 : hourBucket === 'night' ? 0.25 : 0.55)),
    enforcementPresence: clamp01(input.enforcementPresence ?? (peak ? 0.65 : hourBucket === 'night' ? 0.2 : 0.4)),
  };
}

function normalizeMix(mix: TrafficVehicleMixWeights): TrafficVehicleMixWeights {
  const total =
    mix.civ_honda_fit +
    mix.civ_corolla_sedan +
    mix.civ_hilux_bakkie +
    mix.civ_isuzu_truck +
    mix.civ_toyota_vitz +
    mix.civ_toyota_wish +
    mix.civ_zupco_bus;
  if (total <= 0) return { ...BASE_MIX };
  return {
    civ_honda_fit: mix.civ_honda_fit / total,
    civ_corolla_sedan: mix.civ_corolla_sedan / total,
    civ_hilux_bakkie: mix.civ_hilux_bakkie / total,
    civ_isuzu_truck: mix.civ_isuzu_truck / total,
    civ_toyota_vitz: mix.civ_toyota_vitz / total,
    civ_toyota_wish: mix.civ_toyota_wish / total,
    civ_zupco_bus: mix.civ_zupco_bus / total,
  };
}

function applyHourMixBias(mix: TrafficVehicleMixWeights, hourBucket: WorldHourBucket): void {
  if (hourBucket === 'morning_peak' || hourBucket === 'evening_peak') {
    mix.civ_toyota_wish += 0.45;
    mix.civ_zupco_bus += 0.3;
    mix.civ_honda_fit += 0.2;
    mix.civ_toyota_vitz += 0.2;
  } else if (hourBucket === 'night') {
    mix.civ_isuzu_truck += 0.15;
    mix.civ_zupco_bus *= 0.35;
    mix.civ_toyota_wish *= 0.55;
  } else if (hourBucket === 'midday') {
    mix.civ_isuzu_truck += 0.12;
    mix.civ_hilux_bakkie += 0.08;
  }
}

function applyDistrictMixBias(mix: TrafficVehicleMixWeights, districtId: MetropolitanDistrictId): void {
  const industrial = DISTRICT_INDUSTRIAL_BIAS[districtId] ?? 0.5;
  mix.civ_isuzu_truck += industrial * 0.22;
  mix.civ_hilux_bakkie += industrial * 0.08;
  if (districtId === 'cbd' || districtId === 'chitungwiza' || districtId === 'mbare' || districtId === 'highfield') {
    mix.civ_zupco_bus += 0.18;
    mix.civ_toyota_wish += 0.12;
  }
  if (districtId === 'borrowdale' || districtId === 'mount_pleasant' || districtId === 'avondale') {
    mix.civ_corolla_sedan += 0.15;
    mix.civ_hilux_bakkie += 0.1;
    mix.civ_zupco_bus *= 0.5;
    mix.civ_isuzu_truck *= 0.45;
  }
}

export function resolveTrafficProfile(input: TrafficProfileInput | WorldActivityProfile): TrafficProfile {
  const districtId = input.districtId;
  const hourBucket = input.hourBucket ?? 'midday';
  const weather = input.weather ?? 'dry';
  const congestion = input.congestion ?? 'moderate';
  const baseMaxAgents = clamp(Math.floor(('baseMaxAgents' in input ? input.baseMaxAgents : undefined) ?? 42), 8, 72);

  const densityFactor =
    (DISTRICT_DENSITY_BIAS[districtId] ?? 1) *
    HOUR_DENSITY_FACTOR[hourBucket] *
    WEATHER_DENSITY_FACTOR[weather] *
    CONGESTION_DENSITY_FACTOR[congestion];
  const maxAgents = clamp(Math.round(baseMaxAgents * clamp(densityFactor, 0.55, 1.35)), 8, 72);
  const targetAgents = clamp(Math.round(maxAgents * 0.94), 6, maxAgents);

  const speedFactor = clamp(
    HOUR_SPEED_FACTOR[hourBucket] * WEATHER_SPEED_FACTOR[weather] * CONGESTION_SPEED_FACTOR[congestion],
    0.55,
    1.12
  );

  const mix: TrafficVehicleMixWeights = { ...BASE_MIX };
  applyHourMixBias(mix, hourBucket);
  applyDistrictMixBias(mix, districtId);
  if (weather === 'heavy_rain') {
    mix.civ_zupco_bus *= 0.75;
    mix.civ_isuzu_truck *= 0.85;
  }

  const preferLightVehicles = (DISTRICT_INDUSTRIAL_BIAS[districtId] ?? 0.5) < 0.45;
  if (preferLightVehicles) {
    mix.civ_isuzu_truck *= 0.55;
    mix.civ_zupco_bus *= 0.65;
  }

  return {
    districtId,
    hourBucket,
    weather,
    congestion,
    maxAgents,
    targetAgents,
    speedFactor,
    minSpawnClearanceM: weather === 'heavy_rain' ? 65 : 55,
    minSpawnSpacingM: congestion === 'heavy' ? 14 : 16,
    mix: normalizeMix(mix),
    preferLightVehicles,
  };
}

export function deterministicTrafficSeed(input: {
  districtId: MetropolitanDistrictId;
  minuteOfDay: number;
  weather: WorldWeatherBand;
  congestion: WorldCongestionBand;
  salt?: number;
}): number {
  const districtHash = hashString(input.districtId);
  const bucket = HOUR_BUCKET_ORDER.indexOf(resolveHourBucket(input.minuteOfDay));
  const weatherCode = input.weather === 'dry' ? 1 : input.weather === 'light_rain' ? 2 : 3;
  const congestionCode = input.congestion === 'quiet' ? 1 : input.congestion === 'moderate' ? 2 : 3;
  const minute = normalizeMinuteOfDay(input.minuteOfDay);
  let seed = 2166136261 >>> 0;
  seed = mix32(seed ^ districtHash);
  seed = mix32(seed ^ Math.imul(bucket + 1, 0x9e3779b1));
  seed = mix32(seed ^ Math.imul(weatherCode, 0x85ebca6b));
  seed = mix32(seed ^ Math.imul(congestionCode, 0xc2b2ae35));
  seed = mix32(seed ^ Math.imul(minute + 1, 0x27d4eb2d));
  seed = mix32(seed ^ Math.imul((input.salt ?? 0) + 1, 0x165667b1));
  return seed >>> 0;
}

function hashString(value: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function mix32(value: number): number {
  let h = value >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

export function pickTrafficKind(rand01: number, profile: TrafficProfile): CivilianVehicleKind {
  const r = clamp01(rand01);
  const mix = profile.mix;
  const entries: Array<[CivilianVehicleKind, number]> = [
    ['civ_honda_fit', mix.civ_honda_fit],
    ['civ_corolla_sedan', mix.civ_corolla_sedan],
    ['civ_hilux_bakkie', mix.civ_hilux_bakkie],
    ['civ_isuzu_truck', mix.civ_isuzu_truck],
    ['civ_toyota_vitz', mix.civ_toyota_vitz],
    ['civ_toyota_wish', mix.civ_toyota_wish],
    ['civ_zupco_bus', mix.civ_zupco_bus],
  ];
  let acc = 0;
  for (const [kind, weight] of entries) {
    acc += weight;
    if (r <= acc) return kind;
  }
  return 'civ_toyota_vitz';
}

export function isHeavyTrafficKind(kind: CivilianVehicleKind): boolean {
  return kind === 'civ_zupco_bus' || kind === 'civ_isuzu_truck';
}
