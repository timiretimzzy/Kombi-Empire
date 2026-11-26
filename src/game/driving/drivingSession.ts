import type { RouteDefinition } from '../routes/harareRoutes';
import { getRouteById } from '../routes/harareRoutes';
import type { FleetVehicle } from '../vehicles/types';
import {
  findNearbyHararePoi,
  getCentralRankSpawnPose,
  getDestinationPoiForRoute,
  HARARE_OPEN_WORLD,
  type HarareWorldPoi,
} from '../world/harareOpenWorldMap';
import { getDistrictById, type MetropolitanDistrictId } from '../world/metropolitanHarare';
import { HarareOpenWorldTrafficAI } from './openWorldTraffic';
import {
  createInitialDrivingState,
  recoverVehicleToNearestRoad,
  stepVehiclePhysics,
  type DrivingControlInput,
  type DrivingPhysicsState,
} from './vehiclePhysics';

/**
 * Pure-TS Single-Source-of-Truth Driving ↔ Business Simulation Session (ADR-013)
 * -------------------------------------------------------------------------------
 * Connects real-time physical kombi driving directly to the exact `FleetVehicle`,
 * `FinancialLedger`, compliance state, and commuter routes inside `SimulationEngine`.
 *
 * ZERO Three.js/DOM imports — 100% unit-testable in Vitest!
 */

export type DrivingContractKind = 'route_recon' | 'charter_vip' | 'emergency_cover' | 'test_drive';

export interface ActiveDrivingContract {
  id: string;
  kind: DrivingContractKind;
  title: string;
  targetPoiId: string;
  targetName: string;
  rewardCash: number;
  rewardReputation: number;
  completed: boolean;
}

export interface DrivingPromptAction {
  kind: 'board_passengers' | 'alight_passengers' | 'refuel' | 'repair' | 'checkpoint';
  label: string;
  detail: string;
  poi: HarareWorldPoi;
  canExecute: boolean;
}

export interface DrivingSessionSummary {
  vehicleId: string;
  vehicleName: string;
  routeId: string | null;
  routeName: string;
  districtName: string;
  roadName: string;
  kmDrivenThisSession: number;
  passengersServedThisSession: number;
  faresCollectedThisSession: number;
  fuelSpentThisSession: number;
  repairSpentThisSession: number;
  finesIncurredThisSession: number;
  navTargetName: string;
  navDistanceMeters: number;
  navBearingDeltaRad: number;
  nearbyPrompt: DrivingPromptAction | null;
  activeContract: ActiveDrivingContract | null;
  lastNotification: string | null;
}

/**
 * Narrow pure-TS bridge implemented by `SimulationEngine` so DrivingSession never
 * duplicates economy, fleet, passenger, or compliance state.
 */
export interface DrivingBusinessBridge {
  getVehicleById(vehicleId: string): FleetVehicle | undefined;
  getRouteFare(routeId: string): number;
  isRaining(): boolean;
  getCongestionFactor(): number;
  applyDrivingTelemetry(params: {
    vehicleId: string;
    distanceKmDelta: number;
    fuelLitersBurnedDelta: number;
    conditionDamageDelta: number;
  }): void;
  performDrivingPassengerExchange(params: {
    vehicleId: string;
    poiKind: 'rank_bay' | 'bus_stop';
    routeId: string | null;
    stopName: string;
  }): {
    ok: boolean;
    boarded: number;
    alighted: number;
    fareEarned: number;
    message: string;
  };
  performDrivingRefuel(vehicleId: string): {
    ok: boolean;
    litersAdded: number;
    costUsd: number;
    message: string;
  };
  performDrivingRepair(vehicleId: string): {
    ok: boolean;
    conditionRestored: number;
    costUsd: number;
    message: string;
  };
  evaluateDrivingZrpCheckpoint(params: {
    vehicleId: string;
    speedKmh: number;
    speedLimitKmh: number;
    checkpointName: string;
  }): {
    passed: boolean;
    fineUsd: number;
    reputationDelta: number;
    message: string;
  };
  completeDrivingContract(params: {
    contractId: string;
    title: string;
    rewardCash: number;
    rewardReputation: number;
  }): void;
  setVehiclePlayerDriven(vehicleId: string | null): void;
}

export class HarareDrivingSession {
  public readonly vehicleId: string;
  public readonly physics: DrivingPhysicsState;
  public readonly traffic: HarareOpenWorldTrafficAI;
  public activeContract: ActiveDrivingContract | null = null;

