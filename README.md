# Kombi Empire

> *From one kombi to an empire.*

**Kombi Empire** is a browser-first, stylized 3D isometric transport tycoon and business management simulation set in **Harare, Zimbabwe**. Build a fleet of commuter omnibuses, recruit drivers and conductors, operate profitable Harare corridors, manage cash flow, and outmaneuver rival operators.

## Current Milestone: `KE-D0-VR` (Gate A — Visual Recovery & Stylized 3D Art Pipeline)
- **Blender 4.2 LTS → glTF 2.0 (`.glb`) → Three.js (`0.187.0`) Pipeline:** Replaced programmatic 2D Canvas geometry with genuine authored 3D models (editable `.blend` sources under `assets/source/blender/`, runtime `.glb` models under `public/assets/models/`, and 21 authored PNG PBR/signage textures under `public/assets/textures/`).
- **Harare Gate A Vertical Slice:**
  - Hero **Toyota HiAce Kombi** with sculpted nose, chrome slatted grille, bumpers, 4 beveled wheels & 5-spoke rims, wing mirrors, visible interior dashboard/steering wheel/commuter bench seats, roof rack + spare tyre, Zimbabwean PSV plates, destination board, and material-driven paint/stripe customization.
  - Landmark **Harare Central Commuter Rank** with raised concrete boarding island, safety-yellow curb, bolted steel H-beam columns & roof trusses, corrugated terracotta canopy, overhead bay gantry (`BAY 1–3`), tubular queue barriers, brick Rank Marshal Office with AC unit, benches, and waste bins.
  - 3 visually distinct Harare commercial buildings (**Zambezi House**, **Chinhoyi Hardware & Spares**, **Sunrise Bakery & Mobile-Money Corner**) with recessed framed windows, sun-breakers, balconies, corrugated & striped awnings, roll-up shutters, AC units, drainpipes, and Harare fascia signage.
  - 7 environmental prop models (blooming Jacaranda trees, flat-topped Acacia trees, Mbare market stalls with 3D produce crates & plastic stools, striped vendor umbrellas, street lamps with evening light pools, Harare billboard, road signs) + skeletal-animated 3D pedestrians (`Walk` & `Idle` clips via `THREE.AnimationMixer`).
- **Preserved Decoupled Simulation Core:** Pure TypeScript modules (`clock`, `vehicles`, `routes`, `passengers`, `economy`, `employees`, `persistence`) with zero Three.js or DOM imports and 24 passing Vitest tests.

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173`).

## Rebuilding 3D Assets from Blender Sources
All `.blend` source files, `.glb` exports, and PNG textures are reproducible via Blender 4.2 LTS:

```bash
blender --background --python assets/source/blender/scripts/build_all_assets.py
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check (`tsc --noEmit`) and build production bundle in `dist/` |
| `npm run preview` | Preview production build locally |
| `npm run test` | Run Vitest headless simulation, economy, coordinate, and serialization tests |
| `npm run test:browser` | Run Playwright WebGL browser regression, performance, and visual capture tests |

## Controls
- **Pan Camera:** Left-drag on map, or `W A S D` / Arrow keys
- **Rotate Camera:** Right-drag (or `Shift` + drag), or `Q` / `E` keys
- **Zoom Camera:** Mouse wheel, `+` / `-` HUD buttons, or touch pinch (zooms up to 4.2× close-up inspection)
- **Select 3D Object:** Click/tap any kombi or the Harare Central Commuter Rank (3D Raycaster)
- **Time Controls:** `Space` to Pause/Resume, `1` / `2` / `3` for `1x` / `2x` / `4x` speed
- **Reset Camera:** `R` key or HUD recenter button

## Documentation
- [00_PRODUCT_VISION.md](docs/00_PRODUCT_VISION.md)
- [01_GAME_DESIGN_DOCUMENT.md](docs/01_GAME_DESIGN_DOCUMENT.md)
- [02_CORE_GAMEPLAY_LOOP.md](docs/02_CORE_GAMEPLAY_LOOP.md)
- [03_GAME_SYSTEMS.md](docs/03_GAME_SYSTEMS.md)
- [04_ART_DIRECTION.md](docs/04_ART_DIRECTION.md)
- [05_TECHNICAL_ARCHITECTURE.md](docs/05_TECHNICAL_ARCHITECTURE.md)
- [06_ASSET_REGISTER.md](docs/06_ASSET_REGISTER.md)
- [07_REUSABLE_CODE_AUDIT.md](docs/07_REUSABLE_CODE_AUDIT.md)
- [08_ARCHITECTURE_DECISIONS.md](docs/08_ARCHITECTURE_DECISIONS.md)
- [09_ROADMAP.md](docs/09_ROADMAP.md)
- [10_3D_ART_PIPELINE.md](docs/10_3D_ART_PIPELINE.md)
- [11_VISUAL_ASSET_SPECIFICATION.md](docs/11_VISUAL_ASSET_SPECIFICATION.md)
- [AGENTS.md](AGENTS.md)
- [CHANGELOG.md](CHANGELOG.md)
