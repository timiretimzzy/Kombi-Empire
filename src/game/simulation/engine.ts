import {
  getStructureDefinition,
  RANK_LEVEL_SPECS,
} from '../construction/catalog';
import {
  computeConstructionBonuses,
  getNextRankUpgradeSpec,
  tickStructuresConstruction,
  validateStructurePlacement,
  type ConstructionAggregateBonuses,
  type PlacedStructure,
  type RotationDeg,
} from '../construction/manager';
import {
  calculateFuelCost,
  calculateTripRevenue,
  DEFAULT_FUEL_PRICE_PER_LITRE,
  roundCurrency,
} from '../economy/finance';
import { createInitialEmployees, getStaffDailyWages } from '../employees/roster';
import type { Employee } from '../employees/types';
import {
  getRouteById,
  HARARE_ROUTES,
  resolveRouteDirectionalPath,
  type RouteDefinition,
} from '../routes/harareRoutes';
import { advanceAlongRoadPolyline } from '../routes/pathfinding';
import { HARARE_ROAD_GRAPH, type RoadGraph } from '../routes/roadGraph';
import {
  assignVehicleToOwnedRoute,
  attemptAcquireRoute,
  computeRouteCoverageSummary,
  createInitialRouteStates,
  dispatchAssignedVehicle,
  isRouteOwned,
  type RouteActionResult,
  type RouteCoverageSummary,
  type RouteRuntimeState,
} from '../routes/routeManager';
import {
  createInitialFleet,
  getVehicleArchetype,
} from '../vehicles/catalog';
import { computeEffectiveVehicleStats } from '../vehicles/components';
import {
  applyVehicleLivery,
  computeRefuelCost,
  computeRepairCost,
  computeVehicleResaleValue,
  installOrBuyComponent,
  purchaseNewVehicle,
  type GarageActionResult,
} from '../vehicles/garage';
import type { FleetVehicle, VehicleArchetypeId } from '../vehicles/types';
import { GameClock, type ClockState } from './clock';
import { createHarareMap, createInitialPedestrians, type HarareMapData } from './harareMap';
import { computePassengerArrivals } from './passengers';
import type {
  CommuterRankState,
  CompanyProfile,
  PedestrianAgent,
  SimNotification,
  SimSpeed,
} from './types';

export interface SimulationSnapshot {
  clock: ClockState;
  formattedTime: string;
  timePeriod: ReturnType<GameClock['getTimePeriod']>;
  daylightFactor: number;
  company: CompanyProfile;
  rank: CommuterRankState;
  fleet: FleetVehicle[];
  routes: RouteDefinition[];
  routeStates: RouteRuntimeState[];
  routeCoverage: RouteCoverageSummary;
  roadGraph: RoadGraph;
  employees: Employee[];
  placedStructures: PlacedStructure[];
  constructionBonuses: ConstructionAggregateBonuses;
  pedestrians: PedestrianAgent[];
  notifications: SimNotification[];
}

export interface SimulationEngineOptions {
  starterOwnedRouteIds?: readonly string[];
}

const BOARDING_DWELL_SIM_MINUTES = 18;
const TERMINAL_TURNAROUND_SIM_MINUTES = 4;

export class SimulationEngine {
  public readonly map: HarareMapData;
  public readonly roadGraph: RoadGraph;
  private readonly clock: GameClock;
  private company: CompanyProfile;
  private rank: CommuterRankState;
  private fleet: FleetVehicle[];
  private routeStates: RouteRuntimeState[];
  private employees: Employee[];
  private placedStructures: PlacedStructure[];
  private pedestrians: PedestrianAgent[];
  private notifications: SimNotification[];
  private notificationSeq = 1;
  private structureSeq = 1;