  private readonly bridge: DrivingBusinessBridge;
  private kmDrivenThisSession = 0;
  private passengersServedThisSession = 0;
  private faresCollectedThisSession = 0;
  private fuelSpentThisSession = 0;
  private repairSpentThisSession = 0;
  private finesIncurredThisSession = 0;
  private lastNotification: string | null = null;
  private checkpointCooldowns = new Map<string, number>();
  private legTargetMode: 'destination' | 'cbd_rank' = 'destination';

  // Accumulators flushed cleanly to SimulationEngine so ledger/state never suffers float noise
  private pendingKm = 0;
  private pendingFuel = 0;
  private pendingDamage = 0;
  private syncTimer = 0;

  constructor(
    bridge: DrivingBusinessBridge,
    vehicleId: string,
    contract?: ActiveDrivingContract | null
  ) {
    const vehicle = bridge.getVehicleById(vehicleId);
    if (!vehicle) {
      throw new Error(`Cannot enter driving mode: vehicle "${vehicleId}" does not exist.`);
    }
    this.bridge = bridge;
    this.vehicleId = vehicleId;
    const spawn = getCentralRankSpawnPose();
    this.physics = createInitialDrivingState(spawn);
    this.traffic = new HarareOpenWorldTrafficAI(32);
    this.activeContract = contract ?? this.createDefaultContract(vehicle);
    this.bridge.setVehiclePlayerDriven(vehicleId);
    this.lastNotification = `Engine ready in ${vehicle.name}. Pull onto Jason Moyo Ave (keep left!).`;
  }

  private createDefaultContract(vehicle: FleetVehicle): ActiveDrivingContract {
    const dest = getDestinationPoiForRoute(vehicle.assignedRouteId);
    return {
      id: `drv_recon_${dest.districtId}`,
      kind: 'route_recon',
      title: `Personal Dispatch: ${dest.name}`,
      targetPoiId: dest.id,
      targetName: dest.name,
      rewardCash: 95,
      rewardReputation: 2,
      completed: false,
    };
  }

  public dispose(): void {
    this.flushTelemetryToEngine();
    this.bridge.setVehiclePlayerDriven(null);
  }

  public getVehicle(): FleetVehicle {
    const v = this.bridge.getVehicleById(this.vehicleId);
    if (!v) {
      throw new Error(`Driven vehicle ${this.vehicleId} no longer exists.`);
    }
    return v;
  }

  public step(input: DrivingControlInput, dtSeconds: number): void {
    const vehicle = this.getVehicle();
    const dt = Math.max(0.001, Math.min(0.05, dtSeconds));

    // Decrement ZRP checkpoint cooldowns
    for (const [id, cd] of this.checkpointCooldowns.entries()) {
      const next = cd - dt;
      if (next <= 0) this.checkpointCooldowns.delete(id);
      else this.checkpointCooldowns.set(id, next);
    }

    // Update Harare civilian AI traffic around the player
    this.traffic.update(dt, this.physics.x, this.physics.z, this.bridge.getCongestionFactor());
    const obstacles = this.traffic.getNearbyObstacles(this.physics.x, this.physics.z, 75);

    // Step fixed vehicle physics using real company vehicle stats
    stepVehiclePhysics(
      this.physics,
      input,
      {
        archetypeId: vehicle.archetypeId,
        conditionPct: vehicle.condition,
        fuelLiters: vehicle.fuelLevelLitres,
        passengersOnBoard: vehicle.passengersOnBoard,
        isRaining: this.bridge.isRaining(),
        obstacles,
      },
      dt
    );

    // Accumulate real telemetry deltas
    this.kmDrivenThisSession += this.physics.distanceKmDelta;
    this.pendingKm += this.physics.distanceKmDelta;
    this.pendingFuel += this.physics.fuelLitersBurnedDelta;
    this.pendingDamage += this.physics.conditionDamageDelta;

    if (this.physics.potholeHitsDelta > 0) {
      this.lastNotification = `Hit Harare pothole on ${this.physics.roadName}! Suspension wear logged.`;
    } else if (this.physics.collisionImpactsDelta > 0) {
      this.lastNotification = `Collision impact! Vehicle condition reduced — visit a workshop to repair.`;
    }

    this.syncTimer += dt;
    if (this.syncTimer >= 0.25 || this.pendingDamage > 0.1) {
      this.flushTelemetryToEngine();
      this.syncTimer = 0;
    }

    // Automatic ZRP / VID roadside checkpoint evaluation when driving through
    const nearby = findNearbyHararePoi(this.physics.x, this.physics.z, 2);
    if (nearby && nearby.kind === 'zrp_checkpoint' && !this.checkpointCooldowns.has(nearby.id)) {
      this.checkpointCooldowns.set(nearby.id, 45);
      const res = this.bridge.evaluateDrivingZrpCheckpoint({
        vehicleId: this.vehicleId,
        speedKmh: this.physics.speedKmh,
        speedLimitKmh: this.physics.speedLimitKmh,
        checkpointName: nearby.name,
      });
      if (res.fineUsd > 0) {
        this.finesIncurredThisSession += res.fineUsd;
      }
      this.lastNotification = res.message;
    }

    // Check active driving contract arrival
    if (this.activeContract && !this.activeContract.completed) {
      const target = HARARE_OPEN_WORLD.pois.find((p) => p.id === this.activeContract!.targetPoiId);
      if (target && Math.hypot(this.physics.x - target.x, this.physics.z - target.z) <= target.radiusMeters + 6 && this.physics.speedKmh < 14) {
        this.activeContract.completed = true;
        this.bridge.completeDrivingContract({
          contractId: this.activeContract.id,
          title: this.activeContract.title,
          rewardCash: this.activeContract.rewardCash,
          rewardReputation: this.activeContract.rewardReputation,
        });
        this.lastNotification = `Contract complete: ${this.activeContract.title} (+US$${this.activeContract.rewardCash}, +${this.activeContract.rewardReputation} Rep)!`;
      }
    }
  }

