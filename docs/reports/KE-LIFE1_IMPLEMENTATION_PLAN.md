# KE-LIFE1 — Implementation Plan

- **Date:** 2026-11-29
- **Baseline:** `v0.9.0-rc.6 @ 337ed2387e8cab8932504e21f3a3f25f8a89a8a1`
- **Orchestration Mode:** `Single-Agent Orchestrator` for Stage 0/1, then bounded `/swarm`-style disjoint lanes with isolated worktrees for Stages 2–4, then sequential integration and read-only verification
- **Applicable Quality Gates:** `G1, G2, G3, G5, G6, G8, G9, G10`; `G4 = N/A (support only)`; `G7 = Check`; `G11 = Blocked / no deployment`
- **Precondition:** `KE-LIFE1_INVESTIGATION_REPORT.md` cross-check verdict `PASS`

---

## 1. Objective & Explicit Non-Goals

### Objective
Turn the current technically functional Harare driving world into a coherent, living transport city while protecting the driving subsystem:

1. Genuinely attain ~160 km/h in a kombi through real acceleration physics.
2. Preserve smooth low-speed control for ranks, traffic, parking and reversing.
3. Add believable high-speed consequences and deterministic, non-automatic speeding enforcement.
4. Return screen space to the player: road-first Driving HUD with contextual prompts.
5. Add bounded, district-aware traffic, ZRP, council, vendor, mahwindi and pedestrian activity.
6. Improve Harare geographic correspondence, buildings, road surfaces/markings/signage and infrastructure.
7. Preserve pure-TS simulation isolation, Save V12 compatibility, performance budgets and all existing assertions.

### Explicit Non-Goals / Protected Scope
- **No driving rewrite:** no replacement physics engine, no steering refactor, no handling change without requirement and regression evidence.
- **Protected low-speed code:** brake-to-stop-to-reverse cushion (`vehiclePhysics.ts:360-376`), steering smoothing/assist (`:394-432`) and road/obstacle collision response (`:449-499`) may only be touched for a documented high-speed safety defect.
- **No Save V12 schema change:** `src/game/persistence/serializer.ts` is protected. New world/NPC state must remain derived/runtime-only unless a separate approved schema milestone occurs.
- **No cash mutation outside `SimulationEngine.applyCashChange()`.**
- **No new runtime/dev dependency or borrowed copyrighted asset** without an ADR entry and asset-register/licence check.
- **No fake/stubbed features** reported as working gameplay.
- **No audio asset production:** existing speed/brake/checkpoint cue wiring is sufficient support; voice assets stay disabled.
- **No deployment:** public beta remains `v0.9.0-rc.6`; G11 blocked absent explicit Product Owner authorisation and release-auditor sign-off.

### Gate Applicability Justification
| Gate | Status | Justification |
| --- | --- | --- |
| G1 Functional Correctness | REQ | New physics/enforcement/NPC logic must remain deterministic and pure-TS where required. |
| G2 Gameplay Usability | REQ | HUD reduction, contextual prompts and fresh-player journey are core requirements. |
| G3 Visual Quality | REQ | World/buildings/roads/HUD require desktop and mobile visual QA. |
| G4 Audio Quality | N/A | No new audio milestone or recordings; verify existing cue wiring only, no human listening gate. |
| G5 Performance | REQ | NPC/traffic/world density must not regress draw calls or frame budget. |
| G6 Map & World Integrity | REQ | OSM alignment, signage/speed-limit metadata and GPS consistency are explicit. |
| G7 Security | Check | No auth/backend changes; run secret scan and confirm no server files touched. |
| G8 Data & Save Compatibility | REQ | No schema changes, but existing V1–V12 tests must stay green. |
| G9 Accessibility | REQ | HUD readability, keyboard/touch controls, `390×844` overflow. |
| G10 Human Player Validation | REQ | Fresh-player protocol must be prepared and honestly reported `PENDING` until run. |
| G11 Deployment | Blocked | Explicit no-deploy instruction; no release-auditor or live cutover in this milestone. |

---

## 2. Lane Decomposition & Non-Overlapping Ownership

