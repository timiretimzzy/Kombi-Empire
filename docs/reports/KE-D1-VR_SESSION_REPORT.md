# Session Report — Assignment `KE-D1-VR`: Hero Vehicle Visual Refinement

| Field | Value |
| --- | --- |
| **Assignment** | `KE-D1-VR` — Hero Vehicle Visual Refinement (Mandatory Visual Gate before `KE-D2`) |
| **Date** | 2026-11-25 |
| **Status** | **`ACCEPTED WITH CONDITIONS`** *(All 3 Toyota HiAce generations, revolved wheels, automotive PBR clearcoat/IBL materials, 6-view studio captures, Blender Cycles + live WebGL comparisons, 33/33 Vitest tests, and 4/4 Playwright browser suites pass at 103 draw calls on Desktop Chrome/Firefox and 87 on Mobile Chrome. Condition: physical Apple iOS Mobile Safari cannot be directly tested on this Windows host, and headless Playwright WebGL runs via software SwiftShader rather than dedicated desktop GPU hardware.)* |
| **Scope Compliance** | Strictly limited to **vehicle 3D art quality, wheels, interiors, automotive PBR shading, and verification views**. Garage UI layout, customization economy/architecture, construction system, rank progression, and Save Schema V2 were preserved untouched. `KE-D2` was **not** started. |

---

## 1. Executive Summary of Visual Refinements

In response to the Product Owner's `KE-D1` visual review ("the vehicles still look like low-poly representations of vans rather than convincing Toyota HiAce models"), all three Toyota HiAce generations, all three swappable wheel assemblies, and the four accessory attachments were completely re-authored in **Blender 4.2.16 LTS** (`assets/source/blender/scripts/build_kombis_modular.py`) and paired with upgraded **Three.js automotive physical PBR & studio IBL rendering**:

1. **Sculpted Automotive Shells (`Catmull-Clark Subdivision Surface`):** Replaced boxy primitives with smoothly contoured automotive body shells featuring realistic tumblehome curvature, distinct roofline profiles, boolean-carved semicircular wheel wells with recessed inner arch liners and sculpted arch eyebrow flares, and flush recessed windshields & side windows with rubber gaskets, blacked-out pillars, and sliding window mullions.
2. **Three Unmistakably Distinct Toyota HiAce Generations (Recognizable Without Text):**
   - **1998 Toyota HiAce H100 High-Roof (`hiace_old_h100.glb` — 10,362 tris):** Bulbous cab-over nose, chrome horizontal slatted grille with center badge, recessed square halogen headlamps + wrap-around amber corner turn signals, deep matte-black wrap bumper, domed high-roof with twin amber brow marker lamps and twin upper roof skylights, vertical B-pillar intake vent, 2 large rounded side windows, and horizontal sliding door track.
   - **2007 Toyota HiAce H200 Siyaya / Commuter (`hiace_standard_h200.glb` — 10,943 tris):** Long-wheelbase (`5.32 m`) commuter body with stepped front nose, 2-bar dark-backed chrome grille, tall crystal headlights, signature stepped-down front cab door window, swept-down leading passenger glass across 4 sliding window bays, black sliding door track, chrome wing mirrors, stainless side step rail, vertical corner taillights, and realistic metallic-satin lime paint (`#5DA62A`, replacing plastic neon green).
   - **2018+ Toyota HiAce Quantum / H300 Executive (`hiace_newer_quantum.glb` — 12,070 tris):** True modern **semi-bonnet** front hood (`5.26 m L × 1.92 m W × 2.02 m H`) with forward-positioned front axle, swept-back angular LED DRL headlamps flowing into a two-tier chrome wing bar and wide gloss-black slatted trapezoid grille, tall vertical gloss-black fog & LED DRL cheek bezels, steeply dipped front cab window, modern 3-pane executive glasshouse with curved upswept front corner, roof antenna, rear roof aero spoiler with red third brake light, and bolstered black/tan executive cabin seats.
