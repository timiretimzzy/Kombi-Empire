# `KE-GEO2` — Harare Road & Lane Geometry Report

> **Module:** `src/game/world/harareLaneGeometry.ts`  
> **Verification:** `tests/unit/keGeo2DrivingAuthenticity.test.ts` (`6/6` PASS)

## 1. Provenance Separation (`osm_mapped` vs `class_inferred`)

Every segment's `RoadLaneLayout` explicitly records `laneSource`:
- **`osm_mapped`**: Used whenever `seg.lanes` was explicitly tagged in OpenStreetMap (clamped safely to `1..6`).
- **`class_inferred`**: Deterministic fallback derived from `roadClass` (`highway`, `arterial`, `cbd_avenue`, `suburban`, `residential`, `rank_access`), `oneway`, and paved `widthMeters`.

## 2. Zimbabwean Left-Hand Traffic (LHT) Coordinate Convention

- World coordinates follow Three.js Y-up (`+X` East, `+Z` South, `-Z` North) at 1:1 meters anchored at Rezende Bus Stop.
- For travel unit tangent `(tx, tz)`, the driver's **LEFT normal** is `(+tz, -tx)`.
- **Two-way roads:** Both forward (`from -> to`) and reverse (`to -> from`) directions shift positively along their own travel left normal outside `medianWidthMeters * 0.5`, guaranteeing opposing traffic occupies opposite sides of the carriageway and never overlaps medians.
- **One-way & Roundabout roads:** `reverseLanes = 0`; lanes distribute symmetrically across full carriageway width with `laneIndex = 0` as the leftmost/curbside lane and `laneIndex = N - 1` as the rightmost/overtaking or right-turn lane.
- **Divided Carriageways:** Two-way `highway` / `arterial` / `cbd_avenue` segments with `>= 4` lanes and `widthMeters >= 13.0` receive an explicit central median (`0.8..1.6 m`) so opposing lanes never cross the central reserve.

## 3. Physical Vehicle Footprint Clamping & Grounding

- `sampleSegmentLanePose(seg, dist, reverse, laneIndex, vehicleHalfWidthM)` walks true polyline arc length (preserving 1:1 speed on curved roads), clamps lateral offsets inside `[medianHalf + 0.55 * halfWidth, roadHalf - 0.65 * halfWidth]`, and computes exact 3D elevation `sampleHarareElevationMeters(x, z) + roadSurfaceLift + (isBridge ? 2.4 : 0)` plus road-aligned longitudinal pitch `sampleHarareSurfacePitchRad`.
- `classifyVehicleLanePosition(...)` classifies any vehicle (including the player's kombi) into `legal_lane`, `opposing_lane`, `median`, `shoulder`, or `off_road` for live `F8` inspection.
