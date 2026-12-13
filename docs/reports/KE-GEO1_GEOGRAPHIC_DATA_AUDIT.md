# KE-GEO1 — Geographic Data Audit

> **Milestone:** `KE-GEO1: Harare Geographic Reconstruction`  
> **Snapshot Date:** `2026-12-13` (`Sun, 13 Dec 2026 00:12:29 GMT`)  
> **Source:** Geofabrik OpenStreetMap Zimbabwe Extract (`https://download.geofabrik.de/africa/zimbabwe-latest.osm.pbf`)  
> **License:** ODbL 1.0 (`© OpenStreetMap contributors`)

---

## 1. Source Verification & Extraction Parameters
- **PBF File Size:** `182,763,366` bytes (`174.30 MB`)
- **Verified MD5:** `1adbca8c5018bd13c98e1f83c367fd77`
- **Extraction Timestamp:** `2026-12-13T18:39:39.018Z`
- **Playable Bounding Box:** `minLat: -18.045`, `maxLat: -17.715`, `minLon: 30.895`, `maxLon: 31.235` (~`36.7 km` N–S × `36.0 km` E–W)
- **Pipeline Script:** `scripts/extract_harare_osm.mjs` (Node.js + `osm-pbf-parser`, zero Overpass API calls, 100% reproducible)

## 2. Raw OSM Feature Inventory (Greater Harare Bbox)
| Feature | Count in `2026-12-13` PBF | Retained in Runtime |
| --- | ---: | --- |
| OSM nodes inside Harare bbox | `1,948,517` | Projected to 1:1 metric `(x, z)` |
| Drivable highway ways (`motorway`..`service`) | `26,373` (of `36,533` total highway ways) | `59,486` connected segments (`99.44%` main component) |
| Bridges (`bridge=yes`) | `216` ways (`153` connected road segments) | Retained (`br: 1`, `ly`) + elevated 3D decks & parapets |
| Tunnels (`tunnel=yes`) | `4` | Retained (`tn: 1`, `ly`) |
| Roundabouts (`junction=roundabout/circular`) | `47` ways (`261` segments) | Retained (`rb: 1`, oneway enforced, 3D island) |
| Pedestrian crossings (`highway=crossing`) | `201` | Retained in `manifest.osmCrossings` + 3D zebra stripes |
| Traffic signals (`highway=traffic_signals`) | `13` (plus `493` derived arterial robots) | Retained in `manifest.osmSignals` & `harare-infrastructure.json` |
| Turn restriction relations (`type=restriction`) | `382` Harare relations (`374` mapped to segment pairs) | Retained in `manifest.turnRestrictions` & enforced in Dijkstra |
| Building footprints (`building=*`) | `346,869` ways | Compact OBB anchors (`<= 160`/sector) in `sectors/s_*.json` |

## 3. Verified Rezende Bus Stop & 18 Suburb OSM Anchors
- **Central Operational Hub — Rezende Bus Stop:**
  - Verified OSM Way **`1454780701`** (`ref: "Ruzende Bus Terminus"`, `public_transport=platform`, `bus=yes`) at **`-17.830478, 31.046118`** (adjacent to `Julia Zvobgo Street` / `old_name: "Rezende Street South"`, OSM Way `26337158`, `656 m` WSW of the previous generic CBD point `-17.8292, 31.0522`).
- **Newly Added Suburbs (Verified OSM `place=suburb` Nodes):**
  - **Mufakose:** OSM Node `5518738478` (`-17.867582, 30.925073`) — `1,891` connected road segments.
  - **Vainona:** OSM Node `4081210816` (`-17.755365, 31.077795`) — `561` connected road segments.
- **Other Verified CBD Ranks in OSM:** Copacabana (`541564208`), Market Square (`408937261`), Charge Office (`541559878`), Fourth Street (`408937258`), Roadport (`315786351`).

## 4. Known Data Gaps (Documented Honestly)
1. **Explicit `maxspeed` and `lanes` tags:** Sparse on residential streets in Harare OSM; deterministic highway-class defaults (`trunk: 80`, `primary: 70`, `secondary: 60`, `tertiary: 50`, `residential: 40`) fill untagged roads without inventing fake geometry.
2. **Traffic signals (`highway=traffic_signals`):** Only `13` nodes are explicitly tagged in Harare OSM; `harare-infrastructure.json` supplements major degree-`>= 4` arterial intersections honestly in its provenance metadata.
3. **Terrain DEM:** Raw SRTM tiles are not bundled in the browser; `src/game/world/harareElevation.ts` models Harare's documented Highveld relief (Rezende datum `1,483 m` ASL, Kopje `1,528 m`, Borrowdale/Vainona plateau `1,526 m`, Mbare/Mukuvisi `1,456 m`, Chitungwiza `1,449 m`) as a smooth $C^1$ surface (`<= 2%` grades).
4. **Disconnected micro-components (`0.56%`):** `101` tiny isolated farm tracks/cul-de-sacs (`334` segments) are excluded so every active route stays inside the `99.44%` connected Greater Harare network.
