# Kombi Empire — Assignment KE-D10 Session Report

- **Assignment:** `KE-D10` — Greater Harare Metropolitan World, 3-Tier Off-Screen Simulation & City-Scale Fleet Operations
- **Status:** **ACCEPTED**
- **Branch:** `main`
- **Date:** 2026-11-26

---

## 1. Executive Summary
`KE-D10` transforms Kombi Empire from an inner-CBD prototype into a geographically coherent **Greater Harare Metropolitan Transport Simulation**:
- **16 Authentic Greater Harare Districts** (`cbd`, `mbare`, `glen_view`, `avondale`, `warren_park`, `chitungwiza`, `southerton`, `highfield`, `westgate`, `budiriro`, `kuwadzana`, `dzivarasekwa`, `mount_pleasant`, `mabvuku`, `tafara`, `borrowdale`) organized across **4 Progressive Expansion Zones** (`Zone 1..4`) with real geographic coordinates (`N = Borrowdale/UZ`, `S = Mbare/Chitungwiza`, `SW = Glen View/Budiriro`, `W = Warren Park/Westgate/Kuwadzana/Dzivarasekwa`, `E = Mabvuku/Tafara`).
- **14 Greater Harare Commuter Corridors** preserving all 5 original starter/Zone-1 route IDs (`mbare-cbd`, `glen-view-cbd`, `chitungwiza-cbd`, `warren-park-cbd`, `avondale-cbd`) and adding 9 new progressive metropolitan corridors (`southerton-cbd`, `highfield-cbd`, `westgate-cbd`, `budiriro-cbd`, `kuwadzana-cbd`, `dzivarasekwa-cbd`, `mount-pleasant-cbd`, `mabvuku-cbd`, `borrowdale-express`).
- **Real 3-Tier Off-Screen Highway Simulation (`local_3d | district_lod | offscreen_corridor`):** Kombis operating corridors `> 5 km` physically depart Harare Central Rank in 3D, exit the visible 3D CBD sector at the arterial perimeter portal (`mesh.visible = false`, `0` DC), traverse real remaining highway kilometres off-screen (`offscreenProgressKm / offscreenLegDistanceKm`, real fuel burn, condition wear, and live ETA), complete suburban terminal alighting and return boarding off-screen, and physically re-enter visible 3D Harare CBD on their return leg with **zero teleportation, `diff === 0` passenger conservation, and `diff === 0` cash ledger reconciliation**.
- **Interactive SVG Greater Harare Metropolitan Map & City-Scale Fleet Operations UI:** Added `Metro Map (X/16)` inside the `Routes` drawer with clickable locked/unlocked districts, live moving kombi markers along arterial corridors, off-screen highway telemetry, and District Unlock Charter controls, plus upgraded `Fleet` drawer (`All | 3D | Hwy | Alerts`) showing live sim-tier badges, highway ETA, and location labels.

## 2. Key Files Created / Modified
- **Design & ADR:** [docs/18_GREATER_HARARE_METROPOLITAN_WORLD.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/18_GREATER_HARARE_METROPOLITAN_WORLD.md), [docs/architecture/ADR-013_METROPOLITAN_OFFSCREEN_SIMULATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-013_METROPOLITAN_OFFSCREEN_SIMULATION.md)
- **Domain & Simulation:** [src/game/world/metropolitanHarare.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/world/metropolitanHarare.ts), [src/game/routes/roadGraph.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/roadGraph.ts), [src/game/routes/harareRoutes.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/routes/harareRoutes.ts), [src/game/vehicles/types.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/vehicles/types.ts), [src/game/vehicles/garage.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/vehicles/garage.ts), [src/game/simulation/engine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/simulation/engine.ts)
- **Rendering & Culling:** [src/game/rendering/three/scene/harareThreeScene.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/scene/harareThreeScene.ts) (`offscreen_corridor` culling + `MAX_VISIBLE_LOCAL_3D_KOMBIS = 5` LOD cap)
- **UI & Wiring:** [src/game/ui/icons.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/ui/icons.ts), [src/game/ui/hud.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/ui/hud.ts), [src/main.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/main.ts), [src/style.css](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/style.css)
- **Tests:** [tests/unit/metropolitanWorld.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/unit/metropolitanWorld.test.ts), [tests/integration/offscreenTransit.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/offscreenTransit.test.ts), [tests/browser/ke_d10_metropolitan_story.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_d10_metropolitan_story.spec.ts)

## 3. Verification Evidence
- **Unit & Integration Tests:** `metropolitanWorld.test.ts` (`3/3` passed) and `offscreenTransit.test.ts` (`2/2` passed) verifying:
  - 16 districts, 4 zones, geographic coordinates, chapter/reputation/cash gates, and anti-duplicate unlocks.
  - Full `local_3d → offscreen_corridor (Seke Highway 19 km) → suburban turnaround → offscreen_corridor return → local_3d CBD re-entry` with mid-offscreen Save V9 reload, `diff === 0` passenger conservation, and `diff === 0` cash ledger reconciliation.
  - Short inner-city `mbare-cbd` (`4.5 km`) remaining 100% `local_3d`.
- **Cross-Browser Playwright Verification:** Passed on Desktop Chrome, Desktop Firefox, and Mobile Chrome with live SVG off-screen kombi tracking, `Hwy` fleet filter, and `< 120` WebGL steady draw calls (`103 DC` measured at 25 active kombis on Desktop Chrome).
- **Visual Evidence:** [03_desktop_1280_metro_map_live_offscreen.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/03_desktop_1280_metro_map_live_offscreen.png), [04_desktop_1280_fleet_ops_offscreen.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/04_desktop_1280_fleet_ops_offscreen.png), [07_tablet_820x1180_metro_map.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/07_tablet_820x1180_metro_map.png).