  constructor(options?: SimulationEngineOptions) {
    this.map = createHarareMap();
    this.roadGraph = HARARE_ROAD_GRAPH;
    this.clock = new GameClock({
      day: 1,
      minuteOfDay: 7 * 60 + 15,
      paused: false,
      speed: 1,
    });

    this.employees = createInitialEmployees();
    this.routeStates = createInitialRouteStates(options?.starterOwnedRouteIds);
    this.fleet = createInitialFleet();
    this.placedStructures = [];

    this.company = {
      name: 'Harare Sun Transport',
      tierTitle: 'The Operator',
      reputation: 64,
      finances: {
        cash: 11200,
        dailyRevenue: 82,
        dailyFuelCost: 19.4,
        dailyWageCost: 0,
        dailyRankFees: 42,
        dailyMaintenanceCost: 0,
        totalTripsToday: 4,
        totalPassengersToday: 59,
        lifetimeRevenue: 82,
        fuelPricePerLitre: DEFAULT_FUEL_PRICE_PER_LITRE,
      },
    };

    const lvl1 = RANK_LEVEL_SPECS[1];
    this.rank = {
      id: 'rank-harare-central',
      name: 'Mbare–CBD Central Rank',
      district: 'Harare Central',
      level: 1,
      maxQueuePerBay: lvl1.maxQueuePerBay,
      boardingSpeedMultiplier: lvl1.boardingSpeedMultiplier,
      centerTile: { x: 8.8, y: 7.0 },
      footprint: { minX: 5.2, minY: 6.0, maxX: 11.6, maxY: 8.3 },
      dailyDepartures: 4,
      marshalStatus: 'Level 1 — Basic Informal Dispatch',
      bays: [
        {
          bayNumber: 1,
          label: 'BAY 1 · MBARE',
          routeId: 'mbare-cbd',
          tile: { x: 7.2, y: 7.95 },
          waitingPassengers: 12,
          occupiedByVehicleId: null,
        },
        {
          bayNumber: 2,
          label: 'BAY 2 · GLEN VIEW',
          routeId: 'glen-view-cbd',
          tile: { x: 8.8, y: 7.95 },
          waitingPassengers: 10,
          occupiedByVehicleId: 'kombi-2',
        },
        {
          bayNumber: 3,
          label: 'BAY 3 · AVONDALE',
          routeId: 'avondale-cbd',
          tile: { x: 10.4, y: 7.95 },
          waitingPassengers: 9,
          occupiedByVehicleId: null,
        },
      ],
    };

    this.pedestrians = createInitialPedestrians();
    this.notifications = [
      this.makeNotification(
        'rank',
        'Harare Central Rank (Level 1) active. Upgrade bays or open Garage to customize your fleet.'
      ),
      this.makeNotification(
        'operations',
        'Mbare Express (AEK 4821) en route along Simon Mazorodze Rd.'
      ),
    ];

    this.syncFleetInitialPositions();
  }

  private syncFleetInitialPositions(): void {
    for (const vehicle of this.fleet) {
      const route = getRouteById(vehicle.assignedRouteId);
      if (!route) continue;
      const path = resolveRouteDirectionalPath(route, vehicle.routeDirection, this.roadGraph);
      if (!path.reachable || path.polyline.length < 2) continue;
      const step = advanceAlongRoadPolyline(
        path.polyline,
        path.intersectionPointIndices,
        vehicle.waypointIndex,
        vehicle.segmentProgress,
        0
      );
      vehicle.position = step.position;
      vehicle.heading = step.heading;
      vehicle.headingAngleRad = step.headingAngleRad;
      vehicle.waypointIndex = step.waypointIndex;
      vehicle.segmentProgress = step.segmentProgress;
      const edgeIdx = Math.min(path.edges.length - 1, Math.floor(step.waypointIndex / 2));
      vehicle.currentRoadName = path.edges[edgeIdx]?.roadName ?? 'Central Rank Apron';
    }
  }

  public getClock(): GameClock {
    return this.clock;
  }

  public isPaused(): boolean {
    return this.clock.isPaused();
  }

  public setPaused(paused: boolean): void {
    this.clock.setPaused(paused);
  }

  public togglePause(): boolean {
    return this.clock.togglePause();
  }

  public getSpeed(): SimSpeed {
    return this.clock.getSpeed();
  }

  public setSpeed(speed: SimSpeed): void {
    this.clock.setSpeed(speed);
  }

  public getFleet(): readonly FleetVehicle[] {
    return this.fleet;
  }

  public getVehicleById(id: string): FleetVehicle | undefined {
    return this.fleet.find((v) => v.id === id);
  }

  public getEmployees(): readonly Employee[] {
    return this.employees;
  }

  public getRank(): CommuterRankState {
    return this.rank;
  }

  public getCompany(): CompanyProfile {
    return this.company;
  }

  public getPlacedStructures(): readonly PlacedStructure[] {
    return this.placedStructures;
  }

  public getConstructionBonuses(): ConstructionAggregateBonuses {
    return computeConstructionBonuses(this.placedStructures);
  }

  public getRouteStates(): readonly RouteRuntimeState[] {
    return this.routeStates;
  }

  public getOwnedRouteIds(): string[] {
    return this.routeStates.filter((rs) => rs.owned).map((rs) => rs.routeId);
  }

  public isRouteOwned(routeId: string): boolean {
    return isRouteOwned(this.routeStates, routeId);
  }

  public getRouteCoverage(): RouteCoverageSummary {
    return computeRouteCoverageSummary(this.fleet, this.routeStates);
  }

  // =========================================================================
  // ROAD NETWORK, ROUTE ACQUISITION & FLEET DISPATCH ACTIONS (KE-D2)
  // =========================================================================

  public acquireRoute(routeId: string): RouteActionResult<{ route: RouteDefinition }> {
    const res = attemptAcquireRoute({
      routeId,
      routeStates: this.routeStates,
      availableCash: this.company.finances.cash,
      currentDay: this.clock.getState().day,
    });
    if (!res.ok) return res;

    this.company.finances.cash = roundCurrency(this.company.finances.cash - res.cost);
    this.company.reputation = Math.min(100, roundCurrency(this.company.reputation + 1.5));
    this.pushNotification('operations', res.message);
    return res;
  }

