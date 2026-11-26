# ADR-013: Greater Harare 16-District World & 3-Tier Off-Screen Vehicle Simulation (`KE-D10`)

- **Status:** Accepted
- **Date:** 2026-11-26
- **Scope:** `src/game/world/metropolitanHarare.ts`, `src/game/routes/harareRoutes.ts`, `src/game/vehicles/types.ts`, `src/game/simulation/engine.ts`, `src/game/rendering/three/scene/harareThreeScene.ts`, `src/game/ui/hud.ts`

## Context
Harare's commuter transport economy spans 20+ km metropolitan corridors (Chitungwiza, Mabvuku, Tafara, Kuwadzana, Budiriro, Borrowdale). Rendering 400+ square kilometers at full 3D diorama detail in a browser would obliterate WebGL memory and draw-call budgets (`< 120` DC), while keeping all vehicles turning around on a tiny on-screen loop breaks metropolitan scale immersion.

## Decision
1. **3-Tier Vehicle Simulation (`simTier: 'local_3d' | 'district_lod' | 'offscreen_corridor'`):**
   - `local_3d`: Full 3D road-graph traversal inside the visible Inner Harare CBD sector (up to 5 km radius).
   - `offscreen_corridor`: Once a kombi on any metropolitan corridor (`distanceKm > 5.0`) reaches its perimeter highway portal, it physically exits the visible 3D world (`mesh.visible = false`, `0` draw calls) and traverses its real remaining highway distance (`offscreenLegDistanceKm`) deterministically using vehicle speed, road congestion, crew multipliers, and active Harare events.
   - `district_lod`: Near-portal transition / overflow local rendering cap so even 50–100 vehicle empires stay strictly `< 120` WebGL draw calls.
2. **Exact Conservation Across Transitions:** Passenger manifests (`VehiclePassengerManifest`), locked fares, crew fatigue, fuel burn, and wear remain 100% continuous across `local_3d ↔ offscreen_corridor` transitions (`verifyPassengerConservation().diff === 0`).
3. **Interactive SVG Greater Harare Metropolitan Map & Progressive 4-Zone Unlocks:** Players view all 16 districts, locked expansion zones, and live moving off-screen kombis with real ETAs directly inside the HUD.

## Consequences
- Kombis physically leave the visible city and return minutes later with completed suburban legs.
- Fleet scalability from 3 to 100+ vehicles with zero WebGL draw-call blowup.
- Zero DOM/Three.js imports in `src/game/world/metropolitanHarare.ts`.
