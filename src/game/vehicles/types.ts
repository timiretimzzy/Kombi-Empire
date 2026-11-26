import type { VehiclePassengerManifest } from '../simulation/passengerSystem';
import type { GridPoint, HeadingDirection } from '../simulation/types';
import type { MetropolitanDistrictId } from '../world/metropolitanHarare';
import type { VehicleComponentSlot } from './components';

export type VehicleSimTier = 'local_3d' | 'district_lod' | 'offscreen_corridor';

export interface VehicleMetropolitanState {
  simTier: VehicleSimTier;
  offscreenLegDistanceKm: number;
  offscreenProgressKm: number;
  etaSimMinutes: number;
  currentDistrictId: MetropolitanDistrictId;
  currentLocationLabel: string;
  /** Normalized 0..1 progress between CBD (0) and outer suburban terminal (1) for Metropolitan Map */
  corridorProgress01: number;
}

export type VehicleArchetypeId =
  | 'old_hiace'
  | 'standard_hiace'
  | 'newer_hiace'
  | 'nissan_caravan'
  | 'coaster_bus';

export type VehicleStatus =
  | 'idle'
  | 'boarding'
  | 'in_transit'
  | 'alighting'
  | 'maintenance'
  | 'broken_down';

export interface VehicleOwnershipHistory {
  purchasedOnDay: number;
  purchasePricePaid: number;
  lifetimeRevenue: number;
  lifetimeTrips: number;
  lifetimePassengers: number;
  maintenanceSpentLifetime: number;
  upgradesSpentLifetime: number;
}

export interface VehicleArchetype {
  id: VehicleArchetypeId;
  displayName: string;
  subtitle: string;
  generationTag: string;
  classRole?: string;
  minReputation?: number;
  availableInKE01: boolean;
  purchasePrice: number;
  passengerCapacity: number;
  fuelConsumptionLPerKm: number;
  fuelCapacityLitres: number;
  maxCondition: number;
  maintenanceCostPerDay: number;
  reliability: number; // 0..1
  speedTilesPerSimMin: number;
  comfort: number; // 0..1
  modelAssetKey: 'hiaceOldH100' | 'hiaceStandardH200' | 'hiaceNewerQuantum';
}

export interface VehicleCustomization {
  primaryColor: string;
  stripeColor: string;
  accentColor: string;
  rimStyle: 'steel' | 'alloy' | 'chrome';
  headlightStyle: 'halogen' | 'warm_led' | 'xenon';
  hasRoofRack: boolean;
  destinationBoardText: string;
  soundSystemLevel: 1 | 2 | 3;
}

export type RouteDirection = 'outbound' | 'return';

export interface FleetVehicle {
  id: string;
  archetypeId: VehicleArchetypeId;
  name: string;
  registrationPlate: string;
  capacity: number;
  passengersOnBoard: number;
  condition: number; // 0..100
  maxCondition: number;
  fuelLevelLitres: number;
  fuelCapacityLitres: number;
  reliability: number;
  speedTilesPerSimMin: number;
  comfort: number;
  odometerKm: number;
  assignedRouteId: string;
  assignedBayNumber: number;
  driverId: string | null;
  conductorId: string | null;
  status: VehicleStatus;
  customization: VehicleCustomization;
  /** Data-driven modular component installation & ownership */
  installedComponents: Record<VehicleComponentSlot, string>;
  ownedComponentIds: string[];
  /** World grid position and bidirectional road-graph traversal telemetry (KE-D2) */
  position: GridPoint;
  heading: HeadingDirection;
  headingAngleRad: number;
  routeDirection: RouteDirection;
  awaitingDispatch: boolean;
  currentRoadName: string;
  waypointIndex: number;
  segmentProgress: number;
  dwellTimerSimMinutes: number;
  tripsCompletedToday: number;
  revenueToday: number;
  passengersToday: number;
  /** Authoritative KE-D3 passenger manifest (onboard, boarding, alighting cohorts & trip revenue) */
  manifest: VehiclePassengerManifest;
  /** Authoritative KE-D10 3-tier metropolitan simulation & off-screen highway transit state */
  metropolitan?: VehicleMetropolitanState;
  /** KE-D15 Lifetime vehicle ownership, service spend & ROI tracking */
  ownership?: VehicleOwnershipHistory;
}
