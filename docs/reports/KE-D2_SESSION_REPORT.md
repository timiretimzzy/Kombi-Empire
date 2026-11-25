# Session Report — Assignment `KE-D2`: Road Network & Route Management (*"The Roads of Harare"*)

| Field | Value |
| --- | --- |
| **Assignment** | `KE-D2` — Road Network & Route Management (*The Roads of Harare*) |
| **Date** | 2026-11-25 |
| **Status** | **`ACCEPTED WITH CONDITIONS`** *(All 5 Harare corridors, unified 25-node/32-segment road graph, deterministic BFS & weighted Dijkstra pathfinding, intersection turn fillets & deceleration, bidirectional destination turnaround & reverse journeys, commercial route acquisition, fleet assignment & dispatch rules, toggleable 3D corridor overlay, `KE-VD1` desktop & mobile Routes UI, Save Schema V3 with V1/V2 migration, 43/43 Vitest tests, 6/6 Playwright suites, 12 live browser screenshots, and 107 draw calls `< 120` budget are verified and passing. Condition: physical Apple iOS Mobile Safari cannot be directly tested on this Windows host, and headless Playwright runs software WebGL.)* |
| **Scope Boundary Compliance** | Strictly limited to **Road Network & Route Management**. `KE-D3` systems (full passenger demand curves, rank queue dynamics, animated boarding/alighting, fare elasticity, traffic congestion feedback) were **not** prematurely implemented. Stopping at the `KE-D2` Project Manager Review Gate. |

---

## 1. Executive Summary

`KE-D2` transforms Kombi Empire's Harare city from three isolated waypoint loops into an **interconnected, five-corridor commuter transport network** backed by a single validated road graph (`HARARE_ROAD_GRAPH`), deterministic pathfinding, commercial route acquisition, fleet-to-route assignment, bidirectional vehicle dispatch & turnaround, a toggleable 3D route visualization layer, and a `KE-VD1`-compliant Routes management interface — all while preserving `< 120` draw calls (`107` DC on Desktop Chrome & Firefox; `93` DC on Mobile Chrome), strict simulation independence, and full backward compatibility with `KE-D1` saves and gameplay.

---

## 2. Objectives & Completed Deliverables

| Workstream | Objective | Status |
| --- | --- | --- |
| **A. Harare Road Network** | Reusable node/segment/intersection graph + extended 3D asphalt roads, narrower concrete-curbed minor streets, stop lines, zebra crossings, terminal bays & 5 distinct district surroundings | **Complete** |
| **B. Road Graph & Pathfinding** | Preallocated typed-array BFS & weighted multi-leg Dijkstra, safe failure on unreachable/unknown nodes, left-hand-traffic lane separation, intersection corner fillets & slowing, smooth bidirectional turnaround | **Complete** |
| **C. Route Acquisition** | Authoritative per-route ownership (`RouteRuntimeState`), defensible `US$1,200–US$2,800` pricing, real cash deduction, duplicate/affordability validation (Warren Park & Chitungwiza initially available to acquire) | **Complete** |
| **D. Fleet-to-Route Assignment** | Enforces owned-route requirement, maintenance/breakdown blocks, single-route membership, duplicate prevention, live reassignment, explicit dispatch & route coverage capacity overview | **Complete** |
| **E. Route Management UI & 3D Overlay** | `KE-VD1` Warm Ivory Routes drawer + Contextual Route Inspector + toggleable `RouteOverlay3D` (outbound & return ribbons, directional chevrons, Origin/Destination beacons) + Mobile (`390×844`) layout | **Complete** |
| **F. Simulation & Save V3** | Strict simulation independence (`0` DOM/Three.js imports in domain layers), Save Schema V3 persisting acquired routes & directional vehicle state with automatic V1→V3 & V2→V3 migration | **Complete** |

---

## 3. Road Network Architecture

- **Data Model ([src/game/routes/roadGraph.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/roadGraph.ts)):**
  - `25` typed `RoadNode`s (`14` intersections, `3` CBD Central Rank loading bays, `5` suburban corridor terminals, `3` rank approach waypoints) and `32` bidirectional `RoadSegment`s (`major`, `minor`, and `rank_apron` classes) validated by `validateRoadGraph()`.
  - The CBD Central Rank (`y=8.2..8.5`) serves as the central interchange connecting **Mbare Musika** (South-Central), **Glen View Area 8** (South-West), **Chitungwiza Makoni** (South-East via Seke Highway), **Warren Park D** (West via Samora Machel / Bulawayo Rd), and **Avondale Plaza** (North via Avondale Dr / King George Rd).
