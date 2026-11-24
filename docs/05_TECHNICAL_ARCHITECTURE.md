# 05 — Technical Architecture (`KE-D0-VR`)

## 1. Architectural Overview
Kombi Empire maintains a **strictly layered, browser-native TypeScript architecture** built with Vite. The pure simulation engine owns all authoritative business state; the **Three.js (`0.187.0`) WebGL 3D presentation layer** and commercial HUD consume immutable snapshots without mutating business logic.

```mermaid
flowchart TB
    subgraph Sim["Simulation Core (Pure TypeScript — Zero Three.js / DOM Imports)"]
        Clock["simulation/clock.ts<br/>GameClock (0x / 1x / 2x / 4x)"]
        Vehicles["vehicles/<br/>Catalog, Fleet State, Waypoint Traversal"]
        Routes["routes/<br/>5 Harare Corridors"]
        Passengers["simulation/passengers.ts<br/>Demand Curves & Boarding"]
        Economy["economy/<br/>Revenue, Fuel, Wages, Profitability"]
        Employees["employees/<br/>Drivers, Conductors, Personalities"]
        World["simulation/engine.ts<br/>Authoritative SimulationEngine"]
    end

    subgraph Art["Blender 4.2 LTS 3D Asset Pipeline"]
        Tex["public/assets/textures/<br/>Authored PNG PBR & Harare Signage"]
        Blend["assets/source/blender/<br/>Editable .blend Source Files"]
        GLB["public/assets/models/<br/>Optimized glTF 2.0 (.glb) Assets"]
        Tex --> Blend --> GLB
    end

    subgraph Pres["Three.js 3D Presentation Layer (src/game/rendering/three/)"]
        Loaders["loaders/assetLoader.ts<br/>GLTFLoader + TextureLoader"]
        Cam["camera/isoOrthoCamera.ts<br/>Orthographic Isometric Camera"]
        Light["lighting/harareLighting.ts<br/>Highveld Sun, PCF Shadows, Dusk Pools"]
        Env["environment/<br/>Textured Roads & Harare Slice Assembly"]
        Anim["animation/pedestrianSystem3d.ts<br/>SkeletonUtils + AnimationMixer (Walk/Idle)"]
        Sel["selection/raycastSelector.ts<br/>3D Raycaster + Route Ribbon"]
        Scene["scene/harareThreeScene.ts<br/>WebGLRenderer + Material-Driven Kombis"]
        HUD["ui/hud.ts<br/>Commercial Tycoon HUD & Inspector"]
    end

    GLB --> Loaders
    Tex --> Loaders
    World --> Scene
    Scene --> Loaders
    Scene --> Cam
    Scene --> Light
    Scene --> Env
    Scene --> Anim
    Scene --> Sel
    World --> HUD
```

## 2. Module Responsibilities
| Directory | Responsibility | Three.js / DOM Allowed? |
| --- | --- | --- |
| `src/game/simulation/` | Game clock, passenger demand, authoritative `SimulationEngine`, Harare map data | **No** |
| `src/game/vehicles/` | Kombi archetypes, fleet state, customization schema, waypoint traversal | **No** |
| `src/game/routes/` | Harare 5-route definitions & loop math | **No** |
| `src/game/economy/` | Trip revenue, operating costs, headless route profitability | **No** |
| `src/game/employees/` | Drivers, conductors, 6 attributes, 5 personalities, wage helpers | **No** |
| `src/game/persistence/` | Versioned JSON snapshot (`serializer.ts` pure) + IndexedDB driver (`storage.ts`) | `storage.ts` only |
| `src/game/rendering/three/` | Orthographic isometric camera, dynamic Harare lighting, GLB loaders, textured 3D roads, rigged animated pedestrians, Raycaster selection, material-driven kombis | Yes |
| `src/game/ui/` | Commercial tycoon HUD (top bar, left nav rail, contextual right inspector, bottom clock/speed dock) | Yes |

## 3. World Scale & Coordinate Mapping
- `src/game/rendering/three/coords.ts` maps floating-point simulation grid coordinates `(gx, gy)` directly into Three.js real-world meters (`1 grid tile = 4.0 m × 4.0 m`, centered at grid `(9, 9) → World (0, 0, 0)`).
- Real-world asset proportions align cleanly: Toyota HiAce Kombi (`4.72 m × 1.78 m × 2.18 m`), Harare Central Commuter Rank (`21.5 m × 6.4 m`), 4-story Zambezi House (`11.2 m × 8.2 m × 13.6 m`), rigged pedestrians (`1.72 m`).

## 4. Rendering Quality, Optimization & Cleanup
- **Renderer:** `THREE.WebGLRenderer` with `antialias: true`, `ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFSoftShadowMap` (`2048 × 2048`), DPR capped at `2`.
- **Instancing & Sharing:** Repeated ground blocks and road markings use `THREE.InstancedMesh`; GLB geometries and authored PNG textures are loaded once and shared across clones; only per-vehicle paint/stripe/light materials and per-pedestrian outfit materials are cloned.
- **Telemetry & Disposal:** Real WebGL metrics (`fps`, `avgFrameMs`, `drawCalls`, `triangles`, `geometries`, `textures`) are reported on `window.__KOMBI_PERF__`, and `HarareThreeScene.dispose()` explicitly releases GPU geometries, materials, textures, mixers, and renderer context on unload.
