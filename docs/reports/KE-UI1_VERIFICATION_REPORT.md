# KE-UI1 — Independent Verification Report

- **Date:** 2026-11-30
- **Deployed release:** `0.9.0-rc.7 @ 258a837` (live)
- **Original QA candidate:** `0.9.0-rc.7 @ 67ed0e2`
- **Verifier role:** independent, strictly read-only `technical-qa-verifier` session
- **Model separation:** not asserted; the verifier inspected the actual working-tree diff and command evidence without editing files
- **Source verification:** **PASS** (round 4, before cutover)
- **Current live UI verification:** **PASS** (2026-12-01 coordinator-run fresh anonymous desktop/mobile browser run)
- **Latest independent QA verdict:** **FAIL for full release sign-off only** — contradictory report states were found and corrected here; historical release-auditor authorization remains unverified because its separate report is not tracked
- **Release-audit traceability:** **NOT TESTED** — the deployment report records a release-auditor authorization, but a separate auditor report is not present in tracked evidence
- **Lifecycle state:** Implemented: **YES** · Tested: **YES (author-side gates complete)** · Verified: **PARTIAL** (round 4 source PASS and live UI follow-up PASS; release-audit traceability NOT TESTED) · Human Validated: **YES (PO approved 2026-11-30)** · Deployed: **YES (RC7 cutover 2026-11-30)**

---

## 1. Round 1 verdict

The first independent verification returned an explicit **FAIL**. The verifier's objections were product-relevant and are recorded here rather than suppressed.

| ID | Verifier finding | Why it mattered | Remediation | Author-side status |
| --- | --- | --- | --- | --- |
| V1-01 | Visible destination and total-distance copy was repeated in the navigation subline and prompt title. | Violated "one authoritative display per category" and the PO's "five text boxes" complaint. | Visible turn headline/subline reduced to maneuver-only copy; full engine guidance retained in sr-only `data-drv="turn-full-guidance"` (`src/game/ui/drivingHud.ts:327`). Prompt title reduced to action-only copy; full label/detail retained in sr-only `data-drv="prompt-detail"` (`src/game/ui/drivingHud.ts:424`). Text-level duplicate gates added in `tests/browser/keLife1HudLayout.spec.ts:288-302`. | Fixed; layout suite passes these gates. |
| V1-02 | Enforcement font-size threshold had been lowered in the browser gate. | A test threshold was relaxed, contrary to the no-weakening rule. | Desktop and mobile assertions restored to `>= 12 px` (`tests/browser/keLife1HudLayout.spec.ts:360`, `:389`). CSS uses `12px` for the KE-UI1 enforcement readout. | Fixed. |
| V1-03 | Control glyphs `×`, `−`, `↺` were used instead of the declared inline SVG family. | Mixed icon family and Unicode control glyphs contradicted the icon requirement. | Added SVG `close`, `minus`, `restart` paths to `ICON_PATHS` (`src/game/ui/drivingHud.ts:92-108`); replaced all three controls with `icon(...)`; enforcement count changed from `×N` to `(N)` (`src/game/ui/drivingHud.ts:889`). | Fixed. |
| V1-04 | PO-specified palette and font aliases were used without documentation, and some metadata was below the agreed threshold. | Architectural/dependency documentation and typography conformance were incomplete. | Added documented KE-UI1 HUD aliases in `src/style.css:5371-5383`, sourced from canonical `src/styles/tokens.css`; documented in ADR-024. KE-UI1 enforcement/turn metadata is `12px`. | Fixed; ADR added. |
| V1-05 | Reports claimed full Unicode/icon, token/font and long-term-run results that the evidence did not support. | Report claims must be command-backed. | `KE-UI1_IMPLEMENTATION_REPORT.md` and `KE-UI1_VISUAL_QA_REPORT.md` corrected; the empty long-term log is no longer cited as a result. Full-suite rerun evidence is recorded below. | Fixed. |
| V1-06 | No explicit toast suppression or coachmark skipped/minimized assertions. | Required states were demonstrated visually but not locked by assertions. | Added `suppressed`/`visibility` assertions at `tests/browser/keLife1HudLayout.spec.ts:641-655` and skipped/minimized/restart assertions at `:479-504`. | Fixed. |
| V1-07 | Full repository Vitest suite had no completed clean log. | G1 could not be closed honestly. | First concurrent run failed 5 tests; isolated full run improved to `228 passed / 1 skipped / 1 failed`. The long-term file passed alone (`4 passed`, `463.40s`), then the final full single-worker run passed `47 passed / 1 skipped` files and `229 passed / 1 skipped` tests in `581.51s` with unchanged timeouts and assertions. | Fixed; G1 closed by `docs/evidence/ke-ui1/logs/vitest-full-singleworker-final.log`. |

