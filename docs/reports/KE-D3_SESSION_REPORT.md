# Session Report — Assignment `KE-D3`: Passenger Demand, Rank Queues & Transport Simulation

| Field | Value |
| --- | --- |
| **Assignment** | `KE-D3` — Passenger Demand, Rank Queues & Transport Simulation |
| **Date** | 2026-11-25 |
| **Status** | **`ACCEPTED WITH CONDITIONS`** *(All 11 KE-D3 workstreams implemented and verified: deterministic Mulberry32 seeded PRNG, 5 distinct corridor demand profiles with directional time-of-day curves, entity-based `PassengerCohort`s, 10 directional FIFO queues with exact partial cohort splitting & patience abandonment, progressive simulation-time boarding/alighting manifests enforcing `0 <= pax <= capacity` and `diff === 0` conservation, single-charge fare revenue attribution & smoothed player fare elasticity, deterministic bounded road congestion slowdown, 1-DC 72-commuter `InstancedMesh` live crowd visualization, `KE-VD1` desktop & mobile `390×844` transport UI, Save Schema V4 with V1/V2/V3 migrations, `53/53` Vitest tests, `12/12` active Playwright browser suites across Desktop Chrome, Desktop Firefox & Mobile Chrome, `< 120` draw calls (`96` DC Dev L3 / `106` DC with active route overlay), and `11` freshly captured & visually inspected live-simulation screenshots. Remaining platform condition: physical Apple iOS Safari testing and physical hardware-GPU FPS benchmarking remain pending physical Apple/mobile devices.)* |
| **Scope Boundary Compliance** | Strictly limited to **KE-D3 Passenger Demand, Rank Queues & Transport Simulation**. `KE-D4` (staff recruitment pool, shifts, disputes) was **not** started. Stopping at the `KE-D3` Project Manager Review Gate. |

---

## 1. Assignment Objective

Transform Kombi Empire's `KE-D2` interconnected Harare road network and route management system into a **live commuter transport simulation** in which real passenger cohorts are deterministically generated from corridor- and time-of-day-specific demand, queue at CBD bays and suburban terminals, wait with finite patience (abandoning if neglected), progressively board destination-compatible kombis within strict seat capacity, travel across congested Harare road segments, progressively alight at their destination, credit single-charge fare revenue directly into vehicle/route/company finances, and board return-direction journeys back to CBD — all while maintaining `< 120` steady draw calls, strict simulation independence, `KE-VD1` visual design conformance, and backward-compatible Save Schema V4 persistence.

---

## 2. Initial State & Pre-Implementation Investigation Findings

Inspection of `docs/03_GAME_SYSTEMS.md`, `docs/09_ROADMAP.md`, `docs/16_ROAD_NETWORK_AND_ROUTE_MANAGEMENT.md`, `docs/reports/KE-D2_SESSION_REPORT.md`, and source modules (`engine.ts`, `clock.ts`, `passengers.ts`, `harareRoutes.ts`, `roadGraph.ts`, `routeManager.ts`, `finance.ts`, `serializer.ts`, `pedestrianSystem3d.ts`, `hud.ts`) revealed:
- **Reused Foundations:** `GameClock` (`1×/2×/4×`, pause, 5 time periods), `HARARE_ROAD_GRAPH` (25 nodes / 32 segments), `HARARE_ROUTES` (5 corridors with `baseFare`, `minFare`, `maxFare`, `baseDemandPerHour`, `trafficFactor`), `RouteRuntimeState` ownership & dispatch rules, `FleetVehicle` customization & derived stats, `economy/finance.ts`, `PedestrianSystem3D`, `KE-VD1` HUD, and Save Schema V3.
- **Gaps Replaced in KE-D3:**
  1. `rank.bays[i].waitingPassengers` was a raw float counter limited to 3 CBD bays (no suburban return queues, no passenger entities, no destination matching, no wait timers, no abandonment, no conservation).
  2. `tickVehicle()` fabricated `6` passengers on empty bays, jumped passengers without proper alighting transfers, skipped suburban return boarding, and credited revenue only once per loop.
  3. `route.trafficFactor` was static (no live road-segment occupancy, peak-hour ambient load, or rank saturation slowdown).
  4. Players could not adjust corridor fares within `[minFare, maxFare]`.
  5. `PedestrianSystem3D` rendered 6 static decorative bay commuters regardless of actual queue size or boarding/alighting activity.

