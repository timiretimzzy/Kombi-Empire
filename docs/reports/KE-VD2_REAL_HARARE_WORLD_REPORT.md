# Kombi Empire — `KE-VD2: The Real Harare World` Session Report

- **Status:** `ACCEPTED`
- **Milestone:** `KE-VD2` (Real 1:1 Harare OpenStreetMap World, Sector Streaming, Wave-2 Blender 4.5 Art Overhaul & Gameplay Depth)
- **Architecture Decision:** [ADR-014](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/08_ARCHITECTURE_DECISIONS.md)
- **Deployment Status:** **ON HOLD** (committed locally on `main` only; `https://timire.co.zw/kombi-empire` was NOT modified).

---

## 1. Real-World Harare Map Acquisition & Extraction Pipeline
Public Overpass API mirrors (`overpass-api.de`, `overpass.kumi.systems`, `maps.mail.ru`) returned `502`/`504` gateway timeouts during initial probing and were permanently abandoned. Instead, we downloaded the official **Geofabrik Zimbabwe OpenStreetMap PBF extract** (`https://download.geofabrik.de/africa/zimbabwe-latest.osm.pbf`, `182,035,932 bytes`, official MD5 `8b7d8f7177d77204f94e1ddb11330504` verified `OK`, license **ODbL 1.0 © OpenStreetMap contributors**) and extracted Greater Harare locally via our deterministic Node.js extractor [scripts/extract_harare_osm.mjs](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/scripts/extract_harare_osm.mjs) (zero dependencies added to `package.json`).

## 2. True 1:1 Metric Projection & Coverage Across All 16 Districts
- **Origin `(0, 0)`:** Harare CBD Central Rank (`-17.8292° S, 31.0522° E`)
- **Scale:** True **1:1 real-world meters** (`111,132.0 m/deg lat`, `105,973.69 m/deg lon`) — the `KE-VD1` 1:4 compression factor was completely removed from both map coordinates and vehicle odometers.
- **Bounding Box:** `-18.045°.. -17.715° S`, `30.895°.. 31.235° E` (~`36.0 km E–W × 36.7 km N–S`) covering **100% of all 16 Greater Harare districts**.

## 3. Extracted Genuine OpenStreetMap Street Network Statistics
From `public/data/harare-roads/harare-manifest.json` (`2,375 KB`) + `322` spatial sectors under `public/data/harare-roads/sectors/`:

| Metric | Verified Value |
| --- | --- |
| Zimbabwe OSM Nodes Scanned | `36,547,519` |
| Greater Harare Nodes / Road Ways | `1,948,186` nodes · `26,403` ways |
| **Connected Drivable Segments** | **`59,600`** (`99.55%` largest connected component across 96 raw components) |
| **Arterial Backbone Segments** | **`7,801`** (`trunk`, `primary`, `secondary`, `tertiary` + links) |
| **Residential & Local Segments** | **`51,799`** (`residential` `39,477`, `service` `9,811`, `unclassified` `2,758`, `living_street` `23`) |
| **Graph Nodes / Arterial Junctions** | **`45,242`** nodes · **`6,663`** arterial junctions |
| **One-Way Segments** | **`2,974`** (normalized so legal travel is `from -> to`) |
| **Roundabout Segments** | **`261`** |
| **Total Connected Road Length** | **`7,559.2 km`** |
| **Streamable `2 km × 2 km` Sectors** | **`322`** sector JSON files (`sectors/s_<sx>_<sz>.json`) |

### Real OSM Segment Counts by Road Class
`residential`: `39,477` · `service`: `9,811` · `tertiary`: `4,129` · `unclassified`: `2,758` · `secondary`: `1,450` · `trunk`: `1,021` · `primary`: `876` · `trunk_link`: `155` · `primary_link`: `73` · `secondary_link`: `69` · `tertiary_link`: `28` · `living_street`: `23`.

### Real OSM Segment Counts by District (All 16 Covered)
`chitungwiza` (`14,464`) · `borrowdale` (`5,807`) · `glen_view` (`4,981`) · `mabvuku` (`4,805`) · `kuwadzana` (`3,986`) · `westgate` (`3,620`) · `cbd` (`2,720`) · `dzivarasekwa` (`2,611`) · `tafara` (`2,588`) · `budiriro` (`2,564`) · `mbare` (`2,504`) · `highfield` (`2,253`) · `mount_pleasant` (`2,113`) · `warren_park` (`1,927`) · `avondale` (`1,666`) · `southerton` (`1,261`).

