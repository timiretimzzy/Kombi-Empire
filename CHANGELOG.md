# Changelog

All notable changes to **Kombi Empire** are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added & Optimized — Assignment KE-D1 (Modular Vehicles, 3D Inspection, World Construction & Draw-Call Optimization)
- **Three Distinct Blender-Modeled Toyota HiAce Generations (`build_kombis_modular.py`):**
  - `hiace_old_h100.glb` (1998 H100 High-Roof — flat nose, matte bumper, amber corners, domed roof + twin brow lamps).
  - `hiace_standard_h200.glb` (2007 H200 Siyaya — chrome twin-bar grille, tall clear headlights, stepped cab door window, chrome mirrors, side step rails).
  - `hiace_newer_quantum.glb` (2018+ H200 Facelift Quantum — sweeping facelift grille, angular LED DRL headlights, gloss-black lower air dam, arch flares, rear aero spoiler, executive seats).
- **Modular Vehicle Customization & Garage System (`src/game/vehicles/components.ts`, `garage.ts`, `modularKombiAssembler.ts`):**
  - 27 data-driven upgrades across 9 slots (`engine`, `suspension`, `wheels`, `front_bumper`, `headlights`, `roof`, `interior`, `windows`, `sound`) + 6 `PAINT_LIVERY_PRESETS`, compatibility checks, free owned-part re-equip, derived stat recalculation, buy/sell dealership, refuel, and repair with `-25%`/`-40%` Maintenance Workshop discount.
  - 7 swappable 3D attachment `.glb` assets (`wheel_steel`, `wheel_alloy`, `wheel_premium`, `roof_rack`, `roof_expedition`, `bumper_nudge`, `bumper_guard`) dynamically mounted in BOTH the Harare city scene and the interactive **3D Vehicle Inspection Studio** (`vehicleInspector3d.ts` & `garageModal.ts` with 360° orbit, zoom, 5 camera angle presets, and Stock vs Upgraded comparison).
- **World Construction & Central Rank Visual Progression (`src/game/construction/`, `constructionRenderer3d.ts`):**
  - 7 player-buildable Harare structures (`passenger_shelter`, `maintenance_workshop`, `commuter_kiosk`, `dispatch_office`, `security_gate`, `parking_bay`, `jacaranda_planter`) with 3D translucent valid/invalid placement ghost, `0°/90°/180°/270°` rotation, collision validation, active `construction_site.glb` → operational model transition, level upgrades, and salvage demolition.
  - Physical **Central Rank Progression (Level 1 → Level 2 → Level 3)** dynamically swapping `rank_lvl1_basic.glb` → `harare_central_rank.glb` → `rank_lvl3_terminal.glb` (white tensile wing canopies + 2-story Terminal Administration Building) with matching queue capacity (42 → 72 → 108) and boarding speed boosts (1.00× → 1.35× → 1.75×).
  - Refined `prop_jacaranda_tree.glb` with 18 finer dappled blossom sprays replacing oversized spheres.
- **Performance Optimization (`556` → `104` Draw Calls, `-81.3%`):**
  - Added `staticEnvironmentBatcher.ts` (vertex-colored PBR & per-texture mesh merging for static buildings, props, ranks, and structures), instanced ground markings in `groundBuilder.ts`, cached batched modular kombi templates in `modularKombiAssembler.ts`, and 1-draw-call merged vertex-colored `SkinnedMesh` pedestrians in `pedestrianSystem3d.ts`.
- **Persistence & Testing:**
  - Upgraded to `SAVE_SCHEMA_VERSION = 2` (`SaveSnapshotV2`) with backward-compatible **V1 → V2 schema migration**.
  - Added `vehicleCustomization.test.ts`, `constructionAndRank.test.ts`, and extended `serialization.test.ts` (**33/33 Vitest tests passing**) plus full cross-browser Playwright verification across Desktop Chrome, Desktop Firefox, and Mobile Viewport Chrome with 12-shot KE-D1 visual review package (`docs/reports/KE-D1_SESSION_REPORT.md`).
- **Documentation:** Created `docs/12_VEHICLE_CUSTOMIZATION.md`, `docs/13_WORLD_CONSTRUCTION_SYSTEM.md`, `docs/14_STRUCTURE_CATALOG.md`, and updated `docs/03`, `05`, `06`, `09`, `10`, `11`, and `AGENTS.md`.

### Changed — Assignment KE-D0-VR Gate A (Visual Recovery & Stylized 3D Art Pipeline)
- **ADR-005:** Replaced the programmatic HTML5 2D Canvas renderer with an asset-based **Blender 4.2 LTS → glTF 2.0 (`.glb`) → Three.js (`0.187.0`)** stylized 3D WebGL presentation layer while keeping 100% of pure TypeScript simulation modules (`clock`, `vehicles`, `routes`, `passengers`, `economy`, `employees`, `persistence`) untouched and rendering-independent.
- Established reproducible Blender 4.2 LTS asset-production pipeline (`assets/source/blender/scripts/`) generating editable `.blend` source files, 21 authored PNG PBR/signage textures, and 13 game-ready `.glb` 3D models:
  - Hero **Toyota HiAce Kombi** (`kombi_hiace.glb`) with modeled body, sloped nose, chrome grille, bumpers, 4 beveled wheels & 5-spoke rims, wing mirrors, visible interior dashboard/steering wheel/commuter seats, roof luggage rack + spare tyre, Zimbabwean registration plates, destination board, and material-driven paint/stripe customization slots.
  - Landmark **Harare Central Commuter Rank** (`harare_central_rank.glb`) with raised concrete boarding deck, safety-yellow curb, steel H-beam columns & roof trusses, corrugated terracotta canopy, overhead gantry & bay signage, steel queue barriers, brick Rank Marshal Office with AC unit, slat benches, and waste bins.
  - 3 visually distinct Harare commercial buildings (`bldg_zambezi_house.glb`, `bldg_chinhoyi_hardware.glb`, `bldg_sunrise_bakery.glb`) featuring recessed framed windows, sun-breakers, balconies, corrugated & striped awnings, roll-up shutters, exterior AC units, drainpipes, rooftop water tank/chimney, and painted Harare signage.
  - 7 distinct environmental props (`prop_jacaranda_tree`, `prop_acacia_tree`, `prop_market_stall` with 3D produce crates & plastic stools, `prop_vendor_umbrella`, `prop_street_lamp`, `prop_billboard_harare`, `prop_road_sign`).
  - Rigged & animated 3D commuter character (`char_commuter_rigged.glb`) with hierarchical armature and `Walk` + `Idle` animation clips driven by `THREE.AnimationMixer` with varied Zimbabwean clothing/skin palettes.
- Implemented Three.js orthographic isometric camera (pan, zoom to 4.2x close-up, Q/E & right-drag orbit rotation, vehicle follow), dynamic Harare daytime/evening lighting with PCFSoftShadowMap and dusk streetlamp pools, 3D Raycaster picking, and animated 3D route ribbons.
- Added `docs/10_3D_ART_PIPELINE.md`, `docs/11_VISUAL_ASSET_SPECIFICATION.md`, and the Gate A 9-shot Visual Review Package (`docs/reports/KE-D0-VR_SESSION_REPORT.md`).

### Added — Assignment KE-D0 (Engineering Foundation)
- Established full project documentation suite (`AGENTS.md`, `README.md`, `docs/00` through `docs/09`), hands-on audit of 4 GitHub repositories, ADRs 001–004, decoupled simulation core, IndexedDB persistence, commercial tycoon HUD, 24 Vitest tests, and Playwright browser smoke tests.
