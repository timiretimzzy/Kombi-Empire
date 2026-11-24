# 10 — 3D Art Production Pipeline (`KE-D0-VR`)

## 1. Pipeline Philosophy
Following the `KE-D0-VR` visual recovery mandate, **Kombi Empire** replaces programmatic Canvas geometry with an **asset-based stylized 3D production pipeline**. Every building, commuter omnibus, rank structure, environmental prop, and animated character in the game world is a genuine authored (or properly licensed) 3D mesh loaded in **glTF 2.0 Binary (`.glb`)** format and rendered in real time via **Three.js (`0.187.0`)** with PBR materials, painted/authored PNG textures, real-time directional shadows, ambient/hemisphere lighting, and skeletal/keyframe animation.

### Strict Prohibitions
- **No** Canvas-drawn geometric blocks for buildings, kombis, ranks, or pedestrians.
- **No** inline SVG artwork as in-world game objects.
- **No** AI-generated images, AI-generated textures, or AI-generated 3D meshes.
- **No** flat single-color cubes presented as finished architecture.

---

## 2. Source-to-Runtime Asset Workflow

```mermaid
flowchart LR
    A["1. Texture Authoring<br/>PNG albedo / roughness / signage<br/>public/assets/textures/"] --> B["2. Blender 3D Modeling<br/>Editable .blend source files<br/>assets/source/blender/"]
    B --> C["3. UV Unwrap, Rig & Animate<br/>PBR Principled BSDF + Armatures<br/>Material-driven Kombi Paint Slots"]
    C --> D["4. glTF 2.0 (.glb) Export<br/>Y-up, meters scale, embedded PBR<br/>public/assets/models/"]
    D --> E["5. Three.js Runtime<br/>GLTFLoader + Orthographic Iso Camera<br/>Shadows, Raycasting, AnimationMixer"]
```

## 3. Directory & Naming Conventions
```text
assets/
├── source/
│   └── blender/
│       ├── scripts/                  # Reproducible Blender Python authoring scripts
│       ├── vehicles/                 # Editable .blend sources (e.g. hiace_kombi.blend)
│       ├── rank/                     # Editable .blend sources (harare_central_rank.blend)
│       ├── buildings/                # Editable .blend sources (zambezi_house.blend, etc.)
│       ├── characters/               # Editable rigged .blend sources (harare_commuter.blend)
│       └── props/                    # Editable .blend sources (jacaranda, stalls, lamps, etc.)
public/
└── assets/
    ├── models/
    │   ├── vehicles/                 # Runtime .glb files
    │   ├── rank/
    │   ├── buildings/
    │   ├── characters/
    │   └── props/
    └── textures/
        ├── buildings/                # Authored PNG brick, plaster, concrete, corrugated roofs
        ├── vehicles/                 # Livery stripes, plates, destination boards
        ├── environment/              # Asphalt, sidewalks, kerbs, red earth, market cobble
        └── signage/                  # Harare shopfront signs, rank bay boards, billboards
```

## 4. Technical Standards for Blender Exports (`.glb`)
- **Coordinate System:** Blender Z-up exported with glTF `+Y Up` enabled (`export_yup=True`).
- **World Scale:** `1.0 unit = 1.0 meter`. One simulation grid tile corresponds to `4.0 × 4.0 meters` in 3D world space so vehicles (`~4.7 m × 1.85 m × 2.15 m` Toyota HiAce), lanes (`~3.4 m`), pedestrians (`~1.72 m`), and multi-story buildings (`10–18 m`) have accurate, grounded real-world proportions!
- **Pivot Convention:** Origin `(0, 0, 0)` placed at ground-plane center (`Y = 0` at base contact) for buildings, props, and characters; vehicles centered on ground plane facing `+Z` (or `+X` documented per asset) for clean heading rotation.
- **Materials:** Principled BSDF (`glTF 2.0 PBR Metallic-Roughness`), non-metallic matte roughness (`0.75–0.92`) for brick/plaster/asphalt, glossy clear-like finish (`roughness 0.28–0.38`) for kombi body paint, realistic dark glass (`roughness 0.08`, subtle reflection) for windshields & shop windows, emissive material slots for headlights, brake lights, street lamps, and dusk windows.
- **Material-Driven & Modular Vehicle Assembly (`KE-D1`):** Three distinct sculpted Toyota HiAce `.glb` bodies (`hiace_old_h100`, `hiace_standard_h200`, `hiace_newer_quantum`) expose named material slots (`Kombi_PrimaryPaint`, `Kombi_StripePaint`, `Kombi_AccentTrim`, `Kombi_Headlight`, `Kombi_DRL`, `Kombi_Taillight`, `Kombi_Glass`, `Kombi_SeatFabric`, `Kombi_SeatAccent`) and mount 7 swappable 3D attachment `.glb`s (`wheel_steel`, `wheel_alloy`, `wheel_premium`, `roof_rack`, `roof_expedition`, `bumper_nudge`, `bumper_guard`) at generation-specific sockets via `modularKombiAssembler.ts`.
- **Draw-Call Optimization (`< 120` DC):** `staticEnvironmentBatcher.ts` collapses static buildings, props, ranks, and placed structures into vertex-colored PBR buckets + per-texture merged meshes; `groundBuilder.ts` instances road markings; `pedestrianSystem3d.ts` merges each rigged character's 6 glTF `SkinnedMesh` primitives into 1 vertex-colored `SkinnedMesh`. All `.glb` textures are WebP-compressed at export (`export_image_format='WEBP'`).
- **Resource Disposal:** Both `HarareThreeScene.dispose()` and `VehicleInspectorStudio3D.dispose()` track loaded geometries, materials, textures, and animation mixers for deterministic GPU cleanup.

## 5. Quality Gates
- **Gate A (`KE-D0-VR`):** Approved with conditions — established Blender 4.2 LTS → `.glb` → Three.js pipeline.
- **KE-D1 (Current Review Gate):** Modular 3-generation HiAce fleet, 7 swappable 3D components, interactive 3D Vehicle Inspection Studio, 7 buildable structures + construction site, Central Rank L1→L2→L3 visual progression, refined Jacarandas, draw-call reduction from 556 → 104 (`< 120` target met), and 12-shot Visual Review Package. **Halt and await PM/PO approval before KE-D2.**
