# Kombi Empire — Open-World Driving Transformation & Blender Visual Overhaul Report (`ADR-013`)

**Date:** 2026-11-26  
**Status:** **FOUNDATION IMPLEMENTED & VERIFIED (`ACCEPTED WITH NEXT-PHASE ROADMAP`)**  
**Architecture Decision:** `ADR-013` (`docs/08_ARCHITECTURE_DECISIONS.md` & `docs/25_OPEN_WORLD_DRIVING_ARCHITECTURE.md`)

---

## 1. Repository Audit, License Verification & Salvage Decisions

Every candidate driving repository was audited directly via GitHub API, file trees, `package.json`, and `LICENSE` files (zero assumptions from README claims):

| Repository | Verified License | Salvage Verdict | Evidence / Reason |
| --- | --- | --- | --- |
| `07prajwal2000/terrain-editor` | **NONE** | **Legally Blocked** | No `LICENSE`, empty `package.json` license; concepts studied only. |
| `YigitSalihEmecen/ToTheHorizon` | **NONE** | **Legally Blocked** | No `LICENSE`; chunk streaming concepts noted only. |
| `Vasiwe98/drive-sim` | **NONE** | **Legally Blocked** | No `LICENSE`, empty `package.json` license; zero code copied. |
| `ClubAvis/Bus-Simulator` | **NONE** | **Legally Blocked** | No `LICENSE`; modular layout studied only. |
| `seancope357/apex-drive` | **NONE** | **Rejected** | Unlicensed + React Three Fiber mismatch. |
| `webgl-games/opencity` | **MIT** | **Rejected for Migration** | Godot/GDScript — keeps existing TypeScript/Three.js/PostgreSQL web stack intact. |
| `appleweiping/overdrive-city` | **MIT** (verified `LICENSE`) | **Selectively Adapted** | Adapted forward/lateral velocity slip (`exp(-grip * dt)`) & forward traffic collision probe into pure-TS `vehiclePhysics.ts` & `openWorldTraffic.ts`; rejected primitive `BoxGeometry` cars/buildings. |
| `icurtis1/raycast-vehicle` | **MIT** (verified `LICENSE`) | **Conceptual Reference** | Avoided `cannon-es` kerb-snag/flip pitfalls in favor of deterministic pure-TS 4-wheel suspension physics. |
| `lianeheidemann/mini-driving-simulator-3d` | **MIT** (verified `LICENSE`) | **Selectively Adapted** | Adapted Standard Gamepad API deadzone, non-linear steering curve & edge detection into `drivingInput.ts`. |

---

## 2. Blender 4.5 First-Class Asset Production & Visual QA

All previously rejected primitive box civilian cars are **permanently removed** from both Management Mode and Open-World Driving Mode. Twelve new assets were authored in **Blender 4.5.10 LTS** using organized collections (`Vehicle_Body`, `Vehicle_Glass`, `Vehicle_Trim`, `Vehicle_Lights`, `Vehicle_Wheels`; `Building_Structure`, `Building_Windows`, `Building_Roof`, `Building_Details`, `Site_Perimeter`), saved as editable `.blend` files, exported as game-ready `.glb`, and **visually inspected via Blender EEVEE studio renders before and after iterative fixes**:

- **4 Sculpted Zimbabwean Civilian Vehicles (`build_civilian_vehicles.py`):**
  - `civ_honda_fit.glb` (1,728 tris), `civ_corolla_sedan.glb` (1,724 tris), `civ_hilux_bakkie.glb` (2,188 tris), `civ_isuzu_truck.glb` (1,860 tris) — refined after first Blender QA pass caught recessed interior glass meshes and a blocky Hilux bullbar; re-exported with flush dark tinted windshields/windows, painted roof caps, chrome grilles, tubular Hilux nudge bar & roll-bar, mirrors, alloy rims & Zimbabwean yellow plates.