## 4. Real Directed Dijkstra Shortest-Path Distances (1:1 Harare)
Every single one of the 15 outer districts is `reachable = true` over real directed OSM streets (respecting `oneway` rules):

| Route Corridor | Real OSM Distance | OSM Segments | Reachable |
| --- | --- | --- | --- |
| `avondale-cbd` | `4.77 km` | `48` | `true` |
| `mbare-cbd` | `5.04 km` | `56` | `true` |
| `southerton-cbd` | `7.00 km` | `69` | `true` |
| `mount-pleasant-cbd` | `7.42 km` | `74` | `true` |
| `warren-park-cbd` | `9.23 km` | `68` | `true` |
| `highfield-cbd` | `10.25 km` | `113` | `true` |
| `borrowdale-cbd` | `12.16 km` | `90` | `true` |
| `kuwadzana-cbd` | `14.41 km` | `92` | `true` |
| `westgate-cbd` | `14.83 km` | `96` | `true` |
| `dzivarasekwa-cbd` | `15.08 km` | `109` | `true` |
| `glen-view-cbd` | `16.02 km` | `152` | `true` |
| `mabvuku-cbd` | `16.24 km` | `86` | `true` |
| `budiriro-cbd` | `17.53 km` | `144` | `true` |
| `tafara-cbd` | `19.67 km` | `97` | `true` |
| `chitungwiza-cbd` | `22.64 km` | `121` | `true` |

## 5. Pure-TS Spatial Indexing & Two-Tier Streaming Architecture
- [src/game/world/harareOpenWorldMap.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/world/harareOpenWorldMap.ts) maintains **zero DOM / Three.js / Canvas / Node-fs imports**.
- Loaded road segments, potholes, and nodes are indexed into `250 m × 250 m` spatial hash buckets (`segmentGrid`, `potholeGrid`, `nodeGrid`), keeping `sampleHarareRoadSurface()`, `checkPotholeHit()`, and `getHarareRoadSegmentsInRect()` strictly `O(1)` even with tens of thousands of streamed residential streets.
- Browser hydration (`ensureHarareOsmManifestLoaded()` + promise-coalesced `streamHarareOsmSectorsAround()`) loads `harare-manifest.json` once and streams `2 km × 2 km` residential sectors dynamically within a `2.4 km` radius as the player drives across Harare.

## 6. Dynamic `420 m × 420 m` 3D Road & Environment Streaming
- [src/game/rendering/three/driving/harareDrivingScene.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/driving/harareDrivingScene.ts) dynamically builds and disposes `420 m × 420 m` GPU chunks within `720 m` of the player (capped at 2 rebuilds/frame during sector streaming to prevent hitches).
- Each chunk merges all intersecting real OSM roads into `<= 7` draw calls: PBR asphalt carriageways, Mashonaland red-earth unpaved/gravel roads, raised concrete kerbs/pavements, yellow shoulder lines, white dashed two-way dividers, one-way markings, roundabout planter islands with Jacarandas, and 3D pothole patches.
- Infinite-tracking highveld savannah ground follows the player across the full 36 km × 36 km footprint.
- All buildings, trees, streetlamps, ZESA wooden utility poles, and roadworks barriers run strict point-to-polyline road-clearance checks against every real OSM road in the chunk so zero buildings clip into streets.