---

## 2. Post-remediation defects found by the author's own layout reruns

These were found after the first verifier round and fixed before the current layout pass; they are retained for audit honesty.

| Round | Failure | Fix |
| --- | --- | --- |
| `playwright-ke-ui1-layout-remediation2.log` | Visible alert/coachmark copy still contained the destination name; mobile coachmark overlapped the nav cue. | Added compact action-only alert/coachmark copy with full text in sr-only nodes; moved coachmark below the nav cue. |
| `playwright-ke-ui1-layout-remediation3.log` | Alert prefix read `Wrong stop · Continue to`; coarse prompt entered the centre road band. | Alert visible text reduced to the first clause; prompt moved to a top-band position. |
| `playwright-ke-ui1-layout-remediation4.log` | Coachmark/toast collision and toast centre-road intrusion; prompt overlapped coarse minimap/cluster. | Kept all coarse top-band cards at `<= 48 px`, moved coachmark to `100px`, prompt to `150px`, alert/toast to `216px`. |
| `playwright-ke-ui1-layout-remediation5.log` | Remaining centre-road intrusions for tall coachmark/toast; minimap/prompt collision. | Hid the visible coachmark hint (full copy remains sr-only), forced one-line toast/alert text, and tightened padding on coarse cards. |
| `playwright-ke-ui1-layout-remediation6.log` | **3 passed** on chromium, firefox and mobile-viewport-chrome. | Current accepted layout evidence. |

The assertions were made stronger at each step; no test was deleted, skipped or weakened to obtain these passes.

---

## 3. Author-side evidence after remediation

| Command | Exit | Evidence | Status |
| --- | ---: | --- | --- |
| `npm run typecheck` | `0` | `docs/evidence/ke-ui1/logs/typecheck-remediation3.log` | PASS |
| `$env:VITE_BASE_PATH='/'; npm run build` | `0` | `docs/evidence/ke-ui1/logs/build-remediation6.log`; QA client SHA `f31d32d7d385…`, backend `1f9970ab1dfe…`, `dirty:true` | PASS (QA only) |
| Pure-TS isolation scan | `0` | `docs/evidence/ke-ui1/logs/pure-ts-isolation.log`; 53 files, 0 forbidden matches | PASS |
| Focused Vitest (5 files) | `0` | `docs/evidence/ke-ui1/logs/vitest-focused.log`; 52 tests | PASS |
| `npx playwright test tests/browser/keLife1HudLayout.spec.ts` | `0` | `docs/evidence/ke-ui1/logs/playwright-ke-ui1-layout-remediation6.log`; 3 passed | PASS |
| `npm run test` (first completed run) | `1` | `docs/evidence/ke-ui1/logs/vitest-full-remediation.log`; 224 passed, 1 skipped, 5 failed under concurrent load (3 timeouts, 2 `<25ms` scalability thresholds); conservation and ledger diffs remained `0` where reached | NOT ACCEPTED |
| `npm run test` (isolated rerun) | `1` | `docs/evidence/ke-ui1/logs/vitest-full-final.log`; 228 passed, 1 skipped, 1 failed (`keBeta2LongTermEconomy` 360000ms timeout); scalability thresholds now pass | NOT ACCEPTED |
| Long-term economy suite, single worker | `0` | `docs/evidence/ke-ui1/logs/vitest-longterm-isolated-final.log`; `4 passed`, `463.40s`, all fixed timeouts respected | PASS (file-level) |
| Full Vitest suite, single worker | `0` | `docs/evidence/ke-ui1/logs/vitest-full-singleworker-final.log`; `47 passed / 1 skipped` files, `229 passed / 1 skipped` tests, `581.51s` | PASS |
| KE-PLAY1 and preservation browser suites on final bundle | `0` | `docs/evidence/ke-ui1/logs/playwright-ke-ui1-preservation-final.log`; 11 passed, 4 pre-existing skips; draw calls `97/114` desktop and `95/96` mobile (`< 120`) | PASS |