- **5 District-Specific Harare Architectural Families (`build_open_world_harare_assets.py`):**
  - `bldg_cbd_tower.glb` (6,584 tris), `bldg_high_density_house.glb` (856 tris — roof ridge seam refined after Blender QA pass), `bldg_suburban_villa.glb` (928 tris), `bldg_southerton_warehouse.glb` (672 tris), `bldg_fuel_station.glb` (1,308 tris).
- **3 Harare Road Infrastructure Assets:**
  - `prop_traffic_light.glb` (928 tris — Southern African black/white striped traffic robot), `prop_zrp_checkpoint.glb` (760 tris), `prop_bus_stop_shelter.glb` (316 tris).
- **Blender QA Studio Sheets:** `docs/reports/screenshots/open-world/blender/qa_civilian_vehicles.png`, `qa_harare_buildings.png`, `qa_road_infrastructure.png`.

---

## 3. What Was Implemented & Preserved

- **Preserved 100% of Existing D0–D26 Systems:** All 3 approved Blender Toyota HiAce models (`old_hiace`, `standard_hiace`, `newer_hiace`), 3D garage studio, dealership, fleet ownership, passenger demand/conservation, financial ledger, loans, staff/payroll, VID/ZRP compliance, 5 active rival operators, Harare operating chaos, HCOA politics, 8 story characters, self-hosted PostgreSQL cloud saves, auth & welcome page remain intact.
- **Physical Vehicle Driving (`src/game/driving/vehiclePhysics.ts`, `drivingInput.ts`):**
  - Pure-TS fixed-timestep (`1/60s`) physics with distinct handling/mass/torque/braking/fuel profiles for all 5 vehicle classes (`old_hiace`, `standard_hiace`, `newer_hiace`, `nissan_caravan`, `coaster_bus`), passenger payload mass (`70 kg × pax`), 5-speed transmission + Reverse + RPM, speed-sensitive Ackermann steering, handbrake lateral slip, 4-wheel suspension pitch/roll/bounce, rain friction reduction, pothole & collision condition wear, road recovery (`R`), keyboard + Standard Gamepad API + responsive mobile touch controls.
- **Geographically Authentic Open-World Greater Harare (`src/game/world/harareOpenWorldMap.ts`, `harareDrivingScene.ts`):**
  - `~6.0 km × 5.2 km` (1:4 GPS-projected) navigable Harare road network covering all **16 real districts** at authentic compass bearings and scaled separations (Harare CBD grid: Samora Machel, Jason Moyo, Robert Mugabe, Julius Nyerere, Chinhoyi, 2nd St, 4th St; Simon Mazorodze Rd → Mbare/Southerton/Highfield/Glen View/Budiriro; Seke Highway → Chitungwiza; Bulawayo Rd → Warren Park/Kuwadzana/Dzivarasekwa; Lomagundi Rd → Westgate; Second St Ext & Borrowdale Rd → Avondale/Mount Pleasant/Borrowdale; Mutare Rd → Mabvuku/Tafara).
  - Merged 6-DC PBR asphalt road ribbons, raised concrete kerbs & pavements, yellow shoulder lines, white dashed dividers, roundabout islands, 3D potholes, `280 m × 280 m` spatial chunk streaming, dynamic Harare day/night sky & kombi spotlights, rain weather, 8-DC GPU-instanced Blender civilian traffic (32 open-world cars), and 4 cameras (**Chase, Far Chase, Hood, Zimbabwean Right-Hand-Drive Cockpit**).
- **Single-Source-of-Truth Business Integration (`src/game/driving/drivingSession.ts`, `engine.ts`):**
  - Driving controls the exact real `FleetVehicle` inside `SimulationEngine` while all other owned kombis keep operating autonomously in the background. Fuel burn, pothole/collision damage, passenger boarding/alighting, fare revenue, fuel station refills, workshop repairs, ZRP/VID checkpoint checks, and driving contracts post directly to the real company ledger and vehicle history.
