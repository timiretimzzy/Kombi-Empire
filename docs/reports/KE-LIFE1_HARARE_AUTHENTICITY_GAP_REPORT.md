# KE-LIFE1 Harare Authenticity Gap Report

- Date: 2026-11-30
- Source commit: `67ed0e20b4e882391b394c257aaff34722723d46`
- Scope: actual committed road/data assets and integrated hydration code
- Status: **Implemented with documented gaps; no new environment project started**

## 1. Claim discipline

The road graph is genuinely OSM-derived. The rendered city as a whole is **not** a complete geographically accurate representation because building footprints and land-use polygons are absent from committed runtime data. This report keeps those facts separate.

Classification: **REAL** = committed OSM-derived geometry/tag data; **DERIVED** = computed from real OSM topology/fields; **APPROX** = authored/procedural; **ABSENT** = no committed records.

## 2. Road network — REAL

`public/data/harare-roads/harare-manifest.json:1` records:

- Source: Geofabrik Zimbabwe OSM extract, `zimbabwe-latest.osm.pbf`
- License: ODbL 1.0, © OpenStreetMap contributors
- Extract: `182,035,932` bytes, MD5 `8b7d8f7177d77204f94e1ddb11330504`
- Extracted: `2026-11-26T15:54:59.638Z`
- Projection: origin `-17.8292, 31.0522`, bbox approximately `36 km × 36 km`
- `totalSegments=59,600`, `totalRoadKm=7,559.2`, `totalNodes=45,242`
- `arterialSegments=7,801`, `arterialJunctions=6,663`
- `onewaySegments=2,974`, `roundaboutSegments=261`
- `mainComponentCoveragePct=99.55`, `sectorCount=322`

Sector files sum to 59,600 segments across 322 JSON files. Runtime manifest hydration and sector streaming are at `src/game/world/harareOpenWorldMap.ts:698-787`; driving-scene fetch/hydration is at `src/game/rendering/three/driving/harareDrivingScene.ts:127-169`; tests assert the Geofabrik/ODbL provenance and scale at `tests/unit/openWorldDriving.test.ts:61-76`.

The pre-hydration radial fallback (`harareOpenWorldMap.ts:501-564`) is approximate, but it is replaced by OSM data when hydration succeeds.

## 3. Building footprints — ABSENT / procedural visuals

`public/data/harare-roads/harare-infrastructure.json:1` reports `footprints=0`, `osmHydrated=false`, and provenance `footprints="full_pbf_osm_tag_pass_required"`. Tests explicitly expect empty footprints (`tests/unit/keLife1MapAndRoads.test.ts:105-111`).

A real PBF tag pass exists in `scripts/extract_harare_osm.mjs:895-1091` with building capture at `:917` and polygon construction at `:979-995`, but it was not the derivation used for the committed infrastructure file. Therefore buildings seen in driving mode are procedural along OSM road polylines (`harareDrivingScene.ts:1521-1649`, `:1893-1957`), not real OSM building polygons.

KE-LIFE1 decor only uses OSM footprints when `geography.osmHydrated` is true (`src/game/rendering/three/driving/keLife1EnvironmentDecor.ts:783-825`); the committed flag is false, so it uses district anchors (`:827-848`).

## 4. Land use — ABSENT / procedural character

`harare-infrastructure.json:1` reports `landUse=0`, `osmHydrated=false`, and `landUse="full_pbf_osm_tag_pass_required"`; tests expect empty land use (`keLife1MapAndRoads.test.ts:109-111`). District identity is nearest-anchor classification in `scripts/extract_harare_osm.mjs:75-120`, not OSM admin or land-use polygons. Visual land-use character comes from procedural decor, lot pads and building mixes.

## 5. District identities — REAL names, APPROX boundaries

All 16 intended identities are declared in `src/game/world/metropolitanHarare.ts:90-420`: Harare CBD, Mbare Musika, Southerton Industrial, Highfield (Machipisa), Glen View, Budiriro, Warren Park, Kuwadzana, Dzivarasekwa, Westgate, Avondale, Mount Pleasant (UZ), Mabvuku, Tafara, Borrowdale Village and Chitungwiza.

