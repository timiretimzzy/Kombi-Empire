# KE-LIFE1 — Read-Only Investigation Report

- **Date:** 2026-11-29
- **Baseline Audited:** `v0.9.0-rc.6 @ 337ed2387e8cab8932504e21f3a3f25f8a89a8a1` (live public beta)
- **Mode:** Strictly Read-Only (`0` source files modified)
- **Auditors:** `project-orchestrator`, `driving-engineer`, `gameplay-designer`, `world-integrity-auditor`, `ui-ux-auditor`
- **Cross-Check Verifier:** `technical-qa-verifier` (`PASS` — citation/claim cross-check only; same-model limitation disclosed)
- **Source of Truth:** Actual current `ke-sound1` worktree, not earlier milestone reports. `main` is stale at `c9d1811` and was not used as a baseline.

---

## 1. Executive Summary

KE-LIFE1 is not blocked by a missing game foundation; it is blocked by **under-realised systems that already have seams**. The current build has a genuine 1:1 Harare OSM road graph, a strong protected driving controller, seven civilian vehicle GLBs, a 20-file building library, fixed ZRP checkpoint fines, and a KE-PLAY1 HUD. What it lacks is the coupling and density that make those pieces feel like a city.

Ranked by player impact:

1. **The claimed ~40 km/h ceiling is real, but it is a physics equilibrium, not a display clamp.** `maxForwardKmh` values are higher, yet torque falloff, payload mass, rolling resistance, quadratic drag, condition and rain make a loaded H100 settle near 36–42 km/h. This must be fixed by rebalancing acceleration/drag at speed while keeping low-speed behaviour intact (`vehiclePhysics.ts:73-169`, `:323-389`).
2. **Speed law enforcement is sparse and binary.** A speeding fine only occurs at the nearest fixed ZRP POI when the kombi is within its 20 m radius plus a 2 m margin (~22 m), with a 45-second per-POI cooldown and a `limit + 12` threshold; there are no patrols, mobile observation, graduated penalties, or speeding history (`drivingSession.ts:955-969`; `harareOpenWorldMap.ts:669-687`, `:1025-1039`; `engine.ts:4146-4212`).
3. **The driving HUD still occupies the road.** Seven desktop key hints, permanent top buttons, money/clock chip, contract pill, toasts and onboarding strip coexist with the claimed three-tier hierarchy; tier classes are labels, not enforced visibility states (`drivingHud.ts:191-396`; `style.css:3881-4025`, `:4483-4594`).
4. **Traffic is bounded and behaviourally thin.** Exactly 7 civilian kinds, a 42-agent cap, one lane offset, no lane changes, no traffic-light obedience, no weather/time-of-day density, and teleport-style relocation beyond 760/85 m (`openWorldTraffic.ts:26-33`, `:112-155`, `:217-240`, `:276-314`, `:332-354`).
5. **The OSM extractor is road-only.** It consumes `highway`, `junction`, `oneway`, `lanes`, `maxspeed`, `surface`, `name`/`ref`; it does not retain building footprints, land use, shops, amenities, crossings, traffic-signal nodes, turn restrictions or sidewalks (`extract_harare_osm.mjs:45-60`, `:263-295`, `:335-348`). Buildings are procedural roadside placements selected by district, not real footprints (`harareDrivingScene.ts:1394-1471`, `:1757+`).
6. **NPC culture in Driving Mode is almost absent.** One rigged commuter GLB exists; Management Mode already has commuter/vendor/shopper pedestrian roles and animated walkers, but the Driving Mode scene has only static POI commuter instances and no walking agents. No mahwindi, police-officer or council-officer character asset or role exists (`public/assets/models/characters/char_commuter_rigged.glb`; `src/game/simulation/types.ts:64-79`; `src/game/simulation/harareMap.ts:602-713`; `engine.ts:3464-3483`; `src/game/rendering/three/driving/harareDrivingScene.ts:1530-1549`).
7. **Test harness drift will obscure verification.** Multiple legacy Playwright specs still navigate to `/` while the game route is `/play/`; only some use `/play/` (`tests/browser/ke_vd1_ui_qa.spec.ts:45`, `tests/browser/perf_drawcalls.spec.ts:51`, `tests/browser/ke_play1_usability_qa.spec.ts:169`). This must be handled without weakening assertions.

