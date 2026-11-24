# Kombi Empire

> *From one kombi to an empire.*

**Kombi Empire** is a browser-first, 2.5D isometric transport tycoon and business management simulation set in **Harare, Zimbabwe**. Build a fleet of commuter omnibuses, recruit drivers and conductors, operate profitable Harare corridors, manage cash flow, and outmaneuver rival operators.

## Current Milestone: `KE-D0` — Engineering Foundation & Browser Prototype
- **Decoupled Simulation Core:** Pure TypeScript modules for game clock (`Paused / 1x / 2x / 4x`), kombi fleet & waypoint traversal, Harare route definitions, passenger demand, revenue/expense accounting, staff data structures, and versioned IndexedDB save serialization—100% independent of rendering.
- **Harare Isometric Prototype:** Hand-crafted 2.5D HTML5 Canvas scene inspired by contemporary Harare—featuring **Mbare–CBD Commuter Rank**, numbered loading bays, market stalls & vendor umbrellas, jacaranda & acacia trees, Harare commercial blocks & skyline tower, animated pedestrians, road markings, signage, day/night lighting, and **3 operating kombis** moving smoothly along Harare routes.
- **Commercial Game HUD:** Top resource bar, left navigation rail, contextual right inspector for selected kombis & the commuter rank, camera pan/zoom/follow controls, and bottom time/speed/operations ticker dock.

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173`).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check (`tsc --noEmit`) and create production build in `dist/` |
| `npm run preview` | Preview production build locally |
| `npm run test` | Run Vitest unit & integration tests (headless simulation & math) |
| `npm run test:browser` | Run Playwright browser smoke tests & performance benchmarks |

## Controls
- **Pan Camera:** Left-drag or Right-drag on map, or `W A S D` / Arrow keys
- **Zoom Camera:** Mouse wheel, `+` / `-` buttons, or touch pinch
- **Select Object:** Click/tap any kombi or the Harare Commuter Rank to open the contextual inspector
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
- [AGENTS.md](AGENTS.md)
- [CHANGELOG.md](CHANGELOG.md)
