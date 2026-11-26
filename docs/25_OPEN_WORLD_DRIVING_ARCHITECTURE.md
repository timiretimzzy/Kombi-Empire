# 25 — Open-World Driving Architecture, Salvage Matrix & Blender Art Direction

**Status:** APPROVED FOR IMPLEMENTATION (ADR-013)  
**Scope:** Transforms Kombi Empire into *Transport Tycoon × Open-World Harare Driving Simulator* while preserving 100% of existing D0–D26 business simulation systems, cloud infrastructure, and approved Toyota HiAce Blender models.

---

## 1. Candidate Repository License & Technical Salvage Matrix

Every candidate repository was inspected directly via GitHub API, file tree, `package.json`, and `LICENSE` inspection (zero assumptions from README claims).

| Repository | Verified License | Stack | Technical Strengths Observed | Salvage Decision |
| --- | --- | --- | --- | --- |
| `07prajwal2000/terrain-editor` | **NONE** (no `LICENSE`, empty `package.json`) | Three.js + Rapier | Road/junction metadata JSON schema (`roads.json`, `markers.json`), garage profiles | **LEGALLY BLOCKED** — Concepts studied only; zero code copied. |
| `YigitSalihEmecen/ToTheHorizon` | **NONE** | Three.js | Chunked streaming (`chunks.js`), biome/road structure | **LEGALLY BLOCKED** — Concepts studied only; zero code copied. |
| `Vasiwe98/drive-sim` | **NONE** (no `LICENSE`, empty `package.json`) | Three.js + `cannon-es` | Raycast wheel controller & camera switching | **LEGALLY BLOCKED** — Concepts studied only; zero code copied. |
| `ClubAvis/Bus-Simulator` | **NONE** | Vanilla JS | Clean module separation (`physics`, `traffic`, `weather`, `savegame`) | **LEGALLY BLOCKED** — Architecture pattern noted; zero code copied. |
| `seancope357/apex-drive` | **NONE** | React Three Fiber + Rapier | Telemetry helpers | **REJECTED** — Unlicensed + React stack mismatch. |
| `webgl-games/opencity` | **MIT** | Godot / GDScript | Open-world city design reference | **REJECTED FOR ENGINE MIGRATION** — Keeps browser/Three.js platform intact. |
| `appleweiping/overdrive-city` | **MIT** (verified `LICENSE`) | Vanilla Three.js | Clean forward/lateral velocity slip (`exp(-grip * dt)`), handbrake drift, AI traffic lane steering & forward collision probe (`src/vehicle.js`, `src/traffic.js`) | **SELECTIVELY ADAPTED (MIT)** — Adapted lateral-slip & traffic collision-probe math into pure-TS physics & Harare traffic AI (rejected its `BoxGeometry` cars/buildings). |
| `icurtis1/raycast-vehicle` | **MIT** (verified `LICENSE`) | Vanilla Three.js + `cannon-es` | Suspension tuning parameters & wall-slide assist | **CONCEPTUAL REFERENCE (MIT)** — Avoided `cannon-es` box-snag edge cases in favor of dedicated deterministic fixed-timestep 4-wheel suspension physics. |
| `lianeheidemann/mini-driving-simulator-3d` | **MIT** (verified `LICENSE`) | Vanilla Three.js | Standard Gamepad API polling, deadzone, curved analog steering & button edge detection (`src/controls/gamepad-input.js`) | **SELECTIVELY ADAPTED (MIT)** — Adapted gamepad polling/deadzone curve into `src/game/driving/drivingInput.ts`. |

### System-by-System Salvage Matrix

