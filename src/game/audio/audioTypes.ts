/**
 * KE-SOUND1 presentation-layer audio contracts.
 *
 * These types deliberately live outside the pure TypeScript simulation domains.
 * They are data-only shapes translated from SimulationSnapshot / DrivingSession by
 * the presentation adapter (src/main.ts) and consumed by AudioDirector.
 */

export type AudioCategory =
  | 'master'
  | 'engine'
  | 'traffic'
  | 'crowdEnvironment'
  | 'effects'
  | 'voice';

export interface AudioMixSettings {
  muted: boolean;
  masterVolume: number;
  engineVolume: number;
  trafficVolume: number;
  crowdEnvironmentVolume: number;
  effectsVolume: number;
  voiceVolume: number;
  /** @deprecated Compatibility alias for effectsVolume; kept for existing HUD/save consumers. */
  sfxVolume: number;
}

export type AudioMixPatch = Partial<Omit<AudioMixSettings, 'sfxVolume'>> & {
  sfxVolume?: number;
};

export type AudioVehicleId =
  | 'old_hiace'
  | 'standard_hiace'
  | 'newer_hiace'
  | 'nissan_caravan'
  | 'coaster_bus';

export type AudioCameraPerspective = 'interior' | 'exterior';

export type AudioZoneKind =
  | 'rank'
  | 'cbd'
  | 'residential'
  | 'industrial'
  | 'commercial'
  | 'quiet';

export type AudioSurfaceClass = 'asphalt' | 'rough' | 'gravel' | 'offroad';

export interface AudioZoneSample {
  districtId: string;
  districtName: string;
  zoneKind: AudioZoneKind;
  roadClass: string;
  surfaceClass: AudioSurfaceClass;
  surfaceFriction: number;
  onRoad: boolean;
  rankProximity: number;
  rankWaitingPassengers: number;
  nearbyPoiKind?: string;
}

export interface AudioTrafficSample {
  id: string;
  x: number;
  z: number;
  headingRad: number;
  speedKmh: number;
  distanceMeters: number;
}

export interface AudioFrameState {
  active: boolean;
  vehicleId: AudioVehicleId;
  engineRunning: boolean;
  rpm: number;
  throttle: number;
  speedKmh: number;
  gear: string;
  braking: boolean;
  handbrakeEngaged: boolean;
  reversing: boolean;
  perspective: AudioCameraPerspective;
  isRaining: boolean;
  minuteOfDay: number;
  position: { x: number; z: number; headingRad: number };
  passengersOnBoard: number;
  chassisBounceVel: number;
  zone: AudioZoneSample;
  nearbyTraffic: readonly AudioTrafficSample[];
}

export type AudioCueId =
  | 'ui_click'
  | 'cash'
  | 'dispatch_horn'
  | 'construction'
  | 'alert'
  | 'milestone'
  | 'engine_start'
  | 'engine_stop'
  | 'gear_shift'
  | 'brake'
  | 'door'
  | 'indicator'
  | 'horn'
  | 'pothole_hit'
  | 'collision_impact'
  | 'wrong_way'
  | 'passenger_board'
  | 'passenger_alight'
  | 'refuel'
  | 'repair'
  | 'checkpoint'
  | 'traffic_passby'
  | 'thunder'
  | 'wiper';

export interface AudioCueEvent {
  id: AudioCueId;
  intensity?: number;
  pan?: number;
}

export interface VehicleAudioProfile {
  id: AudioVehicleId;
  label: string;
  baseFrequencyHz: number;
  rpmFrequencyScale: number;
  minFrequencyHz: number;
  maxFrequencyHz: number;
  subHarmonicRatio: number;
  filterBaseHz: number;
  filterThrottleHz: number;
  filterRpmHz: number;
  resonantQuality: number;
  crankDurationSec: number;
  cabinMuffleHz: number;
  rattleAmount: number;
  idleGain: number;
  loadGain: number;
}

export interface ZoneAudioProfile {
  kind: AudioZoneKind;
  crowdDensity: number;
  trafficDensity: number;
  vendorActivity: number;
  conductorActivity: number;
  environmentalTone: number;
  birdActivity: number;
  windActivity: number;
}