The strategic conclusion is: **extend, do not replace**. The highest-value first stage is narrow driving physics rebalancing plus continuous speed enforcement and HUD decluttering, followed by traffic/NPC/world lanes that consume existing data seams. No driving rewrite, no save-schema change, and no deployment are authorised.

---

## 2. Prioritized Defect Register

| ID | Feedback Ref / Source | Severity | Subsystem | Verified Root Cause (`path:line`) | Proposed Remediation | Regression Test Needed |
| --- | --- | --- | --- | --- | --- | --- |
| LIFE-001 | Mission §3 | Critical | Vehicle physics | `src/game/driving/vehiclePhysics.ts:73-169` sets H100 `maxForwardKmh: 94`, `engineAccelMs2: 5.6`; `:323-324` applies payload/condition; `:337` scales max by condition; `:357-358` torque falls to `0.22`; `:386-389` rolling drag `0.16`/`0.52`/`1.15` plus `0.0042·v²`. | Add a high-speed-capable torque/drag profile (or per-archetype top-speed parameter set) that preserves the first 0–60 km/h curve; rebalance brake/deceleration and stability for 160 km/h. | Extend `tests/unit/openWorldDriving.test.ts:110-200`; add low-speed handling and high-speed attainment/braking assertions. |
| LIFE-002 | Mission §3 | Critical | Enforcement | `src/game/driving/drivingSession.ts:955-969` checks only the nearest `zrp_checkpoint` POI within its 20 m radius + 2 m margin, cooldown 45 s; `src/game/simulation/engine.ts:4172-4212` fines fixed `US$35` at `limit + 12`; only five POIs at `src/game/world/harareOpenWorldMap.ts:669-687`, `:1025-1039`. | Add a deterministic detection model: road limit + measured speed + police/patrol presence + offence history; route all debits through `applyCashChange()`; avoid duplicate citations. | New pure-TS speed-enforcement tests; extend compliance tests without weakening `tests/unit/complianceAndEnforcement.test.ts:14-170`. |
| LIFE-003 | Mission §11 | High | Driving HUD | `src/game/ui/drivingHud.ts:215-241` permanently renders 7 top buttons plus a money/clock chip; `:342-350` renders 7 desktop key hints; `:263-270` onboarding strip; tier classes at `:192-352` are never used by JS to enforce visibility. | Collapse top actions into one contextual menu; remove persistent key-hint wall; contextual prompt/nav only; preserve the 10 Playwright-referenced `data-testid`s or coordinate replacements with verifier. | Preserve `tests/browser/ke_play1_usability_qa.spec.ts` testids; add desktop/mobile HUD density and overflow assertions. |
| LIFE-004 | Mission §5.3 / §10 | High | Traffic AI | `src/game/driving/openWorldTraffic.ts:26-33` seven kinds; `:146-155` `maxAgents = 42`; `:112-144` single lane offset; `:244-272` simple forward probe; `:276-314` random outgoing segment; no traffic-light state. | Bounded district/time/weather distributions, variant kind catalogue, lane/junction rules, pooled spawning, LOD updates. | Extend `tests/unit/openWorldDriving.test.ts:202-230`; add lifecycle, no-spawn-in-front, one-way and density-cap tests. |
| LIFE-005 | Mission §5 / §10 | High | NPC ecosystem | `public/assets/models/characters/` has one file; Driving Mode renders static POI commuter instances but no walking agents (`harareDrivingScene.ts:1530-1549`). Management Mode has commuter/vendor/shopper pedestrian roles (`types.ts:64-79`, `harareMap.ts:602-713`), but no mahwindi/police/council officer role exists. | New pure-TS world NPC simulation with visual instancing; rank/district-specific behaviours; no cash/ledger or Save V12 changes in first pass. | NPC lifecycle/spatial activation tests; visual QA at rank/CBD/Mbare. |
| LIFE-006 | Mission §7 | High | OSM data | `scripts/extract_harare_osm.mjs:45-60` allowlist only highways; `:263-295` stores only highway ways; `:335-348` output fields limited to road tags; `harareOpenWorldMap.ts:698-787` hydrates roads only. | Extend extractor to retain building/landuse/amenity/shop/crossing/signal/turn-restriction fields, versioned additively; map to rendering without changing road graph IDs. | Extractor fixture tests; map integrity tests; visual alignment checks. |
| LIFE-007 | Mission §6 | High | Buildings/environment | `harareDrivingScene.ts:1394-1471` generates buildings procedurally with district asset picking; `public/assets/models/buildings/` has 20 GLBs; no OSM footprints consumed. | District-specific authored kits + OSM footprint placement where available; improve facades, shopfronts, roofs, signs, lighting and landmark placement. | Screenshot QA in CBD/Mbare/Southerton/Highfield/Borrowdale; draw-call regression. |
| LIFE-008 | Mission §8-9 | Medium-High | Road infrastructure | `harareDrivingScene.ts:298-368`, `:1291-1349` provide stable polygon-offset tiers and some markings; nav ribbon uses `:412-421`/`:760`; props include one sign/light/barrier/shelter model each (`assetRegistry.ts` props list). Traffic lights are inferred from junctions (`harareOpenWorldMap.ts:721-734`), not full OSM signal data. | Add context-aware signs, crossings, stop/give-way, bus/rank signage, speed-limit metadata surfaced from segment data; preserve depth tiers. | Road-marking stability tests `tests/unit/kePlay1WorldAndMap.test.ts:177-402`; browser screenshots. |
| LIFE-009 | Mission §10 | Medium | Time/weather simulation | `harareOpenWorldMap.ts:972-979` has rain friction; `src/game/audio/audioDirector.ts:205-214` consumes speed/brake; traffic `update()` accepts congestion only (`openWorldTraffic.ts:217-222`). | Introduce a read-only world-activity profile derived from existing clock/weather, feeding traffic/NPC density. | Clock/weather unit tests; traffic density assertions. |
| LIFE-010 | Mission §15 | Medium | Verification harness | `tests/browser/ke_vd1_ui_qa.spec.ts:45`, `ke_d13_game_feel.spec.ts:22` and others use `/`; current game route is `/play/` (`ke_play1_usability_qa.spec.ts:169`, `perf_drawcalls.spec.ts:51`). | Fix harness routes/boilerplate without altering assertions; keep the full suite green before and after KE-LIFE1. | Full Playwright run with route-correct specs. |
| LIFE-011 | Mission §12 | Low / Interface | Sound readiness | `audioDirector.ts:205-214` already receives speed/brake; `audioTypes.ts:116` includes checkpoint cue; voice assets remain disabled from KE-SOUND1. | Expose new world events as audio cues only; do not add placeholder or mislabelled recordings. | Audio cue lifecycle tests; human listening remains `PENDING`. |

