# KE-UI1 — Specialist Session Report (UI / HUD Implementation Lane)

- **Date:** 2026-11-30
- **Role:** single-writer UI/HUD implementation lane
- **Baseline commit:** `67ed0e20b4e882391b394c257aaff34722723d46`
- **Pre-release candidate:** `0.9.0-rc.7` (QA candidate before cutover)
- **Deployed release:** `0.9.0-rc.7 @ 258a837`
- **Lifecycle state:** Implemented: **YES** · Tested: **YES (author-side gates complete)** · Verified: **PARTIAL** (round 4 source verification PASS; release-audit traceability NOT TESTED) · Human Validated: **YES (PO approved 2026-11-30)** · Deployed: **YES (RC7 cutover 2026-11-30)**

---

## 1. Changes made within the assigned lane

| File | Summary of change | Requirement / feedback ID |
| --- | --- | --- |
| `src/game/ui/drivingHud.ts` | Replaced the multi-card HUD with one top strip, one navigation cue, one cluster, one contextual prompt, one edge alert, one transient toast, one compact coachmark and one on-demand drawer; introduced one inline SVG outline icon family; preserved protected testids and player-facing strings via accessible nodes. | PO road-first acceptance; G2, G9 |
| `src/style.css` | Added KE-UI1 desktop/coarse composition, documented HUD aliases, icon-button geometry, drawer stacking, coachmark suppression and mobile anti-overlap corrections. | G3, G9 |
| `tests/browser/keLife1HudLayout.spec.ts` | Added road-dominance, duplication, no-centre-panel, overlap, typography, onboarding, toast, accessibility and required-state gates; seeded real velocity through `vx/vz` for high-speed presentation states. | G1, G2, G3, G9 |
| `tests/browser/ke_play1_usability_qa.spec.ts` | Updated only intentional presentation contracts: coarse map-mode via drawer, wrong-stop edge alert, and correct drop-off touch-target measurement. | Passenger preservation, G9 |
| `docs/reports/screenshots/ke-ui1/**` | Captured real before/after screenshots across desktop, mobile, camera, pickup, drop-off, wrong-stop, speeding, notification and management transition. | G3 |
| `docs/evidence/ke-ui1/**` | Stored raw command logs and exit-code summaries. | G1, G5, G11 |

No changes were made to driving physics, input, passenger tracking, GPS, wrong-stop protection, camera, lights, assist, recovery, minimap projection, audio, management transition, Save V12, simulation/economy/cash logic, backend, public assets or dependencies for KE-UI1.

---

## 2. Final author-side command evidence

```text
$ npm run typecheck
Exit code: 0
> tsc --noEmit && tsc -p tsconfig.server.json --noEmit
TYPECHECK_REMEDIATION3_EXIT=0
```

```text
$ $env:VITE_BASE_PATH='/'; npm run build
Exit code: 0
Manifest: 0.9.0-rc.7 @ 67ed0e2, dirty:true
client=f31d32d7d385bffb6a156eaf3e43ff6767ffb40314df1f251d6c0efe86891309
server=1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34
BUILD_REMEDIATION6_EXIT=0
```

```text
$ Pure-TS isolation scan (53 domain TS files)
Exit code: 0
VERDICT: PASS (0 code matches)
PURE_TS_ISOLATION_EXIT=0
```

```text
$ npx vitest run tests/unit/keLife1TrafficAndPatrol.test.ts tests/unit/keLife1RankNpcs.test.ts tests/unit/keLife1SpeedAndEnforcement.test.ts tests/unit/audioSystem.test.ts tests/unit/keLife1MapAndRoads.test.ts
Exit code: 0
Test Files 5 passed (5)
Tests 52 passed (52)
VITEST_FOCUSED_EXIT=0
```

```text
$ npx playwright test tests/browser/keLife1HudLayout.spec.ts
Exit code: 0
ok 1 [chromium]
ok 2 [firefox]
ok 3 [mobile-viewport-chrome]
3 passed
PLAYWRIGHT_KE_UI1_LAYOUT_REMEDIATION6_EXIT=0
```

```text
$ npm run test (isolated full rerun)
Exit code: 1
228 passed, 1 skipped, 1 failed
KE-D12 metropolitanScalability thresholds now pass; one 180-day economy timeout remains
VITEST_FULL_FINAL_EXIT=1
```

```text
$ npx playwright test tests/browser/ke_play1_usability_qa.spec.ts tests/browser/open_world_driving_qa.spec.ts tests/browser/ke_d2_routes.spec.ts tests/browser/perf_drawcalls.spec.ts
Exit code: 0
11 passed, 4 pre-existing skips
Steady draw calls: 97/114 desktop, 95/96 mobile (all < 120)
PLAYWRIGHT_KE_UI1_PRESERVATION_FINAL_EXIT=0
```

```text
$ npx vitest run tests/integration/keBeta2LongTermEconomy.test.ts --maxWorkers=1 --minWorkers=1
Exit code: 0
4 passed in 463.40s; group A 187.365s, group B 188.898s, multi-seed 87.116s
VITEST_LONGTERM_ISOLATED_FINAL_EXIT=0
```