  public assignVehicleToRoute(
    vehicleId: string,
    routeId: string,
    dispatchImmediately: boolean = false
  ): RouteActionResult<{ vehicleId: string; routeId: string }> {
    const vehicle = this.getVehicleById(vehicleId);
    const res = assignVehicleToOwnedRoute({
      vehicle,
      routeId,
      routeStates: this.routeStates,
      graph: this.roadGraph,
      dispatchImmediately,
    });
    if (!res.ok) return res;

    // Release previous rank bay occupancy if this kombi was boarding
    for (const bay of this.rank.bays) {
      if (bay.occupiedByVehicleId === vehicleId) {
        bay.occupiedByVehicleId = null;
      }
    }

    this.pushNotification('operations', res.message);
    return res;
  }

  public dispatchVehicle(
    vehicleId: string
  ): RouteActionResult<{ vehicleId: string; routeId: string }> {
    const vehicle = this.getVehicleById(vehicleId);
    const res = dispatchAssignedVehicle({
      vehicle,
      routeStates: this.routeStates,
      graph: this.roadGraph,
    });
    if (!res.ok) return res;

    for (const bay of this.rank.bays) {
      if (bay.occupiedByVehicleId === vehicleId) {
        bay.occupiedByVehicleId = null;
      }
    }

    this.pushNotification('operations', res.message);
    return res;
  }

  public setVehicleMaintenance(
    vehicleId: string,
    inMaintenance: boolean
  ): RouteActionResult<{ vehicleId: string }> {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) {
      return { ok: false, cost: 0, message: '', error: 'Vehicle not found.' };
    }
    if (inMaintenance) {
      vehicle.status = 'maintenance';
      vehicle.awaitingDispatch = false;
      for (const bay of this.rank.bays) {
        if (bay.occupiedByVehicleId === vehicleId) {
          bay.occupiedByVehicleId = null;
        }
      }
      const msg = `${vehicle.name} pulled off route for workshop maintenance.`;
      this.pushNotification('operations', msg);
      return { ok: true, cost: 0, message: msg, data: { vehicleId } };
    }