---

## 3. Architecture Decisions

Recorded in [ADR-008_KE_D3_PASSENGER_TRANSPORT_SIMULATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-008_KE_D3_PASSENGER_TRANSPORT_SIMULATION.md) and summarized in [docs/08_ARCHITECTURE_DECISIONS.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/08_ARCHITECTURE_DECISIONS.md):
1. **Stateful `PassengerCohort` Entities (`1–4` pax) with Partial Splitting & Strict Conservation Law:** Every generated passenger is tracked across `waiting → boarding → onboard → alighting → completed | abandoned`, verified via `verifyPassengerConservation()` (`diff === 0`).
2. **Mulberry32 Seeded PRNG (`prng.ts`) + `2.0` Sim-Minute Fixed Demand Cadence:** Zero `Math.random()` in authoritative simulation; identical seeds and step sequences replay identically across `1×/2×/4×` speeds and Save V4 reload.
3. **Smoothed Corridor Fare Elasticity (`τ = 24` sim min, Clamped `[minFare, maxFare]`):** Stable, non-oscillating demand response tailored per corridor (`elasticityExponent = 0.88` Avondale to `1.45` Mbare).
4. **Deterministic Bounded Congestion (`[0.42..1.0]` Speed Multiplier):** Per-segment occupancy + time-of-day ambient Harare arterial load + corridor `trafficFactor` + rank bay saturation.
5. **1-Draw-Call `InstancedMesh` Commuter Crowds (`pedestrianSystem3d.ts`):** Up to 72 live waiting/boarding/alighting commuters across CBD bays and all 5 suburban terminals rendered in `+1` draw call total.
6. **Save Schema V4 (`serializer.ts`):** Persists `passengerState`, per-vehicle `manifest`, and extended `routeStates` with automatic V1/V2/V3 → V4 migrations.

---

## 4. Work Completed by Workstream

| Workstream | Delivered Functionality |
| --- | --- |
| **A. Passenger Demand** | Seeded PRNG (`prng.ts`), 5 distinct corridor demand profiles (`transportConfig.ts`), directional time-of-day curves (morning inbound / evening outbound / midday / night), service quality, fleet frequency, wait deterrence, fixed `2.0` sim-min generation cadence. |
| **B. Cohorts & Queues** | `PassengerCohort` entities across 10 directional queues (5 CBD outbound + 5 suburban return), strict destination matching, FIFO priority, patience timers (`34–48` sim min + rank/shelter bonuses), tracked abandonment with reputation impact. |
| **C. Boarding & Alighting** | Progressive time-based boarding (`0.52` sim min/pax scaled by rank, shelter & conductor skill) and alighting (`0.34` sim min/pax), partial cohort splitting, departure consistency guard, zero fabricated passengers, destination-filtered alighting, suburban turnaround & return-leg boarding. |
| **D. Manifest & Conservation** | Per-vehicle `VehiclePassengerManifest` (`onboardCohorts`, `boardingQueue`, `alightingQueue`, `tripRevenueEarned`, `leftBehindLastDeparture`), hard `0 <= pax <= capacity` invariant, exact `verifyPassengerConservation()` (`diff === 0`), safe queue return on reassignment/maintenance/sale. |
| **E. Fares & Revenue** | Fare locked on boarding (`fareLockedPerPax`), credited **exactly once** upon alighting completion to `company.finances.cash`, `dailyRevenue`, `lifetimeRevenue`, `vehicle.revenueToday`, `routeState.revenueToday`, and `accounting.totalFareRevenue`; half-round-trip leg fuel/wear accounting. |
| **F. Fare Elasticity** | Player-controlled corridor fare adjustments (`setRouteFare` / `adjustRouteFareByStep`, `$0.25` increments clamped to `[minFare, maxFare]`), smoothed `effectiveFare` (`τ = 24` sim min), bounded corridor elasticity `[0.24×, 1.42×]`, and willingness-to-pay boarding resistance. |
| **G. Congestion** | Deterministic `computeNetworkCongestion()` calculating per-segment (`32` segments) & per-corridor (`5` corridors) congestion indices, severity classifications (`free`/`moderate`/`heavy`/`severe`), speed multipliers (`0.42–1.0×`), and estimated vs baseline one-way travel times. |
| **H. 3D Visualization** | Live queue-driven visibility & boarding walk on the 6 skeletal CBD bay commuters + single `+1` DC `THREE.InstancedMesh` rendering up to 72 live CBD 3-column bay queues, corridor-tinted suburban terminal queues, and active door boarding/alighting motion. |
| **I. Player Interface** | `KE-VD1` updates to Routes Drawer (city transport pulse + per-corridor queue/fare/congestion), Route Inspector (live demand/queues/congestion/travel time + interactive `-$0.25`/`+$0.25` fare controls & elasticity readout), Vehicle Inspector (manifest destination breakdown, `+boarding`/`-alighting` pills, leg fare, left-behind), Rank Inspector (destination bay breakdown, avg/max wait, abandonment, rank load), Finance Ledger, and `390×844` mobile layout. |
| **J. Clock & Determinism** | Full integration with `GameClock` (`paused`, `1×`, `2×`, `4×`), zero demand/wait/revenue updates while paused, exact deterministic replay for identical seed & ticks. |
| **K. Persistence (V4)** | `SAVE_SCHEMA_VERSION = 4` (`SaveSnapshotV4`) with lossless V1, V2, and V3 migrations and verified zero-duplication reload across waiting, boarding, transit, alighting, return, and completed phases. |