---

## 3. Detailed Specialist Findings

### Lane A — Driving Engineer (speed, physics, enforcement)

- **Finding:** The “40 km/h” complaint is an emergent physics ceiling, not a hard `40` clamp.
- **Exact citations:** `src/game/driving/vehiclePhysics.ts:73-169`, `:323-324`, `:337-358`, `:385-389`, `:527-561`.
- **Math proof:** At condition 100 and no payload, H100 `maxF = 94/3.6 = 26.11 m/s`; forward acceleration is `5.6 × payloadRatio × conditionFactor × max(0.22, 1 − 0.62v/maxF) × surfaceFriction`, while resistance is `0.16v + 0.0042v²` on paved road (`:358`, `:386-388`). Paved dry friction is `1.0 − 0.12 × surfaceWear` (`harareOpenWorldMap.ts:972-979`). Equilibrium is around 15–16 m/s (~54–56 km/h) even empty and dry; with a full load, a worn/wet surface and degraded condition, `payloadRatio = 1850/(1850 + pax×70)` and `conditionFactor = 0.62 + 0.38×condition/100` reduce acceleration further, matching the reported ~36–42 km/h.
- **Important protection:** Low-speed steering smoothing, assist stabilisation, brake-to-stop-to-reverse cushion and lateral grip are explicitly implemented at `:394-432` and `:360-376`. They must remain unchanged unless a high-speed-specific regression forces a narrow amendment.
- **High-speed risk:** `FIXED_DT_MAX = 0.05` at `:291` and main loop clamp `0.1` at `src/main.ts:1918`; at 160 km/h (44.4 m/s) one 50 ms physics step advances ~2.2 m. Collision radius checks at `:475-499` and road-boundary projection at `:449-473` need explicit high-speed verification; no evidence found yet of tunnelling, but it must be tested, not assumed.
- **Camera/audio:** Chase FOV and distance already scale with speed (`harareDrivingScene.ts:835-839`); audio receives the same `speedKmh` (`audioDirector.ts:205-214`). The speedometer reads the authoritative `state.speedKmh` (`vehiclePhysics.ts:527-532`, `drivingHud.ts:882`); `:782-783` is the speed-limit disc/overspeed class, so no display-layer trick is needed.
- **Enforcement gap:** Only the nearest fixed ZRP POI triggers evaluation, at its 20 m radius + 2 m margin with a 45 s per-POI cooldown (`drivingSession.ts:955-969`; `harareOpenWorldMap.ts:669-687`, `:1025-1039`). The engine fines `US$35` for `speedKmh > speedLimitKmh + 12`, plus `US$45` for compliance defects, with cash via `applyCashChange` (`engine.ts:4172-4212`). There is no mobile patrol, no graduated repeat-offence model, no persistent speed record, and no non-fine warning path.