    vehicle.status = 'idle';
    vehicle.awaitingDispatch = true;
    const msg = `${vehicle.name} cleared from maintenance and ready for dispatch.`;
    this.pushNotification('operations', msg);
    return { ok: true, cost: 0, message: msg, data: { vehicleId } };
  }

  // =========================================================================
  // GARAGE & MODULAR VEHICLE ACTIONS (KE-D1)
  // =========================================================================

  public buyVehicle(
    archetypeId: VehicleArchetypeId,
    routeId: string,
    customName?: string
  ): GarageActionResult<FleetVehicle> {
    if (!this.isRouteOwned(routeId)) {
      const r = getRouteById(routeId);
      return {
        ok: false,
        error: `Cannot assign new kombi to unowned route ${r?.name ?? routeId}. Acquire the route first.`,
      };
    }
    const res = purchaseNewVehicle({
      archetypeId,
      routeId,
      customName,
      availableCash: this.company.finances.cash,
      existingFleet: this.fleet,
    });
    if (!res.ok || !res.data) return res;

    this.company.finances.cash = roundCurrency(this.company.finances.cash - res.cost);
    this.fleet.push(res.data);
    this.pushNotification('operations', res.message);
    return res;
  }

  public sellVehicle(vehicleId: string): GarageActionResult<{ refund: number }> {
    if (this.fleet.length <= 1) {
      return { ok: false, error: 'You cannot sell your last remaining kombi.' };
    }
    const idx = this.fleet.findIndex((v) => v.id === vehicleId);
    if (idx === -1) {
      return { ok: false, error: 'Vehicle not found.' };
    }
    const vehicle = this.fleet[idx];
    const refund = computeVehicleResaleValue(vehicle);
    this.fleet.splice(idx, 1);

    // Clear rank bay occupancy if needed
    for (const bay of this.rank.bays) {
      if (bay.occupiedByVehicleId === vehicleId) {
        bay.occupiedByVehicleId = null;
      }
    }

    this.company.finances.cash = roundCurrency(this.company.finances.cash + refund);
    const message = `Sold ${vehicle.name} (${vehicle.registrationPlate}) for +$${refund.toFixed(0)}.`;
    this.pushNotification('revenue', message);
    return { ok: true, cost: -refund, message, data: { refund } };
  }

  public buyAndInstallVehicleComponent(
    vehicleId: string,
    componentId: string
  ): GarageActionResult<{ alreadyOwned: boolean }> {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };

    const res = installOrBuyComponent({
      vehicle,
      componentId,
      availableCash: this.company.finances.cash,
      companyReputation: this.company.reputation,
    });
    if (!res.ok) return res;

    this.company.finances.cash = roundCurrency(this.company.finances.cash - res.cost);
    this.pushNotification('operations', res.message);
    return res;
  }

  public customizeVehiclePaint(
    vehicleId: string,
    primaryColor: string,
    stripeColor: string,
    accentColor: string,
    presetId?: string
  ): GarageActionResult {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };

    const res = applyVehicleLivery({
      vehicle,
      primaryColor,
      stripeColor,
      accentColor,
      presetId,
      availableCash: this.company.finances.cash,
    });
    if (!res.ok) return res;

    this.company.finances.cash = roundCurrency(this.company.finances.cash - res.cost);
    this.pushNotification('operations', res.message);
    return res;
  }

  public repairVehicle(vehicleId: string): GarageActionResult {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };

    const bonuses = this.getConstructionBonuses();
    const cost = computeRepairCost(vehicle, bonuses.hasMaintenanceWorkshop);
    if (cost <= 0) {
      return { ok: false, error: `${vehicle.name} is already at maximum condition.` };
    }
    if (this.company.finances.cash < cost) {
      return {
        ok: false,
        error: `Insufficient funds for repair: need $${cost.toFixed(2)}, have $${this.company.finances.cash.toFixed(2)}.`,
      };
    }

    this.company.finances.cash = roundCurrency(this.company.finances.cash - cost);
    this.company.finances.dailyMaintenanceCost = roundCurrency(
      this.company.finances.dailyMaintenanceCost + cost
    );
    vehicle.condition = vehicle.maxCondition;
    const msg = `Repaired ${vehicle.name} to ${vehicle.maxCondition}% condition (-$${cost.toFixed(2)}).`;
    this.pushNotification('operations', msg);
    return { ok: true, cost, message: msg };
  }

  public refuelVehicle(vehicleId: string): GarageActionResult {
    const vehicle = this.getVehicleById(vehicleId);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };

    const cost = computeRefuelCost(vehicle, this.company.finances.fuelPricePerLitre);
    if (cost <= 0) {
      return { ok: false, error: `${vehicle.name} fuel tank is already full.` };
    }
    if (this.company.finances.cash < cost) {
      return {
        ok: false,
        error: `Insufficient funds for fuel: need $${cost.toFixed(2)}.`,
      };
    }

    this.company.finances.cash = roundCurrency(this.company.finances.cash - cost);
    this.company.finances.dailyFuelCost = roundCurrency(
      this.company.finances.dailyFuelCost + cost
    );
    vehicle.fuelLevelLitres = vehicle.fuelCapacityLitres;
    const msg = `Refueled ${vehicle.name} to ${vehicle.fuelCapacityLitres}L (-$${cost.toFixed(2)}).`;
    this.pushNotification('operations', msg);
    return { ok: true, cost, message: msg };
  }

  // =========================================================================
  // WORLD CONSTRUCTION & RANK DEVELOPMENT ACTIONS (KE-D1)
  // =========================================================================

  public validatePlacement(
    structureId: string,
    gridX: number,
    gridY: number,
    rotationDeg: RotationDeg
  ) {
    return validateStructurePlacement({
      map: this.map,
      placedStructures: this.placedStructures,
      structureId,
      gridX,
      gridY,
      rotationDeg,
      availableCash: this.company.finances.cash,
    });
  }

  public constructStructure(
    structureId: string,
    gridX: number,
    gridY: number,
    rotationDeg: RotationDeg = 0
  ): GarageActionResult<PlacedStructure> {
    const check = this.validatePlacement(structureId, gridX, gridY, rotationDeg);
    if (!check.valid) {
      return { ok: false, error: check.reason ?? 'Invalid placement.' };
    }

    const def = getStructureDefinition(structureId)!;
    this.company.finances.cash = roundCurrency(
      this.company.finances.cash - check.totalCost
    );

    const instance: PlacedStructure = {
      instanceId: `struct-${this.structureSeq++}`,
      structureId: def.id,
      gridX: Math.floor(gridX),
      gridY: Math.floor(gridY),
      rotationDeg,
      level: 1,
      state: 'under_construction',
      constructionProgress: 0,
      condition: 100,
    };

    this.placedStructures.push(instance);
    const msg = `Started construction of ${def.displayName} (-$${check.totalCost}).`;
    this.pushNotification('construction', msg);
    return { ok: true, cost: check.totalCost, message: msg, data: instance };
  }

  public upgradePlacedStructure(instanceId: string): GarageActionResult<PlacedStructure> {
    const inst = this.placedStructures.find((s) => s.instanceId === instanceId);
    if (!inst) return { ok: false, error: 'Structure not found.' };
    if (inst.state !== 'operational') {
      return { ok: false, error: 'Wait until construction completes before upgrading.' };
    }
    const def = getStructureDefinition(inst.structureId);
    if (!def || inst.level >= def.maxLevel) {
      return { ok: false, error: 'Structure is already at maximum level.' };
    }
    const nextSpec = def.levels.find((l) => l.level === inst.level + 1);
    if (!nextSpec) return { ok: false, error: 'Next upgrade level not defined.' };

    if (this.company.finances.cash < nextSpec.upgradeCost) {
      return {
        ok: false,
        error: `Insufficient funds: need $${nextSpec.upgradeCost}, have $${this.company.finances.cash.toFixed(0)}.`,
      };
    }

    this.company.finances.cash = roundCurrency(
      this.company.finances.cash - nextSpec.upgradeCost
    );
    inst.level += 1;
    if (nextSpec.reputationBonus) {
      this.company.reputation = Math.min(
        100,
        roundCurrency(this.company.reputation + nextSpec.reputationBonus)
      );
    }
    const msg = `Upgraded ${def.displayName} to Level ${inst.level}: ${nextSpec.title} (-$${nextSpec.upgradeCost}).`;
    this.pushNotification('construction', msg);
    return { ok: true, cost: nextSpec.upgradeCost, message: msg, data: inst };
  }

  public demolishStructure(instanceId: string): GarageActionResult<{ refund: number }> {
    const idx = this.placedStructures.findIndex((s) => s.instanceId === instanceId);
    if (idx === -1) return { ok: false, error: 'Structure not found.' };

    const inst = this.placedStructures[idx];
    const def = getStructureDefinition(inst.structureId);
    if (!def || !def.canDemolish) {
      return { ok: false, error: 'This structure cannot be demolished.' };
    }

    const totalInvested = def.acquisitionCost + def.constructionCost;
    const refund = roundCurrency(totalInvested * def.demolishRefundRatio);
    this.placedStructures.splice(idx, 1);
    this.company.finances.cash = roundCurrency(this.company.finances.cash + refund);
    const msg = `Demolished ${def.displayName} (+$${refund.toFixed(0)} salvage).`;
    this.pushNotification('construction', msg);
    return { ok: true, cost: -refund, message: msg, data: { refund } };
  }

  public upgradeCentralRank(): GarageActionResult<{ newLevel: 1 | 2 | 3 }> {
    const nextSpec = getNextRankUpgradeSpec(this.rank.level);
    if (!nextSpec) {
      return { ok: false, error: 'Central Kombi Rank is already at maximum Level 3 (Major Terminal).' };
    }
    if (this.company.finances.cash < nextSpec.upgradeCost) {
      return {
        ok: false,
        error: `Insufficient funds to upgrade rank: need $${nextSpec.upgradeCost}, have $${this.company.finances.cash.toFixed(0)}.`,
      };
    }

    this.company.finances.cash = roundCurrency(
      this.company.finances.cash - nextSpec.upgradeCost
    );
    this.rank.level = nextSpec.level;
    this.rank.maxQueuePerBay = nextSpec.maxQueuePerBay;
    this.rank.boardingSpeedMultiplier = nextSpec.boardingSpeedMultiplier;
    this.rank.marshalStatus = nextSpec.title;
    this.company.reputation = Math.min(
      100,
      roundCurrency(this.company.reputation + nextSpec.reputationBonus)
    );

    const msg = `Upgraded Harare Central Rank to ${nextSpec.title} (-$${nextSpec.upgradeCost})!`;
    this.pushNotification('rank', msg);
    return { ok: true, cost: nextSpec.upgradeCost, message: msg, data: { newLevel: nextSpec.level } };
  }

  public getSnapshot(): SimulationSnapshot {
    return {
      clock: this.clock.getState(),
      formattedTime: this.clock.getFormattedTime(),
      timePeriod: this.clock.getTimePeriod(),
      daylightFactor: this.clock.getDaylightFactor(),
      company: {
        ...this.company,
        finances: { ...this.company.finances },
      },
      rank: {
        ...this.rank,
        bays: this.rank.bays.map((b) => ({ ...b, tile: { ...b.tile } })),
      },
      fleet: this.fleet.map((v) => ({
        ...v,
        position: { ...v.position },
        customization: { ...v.customization },
        installedComponents: { ...v.installedComponents },
        ownedComponentIds: [...v.ownedComponentIds],
      })),
      routes: HARARE_ROUTES,
      routeStates: this.routeStates.map((rs) => ({ ...rs })),
      routeCoverage: this.getRouteCoverage(),
      roadGraph: this.roadGraph,
      employees: this.employees.map((e) => ({
        ...e,
        attributes: { ...e.attributes },
      })),
      placedStructures: this.placedStructures.map((s) => ({ ...s })),
      constructionBonuses: this.getConstructionBonuses(),
      pedestrians: this.pedestrians,
      notifications: this.notifications,
    };
  }

  /**
   * Restores mutable simulation state from a deserialized save payload (V3 or migrated V1/V2).
   */
  public restoreFromState(payload: {
    clock: ClockState;
    company: CompanyProfile;
    rank: CommuterRankState;
    fleet: FleetVehicle[];
    routeStates?: RouteRuntimeState[];
    employees: Employee[];
    placedStructures: PlacedStructure[];
    notifications: SimNotification[];
  }): void {
    this.clock.setState(payload.clock);
    this.company = {
      ...payload.company,
      finances: { ...payload.company.finances },
    };
    this.rank = {
      ...payload.rank,
      bays: payload.rank.bays.map((b) => ({ ...b, tile: { ...b.tile } })),
    };
    this.routeStates =
      Array.isArray(payload.routeStates) && payload.routeStates.length > 0
        ? payload.routeStates.map((rs) => ({ ...rs }))
        : createInitialRouteStates();
    this.fleet = payload.fleet.map((v) => ({
      ...v,
      position: { ...v.position },
      customization: { ...v.customization },
      installedComponents: { ...v.installedComponents },
      ownedComponentIds: [...v.ownedComponentIds],
      routeDirection: v.routeDirection === 'return' ? 'return' : 'outbound',
      awaitingDispatch: Boolean(v.awaitingDispatch),
      currentRoadName: v.currentRoadName ?? 'Harare Arterial',
    }));
    this.employees = payload.employees.map((e) => ({
      ...e,
      attributes: { ...e.attributes },
    }));
    this.placedStructures = payload.placedStructures.map((s) => ({ ...s }));
    this.notifications = [...payload.notifications];
  }

  /**
   * Advances simulation deterministically by `dtRealSeconds`.
   */
  public tick(dtRealSeconds: number): void {
    const safeDt = Math.max(0, Math.min(0.25, dtRealSeconds));
    const tickRes = this.clock.advance(safeDt);

    if (tickRes.deltaSimMinutes <= 0) {
      return;
    }

    const dtSim = tickRes.deltaSimMinutes;
    const period = tickRes.period;

    // 0. Advance active construction sites -> operational!
    const completedStructures = tickStructuresConstruction(this.placedStructures, dtSim);
    for (const done of completedStructures) {
      const def = getStructureDefinition(done.structureId);
      const lvl1 = def?.levels[0];
      if (lvl1?.reputationBonus) {
        this.company.reputation = Math.min(
          100,
          roundCurrency(this.company.reputation + lvl1.reputationBonus)
        );
      }
      this.pushNotification(
        'construction',
        `Construction complete: ${def?.displayName ?? done.structureId} is now operational!`
      );
    }

    const bonuses = this.getConstructionBonuses();
    const effectiveMaxQueuePerBay =
      this.rank.maxQueuePerBay + Math.floor(bonuses.extraQueueCapacity / 3);

    // 1. Update commuter demand queues at rank bays
    for (const bay of this.rank.bays) {
      const route = getRouteById(bay.routeId);
      if (!route) continue;
      const arrivals = computePassengerArrivals({
        route,
        period,
        companyReputation: this.company.reputation,
        deltaSimMinutes: dtSim,
      });
      bay.waitingPassengers = Math.min(
        effectiveMaxQueuePerBay,
        bay.waitingPassengers + arrivals
      );
    }

    // 2. Advance every active kombi
    const boardingMult =
      this.rank.boardingSpeedMultiplier + bonuses.extraBoardingSpeed;
    for (const vehicle of this.fleet) {
      this.tickVehicle(vehicle, dtSim, boardingMult);
    }

    // 3. Advance ambient Harare pedestrians
    this.tickPedestrians(safeDt * this.clock.getSpeed());

    // 4. End-of-day ledger settlement on rollover
    if (tickRes.dayRolledOver) {
      this.settleOperatingDay();
    }
  }

  private tickVehicle(
    vehicle: FleetVehicle,
    dtSimMinutes: number,
    boardingMult: number
  ): void {
    const route = getRouteById(vehicle.assignedRouteId);
    if (!route) return;

    const bay = this.rank.bays.find((b) => b.bayNumber === vehicle.assignedBayNumber);

    if (vehicle.status === 'boarding') {
      vehicle.dwellTimerSimMinutes -= dtSimMinutes * boardingMult;
      if (bay) {
        bay.occupiedByVehicleId = vehicle.id;
        const seatsLeft = vehicle.capacity - vehicle.passengersOnBoard;
        if (seatsLeft > 0 && bay.waitingPassengers >= 1) {
          const toBoard = Math.min(
            seatsLeft,
            Math.floor(bay.waitingPassengers),
            Math.max(1, Math.ceil(dtSimMinutes * 0.95 * boardingMult))
          );
          vehicle.passengersOnBoard += toBoard;
          bay.waitingPassengers = Math.max(0, bay.waitingPassengers - toBoard);
        }
      }

      if (
        vehicle.dwellTimerSimMinutes <= 0 ||
        vehicle.passengersOnBoard >= vehicle.capacity
      ) {
        if (vehicle.passengersOnBoard === 0) {
          vehicle.passengersOnBoard = Math.min(vehicle.capacity, 6);
        }
        vehicle.status = 'in_transit';
        vehicle.dwellTimerSimMinutes = 0;
        if (bay && bay.occupiedByVehicleId === vehicle.id) {
          bay.occupiedByVehicleId = null;
        }
        this.rank.dailyDepartures += 1;
        this.pushNotification(
          'operations',
          `${vehicle.name} departed Bay ${vehicle.assignedBayNumber} (${vehicle.passengersOnBoard}/${vehicle.capacity} pax).`
        );
      }
      return;
    }

    if (vehicle.status === 'alighting') {
      // Destination terminal turnaround dwell before starting reverse journey to CBD
      vehicle.dwellTimerSimMinutes -= dtSimMinutes;
      if (vehicle.dwellTimerSimMinutes <= 0) {
        vehicle.routeDirection = 'return';
        vehicle.waypointIndex = 0;
        vehicle.segmentProgress = 0;
        vehicle.dwellTimerSimMinutes = 0;
        vehicle.status = 'in_transit';
        const retPath = resolveRouteDirectionalPath(route, 'return', this.roadGraph);
        if (retPath.reachable && retPath.polyline.length >= 2) {
          vehicle.position = { ...retPath.polyline[0] };
          vehicle.currentRoadName = retPath.edges[0]?.roadName ?? route.destinationName;
        }
        this.pushNotification(
          'operations',
          `${vehicle.name} completed turnaround at ${route.destinationName} — returning to CBD.`
        );
      }
      return;
    }

    if (vehicle.status !== 'in_transit' || vehicle.awaitingDispatch) {
      return;
    }

    const activePath = resolveRouteDirectionalPath(
      route,
      vehicle.routeDirection,
      this.roadGraph
    );
    if (!activePath.reachable || activePath.polyline.length < 2) {
      return;
    }

    const effectiveSpeed = vehicle.speedTilesPerSimMin / Math.max(0.8, route.trafficFactor);
    const step = advanceAlongRoadPolyline(
      activePath.polyline,
      activePath.intersectionPointIndices,
      vehicle.waypointIndex,
      vehicle.segmentProgress,
      effectiveSpeed * dtSimMinutes
    );

    vehicle.position = step.position;
    vehicle.heading = step.heading;
    vehicle.headingAngleRad = step.headingAngleRad;
    vehicle.waypointIndex = step.waypointIndex;
    vehicle.segmentProgress = step.segmentProgress;
    if (activePath.edges.length > 0) {
      const ratio = step.waypointIndex / Math.max(1, activePath.polyline.length - 1);
      const edgeIdx = Math.min(
        activePath.edges.length - 1,
        Math.floor(ratio * activePath.edges.length)
      );
      vehicle.currentRoadName = activePath.edges[edgeIdx].roadName;
    }

    if (step.reachedDestination) {
      if (vehicle.routeDirection === 'outbound') {
        vehicle.status = 'alighting';
        vehicle.dwellTimerSimMinutes = TERMINAL_TURNAROUND_SIM_MINUTES;
        vehicle.currentRoadName = route.destinationName;
      } else {
        this.completeVehicleTrip(vehicle, route);
      }
    }
  }

  private completeVehicleTrip(
    vehicle: FleetVehicle,
    route: RouteDefinition
  ): void {
    const archetype = getVehicleArchetype(vehicle.archetypeId);
    const derived = computeEffectiveVehicleStats(archetype, vehicle.installedComponents);
    const passengers = vehicle.passengersOnBoard;
    const fareRevenue = roundCurrency(
      calculateTripRevenue(passengers, route.baseFare) * derived.revenueMultiplier
    );
    const fuelLitresUsed = route.distanceKm * derived.fuelConsumptionLPerKm;
    const fuelCost = calculateFuelCost(
      route.distanceKm,
      derived.fuelConsumptionLPerKm,
      this.company.finances.fuelPricePerLitre
    );

    vehicle.tripsCompletedToday += 1;
    vehicle.revenueToday = roundCurrency(vehicle.revenueToday + fareRevenue);
    vehicle.passengersToday += passengers;
    vehicle.odometerKm = roundCurrency(vehicle.odometerKm + route.distanceKm);
    vehicle.fuelLevelLitres = Math.max(
      12,
      roundCurrency(vehicle.fuelLevelLitres - fuelLitresUsed)
    );
    if (vehicle.fuelLevelLitres <= 18) {
      vehicle.fuelLevelLitres = vehicle.fuelCapacityLitres;
    }
    vehicle.condition = Math.max(
      35,
      roundCurrency(
        vehicle.condition - 0.35 * (1.2 - vehicle.reliability) * derived.wearMultiplier
      )
    );

    this.company.finances.dailyRevenue = roundCurrency(
      this.company.finances.dailyRevenue + fareRevenue
    );
    this.company.finances.lifetimeRevenue = roundCurrency(
      this.company.finances.lifetimeRevenue + fareRevenue
    );
    this.company.finances.dailyFuelCost = roundCurrency(
      this.company.finances.dailyFuelCost + fuelCost
    );
    this.company.finances.cash = roundCurrency(
      this.company.finances.cash + fareRevenue - fuelCost
    );
    this.company.finances.totalTripsToday += 1;
    this.company.finances.totalPassengersToday += passengers;

    this.company.reputation = Math.min(
      100,
      roundCurrency(this.company.reputation + 0.08)
    );

    const rs = this.routeStates.find((item) => item.routeId === route.id);
    if (rs) {
      rs.tripsCompleted += 1;
    }

    vehicle.passengersOnBoard = 0;
    vehicle.routeDirection = 'outbound';
    vehicle.waypointIndex = 0;
    vehicle.segmentProgress = 0;
    vehicle.status = 'boarding';
    vehicle.dwellTimerSimMinutes = BOARDING_DWELL_SIM_MINUTES;
    vehicle.currentRoadName = 'Central Rank Apron';

    this.pushNotification(
      'revenue',
      `${vehicle.name} completed ${route.name}: +$${fareRevenue.toFixed(2)} (${passengers} pax, -$${fuelCost.toFixed(2)} fuel).`
    );
  }

  private settleOperatingDay(): void {
    let totalWages = 0;
    let totalMaint = 0;
    let totalRankFees = 0;

    for (const vehicle of this.fleet) {
      const archetype = getVehicleArchetype(vehicle.archetypeId);
      const route = getRouteById(vehicle.assignedRouteId);
      const staff = getStaffDailyWages(this.employees, vehicle.id);
      totalWages += staff.totalWage;
      totalMaint += archetype.maintenanceCostPerDay;
      totalRankFees += route?.rankFeePerDay ?? 10;

      vehicle.tripsCompletedToday = 0;
      vehicle.revenueToday = 0;
      vehicle.passengersToday = 0;
    }

    const bonuses = this.getConstructionBonuses();
    const rankMaint = RANK_LEVEL_SPECS[this.rank.level].dailyMaintenance;
    const dailyFixedCosts = roundCurrency(
      totalWages + totalMaint + totalRankFees + rankMaint + bonuses.totalDailyMaintenance
    );
    const passiveRev = bonuses.dailyPassiveRevenue;

    this.company.finances.cash = roundCurrency(
      this.company.finances.cash + passiveRev - dailyFixedCosts
    );
    const netDay = roundCurrency(
      this.company.finances.dailyRevenue +
        passiveRev -
        this.company.finances.dailyFuelCost -
        dailyFixedCosts
    );

    this.pushNotification(
      'revenue',
      `Day ${this.clock.getDay() - 1} settled: Net ${netDay >= 0 ? '+' : ''}$${netDay.toFixed(2)} (Kiosk rent +$${passiveRev}, costs -$${dailyFixedCosts}).`
    );

    this.company.finances.dailyRevenue = 0;
    this.company.finances.dailyFuelCost = 0;
    this.company.finances.dailyWageCost = totalWages;
    this.company.finances.dailyMaintenanceCost = totalMaint + bonuses.totalDailyMaintenance;
    this.company.finances.dailyRankFees = totalRankFees + rankMaint;
    this.company.finances.totalTripsToday = 0;
    this.company.finances.totalPassengersToday = 0;
    this.rank.dailyDepartures = 0;
  }

  private tickPedestrians(dtScaledSeconds: number): void {
    for (const ped of this.pedestrians) {
      if (ped.waitTimer > 0) {
        ped.waitTimer -= dtScaledSeconds;
        continue;
      }

      const dx = ped.targetX - ped.x;
      const dy = ped.targetY - ped.y;
      const dist = Math.hypot(dx, dy);
      const step = ped.speed * dtScaledSeconds;

      if (dist <= step + 0.02) {
        ped.x = ped.targetX;
        ped.y = ped.targetY;
        ped.waypointIndex = (ped.waypointIndex + 1) % ped.waypointPath.length;
        const next = ped.waypointPath[ped.waypointIndex];
        ped.targetX = next.x;
        ped.targetY = next.y;
        ped.waitTimer = ped.role === 'vendor' ? 2.2 : 0.45;
      } else {
        ped.x += (dx / dist) * step;
        ped.y += (dy / dist) * step;
        ped.walkPhase = (ped.walkPhase + dtScaledSeconds * 8.5) % (Math.PI * 2);
      }
    }
  }

  private makeNotification(
    category: SimNotification['category'],
    message: string
  ): SimNotification {
    const id = `notif-${this.notificationSeq++}`;
    return {
      id,
      day: this.clock.getDay(),
      timeText: this.clock.getFormattedTime(),
      category,
      message,
    };
  }

  private pushNotification(
    category: SimNotification['category'],
    message: string
  ): void {
    this.notifications = [
      this.makeNotification(category, message),
      ...this.notifications,
    ].slice(0, 14);
  }
}