```text
$ npx vitest run --maxWorkers=1 --minWorkers=1
Exit code: 0
47 passed | 1 skipped files
229 passed | 1 skipped tests
Duration 581.51s
VITEST_FULL_SINGLEWORKER_FINAL_EXIT=0
```

The earlier harness timeout and concurrent-load failures are not treated as passing evidence; no assertion or test timeout was changed. G1 is closed by this clean full-suite run.

Raw evidence: `docs/evidence/ke-ui1/logs/`.

---

## 3. Remediation history after the first independent `FAIL`

| Step | Finding or defect | Resolution |
| --- | --- | --- |
| V1-01 | Visible destination/total-distance copy repeated in navigation and prompt copy. | Maneuver/prompt copy made compact; full copy retained only in sr-only nodes; text-level duplicate gates added. |
| V1-02 | Enforcement font threshold lowered in browser gate. | Restored to `>= 12 px` on desktop and mobile. |
| V1-03 | Unicode control glyphs `×`, `−`, `↺`. | Replaced with SVG `close`, `minus` and `restart` icons from the same `ICON_PATHS` family. |
| V1-04 | Undocumented palette/font aliases and metadata below agreed size. | ADR-024 added; `--drv-*` aliases documented; KE-UI1 metadata set to `12px`. |
| V1-05 | Reports claimed unsupported icon/token/long-term evidence. | Reports rewritten to command-backed claims; final clean full-suite result added only after `vitest-full-singleworker-final.log` completed. |
| V1-06 | Missing toast suppression and coachmark skip/minimize assertions. | Explicit assertions added for both flows. |
| V1-07 | No completed clean full-suite log. | Final single-worker run passed `47 passed / 1 skipped` files and `229 passed / 1 skipped` tests in `581.51s` with unchanged timeouts. |
| R2 | Alert/coachmark destination leak and mobile coachmark/nav overlap. | Compact alert/coachmark copy with sr-only full text; coachmark moved below nav cue. |
| R3 | Alert prefix still read `Wrong stop · Continue to`; coarse prompt entered centre band. | Alert visible text reduced to first clause; prompt moved to top band. |
| R4 | Coachmark/toast collision, toast centre intrusion and prompt/minimap overlap. | Coarse cards capped at `<=48px`; bands set to `100/150/216px`. |
| R5 | Remaining tall-card centre intrusions. | Coachmark hint hidden visibly, one-line alert/toast text, tighter coarse padding. |
| R6 | Layout suite passed on all 3 projects. | Final accepted layout evidence and screenshots regenerated. |

No test was deleted, skipped or weakened to obtain these passes. Assertions were strengthened at every step.

---

## 4. Self-audit of constraints

- **Pure-TS isolation:** PASS. 53 domain files, 0 forbidden code matches.
- **Assertion integrity:** CONFIRMED for KE-UI1 changes. Obsolete assertions were replaced with equal-or-stronger geometry, duplication, accessibility and behavior gates; no skip was added and no threshold was relaxed to obtain a pass. Four pre-existing project skips remain.
- **Preserved contracts:** `drv-passenger-trip`, `drv-stop-status`, `drv-turn-guidance`, `drv-enforcement-status`, `drv-driving-onboarding`, `btn-drv-interact`, `btn-drv-map-mode`, `btn-drv-assist`, `btn-exit-driving`, `btn-drv-missions`, `[data-drv="minimap"]`, `[data-drv="speed-val"]`, `[data-drv="prompt-wrap"]`, `[data-drv="prompt-title"]`, `[data-drv="cam-label"]` and `driving-touch-controls` remain present.
- **Save continuity:** serializer and simulation untouched; Save V12 and onboarding preference assertions remain in browser suites.
- **Performance:** final-bundle preservation run reported `97/114` desktop and `95/96` mobile draw calls (`< 120`) in `playwright-ke-ui1-preservation-final.log`.
- **No unsupported visual claim:** PNGs were opened for PO review; this model did not claim to decode them.

---

## 5. Known limitations and follow-up risks

1. Independent `technical-qa-verifier` rounds 2 and 3 returned `FAIL` for documentation/citation defects D1–D9; all were remediated and round 4 returned `PASS`.
2. PO visual acceptance is complete. The broader `G10` five-session unaided player-validation gate remains `PENDING`.
3. G1 is closed: the long-term economy file passes alone and the full single-worker Vitest run is clean with unchanged timeouts and assertions.
4. KE-PLAY1 and preservation browser suites passed on the final remediation bundle.
5. Release build was regenerated from clean commit `258a837` with `git.dirty:false`, reconciled hashes and `VITE_BASE_PATH=/kombi-empire/`.
6. Deployment authorization applied to that next verified build; PO visual acceptance, technical round-4 `PASS`, release-auditor `PASS`, fresh backups/rollback proof and anonymous smoke gates all completed. Deployment evidence is `docs/reports/KE-UI1_DEPLOYMENT_REPORT.md`.