## 7. Blender 4.5 Wave-2 Asset Library Expansion & Mandatory Visual QA
Authored **11 new Blender 4.5 assets** (bringing the Open-World Blender library to **23 dedicated assets** across 7 civilian vehicles, 14 architectural families, and 12 streetscape props — zero primitive box cars or box buildings, clean collection hierarchy, verified ground pivots):
- **3 New Sculpted Civilian Vehicles** ([build_civilian_vehicles_wave2.py](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/scripts/build_civilian_vehicles_wave2.py)): `civ_toyota_vitz.glb` (`1,704` tris), `civ_toyota_wish.glb` (`1,708` tris), `civ_zupco_bus.glb` (`1,892` tris).
- **6 New Harare Architectural Families & 2 Road Props** ([build_harare_districts_wave2.py](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/assets/source/blender/scripts/build_harare_districts_wave2.py)): `bldg_harare_flats.glb` (`3,632` tris), `bldg_shopping_centre.glb` (`820` tris), `bldg_mbare_market_hall.glb` (`1,020` tris), `bldg_harare_school.glb` (`1,128` tris), `bldg_harare_church.glb` (`1,128` tris), `bldg_corner_tuckshop.glb` (`252` tris), `prop_roadworks_barrier.glb` (`516` tris), `prop_utility_pole.glb` (`168` tris).
- **Blender Studio Visual QA Catch & Fix:** Initial inspection of `qa_vehicles_wave2.png` caught `ZupcoBus_FrontWindshield` recessed behind the sloped front body shell, and tight framing cropped two buildings and the top of the ZESA utility pole. Fixed the sloped proud windshield + black destination board + bold red-amber ZUPCO transit stripe and re-rendered all 3 studio QA sheets before sign-off:
  - [qa_vehicles_wave2.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/blender/qa_vehicles_wave2.png)
  - [qa_buildings_wave2.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/blender/qa_buildings_wave2.png)
  - [qa_road_props_wave2.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/blender/qa_road_props_wave2.png)

## 8. 7-Class GPU-Instanced Civilian Traffic & One-Way Obedience
- [src/game/driving/openWorldTraffic.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/driving/openWorldTraffic.ts) spawns 42 lively Zimbabwean vehicles across all 7 Blender classes (`civ_honda_fit`, `civ_corolla_sedan`, `civ_hilux_bakkie`, `civ_isuzu_truck`, `civ_toyota_vitz`, `civ_toyota_wish`, `civ_zupco_bus`) rendered via 14 GPU `InstancedMesh` draws in Driving Mode (while Management Mode preserves its 4-class 8-DC pool strictly `< 120` DC).
- AI strictly obeys OSM `oneway` directions, keeps heavy ZUPCO buses and Isuzu trucks off narrow residential streets (`width < 7.8 m`), uses left-hand lane offsets, and enforces `>= 55 m` spawn clearance from the player.

## 9. Driving Physics, One-Way Enforcement & Animated RHD Cockpit
- [src/game/driving/vehiclePhysics.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/driving/vehiclePhysics.ts) updated to true **1:1 real-world km** (`businessKm = stepDist / 1000`), real unpaved earth/gravel traction modifiers, and live `wrongWay` detection when driving opposite an OSM `oneway=yes` street above `8 km/h`.
- Right-Hand-Drive Cockpit view now includes a dedicated interior dashboard rig and **animated 3D steering wheel** rotating live with `phys.steerAngleRad * 3.2`.

## 10. Driving Gameplay Depth, GPS Ribbon, Audio & Single-Source-of-Truth Economy
- **Live Dijkstra 3D GPS Ribbon + Real OSM Minimap:** Both the 3D carriageway and the rotating minimap render real streamed OSM streets (arterials + residential grid) plus the live amber directed Dijkstra shortest-path route (`session.navRoute.points`).
- **Interactive Mission Board & 16-District Exploration Tracker:** Players can switch between 5 real Harare driving missions (Route Recon, Mbare Peak Commuter Run, Borrowdale Executive Charter, Southerton Workshop Recovery, 22 km Seke Highway Chitungwiza Express), track scouted districts (`X/16` persisted in Save Schema V12 `discoveredDistrictIds`), and dispatch to district hubs from the toggleable `MAP` drawer.
- **Procedural Diesel Kombi Engine Audio:** Added optional RPM- and throttle-modulated procedural WebAudio diesel engine hum in [src/game/audio/harareAudio.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/audio/harareAudio.ts) (auto-stops when muted or exiting driving mode).
- **Single-Source-of-Truth Precision Fix:** Caught and fixed a floating-point rounding bug in `SimulationEngine.applyDrivingTelemetry()` (`toFixed(5)` instead of `toFixed(3)`) where tiny 0.25s idle fuel burns rounded away before deducting from `fuelLevelLitres`.

## 11. Mandatory In-Game Multi-District Visual QA & Defects Caught/Fixed
Inspected all **11 live WebGL screenshots** under `docs/reports/screenshots/ke-vd2/game/`:
- **Defects Caught on First Inspection & Fixed:**
  1. Slow camera lerp after 20 km district jump (`Chitungwiza -> CBD`) left the camera far behind the kombi in night/mobile captures → fixed via instant camera snap when `jumpDist > 55 m`.
  2. District hub spawns initially landed inside bus stop shelters or parallel `service` alleys in Mbare/Highfield → fixed via arterial-preferring `sampleSpawnArterialSurface()` stepped `16 m` back along the open carriageway.
  3. Bright night ground plane due to static `scene.environmentIntensity = 0.6` → fixed via time-of-day dynamic IBL scaling (`0.11` at night, `0.62` midday) so warm kombi headlights illuminate dark Harare streets naturally.
