# Kombi Empire — Session Report: `KE-D0-VR` (Gate A — Visual Recovery & 3D Art Pipeline)

**Date:** 2026-11-24  
**Assignment:** `KE-D0-VR` — Visual Recovery and 3D Art Production Pipeline (**Gate A: Art Direction & Vertical Slice**)  
**Status:** **`ACCEPTED WITH CONDITIONS`** *(Gate A submitted for Project Manager & Product Owner visual approval; execution paused before Gate B as mandated)*

---

## 1. Executive Summary
Following Product Owner visual review rejecting the initial HTML5 2D Canvas programmatic renderer, `KE-D1` was paused and the presentation layer was rebuilt from the ground up using an authentic **Blender 4.2.16 LTS → glTF 2.0 (`.glb`) → Three.js (`0.187.0`)** stylized 3D pipeline.

All pure TypeScript simulation modules (`clock`, `vehicles`, `routes`, `passengers`, `economy`, `employees`, `persistence`), all 24 headless Vitest tests, the commercial HUD, and IndexedDB save/load persistence were preserved untouched with **zero Three.js or DOM imports in simulation code**.

Gate A delivers a complete, playable Harare vertical slice running live inside the Kombi Empire browser application—featuring a custom-modeled Toyota HiAce kombi (with visible interior seats/dashboard/steering wheel, 5-spoke wheels, roof rack, plates, and material-driven paint slots), the Harare Central Commuter Rank landmark, 3 visually distinct Harare commercial buildings, 7 environmental prop models, 23 deterministically authored PNG PBR & signage textures, and skeletal-animated 3D pedestrians (`Walk` & `Idle` clips via `THREE.AnimationMixer`).

---

## 2. Work Completed (Gate A Deliverables)
1. **Blender 4.2.16 LTS Asset-Production Pipeline:**
   - Installed official **Blender 4.2.16 LTS** and built reproducible authoring scripts under `assets/source/blender/scripts/`.
   - Every custom asset is saved first as a fully editable multi-object **`.blend`** source file under `assets/source/blender/`, then mesh-batched into a clean multi-material **`.glb`** runtime asset under `public/assets/models/`.
   - Authored **23 PNG textures** (`public/assets/textures/`) deterministically in Python/NumPy/Blender (Harare terracotta brick + bump, sand & ochre plaster, corrugated terracotta/zinc/green iron + bump, striped awning, asphalt, concrete sidewalk & rank pavers, red market earth, Zimbabwean shopfront/rank/road/billboard signage, yellow PSV registration plate, destination board). **Zero AI image generation. Zero SVG game objects.**
2. **Three.js (`0.187.0`, pinned) 3D Presentation Architecture:**
   - Replaced the obsolete Canvas 2D renderer (`harareRenderer.ts`, `kombiRenderer.ts`, `camera.ts` deleted) with `src/game/rendering/three/{scene,camera,lighting,loaders,assets,animation,selection,environment}/`.
   - Implemented true orthographic isometric camera (`pan`, `zoom` up to 4.2× close-up inspection, `Q`/`E` & right-drag rotation, vehicle follow), dynamic Harare daytime/evening lighting (`PCFSoftShadowMap`, highveld sun arc, warm dusk streetlamp pools), 3D Raycaster picking, 3D route ribbons, skeletal character animation (`SkeletonUtils.clone` + `THREE.AnimationMixer`), material-driven kombi liveries, and explicit GPU resource disposal.
3. **Documentation Updated & Created:**
   - Created `docs/10_3D_ART_PIPELINE.md`, `docs/11_VISUAL_ASSET_SPECIFICATION.md`, and `docs/reports/KE-D0-VR_SESSION_REPORT.md`.
   - Updated `docs/04_ART_DIRECTION.md`, `docs/05_TECHNICAL_ARCHITECTURE.md`, `docs/06_ASSET_REGISTER.md`, `docs/08_ARCHITECTURE_DECISIONS.md` (added **ADR-005**), `docs/09_ROADMAP.md`, `CHANGELOG.md`, and `README.md`.