Real-ish GPS anchors are hardcoded in `scripts/extract_harare_osm.mjs:75-97`, and all 15 non-CBD hubs have real OSM route distances from the manifest (`:567-591`), e.g. Mbare 5.04 km, Avondale 4.77 km, Chitungwiza 22.64 km. Tests assert real segments and reachable CBD routes for every district (`openWorldDriving.test.ts:78-94`). Boundaries/zones remain authored approximations.

## 6. Landmarks and ranks — APPROX, snapped to REAL roads

Four landmarks are hand-authored at plausible coordinates in `harareDrivingScene.ts:584-618`: Reserve Bank of Zimbabwe, Eastgate Centre, Mbare Musika Water Tower and Borrowdale Sam Levy’s Archway. They are Blender-model placements, not OSM-verified POI extraction.

Rank/bus/fuel/workshop/checkpoint POIs are authored in `src/game/world/harareOpenWorldMap.ts:479-499`, `:566-626`, `:628-687`, then snapped to the nearest hydrated OSM centerline (`:581-588`). The snapping surface is real; the POI identities/base coordinates are authored approximations.

## 7. Road infrastructure and signage — DERIVED, not a real tag inventory

Committed additive infrastructure counts (`harare-infrastructure.json:1`):

| Kind | Count | Meaning |
|---|---:|---|
| Crossings | 1,014 | Derived from arterial junction topology degree ≥ 4 |
| Traffic signals | 448 | Derived from arterial junction topology / traffic-robot rule |
| Turn restrictions | 2,321 | Derived from one-way implicit no-U-turn |
| Speed signs / limits | 2,436 | From segment `maxspeed` where available; class defaults otherwise |
| Building footprints | 0 | Absent |
| Land use | 0 | Absent |

Derivation logic is at `scripts/extract_harare_osm.mjs:786-892`; runtime hydration is additive at `src/game/world/harareRoadInfrastructure.ts:266-409`. A real PBF crossing/signal/restriction pass exists (`:895-1091`) but is not the committed source.

No renderer reference was found that draws these infrastructure records as 3D signage in driving mode. Fixed management-diorama road signs exist at `src/game/rendering/three/environment/harareSliceBuilder.ts:160-169`.

## 8. GPS consistency — REAL after hydration

- Metric OSM projection: `harareOpenWorldMap.ts:18-31`
- Minimap projection: `src/game/world/minimapMath.ts:36-57`
- Minimap draws loaded OSM segments: `src/game/ui/drivingHud.ts:1000-1026`
- Dijkstra navigation over hydrated OSM adjacency, respecting one-way: `harareOpenWorldMap.ts:1183-1318`
- Wrong-way detection from OSM one-way and segment tangent: `:981-990`
- Surface/centerline sampling from hydrated segments: `:897-1020`
- Browser suites assert `osmHydrated=true`, e.g. `tests/browser/keLife1Stage4World.spec.ts:226-229`

## 9. Speed and surface metadata — OSM-influenced, partly defaulted

Across 59,600 committed segments, measured distributions include:

- Surfaces: asphalt `47,466`, paved `5,791`, unpaved `6,115`, plus smaller dirt/ground/gravel/compacted/sand classes.
- Speeds: `40 km/h` on `41,807`, `30` on `9,980`, `50` on `3,466`, `60` on `1,794`, `80` on `1,731`, `120` on `246`, plus smaller classes.
- Named roads: `18,168`; unnamed roads: `41,432`.

OSM `surface` is used where present, otherwise defaulted (`scripts/extract_harare_osm.mjs:347`). Width defaults by highway class/lanes (`:122-144`). Speed uses `maxspeed` where parseable, otherwise class defaults (`:146-169`). Unnamed OSM ways receive generated descriptive names in `harareOpenWorldMap.ts:318-345`.

## 10. Remaining gaps — no new project in this closeout

1. Real OSM building footprints and land-use polygons are not hydrated in runtime data.
2. Major landmarks and ranks are authored approximations, not OSM POI tag extraction.
3. District boundaries are nearest-anchor game partitions, not admin geometry.
4. Many road names are generated labels rather than real OSM names.
5. Crossings/signals/turn restrictions are topology-derived, not the full PBF tag pass.
6. Infrastructure records are not rendered as driving-mode 3D signage.

These are honest beta limitations. They should inform post-feedback prioritization, not be misrepresented as completed in RC7.

Lifecycle: **Implemented: YES (real roads) · Tested: data/code audit · Verified: PENDING · Human Validated: PENDING · Complete geographic fidelity: NO**
