# Session Report — Assignment `KE-D2`: Road Network & Route Management (*"The Roads of Harare"*)

| Field | Value |
| --- | --- |
| **Assignment** | `KE-D2` — Road Network & Route Management (*The Roads of Harare*) — **PM Review Corrections & Closure** |
| **Date** | 2026-11-25 |
| **Status** | **`ACCEPTED WITH CONDITIONS`** *(Original `131` DC Developed Rank L3 overrun fully diagnosed, proven across browsers, and legitimately resolved via ADR-007 batching/consolidation to **`95` steady DC** at Developed Rank L3 and **`105` steady DC** with active 3D bidirectional route overlay on both Desktop Chrome & Desktop Firefox — `100%` cross-browser parity — and **`82` / `96` DC** on Mobile Chrome, all strictly `< 120` with hard Playwright assertions. All 5 Harare corridors, 25-node/32-segment road graph, deterministic BFS & weighted Dijkstra pathfinding, intersection turn fillets & deceleration, bidirectional destination turnaround & return journeys, commercial route acquisition, fleet assignment & dispatch, toggleable 3D corridor overlay, `KE-VD1` desktop & mobile Routes UI, Save Schema V3 with V1/V2 migration, `43/43` Vitest tests, `10/10` active Playwright suites, and `14` freshly captured & visually verified live browser screenshots are passing with `0` console/page errors. Remaining condition: physical Apple iOS Safari cannot be directly tested on this Windows host, and headless Playwright runs software WebGL.)* |
| **Scope Boundary Compliance** | Strictly limited to **Road Network & Route Management** and **KE-D2 PM Review performance/verification closure**. `KE-D3` systems (full passenger demand curves, rank queue dynamics, animated boarding/alighting, fare elasticity, congestion feedback) were **not** started. Stopping at the `KE-D2` Project Manager Review Gate. |

---

## 1. Executive Summary

`KE-D2` transforms Kombi Empire's Harare city into an **interconnected, five-corridor commuter transport network** backed by a single validated road graph (`HARARE_ROAD_GRAPH`), deterministic pathfinding, commercial route acquisition, fleet-to-route assignment, bidirectional vehicle dispatch & turnaround, a toggleable 3D route visualization layer, and a `KE-VD1`-compliant Routes management interface.

Following the Project Manager's review of the initial `KE-D2` submission, this corrective closure pass investigated and resolved the **`131` draw-call overrun** recorded on Desktop Chrome at Developed Rank L3 (and the **`131` vs `110`** Chrome-vs-Firefox discrepancy), implemented legitimate zero-visual-loss rendering optimizations (**ADR-007**), enforced identical cross-browser Developed Rank L3 `< 120` draw-call assertions across Desktop Chrome, Desktop Firefox, and Mobile Chrome, re-ran all build/unit/integration/browser regression suites, and captured and visually inspected a fresh 14-shot verification package.

---

## 2. Project Manager Review Defect Investigation (`131` DC Overrun & Chrome vs Firefox Discrepancy)

### 2.1 How Draw Calls Are Counted
- `window.__KOMBI_PERF__.drawCalls` reads Three.js `renderer.info.render.calls` immediately after `HarareThreeScene.renderFrame()` executes `this.renderer.render(this.scene, this.cameraController.camera)`.
- Because `HarareThreeScene` uses a throttled directional shadow map (`shadowMap.autoUpdate = false`, refreshed on-demand on scene changes or every `0.42s` while unpaused), `HarareThreeScene` now explicitly tracks both:
  - **`steadyDrawCalls`**: `renderer.info.render.calls` on standard color-pass frames (`shadowMap.needsUpdate === false`, ~96% of frames).
  - **`shadowPassDrawCalls`**: `renderer.info.render.calls` on throttled shadow-refresh frames (`color pass + shadow depth pass`).
- `HarareThreeScene.getRenderDiagnostics()` inspects exact visible `THREE.Mesh` / `InstancedMesh` / `SkinnedMesh` and shadow-caster counts per top-level scene group on the exact same camera, viewport, and simulation frame.

