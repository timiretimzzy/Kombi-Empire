import {
  calculateFuelCost,
  calculateTripRevenue,
  DEFAULT_FUEL_PRICE_PER_LITRE,
  roundCurrency,
} from '../economy/finance';
import { createInitialEmployees, getStaffDailyWages } from '../employees/roster';
import type { Employee } from '../employees/types';
import { getRouteById, HARARE_ROUTES, type RouteDefinition } from '../routes/harareRoutes';
import {
  advanceAlongRouteLoop,
  createInitialFleet,
  getVehicleArchetype,
} from '../vehicles/catalog';
import type { FleetVehicle } from '../vehicles/types';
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
  employees: Employee[];
  pedestrians: PedestrianAgent[];
  notifications: SimNotification[];
}

const BOARDING_DWELL_SIM_MINUTES = 18;

export class SimulationEngine {
  public readonly map: HarareMapData;
  private readonly clock: GameClock;
  private company: CompanyProfile;
  private rank: CommuterRankState;
  private fleet: FleetVehicle[];
  private employees: Employee[];
  private pedestrians: PedestrianAgent[];
  private notifications: SimNotification[];
  private notificationSeq = 1;

  constructor() {
    this.map = createHarareMap();
    this.clock = new GameClock({
      day: 1,
      minuteOfDay: 7 * 60 + 15,
      paused: false,
      speed: 1,
    });

    this.employees = createInitialEmployees();
    this.fleet = createInitialFleet();

    this.company = {
      name: 'Harare Sun Transport',
      tierTitle: 'The Operator',
      reputation: 64,
      finances: {
        cash: 3480,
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

    this.rank = {
      id: 'rank-harare-central',
      name: 'Mbare–CBD Central Rank',
      district: 'Harare Central',
      centerTile: { x: 8.8, y: 7.0 },
      footprint: { minX: 5.2, minY: 6.0, maxX: 11.6, maxY: 8.3 },
      dailyDepartures: 4,
      marshalStatus: 'Active — Morning Peak Dispatch',
      bays: [
        {
          bayNumber: 1,
          label: 'BAY 1 · MBARE',
          routeId: 'mbare-cbd',
          tile: { x: 7.2, y: 7.95 },
          waitingPassengers: 19,
          occupiedByVehicleId: null,
        },
        {
          bayNumber: 2,
          label: 'BAY 2 · GLEN VIEW',
          routeId: 'glen-view-cbd',
          tile: { x: 8.8, y: 7.95 },
          waitingPassengers: 14,
          occupiedByVehicleId: 'kombi-2',
        },
        {
          bayNumber: 3,
          label: 'BAY 3 · AVONDALE',
          routeId: 'avondale-cbd',
          tile: { x: 10.4, y: 7.95 },
          waitingPassengers: 11,
          occupiedByVehicleId: null,
        },
      ],
    };

    this.pedestrians = createInitialPedestrians();
    this.notifications = [
      this.makeNotification(
        'rank',
        'Morning peak underway at Mbare–CBD Central Rank. All 3 bays active.'
      ),
      this.makeNotification(
        'operations',
        'Mbare Express (AEK 4821) en route along Simon Mazorodze Rd.'
      ),
    ];

    // Sync initial fleet positions exactly to their route waypoints
    this.syncFleetInitialPositions();
  }

  private syncFleetInitialPositions(): void {
    for (const vehicle of this.fleet) {
      const route = getRouteById(vehicle.assignedRouteId);
      if (!route) continue;
      const step = advanceAlongRouteLoop(
        route.waypoints,
        vehicle.waypointIndex,
        vehicle.segmentProgress,
        0,
        route.rankStopWaypointIndex
      );
      vehicle.position = step.position;
      vehicle.heading = step.heading;
      vehicle.headingAngleRad = step.headingAngleRad;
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
      })),
      routes: HARARE_ROUTES,
      employees: this.employees.map((e) => ({
        ...e,
        attributes: { ...e.attributes },
      })),
      pedestrians: this.pedestrians,
      notifications: this.notifications,
    };
  }

  /**
   * Restores mutable simulation state from a deserialized save payload.
   */
  public restoreFromState(payload: {
    clock: ClockState;
    company: CompanyProfile;
    rank: CommuterRankState;
    fleet: FleetVehicle[];
    employees: Employee[];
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
    this.fleet = payload.fleet.map((v) => ({
      ...v,
      position: { ...v.position },
      customization: { ...v.customization },
    }));
    this.employees = payload.employees.map((e) => ({
      ...e,
      attributes: { ...e.attributes },
    }));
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
      bay.waitingPassengers = Math.min(48, bay.waitingPassengers + arrivals);
    }

    // Update rank marshal description based on period
    this.rank.marshalStatus =
      period === 'morning_peak'
        ? 'Active — Morning Peak Dispatch'
        : period === 'evening_peak'
          ? 'Active — Evening Rush Dispatch'
          : period === 'night'
            ? 'Late Shift — Reduced Headways'
            : 'Steady Midday Turnaround';

    // 2. Advance every active kombi
    for (const vehicle of this.fleet) {
      this.tickVehicle(vehicle, dtSim);
    }

    // 3. Advance ambient Harare pedestrians
    this.tickPedestrians(safeDt * this.clock.getSpeed());

    // 4. End-of-day ledger settlement on rollover
    if (tickRes.dayRolledOver) {
      this.settleOperatingDay();
    }
  }

  private tickVehicle(vehicle: FleetVehicle, dtSimMinutes: number): void {
    const route = getRouteById(vehicle.assignedRouteId);
    if (!route) return;

    const bay = this.rank.bays.find((b) => b.bayNumber === vehicle.assignedBayNumber);

    if (vehicle.status === 'boarding') {
      vehicle.dwellTimerSimMinutes -= dtSimMinutes;
      if (bay) {
        bay.occupiedByVehicleId = vehicle.id;
        // Board waiting commuters smoothly up to vehicle capacity
        const seatsLeft = vehicle.capacity - vehicle.passengersOnBoard;
        if (seatsLeft > 0 && bay.waitingPassengers >= 1) {
          const toBoard = Math.min(
            seatsLeft,
            Math.floor(bay.waitingPassengers),
            Math.max(1, Math.ceil(dtSimMinutes * 0.95))
          );
          vehicle.passengersOnBoard += toBoard;
          bay.waitingPassengers = Math.max(0, bay.waitingPassengers - toBoard);
        }
      }

      if (
        vehicle.dwellTimerSimMinutes <= 0 ||
        vehicle.passengersOnBoard >= vehicle.capacity
      ) {
        // Depart the rank!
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

    if (vehicle.status !== 'in_transit') {
      return;
    }

    // Adjust travel speed by route traffic congestion
    const effectiveSpeed = vehicle.speedTilesPerSimMin / Math.max(0.8, route.trafficFactor);
    const step = advanceAlongRouteLoop(
      route.waypoints,
      vehicle.waypointIndex,
      vehicle.segmentProgress,
      effectiveSpeed * dtSimMinutes,
      route.rankStopWaypointIndex
    );

    vehicle.position = step.position;
    vehicle.heading = step.heading;
    vehicle.headingAngleRad = step.headingAngleRad;
    vehicle.waypointIndex = step.waypointIndex;
    vehicle.segmentProgress = step.segmentProgress;

    if (step.reachedRankStop || step.completedLoop) {
      this.completeVehicleTrip(vehicle, route);
    }
  }

  private completeVehicleTrip(
    vehicle: FleetVehicle,
    route: RouteDefinition
  ): void {
    const archetype = getVehicleArchetype(vehicle.archetypeId);
    const passengers = vehicle.passengersOnBoard;
    const fareRevenue = calculateTripRevenue(passengers, route.baseFare);
    const fuelLitresUsed = route.distanceKm * archetype.fuelConsumptionLPerKm;
    const fuelCost = calculateFuelCost(
      route.distanceKm,
      archetype.fuelConsumptionLPerKm,
      this.company.finances.fuelPricePerLitre
    );

    // Update vehicle telemetry
    vehicle.tripsCompletedToday += 1;
    vehicle.revenueToday = roundCurrency(vehicle.revenueToday + fareRevenue);
    vehicle.passengersToday += passengers;
    vehicle.odometerKm = roundCurrency(vehicle.odometerKm + route.distanceKm);
    vehicle.fuelLevelLitres = Math.max(
      12,
      roundCurrency(vehicle.fuelLevelLitres - fuelLitresUsed)
    );
    // Refuel top-up automatically at depot edge when low in KE-D0
    if (vehicle.fuelLevelLitres <= 18) {
      vehicle.fuelLevelLitres = vehicle.fuelCapacityLitres;
    }
    vehicle.condition = Math.max(
      35,
      roundCurrency(vehicle.condition - 0.35 * (1.2 - vehicle.reliability))
    );

    // Update company ledger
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

    // Subtle reputation lift for steady reliable service
    this.company.reputation = Math.min(
      100,
      roundCurrency(this.company.reputation + 0.08)
    );

    // Transition to boarding at rank bay
    vehicle.passengersOnBoard = 0;
    vehicle.status = 'boarding';
    vehicle.dwellTimerSimMinutes = BOARDING_DWELL_SIM_MINUTES;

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

    const dailyFixedCosts = roundCurrency(totalWages + totalMaint + totalRankFees);
    this.company.finances.cash = roundCurrency(
      this.company.finances.cash - dailyFixedCosts
    );
    const netDay = roundCurrency(
      this.company.finances.dailyRevenue -
        this.company.finances.dailyFuelCost -
        dailyFixedCosts
    );

    this.pushNotification(
      'revenue',
      `Day ${this.clock.getDay() - 1} settled: Net ${netDay >= 0 ? '+' : ''}$${netDay.toFixed(2)} after wages ($${totalWages}) & upkeep.`
    );

    this.company.finances.dailyRevenue = 0;
    this.company.finances.dailyFuelCost = 0;
    this.company.finances.dailyWageCost = totalWages;
    this.company.finances.dailyMaintenanceCost = totalMaint;
    this.company.finances.dailyRankFees = totalRankFees;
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
    ].slice(0, 12);
  }
}