---

## 5. Files Created

- [src/game/simulation/prng.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/simulation/prng.ts)
- [src/game/simulation/transportConfig.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/simulation/transportConfig.ts)
- [src/game/simulation/passengerSystem.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/simulation/passengerSystem.ts)
- [src/game/simulation/congestion.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/simulation/congestion.ts)
- [tests/unit/passengerDemandAndQueues.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/unit/passengerDemandAndQueues.test.ts)
- [tests/integration/passengerTransportLoop.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/passengerTransportLoop.test.ts)
- [tests/browser/ke_d3_transport.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_d3_transport.spec.ts)
- [docs/KE-D3_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D3_IMPLEMENTATION.md)
- [docs/architecture/ADR-008_KE_D3_PASSENGER_TRANSPORT_SIMULATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-008_KE_D3_PASSENGER_TRANSPORT_SIMULATION.md)
- [docs/reports/KE-D3_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D3_SESSION_REPORT.md)
- `docs/reports/screenshots/ke-d3/01..11` (11 freshly rendered live-simulation PNGs)

## 6. Files Modified

- `src/game/simulation/engine.ts`, `src/game/simulation/passengers.ts`
- `src/game/vehicles/types.ts`, `src/game/vehicles/catalog.ts`, `src/game/vehicles/garage.ts`
- `src/game/routes/routeManager.ts`
- `src/game/persistence/serializer.ts`, `src/game/persistence/storage.ts`
- `src/game/rendering/three/animation/pedestrianSystem3d.ts`, `src/game/rendering/three/scene/harareThreeScene.ts`
- `src/game/ui/hud.ts`, `src/main.ts`, `src/style.css`
- `tests/unit/serialization.test.ts`
- `docs/08_ARCHITECTURE_DECISIONS.md`, `docs/09_ROADMAP.md`, `CHANGELOG.md`

---

## 7. Systems Reused vs. Newly Implemented

- **Reused:** `GameClock`, `HARARE_ROAD_GRAPH`, `HARARE_ROUTES`, `pathfinding.ts`, `routeManager.ts` ownership/assignment/dispatch, `FleetVehicle` & `components.ts` derived stats, `economy/finance.ts` currency/fuel math, `ConstructionRenderer3D` unified batcher, `ModularKombiAssembler`, `PedestrianSystem3D` rigged commuter pipeline, `KE-VD1` tokens/drawers/inspectors, IndexedDB storage layer.
- **Newly Implemented:** `SeededRng`, centralized `CORRIDOR_DEMAND_PROFILES` & `TRANSPORT_SIM_CONFIG`, entity-cohort `passengerSystem.ts` (10 directional queues, FIFO splitting, progressive boarding/alighting, manifests, conservation ledger, smoothed fare elasticity), `congestion.ts`, `+1` DC instanced live commuter crowds, interactive fare-control & transport-telemetry UI, and Save Schema V4 with V1/V2/V3 migrations.

