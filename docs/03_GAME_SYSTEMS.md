# 03 — Game Systems Specification

This document specifies the modular simulation systems and their boundaries. All systems live in pure TypeScript under `src/game/` with zero rendering dependencies.

## 1. Time & Simulation Clock (`src/game/simulation/clock.ts`)
- Deterministic fixed-step simulation accumulator (`deltaSimMinutes`).
- Supports `paused: boolean`, `speedMultiplier: 1 | 2 | 4`, `day: number`, `minuteOfDay: number` (`0..1439`).
- Emits structured day-rollover and peak-period signals (`morning_peak`, `midday`, `evening_peak`, `night`).

## 2. Vehicle Garage & Fleet (`src/game/vehicles/`)
- **Catalog Archetypes:** `old_hiace`, `standard_hiace`, `newer_hiace` (KE-01 launch), plus `nissan_caravan` and `coaster_bus` reserved in data schema for post-KE-01 expansion.
- **State Model:** `id`, `archetypeId`, `name`, `registrationPlate` (Zimbabwean format e.g. `AEK 4821`), `capacity`, `condition`, `maxCondition`, `fuelLevel`, `fuelCapacity`, `reliability`, `speedTilesPerSec`, `comfort`, `odometerKm`, `assignedRouteId`, `driverId`, `conductorId`, `status` (`idle`, `boarding`, `in_transit`, `alighting`, `maintenance`, `broken_down`), and `customization` (primary paint, stripe/accent, rim style, headlight tint, roof rack/accessories, sound system level).
- **Modular Customization Architecture:** Layered procedural/composite rendering in the 2.5D view (and future 3D garage preview) driven purely by the `VehicleCustomization` data object—never hand-baked per-combination assets.

## 3. Route Network & Movement (`src/game/routes/`)
- **Route Definition:** `id`, `name`, `originName`, `destinationName`, `distanceKm`, `baseFare`, `minFare`, `maxFare`, `baseDemandPerHour`, `trafficFactor`, `competitionLevel`, `rankFeePerDay`, `waypoints: GridPoint[]`.
- **KE-01 Harare Routes:**
  1. `mbare-cbd`: Mbare ↔ CBD
  2. `glen-view-cbd`: Glen View ↔ CBD
  3. `chitungwiza-cbd`: Chitungwiza ↔ CBD
  4. `warren-park-cbd`: Warren Park ↔ CBD
  5. `avondale-cbd`: Avondale ↔ CBD
- **Traversal Model:** Vehicles interpolate continuously across isometric grid waypoints, computing heading angle (`NE`, `NW`, `SE`, `SW` or continuous angle mapped to directional rendering) and segment progress independently of frame rate.

## 4. Passenger Demand (`src/game/simulation/passengers.ts`)
- Computes hourly passenger generation per route from:
  - Base route demand
  - Time-of-day curve (morning inbound surge, evening outbound surge)
  - Price elasticity relative to route's fair reference fare
  - Player company reputation & vehicle comfort modifier
  - Active competition share and active random event multipliers

## 5. Staff Management (`src/game/employees/`)
- **Roles:** `driver` and `conductor`.
- **Attributes (`0–100`):** `experience`, `reliability`, `drivingSkill`, `discipline`, `customerService`, `loyalty`.
- **Personalities:** `veteran`, `hustler`, `reckless`, `newcomer`, `loyal`.
- **Economic Impact:** Daily wage cost; driver skill lowers breakdown/accident probability and fuel waste; conductor customer service boosts boarding speed and passenger retention; low discipline risks cash skimming or rank disputes.

## 6. Financial & Economy System (`src/game/economy/`)
- Pure calculation functions for:
  - Trip revenue: $R = P \times F$ (aggregated over trips $T$: $R_{\text{day}} = P \times F \times T$)
  - Fuel cost: $\text{distanceKm} \times \text{fuelConsumptionLPerKm} \times \text{fuelPricePerLitre}$
  - Daily operating costs: fuel + driver wages + conductor wages + rank fees + routine maintenance + unexpected repairs + licensing
  - Route profitability projection (`estimateRouteProfitability`) executable in headless unit tests without any rendering context.

## 7. Competition (`src/game/competitors/`) — Full Loop in KE-D6
- Deterministic economic agents (3 AI operators in `KE-01`) with configurable strategies (`volume`, `discount`, `premium`). Data contracts stubbed cleanly in `KE-D0`.

## 8. Random Events (`src/game/events/`) — Full Loop in KE-D6
- Typed event catalog with trigger conditions, duration, modifiers (fuel price, demand multiplier, road closure, breakdown), and player response choices. Event ticker surface established in `KE-D0`.

## 9. Persistence (`src/game/persistence/`)
- Schema-versioned JSON serialization (`SaveSnapshotV1`) with validation and round-trip tests.
- Local storage backend via **IndexedDB** (with graceful fallback to `localStorage` if IndexedDB is unavailable in restricted contexts), supporting multiple save slots and autosave.