  public flushTelemetryToEngine(): void {
    if (this.pendingKm > 0 || this.pendingFuel > 0 || this.pendingDamage > 0) {
      this.bridge.applyDrivingTelemetry({
        vehicleId: this.vehicleId,
        distanceKmDelta: this.pendingKm,
        fuelLitersBurnedDelta: this.pendingFuel,
        conditionDamageDelta: this.pendingDamage,
      });
      this.pendingKm = 0;
      this.pendingFuel = 0;
      this.pendingDamage = 0;
    }
  }

  public toggleEngine(): void {
    this.physics.engineRunning = !this.physics.engineRunning;
    this.lastNotification = this.physics.engineRunning
      ? 'Diesel engine started.'
      : 'Engine switched off.';
  }

  public toggleHeadlights(): void {
    this.physics.headlightsOn = !this.physics.headlightsOn;
  }

  public toggleIndicator(side: 'left' | 'right' | 'hazards'): void {
    if (side === 'hazards') {
      this.physics.hazardsOn = !this.physics.hazardsOn;
      this.physics.indicatorLeft = this.physics.hazardsOn;
      this.physics.indicatorRight = this.physics.hazardsOn;
    } else if (side === 'left') {
      this.physics.hazardsOn = false;
      this.physics.indicatorLeft = !this.physics.indicatorLeft;
      this.physics.indicatorRight = false;
    } else {
      this.physics.hazardsOn = false;
      this.physics.indicatorRight = !this.physics.indicatorRight;
      this.physics.indicatorLeft = false;
    }
  }

  public recoverToRoad(): void {
    recoverVehicleToNearestRoad(this.physics);
    this.lastNotification = `Recovered onto ${this.physics.roadName} (left-hand lane).`;
  }

  public getNearbyPrompt(): DrivingPromptAction | null {
    const poi = findNearbyHararePoi(this.physics.x, this.physics.z, 4);
    if (!poi) return null;
    const vehicle = this.getVehicle();
    const stopped = this.physics.speedKmh < 12;

    if (poi.kind === 'rank_bay' || poi.kind === 'bus_stop') {
      const alighting = vehicle.passengersOnBoard > 0;
      return {
        kind: alighting ? 'alight_passengers' : 'board_passengers',
        label: alighting ? `Unload & Board at ${poi.name}` : `Board Commuters at ${poi.name}`,
        detail: stopped
          ? `Press [E] · Onboard: ${vehicle.passengersOnBoard}/${vehicle.capacity}`
          : 'Slow down below 12 km/h to open kombi door',
        poi,
        canExecute: stopped,
      };
    }
    if (poi.kind === 'fuel_station') {
      const needed = Math.max(0, Math.round(vehicle.fuelCapacityLitres - vehicle.fuelLevelLitres));
      return {
        kind: 'refuel',
        label: `Refuel at ${poi.name}`,
        detail:
          needed < 2
            ? 'Tank is already full'
            : stopped
              ? `Press [E] · Fill ${needed}L diesel via company ledger`
              : 'Stop on the forecourt to refuel',
        poi,
        canExecute: stopped && needed >= 2,
      };
    }
    if (poi.kind === 'workshop') {
      const wear = Math.max(0, Math.round(100 - vehicle.condition));
      return {
        kind: 'repair',
        label: `Service & Repair at ${poi.name}`,
        detail:
          wear < 3
            ? 'Kombi condition is already 98%+'
            : stopped
              ? `Press [E] · Restore ${wear}% condition via company ledger`
              : 'Stop at the workshop bay to repair',
        poi,
        canExecute: stopped && wear >= 3,
      };
    }
    return null;
  }