---

## 8. Gameplay Behavior Verified in Live Simulation

Live gameplay executes the full end-to-end Harare commuter loop observed in both headless integration tests and live Chromium/Firefox WebGL sessions:
1. **Demand Appears & Varies:** Quiet `22:30` night shift shows free-flow traffic and low queues (`46` pax), while `08:19` morning peak surges to `154` waiting pax across Mbare, Glen View & Avondale with heavy corridor load.
2. **Queues Grow & Wait:** Real cohorts queue in neat 3-column lines at CBD Central Rank Bays and under suburban terminal shelters, accumulating measurable average/max wait times and tracked abandonment when neglected.
3. **Progressive Boarding:** `Glen View Flyer` pulls into Bay 2 (`BOARDING AT BAY 2`, `+13 boarding`, `4 / 18` progressing cleanly over sim time) while commuters physically step from the bay queue toward the kombi door.
4. **Congested Transit:** Full kombi departs with manifest `18 → Glen View Area 8 Terminal`, slows deterministically across congested peak-hour arterials (`64.1m` vs `34.9m` free-flow baseline on Mbare at `62%` heavy load).
5. **Destination Alighting & Fare Revenue:** On arrival at Glen View Area 8, passengers progressively alight (`-18 alighting`), crediting exact locked fares once into `Today Revenue` (`+US$242.52` → `+US$370.39`) and `Company Cash` (`US$11,480.47`).
6. **Turnaround & Return Boarding:** After turnaround prep, kombi boards waiting suburban return commuters (`11 / 18`, `Manifest: 11 → Central Rank · Bay 2`) and returns along `High Glen Rd` to CBD.
7. **Player Pricing Decisions:** Clicking `+$0.25` on Mbare raises fare from `US$1.00` → `US$1.25`, smoothly adjusting demand elasticity (`Demand 80%`, targeting `72%`) and persisting across Save V4 reload.

---

## 9. Executed Verification Commands & Exact Results

### 9.1 Domain Independence Audit (`Select-String`)
```text
SIM_INDEPENDENCE_OK: 0 forbidden imports
```

### 9.2 Production Typecheck & Build (`npm run build`)
```text
> tsc --noEmit && vite build
✓ 48 modules transformed.
dist/index.html                         1.51 kB │ gzip:   0.72 kB
dist/assets/index-BqH4rV3E.css         52.12 kB │ gzip:   8.29 kB
dist/assets/index-vDqL5p-4.js         323.81 kB │ gzip:  88.35 kB │ map: 1,090.50 kB
dist/assets/three-vendor-BLHJmngy.js  624.22 kB │ gzip: 156.42 kB │ map: 2,989.94 kB
✓ built in 7.01s (Exit code 0)
```

### 9.3 Unit & Integration Tests (`npm run test` — Vitest 3.2.7)
```text
 ✓ tests/integration/routeOperations.test.ts (1 test) 591ms
 ✓ tests/integration/simulationEngine.test.ts (3 tests) 704ms
 ✓ tests/integration/passengerTransportLoop.test.ts (4 tests) 1982ms
 ✓ tests/unit/constructionAndRank.test.ts (4 tests) 204ms
 ✓ tests/unit/serialization.test.ts (5 tests) 716ms
 ✓ tests/unit/roadNetworkAndRoutes.test.ts (8 tests) 217ms
 ✓ tests/unit/vehicleCustomization.test.ts (4 tests) 42ms
 ✓ tests/unit/passengerDemandAndQueues.test.ts (5 tests) 56ms
 ✓ tests/unit/isoMath.test.ts (5 tests) 14ms
 ✓ tests/unit/vehicleAndRoute.test.ts (4 tests) 18ms
 ✓ tests/unit/clock.test.ts (5 tests) 9ms
 ✓ tests/unit/economy.test.ts (5 tests) 11ms

 Test Files  12 passed (12)
      Tests  53 passed (53)
   Duration  15.19s (Exit code 0)
```

