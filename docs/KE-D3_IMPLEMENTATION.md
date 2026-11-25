# KE-D3 Implementation Specification — Passenger Demand, Rank Queues & Transport Simulation

**Assignment:** `KE-D3`  
**Status:** Implemented & Verified (Pending PM Review Gate)  
**Dependencies:** `KE-D1` (Vehicles & Construction), `KE-VD1` (Visual Identity), `KE-D2` (Road Network & Route Management)

---

## 1. Architecture Overview

`KE-D3` upgrades Kombi Empire from route-level vehicle movement into a **deterministic, entity-based commuter transport simulation** strictly decoupled from Three.js and DOM/UI layers (`0` forbidden imports across all domain modules).

```text
SeededRng (prng.ts) + TransportConfig (transportConfig.ts)
        │
        ▼
PassengerSystem (passengerSystem.ts) ──► 10 Directional Queues (5 Corridors × Outbound/Return)
        │                                  └─ PassengerCohorts (Waiting → Boarding → Onboard → Alighting → Completed / Abandoned)
        │
        ├──► VehiclePassengerManifest (on every FleetVehicle; 0 <= onboard <= capacity)
        ├──► RoutePricingState (clamped [minFare, maxFare] + exponential fare-elasticity smoothing)
        ├──► CongestionSystem (congestion.ts: segment occupancy + peak ambient load + rank saturation)
        │
        ▼
SimulationEngine (engine.ts) ──► Authoritative SimulationSnapshot
        │
        ├──► Persistence V4 (serializer.ts + storage.ts; V1/V2/V3 → V4 migrations)
        ├──► PedestrianSystem3D (pedestrianSystem3d.ts; +1 DC InstancedMesh up to 72 live commuters)
        └──► KE-VD1 HUD & Inspectors (hud.ts, style.css; desktop + 390×844 mobile)
```

---

## 2. Workstream Implementation Details

### A. Deterministic Passenger Demand (`src/game/simulation/prng.ts`, `transportConfig.ts`, `passengerSystem.ts`)
- **Seeded PRNG (`SeededRng`):** Mulberry32 stateful generator (`SeededRngState = { seed, state }`), zero `Math.random()` calls, fully JSON-serializable for exact save/reload determinism.
- **Corridor-Specific Demand Profiles (`CORRIDOR_DEMAND_PROFILES`):**
  - Distinct outbound (CBD → Suburb) and return (Suburb → CBD) time-of-day curves across `dawn`, `morning_peak`, `midday`, `evening_peak`, and `night` for all 5 Harare corridors (`mbare-cbd`, `glen-view-cbd`, `chitungwiza-cbd`, `warren-park-cbd`, `avondale-cbd`).
  - Morning peak drives strong inbound commuter surges (`1.48×–2.15×` return demand); evening peak drives heavy outbound homebound surges (`1.56×–2.08×` outbound demand); Avondale maintains strong midday commercial flow and lower fare sensitivity (`elasticityExponent = 0.88`), while Mbare and Chitungwiza exhibit high-volume price sensitivity (`1.45` / `1.35`).
- **Fixed-Cadence Generation:** Continuous expected demand accumulates into per-queue `demandAccumulator` and materializes integer cohorts (`1–4` passengers) on exact `2.0` sim-minute quanta (`generationTimerSimMin`), ensuring `1×`, `2×`, and `4×` speed multipliers and varying frame rates never duplicate or drop demand.
- **Tuning Transparency:** Corridor distances, base fares (`$1.00–$2.50`), and fare bands come directly from `KE-D2` `HARARE_ROUTES`. Directional multipliers, cohort weights, patience ranges (`34–48` sim min), elasticity exponents, and congestion slowdown bounds are gameplay tuning assumptions centralized in `transportConfig.ts`.

### B. Passenger Cohorts & Station Queues (`passengerSystem.ts`)
- Each `PassengerCohort` carries `id`, `routeId`, `direction`, `originNodeId`, `destinationNodeId`, `count`, `createdAtTotalSimMin`, `waitingSimMinutes`, `patienceSimMinutes`, `maxWillingFare`, `fareLockedPerPax`, and `state`.
- **10 Authoritative Directional Queues (`${routeId}:${direction}`):** Every corridor tracks outbound CBD bay queues and return suburban terminal queues separately. Shared CBD bays (e.g., Bay 1 serving Mbare & Chitungwiza) aggregate total bay load for visuals while strictly enforcing destination matching during boarding (Chitungwiza commuters never board an Avondale or Mbare kombi).
- **FIFO Ordering & Patience Abandonment:** Oldest cohorts board first. Cohorts whose `waitingSimMinutes >= patienceSimMinutes` (accelerated `1.35×` when set fare exceeds `maxWillingFare`) transition `'waiting' → 'abandoned'`, increment `queue.abandonedToday` and `accounting.totalAbandoned`, and apply a bounded reputation penalty (`0.012` per abandoned pax).