### 2.2 Reproducible Root Cause of the `131` (Chrome) vs `110` (Firefox) Discrepancy
Running the **exact same** Developed Rank L3 scene (Rank L3 + 4 operational structures + 6 kombi upgrades + active 3D route overlay, same camera `(3.5, 2.0, 2.0, zoom=0.55)`) via `tests/browser/perf_drawcalls.spec.ts` **before** optimization proved:

| Pre-Optimization Diagnostic State | Desktop Chrome | Desktop Firefox | Mobile Chrome (`390×844`) |
| --- | ---: | ---: | ---: |
| **Initial Scene** (Rank L1, 3 stock kombis, no overlay) | `107` steady DC (`151` shadow) · `98` geos | `107` steady DC (`151` shadow) · `98` geos | `104` steady DC (`148` shadow) · `95` geos |
| **Identical Developed Rank L3** + 4 Operational Structures + 6 Upgrades + Active Route Overlay | **`143` steady DC** (`209` shadow) · `137` geos | **`143` steady DC** (`209` shadow) · `137` geos | **`128` steady DC** (`194` shadow) · `137` geos |

**Two independent causes were proven:**
1. **Why Chrome (`131`) differed from Firefox (`110`) in the prior report — Test-Path Asymmetry (NOT a WebGL engine difference):**
   - When given the exact same scene, **Chrome and Firefox produced identical draw calls (`143` vs `143`), triangles (`152,997` vs `152,997`), geometries (`137` vs `137`), and textures (`60` vs `60`)**.
   - In the prior `tests/browser/prototype.spec.ts`, only `chromium` executed the `isDesktopShots` branch (installing all 6 upgrades on `kombi-2` including roof expedition rack & offroad bumper guard, building all 4 structures to operational state, and upgrading Central Rank L1 → L2 → L3 → **`131` DC** without route overlay, `119` geos).
   - `firefox` and `mobile-viewport-chrome` executed a shorter `else` branch (wheel-only swap, Rank L1 → L2 only, and 1 uncompleted `commuter_kiosk` construction site → **`110` DC** on Firefox, `99` geos; **`93` DC** on Mobile Chrome due to narrower portrait frustum culling).
2. **Why Developed Rank L3 genuinely breached `< 120` DC — Per-Entity & Per-Slot Draw-Call Fragmentation:**
   Pre-optimization per-group breakdown (`136` visible meshes → `143` steady DC, `66` shadow casters):
   - **`PlayerStructures3D` (`19` meshes / `18` shadow casters) + `DynamicCentralRank3D` (`7` meshes / `7` shadow casters) = `26` meshes (`25` shadow casters):** `ConstructionRenderer3D` invoked `buildBatchedStaticEnvironment()` separately for the Central Rank and separately for each individual placed structure (`4–5` meshes per structure).
   - **`ModularKombi_kombi-1` (`17`), `kombi-2` (`20`), `kombi-3` (`16`) = `53` meshes (`10` shadow casters):** Each kombi emitted separate meshes for `PrimaryPaint`, `StripePaint`, `AccentTrim`, `SeatFabric`, `SeatAccent`, `DRL`, `staticEmissive`, plus `+4` extra meshes whenever roof racks and front bumper guards were installed.
   - **`HarareSliceEnvironment3D` (`24` meshes):** Untextured translucent glass fell through to per-material buckets instead of a unified glass bucket.
   - **`HarareRouteOverlay3D` (`8` meshes):** Outbound and return directional chevrons emitted two separate `InstancedMesh`es despite sharing identical `#FAF5EA` arrow geometry and material.

---

## 3. Legitimate Rendering Optimizations Implemented (ADR-007)

All optimizations preserve **100% of visual quality**, directional shadows, all 4 operational structures, Rank L3 architecture, active route corridor overlays, and the frozen `KE-D1-VR` HiAce vehicles:

