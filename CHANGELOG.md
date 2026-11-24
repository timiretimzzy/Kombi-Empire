# Changelog

All notable changes to **Kombi Empire** are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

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