### Shared Integration Rule
Concurrent lane workers create isolated worktrees from the Stage 0 baseline commit. They do **not** edit integration files. The orchestrator sequentially merges/cherry-picks verified lane commits and owns `src/main.ts`, `src/game/rendering/three/driving/harareDrivingScene.ts`, `play.html`, `index.html`, and final cross-lane wiring.

### Ownership Matrix
| Lane | Specialist Role | Workspace Mode | Allowed Files | Prohibited Files | Dependencies | Definition of Done |
| --- | --- | --- | --- | --- | --- | --- |
| **Stage 0 — Baseline** | driving-engineer + orchestrator | Current `ke-sound1` worktree, no source edits | `docs/reports/KE-LIFE1_SESSION_REPORT.md`, `docs/evidence/**/ke-life1-baseline/**` | All application source | None | Record exact commands, exit codes, typecheck/test/build results, focused driving tests, draw-call metrics and screenshots. |
| **A — High-speed + enforcement** | driving-engineer | Isolated worktree `ke-life1/lane-a` | `src/game/driving/vehiclePhysics.ts`; `src/game/driving/drivingSession.ts`; new `src/game/driving/speedEnforcement.ts`; narrow hunk of `src/game/simulation/engine.ts` around `evaluateDrivingZrpCheckpoint`; `tests/unit/keLife1SpeedAndEnforcement.test.ts`; extension of `tests/unit/openWorldDriving.test.ts` | `src/main.ts`, HUD/CSS, world map, traffic, rendering, serializer, other engine hunks | Stage 0 baseline | ~160 km/h attainable with real acceleration; low-speed tests unchanged; high-speed braking/collision tests; deterministic graduated fines via `applyCashChange()`; no auto-fine on every speeding event. |
| **B — Traffic / patrol simulation** | gameplay-engineer | Isolated worktree `ke-life1/lane-b` | `src/game/driving/openWorldTraffic.ts`; new `src/game/driving/trafficProfiles.ts`; new `src/game/driving/policePatrolSimulation.ts`; `tests/unit/keLife1TrafficAndPatrol.test.ts` | `vehiclePhysics.ts`, `drivingSession.ts`, `engine.ts`, HUD/CSS, rendering scene, serializer | Shared world-activity contract from orchestrator; Lane A interface for detection only | Expanded bounded kinds/density, district/time/weather profiles, patrol lifecycles, no player-front spawn, one-way respect, spatial pooling. |
| **C — Environment / architecture** | world/environment engineer | Isolated worktree `ke-life1/lane-c` | new `src/game/rendering/three/driving/keLife1EnvironmentDecor.ts`; new/edited building/prop GLBs under `public/assets/models/buildings/**` and `public/assets/models/props/**`; `docs/06_ASSET_REGISTER.md` additions | `harareDrivingScene.ts`, road/marking code, traffic, HUD, simulation core, dependency manifests | Lane D footprint data contract; licence verification | District-specific authored/kitted buildings, shopfronts, landmarks, vendor structures; no primitive placeholders; instancing/culling preserved. |
| **D — Geography / road integrity** | world-integrity-auditor | Isolated worktree `ke-life1/lane-d` | `scripts/extract_harare_osm.mjs`; `public/data/harare-roads/**`; `src/game/world/harareOpenWorldMap.ts`; new `src/game/world/harareRoadInfrastructure.ts`; `tests/unit/keLife1MapAndRoads.test.ts`; extension of `tests/unit/kePlay1WorldAndMap.test.ts` | `harareDrivingScene.ts`, traffic, HUD, serializer | None | Additive OSM fields for buildings/landuse/POIs/crossings/signals/turn restrictions; speed-limit metadata available to HUD/enforcement/GPS; no road ID breakage; marking stability tests remain green. |
| **E — Driving HUD / management UI** | ui-ux-auditor | Isolated worktree `ke-life1/lane-e` | `src/game/ui/drivingHud.ts`; HUD-only ranges in `src/style.css`; `tests/browser/keLife1HudLayout.spec.ts`; coordinated testid updates in existing browser specs | Physics, engine, world, traffic, asset files, server files | Lane A enforcement/Warning contract; preserving 10 Playwright-referenced testids | Road-first HUD; key-hint wall removed; contextual controls; desktop `1366×820`/`1440×900` and mobile `390×844` overflow/readability pass. |
| **F — NPC transport culture** | gameplay/world engineer | Isolated worktree `ke-life1/lane-f` | new `src/game/driving/rankNpcSimulation.ts`; new `src/game/rendering/three/driving/keLife1NpcScene.ts`; new character GLBs under `public/assets/models/characters/**`; `tests/unit/keLife1RankNpcs.test.ts` | `drivingSession.ts`, `engine.ts`, HUD, traffic AI, serializer | Lane B activity contract; Lane C vendor prop contract | Mahwindi, vendors, pedestrians, police/council officers as bounded, spatially activated simulation roles; rank activity hooks without cash/save changes. |
| **V — Independent verification** | technical-qa-verifier | Read-only, no worktree writes | None | All files | Completed lane diff | PASS / FAIL / NOT TESTED report with exact citations and raw command output. |