  public executeNearbyInteraction(): { ok: boolean; message: string } {
    const prompt = this.getNearbyPrompt();
    if (!prompt) {
      return { ok: false, message: 'No rank, stop, fuel station, or workshop nearby.' };
    }
    if (!prompt.canExecute) {
      this.lastNotification = prompt.detail;
      return { ok: false, message: prompt.detail };
    }

    this.flushTelemetryToEngine();
    const vehicle = this.getVehicle();

    if (prompt.kind === 'board_passengers' || prompt.kind === 'alight_passengers') {
      const res = this.bridge.performDrivingPassengerExchange({
        vehicleId: this.vehicleId,
        poiKind: prompt.poi.kind as 'rank_bay' | 'bus_stop',
        routeId: vehicle.assignedRouteId ?? prompt.poi.routeId ?? null,
        stopName: prompt.poi.name,
      });
      if (res.ok) {
        this.passengersServedThisSession += res.boarded + res.alighted;
        this.faresCollectedThisSession += res.fareEarned;
        this.legTargetMode = prompt.poi.kind === 'rank_bay' ? 'destination' : 'cbd_rank';
      }
      this.lastNotification = res.message;
      return { ok: res.ok, message: res.message };
    }

    if (prompt.kind === 'refuel') {
      const res = this.bridge.performDrivingRefuel(this.vehicleId);
      if (res.ok) this.fuelSpentThisSession += res.costUsd;
      this.lastNotification = res.message;
      return { ok: res.ok, message: res.message };
    }

    if (prompt.kind === 'repair') {
      const res = this.bridge.performDrivingRepair(this.vehicleId);
      if (res.ok) this.repairSpentThisSession += res.costUsd;
      this.lastNotification = res.message;
      return { ok: res.ok, message: res.message };
    }

    return { ok: false, message: 'No action available.' };
  }

  public getNavigationTarget(): HarareWorldPoi {
    if (this.activeContract && !this.activeContract.completed) {
      const contractPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === this.activeContract!.targetPoiId);
      if (contractPoi) return contractPoi;
    }
    const vehicle = this.getVehicle();
    if (this.legTargetMode === 'cbd_rank') {
      return HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank')!;
    }
    return getDestinationPoiForRoute(vehicle.assignedRouteId);
  }

  public getSummary(): DrivingSessionSummary {
    const vehicle = this.getVehicle();
    const route: RouteDefinition | undefined = vehicle.assignedRouteId
      ? getRouteById(vehicle.assignedRouteId)
      : undefined;
    const dist = getDistrictById(this.physics.districtId as MetropolitanDistrictId);
    const navTarget = this.getNavigationTarget();
    const dx = navTarget.x - this.physics.x;
    const dz = navTarget.z - this.physics.z;
    const targetBearing = Math.atan2(dx, dz);
    let bearingDelta = targetBearing - this.physics.headingRad;
    while (bearingDelta > Math.PI) bearingDelta -= Math.PI * 2;
    while (bearingDelta < -Math.PI) bearingDelta += Math.PI * 2;

    return {
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      routeId: vehicle.assignedRouteId,
      routeName: route ? route.name : 'Free Roam · Harare',
      districtName: dist ? dist.name : 'Greater Harare',
      roadName: this.physics.roadName,
      kmDrivenThisSession: Number(this.kmDrivenThisSession.toFixed(2)),
      passengersServedThisSession: this.passengersServedThisSession,
      faresCollectedThisSession: Number(this.faresCollectedThisSession.toFixed(2)),
      fuelSpentThisSession: Number(this.fuelSpentThisSession.toFixed(2)),
      repairSpentThisSession: Number(this.repairSpentThisSession.toFixed(2)),
      finesIncurredThisSession: Number(this.finesIncurredThisSession.toFixed(2)),
      navTargetName: navTarget.name,
      navDistanceMeters: Math.round(Math.hypot(dx, dz)),
      navBearingDeltaRad: bearingDelta,
      nearbyPrompt: this.getNearbyPrompt(),
      activeContract: this.activeContract,
      lastNotification: this.lastNotification,
    };
  }
}
