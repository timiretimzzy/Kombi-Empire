# `KE-GEO2` — Harare Traffic Behaviour & Demand Report

> **Modules:** `src/game/driving/openWorldTraffic.ts`, `src/game/driving/trafficProfiles.ts`, `src/game/driving/drivingSession.ts`  
> **Verification:** `tests/unit/keGeo2DrivingAuthenticity.test.ts` + `tests/unit/keLife1TrafficAndPatrol.test.ts` (PASS)

## 1. Harare Vehicle Composition & Roles

All 7 existing Blender 4.5 sculpted Zimbabwean civilian vehicle assets are preserved and mapped to explicit behavioural roles (zero generic placeholder boxes):

| Asset Key | Harare Class | Role | Behaviour |
| --- | --- | --- | --- |
| `civ_toyota_wish` | Toyota Wish / Commuter Mushikashika | `commuter_kombi` | Kerbside lane preference (`lane 0`), pulls in for `3.2–5.8 s` boarding near `rank_bay`/`bus_stop` POIs with cooldown |
| `civ_zupco_bus` | ZUPCO Commuter Coach | `zupco_bus` | Arterial-only (`width >= 7.8 m`), deliberate acceleration (`2.2 m/s²`), stops at `rank_bay`/`bus_stop` POIs |
| `civ_isuzu_truck` | Isuzu Commercial Delivery | `commercial` | Arterial/industrial bias (`Southerton` `1.8×`), barred from narrow residential streets |
| `civ_honda_fit`, `civ_toyota_vitz`, `civ_corolla_sedan`, `civ_hilux_bakkie` | Harare Private Fleet | `private` | Multi-lane selection, deterministic pace variation (`driverPaceFactor ∈ [0.88, 1.12]`) |

## 2. Car-Following, Yielding & Blockage Recovery

- **IDM-Inspired Headway:** Safe spacing `max(r + 4.8 m, r + 3.0 m + 1.45 * v)` evaluated via a `60 m × 60 m` spatial hash grid against both other traffic agents and the player's kombi.
- **Pedestrian Crossing Safety:** `main.ts` supplies live `RankNpcSimulation` pedestrian positions to `drivingSession.setExternalPedestrians(...)`; full-LOD vehicles yield (`state = 'yielding_pedestrian'`) whenever a pedestrian is within `12.5 m` ahead and `halfWidth + 1.45 m` laterally.
- **Anti-Deadlock Recovery:** Vehicles stuck at `< 0.35 m/s` behind another vehicle for `> 14 s` transition to `recovering_blockage` and recycle cleanly outside player sightline (`>= 85 m` clearance, never popping inside the player's close forward cone `< 150 m`).

## 3. Time-of-Day & District Demand Variation

`WorldActivityProfile` drives `HarareOpenWorldTrafficAI` across all 6 time buckets (`dawn`, `morning_peak`, `midday`, `afternoon`, `evening_peak`, `night`) and all 18 Harare districts (busier CBD/Mbare/Chitungwiza vs calmer Vainona/Borrowdale/Mount Pleasant; industrial truck bias in Southerton).

## 4. Simulation LOD & Deterministic Debug Controls

- **Full LOD (`<= 220 m`):** IDM car-following, signal stop lines, clockwise roundabout yielding, smooth Bézier turns, pedestrian yielding, rank boarding.
- **Reduced LOD (`220–560 m`):** Multi-lane movement + basic signal/junction progression.
- **Recycled (`> 760 m`):** Re-seeded cleanly outside player clearance radius.
- **F8 Debug Controls:** `setTrafficPaused`, `stepTrafficOnce`, `reseedTraffic`, and `getTrafficDiagnostics` allow exact deterministic reproduction.