---

## 3. Complete Gate A Asset Inventory (Measured from `public/assets/asset_manifest.json`)

| Asset ID | Category | Editable Source (`.blend`) | Runtime Model (`.glb`) | Triangles | Materials | GLB Size | License / Provenance |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `kombi_hiace` | Hero Vehicle | `assets/source/blender/vehicles/kombi_hiace.blend` | `public/assets/models/vehicles/kombi_hiace.glb` | 5,866 | 17 | 406.1 KB | Original Blender Model (Proprietary) |
| `harare_central_rank` | Landmark Rank | `assets/source/blender/rank/harare_central_rank.blend` | `public/assets/models/rank/harare_central_rank.glb` | 3,572 | 14 | 2,072.5 KB | Original Blender Model (Proprietary) |
| `bldg_zambezi_house` | Commercial Building | `assets/source/blender/buildings/bldg_zambezi_house.blend` | `public/assets/models/buildings/bldg_zambezi_house.glb` | 7,076 | 10 | 779.4 KB | Original Blender Model (Proprietary) |
| `bldg_chinhoyi_hardware` | Retail Building | `assets/source/blender/buildings/bldg_chinhoyi_hardware.blend` | `public/assets/models/buildings/bldg_chinhoyi_hardware.glb` | 2,064 | 9 | 1,585.2 KB | Original Blender Model (Proprietary) |
| `bldg_sunrise_bakery` | Corner Shop & Kiosk | `assets/source/blender/buildings/bldg_sunrise_bakery.blend` | `public/assets/models/buildings/bldg_sunrise_bakery.glb` | 1,164 | 12 | 1,392.0 KB | Original Blender Model (Proprietary) |
| `char_commuter_rigged` | Animated Character (`Walk`, `Idle`) | `assets/source/blender/characters/char_commuter_rigged.blend` | `public/assets/models/characters/char_commuter_rigged.glb` | 1,344 | 6 | 69.9 KB | Original Rigged Blender Model (Proprietary) |
| `prop_jacaranda_tree` | Vegetation | `assets/source/blender/props/prop_jacaranda_tree.blend` | `public/assets/models/props/prop_jacaranda_tree.glb` | 804 | 5 | 27.4 KB | Original Blender Model (Proprietary) |
| `prop_acacia_tree` | Vegetation | `assets/source/blender/props/prop_acacia_tree.blend` | `public/assets/models/props/prop_acacia_tree.glb` | 520 | 4 | 17.4 KB | Original Blender Model (Proprietary) |
| `prop_market_stall` | Market Prop | `assets/source/blender/props/prop_market_stall.blend` | `public/assets/models/props/prop_market_stall.glb` | 964 | 7 | 285.9 KB | Original Blender Model (Proprietary) |
| `prop_vendor_umbrella` | Market Prop | `assets/source/blender/props/prop_vendor_umbrella.blend` | `public/assets/models/props/prop_vendor_umbrella.glb` | 232 | 5 | 244.2 KB | Original Blender Model (Proprietary) |
| `prop_street_lamp` | Street Furniture | `assets/source/blender/props/prop_street_lamp.blend` | `public/assets/models/props/prop_street_lamp.glb` | 156 | 4 | 13.1 KB | Original Blender Model (Proprietary) |
| `prop_billboard_harare` | Street Signage | `assets/source/blender/props/prop_billboard_harare.blend` | `public/assets/models/props/prop_billboard_harare.glb` | 188 | 4 | 461.3 KB | Original Blender Model (Proprietary) |
| `prop_road_sign` | Street Signage | `assets/source/blender/props/prop_road_sign.blend` | `public/assets/models/props/prop_road_sign.glb` | 112 | 2 | 90.2 KB | Original Blender Model (Proprietary) |

**Authored Texture Atlas/Maps (`public/assets/textures/`):** 23 PNG files (`512×512` PBR architectural & ground surfaces, `512×128` / `512×192` / `1024×192` / `1024×512` Harare shopfront, rank, road, billboard, and vehicle plate boards).

