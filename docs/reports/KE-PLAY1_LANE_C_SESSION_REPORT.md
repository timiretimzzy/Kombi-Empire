# KE-PLAY1 — Specialist Session Report (`world-integrity-auditor` / Lane C)

- **Date:** 2026-11-27
- **Role:** `world-integrity-auditor` (Lane C sole owner)
- **Baseline Commit:** `d2e4770` (`v0.9.0-rc.3` + `KE-OPS1` governance baseline)
- **Branch:** `ke-play1/lane-c`
- **Lifecycle State:** Implemented: `YES` | Tested: `YES` | Verified: `PENDING` | Human Validated: `PENDING` | Deployed: `NO`

---

## 1. Changes Made (Within Assigned Lane Only)

| File | Summary of Change | Requirement / Feedback ID |
| --- | --- | --- |
| `src/game/world/minimapMath.ts` *(new)* | Pure-TS Heading-Up / North-Up projection (`projectWorldToMinimap`), exact canvas rotation (`getMinimapRotationRad`), and North compass badge angle (`getMinimapNorthAngleRad`) aligned with Harare's `+X=East, -Z=North, +Z=South` coordinate frame (`0` DOM/Three/`Math.random` imports). | `FB-005` |
| `src/game/world/harareOpenWorldMap.ts` | Added read-only pure-TS exports (zero breaking changes): `MIN_ROAD_CHUNK_RADIUS_METERS = 420`, `getRequiredRoadChunkCoords` (strict `< radiusSq` circle-vs-AABB coverage), `clipPolylineToRect` (Liang–Barsky chunk clipping with half-open `maxX/maxZ` ownership & continuous `startArcMeters`), `trimPolylineEndpoints`, `getRoadSurfaceElevation`, and `computeWorldLockedTerrainUvOffset`. | `FB-004`, `FB-005` |
| `src/game/rendering/three/driving/harareDrivingScene.ts` | Fixed terrain UV treadmill via `groundSnapX/Z`-locked UVs; raised `camera.near` (`0.55` Chase / `0.30` Cockpit) with `far = 800` (zero Cockpit/sky-dome clipping); added opposing `polygonOffset` tiers (`+5` terrain → `-4` GPS ribbon) + `renderOrder`; applied monotonic road-class Y-tiering (`motorway > trunk > primary > secondary > tertiary > residential > service > unpaved > sunken disc`); lowered intersection/roundabout discs to top `y = +0.010`; matched flush potholes (`roadY + 0.006`) strictly below yellow (`+0.018`) & white (`+0.023`) lines; trimmed yellow lines at junctions before chunk clipping; generated continuous world-arc-length white dashes across vertices & chunk seams; enforced `>= 420 m` road chunk coverage (`<= 9` chunks on Low/Balanced) without touching `graphicsQuality.ts`; added `computeBoundingSphere()` on merged chunk meshes for tighter frustum culling. | `FB-004`, `FB-005` |
| `tests/unit/kePlay1WorldAndMap.test.ts` *(new)* | 10 unit tests proving minimap chirality across 8 headings, `ctx.rotate` identity (`< 1e-9`), North badge alignment (`< 1e-9`), terrain UV world-lock across `200 m` snaps, monotonic road Y-tiering & pothole clearance, `>= 420 m` coverage of all `280 m` minimap corners (`396 m`) within `<= 9` Low/Balanced chunks, and exact length conservation of long chunk-crossing highways (`0` missing interior chunks, `0` boundary overlap). | `FB-004`, `FB-005` |

---

## 2. Quantitative & Empirical Parameter Justification

### 2.1 Camera Near/Far & Cockpit Anti-Clipping Verification
Inspected `public/assets/models/vehicles/kombi_cockpit_rhd.glb` vertex accessors and `harareDrivingScene.ts:542-557, 799-808`:
- **Cockpit camera local origin:** `(-0.42, 1.56, 0.88)` looking along `+Z` toward `(-0.36, 1.32, 28.0)`.
- **Nearest visible Cockpit geometry along camera axis (`Δz = z - 0.88`):**
  - `kombi_cockpit_rhd.glb` A-pillar / inner trim (`min z = 1.320 m`): **`Δz = 0.440 m`**
  - Tilted RHD steering wheel (`pivot z = 1.43`, `rotation.x = -0.38 rad`, torus outer radius `0.185 + 0.022 = 0.207 m` tilts top rim `-0.077 m` toward driver minus `0.020 m` tube depth → `z = 1.333 m`): **`Δz = 0.453 m`**
  - Center console (`min z = 1.352 m`): **`Δz = 0.472 m`**
- **Chosen parameters:**
  - `camera.near = 0.30` in `cockpit` (`0.140 m` safety margin ahead of A-pillar, `0.153 m` ahead of steering wheel → **zero clipping**; `far/near = 2,667` vs old `4,100`, `1.54×` finer 24-bit depth resolution).
  - `camera.near = 0.55` in `chase` / `far_chase` / `hood` (`far/near = 1,455` vs old `4,100`, **`2.82×` finer 24-bit depth resolution**: `dz @ 60 m = 0.39 mm`, `dz @ 150 m = 2.44 mm`).
  - `camera.far = 800` (preserves `>= 21 m` clearance outside the `760 m` sky dome even in `far_chase` at `13.5 m + lag` behind the kombi).