- **Verified Post-Fix Multi-District Screenshots:**
  - [01_cbd_real_osm_chase.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/01_cbd_real_osm_chase.png) — Nelson Mandela Ave (Harare CBD), real OSM minimap + Dijkstra GPS ribbon
  - [02_cockpit_steering_wheel.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/02_cockpit_steering_wheel.png) — RHD Cockpit with turned animated 3D steering wheel at 30 km/h
  - [03_district_mbare_market.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/03_district_mbare_market.png) — Ardbennie Rd (Mbare Musika), Mbare Market Hall & flats
  - [04_district_southerton_industrial.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/04_district_southerton_industrial.png) — Highfield Rd (Southerton Industrial), red-brick warehouses
  - [05_district_borrowdale_suburbs.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/05_district_borrowdale_suburbs.png) — Borrowdale Village (`via Piers road`), suburban villas
  - [06_district_highfield_residential.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/06_district_highfield_residential.png) — Main St (Highfield Machipisa), churches, utility poles & civilian traffic
  - [07_district_chitungwiza_highway.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/07_district_chitungwiza_highway.png) — Seke Road dual carriageway (Chitungwiza, `20.74 km` from Mbare)
  - [08_missions_and_16_district_drawer.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/08_missions_and_16_district_drawer.png) — Interactive Driving Missions & 16-District Explorer drawer
  - [09_harare_night_headlights.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/09_harare_night_headlights.png) — 21:35 Harare CBD night driving with warm active kombi headlights
  - [10_mobile_driving_touch_controls.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/10_mobile_driving_touch_controls.png) — 390×844 Mobile touch controls (`0 px` horizontal overflow)
  - [11_management_mode_return.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-vd2/game/11_management_mode_return.png) — Seamless return to Management Mode with updated odometer & 6 scouted districts

## 12. Automated Verification & Performance Summary
- **Production Build (`npm run build`):** `PASS` (`0` TypeScript errors across frontend + `tsconfig.server.json`).
- **Pure-TS Domain Independence Audit:** `PASS` (`37` pure-TS domain files scanned, **`0` leaks**).
- **Vitest Suite (`npm run test`):** `PASS` — **33 / 33 suites · 123 / 123 tests PASS** (including full real Geofabrik Harare OSM manifest + sector hydration, 16-district Dijkstra verification, one-way enforcement, 7-class traffic AI, Save V12 round-trip & V11→V12 migration).
- **Cross-Browser Playwright QA (`open_world_driving_qa.spec.ts`, `perf_drawcalls.spec.ts`, `welcome_and_launch.spec.ts`):** `PASS` (`7 passed`, `0 failed`, `0` console/page errors across Desktop Chromium, Desktop Firefox, and Mobile Chrome).
- **Management Mode Draw-Call Budget (`< 120` DC Gate):**
  - Desktop Chromium: `97` Initial DC / **`103` Developed Rank L3 DC** (`PASS`)
  - Desktop Firefox: `95` Initial DC / **`103` Developed Rank L3 DC** (`PASS`)
  - Mobile Chrome: `95` Initial DC / **`98` Developed Rank L3 DC** (`PASS`)

## 13. Known Limitations & Honest Next-Wave Notes
- Building footprints in `KE-VD2` are procedurally placed from our 14 Blender 4.5 architectural families along real OSM road frontages with road-clearance checks rather than extruded from OSM `building=*` polygons (which would dramatically bloat download size beyond the 2.4 MB budget); landmark hero silhouettes (e.g., Eastgate Mall, Reserve Bank Tower, Kopje) remain a great optional `KE-VD3` art polish pass.
- Terrain elevation uses a clean flat highveld datum (`y = 0`) rather than SRTM DEM hills; adding gentle Harare Kopje / northern suburb elevation curves is a clean future pass once core gameplay is user-tested.
- Public deployment to `https://timire.co.zw/kombi-empire` remains **ON HOLD** pending Product Owner review and approval.
