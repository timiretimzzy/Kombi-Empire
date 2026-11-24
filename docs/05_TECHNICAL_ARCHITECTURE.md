# 05 — Technical Architecture (`KE-D1`)

## 1. Architectural Overview
Kombi Empire maintains a **strictly layered, browser-native TypeScript architecture** built with Vite. The pure simulation engine owns all authoritative business state; the **Three.js (`0.187.0`) WebGL 3D presentation layer** (city viewport + interactive 3D Vehicle Inspection Studio) and commercial HUD consume immutable snapshots without mutating business logic.

```mermaid
flowchart TB
    subgraph Sim["Simulation Core (Pure TypeScript — Zero Three.js / DOM Imports)"]
        Clock["simulation/clock.ts<br/>GameClock (0x / 1x / 2x / 4x)"]
        Vehicles["vehicles/<br/>3 HiAce Gens, 27 Modular Parts, Garage Tx"]
        Construction["construction/<br/>Rank L1-L3, 7 Structures, Grid Collision"]
        Routes["routes/<br/>5 Harare Corridors"]
        Passengers["simulation/passengers.ts<br/>Demand Curves & Boarding"]
        Economy["economy/<br/>Revenue, Fuel, Wages, Profitability"]
        Employees["employees/<br/>Drivers, Conductors, Personalities"]
        World["simulation/engine.ts<br/>Authoritative SimulationEngine"]
    end

    subgraph Art["Blender 4.2 LTS 3D Asset Pipeline (31 GLBs)"]
        Tex["public/assets/textures/<br/>Authored PNG PBR & Harare Signage"]
        Blend["assets/source/blender/<br/>Editable .blend Source Files"]
        GLB["public/assets/models/<br/>WebP-Compressed glTF 2.0 (.glb)"]
        Tex --> Blend --> GLB
    end

    subgraph Pres["Three.js 3D Presentation Layer (src/game/rendering/three/)"]
        Loaders["loaders/assetLoader.ts<br/>Shared GLTFLoader + TextureLoader"]
        Batch["environment/staticEnvironmentBatcher.ts<br/>Vertex-Color & Texture Mesh Batcher"]
        Kombi3D["vehicles/modularKombiAssembler.ts<br/>Batched Modular HiAce + Swappable Parts"]
        Studio3D["vehicles/vehicleInspector3d.ts<br/>Interactive 360° 3D Inspection Studio"]
        Const3D["environment/constructionRenderer3d.ts<br/>Rank L1-L3 + Structures + 3D Ghost"]
        Anim["animation/pedestrianSystem3d.ts<br/>1-DC Merged Vertex-Color SkinnedMesh"]
        Scene["scene/harareThreeScene.ts<br/>WebGLRenderer (< 120 Draw Calls)"]
        HUD["ui/hud.ts & ui/garageModal.ts<br/>Garage Studio, Build Mode & Rank HUD"]
    end

    GLB --> Loaders
    Tex --> Loaders
    World --> Scene
    Scene --> Loaders
    Scene --> Batch
    Scene --> Kombi3D
    Scene --> Const3D
    Scene --> Anim
    Loaders --> Studio3D
    Kombi3D --> Studio3D
    Studio3D --> HUD
    World --> HUD
```

## 2. Module Responsibilities
| Directory | Responsibility | Three.js / DOM Allowed? |
| --- | --- | --- |
| `src/game/simulation/` | Game clock, passenger demand, authoritative `SimulationEngine`, Harare map data | **No** |
| `src/game/vehicles/` | 3 HiAce archetypes, 27 modular parts, garage purchase/sell/install/repair/refuel | **No** |
| `src/game/construction/` | Rank L1–L3 specs, 7 buildable structure defs, rotated footprint & collision validator | **No** |
| `src/game/routes/` | Harare 5-route definitions & loop math | **No** |
| `src/game/economy/` | Trip revenue, operating costs, headless route profitability | **No** |
| `src/game/employees/` | Drivers, conductors, 6 attributes, 5 personalities, wage helpers | **No** |
| `src/game/persistence/` | Versioned JSON snapshot (`SaveSnapshotV2` + V1→V2 migration in `serializer.ts`) + IndexedDB (`storage.ts`) | `storage.ts` only |
| `src/game/rendering/three/` | Orthographic isometric camera, dynamic Harare lighting, shared GLB loader, static mesh batching, modular kombi assembler, 3D Inspection Studio, Rank/Structure/Ghost renderer, 1-DC skinned pedestrians | Yes |
| `src/game/ui/` | Commercial tycoon HUD, Garage & 3D Inspection modal, Build Mode palette/banner, Rank & Structure inspectors | Yes |

## 3. World Scale & Coordinate Mapping
- `src/game/rendering/three/coords.ts` maps floating-point simulation grid coordinates `(gx, gy)` directly into Three.js real-world meters (`1 grid tile = 4.0 m × 4.0 m`, centered at grid `(9, 9) → World (0, 0, 0)`).
- Real-world asset proportions align cleanly: Old HiAce H100 (`4.68 m`), Standard HiAce H200 (`5.16 m`), Newer HiAce Quantum (`5.24 m`), Harare Central Rank (`21.5 m × 6.4 m`), 4-story Zambezi House (`11.2 m × 8.2 m × 13.6 m`), rigged pedestrians (`1.72 m`).

## 4. Rendering Quality, Draw-Call Optimization (`< 120` DC) & Cleanup
- **Renderer:** `THREE.WebGLRenderer` with `antialias: true`, `ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFSoftShadowMap` (`2048 × 2048`), DPR capped at `1.75`, throttled shadow-map refresh (`~2.5 Hz` while driving; on-demand on build/rank/time changes).
- **Draw-Call Batching (556 → 104 Draw Calls, `-81.3%`):**
  1. `staticEnvironmentBatcher.ts` collapses all 40+ static Harare buildings & props into 4 vertex-colored PBR buckets plus 1 mesh per unique textured material.
  2. `groundBuilder.ts` batches all road dashes, zebra crossings, speed humps, and bay lines into 3 shared `THREE.InstancedMesh` draws.
  3. `modularKombiAssembler.ts` caches merged body & attachment templates per GLB, merging static dark/chrome sub-meshes and only cloning customizable paint/light/glass/seat materials.
  4. `pedestrianSystem3d.ts` merges each rigged character's 6 glTF `SkinnedMesh` primitives into 1 vertex-colored `SkinnedMesh` (`1` draw call per animated skeletal commuter).
- **Telemetry & Disposal:** Real WebGL metrics (`fps`, `avgFrameMs`, `drawCalls`, `triangles`, `geometries`, `textures`) are exposed on `window.__KOMBI_PERF__`; `VehicleInspectorStudio3D.dispose()` and `HarareThreeScene.dispose()` deterministically release GPU resources.