1. **Unified World-Infrastructure Batching (`src/game/rendering/three/environment/constructionRenderer3d.ts`, `staticEnvironmentBatcher.ts`, `raycastSelector.ts`, `harareThreeScene.ts`):**
   - Combined Central Commuter Rank (`L1/L2/L3`) and all placed player structures (operational & under-construction, supporting non-uniform `scaleVec`) into **one** static material-batched group (`PlayerInfrastructureBatched3D`), rebuilt only when rank level or structure state changes and cleaned via `disposeBatchedStaticGroup()`.
   - Added an untextured translucent `'glass'` flat vertex-color bucket in `staticEnvironmentBatcher.ts`.
   - Replaced per-structure raycast meshes with exact transformed 3D `THREE.Box3` hit volumes (`ConstructionRenderer3D.pickRay()`), distance-sorted against vehicle picks in `RaycastSelector3D.pick()` at **0** draw-call overhead.
   - **Impact:** `26` meshes (`25` shadow casters) → **`14` meshes (`13` shadow casters)** (**`-12` steady DC**, **`-12` shadow-pass DC**), and scales to additional future player structures without linear draw-call growth.
2. **Per-Configuration Modular Kombi Geometry Consolidation (`src/game/rendering/three/vehicles/modularKombiAssembler.ts`):**
   - Merged `Kombi_PrimaryPaint` + `Kombi_StripePaint` into **1** vertex-colored automotive clearcoat `MeshPhysicalMaterial` mesh (`-1` DC/kombi).
   - Merged `Kombi_AccentTrim`, `Kombi_SeatFabric`, `Kombi_SeatAccent`, `staticMatte`, and rigid roof/bumper matte geometry into **1** vertex-colored matte mesh, and merged `staticChrome` + roof/bumper metal into **1** gleaming chrome mesh.
   - Merged static self-lit `Kombi_DRL` + amber side indicators + roof/bumper LED spotlights into **1** vertex-colored self-lit mesh while keeping dynamic `Kombi_Headlight`, braking `Kombi_Taillight`, reflective translucent `Kombi_Glass`, textured registration plates, and 4-instance spinning wheels independent.
   - Tracked and cleanly disposed all per-assembly merged geometries in `AssembledKombi3D.dispose()`.
   - **Impact:** `53` meshes across 3 kombis (`16–20` per kombi) → **`33` meshes (`11` per kombi**, even WITH expedition rack + offroad bullbar + xenon LEDs!) (**`-20` steady DC**).
3. **Unified Route Overlay Chevrons (`src/game/rendering/three/selection/routeOverlay3d.ts`):**
   - Combined outbound + return `#FAF5EA` directional chevrons into a single `InstancedMesh` (`8` → **`7` meshes**).
4. **Cross-Browser Test Parity & Live Performance Telemetry (`tests/browser/prototype.spec.ts`, `tests/browser/perf_drawcalls.spec.ts`, `src/game/ui/hud.ts`, `src/main.ts`):**
   - Aligned Desktop Chrome, Desktop Firefox, and Mobile Chrome in `prototype.spec.ts` to execute the **exact same** Developed Rank L3 + 4 operational structures + 6 kombi upgrades state and assert `steadyDrawCalls < 120` & `drawCalls < 120`.
   - Added dedicated cross-browser budget suite `tests/browser/perf_drawcalls.spec.ts` verifying both Initial Scene and Worst-Case Developed Rank L3 + Active Route Overlay `< 120` DC across all three targets.
   - Added a toggleable `KE-VD1` WebGL Performance Telemetry badge (`#hud-perf-overlay`) reading live `window.__KOMBI_PERF__` directly in the viewport for screenshot verification.

---

## 4. Before vs. After Draw-Call Comparison (All Targets Strictly `< 120` DC)

### 4.1 Canonical Developed Rank L3 Scene (`prototype.spec.ts` — Rank L3 + 4 Operational Structures + 6 Upgraded Kombi Components, Post-Save/Reload)

| Browser Target | Initial Scene (Before → After) | Developed Rank L3 (Before → After) | Delta (Dev L3) | Geometries (Before → After) | Triangles (Dev L3) | Budget (`< 120` DC) |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| **Desktop Chrome** (`1440×900`) | `107` → **`88` DC** | `131` → **`95` DC** | **`-36 DC`** | `119` → **`86`** | `152,033` | **PASS (`25` DC headroom)** |
| **Desktop Firefox** (`1440×900`) | `107` → **`88` DC** | `110`* → **`95` DC** | *Now full L3 (`100%` parity)* | `99`* → **`86`** | `152,033` | **PASS (`25` DC headroom)** |
| **Mobile Chrome** (`Pixel 7`) | `93` → **`79` DC** | `93`* → **`82` DC** | *Now full L3 (`-11 DC`)* | `86`* → **`77`** | `140,751` | **PASS (`38` DC headroom)** |