### Protected Files (Never casually edited)
- `src/game/persistence/serializer.ts`
- `src/game/persistence/storage.ts`
- `server/**`
- `package.json`, lockfiles, build scripts
- `src/game/rendering/three/driving/drivingStaticInstancer.ts` (may be read; changes require explicit ADR/perf justification)
- Low-speed/handling and collision regions of `vehiclePhysics.ts` listed above

---

## 3. Shared Contracts Defined Before Parallel Work

The orchestrator writes two small contract files on the baseline before lanes B/C/D/F start. These are interfaces/types only, no gameplay behaviour:

1. `src/game/driving/worldActivityTypes.ts` — `WorldActivityProfile` with district id, hour bucket, weather, congestion band, rank activity and enforcement presence. Lane B/F consume; Lane A consumes only enforcement presence.
2. `src/game/world/harareGeographyContracts.ts` — optional OSM footprint/POI/infrastructure records used by Lane C/D, keeping road segment IDs stable.

No lane may edit these contracts after creation; changes require orchestrator-mediated review. Both contracts were created on the Stage 0 baseline and typechecked cleanly before lane work started.

---

## 4. Execution Order & Verification Plan

### Stage 0 — Baseline (before any driving edit)
1. Confirm clean HEAD and worktree: `git status --short --branch`, `git rev-parse HEAD`.
2. Run:
   - `npm run typecheck`
   - `npm run test`
   - `npm run build`
   - `npx vitest run tests/unit/openWorldDriving.test.ts tests/unit/kePlay1DrivingAndNav.test.ts tests/unit/kePlay1WorldAndMap.test.ts tests/unit/complianceAndEnforcement.test.ts`
   - `npx playwright test --project=chromium tests/browser/ke_play1_usability_qa.spec.ts tests/browser/perf_drawcalls.spec.ts tests/browser/ke_vd1_ui_qa.spec.ts`
3. Store raw output, draw-call JSON, and desktop/mobile screenshots under `docs/evidence/ke-life1-baseline/` and `docs/reports/screenshots/ke-life1/baseline/`.
4. Record a computed H100 speed sweep (empty/loaded, dry/wet, 20 s and 120 s throttle) as baseline evidence, without changing physics.
5. Record known harness limitations honestly: legacy `/` routes remain outside the targeted baseline commands until fixed by Lane E; no assertion may be weakened.

### Stage 1 — Lane A (speed + enforcement), sequential
- Narrow code scope and regression tests first.
- Verifier checks low-speed assertions are unchanged, speed genuinely reaches ~160 km/h, braking distance increases plausibly, collision response remains stable at high speed, and all fines use `applyCashChange()`.
- If verification fails, fix within Lane A; do not proceed to HUD or world lanes that depend on the new enforcement contract.

### Stage 2 — Lane E (HUD), sequential after Lane A contract
- Apply contextual HUD reduction while preserving the 10 Playwright-referenced testids.
- Verifier checks copy hygiene, desktop/mobile screenshots, overflow, and that essential speed/nav/passenger/enforcement information remains visible.

### Stage 3 — Lanes B + F + C + D, parallel in isolated worktrees
- Only after shared contracts are committed.
- Each lane commits in its own branch/worktree; no cross-lane edits.
- Verifier checks each lane diff independently before integration.

### Stage 4 — Sequential integration
- Orchestrator integrates verified commits one at a time into `ke-sound1`, resolves only integration seams, and re-runs all commands.
- No lane author verifies their own integration.