### 9.4 Full Browser Regression Suite (`npm run test:browser` — Playwright)
All **12 active Playwright test suites PASSED** (`12` intentionally skipped Chromium-only visual capture suites on Firefox/Mobile), **`0` failures**, **`0` console errors**, **`0` page errors**, **`0` mobile horizontal overflow** (`5.3m`, Exit code `0`):

| Browser Target | Active Suites Passed | Initial Scene DC | Developed Rank L3 DC (`prototype.spec.ts`) | Worst-Case Dev Rank L3 + Active Route Overlay DC (`perf_drawcalls.spec.ts`) | Console / Page Errors | Overflow |
| --- | --- | ---: | ---: | ---: | --- | --- |
| **Desktop Chrome** | **8 / 8 PASS** (`ke_d1_vr`, `ke_d2` ×2, `ke_d3` ×2, `ke_vd1`, `perf_drawcalls`, `prototype`) | **`89` DC** (`< 120`) | **`96` DC** (`< 120`) | **`106` DC** (`< 120`) | `0` / `0` | `false` |
| **Desktop Firefox** | **2 / 2 PASS** (`perf_drawcalls`, `prototype`) | **`87–89` DC** (`< 120`) | **`96` DC** (`< 120`) | **`106` DC** (`< 120`) | `0` / `0` | `false` |
| **Mobile Chrome (`390×844` / Pixel 7)** | **2 / 2 PASS** (`perf_drawcalls`, `prototype`) + Mobile `390×844` QA in `ke_d3_transport` | **`80–87` DC** (`< 120`) | **`85` DC** (`< 120`) | **`105` DC** (`< 120`) | `0` / `0` | `false` |
| **Physical iOS Safari** | *Pending physical Apple device* | — | — | — | — | — |

---

## 10. Draw-Call Breakdown & Performance Assessment (Post-KE-D3)

Adding up to 72 live animated/waiting/boarding/alighting commuters across all 5 Harare corridors added **exactly `+1` draw call** (`HararePedestrians3D`: `14` → `15` visible meshes):
- **Desktop Chrome & Firefox (100% parity):** `89` DC initial, `96` DC Developed Rank L3 + 4 operational structures + 6 upgrades (`24` DC headroom), `106` DC worst-case with active 3D bidirectional route overlay (`14` DC headroom), `91` DC live KE-D3 evening-peak Developed Rank L3 telemetry shot.
- **Mobile Chrome:** `80–87` DC initial, `85` DC Developed Rank L3, `105` DC worst-case with active route overlay.
- **Simulation Tick Cost:** `0.5–1.5 ms` per frame in headless CI (zero frame-budget bottleneck).

---

## 11. Save Schema V4 Migration Verification

Verified via `tests/unit/serialization.test.ts`, `tests/integration/passengerTransportLoop.test.ts`, and `tests/browser/ke_d3_transport.spec.ts`:
- **V1 → V4 Migration:** Restores legacy `KE-D0` rank/fleet/cash, creates 5 `routeStates` & 10 queues, hydrates legacy onboard counts into real cohorts (`schemaVersion: 4`, `conservation.valid === true`).
- **V2 → V4 Migration:** Preserves `KE-D1` modular components, structures & Rank L2/L3 upgrades while hydrating route states and passenger simulation cleanly.
- **V3 → V4 Migration:** Preserves `KE-D2` acquired corridors & directional vehicle states while initializing deterministic `passengerState` and valid vehicle manifests (`conservation.valid === true`).
- **V4 Multi-Phase Zero-Duplication Reload:** Verified across waiting, active boarding, onboard transit, alighting/turnaround, return journey, and completed revenue — exact match on `accounting`, `cash`, custom `currentFare`, and `conservation.diff === 0`.

---

## 12. Fresh Live-Simulation Visual Evidence Inventory (`docs/reports/screenshots/ke-d3/`)

