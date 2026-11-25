# 16 — Road Network, Pathfinding & Route Management Specification (`KE-D2`)

**Milestone:** `KE-D2` — Road Network & Route Management (*"The Roads of Harare"*)  
**Core Source Modules:** [roadGraph.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/roadGraph.ts), [pathfinding.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/pathfinding.ts), [harareRoutes.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/harareRoutes.ts), [routeManager.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/routeManager.ts), [routeOverlay3d.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/selection/routeOverlay3d.ts)

---

## 1. Harare Interconnected Road Network Architecture

The compact Harare city map (`18×18` grid, `72m × 72m` world footprint) uses a single shared **Road Graph** (`HARARE_ROAD_GRAPH`) rather than isolated hardcoded per-vehicle paths.

### Graph Primitives (`src/game/routes/roadGraph.ts`)
- **`RoadNode` (`25` nodes):** Typed as `'intersection'` (`14` named 3-way & 4-way junctions), `'rank_bay'` (`3` CBD Central Rank loading bays), `'terminal'` (`5` suburban corridor terminals), or `'waypoint'` (`3` rank entry/exit connectors), each tagged with its Harare district (`cbd`, `mbare`, `glen_view`, `chitungwiza`, `warren_park`, `avondale`).
- **`RoadSegment` (`32` bidirectional segments):** Connects validated node pairs with `roadName`, `roadClass` (`'major' | 'minor' | 'rank_apron'`), Euclidean `lengthTiles`, and `speedLimitFactor` (`0.72` on Rank Apron, `0.85–0.92` on minor collector streets, `0.96–1.12` on major arterials / Seke Highway).
- **Structural Validation (`validateRoadGraph`):** Guarantees unique node IDs, valid segment endpoints, non-zero lengths, and degree `>= 2` on every intersection.

### Physical 3D Road Implementation (`groundBuilder.ts` & `harareSliceBuilder.ts`)
- **Major Arterials (`road_h`, `road_v`):** Full `4.0 m` textured asphalt carriageway with white dashed centerlines, solid white intersection stop lines, zebra crossings, and 3D yellow/black speed humps.
- **Minor Collector Streets (`road_minor_h`, `road_minor_v`):** Visually narrower roadway framed by instanced concrete shoulder curbs (`0.56 m`) and subtle shorter center dashes.
- **CBD Central Interchange (`rank_apron`):** Connects all five corridors via Chinhoyi St (West), Samora Machel Ave (North), Julius Nyerere Way (East), and Simon Mazorodze Rd (South).
- **Five Distinct Corridor Surroundings:**
  - **CBD:** Zambezi House, Chinhoyi Hardware, Sunrise Bakery, Central Rank interchange.
  - **Mbare Musika:** Dense open-air market stalls, striped umbrellas, wholesale shops, southern commuter shelter.
  - **Avondale:** Leafy blooming jacarandas, commercial plaza, northern minor collector loop.
  - **Warren Park:** Western residential/commuter frontage along Bulawayo Rd & Warren Park Way.
  - **Glen View:** South-western industrial & residential blocks along Willowvale Rd & High Glen Rd.
  - **Chitungwiza:** Long eastern Seke Highway arterial, suburban flats, and Makoni turnaround loop.

---

## 2. Deterministic Pathfinding & Vehicle Movement Architecture

All pathfinding and movement run in pure TypeScript with zero DOM or Three.js dependencies (`src/game/routes/pathfinding.ts`):

1. **Preallocated Typed-Array BFS (`findShortestNodePathBFS`):** Uses preallocated `Uint8Array` visited, `Int32Array` parent, and `Int32Array` queue buffers (clean-room adaptation of the zero-GC pattern audited in `docs/07_REUSABLE_CODE_AUDIT.md`) with deterministic tie-breaking by ascending node index.
2. **Weighted Multi-Leg Dijkstra (`findOptimalRoadPath`):** Uses `Float64Array` distances weighted by `lengthTiles / speedLimitFactor`, supports ordered intermediate corridor `viaNodeIds` and optional `avoidNodeIds`, and safely returns `{ reachable: false, polyline: [], reason }` for invalid or disconnected destinations.
3. **Zimbabwe Left-Hand Traffic & Intersection Turn Fillets (`buildSmoothLanePolyline`):** Offsets travel polylines `0.16` tiles to the left of heading direction (naturally separating outbound & return traffic onto opposite lanes) and inserts 3-point quadratic corner fillets (`radius = 0.24` tiles) at every 90° intersection turn.
4. **Frame-Rate-Independent Traversal & Intersection Slowing (`advanceAlongRoadPolyline`):**
   - Advances deterministically by `effectiveSpeed * dtSimMinutes`, honoring `1×`, `2×`, `4×` speed multipliers and halting cleanly on Pause.
   - Automatically applies a `0.65×` deceleration factor through intersection turn zones.
   - Handles bidirectional journeys: `outbound` (CBD Rank → Destination Terminal) → `alighting` (`4` sim-minute turnaround dwell at suburban terminal) → `return` (Destination Terminal → CBD Central Rank) → trip completion & next dispatch.

