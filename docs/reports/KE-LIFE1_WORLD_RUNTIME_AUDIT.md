# KE-LIFE1 World Runtime Audit

- Date: 2026-11-30
- Source commit: `67ed0e20b4e882391b394c257aaff34722723d46`
- Scope: integrated source, tests and sampled stage-4 diagnostics; no live browser claim in this report
- Status: **Implemented and code-audited; live visual verification pending**

## 1. Reporting rule

This audit separates:

1. **Active** — simulation entities exist and are advanced by the driving loop.
2. **Visible** — a renderer path exists and sampled diagnostics report visible instances.
3. **Declared-only / unproven** — roles exist in data or logic but were not observed in sampled evidence.

A role declared in code is not counted as a visibly encountered NPC.

## 2. Active and visible systems

| System | Active | Visible/rendered | Evidence |
|---|---|---|---|
| Civilian traffic | Yes | Yes | Seven kinds (`honda_fit`, `corolla_sedan`, `hilux_bakkie`, `isuzu_truck`, `toyota_vitz`, `toyota_wish`, `zupco_bus`) in `src/game/driving/openWorldTraffic.ts:30-38`; spawn, junction and obstacle logic at `:93-206`, `:228-375`, `:377-455`; instanced render pools and culling in `src/game/rendering/three/driving/harareDrivingScene.ts:1115-1172`; driving-loop wiring in `src/main.ts:1938-1948`, `:2133-2135`. |
| Rank street-life NPCs | Yes | Yes when active | Roles and caps in `src/game/driving/rankNpcSimulation.ts:28-44`, `:146-165`; instanced rigged-commuter renderer with idle/walk frames in `src/game/rendering/three/driving/keLife1NpcScene.ts:113-165`, `:174-252`; scene/main wiring at `harareDrivingScene.ts:470-511`, `src/main.ts:1975-1980`, `:2007-2009`, `:2021`, `:2041-2043`. |
| ZRP officers | Yes | Conditionally visible | Rank role `zrp_officer`, cap 3, weighted near checkpoints (`rankNpcSimulation.ts:37-44`, `:154-160`, `:262-264`); rendered by the same NPC scene when active. Sampled rank evidence reports `zrp_officer:1` (`docs/evidence/ke-life1-integration/logs/stage4-browser-summary.json:70-79`). |
| Mahwindi / vendors / pedestrians | Yes | Sampled visible | Role caps 4 / 3 / 6 (`rankNpcSimulation.ts:154-157`); movement/poses at `:427-456`, `:548-575`; sampled rank evidence reports `mahwindi:2`, `vendor:1`, `pedestrian:4` (`stage4-browser-summary.json:70-79`). |
| Mobile ZRP patrols | Yes | **Not proven visible** | Bounded deterministic patrol simulation and enforcement observation (`src/game/driving/policePatrolSimulation.ts:48-158`, `:160-316`; `src/main.ts:1958-1973`; `src/game/driving/drivingSession.ts:844-922`). No dedicated patrol-vehicle render path was found in `src/game/rendering/three/driving/**`; sampled diagnostics report `patrolCount:3`, but this is simulation state. |
| Fixed ZRP / VID checkpoints | Yes, as encounter logic | Not a dedicated visible prop | POIs defined in `src/game/world/harareOpenWorldMap.ts:669-690`; session proximity/fine logic at `src/game/driving/drivingSession.ts:924-954`, `:1102-1108`; POI beacons explicitly exclude `zrp_checkpoint` (`harareDrivingScene.ts:890-904`). |
| City council officers | Yes, code-possible | **Not evidenced at sampled anchor** | Role cap 2 (`rankNpcSimulation.ts:32`, `:42`, `:151`, `:159`); generated on `rank_bay`/`bus_stop` anchors with enforcement/street weighting (`:265-274`); sampled rank evidence reports `council_officer:0` (`stage4-browser-summary.json:70-79`). They are not restricted to the CBD sample by code, but no sampled encounter outside it was found. |
| District roadside decor | Yes | Yes | District profiles for all 16 districts, including requested six, in `src/game/rendering/three/driving/keLife1EnvironmentDecor.ts:215-274`; instanced placement/culling at `:96-175`, `:459-519`, `:572-651`; sampled counts in `stage4-browser-summary.json`. |
| Rank activity | Yes | Indirectly visible | Activity profile derived from district/time/rain/congestion/rank passengers in `src/main.ts:1898-1948`; influences traffic and NPC desired counts (`trafficProfiles.ts:269-337`, `rankNpcSimulation.ts:226-274`). |

## 3. District samples

Sampled stage-4 diagnostics (`docs/evidence/ke-life1-integration/logs/stage4-browser-summary.json`) report district traffic profiles and decor for CBD, Mbare, Southerton, Highfield, Glen View and Borrowdale. Representative profile values:

| District | Traffic target/max | Character |
|---|---:|---|
| CBD | 54 / 57 | Dense mixed commuter traffic |
| Mbare | 54 / 57 | Dense rank/commuter traffic |
| Southerton | 50 / 53 | More truck/industrial bias |
| Highfield | 53 / 56 | Dense commuter traffic |
| Glen View | 51 / 54 | Dense local traffic |
| Borrowdale | 39 / 42 | `preferLightVehicles:true`, lower bus/truck mix |

These are sampled simulation diagnostics, not a census of every visible vehicle. The sampled rank anchor produced 8 NPCs: 2 mahwindi, 1 vendor, 4 pedestrians, 1 ZRP officer, 0 council officers.

## 4. Movement, spawning and junction behavior

- Traffic follows OSM polylines with lane offsets and heading from segment tangent (`openWorldTraffic.ts:206-285`, `:315-375`).
- Junction transitions select outgoing segments, reject wrong-way one-way moves and avoid immediate U-turns where possible (`openWorldTraffic.ts:287-375`).
- Spawn/despawn uses deterministic seeding, minimum clearance, forward-cone exclusion, respawn delay and hard caps (`openWorldTraffic.ts:13-27`, `:93-206`, `:228-375`, `:437-455`).
- Rank NPCs use bounded pools, stable slots, activation/retention radii, one-way-safe placement and forward-spawn exclusion (`rankNpcSimulation.ts:290-344`, `:355-497`, `:499-575`).
- NPC presentation selects idle/walk pose frames from the baked rigged commuter GLB (`keLife1NpcScene.ts:131-165`, `:174-252`).

## 5. Limitations and known beta gaps

- No fresh interactive browser session was performed for this code audit; occlusion, pop-in, animation smoothness and model-load success require live QA.
- Mobile patrols affect enforcement but were not found as visible 3D patrol vehicles.
- Fixed checkpoint logic exists without a dedicated beacon/model in the driving POI renderer.
- Council officers are possible in code but were not observed in the sampled rank evidence.
- Only one character GLB (`public/assets/models/characters/char_commuter_rigged.glb`) is used for street-life NPCs, with tint/pose variation.
- Stage-4 diagnostics are historical evidence committed at `67ed0e2`; they are not equivalent to post-deployment live observation.

## 6. Conclusion

KE-LIFE1 adds real active traffic, street-life NPC simulation and instanced presentation, with district-specific profiles. It does **not** fully solve living-world visibility: patrol vehicles and fixed checkpoints lack dedicated visual proof, and council officers were not sampled as visible. These limitations must be stated to beta testers and used to prioritize post-feedback work.

Lifecycle: **Implemented: YES · Tested: author/code evidence · Verified: PENDING · Human Validated: PENDING**