3. **Real Revolved Automotive Wheels (32-Segment Profiles + 4-Instance Draw-Call Batching):**
   - `wheel_steel.glb` (`2,084` tris): contoured bulging tire sidewalls, circumferential tread grooves, concave stamped steel rim dish, 12 circular vent holes, center dust cap, and 6 lug nuts.
   - `wheel_alloy.glb` (`2,484` tris): classic Zimbabwean/SA Siyaya deep-dish chrome wheel with crisp whitewall sidewall ring, 10 radial vent cutouts, and chrome center spinner hub.
   - `wheel_premium.glb` (`2,412` tris): 10-spoke bi-tone machined executive alloy wheel with visible internal ventilated brake rotor and brake caliper.
4. **Detailed Visible RHD Interiors:** Multi-tier right-hand-drive dashboard with instrument binnacle, 3-spoke torus steering wheel, gear shifter, interior door trim cards, sculpted front & passenger seats with side bolsters and twin chrome headrest posts, `MBARE - CBD` dash placard, and interior rearview mirror (Quantum) cleanly visible through reflective translucent glass.
5. **Automotive Physical PBR & Performance Discipline (`103` Draw Calls):**
   - Upgraded `Kombi_PrimaryPaint` & `Kombi_StripePaint` to `THREE.MeshPhysicalMaterial` automotive clearcoat, upgraded `Kombi_Glass` to glossy reflective `MeshPhysicalMaterial`, added `RoomEnvironment` PMREM reflections in both the 3D Inspection Studio (`vehicleInspector3d.ts`) and Harare city scene (`harareThreeScene.ts`), and separated static & attachment geometry into Matte Rubber vs Gleaming Chrome (`metalness: 0.96`) vs true Emissive buckets.
   - Mounted each kombi's 4 wheels via `THREE.InstancedMesh` (`1` DC for all 4 matte tires + `1` DC for all 4 chrome/alloy rims = `2` DC per kombi instead of `8`), reducing initial Harare Central Rank scene draw calls from `121` back down to **`103` draw calls** on Desktop Chrome & Firefox and **`87` draw calls** on Mobile Viewport Chrome (well below the `< 120` milestone budget).

---

## 2. Updated Vehicle & Component Asset Manifest (`public/assets/asset_manifest.json`)

All 10 refined vehicle/component models preserve editable `.blend` source files under `assets/source/blender/` and WebP-compressed runtime `.glb` exports under `public/assets/models/`:

| Asset ID | Editable Source (`.blend`) | Runtime Export (`.glb`) | Triangles | Material Slots | File Size |
| --- | --- | --- | ---: | ---: | ---: |
| `hiace_old_h100` | [hiace_old_h100.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/vehicles/hiace_old_h100.blend) | [hiace_old_h100.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/vehicles/hiace_old_h100.glb) | 10,362 | 19 | 593.6 KB |
| `hiace_standard_h200` | [hiace_standard_h200.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/vehicles/hiace_standard_h200.blend) | [hiace_standard_h200.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/vehicles/hiace_standard_h200.glb) | 10,943 | 19 | 622.5 KB |
| `hiace_newer_quantum` | [hiace_newer_quantum.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/vehicles/hiace_newer_quantum.blend) | [hiace_newer_quantum.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/vehicles/hiace_newer_quantum.glb) | 12,070 | 20 | 710.5 KB |
| `wheel_steel` | [wheel_steel.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/components/wheel_steel.blend) | [wheel_steel.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/components/wheel_steel.glb) | 2,084 | 4 | 80.7 KB |
| `wheel_alloy` | [wheel_alloy.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/components/wheel_alloy.blend) | [wheel_alloy.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/components/wheel_alloy.glb) | 2,484 | 4 | 93.4 KB |
| `wheel_premium` | [wheel_premium.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/components/wheel_premium.blend) | [wheel_premium.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/components/wheel_premium.glb) | 2,412 | 4 | 106.9 KB |
| `roof_rack` | [roof_rack.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/components/roof_rack.blend) | [roof_rack.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/components/roof_rack.glb) | 536 | 5 | 32.4 KB |
| `roof_expedition` | [roof_expedition.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/components/roof_expedition.blend) | [roof_expedition.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/components/roof_expedition.glb) | 668 | 4 | 41.2 KB |
| `bumper_nudge` | [bumper_nudge.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/components/bumper_nudge.blend) | [bumper_nudge.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/components/bumper_nudge.glb) | 276 | 2 | 15.2 KB |
| `bumper_guard` | [bumper_guard.blend](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/components/bumper_guard.blend) | [bumper_guard.glb](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/public/assets/models/components/bumper_guard.glb) | 356 | 3 | 26.9 KB |