### Stage 5 — Visual QA, human protocol, acceptance
- Produce `KE-LIFE1_VISUAL_QA_REPORT.md` with actual in-game screenshots from CBD, Mbare, Southerton, Highfield, a residential district, a major intersection, a rank and a high-speed road.
- Produce `KE-LIFE1_HUMAN_VALIDATION_REPORT.md` with the fresh-player script and honest `PENDING` state until uncoached testing occurs.
- Produce `KE-LIFE1_VERIFICATION_REPORT.md` and `KE-LIFE1_FINAL_ACCEPTANCE_REPORT.md`.
- `Deployed: NO` unless a later explicit Product Owner authorisation and release-auditor pass.

### Exact Verifier Commands
```text
git status --short --branch
git diff --stat
npm run typecheck
npm run test
npm run build
npx vitest run tests/unit/openWorldDriving.test.ts tests/unit/kePlay1DrivingAndNav.test.ts tests/unit/kePlay1WorldAndMap.test.ts tests/unit/complianceAndEnforcement.test.ts tests/unit/keLife1SpeedAndEnforcement.test.ts tests/unit/keLife1TrafficAndPatrol.test.ts tests/unit/keLife1MapAndRoads.test.ts tests/unit/keLife1RankNpcs.test.ts
npx playwright test --project=chromium tests/browser/ke_play1_usability_qa.spec.ts tests/browser/keLife1HudLayout.spec.ts tests/browser/perf_drawcalls.spec.ts tests/browser/ke_vd1_ui_qa.spec.ts
rg -n "from 'three'|from \"three\"|window\.|document\.|Math\.random\(" src/game/driving src/game/simulation src/game/world src/game/economy src/game/vehicles src/game/routes src/game/employees src/game/construction src/game/competitors src/game/events src/game/progression src/game/story src/game/compliance src/game/operations src/game/politics
git diff -- tests/
```

### Assertion Integrity Rule
The verifier must confirm no deleted, skipped or weakened assertions. Any test change must be additive or a documented route/harness correction; never a threshold relaxation to force a pass.

### Rollback / Git Preservation
- Baseline stays at `337ed23`; lane work occurs on named branches/worktrees.
- Each lane commit is a logical unit with descriptive message.
- Integration uses explicit cherry-pick/merge commits; if a lane fails verification, revert that integration commit only.
- Never `reset --hard`, discard another worker’s changes, or overwrite the live release.

---

## 5. Evidence Requirements by Gate

| Gate | Required Evidence |
| --- | --- |
| G1 | Typecheck/test/build logs; pure-TS import scan; conservation and ledger tests unchanged; verifier diff check. |
| G2 | Fresh-campaign Playwright journey; HUD screenshots; copy audit table; contextual prompt tests. |
| G3 | Before/after desktop and mobile screenshots for each district/road category; zero clipping/Z-fighting review. |
| G4 | N/A statement plus confirmation no new audio assets/cues beyond existing speed/checkpoint wiring. |
| G5 | `perf_drawcalls` before/after JSON; NPC/traffic entity caps; heap/frame review. |
| G6 | Map/routing tests; OSM field inventory; speed-limit/sign metadata consistency; visual alignment. |
| G7 | Confirm no server files changed; secret scan; no new dependency. |
| G8 | Serialization suite green; explicit confirmation Save V12 untouched. |
| G9 | `390×844` overflow `<=2px`; keyboard/touch control verification; readability review. |
| G10 | Human test protocol and honest `PENDING/PASS` record; no fabricated confirmation. |
| G11 | `Blocked — no deployment`; public beta remains RC6. |

---

## 6. Five-State Lifecycle Tracker (Plan Stage)

| Deliverable | Implemented | Tested | Verified | Human Validated | Deployed |
| --- | :---: | :---: | :---: | :---: | :---: |
| Investigation report | YES | N/A | PASS (citation cross-check) | N/A | N/A |
| Implementation plan | YES | N/A | PENDING | N/A | NO |
| Driving baseline | YES | PASS (`KE-LIFE1_SESSION_REPORT.md`) | PENDING (verifier cross-check PASS) | PENDING | NO |
| Lane implementations | NO | NO | NO | NO | NO |
| Final acceptance | NO | NO | NO | NO | NO |