### Lane B — Gameplay Designer (traffic and NPC ecosystem)

- **Finding:** Traffic is deterministic and road-following but capped and behaviourally simple.
- **Exact citations:** `src/game/driving/openWorldTraffic.ts:26-33`, `:51-74`, `:84-110`, `:112-144`, `:146-155`, `:157-215`, `:217-314`, `:316-354`.
- **Observed:** Seven named kinds; 10-colour palette; fixed 9-entry weighted cycle; `maxAgents = 42`; one lane offset `min(2.6, width×0.24)`; forward probe 11.5/14.5 m; intersection choice by filtered random outgoing edge; relocation beyond 760 m and minimum 85 m from player. There is only a minimal district bias (Southerton trucks and narrow-road filtering at `:185-189`, `:284`, `:337-339`); no lane changes, overtaking, signal obedience, weather density or time-of-day density model exists.
- **NPC gap:** `public/assets/models/characters/char_commuter_rigged.glb` is the only character model. Management Mode already has `commuter | vendor | shopper` pedestrian roles and animated walkers (`src/game/simulation/types.ts:64-79`, `src/game/simulation/harareMap.ts:602-713`, `engine.ts:3464-3483`, `src/game/rendering/three/animation/pedestrianSystem3d.ts:96-121`), but Driving Mode has static POI commuter instances only (`harareDrivingScene.ts:1530-1549`). No mahwindi, ZRP-officer or council-officer asset or role exists.
- **Safe seams:** Passenger exchange is already deterministic and conserved (`tests/unit/kePlay1GameplayAndSave.test.ts:155-420`); fines already route through `engine.applyCashChange()` (`engine.ts:4191-4201`). New NPC activity should be visual/simulation-only initially, with any cash effect using the existing bridge rather than mutating state directly.

### Lane C/D — World Integrity Auditor (OSM, roads, buildings)

