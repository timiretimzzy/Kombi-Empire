import type { MetropolitanDistrictId } from '../world/metropolitanHarare';

/**
 * KE-LIFE1 shared runtime contract for ambient world activity.
 *
 * Pure TypeScript interface only: no DOM, Three.js, randomness or gameplay
 * behaviour lives here. Lane B/F produce/consume these values; Lane A only
 * reads `enforcementPresence`. This is not part of Save Schema V12.
 */
export type WorldHourBucket =
  | 'dawn'
  | 'morning_peak'
  | 'midday'
  | 'afternoon'
  | 'evening_peak'
  | 'night';

export type WorldWeatherBand = 'dry' | 'light_rain' | 'heavy_rain';

export type WorldCongestionBand = 'quiet' | 'moderate' | 'heavy';

export interface WorldActivityProfile {
  /** District whose activity is being sampled. */
  districtId: MetropolitanDistrictId;
  /** Existing SimulationEngine minute-of-day, normalised to 0..1439. */
  minuteOfDay: number;
  hourBucket: WorldHourBucket;
  weather: WorldWeatherBand;
  congestion: WorldCongestionBand;
  /** 0..1 rank/commercial boarding pressure; 1 = full rank. */
  rankActivity: number;
  /** 0..1 general pedestrian/vendor/street presence outside the rank. */
  streetActivity: number;
  /** 0..1 visible ZRP/patrol/council enforcement pressure. */
  enforcementPresence: number;
}