### C. Progressive Boarding, Alighting & Turnaround (`passengerSystem.ts`, `engine.ts`)
- **Vehicle Lifecycle:** `idle/awaitingDispatch` → `boarding (outbound)` → `in_transit (outbound)` → `alighting (outbound at suburb)` → `boarding (return at suburb)` → `in_transit (return)` → `alighting (return at CBD)` → `boarding (outbound)`.
- **Progressive Transfers:** Claimed passengers enter `manifest.boardingQueue` (`state: 'boarding'`) and step into `manifest.onboardCohorts` (`state: 'onboard'`) over simulation time (`0.52` sim min/pax scaled by rank level, shelter/office bonuses, and conductor `customerService`). Partial cohort boarding splits cohorts cleanly when `cohort.count > seatsRemaining`.
- **Consistent Departure Guard:** Vehicles never depart while `boardingQueue` is non-empty, never fabricate fake passengers when queues are empty (departing cleanly with partial or empty seats once dwell expires), and record `leftBehindLastDeparture`.
- **Destination-Matched Alighting:** At stops, `beginVehicleAlightingAtStop()` moves only cohorts whose `destinationNodeId === stopNodeId` into `alightingQueue`; passengers bound elsewhere remain onboard.

### D. Capacity Invariant & Passenger Conservation (`passengerSystem.ts`)
- **Hard Capacity Invariant:** `0 <= vehicle.passengersOnBoard <= vehicle.capacity`, always synced with `countManifestOnboard(vehicle.manifest)`.
- **Hard Conservation Law (`verifyPassengerConservation`):**
  `totalGenerated === waiting + boarding + onboard + alighting + completed + abandoned`
  Maintained with `diff === 0` across every simulation tick, partial splits, abandonment, vehicle reassignment/maintenance/sale (`returnVehiclePassengersToOriginQueues`), and Save V4 reload.

### E. Fares, Revenue Attribution & Elasticity (`passengerSystem.ts`, `engine.ts`)
- Each cohort locks `fareLockedPerPax` upon boarding so mid-trip fare changes never double-charge or retroactively corrupt fares.
- Exact fare revenue (`roundCurrency(fareLockedPerPax * vehicleRevenueMultiplier)`) is credited **exactly once** as each passenger completes alighting (`state: 'completed'`), updating `company.finances.cash`, `dailyRevenue`, `lifetimeRevenue`, `vehicle.revenueToday`, `vehicle.passengersToday`, `routeState.revenueToday`, `routeState.passengersServedToday`, and `accounting.totalFareRevenue`.
- **Fare Elasticity (`setRouteFare`, `adjustRouteFareByStep`):** Player-set fares are clamped strictly to `[route.minFare, route.maxFare]` in `$0.25` steps. Perceived `effectiveFare` smoothly approaches `setFare` (`τ = 24` sim min), driving corridor-specific demand multipliers bounded to `[0.24×, 1.42×]`.

### F. Deterministic Road Congestion (`src/game/simulation/congestion.ts`)
- Computes bounded per-segment (`0..1`) and per-corridor congestion indices from active vehicle segment occupancy (`activeVehicles / classCapacity`), time-of-day ambient Harare arterial traffic load (`0.08` night → `0.56` evening peak), corridor baseline `trafficFactor`, and CBD Rank bay saturation.
- Translates congestion into bounded vehicle speed multipliers (`0.42–1.0×`), visibly increasing one-way travel times, lengthening turnaround cycles, raising passenger wait times, and affecting corridor profitability.

### G. 3D Passenger Visualization (`src/game/rendering/three/animation/pedestrianSystem3d.ts`)
- Connects the 6 existing skeletal rank-bay commuters directly to live bay waiting/boarding states (visibility + forward boarding walk toward kombi doors).
- Adds a **single `1`-draw-call `THREE.InstancedMesh` (`MAX_INSTANCED_COMMUTERS = 72`)** rendering live growing/shrinking 3-column CBD bay queues, corridor-tinted suburban terminal return queues across all 5 districts, and active boarding/alighting commuters stepping to and from kombi doors — keeping total Developed Rank L3 draw calls strictly `< 120` (`96` DC steady, `106` DC with active route overlay).

### H. `KE-VD1` UI & Save Schema V4 (`hud.ts`, `style.css`, `serializer.ts`)
- Extends Routes Drawer (`city-transport-summary`, per-corridor queue/fare/congestion pills), Route Inspector (`route-transport-metrics`, interactive `$0.25` fare stepper + live elasticity demand readout, travel time vs baseline), Vehicle Inspector (`vehicle-manifest-box`, live `+X boarding` / `-X alighting` badges, destination breakdown, leg fare & left-behind count), Rank Inspector (`rank-queue-metrics`, destination-specific bay breakdown, avg/max wait, abandonment & rank load), and Finance Ledger.
- Upgrades persistence to **`SAVE_SCHEMA_VERSION = 4` (`SaveSnapshotV4`)** persisting full `passengerState` (PRNG state, all 10 queues & cohorts, pricing, conservation accounting), vehicle `manifest`s, and extended `routeStates`, with non-destructive migrations from **V1, V2, and V3**.