- **Physical 3D Roads ([groundBuilder.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/environment/groundBuilder.ts), [harareSliceBuilder.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/environment/harareSliceBuilder.ts)):**
  - Extended asphalt road tiles across all 5 corridors (`road_h`, `road_v`, `road_minor_h`, `road_minor_v`, `road_cross`, `rank_apron`) with instanced dashed centerlines, solid white intersection stop lines, instanced concrete shoulder curbs distinguishing minor streets from major arterials, zebra crosswalks, and yellow terminal bay boxes.
  - All district buildings, shelters, jacarandas, market stalls, and directional signs are batched via `buildBatchedStaticEnvironment` and positioned collision-free off all roadways and open `KE-D1` construction plots (`10..12, 10..12`).

---

## 4. Pathfinding Implementation

- **Algorithms ([src/game/routes/pathfinding.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/pathfinding.ts)):**
  - `findShortestNodePathBFS`: Preallocated `Uint8Array` / `Int32Array` BFS (zero-GC clean-room adaptation from `docs/07_REUSABLE_CODE_AUDIT.md`).
  - `findOptimalRoadPath`: Preallocated `Float64Array` / `Int32Array` / `Uint8Array` weighted Dijkstra (`weight = lengthTiles / speedLimitFactor`) supporting multi-leg arterial routing (`viaNodeIds`) and deterministic tie-breaking.
  - Invalid or disconnected destinations safely return `{ reachable: false, polyline: [], reason }`.
- **Movement & Intersection Handling (`advanceAlongRoadPolyline`):**
  - Generates Zimbabwean left-hand-traffic offset polylines (`0.16` tiles) with 3-point quadratic corner fillets (`0.24` tiles) at every 90° intersection turn.
  - Decelerates cleanly (`0.65×`) through intersection turn zones, remains frame-rate independent across `1× / 2× / 4×` speeds, halts immediately when paused, and executes a `4` sim-minute turnaround dwell at suburban terminals before traversing the reverse return path to CBD.

---

## 5. Route Acquisition Implementation

- Defined in [harareRoutes.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/harareRoutes.ts) & [routeManager.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/routeManager.ts) (pricing rationale documented in **ADR-006** and [docs/16_ROAD_NETWORK_AND_ROUTE_MANAGEMENT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/16_ROAD_NETWORK_AND_ROUTE_MANAGEMENT.md)):
  - `mbare-cbd` (`US$1,200`, starter owned), `glen-view-cbd` (`US$1,800`, starter owned), `avondale-cbd` (`US$2,200`, starter owned), **`warren-park-cbd` (`US$1,600`, unowned)**, **`chitungwiza-cbd` (`US$2,800`, unowned)**.
- `SimulationEngine.acquireRoute(routeId)` validates route existence, non-ownership, and cash affordability, deducts `acquisitionCost`, updates authoritative `routeStates`, awards `+1.5` reputation, and logs an operations notification.

---

## 6. Fleet Assignment & Dispatch Implementation

- `assignVehicleToOwnedRoute` and `dispatchAssignedVehicle` ([routeManager.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/routeManager.ts)):
  - Blocks assignment to unowned routes, blocks maintenance/broken-down vehicles, prevents redundant duplicate assignments, ensures single-route membership, updates `assignedRouteId`, `assignedBayNumber`, and `destinationBoardText`, clears old rank bay occupancy, and stages the vehicle at its CBD Rank bay (`awaitingDispatch = true`, `status = 'idle'`) until dispatched.
  - `computeRouteCoverageSummary` reports authoritative owned/unowned route counts, operating vs awaiting-dispatch vs maintenance vehicle counts, and total assigned fleet capacity across all three HiAce generations (H100 `15` pax, H200 `18` pax, Quantum `18–19` pax).
  - Dealership purchase route dropdown (`garageModal.ts`) and `engine.buyVehicle()` enforce owned-route assignment only.

---

## 7. Simulation Integration & Independence

- `SimulationEngine` ([src/game/simulation/engine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/simulation/engine.ts)) owns `roadGraph` and `routeStates`, drives bidirectional traversal & turnaround in `tickVehicle()`, and exposes immutable snapshots (`routes`, `routeStates`, `routeCoverage`, `roadGraph`) to Three.js and the `KE-VD1` HUD.
- **Static Independence Audit (`Select-String`):** **0** imports or runtime references to `three`, `window`, `document`, `HTMLCanvasElement`, or UI across `src/game/{simulation,economy,vehicles,routes,employees,construction,competitors,events}` and `src/game/persistence/serializer.ts` (1 JSDoc comment match in `components.ts:34`).