The first completed full-suite failures are **not** treated as passing evidence. They occurred in `keBeta2LongTermEconomy.test.ts` (test timeouts at 360000/360000/240000 ms) and `metropolitanScalability.test.ts` (average tick `42.11ms` / `39.64ms` versus `<25ms`) while typecheck, build and browser jobs ran concurrently. The isolated rerun cleared the scalability failures, the long-term file passed alone in `463.40s`, and the final full single-worker run passed cleanly in `581.51s`. No assertion or test timeout was relaxed.

---

## 4. Independent re-verification gate

A fresh, strictly read-only `technical-qa-verifier` review is required after each remediation. It must inspect the actual diff, re-run or reproduce the prescribed commands, verify no assertions were weakened, check edge cases, cite `path:line`, and issue an explicit `PASS`, `FAIL` or `NOT TESTED`.

### Round 2 verdict

Round 2 returned **FAIL** solely on documentation/claim-integrity and governance-triad defects. The verifier independently reproduced `npm run typecheck` exit `0`, `$env:VITE_BASE_PATH='/'; npm run build` exit `0`, pure-TS isolation `53 files / 0 matches`, and `npx vitest run --maxWorkers=1 --minWorkers=1` exit `0` with `47 passed / 1 skipped` files and `229 passed / 1 skipped` tests in `633.84s`. Direct Playwright rerun was `NOT TESTED` by the verifier because those suites overwrite tracked screenshots; author raw logs were inspected. Application-code scope, assertion integrity, protected paths, Save V12, draw-call evidence and PO acceptance were `PASS`.

| ID | Round 2 finding | Required remediation | Author-side status |
| --- | --- | --- | --- |
| D1 | `docs/ops/BETA_FEEDBACK_REGISTER.md:4` claimed live RC7 after an authorized cutover while the live manifest is RC6. | State that live beta remains RC6 and RC7 is the candidate pending verified cutover. | Fixed in `docs/ops/BETA_FEEDBACK_REGISTER.md:4`, `:188`, `:190`. |
| D2 | ADR-024 said PO visual acceptance and independent verification were both open. | Record PO acceptance on 2026-11-30; keep verification/release audit explicitly open. | Fixed in `docs/08_ARCHITECTURE_DECISIONS.md:224`, `:231`. |
| D3 | `KE-UI1_VISUAL_QA_REPORT.md:12` denied making a human-acceptance claim while later lines recorded PO acceptance. | Distinguish model inability to decode pixels from the recorded PO decision. | Fixed in `docs/reports/KE-UI1_VISUAL_QA_REPORT.md:12`. |
| D4 | `KE-UI1_VISUAL_QA_REPORT.md:75-76`, `:83` still described the final-bundle preservation rerun as pending. | Record the passing final-bundle evidence. | Fixed in `docs/reports/KE-UI1_VISUAL_QA_REPORT.md:75-76`, `:83`. |
| D5 | `KE-UI1_SESSION_REPORT.md:134` still said the final-bundle draw-call rerun was pending. | Cite the passing final-bundle log. | Fixed in `docs/reports/KE-UI1_SESSION_REPORT.md:134`. |
| D6 | `KE-UI1_IMPLEMENTATION_REPORT.md:114` recorded `55.41 MB`; the manifest/log says `55.42 MB`. | Correct the reported size. | Fixed in `docs/reports/KE-UI1_IMPLEMENTATION_REPORT.md:114`. |
| D7 | `KE-UI1_SESSION_REPORT.md:115` still said the full-suite result was pending. | Replace with the completed clean full-suite evidence. | Fixed in `docs/reports/KE-UI1_SESSION_REPORT.md:115`, `:117`. |
| D8 | `BETA_FEEDBACK_REGISTER.md:196` allowed `CONDITIONAL PASS`, which the mandatory tri-state protocol forbids. | Restrict verifier verdicts to `PASS`, `FAIL` or `NOT TESTED`. | Fixed in `docs/ops/BETA_FEEDBACK_REGISTER.md:196`. |

### Round 3 verdict

