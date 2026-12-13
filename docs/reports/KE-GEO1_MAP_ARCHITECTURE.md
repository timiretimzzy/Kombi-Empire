# KE-GEO1 — Map Architecture

## 1. Single Authoritative Geographic Coordinate System
- **Origin:** Rezende Bus Stop, Harare CBD (`HARARE_ORIGIN_LAT = -17.830478`, `HARARE_ORIGIN_LON = 31.046118`, OSM Way `1454780701`).
- **Projection (`src/game/world/harareOpenWorldMap.ts`):** Local 1:1 metric equirectangular tangent projection centered at Rezende:
  - `METERS_PER_DEG_LAT = 111132.0`
  - `METERS_PER_DEG_LON = Number((111320.0 * Math.cos(-17.830478 * Math.PI / 180)).toFixed(2))` (`105,972.93 m/deg`)
  - Forward: `x = (lon - ORIGIN_LON) * METERS_PER_DEG_LON` (+X East), `z = (ORIGIN_LAT - lat) * METERS_PER_DEG_LAT` (-Z North, +Z South).
  - Inverse: `harareMetersToGps(x, z)` round-trips within `<= 0.2 m`.
  - Scale is strictly `1:1` real-world meters (`2.4 km` source == `2,400 m` game world).

## 2. Six-Stage Reproducible Data Architecture
1. **Raw OSM Source:** Geofabrik `zimbabwe-latest.osm.pbf` (MD5 `1adbca8c5018bd13c98e1f83c367fd77`, `2026-12-13`, never bundled in client).
2. **Extraction Pipeline:** `scripts/extract_harare_osm.mjs` (main extraction + `--derive-infrastructure`).
3. **Arterial Backbone & Turn Restrictions:** `public/data/harare-roads/harare-manifest.json` (`2.40 MB`, `7,822` arterial segments, `6,684` junctions, `374` mapped OSM turn restrictions, `201` crossings, `13` signals, `18` district anchors, `17` bidirectional corridor benchmarks).
4. **Spatially Partitioned Runtime Sectors:** `328` files under `public/data/harare-roads/sectors/s_<sx>_<sz>.json` (`2 km × 2 km` tiles containing all `51,664` local/residential/service segments + compact OSM building footprint anchors `blds`).
5. **Pure-TS Runtime Core (`0` Three/DOM/`Math.random()`):** `harareOpenWorldMap.ts` (spatial hash grid `250 m`, turn-restriction-aware Dijkstra `computeHarareNavRoute`, `isHarareTurnAllowed`), `harareElevation.ts` (smooth Harare Highveld elevation), `metropolitanHarare.ts` (`18` districts across 4 zones), `harareRoutes.ts` (`16` corridors).
6. **3D Driving Renderer (`src/game/rendering/three/driving/harareDrivingScene.ts`):** `420 m` streaming road chunks, Liang–Barsky polyline clipping, monotonic road-class Y-tiering, `48×48` Highveld elevation terrain heightfield, elevated bridge decks (`+2.4 m`) with parapets, junction stop bars & OSM zebra crossings, GPU-instanced stylized Kombi Empire Blender 4.5 buildings (`drivingStaticInstancer.ts`) guided by streamed OSM footprints, and toggleable dev Geographic Inspector (`F8` / `?geoInspect=1`).

## 3. Save Schema V12 Compatibility
- Save Schema stays `V12` (`SAVE_SCHEMA_VERSION = 12`).
- Keeping `poi_cbd_rank` as the stable ID for Rezende Bus Stop and keeping `mufakose-cbd` / `vainona-cbd` additive preserves 100% backward compatibility with all existing `V1..V12` saves, owned routes, vehicles, cash, and campaign progress.

## 4. Regeneration Procedure
```bash
# 1. Download fresh Geofabrik Zimbabwe PBF + MD5 into scratch/osm/
# 2. Extract 1:1 Harare manifest + 328 sectors:
ZIMBABWE_PBF_PATH=/path/to/zimbabwe-latest.osm.pbf node scripts/extract_harare_osm.mjs
# 3. Regenerate additive road infrastructure records:
node scripts/extract_harare_osm.mjs --derive-infrastructure
# 4. Run full verification:
npm run typecheck && npx vitest run tests/unit/ && npm run build
```