| Subsystem | Existing Kombi Empire | Candidate / Source | Final Decision | Rationale |
| --- | --- | --- | --- | --- |
| **Vehicle Physics** | Waypoint spline interpolation only | MIT lateral-slip (`overdrive-city`) + custom fixed-timestep 4-wheel suspension & 5-speed drivetrain | **BUILD PURE-TS (`src/game/driving/vehiclePhysics.ts`)** | Zero DOM/Three imports (`AGENTS.md` Rule #3), Vitest-testable, ETS2-grade predictable handling without kerb-flip bugs, class-specific mass/torque/braking for H100/H200/Quantum. |
| **Hero Fleet Models** | 3 Blender 4.5 Toyota HiAce GLBs + modular wheels/racks/bumpers | Existing approved GLBs | **PRESERVE 100%** | Approved automotive proportions, sockets, clearcoat PBR & interior seats. |
| **Civilian Traffic Models** | 2-DC `BoxGeometry` cubes (`ambientTraffic3d.ts`) | **REJECTED** | **REPLACE WITH BLENDER 4.5 GLBs** | Author 4 genuine Zimbabwean civilian vehicles in Blender 4.5 (`civ_honda_fit`, `civ_corolla_sedan`, `civ_hilux_bakkie`, `civ_isuzu_truck`) with proper silhouettes, wheel arches, glass, mirrors, grilles, lights, and PBR materials. |
| **World & Road Network** | `20×20` inner CBD tile diorama + off-screen text highway | Real Harare GPS/OSM road corridors + chunked 3D streaming | **EXPAND TO DUAL-MODE OPEN-WORLD HARARE** | Keep existing CBD Management diorama intact while adding a full `~6.0 km × 5.2 km` geographically authentic Greater Harare open-world road network covering all 16 districts with true road ribbons, kerbs, pavements, lane markings, roundabouts, robots, potholes & chunk streaming. |
| **Cameras & Controls** | Isometric ortho camera only | MIT gamepad (`mini-driving-simulator-3d`) + custom chase/cockpit/hood/orbit rig + mobile pedals | **ADD DRIVING CAMERA & INPUT RIG** | Seamless Management ↔ Driving mode switch (`[D]` / HUD button). |
| **Business Simulation** | 41 pure-TS domain modules, 119 Vitest tests, Save V11, PostgreSQL cloud saves | Existing engine | **PRESERVE 100% & INTEGRATE SINGLE SOURCE OF TRUTH** | Driving directly operates on the real `FleetVehicle`, burning real fuel, accruing real damage, boarding real passengers, and booking real fares into `FinancialLedger`. |

---

## 2. Preservation & Single-Source-of-Truth Integration Map

Every existing D0–D26 subsystem remains intact and binds directly to Driving Mode:
- **Fleet & Garage (`vehicles/`, `modularKombiAssembler.ts`):** Entering Driving Mode mounts your exact selected `FleetVehicle` with its real generation (`old_hiace`, `standard_hiace`, `newer_hiace`), paint livery, wheel/roof/bumper upgrades, condition, fuel, mileage, and route.
- **Economy & Ledger (`economy/ledger.ts`, `economy/finance.ts`):** Every passenger boarded/alighted while driving posts directly to `SimulationEngine` (`recordDrivingFareRevenue`, `recordDrivingFuelExpense`, `recordDrivingRepairExpense`, `recordDrivingCompliancePenalty`), keeping cash and daily P&L 100% reconciled.
- **Passengers (`simulation/passengerSystem.ts`):** Stopping at CBD Rank Bays or Suburban Terminus Pickup Zones loads/unloads real passengers against the active route's commuter demand with conservation preserved.
- **Compliance & Enforcement (`compliance/complianceEngine.ts`):** Driving through ZRP/VID roadside checkpoints evaluates the actual vehicle's VID COF, ZINARA, PSV insurance, and driver credentials + live speed.
- **Harare Operating Chaos (`operations/zimbabweChaosEngine.ts`):** Rain weather lowers tyre grip (`frictionMultiplier`) and activates wipers/headlights; district pothole density spawns physical 3D potholes that trigger suspension jolts and condition wear if hit at speed.
- **Background Fleet:** While you personally drive one kombi, all other owned kombis continue running autonomously in `SimulationEngine`.
- **Campaign & Progression (`story/`, `progression/`):** Extended from 6 months to a **4-Season, 12-Month Harare Campaign** (Months 1–3 *The Hustle*, Months 4–6 *The Empire*, Months 7–9 *The City*, Months 10–12 *The Legacy* with 5 endings & endless sandbox) plus optional **Driving Contracts** (Route Recon, Executive Charter, Emergency Cover, Vehicle Test Drive).
- **Persistence (`persistence/serializer.ts`):** Upgraded cleanly to **`SAVE_SCHEMA_VERSION = 12`** with lossless `V1..V11 → V12` migration.

---

## 3. Blender 4.5 Visual Art Direction & Asset Standards

- **Palette & Atmosphere:** Authentic Harare highveld daylight (`Warm Ivory #F1E8D7`, `Red-Terracotta Brick #A95637`, `Sunlit Asphalt #3A3F45`, `Transport Amber #E9A13B`, `Jacaranda Blossom #8B65C7`, `Savannah Acacia #4B7A47`, `Golden Dusk / Night Sodium Lamps`).
- **Blender Scene Organization:** Every `.blend` file uses named collections (`Asset_Body`, `Asset_Trim`, `Asset_Glass`, `Asset_Lights`, `Asset_Wheels`), zero `Cube.001` / `Mesh.032` leftovers, metric scale (`1 unit = 1m`), `+Y` forward in Blender (`+Z` forward after glTF export), ground pivot `Z = 0`, applied scale transforms, clean smooth-by-angle normals, and shared PBR material naming.
- **Mandatory Visual QA:** Every new Blender vehicle, building family, and road asset is rendered from Front 3/4, Side, and Rear angles inside Blender 4.5 (`docs/reports/screenshots/open-world/blender/`) AND inspected live in Chromium gameplay screenshots (`docs/reports/screenshots/open-world/game/`) across Desktop Daytime, Nighttime, Cockpit/Chase cams, Districts, and Mobile Viewport.