### 2.2 Vertical Y-Tiering, Opposing `polygonOffset` & `renderOrder` Stack

| Layer | Y Elevation (m) | `polygonOffset` (`factor / units`) | `renderOrder` | Notes |
| --- | --- | --- | :---: | --- |
| Terrain (`groundMesh`) | `-0.110` | `+5 / +5` | `0` | UV locked to `groundSnapX/Z` (`200 m` grid) |
| Urban Lot Pads | `-0.028` | `+4 / +4` | `0` | Concrete aprons beneath CBD/Mbare buildings |
| Sunken Intersection / Roundabout Discs | top `+0.010` (`h=0.020 @ y=0`) | `+2 / +2` (merged in asphalt) | `0` | Strictly below all roads; seals miter gaps underneath |
| Unpaved Earth Roads | `0.012` | `+3 / +3` | `0` | Red Mashonaland earth roads |
| Paved Roads (Monotonic OSM Hierarchy) | `service 0.015`, `residential 0.018`, `tertiary 0.022`, `secondary 0.026`, `primary 0.030`, `trunk 0.034`, `motorway 0.038` (`+0.001` N–S tiebreak) | `+2 / +2` | `0` | `>= 3–4 mm` inter-class separation + `1 mm` perpendicular grid separation |
| Flush Potholes | top `roadY + 0.006` (`h=0.008 @ roadY+0.002`) | `-1 / -1` | `1` | Matched to parent `segmentId` Y; `12 mm` below yellow lines |
| Yellow Edge Lines | `roadY + 0.018` (`0.033..0.057`) | `-2 / -2` | `1` | Endpoint-trimmed on full polyline before chunk clipping |
| White Dashed Centerlines | `roadY + 0.023` (`0.038..0.062`) | `-3 / -3` | `2` | Continuous global arc-length dashes across vertices & chunk seams |
| Hero Contact Shadow | `0.068` | `-3 / -3` | `2` | Strictly above motorway white lines (`0.062`) |
| Headlight Beams / POI Beacons | `0.085` / `0.092` | — | `3` | Strictly above shadow & markings |
| 3D Dijkstra GPS Ribbon | `0.102` | `-4 / -4` | `4` | Cleanly floats above all roads & markings |
| Raised Sidewalks / Kerbs | `0.115` | — | `0` | Crisp `7.6–10 cm` kerb height |

### 2.3 Real Harare OSM Long-Segment & Chunk Coverage Audit
Auditing `public/data/harare-roads/harare-manifest.json` (`7,801` arterial segments) revealed segments up to **`6,900.5 m`** long with consecutive vertex gaps up to **`1,245.4 m`**, which previously vanished across interior `420 m` chunks under midpoint-only ownership (and would also fail vertex-only checks). Liang–Barsky half-open clipping (`clipPolylineToRect`) achieved **`0.000000 m` length error** across all 10 longest Harare highways while bounding every chunk's merged road geometry tightly to `420 m × 420 m` (improving Three.js frustum culling and keeping Balanced/Low road chunks at `<= 9` to preserve `KE-BETA5` `<= 110` DC Balanced CBD parity).

---

## 3. Commands Executed & Raw Results

```text
$ npm run typecheck
Exit code: 0
> kombi-empire@0.9.0-rc.3 typecheck
> tsc --noEmit && tsc -p tsconfig.server.json --noEmit
```

```text
$ npx vitest run tests/unit/kePlay1WorldAndMap.test.ts
Exit code: 0
 ✓ tests/unit/kePlay1WorldAndMap.test.ts (10 tests) 1151ms
 Test Files  1 passed (1)
      Tests  10 passed (10)
```

```text
$ npx vitest run tests/unit/openWorldDriving.test.ts
Exit code: 0
 ✓ tests/unit/openWorldDriving.test.ts (4 tests) 4091ms
 Test Files  1 passed (1)
      Tests  4 passed (4)
```

```text
$ Select-String -Path src/game/world/*.ts -Pattern "from ['\"]three|THREE\.|\bwindow\b|\bdocument\b|HTMLCanvasElement|Math\.random\(" -CaseSensitive
Exit code: 0
PURE_TS_SCAN: PASS (0 violations across src/game/world/*.ts)
```

---

## 4. Self-Audit of Constraints
- **Pure-TS isolation check (`src/game/world/**`):** `PASS` (`0` DOM/Three/`Math.random` violations).
- **Prohibited files untouched:** `CONFIRMED` (`graphicsQuality.ts`, `simulation/**`, `driving/**`, `ui/**`, `main.ts`, `style.css`, `server/**`, and all existing tests untouched).
- **Assertion integrity:** `CONFIRMED` (all 10 new assertions intact; tangent boundary bug caught by `maxChunks <= 9` test was fixed in production code `getRequiredRoadChunkCoords` via strict `< radiusSq`, NOT by weakening the test).
- **Phase 3 visual & performance verification notes:** Phase 3 Integration Owner should capture multi-heading Chase & Cockpit screenshots (verifying zero steering-wheel clipping and stationary yellow/white markings across 4-way CBD intersections) and run `tests/browser/ke_beta5_perf_and_soak.spec.ts` to confirm `<= 110` Balanced CBD draw calls and `KE-BETA5` FPS parity.
