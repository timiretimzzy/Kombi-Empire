# `KE-GEO2` — Harare Traffic & Driving Authenticity Architecture

> **Milestone:** `KE-GEO2: Harare Driving Authenticity`  
> **Foundation:** `KE-GEO1` (`26f4676`) · **ADR:** `ADR-027`  
> **Frozen Boundaries Preserved:** Rezende origin (`OSM Way 1454780701`), 1:1 metric scale, `59,486`-segment OSM network, `374` turn restrictions, `328` sectors, `vehiclePhysics.ts`, `server/**`, Save Schema `V12`.

## 1. Single Authoritative Architecture (Zero Competing Engines)

`KE-GEO2` extends the existing pure-TypeScript simulation core and 3D presentation pipeline without duplicating the road graph or creating a second traffic engine:

```mermaid
flowchart LR
  OSM["KE-GEO1 OSM Graph (59,486 segs, 374 TRs)"] --> LANE["harareLaneGeometry.ts (Pure-TS LHT Lanes)"]
  OSM --> JUNC["harareJunctionControl.ts (Pure-TS Junctions, Signals, Bezier Turns)"]
  INFRA["harare-infrastructure.json (13 OSM Signals, 201 Crossings)"] --> JUNC
  DEM["harareElevation.ts (Copernicus GLO-90 Calibrated)"] --> LANE
  LANE --> AI["HarareOpenWorldTrafficAI (openWorldTraffic.ts)"]
  JUNC --> AI
  PROF["trafficProfiles.ts (6 Time-of-Day Buckets x 18 Districts)"] --> AI
  NPC["RankNpcSimulation (Pedestrians & Rank Activity)"] --> AI
  AI --> SESSION["HarareDrivingSession (drivingSession.ts)"]
  SESSION --> SCENE["HarareDrivingScene (Instanced Vehicles + 2-DC Signal Robots + F8 Inspector)"]
```

## 2. Module Ownership & Pure-TS Isolation

| Module | Layer | Responsibilities | Pure-TS? |
| --- | --- | --- | :---: |
| `src/game/world/harareLaneGeometry.ts` | Pure-TS Core | Multi-lane Zimbabwean LHT layout (`osm_mapped` vs `class_inferred`), footprint clamping, lane classification | YES (`0` DOM/Three/`Math.random`) |
| `src/game/world/harareElevation.ts` | Pure-TS Core | Copernicus GLO-90 calibrated Highveld heightfield + road-aligned longitudinal slope pitch | YES |
| `src/game/driving/harareJunctionControl.ts` | Pure-TS Core | Junction provenance (`osm_mapped_signal` vs `derived_signal_candidate` vs `osm_roundabout` vs `hierarchy_yield`), deadlock-free 2-phase signals, 374-TR legal move filter, quadratic Bézier turns | YES |
| `src/game/driving/openWorldTraffic.ts` | Pure-TS Core | Single authoritative Harare traffic AI: IDM headway, signal stopping, clockwise roundabout yielding, kombi/ZUPCO rank boarding, pedestrian yielding, 60 m spatial hash, Full/Reduced LOD, pause/step/reseed | YES |
| `src/game/driving/drivingSession.ts` | Pure-TS Core | Feeds live `WorldActivityProfile`, player heading, and active pedestrians into traffic AI; exposes player lane & upcoming signal telemetry | YES |
| `src/game/rendering/three/driving/harareDrivingScene.ts` | WebGL 3D | Grounded vehicle Y + bridge deck lift + slope pitch; 2-DC GPU-instanced signal robots; extended `F8` 3D lane/vector overlay (`0` DC when off) | Browser 3D |
| `src/main.ts` | Integration | Feeds `keLife1RankNpcs` pedestrians before `session.step()`; renders `F8` panel; exposes `setTrafficPaused`, `stepTrafficOnce`, `reseedTraffic`, `getTrafficDiagnostics` | Browser |