Round 3 confirmed D1–D8 were genuinely remediated and independently reproduced `npm run typecheck` exit `0`, `$env:VITE_BASE_PATH='/'; npm run build` exit `0`, pure-TS isolation `53 files / 0 matches`, and `npx vitest run --maxWorkers=1 --minWorkers=1` exit `0` with `47 passed / 1 skipped` files and `229 passed / 1 skipped` tests in `552.00s`. Direct Playwright rerun was again `NOT TESTED` because the suites overwrite tracked screenshots; author raw logs were inspected. The round returned **FAIL** on one new unsupported line citation.

| ID | Round 3 finding | Required remediation | Author-side status |
| --- | --- | --- | --- |
| D9 | `docs/reports/KE-UI1_IMPLEMENTATION_REPORT.md:70` claimed alert full copy was populated at `src/game/ui/drivingHud.ts:505-506` and `:935`; those lines do not populate the copy. | Cite the actual population lines: visible copy `:937`, full copy `:938`. | Fixed in `docs/reports/KE-UI1_IMPLEMENTATION_REPORT.md:70`. |

### Round 4 verdict

Round 4 returned **PASS**. The verifier confirmed `docs/reports/KE-UI1_IMPLEMENTATION_REPORT.md:70` now cites `src/game/ui/drivingHud.ts:937` for visible alert copy and `:938` for full alert copy; those lines assign `elAlertText.textContent = visibleText` and `elAlertDetail.textContent = fullText`. D1–D8 remained closed, round 3 and D9 were honestly recorded, and no new unsupported claim or contradiction was introduced. Application code was byte-identical to round 3, so the verifier relied on round-3 command evidence rather than rerunning heavy suites; direct in-repo Playwright rerun remained `NOT TESTED` because the suites overwrite tracked screenshots. Model separation was not independently asserted.

**Historical round-4 decision:** technical verification of the source candidate was **PASS**. The deployment report records a subsequent release-auditor `RELEASE AUTHORIZED: YES` / `PROCEED WITH CUTOVER: YES` result, but the independent 2026-12-01 audit could not reproduce that authorization from a separate tracked auditor report. The live symlink, RC7 manifest, deployed assets, and browser behavior are directly evidenced; this documentation gap does not change the observed public release state.

### 2026-12-01 live follow-up

- Anonymous public requests to `/kombi-empire/`, `/kombi-empire/play/`, `/kombi-empire/api/health`, and `/kombi-empire/build-manifest.json` returned HTTP 200.
- The active symlink resolves to `/opt/kombi-empire/releases/0.9.0-rc.7`; deployed play HTML/JS/CSS hashes match the public response hashes. Ordinary and cache-busted requests returned identical bytes.
- Fresh Chrome contexts at desktop `1366×820` and mobile `390×844` had no cookies or Authorization header. Both rendered KE-UI1 DOM markers; all referenced scripts and styles loaded with HTTP 200, mobile document width matched the viewport, and there were no page errors, console errors, or failed requests.
- Clicking `BOARD [E]` advanced the fresh game from `0/15` to `15/15` passengers. Screenshots and structured evidence are recorded under `docs/evidence/ke-ui1/live-verification-rc7/`.
- No RC8 build or deployment was made because the live artifact is correct. The former mismatch came from the initial URL opening the campaign/management entry flow and the former smoke check not exercising the driving entrypoint; KE-UI1 only replaces the driving HUD.
- The separate release-auditor artifact and a full database restore drill remain **NOT TESTED**. G10 unaided player sessions remain **PENDING**.

---

## 5. Lifecycle honesty

| State | Status |
| --- | --- |
| Implemented | YES — road-first HUD and stronger browser gates are in the working tree. |
| Tested | YES — typecheck, build, layout, focused Vitest, pure-TS isolation, isolated long-economy file, clean full single-worker Vitest and final-bundle preservation browser suites all pass. |
| Verified | PARTIAL — round 4 independent source `PASS`; live RC7 desktop/mobile UI exercised on 2026-12-01. Release-audit traceability remains NOT TESTED because the historical auditor artifact is not tracked. |
| Human Validated | YES — PO approved the road-first HUD from before/after screenshots on 2026-11-30. |
| Deployed | YES — live manifest reconciled to `0.9.0-rc.7 @ 258a837` after the recorded atomic cutover. |
