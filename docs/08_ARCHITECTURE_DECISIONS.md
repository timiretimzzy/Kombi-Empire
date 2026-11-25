# 08 — Architecture Decision Records (ADRs)

## ADR-001: Primary Runtime & Build Foundation (TypeScript + Vite) — *Superseded on Rendering by ADR-005*
- **Status:** Partially Superseded by ADR-005
- **Date:** 2026-11-24
- **Summary:** Selected TypeScript + Vite + browser-native deployment with strict simulation decoupling over Godot 4.6 WebAssembly export and GPLv3-encumbered `3d.city`. Initially chose HTML5 2D Canvas for rendering; **the HTML5 2D Canvas rendering decision is superseded by ADR-005 (`KE-D0-VR`)** after visual quality review determined procedural Canvas drawing cannot meet commercial stylized 3D game-art standards.

---

## ADR-002: Strict Simulation / Presentation Separation
- **Status:** Accepted (Unchanged & Enforced under ADR-005)
- **Date:** 2026-11-24
- **Decision:** All business logic—game clock, vehicle definitions & movement, route definitions & traversal, passenger demand, staff models, financial calculations, and save serialization—resides in pure TypeScript modules under `src/game/` (`simulation`, `economy`, `vehicles`, `routes`, `employees`, `competitors`, `events`, `persistence`) and must never import `three`, `window`, `document`, Canvas, or UI modules.
- **Verification:** Enforced by running the Vitest unit & integration test suite in pure Node plus static import verification.

---

## ADR-003: Local Persistence Strategy (IndexedDB + Versioned JSON Snapshots)
- **Status:** Accepted
- **Date:** 2026-11-24
- **Decision:** Persist game state using a schema-versioned `SaveSnapshotV1` stored in **IndexedDB** (`kombi-empire-db`, object store `saves`), with automatic `localStorage` fallback.

---

## ADR-004: Automated Testing Stack (Vitest + Playwright)
- **Status:** Accepted
- **Date:** 2026-11-24
- **Decision:** Use **Vitest** for headless simulation/math/serialization tests and **Playwright** for real browser verification, WebGL rendering checks, FPS profiling, and visual review screenshot capture.

---

## ADR-005: Visual Recovery — Blender + glTF/GLB + Three.js Stylized 3D Rendering Pipeline (`KE-D0-VR`)
- **Status:** Accepted (Active)
- **Date:** 2026-11-24
- **Context:** Product Owner visual review of the initial `KE-D0` HTML5 Canvas prototype concluded that programmatic Canvas shapes read as an isometric vector diagram rather than a commercial stylized 3D transport tycoon game.
- **Decision:**
  1. Adopt **Three.js (pinned `0.187.0` + `@types/three@0.187.0`)** as the WebGL 3D presentation renderer, replacing the HTML5 2D Canvas renderer cleanly behind the existing simulation snapshot boundary.
  2. Adopt **Blender** as the primary 3D modeling, UV-unwrapping, rigging, animation, and `.glb` export tool, retaining all editable `.blend` source files under `assets/source/blender/`.
  3. Author real PNG material textures, decals, and Zimbabwean signage maps under `public/assets/textures/` (zero AI image generation, zero SVG game objects).
  4. Organize the Three.js renderer cleanly under `src/game/rendering/three/{scene,camera,lighting,loaders,assets,animation,selection,environment}/` using an orthographic isometric camera, PCF soft shadows, `GLTFLoader`, `AnimationMixer`, raycasting selection, and explicit GPU disposal.
- **Consequences:**
  - Zero disruption to simulation modules, Vitest tests, economy math, or IndexedDB saves.
  - Real 3D depth, believable material definition, close-up zoom inspection of vehicles/architecture/pedestrians, and direct readiness for `KE-D1` 3D vehicle garage customization via material slots on the HiAce `.glb`.
  - Requires disciplined polygon budgets, texture sizing, instancing, and WebGL performance verification across Desktop Chrome and Desktop Firefox.

---

## ADR-006: Shared Harare Road Graph, Typed-Array Pathfinding, Route Acquisition Pricing & Save Schema V3 (`KE-D2`)
- **Status:** Accepted (Active)
- **Date:** 2026-11-25
- **Context:** `KE-D2` transitions Harare from 3 independent hardcoded waypoint loops into a unified, interconnected 5-corridor transport network supporting route acquisition, fleet assignment, bidirectional intersection navigation, and persistence across reloads.
- **Decision:**
  1. **Unified Road Graph (`HARARE_ROAD_GRAPH`):** Represent all major arterials, minor district streets, CBD Rank bays, and 5 suburban terminals as a single validated node-and-segment graph (`src/game/routes/roadGraph.ts`), keeping the `18×18` grid coordinates backward-compatible with all `KE-D1` landmarks and open buildable plots.
  2. **Deterministic Preallocated Search (`src/game/routes/pathfinding.ts`):** Implement both zero-GC preallocated typed-array BFS (`Int32Array`/`Uint8Array`) and weighted multi-leg Dijkstra (`Float64Array`) with left-hand-traffic lane offsetting and 3-point intersection corner fillets.
  3. **Defensible Route Acquisition Pricing:** Price corridor licenses (`US$1,200–US$2,800`) proportionally to distance, demand, and fare yield relative to `US$11,200` starting capital and `US$4,500–US$14,500` vehicle prices. Start 3 corridors licensed for the existing 3-kombi starter fleet and keep `warren-park-cbd` (`US$1,600`) and `chitungwiza-cbd` (`US$2,800`) available to acquire immediately.
  4. **Save Schema V3 (`SAVE_SCHEMA_VERSION = 3`):** Extend `src/game/persistence/serializer.ts` with `routeStates` and per-vehicle directional route state (`routeDirection`, `awaitingDispatch`, `currentRoadName`) while preserving automatic migration from both legacy **V1** and **V2** saves.
- **Consequences:**
  - Zero DOM/Three.js leakage into simulation or route modules; 43 headless Vitest tests verify graph integrity, pathfinding, acquisition, dispatch, and V1/V2/V3 serialization.
  - All added 3D roadways, minor street curbs, terminal bay boxes, district buildings, and toggleable route overlays are instanced/batched, keeping initial Desktop Chrome & Firefox draw calls at `107` (`< 120` budget).