---

## 8. Persistence Changes (Save Schema V3)

- Upgraded [src/game/persistence/serializer.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/persistence/serializer.ts) to `SAVE_SCHEMA_VERSION = 3` (`SaveSnapshotV3`) persisting `routeStates` (`routeId`, `owned`, `acquiredOnDay`, `tripsCompleted`) and per-vehicle operational route state (`routeDirection`, `awaitingDispatch`, `currentRoadName`).
- Automatic migration preserves full backward compatibility for both legacy **V1 (`KE-D0`)** and **V2 (`KE-D1`)** save snapshots without data loss.

---

## 9. Files Created & Modified

**Created:**
- [src/game/routes/roadGraph.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/roadGraph.ts)
- [src/game/routes/pathfinding.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/pathfinding.ts)
- [src/game/routes/routeManager.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/routeManager.ts)
- [src/game/rendering/three/selection/routeOverlay3d.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/selection/routeOverlay3d.ts)
- [tests/unit/roadNetworkAndRoutes.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/unit/roadNetworkAndRoutes.test.ts)
- [tests/integration/routeOperations.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/routeOperations.test.ts)
- [tests/browser/ke_d2_routes.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_d2_routes.spec.ts)
- [docs/16_ROAD_NETWORK_AND_ROUTE_MANAGEMENT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/16_ROAD_NETWORK_AND_ROUTE_MANAGEMENT.md)
- [docs/reports/KE-D2_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D2_SESSION_REPORT.md)

**Modified:**
- `src/game/routes/harareRoutes.ts`, `src/game/simulation/harareMap.ts`, `src/game/simulation/engine.ts`, `src/game/vehicles/types.ts`, `src/game/vehicles/catalog.ts`, `src/game/vehicles/garage.ts`, `src/game/construction/manager.ts`, `src/game/persistence/serializer.ts`, `src/game/persistence/storage.ts`
- `src/game/rendering/three/environment/groundBuilder.ts`, `src/game/rendering/three/environment/harareSliceBuilder.ts`, `src/game/rendering/three/selection/raycastSelector.ts`, `src/game/rendering/three/camera/isoOrthoCamera.ts`, `src/game/rendering/three/scene/harareThreeScene.ts`
- `src/game/ui/hud.ts`, `src/game/ui/garageModal.ts`, `src/style.css`, `src/main.ts`
- `tests/unit/serialization.test.ts`, `tests/browser/prototype.spec.ts`, `docs/08_ARCHITECTURE_DECISIONS.md`, `docs/09_ROADMAP.md`, `CHANGELOG.md`

---

## 10. Automated Test Results (Actual Executed Outputs)

### Build (`npm run build`)
```text
> tsc --noEmit && vite build
✓ 45 modules transformed.
dist/index.html                         1.51 kB │ gzip:   0.72 kB
dist/assets/index-BVIkub6L.css         47.89 kB │ gzip:   7.71 kB
dist/assets/index-CY-Ii41Q.js         277.75 kB │ gzip:  75.58 kB
dist/assets/three-vendor-CLH6n-ev.js  624.22 kB │ gzip: 156.42 kB
✓ built in 5.09s (Exit code 0)
```

### Unit & Integration Tests (`npm run test` — Vitest 3.2.7)
```text
 ✓ tests/unit/roadNetworkAndRoutes.test.ts (8 tests) 114ms
 ✓ tests/integration/routeOperations.test.ts (1 test) 87ms
 ✓ tests/unit/serialization.test.ts (4 tests) 96ms
 ✓ tests/integration/simulationEngine.test.ts (3 tests) 285ms
 ✓ tests/unit/constructionAndRank.test.ts (4 tests) 39ms
 ✓ tests/unit/vehicleCustomization.test.ts (4 tests) 28ms
 ✓ tests/unit/vehicleAndRoute.test.ts (4 tests) 15ms
 ✓ tests/unit/clock.test.ts (5 tests) 12ms
 ✓ tests/unit/economy.test.ts (5 tests) 9ms
 ✓ tests/unit/isoMath.test.ts (5 tests) 6ms

 Test Files  10 passed (10)
      Tests  43 passed (43)
```

---

## 11. Browser & Performance Results (`npm run test:browser` — Playwright)

All **6 active Playwright test suites PASSED** (`6` intentionally skipped on non-Chromium screenshot suites), with **`0` console errors and `0` uncaught exceptions**:

