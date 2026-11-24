# 08 — Architecture Decision Records (ADRs)

## ADR-001: Primary Runtime & Rendering Stack (TypeScript + Vite + HTML5 2D Canvas)
- **Status:** Accepted
- **Date:** 2026-11-24
- **Context:** Kombi Empire is a browser-first 2.5D isometric transport tycoon targeting Desktop Chrome, Desktop Firefox, and Mobile Safari compatibility, with strict decoupling between simulation and presentation. Four candidate stacks were evaluated alongside the repository audit.

### Comparison Matrix
| Criterion | **HTML5 2D Canvas + TS + Vite (Chosen)** | PixiJS (WebGL 2D) + TS | Three.js (WebGL 3D) + TS | Godot 4.6 (WebGL2/WASM) |
| --- | --- | --- | --- | --- |
| **Desktop Chrome Performance** | Excellent (60 FPS easily for 2.5D isometric city) | Excellent | Good (higher GPU/draw-call overhead) | Good (larger WASM boot time) |
| **Desktop Firefox & Mobile Safari** | Universal, zero WebGL context-loss or Safari WASM/SharedArrayBuffer issues | High, occasional iOS WebGL context loss | Moderate, higher battery/thermal drain on mobile Safari | Risky (documented Safari WebGL2/audio/threading caveats) |
| **Initial Bundle & Load Time** | Ultra-light (<150 KB gzipped) | Medium (~500 KB+) | Heavy (~700 KB+ plus GLTF/textures) | Very Heavy (15–35 MB WASM + PCK) |
| **Decoupled Simulation & Headless Testing** | Native TypeScript + Vitest (instant milliseconds) | Native TypeScript + Vitest | Native TypeScript + Vitest | Requires Godot binary + GdUnit4 |
| **Autonomous Engineering Velocity** | Highest (strict types, instant HMR, zero external binary editor lock-in) | High | Moderate (requires Blender/3D pipeline for every building/kombi) | Lower (`.tscn`/`.tres` serialization friction) |
| **2.5D Visual Craft & Modular Kombi Customization** | Layered vector/procedural + sprite-atlas compositing gives crisp, warm, custom Harare art immediately | Strong, can swap in later without touching simulation | Overkill for `KE-01`; ideal later as an optional isolated 3D Garage viewer | Strong 3D, heavy browser tradeoff |
| **Commercial Distribution** | Static web bundle (CDN, itch.io, Poki, CrazyGames, PWA, optional Capacitor/Electron) | Same | Same | Requires COOP/COEP headers if threaded |

### Decision
Adopt **TypeScript + Vite + HTML5 2D Canvas** for the core isometric renderer and **vanilla TypeScript/DOM + CSS** (or lightweight modular HUD views) for the commercial game interface, keeping **zero runtime framework bloat** and reserving PixiJS or an optional Three.js 3D vehicle-inspection canvas strictly as pluggable presentation upgrades in future phases if profiling ever demands them.

### Consequences
- Simulation runs in pure TypeScript with zero DOM/Canvas imports and sub-second Vitest coverage.
- Production build stays lightweight, loads near-instantly in Chrome, Firefox, and Safari, and never suffers WebGL context loss on mobile Safari.
- Rendering uses HiDPI (`devicePixelRatio`) scaling, offscreen caching/layering where beneficial, and clean painter's-algorithm depth sorting.

---

## ADR-002: Strict Simulation / Presentation Separation
- **Status:** Accepted
- **Date:** 2026-11-24
- **Decision:** All business logic—game clock, vehicle definitions & movement, route definitions & traversal, passenger demand, staff models, financial calculations, and save serialization—resides in pure TypeScript modules under `src/game/` (`simulation`, `economy`, `vehicles`, `routes`, `employees`, `competitors`, `events`, `persistence`) and must never import `window`, `document`, `CanvasRenderingContext2D`, or UI modules.
- **Verification:** Enforced by running the entire unit & integration test suite in Node via Vitest (no DOM environment required).

---

## ADR-003: Local Persistence Strategy (IndexedDB + Versioned JSON Snapshots)
- **Status:** Accepted
- **Date:** 2026-11-24
- **Decision:** Persist game state using a schema-versioned `SaveSnapshot` (`schemaVersion: 1`) stored in **IndexedDB** (`kombi-empire-db`, object store `saves`), with an automatic fallback adapter to `localStorage` if IndexedDB is blocked (e.g., private browsing edge cases) and an in-memory adapter for Node unit tests.
- **Rationale:** IndexedDB supports large multi-slot saves reliably across Chrome, Firefox, and Safari without blocking the main thread like large synchronous `localStorage` writes, and prepares cleanly for optional Supabase cloud sync post-`KE-01`.

---

## ADR-004: Automated Testing Stack (Vitest + Playwright)
- **Status:** Accepted
- **Date:** 2026-11-24
- **Decision:** Use **Vitest** for fast headless simulation, coordinate-math, and serialization tests, and **Playwright** for real browser smoke tests, interaction verification, screenshot capture, and FPS/performance baseline collection.
- **Rationale:** Directly verifies both rendering-independent simulation invariants and real browser runtime behavior without requiring a proprietary IDE.