---

## 3. Mandatory Visual Evidence Package

### 3.1 Blender Cycles Source Comparison Sheets (`docs/reports/screenshots/ke-d1-vr/blender/`)
Rendered directly from the authored `.blend` scenes via [render_ke_d1_vr_previews.py](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/scripts/render_ke_d1_vr_previews.py) at consistent scale, angles, and studio lighting:
- **Front Orthographic 3-Generation Lineup:** [comparison_front_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/blender/comparison_front_ortho.png)
- **Front 3/4 3-Generation Lineup:** [comparison_front34.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/blender/comparison_front34.png)
- **Side Orthographic 3-Generation Lineup:** [comparison_side_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/blender/comparison_side_ortho.png)
- **Rear 3/4 3-Generation Lineup:** [comparison_rear34.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/blender/comparison_rear34.png)

### 3.2 Live Browser-Game WebGL Comparison Sheets, Garage UI & Harare City Scene (`docs/reports/screenshots/ke-d1-vr/browser/`)
Captured from the live built Three.js application via [ke_d1_vr_vehicles.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_d1_vr_vehicles.spec.ts):
- **Live WebGL 3-Generation Front 3/4 Comparison:** [comparison_browser_front34.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/comparison_browser_front34.png)
- **Live WebGL 3-Generation Side Orthographic Comparison:** [comparison_browser_side_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/comparison_browser_side_ortho.png)
- **Full Garage Studio UI (H200 Siyaya):** [garage_studio_h200_ui.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/garage_studio_h200_ui.png)
- **Refined H200 Siyaya Operating in Harare Central Rank:** [city_kombi_refined.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/city_kombi_refined.png)

### 3.3 Six Mandatory Live WebGL Inspection Angles × All 3 HiAce Generations (18 Views)

| View Angle | 1998 Old HiAce (H100 High-Roof) | 2007 Standard HiAce (H200 Siyaya) | 2018+ Newer HiAce (Quantum Executive) |
| --- | --- | --- | --- |
| **1. Front Orthographic** | [h100_01_front_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h100_01_front_ortho.png) | [h200_01_front_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h200_01_front_ortho.png) | [quantum_01_front_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/quantum_01_front_ortho.png) |
| **2. Front 3/4** | [h100_02_front34.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h100_02_front34.png) | [h200_02_front34.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h200_02_front34.png) | [quantum_02_front34.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/quantum_02_front34.png) |
| **3. Side Orthographic** | [h100_03_side_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h100_03_side_ortho.png) | [h200_03_side_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h200_03_side_ortho.png) | [quantum_03_side_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/quantum_03_side_ortho.png) |
| **4. Rear 3/4** | [h100_04_rear34.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h100_04_rear34.png) | [h200_04_rear34.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h200_04_rear34.png) | [quantum_04_rear34.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/quantum_04_rear34.png) |
| **5. Rear Orthographic** | [h100_05_rear_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h100_05_rear_ortho.png) | [h200_05_rear_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h200_05_rear_ortho.png) | [quantum_05_rear_ortho.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/quantum_05_rear_ortho.png) |
| **6. Interior Cabin Close-Up** | [h100_06_interior.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h100_06_interior.png) | [h200_06_interior.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/h200_06_interior.png) | [quantum_06_interior.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d1-vr/browser/quantum_06_interior.png) |

*The 13 existing `KE-D1` verification screenshots under `docs/reports/screenshots/ke-d1/` were also refreshed automatically during the Playwright run using the refined `KE-D1-VR` fleet models.*

---

## 4. Verification Results & Live Telemetry