| Browser Target | Initial Scene Draw Calls | Developed Rank L3 Draw Calls | Triangles (Base) | Sim Tick | Software WebGL FPS | Typography & Overflow Gates | Status |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| **Desktop Chrome** (`1280×720`) | **107** (`< 120`) | 131 | 147,861 | `0.1–0.3 ms` | 10–17 FPS *(SwiftShader)* | `Barlow Condensed` / `Inter` / `IBM Plex Mono` loaded, Cash `22px`, Headings `22px`, Labels `12px`, `overflow=false` | **PASS (4/4 specs)** |
| **Desktop Firefox** (`1280×720`) | **107** (`< 120`) | 110 | 147,861 | `0.0 ms` | 23–28 FPS *(Software)* | Zero errors | **PASS (1/1 spec)** |
| **Mobile Chrome** (`390×844`) | **93** (`< 120`) | 93 | 135,791 | `0.1–0.3 ms` | 24–36 FPS *(SwiftShader)* | Mobile Routes `overflow=false` | **PASS (1/1 spec)** |
| **Physical iOS Safari** | — | — | — | — | — | *Untestable on Windows host* | *Pending Apple device* |

---

## 12. Visual Evidence Package (`docs/reports/screenshots/ke-d2/`)

All 12 required screenshots were captured from the live running browser application and visually inspected:

| # | Evidence Item | Live Browser Screenshot |
| --- | --- | --- |
| 1 | Full Harare road network overview | [01_harare_road_network_overview.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/01_harare_road_network_overview.png) |
| 2 | Mbare–CBD route highlighted | [02_route_mbare_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/02_route_mbare_cbd_highlighted.png) |
| 3 | Glen View–CBD route highlighted | [03_route_glen_view_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/03_route_glen_view_cbd_highlighted.png) |
| 4 | Chitungwiza–CBD route highlighted | [04_route_chitungwiza_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/04_route_chitungwiza_cbd_highlighted.png) |
| 5 | Warren Park–CBD route highlighted | [05_route_warren_park_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/05_route_warren_park_cbd_highlighted.png) |
| 6 | Avondale–CBD route highlighted | [06_route_avondale_cbd_highlighted.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/06_route_avondale_cbd_highlighted.png) |
| 7 | Route acquisition interface (`US$2,800` Chitungwiza license) | [07_route_acquisition_interface.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/07_route_acquisition_interface.png) |
| 8 | Route inspection interface (post-acquisition owned corridor) | [08_route_inspection_interface.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/08_route_inspection_interface.png) |
| 9 | Fleet-to-route assignment & dispatch interface | [09_fleet_to_route_assignment_interface.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/09_fleet_to_route_assignment_interface.png) |
| 10 | Kombi navigating multi-intersection Seke Highway turn | [10_kombi_multi_intersection_navigation.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/10_kombi_multi_intersection_navigation.png) |
| 11 | Kombi completing Chitungwiza destination turnaround onto return leg | [11_kombi_destination_turnaround.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/11_kombi_destination_turnaround.png) |
| 12 | Mobile (`390×844`) Routes interface | [12_mobile_routes_interface.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d2/12_mobile_routes_interface.png) |

---

## 13. Outstanding Limitations & Handover Notes for `KE-D3`

1. **Physical Mobile Safari Verification:** Verified on `390×844` Mobile Viewport Chrome; physical iOS Safari verification remains pending an Apple device.
2. **Passenger & Congestion Dynamics Deferred to `KE-D3`:** As mandated by Section 11, time-of-day demand curves, deep rank queue simulations, animated passenger boarding/alighting, fare elasticity, and dynamic traffic congestion feedback are intentionally deferred to `KE-D3`.
3. **District Street Sign Text Textures:** All 5 suburban terminals feature distinct shelters, bay markings, roadside signs, and district building character; custom per-suburb painted sign textures (`AVONDALE`, `CHITUNGWIZA`, `WARREN PARK`, `GLEN VIEW`) can be authored in `KE-D8` art polish if desired without affecting road geometry.

---

## 14. Git Commits & Repository Status

Changes committed cleanly in independently reviewable units on `main` (see commit log in final summary; zero untracked scratch artifacts or `.blend1` files).

---

## 15. Final Acceptance Recommendation

**Recommendation:** **`ACCEPTED WITH CONDITIONS`** (Condition: physical Apple iOS Safari device testing pending).  
**Review Gate:** Stopping here at the **`KE-D2` Project Manager Review Gate**. `KE-D3` will not begin until explicitly authorized.