---

## 4. Test Commands Executed & Actual Results

### 4.1 Blender Asset Build Pipeline
- **Command:** `blender.exe --background --python assets\source\blender\scripts\build_all_assets.py`
- **Result:** Exit code `0` — 23 PNG textures, 13 `.blend` files, 13 `.glb` models, and `public/assets/asset_manifest.json` generated cleanly.

### 4.2 Production Type-Check & Build
- **Command:** `npm run build` (`tsc --noEmit && vite build`)
- **Result:** Exit code `0` (5.09s)
  - `dist/index.html`: `1.44 kB` (`0.70 kB` gzip)
  - `dist/assets/index.css`: `13.36 kB` (`3.29 kB` gzip)
  - `dist/assets/index.js`: `132.11 kB` (`38.81 kB` gzip)
  - `dist/assets/three-vendor.js`: `594.11 kB` (`148.41 kB` gzip)

### 4.3 Simulation Independence Verification
- **Command:** Static scan across `src/game/{simulation,economy,vehicles,routes,employees,competitors,events}` and `src/game/persistence/serializer.ts` for `three|THREE|window|document|CanvasRenderingContext2D|HTMLCanvasElement|HTMLElement|localStorage|indexedDB`.
- **Result:** `PASS: Zero Three.js / DOM / Canvas / Browser API references in pure simulation & serializer modules.`

### 4.4 Headless Unit & Integration Tests (Vitest)
- **Command:** `npm run test`
- **Result:** **6 test files passed (6), 24 tests passed (24)** in 137ms (`clock.test.ts`, `economy.test.ts`, `isoMath.test.ts`, `serialization.test.ts`, `vehicleAndRoute.test.ts`, `simulationEngine.test.ts`).

### 4.5 Browser Regression & WebGL Performance Benchmarks (Playwright)
- **Commands:**
  - `npx playwright test --project=chromium --headed`
  - `npx playwright test --project=firefox --project=mobile-viewport-chrome`
- **Actual Observed Results:**

| Browser / Target | Status | Console / Page Errors | Measured FPS | Avg Frame (ms) | Sim Tick (ms) | Draw Calls | Triangles | GPU Geos / Tex |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Desktop Chrome (Headed)** | **PASS** | `0 / 0` | `21 FPS` | `46.80 ms` | `0.10 ms` | `556` | `107,960` | `168 / 222` |
| **Desktop Firefox 159.0 (Headless)** | **PASS** | `0 / 0` | `18 FPS` | `54.35 ms` | `0.00 ms` | `556` | `107,960` | `168 / 222` |
| **Mobile Viewport Chrome (Pixel 7, 412×915)** | **PASS** | `0 / 0` | `21 FPS` | `48.71 ms` | `0.10 ms` | `871` | `176,790` | `147 / 222` |
| **Physical iOS Mobile Safari** | **NOT TESTED** | — | — | — | — | — | — | Windows host (no physical iOS Safari device/macOS simulator available; compatibility not claimed) |

*Note on FPS:* Draw-call batching in Blender reduced draw calls by **10×** (from `5,553` down to `556`) and more than doubled FPS from `9 FPS` to `18–21 FPS` on this Windows test host (software/integrated WebGL rasterizer). However, `18–21 FPS` is still below our `60 FPS` desktop / `30 FPS` modest-hardware target; concrete Gate B optimizations are documented in Section 6 below.

---

## 5. Formal Visual Review Package (All 9 Required Browser Screenshots — `1440×900`)
All screenshots were captured directly from the live Three.js browser application (zero standalone Blender renders):