### 4.1 Build, Simulation Independence & Headless Unit/Integration Tests
- **`npm run build` (`tsc --noEmit && vite build`):** Exited `0` cleanly (`dist/assets/index-CH4BFMwq.js` `232.53 kB` / `65.51 kB` gzip; `dist/assets/three-vendor-CTYmmvxv.js` `599.79 kB` / `149.70 kB` gzip).
- **`npm run test` (`vitest run`):** **`8/8` test files passed, `33/33` tests passed** in `4.42s` (covering clock, economy, isoMath, vehicles/routes, modular vehicle customization, construction & rank progression, Save Schema V1→V2 migration, and full simulation engine integration).
- **Simulation Independence Check:** `Select-String` across `src/game/{simulation,economy,vehicles,routes,employees,construction,competitors,events}` and `src/game/persistence/serializer.ts` confirmed **0 imports or runtime references** to DOM, Canvas, PixiJS, Three.js, or UI layers (1 comment-only match in `components.ts:34`).

### 4.2 Cross-Browser Playwright Execution (`npm run test:browser`)
All **4 active Playwright test suites PASSED** (`2` intentionally skipped on non-Chromium screenshot capture projects), with **zero console errors and zero uncaught page errors**:

| Browser Target | Initial Scene Draw Calls | Developed Rank L3 Draw Calls | Triangles (Base / Dev) | Sim Tick | Headless Software FPS (Base / Dev) | Status |
| --- | ---: | ---: | --- | ---: | --- | --- |
| **Desktop Chrome** (`chromium`) | **103** (`< 120` target) | 127 | 126,377 / 130,873 | 0.1 ms | 7 / 18 FPS *(SwiftShader)* | **PASS** (2/2 specs) |
| **Desktop Firefox** (`firefox`) | **103** (`< 120` target) | 105 | 126,377 / 129,489 | 0–1 ms | 19 / 20 FPS *(Software WebGL)* | **PASS** (1/1 spec) |
| **Mobile Viewport Chrome** (`390×844`) | **87** (`< 120` target) | 79 | 114,207 / 107,560 | 0.1 ms | 38 / 24 FPS *(SwiftShader)* | **PASS** (1/1 spec) |
| **Physical iOS Safari** | — | — | — | — | — | *Not directly testable on Windows host* |

---

## 5. Defects Caught & Fixed During `KE-D1-VR`

1. **glTF Default `emissiveIntensity = 1` on Black-Emissive Parts:** `GLTFLoader` initializes `emissiveIntensity = 1` on every `MeshStandardMaterial` even when `emissive` is `(0,0,0)`. Checking only `mat.emissiveIntensity > 0.5` initially routed matte tires and roof racks into the emissive bucket. Fixed in `modularKombiAssembler.ts` by requiring BOTH `mat.emissiveIntensity > 0.25` AND non-zero `mat.emissive.{r,g,b} > 0.1`.
2. **Interior Headliner Poke-Through & Wheel Liner Clipping:** Tightened `Int_Headliner` Y-bounds inside the sloped front roof brow and clipped lower vertices on inner `WheelLiner` cylinders so zero geometry protrudes beneath rear tires or above windshields.
3. **Rear Registration Plate Orientation:** Rotated rear license plates by `180°` around Z so `AEK 4821` reads cleanly left-to-right from the rear on all 3 generations.
4. **2-Draw-Call Overrun After Splitting Matte Tire vs Chrome Rim (`121` → `103` DC):** Resolved by instancing all 4 wheels per kombi via `THREE.InstancedMesh` (saving 6 draw calls per kombi = 18 draw calls across the 3-vehicle initial fleet).

---

## 6. Stage Gate Status & Next Step

- **Review Gate:** Halting here at the **`KE-D1-VR` Hero Vehicle Visual Review Gate**.
- **`KE-D2` (Operational Core: Multi-Route Dispatch, Driver/Conductor Crew Gameplay, Breakdowns & Maintenance Loops):** Not started; awaiting Product Owner visual sign-off on the refined H100, H200 Siyaya, and Quantum models.
