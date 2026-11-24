# 03 — Game Systems Specification

This document specifies the modular simulation systems and their boundaries. All systems live in pure TypeScript under `src/game/` with zero rendering dependencies.

## 1. Time & Simulation Clock (`src/game/simulation/clock.ts`)
- Deterministic fixed-step simulation accumulator (`deltaSimMinutes`).
- Supports `paused: boolean`, `speedMultiplier: 1 | 2 | 4`, `day: number`, `minuteOfDay: number` (`0..1439`).
- Emits structured day-rollover and peak-period signals (`morning_peak`, `midday`, `evening_peak`, `night`).

## 2. Vehicle Garage, Modular Customization & Fleet (`src/game/vehicles/`)
- **Catalog Archetypes:** Three distinct Blender-modeled Southern African Toyota HiAce generations live in `KE-D1`: `old_hiace` (1998 H100 High-Roof), `standard_hiace` (2007 H200 Siyaya / Commuter), and `newer_hiace` (2018+ H200 Facelift Quantum Executive), plus `nissan_caravan` and `coaster_bus` reserved in data schema for post-KE-01 expansion.
- **Modular Component System (`src/game/vehicles/components.ts`):** 27 data-driven upgrades across 9 slots (`engine`, `suspension`, `wheels`, `front_bumper`, `headlights`, `roof`, `interior`, `windows`, `sound`) plus 6 `PAINT_LIVERY_PRESETS`. Compatibility is enforced per archetype, owned parts re-equip for `$0`, and derived performance (`capacity`, `speedTilesPerSimMin`, `reliability`, `comfort`, `fuelConsumptionLPerKm`, `wearMultiplier`, `revenueMultiplier`) recalculates purely from installed parts. See `docs/12_VEHICLE_CUSTOMIZATION.md`.
- **Garage Transactions (`src/game/vehicles/garage.ts`):** Pure purchase, resale, component installation, respray, refueling, and condition repair functions (incorporating the `-25%` to `-40%` Maintenance Workshop repair discount).
- **Real 3D Visual Synchronization:** Every wheel, roof rack, front bumper guard, headlight/DRL, window tint, interior seat material, and paint livery change updates both the live Harare city kombi and the interactive 3D Vehicle Inspection Studio via `assembleModularKombi3D()`.

## 2B. World Construction & Central Rank Development (`src/game/construction/`)
- **Central Rank Progression (`RANK_LEVEL_SPECS`):** Players physically upgrade Mbare–CBD Central Rank from **Level 1 (Basic Informal Rank, 42 pax cap, 1.00× boarding)** → **Level 2 (Established Covered Rank, `$1,200`, 72 pax cap, 1.35× boarding)** → **Level 3 (Major Harare Terminal, `$2,800`, 108 pax cap, 1.75× boarding)**, dynamically swapping the landmark 3D model in real time.
- **Buildable Structures (`STRUCTURE_CATALOG` & `src/game/construction/manager.ts`):** 7 player-buildable Harare structures (`passenger_shelter`, `maintenance_workshop`, `commuter_kiosk`, `dispatch_office`, `security_gate`, `parking_bay`, `jacaranda_planter`) with rotated tile footprints (`0°/90°/180°/270°`), road/building/rank/overlap collision validation, `under_construction` → `operational` build timers, upgrade levels, and demolish salvage refunds. See `docs/13_WORLD_CONSTRUCTION_SYSTEM.md` and `docs/14_STRUCTURE_CATALOG.md`.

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
- Schema-versioned JSON serialization (**`SaveSnapshotV2`**, `SAVE_SCHEMA_VERSION = 2`) preserving fleet modular components, owned parts, liveries, Central Rank progression level, and placed structures, with automatic backward-compatible **V1 → V2 migration** and full Vitest round-trip tests.
- Local storage backend via **IndexedDB** (with graceful fallback to `localStorage` if IndexedDB is unavailable in restricted contexts), supporting multiple save slots and autosave.