- **12-Month / 4-Season Campaign & Save Schema V12 (`story/chapters.ts`, `persistence/serializer.ts`):**
  - Extended campaign from 6 to **12 monthly chapters across 4 Seasons** (*The Hustle* M1–3, *The Empire* M4–6, *The City* M7–9, *The Legacy* M10–12 with **5 Strategic Endings** & Endless Sandbox) and upgraded persistence losslessly to **`SAVE_SCHEMA_VERSION = 12`** (`V1..V11 → V12`).

---

## 4. Executed Tests, Performance & Visual Verification Evidence

| Verification Suite | Command | Result |
| --- | --- | --- |
| **TypeScript & Production Build** | `npm run build` | **PASS** (`0` errors across frontend + `dist-server/`) |
| **Unit & Integration Tests** | `npm run test` | **33 / 33 files · 123 / 123 tests PASS** (including `openWorldDriving.test.ts` & 12-chapter `storyEngine.test.ts`) |
| **Pure-TS Simulation Purity Audit** | Static scan across all 45 domain files | **0 renderer/DOM/storage leaks** |
| **Draw-Call Performance Gate** | `tests/browser/perf_drawcalls.spec.ts` (Chromium) | **PASS** — Initial **`97 DC`**, Developed Rank L3 + 4 Structures + Route Overlay + 12 Sculpted Blender Civilian Cars **`114 DC`** (`HarareAmbientTraffic3D = 8 DC`, strictly `< 120 DC`) |
| **Open-World Driving Visual QA** | `tests/browser/open_world_driving_qa.spec.ts` (Chromium) | **PASS (1/1)** — Management ↔ Driving switch, >22m physical movement, fuel burn, Chase + Cockpit + Night Headlights + Mobile Touch (`390×844`, `0` overflow), `0` console errors |
| **Welcome & Launch Regression** | `tests/browser/welcome_and_launch.spec.ts` (Chromium) | **PASS (1/1)** |

### Verified In-Game Screenshots
- `docs/reports/screenshots/open-world/game/00_management_blender_traffic.png` — Management Mode with sculpted Blender Corolla/Hilux/Isuzu traffic & topbar `Drive` button
- `docs/reports/screenshots/open-world/game/01_driving_cbd_chase.png` — Open-World Harare CBD Chase Camera, GPS radar, speedometer, contextual Rank boarding prompt & oncoming sculpted Hilux
- `docs/reports/screenshots/open-world/game/02_driving_cockpit.png` — Right-hand-drive HiAce cockpit camera with wing mirror, windshield & `MBARE - CBD` destination board
- `docs/reports/screenshots/open-world/game/03_driving_night_headlights.png` — Nighttime Harare CBD driving with active headlights
- `docs/reports/screenshots/open-world/game/04_driving_mobile_touch.png` — Mobile (`390×844`) compact bottom telemetry strip & touch steering/pedals

---

## 5. Honest Remaining Blockers & Next Iteration Opportunities
1. **Live Overpass OSM Micro-Streets:** Public Overpass mirrors returned transient 502/504 timeouts during this session, so the 16-district Harare road network uses real GPS-anchored Harare arterial & CBD coordinates (`gpsToHarareMeters`). Future passes can enrich residential cul-de-sacs and side-street curves via a local OSM `.pbf` extract.
2. **Additional High-Craft Interior & District Landmarks:** While the right-hand-drive cockpit looks cleanly out over the HiAce dash and destination board, a dedicated animated steering wheel + side-mirror render-to-texture pass and landmark Blender hero monuments (e.g., Harare Kopje, National Heroes Acre arch, Sam Levy's clocktower, Mbare Musika steel arch) are natural next visual polish targets.
3. **Public Deployment Held as Instructed:** Per your directive (*"The current public deployment plan stays on hold. We build the game we actually want first."*), this Open-World Driving transformation is committed locally on `main` and has **not** been pushed over the live `timire.co.zw` deployment yet.
