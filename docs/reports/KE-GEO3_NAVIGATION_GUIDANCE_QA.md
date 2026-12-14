# `KE-GEO3` — Yellow Navigation Direction Line QA Report

> **Modules:** `src/game/world/harareRoadSurfaceGeometry.ts` (`buildLaneCenteredNavPath`) + `src/game/rendering/three/driving/harareDrivingScene.ts` (`createNavChevronTexture`, `createElevatedRibbonGeometry`)  
> **Unit Verification:** `tests/unit/keGeo3Integrity.test.ts` (PASS)

## 1. Root Cause Identified

Previously (`harareDrivingScene.ts:899-900`), `syncNavRouteRibbon` lofted a flat, unpatterned translucent yellow strip directly along raw `navRoute.points` (road centerlines) at fixed `y = 0.102`, causing the line to sit on the white center divider instead of the player's Zimbabwean LHT lane, cut corners at junctions, and give no forward directional cue.

## 2. Source-Level Remediation

1. **Authoritative LHT Lane-Center Derivation (`buildLaneCenteredNavPath`):** Walks `navRoute.segmentIds` with resolved traversal direction (`from -> to` vs `to -> from`), samples every point from `sampleSegmentLanePose(seg, dist, reverse, 0, 0.9)` (`harareLaneGeometry.ts`), and connects consecutive segments with 5-point quadratic Bézier intersection fillets on exact Highveld/bridge elevation (`pt.y + 0.055`).
2. **Animated Forward-Pointing Amber Chevrons (`createNavChevronTexture`):** Pure Canvas 2D (`0` SVG) high-contrast forward-pointing amber chevron texture (`128 × 256`, scrolling forward at `0.85 cycles/s`) framed by subtle outer rails so direction of travel is unmistakable without obscuring road markings or traffic.

## 3. Verification Results

- **Bidirectional Lane-Center Alignment:** Verified along BOTH **Rezende → Mbare** and **Mbare → Rezende** that `lanePath[0]` starts immediately on the active player segment (`<= 18 m` from origin) and `>= 95%` of mid-segment points sit strictly in `status === 'legal_lane'` within `<= 0.75 m` of the exact LHT lane center with finite, continuous elevation (`tests/unit/keGeo3Integrity.test.ts` PASS).
- **Visual Inspection (`01_rezende_julius_nyerere_nav_chevrons.png`, `02_mbare_intersection_clean_sidewalks_signals.png`, `06_warren_park_mobile_390x844.png`):** Forward-pointing yellow chevrons start immediately ahead of the kombi in Rezende CBD (aligned directly over the `F8` green LHT lane guide), curve cleanly into Mbare Musika, and align dead-center in the return LHT lane on Warren Park mobile with zero flickering, floating, or sidewalk cutting.