*\*Note: Prior Firefox (`110`) and Mobile Chrome (`93`) "Dev" figures only built Rank L2 + 1 uncompleted kiosk. All three browsers now build and verify the exact same full Developed Rank L3 + 4 operational structures + 6 kombi upgrades state.*

### 4.2 Worst-Case Stress Scene (`perf_drawcalls.spec.ts` — Identical Camera + Rank L3 + 4 Operational Structures + 6 Upgrades + **Active 3D Bidirectional Route Overlay**)

| Browser Target | Initial Scene (Before → After) | Developed Rank L3 + Route Overlay (Before → After) | Delta | Shadow-Pass Frame (Before → After) | Budget (`< 120` Steady DC) |
| --- | ---: | ---: | ---: | ---: | --- |
| **Desktop Chrome** | `107` → **`88` DC** | `143` → **`105` DC** | **`-38 DC`** | `209` → **`154` DC** | **PASS (`15` DC headroom)** |
| **Desktop Firefox** | `107` → **`88` DC** | `143` → **`105` DC** | **`-38 DC`** | `209` → **`154` DC** | **PASS (`15` DC headroom)** |
| **Mobile Chrome** | `104` → **`86` DC** | `128` → **`96` DC** | **`-32 DC`** | `194` → **`145` DC** | **PASS (`24` DC headroom)** |

### 4.3 Post-Optimization Per-Group Scene Breakdown (Worst-Case Developed Rank L3 + Active Route Overlay — Identical on Chrome & Firefox)

| Top-Level 3D Scene Group | Visible Meshes (Before → After) | Shadow Casters (Before → After) |
| --- | ---: | ---: |
| `HarareRouteOverlay3D` | `8` → **`7`** | `0` → **`0`** |
| `HarareGround3D` | `11` → **`11`** | `1` → **`1`** |
| `HarareSliceEnvironment3D` | `24` → **`23`** | `22` → **`22`** |
| `PlayerInfrastructureBatched3D` *(Rank L3 + 4 Structures)* | `26` → **`14`** | `25` → **`13`** |
| `ModularKombi_kombi-1` (H100) | `17` → **`11`** | `3` → **`2`** |
| `ModularKombi_kombi-2` (H200 + 6 Upgrades) | `20` → **`11`** | `6` → **`2`** |
| `ModularKombi_kombi-3` (Quantum) | `16` → **`11`** | `1` → **`1`** |
| `HararePedestrians3D` (14 Skeletal Commuters) | `14` → **`14`** | `8` → **`8`** |
| **Total Visible Meshes / Steady DC** | **`136` meshes (`143` DC) → `102` meshes (`105` DC)** | **`66` → `49`** |

---

## 5. Core KE-D2 Systems Summary (Verified Unchanged & Intact)

- **Harare Road Network (`src/game/routes/roadGraph.ts`, `groundBuilder.ts`, `harareSliceBuilder.ts`):** 25 typed nodes (14 intersections, 3 CBD Rank bays, 5 suburban terminals, 3 rank approach nodes) and 32 bidirectional segments connecting **Mbare–CBD**, **Glen View–CBD**, **Chitungwiza–CBD**, **Warren Park–CBD**, and **Avondale–CBD**, rendered with distinct arterial/minor roadways, concrete shoulder curbs, stop lines, zebra crosswalks, and terminal bay boxes.
- **Deterministic Pathfinding (`src/game/routes/pathfinding.ts`):** Preallocated typed-array BFS & weighted multi-leg Dijkstra with safe unreachability handling, Zimbabwean left-hand-traffic lane separation (`0.16` tiles), 3-point intersection corner fillets, `0.65×` corner deceleration, destination turnaround dwell (`alighting`), and deterministic reverse return paths.
- **Commercial Route Acquisition, Fleet Assignment & Dispatch (`src/game/routes/harareRoutes.ts`, `routeManager.ts`, `engine.ts`):** Authoritative ownership (`US$1,200–US$2,800`), affordability & duplicate validation, owned-route enforcement, maintenance/breakdown blocks, single-route membership, explicit dispatch, and live route coverage capacity reporting.
- **Simulation Independence Audit:** `Select-String` verified **`0` forbidden imports/references** (`three`, `document.`, `window.`, `HTMLCanvasElement`, `WebGL`) across `src/game/{simulation,economy,vehicles,routes,employees,construction}` and `src/game/persistence/serializer.ts`.
- **Save Schema V3 (`src/game/persistence/serializer.ts`):** Persists acquired routes and bidirectional vehicle operational states with automatic V1→V3 & V2→V3 migration.

