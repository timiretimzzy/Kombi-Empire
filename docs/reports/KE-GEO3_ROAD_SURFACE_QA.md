# `KE-GEO3` — Road Surface & Intersection Geometry QA Report

> **Module:** `src/game/world/harareRoadSurfaceGeometry.ts` + `src/game/rendering/three/driving/harareDrivingScene.ts`  
> **Unit Verification:** `tests/unit/keGeo3Integrity.test.ts` (PASS)  
> **Visual Evidence:** `docs/reports/screenshots/ke-geo3/01_rezende_julius_nyerere_nav_chevrons.png`, `02_mbare_intersection_clean_sidewalks_signals.png`, `03_mufakose_corridor.png`, `04_vainona_corridor.png`, `05_mount_pleasant_corridor.png`

## 1. Root Cause Identified at Source

In `harareDrivingScene.ts:1487-1501` (`KE-GEO2`), ground-level sidewalks were extruded along raw clipped segment polylines all the way to intersection endpoints at `swY = 0.115 m` (strictly above asphalt `roadY = 0.012..0.039 m`) with zero junction setback and zero clearance check against intersecting or parallel carriageways. As a result, beige sidewalk strips cut straight across intersecting roads (clearly visible at Mbare's Ardbennie Road intersection in `KE-GEO2`).

## 2. Source-Level Geometry Remediation

1. **Junction Endpoint Setback (`computeJunctionSidewalkSetback`):** Computes exact per-endpoint setback from the maximum half-width of connected cross-roads (`maxCrossHalfW + 2.4 m`) or roundabouts (`roundaboutRadius + 4.0 m`) on the full segment polyline BEFORE chunk clipping; omits non-bridge sidewalks on roundabout rings.
2. **Carriageway Intrusion Guard (`buildCleanSidewalkSpans` + `isPointInsideOtherCarriageway`):** Subdivides candidate sidewalk spans (`<= 4.0 m`) and tests both inner kerb and outer sidewalk midpoints against ALL other nearby segments on the same vertical layer. Any span intruding into another road's carriageway is cleanly split/omitted while preserving crisp kerbs along clear block faces and bridge parapets.
3. **Flush Multi-Arm Junction Aprons:** Seals all `armCount >= 3` intersections with flush sunken asphalt apron discs (`y = ny`, below tarmac) to prevent gaps or Z-fighting.

## 3. Verification Results

- **Automated Unit Proof:** Every emitted sidewalk midpoint across Rezende CBD and Mbare Musika verified `isPointInsideOtherCarriageway === false`, and roundabout segments emit `0` non-bridge sidewalks (`tests/unit/keGeo3Integrity.test.ts` PASS).
- **Visual Before/After Inspection:** `02_mbare_intersection_clean_sidewalks_signals.png` confirms zero pavement intrusion across Ardbennie Road's carriageway while preserving clean sidewalks along the left block face.