---

## 3. Five-Route Harare Data Catalog & Commercial Acquisition Balance

Starting cash is `US$11,200` (with starter H100 costing `US$4,500`, H200 `US$8,200`, Rank L2 `US$1,200`, Maintenance Workshop `US$1,400`). Route acquisition fees are scaled cleanly between `US$1,200` and `US$2,800` relative to distance, fare yield, and strategic demand. Three corridors (`mbare-cbd`, `glen-view-cbd`, `avondale-cbd`) start licensed for the initial 3-kombi fleet, while **Warren Park (`US$1,600`)** and **Chitungwiza (`US$2,800`)** start unowned and available for commercial acquisition.

| Route ID | Route Name | Origin → Destination | Dist | Demand Tier (`pax/hr`) | Base Fare (Min–Max) | Daily Fee | Traffic | License Cost | Starter Owned |
| --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | --- |
| `mbare-cbd` | Mbare ↔ CBD | CBD Bay 1 → Mbare Musika | 4.5 km | Very High (`76`) | US$1.00 (`$0.50–$1.50`) | US$14 | `1.28×` | US$1,200 | Yes |
| `glen-view-cbd` | Glen View ↔ CBD | CBD Bay 2 → Glen View Area 8 | 11.5 km | High (`62`) | US$1.50 (`$1.00–$2.25`) | US$12 | `1.18×` | US$1,800 | Yes |
| `chitungwiza-cbd` | Chitungwiza ↔ CBD | CBD Bay 1 → Chitungwiza Makoni | 24.0 km | Very High (`84`) | US$2.50 (`$1.75–$3.50`) | US$18 | `1.35×` | US$2,800 | **No (Acquire)** |
| `warren-park-cbd` | Warren Park ↔ CBD | CBD Bay 2 → Warren Park D | 8.5 km | Medium-High (`56`) | US$1.25 (`$0.75–$1.75`) | US$11 | `1.15×` | US$1,600 | **No (Acquire)** |
| `avondale-cbd` | Avondale ↔ CBD | CBD Bay 3 → Avondale Plaza | 6.2 km | Medium (`44`) | US$2.00 (`$1.25–$3.00`) | US$16 | `1.10×` | US$2,200 | Yes |

---

## 4. Route Management, Assignment & Visualization Rules (`routeManager.ts`, `hud.ts`, `routeOverlay3d.ts`)

- **Acquisition:** Deducts `acquisitionCost` from company cash, marks `RouteRuntimeState.owned = true`, records `acquiredOnDay`, and awards `+1.5` reputation. Prevents duplicate or unaffordable purchases.
- **Fleet Assignment:** Rejects unowned routes, duplicate active assignments, and vehicles in `'maintenance'` or `'broken_down'` states. Updates authoritative `assignedRouteId`, `assignedBayNumber`, destination board text, clears previous rank bay occupancy, and stages the vehicle at its CBD Rank Bay (`awaitingDispatch = true`, `status = 'idle'`) ready for explicit dispatch.
- **Dispatch:** Transitions eligible assigned vehicles into `'in_transit'` along the resolved road-graph outbound polyline.
- **Toggleable 3D Corridor Overlay:** Displays outbound ribbon (route color) + white directional chevrons, return ribbon (Kombi Green `#579B4B` on the opposite lane) + chevrons, and pulsing Origin/Destination terminal beacons (~4 instanced draw calls when active, 0 when hidden).
- **UI Conformance (`KE-VD1`):** Warm Ivory (`#F1E8D7`) management sheets with Asphalt Charcoal (`#252B30`) + Terracotta (`#A95637`) headers, Barlow Condensed headings, Inter copy, IBM Plex Mono specs, and non-overflowing mobile (`390×844`) support.
- **Verified Draw-Call Budget (`KE-D2` Closure):** With unified infrastructure batching, per-configuration kombi consolidation, and unified outbound/return overlay chevrons (`7` DC active / `0` DC hidden), steady draw calls remain strictly `< 120` across all targets: **`88` DC** initial, **`95` DC** at Developed Rank L3 + 4 operational structures + upgraded fleet, and **`105` DC** with active 3D route overlay on both Desktop Chrome and Desktop Firefox (**`79` / `82` / `96` DC** on Mobile Chrome).
