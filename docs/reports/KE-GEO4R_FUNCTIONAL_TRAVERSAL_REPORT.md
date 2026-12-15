# `KE-GEO4R` — Functional & Continuous Driving Traversal Report

> **Suite:** `tests/browser/ke_geo4r_reconstruction_qa.spec.ts` (Chromium + Firefox) & `tests/unit/keGeo4ElevatedStructures.test.ts` (`5/5` PASS)

## 1. Continuous Driving Traversal Results (`docs/reports/screenshots/ke-geo4r/ke_geo4r_metrics.json`)

Each traversal drove the player's Toyota HiAce kombi continuously at live throttle (`throttle: 1.0`, `5.0 s`) while sampling world `(x, y, z)` every `150 ms`:

| Traversal Route | Distance Driven | Start Y (m) | End Y (m) | Max Step ΔY (m) | Verdict |
| --- | :---: | :---: | :---: | :---: | :---: |
| **Mbare Flyover — Over Deck (`Abdel Gamal Nasser`)** | `31.8 m` | `4.08` | `4.54` | **`0.04 m`** (`< 1.2 m`) | **PASS** |
| **Mbare Flyover — Underneath (`Lytton Road`)** | `20.9 m` | `-1.29` | `-1.24` | **`0.01 m`** (`< 1.2 m`) | **PASS** |
| **Mbudzi / Trabablas — Over Viaduct (`Simon Mazorodze`)** | `22.9 m` | `1.72` | `3.46` | **`0.14 m`** (`< 1.2 m`) | **PASS** |

## 2. Functional Integrity Checks

- **Zero vertical teleports or deck-snapping bugs:** Driving underneath Mbare Flyover on Lytton Road held `y` within `0.01 m/sample` with zero lift onto the `+5.8 m` viaduct overhead. Also fixed `getGeoInspectorSnapshot().world.y` (`harareDrivingScene.ts:2289`) to report the layer-continuous `smoothedPlayerDeckLift` so cross-browser telemetry never flickers at 2D crossings.
- **Zero pier/support collisions:** `computeBridgePierPlacements` checks local `deckLift < 2.0 m` across all nearby segments (including flat sections of approach ramps); verified in unit tests (`s_4153` vs `s_2029`) and visually across all 16 captures.
- **Navigation chevrons & LHT lane alignment:** Verified centered in `L1/2 (legal_lane, osm_mapped)` on both Trabablas (`+6.4 m`) and Mbare (`+5.8 m`).
- **Save Schema V12 & Frozen Boundaries:** Zero diffs on `vehiclePhysics.ts`, `openWorldTraffic.ts`, `serializer.ts`, `public/data/harare-roads/**`, `server/**`, `package.json`.