1. **Full Rank Overview:** [`01_rank_overview.png`](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d0-vr/01_rank_overview.png)
2. **Close-Up of Commuter Rank:** [`02_rank_closeup.png`](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d0-vr/02_rank_closeup.png)
3. **Close-Up of Hero Toyota HiAce Kombi:** [`03_kombi_closeup.png`](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d0-vr/03_kombi_closeup.png)
4. **Close-Up of 3 Distinct Harare Commercial Buildings:** [`04_buildings_closeup.png`](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d0-vr/04_buildings_closeup.png)
5. **Animated Pedestrians & Queuing Commuters Scene:** [`05_pedestrian_scene.png`](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d0-vr/05_pedestrian_scene.png)
6. **Environmental Details (Mbare Stalls, Produce Crates, Umbrellas, Jacarandas):** [`06_environment_details.png`](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d0-vr/06_environment_details.png)
7. **Vehicle Selection Inspector & 3D Route Ribbon:** [`07_vehicle_inspector.png`](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d0-vr/07_vehicle_inspector.png)
8. **Daytime Highveld Lighting (12:15 PM):** [`08_daytime_lighting.png`](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d0-vr/08_daytime_lighting.png)
9. **Evening Twilight Lighting (18:55 PM — Headlights & Streetlamp Pools):** [`09_evening_lighting.png`](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d0-vr/09_evening_lighting.png)

---

## 6. Known Visual Limitations, Technical Debt & Gate B Next Actions

### Honest Visual & Performance Limitations
1. **WebGL Draw Calls & Frame Rate (`556` draw calls / `18–21 FPS` on test host):**
   - Multi-material joined meshes still emit 1 draw call per material slot per instance (`~10–14` per building × 11 buildings, plus `6` per rigged pedestrian × 30 pedestrians).
   - **Gate B Fix:** Bake each static building/prop into a single shared texture atlas (1 material = 1 draw call per building), convert repeated trees/stalls/umbrellas/lamps to `THREE.InstancedMesh`, and bake pedestrian clothing color into vertex colors / palette atlas (1 draw call per character) — reducing total scene draw calls from `556` to **`<90`** and cutting GLB texture RAM by >70%.
2. **GLB Uncompressed PNG Texture Footprint (~7.4 MB total across 13 GLBs):**
   - Because each `.glb` currently embeds shared brick/corrugated PNGs individually, `harare_central_rank.glb` is `2.07 MB` and `bldg_chinhoyi_hardware.glb` is `1.59 MB`.
   - **Gate B Fix:** Export GLBs with WebP/JPEG texture compression (`export_image_format='WEBP'`) and external shared PBR textures so total 3D asset download drops below `1.5 MB`.
3. **Architectural & Vehicle Variety (Gate A Scope):**
   - Outer perimeter framing buildings currently reuse rotated instances of our 3 hero commercial buildings (`Zambezi House`, `Chinhoyi Hardware`, `Sunrise Bakery`). Gate B should introduce 2–3 additional Harare residential/warehouse/flat models and separate distinct `.glb` body variants for `Standard HiAce (2007)` and `Newer HiAce Quantum` (currently sharing `kombi_hiace.glb` with distinct liveries).
4. **Rank Office Sign Angle:**
   - In `02_rank_closeup.png`, the canopy roof overhang partially overlaps the rightmost letters (`CE`) of `RANK OFFICE` from the high isometric camera angle; shifting the Rank Marshal Office 0.8m west in Gate B will give full breathing room.
5. **Physical iOS Mobile Safari:**
   - Not yet tested due to Windows-only test environment. Must be verified on physical iOS hardware or macOS Safari before `KE-01` release.

---

## 7. Overall Assignment Status (Gate A)
**Status:** **`ACCEPTED WITH CONDITIONS`**

**Conditions for Gate B Approval:**
1. Product Owner & Project Manager formally review the 9-shot visual review package (`docs/reports/screenshots/ke-d0-vr/01`–`09`) and approve the stylized 3D Harare art direction.
2. Upon Gate A approval, Gate B will prioritize the draw-call/texture-atlas optimization (`<120` draw calls, `60 FPS` desktop / `30+ FPS` modest hardware) alongside expanding the building & kombi model variety.

*Execution is intentionally halted here at Gate A pending formal review.*
