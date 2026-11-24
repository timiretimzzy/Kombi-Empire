# 07 — Reusable Code Audit

**Audit Date:** 2026-11-24  
**Methodology:** Direct shallow/blobless Git inspection of actual repository trees, licenses, manifests, and core source files (not README summaries).

---

## 1. Repository Inspection Summary

### A. IsoCity (`https://github.com/amilich/isometric-city`)
- **Inspected Commit:** `b774dd7913103e9dd9ec51b2151893c22683886e` (2026-10-16)
- **Language & Stack:** TypeScript 5, Next.js 16.1.1, React 19.2.1, Tailwind CSS 3.4, Radix UI, HTML5 2D Canvas, `lz-string`, `@supabase/supabase-js`.
- **License:** **MIT License** (Copyright © 2025 amilich) — clean and permissive.
- **Maintenance Status:** Actively maintained (329 files; recent performance commits).
- **Architecture & Code Quality:**
  - Uses a 2:1 isometric 2D Canvas renderer (`TILE_WIDTH`, `TILE_HEIGHT`), painter's-order rendering, procedural road drawing, traffic lights, pedestrians, buses/cars, and a Web Worker (`src/lib/saveWorker.ts`) for off-thread `lz-string` save serialization.
  - **Major Coupling Finding:** `src/components/game/CanvasIsometricGrid.tsx` is a **3,275-line React component**. `src/components/game/vehicleSystems.ts` directly depends on `React.MutableRefObject` and mixes simulation updates with Canvas drawing calls (`drawPedestrians`). `src/lib/simulation.ts` is tightly bound to SimCity-style RCI zoning rather than transport route economics.
  - **Browser Compatibility & Performance:** HTML5 2D Canvas runs natively in Desktop Chrome, Desktop Firefox, and Mobile Safari without WebGL/WASM pitfalls. Uses smart GC-reduction patterns (pre-allocated `Int16Array`/`Uint8Array` BFS buffers in `src/components/game/utils.ts`) and mobile zoom LOD thresholds.
  - **Integration Difficulties:** Adopting IsoCity directly would pull in Next.js App Router, React 19, `gt-next` i18n, and SimCity zoning bloat, while violating Kombi Empire's strict simulation/rendering decoupling mandate.

### B. 3d.city (`https://github.com/lo-th/3d.city`)
- **Inspected Commit:** `60fc6de2451ac6cf4df211a7cdae6c55c97e73c7` (2026-04-17)
- **Language & Stack:** Vanilla ES Modules JavaScript, Three.js, Rollup 4, Web Worker (`WorkerBridge.js`), MicropolisJS simulation core.
- **License:** **CRITICAL CONFLICT — REJECTED FOR CODE REUSE.** Although `package.json` declares `"license": "MIT"`, the repository root `LICENSE` explicitly states the MicropolisJS codebase is licensed under **GNU General Public License v3 (GPLv3)** with Electronic Arts Section 7 additional terms, accompanied by `COPYING` (full GPLv3 text).
- **Maintenance Status:** Actively maintained (356 files).
- **Architecture & Code Quality:** Interesting `WorkerBridge.js` separation with a 10-second stall watchdog between main thread and simulation worker, but untyped JS, global `AppState` coupling, and Three.js 3D shader/mesh overhead.
- **Browser Compatibility & Performance:** WebGL/WebGPU heavy; larger memory footprint on modest laptops and mobile Safari.

### C. Kenney Starter Kit City Builder (`https://github.com/KenneyNL/Starter-Kit-City-Builder`)
- **Inspected Commit:** `4535092b740b378b700efd9df9e27a631815b84a` (2026-03-12, *"Upgrade to Godot 4.6"*)
- **Language & Stack:** GDScript, Godot 4.6 (`config/features=PackedStringArray("4.6", "Forward Plus")`).
- **License:** **MIT License** (Copyright © 2025 Kenney) for code; CC0 for bundled Kenney assets.
- **Maintenance Status:** Occasional starter updates (110 files, only 6 GDScript files).
- **Architecture & Code Quality:** Clean minimal example (`view.gd` lerped camera, `builder.gd` grid placement, `data_map.gd` save resource). However, it uses **Forward Plus** (not WebGL2 `Compatibility`), and contains **zero** traffic, **zero** pedestrians, **zero** route pathfinding, and **zero** economy.
- **Browser Compatibility:** Godot 4 WebAssembly + WebGL2 exports carry multi-megabyte initial downloads, SharedArrayBuffer/COOP-COEP threading constraints, and documented Safari/iOS WebGL2 quirks.