---

## 6. Executed Verification Results (Post-Fix)

### 6.1 Production Typecheck & Build (`npm run build`)
```text
> tsc --noEmit && vite build
✓ 45 modules transformed.
dist/index.html                         1.51 kB │ gzip:   0.72 kB
dist/assets/index-CZwF0Q3N.css         49.58 kB │ gzip:   7.95 kB
dist/assets/index-o9Ykz2gz.js         284.25 kB │ gzip:  77.34 kB │ map:   946.87 kB
dist/assets/three-vendor-BLHJmngy.js  624.22 kB │ gzip: 156.42 kB │ map: 2,989.94 kB
✓ built in 3.78s (Exit code 0)
```

### 6.2 Unit & Integration Tests (`npm run test` — Vitest 3.2.7)
```text
 ✓ tests/unit/roadNetworkAndRoutes.test.ts (8 tests) 82ms
 ✓ tests/integration/simulationEngine.test.ts (3 tests) 37ms
 ✓ tests/unit/serialization.test.ts (4 tests) 84ms
 ✓ tests/integration/routeOperations.test.ts (1 test) 94ms
 ✓ tests/unit/constructionAndRank.test.ts (4 tests) 32ms
 ✓ tests/unit/vehicleCustomization.test.ts (4 tests) 23ms
 ✓ tests/unit/vehicleAndRoute.test.ts (4 tests) 11ms
 ✓ tests/unit/isoMath.test.ts (5 tests) 11ms
 ✓ tests/unit/clock.test.ts (5 tests) 9ms
 ✓ tests/unit/economy.test.ts (5 tests) 6ms

 Test Files  10 passed (10)
      Tests  43 passed (43)
   Duration  3.39s (Exit code 0)
```

### 6.3 Full Browser Regression Suite (`npm run test:browser` — Playwright)
All **10 active Playwright test suites PASSED** (`8` intentionally skipped Chromium-only screenshot suites on Firefox/Mobile), **`0` failures**, **`0` console errors**, **`0` page errors**, **`0` horizontal overflow**:
```text
 ✓ [chromium]               ke_d1_vr_vehicles.spec.ts  (24.3s)
 ✓ [chromium]               ke_d2_routes.spec.ts — 5 corridors, acquisition, assignment, dispatch, turnaround, Save V3, Mobile 390x844 (15.3s)
 ✓ [chromium]               ke_d2_routes.spec.ts — Developed Rank L3 live telemetry shot: 82 DC < 120 (3.8s)
 ✓ [chromium]               ke_vd1_ui_qa.spec.ts — Barlow Condensed/Inter/IBM Plex Mono, Cash 22px, Headings 22px, overflow=false (11.2s)
 ✓ [chromium]               perf_drawcalls.spec.ts — Initial 88 DC / Dev L3 + Overlay 105 DC < 120 (2.5s)
 ✓ [chromium]               prototype.spec.ts — Initial 88 DC / Dev L3 95 DC < 120, Save V3 reload (24.8s)
 ✓ [firefox]                perf_drawcalls.spec.ts — Initial 88 DC / Dev L3 + Overlay 105 DC < 120 (9.5s)
 ✓ [firefox]                prototype.spec.ts — Initial 88 DC / Dev L3 95 DC < 120, Save V3 reload (18.2s)
 ✓ [mobile-viewport-chrome] perf_drawcalls.spec.ts — Initial 86 DC / Dev L3 + Overlay 96 DC < 120 (5.6s)
 ✓ [mobile-viewport-chrome] prototype.spec.ts — Initial 79 DC / Dev L3 82 DC < 120, Save V3 reload (9.4s)

 10 passed, 8 skipped (2.3m, Exit code 0)
```

---

## 7. Fresh Visual Evidence Package (Captured & Visually Inspected Post-Fix)

