# `KE-GEO2` — Intersection, Turning, Roundabout & Signal Simulation Report

> **Module:** `src/game/driving/harareJunctionControl.ts`  
> **Verification:** `tests/unit/keGeo2DrivingAuthenticity.test.ts` (`6/6` PASS)

## 1. Junction Classification & Provenance

| Control Type | Provenance Tag | Rule |
| --- | --- | --- |
| `signalized` | `osm_mapped_signal` | Explicitly mapped OSM `highway=traffic_signals` nodes from `HARARE_OPEN_WORLD.osmSignals` (`13` verified OSM nodes, `<= 26 m`) |
| `signalized` | `derived_signal_candidate` | Topology-derived arterial junctions (`harare-infrastructure.json` / `node.hasTrafficRobot` / major 4+ arm arterials) — explicitly distinguished from verified OSM signals |
| `roundabout` | `osm_roundabout` | OSM `junction=roundabout` nodes with Zimbabwean clockwise LHT circulation |
| `yield` | `hierarchy_yield` | 3-arm minor-meets-arterial T-junctions & merges |
| `uncontrolled` | `uncontrolled` | Residential & local streets |

## 2. Deterministic Deadlock-Free Signal Controller

- Orthogonal 2-phase grouping (`ns`: `|cos(heading)| >= 0.7071`, `ew`: otherwise) with deterministic per-node phase offset (`hashNodeId(nodeId) % 24 s`) creating natural green waves along CBD corridors.
- Phase timings scale by time-of-day bucket:
  - **Peak (`morning_peak` / `evening_peak`):** `24.0 s` Green → `3.5 s` Amber → `1.5 s` All-Red clearance (`58.0 s` full cycle).
  - **Standard (`midday` / `afternoon`):** `20.0 s` Green → `3.5 s` Amber → `1.5 s` All-Red (`50.0 s` full cycle).
  - **Off-Peak (`night` / `dawn`):** `14.0 s` Green → `3.0 s` Amber → `1.2 s` All-Red (`36.4 s` full cycle).
- Unit tests verify across a full `60 s` sweep that orthogonal `NS` and `EW` approaches are **never** simultaneously green and always cycle cleanly through `green -> amber -> red`.

## 3. Legal Movements, 374 OSM Turn Restrictions & Smooth Bézier Turns

- `getLegalOutgoingMoves(...)` filters `HARARE_OPEN_WORLD.adjacency` against:
  1. OSM one-way legality (`nextSeg.oneway && edge.reverse` forbidden).
  2. All **`374` mapped Harare OSM turn restrictions** via `isHarareTurnAllowed(prevSegment.id, arrivedNodeId, nextSeg.id)`.
  3. Heavy-vehicle width clearance (`civ_zupco_bus` & `civ_isuzu_truck` barred from `< 7.8 m` residential streets).
- `buildSmoothJunctionTurn(...)` constructs a quadratic Bézier curve from the incoming lane setback (`<= 6.0 m`) through the tangent ray intersection / junction node to the outgoing lane exit alignment (`<= 6.5 m`), eliminating heading snaps and pavement corner-cutting.
- Roundabout entry checks `hasCirculatingRoundaboutTraffic(...)` within `22 m` of the roundabout node before entering, enforcing Zimbabwean clockwise LHT yielding.