- **Finding:** The road graph is real; the surrounding city is not derived from the same real data.
- **Exact citations:** `scripts/extract_harare_osm.mjs:43-60`, `:242-295`, `:303-348`; `public/data/harare-roads/harare-manifest.json:1`; `src/game/world/harareOpenWorldMap.ts:694-787`; `src/game/rendering/three/driving/harareDrivingScene.ts:298-368`, `:1154-1349`, `:1394-1471`, `:1757+`.
- **Observed:** 322 sectors, 59,600 connected segments recorded in the manifest (`harare-manifest.json:1`). The extractor records road-classified ways with `junction`, `oneway`, `lanes`, `maxspeed`, `surface`, `name`/`ref`; buildings, land use, amenities, shops, crossings, traffic-signal nodes, turn restrictions and sidewalks are absent. `hydrateHarareOsmManifest()` hydrates roads and snaps hand-authored POIs onto them (`harareOpenWorldMap.ts:761-763`); it does not ingest building geometry.
- **Road stability is already good:** Materials use opposing `polygonOffset` tiers (`harareDrivingScene.ts:298-368`), road discs sit below yellow edge lines (`:1291-1349`), and navigation ribbons use depth-write/polygon-offset/render-order control (`:412-421`, `:760`). Lines `:1652-1659` are inside `createVehicleContactShadowMesh()` (`:1633-1661`), not the nav ribbon or headlight beam. These protections must be preserved by any signage/marking expansion.
- **Buildings:** 20 GLBs exist under `public/assets/models/buildings/`, including CBD tower, arcaded shops, Mbare market hall, Southerton warehouse, high-density house, suburban villa, school, church and four landmarks. Placement is procedural, using a 35 m road query buffer, a computed setback and a proximity rejection (9.8 m from roads, 26 m from POIs, 19 m from other placed buildings), with per-chunk caps (`harareDrivingScene.ts:1154-1171`, `:1394-1471`, `:1417-1425`, `:1454`, `:1734-1748`); this is the direct cause of the “same building with different colours” feel.
- **Performance constraint:** Chunk size 420 m, building radius 540 m, `maxBuildingsPerChunk` from graphics profile (`harareDrivingScene.ts:69`, `:251-253`, `:460-462`). Any density increase must respect instancing/culling and the `<120` management / `<=110` Balanced CBD driving draw-call gates (`docs/ops/03_PRODUCT_QUALITY_GATES.md:15`).

### Lane E — UI/UX Auditor (HUD and management UI)

- **Finding:** The HUD has hierarchy labels, not actual contextual reduction.
- **Exact citations:** `src/game/ui/drivingHud.ts:39-45`, `:187-396`, `:633-642`, `:780-793`; `src/style.css:3881-4025`, `:4483-4594`, `:4596-5276`.
- **Observed clutter:** Navigation card, trip pill, contract pill, money/clock chip, 7 top buttons, turn card, wrong-way banner, toast, onboarding strip, drawer, contextual prompt, minimap, 7 key hints and full cluster are all part of the same root DOM (`drivingHud.ts:215-241`, `:342-350`). Tier classes `drv-tier-1/2/3` are present but no JS reads them to hide lower tiers; mobile CSS hides the tier-3 key hints and the untiered contract pill, plus cluster head/RPM track and touch horn/handbrake (`style.css:4487-4490`, `:4555-4557`, `:4590-4592`; `drivingHud.ts:213`).
- **Must preserve:** HUD DOM testids present in `drivingHud.ts:206-394` include `drv-passenger-trip`, `btn-drv-missions`, `btn-drv-camera`, `btn-drv-lights`, `btn-drv-recover`, `btn-drv-map-mode`, `btn-drv-assist`, `btn-exit-driving`, `drv-turn-guidance`, `drv-off-route`, `btn-drv-dismiss-toast`, `drv-driving-onboarding`, `btn-drv-guide-minimize`, `btn-drv-guide-skip`, `btn-drv-guide-restart`, `btn-drv-interact`, `driving-touch-controls` and `input-drv-sensitivity`. Only 10 are currently referenced by Playwright specs: `drv-passenger-trip`, `btn-drv-missions`, `btn-drv-map-mode`, `btn-drv-assist`, `btn-exit-driving`, `drv-turn-guidance`, `drv-driving-onboarding`, `btn-drv-interact`, `driving-touch-controls`, `input-drv-sensitivity`. A redesign must keep those 10 or update every dependent spec with verifier approval.
- **Mobile:** `390×844` CSS compresses the cluster and hides key hints/touch horn/handbrake (`style.css:4483-4594`). G9 requires `<=2px` horizontal overflow; current browser suite checks overflow in `ke_vd1_ui_qa.spec.ts:184-189`.
- **Copy:** KE-PLAY1 forbids developer terms in player-facing text (`tests/browser/ke_play1_usability_qa.spec.ts:84-106`); any new enforcement or NPC copy must satisfy the same hygiene check.

