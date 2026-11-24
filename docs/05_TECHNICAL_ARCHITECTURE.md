# 05 — Technical Architecture

## 1. Architectural Overview
Kombi Empire follows a **strictly layered, browser-native TypeScript architecture** built with Vite. The simulation engine owns all authoritative game state and ticks deterministically; the 2.5D isometric Canvas renderer and HUD are pure observers/dispatchers over that state.

```mermaid
flowchart TB
    subgraph Sim["Simulation Core (Pure TypeScript — Zero DOM/Canvas Imports)"]
        Clock["simulation/clock.ts<br/>GameClock (0x / 1x / 2x / 4x)"]
        Vehicles["vehicles/<br/>Catalog, Fleet State, Movement"]
        Routes["routes/<br/>Harare Routes & Waypoint Traversal"]
        Passengers["simulation/passengers.ts<br/>Demand Curves & Boarding"]
        Economy["economy/<br/>Revenue, Fuel, Wages, Profitability"]
        Employees["employees/<br/>Drivers, Conductors, Personalities"]
        World["simulation/engine.ts<br/>Authoritative SimulationEngine"]
        Comp["competitors/ & events/<br/>Typed Contracts (Full Logic KE-D6)"]
    end

    subgraph Persist["Persistence Layer"]
        Serial["persistence/serializer.ts<br/>Versioned JSON Snapshot (v1)"]
        IDB["persistence/storage.ts<br/>IndexedDB + Fallback Store"]
    end

    subgraph Pres["Presentation Layer (Browser)"]
        IsoMath["rendering/isoMath.ts<br/>2:1 Iso Projection & Inverse"]
        Camera["rendering/camera.ts<br/>Pan, Zoom, Follow, Hit-Test"]
        CityRender["rendering/harareRenderer.ts<br/>Depth-Sorted 2.5D Harare Scene"]
        HUD["ui/hud.ts<br/>Commercial Tycoon HUD & Inspector"]
    end

    World --> Clock
    World --> Vehicles
    World --> Routes
    World --> Passengers
    World --> Economy
    World --> Employees
    World --> Serial
    Serial --> IDB
    CityRender -->|reads immutable snapshots| World
    CityRender --> IsoMath
    CityRender --> Camera
    HUD -->|reads snapshots & dispatches actions| World
    HUD --> Camera
```

## 2. Module Responsibilities
| Directory | Responsibility | Browser APIs Allowed? |
| --- | --- | --- |
| `src/game/simulation/` | Game clock, passenger demand, authoritative simulation engine, Harare world map layout & ambient pedestrian state | **No** |
| `src/game/vehicles/` | Kombi archetypes, fleet entity state, customization schema, waypoint motion & facing math | **No** |
| `src/game/routes/` | Harare route definitions, waypoint interpolation, distance & turnaround metrics | **No** |
| `src/game/economy/` | Trip revenue ($P \times F \times T$), operating cost ledger, headless route profitability calculator | **No** |
| `src/game/employees/` | Driver & conductor archetypes, attributes, daily wage calculations | **No** |
| `src/game/competitors/` | Deterministic AI operator interfaces & `KE-01` roster stubs | **No** |
| `src/game/events/` | Random event contracts & live operations ticker feed | **No** |
| `src/game/persistence/` | Pure `serializeState` / `deserializeState` + browser IndexedDB storage driver | `storage.ts` only |
| `src/game/rendering/` | 2:1 isometric projection (`isoMath.ts` is pure), inertial camera, Harare 2.5D Canvas renderer, picking hit-boxes | Yes (except `isoMath.ts`) |
| `src/game/ui/` | Commercial game HUD (top resource bar, left rail, contextual right inspector, bottom time dock) | Yes |

## 3. Coordinate System & Depth Sorting
- **Grid Space:** `(gx, gy)` floating-point tile coordinates over a compact Harare district grid (`18 × 18` tiles in `KE-D0`, centered around the Mbare–CBD Commuter Rank & surrounding avenues).
- **2:1 Isometric Projection (`TILE_WIDTH = 76`, `TILE_HEIGHT = 38` base pixels before camera zoom):**
  $$\text{screenX} = (g_x - g_y) \cdot \frac{\text{TILE\_WIDTH}}{2}$$
  $$\text{screenY} = (g_x + g_y) \cdot \frac{\text{TILE\_HEIGHT}}{2}$$
- **Painter's Depth Key:** Every drawable 3D structure, tree, vendor umbrella, pedestrian, and kombi computes a sort key `depth = gx + gy + layerBias` so kombis cleanly pass behind building facades and rank canopy trusses when north of them, and in front when south of them.
- **Hit Testing (Object Selection):** The renderer records screen-space bounding hulls for selectable kombis and the commuter rank each frame, allowing pixel-accurate click/tap selection even on tall canopies and moving vehicles.

## 4. Frame Loop & Determinism
- `requestAnimationFrame` drives visual rendering and passes clamped `dtSeconds` (capped at `0.1s` to prevent tab-switch spikes) into `SimulationEngine.tick(dtSeconds)`.
- When paused, `SimulationEngine` freezes economic/clock progression and vehicle travel while camera pan/zoom and inspection remain 60 FPS responsive.
- Speed multipliers (`1x`, `2x`, `4x`) scale simulated time smoothly without skipping route waypoints or breaking revenue accounting.

## 5. Performance Targets & Telemetry
- Built-in lightweight rolling FPS & frame-time meter exposed on `window.__KOMBI_PERF__` for automated Playwright verification without polluting production gameplay.
- HiDPI (`Math.min(window.devicePixelRatio, 2)`) canvas backing store prevents blurry mobile/Retina visuals while capping fill-rate cost on 3x mobile displays.
- Zero per-frame DOM thrashing: HUD updates only diffed values or throttled ticks (~6–10 Hz for live counters, instant on user click).