### D. GdUnit4 (`https://github.com/godot-gdunit-labs/gdUnit4`)
- **Inspected Commit:** `2e4c574fa5fc989396e3e6444dfaeeb04c1a3d9d` (2026-11-22)
- **Language & Stack:** GDScript & C#/.NET (`config/features=PackedStringArray("4.7", "C#")`).
- **License:** **MIT License** (Copyright © 2023-2026 Mike Schulze).
- **Maintenance Status:** Very actively maintained (873 files).
- **Assessment:** High-quality Godot testing framework, but only relevant if Godot is the chosen engine. Irrelevant once TypeScript + Vite is selected (superseded by **Vitest** + **Playwright**).

---

## 2. Detailed Reuse Matrix

| Capability / Component | Source Investigated | Decision | Rationale |
| --- | --- | --- | --- |
| **Isometric 2:1 Projection & Tile Math** | IsoCity (`drawing.ts`, `utils.ts`) | **REWRITE (Clean-Room Pattern)** | Standard 2:1 diamond projection (`tileW=64, tileH=32`) implemented cleanly in pure `src/game/rendering/isoMath.ts` with unit tests and zero React coupling. |
| **Painter's Algorithm Depth Sorting** | IsoCity (`CanvasIsometricGrid.tsx`) | **ADAPT PATTERN** | Sort static structures + dynamic kombis/pedestrians by `(gridX + gridY)` depth key with sub-tile bias; implemented cleanly in our standalone renderer. |
| **Road Network & Vehicle Movement** | IsoCity (`trafficSystem.ts`, `vehicleSystems.ts`) | **REWRITE** | IsoCity's traffic system is coupled to React refs and random wandering cars. Kombi Empire requires deterministic route-waypoint traversal, rank bay staging, and boarding states decoupled from Canvas. |
| **Pre-Allocated BFS Pathfinding** | IsoCity (`utils.ts`) | **ADAPT PATTERN (KE-D2)** | Typed-array BFS queue pattern avoids GC pauses; reserve clean-room TypeScript implementation for `KE-D2` multi-route road graph. |
| **Pedestrian Simulation** | IsoCity (`pedestrianSystem.ts`) | **REWRITE** | IsoCity pedestrians wander RCI zones; Kombi Empire needs rank commuter queues, boarding flow, and market-stall urban life. |
| **Camera Pan & Smooth Zoom** | IsoCity & Kenney (`view.gd`) | **REWRITE** | Clean inertial pan + cursor-centered wheel/pinch zoom + follow-vehicle mode in `src/game/rendering/camera.ts`. |
| **Economic Simulation** | IsoCity (`simulation.ts`), 3d.city (MicropolisJS) | **REJECT & REWRITE** | RCI tax-and-zone city-builder math does not model transport tycoon routes, fares, fuel burn, maintenance, or staff wages. 3d.city is also GPLv3-encumbered. |
| **Save / Load Persistence** | IsoCity (`saveWorker.ts`) | **ADAPT PATTERN** | Versioned JSON serialization in `src/game/persistence/` backed by IndexedDB; off-thread worker compression can be added cleanly if save payloads exceed 100 KB. |
| **3D Engine / Godot Runtime** | Kenney Starter Kit, 3d.city, GdUnit4 | **REJECT** | Avoids GPLv3 risk (3d.city), Godot WebGL2/Safari constraints, and unnecessary 3D asset-pipeline overhead for `KE-01`. |

---

## 3. Compliance & License Verdict
- **Zero code copied** from `lo-th/3d.city` (GPLv3 avoided completely).
- **Zero code copied verbatim** from `amilich/isometric-city`, `KenneyNL/Starter-Kit-City-Builder`, or `godot-gdunit-labs/gdUnit4`; all Kombi Empire source files are authored cleanly in TypeScript with clear module boundaries tailored to transport tycoon simulation.