All 11 screenshots were freshly captured from live simulation states and visually inspected:

| # | Live Simulation Evidence | Screenshot |
| --- | --- | --- |
| 1 | Quiet night period (`22:30`, low demand, Free Flow traffic) | [01_quiet_night_period.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/01_quiet_night_period.png) |
| 2 | Busy morning peak (`08:19`, `154` waiting pax, 3-column bay queues inside rank apron, Heavy corridors) | [02_busy_morning_peak_period.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/02_busy_morning_peak_period.png) |
| 3 | Growing Central Rank queue & Rank Inspector (`41` pax waiting, avg/max wait) | [03_growing_rank_queue.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/03_growing_rank_queue.png) |
| 4 | Active boarding transfer at Bay 2 (`BOARDING AT BAY 2`, `+13 boarding`, `4 / 18`, live door boarding) | [04_active_boarding_transfer.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/04_active_boarding_transfer.png) |
| 5 | Full kombi departure (`18 / 18`, `Manifest: 18 → Glen View Area 8 Terminal`) | [05_full_kombi_departure.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/05_full_kombi_departure.png) |
| 6 | Destination arrival & progressive alighting (`ALIGHTING & TURNAROUND`, `-18 alighting`, return commuters at shelter) | [06_destination_arrival_alighting.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/06_destination_arrival_alighting.png) |
| 7 | Return journey with suburban passengers (`RETURN → CBD`, `11 / 18`, `Manifest: 11 → Central Rank · Bay 2`, `+US$51.90` rev) | [07_return_journey_with_passengers.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/07_return_journey_with_passengers.png) |
| 8 | Evening peak congestion & interactive fare elasticity (`Heavy 62%`, `64.1m vs 34.9m`, `US$1.25` fare, `Demand 80%`) | [08_corridor_congestion_and_pricing.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/08_corridor_congestion_and_pricing.png) |
| 9 | Daily Operating Ledger (`Intraday Net +US$343.07`, `Fare Revenue +US$370.39`, `Completed Journeys 166 pax`) | [09_revenue_and_cashflow_ledger.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/09_revenue_and_cashflow_ledger.png) |
| 10 | Mobile (`390×844`) passenger & route management UI (`overflow=false`) | [10_mobile_passenger_route_ui.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/10_mobile_passenger_route_ui.png) |
| 11 | Developed Rank L3 + 4 operational structures + KE-D3 live crowds + WebGL Telemetry (`93 DC < 120 PASS`, `Reputation 67`) | [11_developed_rank_l3_ke_d3_perf.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d3/11_developed_rank_l3_ke_d3_perf.png) |

---

## 13. Known Limitations & Outstanding Items

1. **Physical Apple iOS Mobile Safari Verification:** Untestable on this Windows host; logged as an ongoing platform verification condition (`390×844` Mobile Chrome verified with `0` errors and `0` horizontal overflow).
2. **Hardware-GPU Real-Device FPS:** Headless CI Playwright executes software WebGL (`6–35 FPS`); physical hardware-GPU benchmarking remains scheduled for device QA (`KE-D9`).
3. **Single-Kombi Starter Demand Pressure:** During peak rush hour with only 1 starter kombi per corridor, queues naturally exceed single-kombi capacity (`15–19` pax), prompting the player to buy additional kombis, upgrade the rank, or raise fares — intended tycoon pressure, further balanced in `KE-D5`/`KE-D9`.
4. **Deferred to Later Milestones:** Staff hiring/shifts/disputes (`KE-D4`), full financial loans/settlement modal (`KE-D5`), and AI competitors/random events (`KE-D6`) remain cleanly deferred.

---

## 14. Git Commits & Final Acceptance Recommendation

Changes are committed cleanly on `main` in logical, independently reviewable units (listed in the final handover summary).

- **Final Recommendation:** **`ACCEPTED WITH CONDITIONS`** *(Condition: physical Apple iOS Safari & hardware-GPU device benchmarking remain pending physical Apple/mobile hardware).*
- **Review Gate:** Stopping cleanly at the **`KE-D3` Project Manager Review Gate**. **`KE-D4` will not begin until explicitly authorized.**