### Testing / Baseline Integrity

- **Unit constraints:** `tests/unit/openWorldDriving.test.ts:110-200` asserts acceleration, steering, braking/reverse, rain friction, one-way enforcement, collision damage and recovery. `:202-230` asserts traffic kinds, spawn clearance and one-way legality. `tests/unit/kePlay1DrivingAndNav.test.ts:64-226` asserts assist sanitisation, reverse cushion, handling differences and copy hygiene. `tests/unit/kePlay1WorldAndMap.test.ts:177-402` asserts terrain UV locking, road Y-tiering and chunk coverage.
- **Browser constraints:** `tests/browser/ke_play1_usability_qa.spec.ts:151-260+` drives a genuine fresh-campaign journey and mobile cues; `tests/browser/perf_drawcalls.spec.ts` covers draw-call budgets; `tests/browser/ke_vd1_ui_qa.spec.ts:108-189` covers desktop/mobile typography and overflow.
- **Known environment limitation:** RC6 full-suite evidence recorded CPU-saturation instability for a complete Vitest run and legacy Playwright route drift. These are verification-harness facts, not permission to weaken assertions.

---

## 4. Verifier Cross-Check Summary

- Paths & line numbers checked: `PASS` — all material claims and `path:line` citations re-checked directly against HEAD `337ed2387e8cab8932504e21f3a3f25f8a89a8a1`; zero unresolved misquotes.
- Corrections requested & resolved: `10/10` — enforcement radius (~22 m), NPC/pedestrian roles, Playwright-referenced testids (10), speedometer citation (`drivingHud.ts:882`), 7 top buttons + chip, 35 m query buffer / 9.8 m clearance, nav-ribbon citation (`:412-421`, `:760`; `:1652-1659` = contact-shadow mesh), minimal district bias, `surfaceFriction` in the math proof, and mobile CSS tier wording. No new unsupported claim or citation was introduced on the final re-check.
- Verdict: `PASS` — independent read-only `technical-qa-verifier` cross-check; same-model limitation disclosed, full-suite command execution `NOT TESTED` in this citation check, Human Validation `PENDING`, Deployment `NO`.

---

## 5. Five-State Lifecycle Tracker

| Deliverable | Implemented | Tested | Verified | Human Validated | Deployed |
| --- | :---: | :---: | :---: | :---: | :---: |
| Read-only investigation report | YES | N/A | PENDING | N/A | N/A |
| Implementation plan | NO | NO | NO | N/A | NO |
| Driving baseline before code | NO | NO | NO | N/A | NO |
| KE-LIFE1 implementation | NO | NO | NO | NO | NO |

---

## 6. Explicit Non-Goals at Investigation Stage

- No source, asset, CSS, test or dependency changes were made.
- No deployment or live-server action was attempted; public beta remains RC6.
- No proposal to rewrite driving, refactor steering, replace physics, alter Save V12, or modify unrelated sites/services.
- No fake/stub features are to be counted as implementations in later reports.