All stale `ke-d2` PNGs were deleted before running `npm run test:browser`; every screenshot below was freshly rendered after the ADR-007 optimizations and visually inspected to confirm zero visual regression, intact shadows, crisp `KE-VD1` UI, and preserved V1 3D HiAce vehicles:

| # | Required Verification View | Fresh Post-Fix Screenshot |
| --- | --- | --- |
| 1 | **Developed Rank L3 scene with live WebGL performance telemetry (`82 DC`, `< 120 DC BUDGET PASS`, Rank L3 + 4 operational structures + upgraded fleet)** | [13_developed_rank_l3_perf_verified.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/13_developed_rank_l3_perf_verified.png) |
| 2 | Full Harare 5-corridor road network overview (`88 DC`) | [01_harare_road_network_overview.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/01_harare_road_network_overview.png) |
| 3–7 | All 5 corridors highlighted individually (`Mbare`, `Glen View`, `Chitungwiza`, `Warren Park`, `Avondale`) | [02_route_mbare_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/02_route_mbare_cbd_highlighted.png), [03_route_glen_view_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/03_route_glen_view_cbd_highlighted.png), [04_route_chitungwiza_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/04_route_chitungwiza_cbd_highlighted.png), [05_route_warren_park_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/05_route_warren_park_cbd_highlighted.png), [06_route_avondale_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/06_route_avondale_cbd_highlighted.png) |
| 8 | Routes management drawer (5 corridors) & Route acquisition state (`US$2,800` Chitungwiza license) | [07_route_acquisition_interface.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/07_route_acquisition_interface.png) |
| 9 | Owned route inspection state (post-acquisition Chitungwiza corridor) | [08_route_inspection_interface.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/08_route_inspection_interface.png) |
| 10 | Fleet assignment state (`Mbare Express` assigned & awaiting dispatch) | [09_fleet_to_route_assignment_interface.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/09_fleet_to_route_assignment_interface.png) |
| 11 | Dispatch state (`Mbare Express` dispatched outbound on Chitungwiza–CBD) | [09b_dispatch_state.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/09b_dispatch_state.png) |
| 12 | Kombi navigating Seke Highway multi-intersection turn | [10_kombi_multi_intersection_navigation.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/10_kombi_multi_intersection_navigation.png) |
| 13 | Kombi completing Chitungwiza Makoni destination turnaround & return journey | [11_kombi_destination_turnaround.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/11_kombi_destination_turnaround.png) |
| 14 | Mobile (`390×844`) Routes interface (`overflow=false`) | [12_mobile_routes_interface.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/12_mobile_routes_interface.png) |
| — | V1 3D Vehicle regression spot-check (post-consolidation) | [04_customization_comparison.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1/04_customization_comparison.png), [12_upgraded_kombi_in_city.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1/12_upgraded_kombi_in_city.png) |

---

## 8. Remaining Limitations & Handover Notes for `KE-D3`

1. **Physical Mobile Safari Verification:** Verified on `390×844` Mobile Viewport Chrome (`79–96` DC, `overflow=false`, `0` errors); physical Apple iOS Safari testing remains pending access to an Apple device.
2. **Software WebGL Frame Rates in Headless CI:** Automated Playwright tests execute under software WebGL (SwiftShader/llvmpipe at `12–30 FPS`); hardware-GPU Desktop/Mobile FPS will be substantially higher at `82–105` draw calls.
3. **Passenger & Congestion Dynamics Deferred to `KE-D3`:** Full time-of-day demand curves, rank queue dynamics, animated boarding/alighting, fare elasticity, and traffic congestion feedback remain cleanly deferred to `KE-D3`.

---

## 9. Final Acceptance Recommendation

- **Status:** **`ACCEPTED WITH CONDITIONS`** *(All `KE-D2` technical, gameplay, visual, persistence, and `< 120` Developed Rank L3 draw-call requirements are fully met and verified across Desktop Chrome, Desktop Firefox, and Mobile Chrome; single remaining environment condition is physical Apple iOS Safari device testing.)*
- **Review Gate:** Stopping cleanly at the **`KE-D2` Project Manager Review Gate**. `KE-D3` will **not** begin until explicitly authorized.
