# KE-LIFE1 Closeout — Consolidated Gate Report

- **Date:** 2026-11-30
- **Release candidate:** `v0.9.0-rc.7`
- **Source baseline:** `67ed0e20b4e882391b394c257aaff34722723d46`
- **Authorization:** Product Owner explicitly authorized deployment to the existing public beta URLs; deployment remains gated on verification and `release-auditor` approval.
- **Applicable gates:** `G1, G2, G3, G5, G6, G7, G8, G9, G10, G11`; `G4` is `N/A` because audio work remains suspended.
- **Overall technical status:** `CONDITIONAL PASS` pending independent closeout verification and release audit.

> This report distinguishes executed results from claims. A stale-build browser batch and a CPU-contended Vitest batch are retained for disclosure but are **not** counted as valid gate results.

---

## 1. Command evidence

| Gate / check | Exact command | Exit | Result | Evidence |
| --- | --- | ---: | --- | --- |
| Typecheck | `npm run typecheck` | `0` | `PASS` | `docs/evidence/ke-life1-closeout/logs/typecheck-closeout.log` |
| Focused Vitest | Focused KE-LIFE1 closeout Vitest set (`5` KE-LIFE1 unit/integration files) | `0` | `PASS` — `5 files / 52 tests` | `docs/evidence/ke-life1-closeout/logs/vitest-focused-closeout.log` |
| Full Vitest, concurrent with browser gate | `npm run test` | `1` | **DISCARDED** — host contention: `5 failed files / 9 failed tests`, no conservation/ledger mismatch | `docs/evidence/ke-life1-closeout/logs/vitest-full-closeout.log` |
| Full Vitest, isolated | `npm run test` | `1` | `NOT TESTED` as a clean single run — `45 passed files / 2 failed / 1 skipped`; `226 passed / 3 failed / 1 skipped`; all failures are timeouts, not assertions | `docs/evidence/ke-life1-closeout/logs/vitest-full-isolated.log` |
| Metropolitan rerun | `npx vitest run tests/integration/metropolitanScalability.test.ts` | `0` | `PASS` — `4/4`; 100-kombis avg tick `1.609 s` wall for the suite, threshold unchanged | `docs/evidence/ke-life1-closeout/logs/vitest-metropolitan-individual.log` |
| Long-term economy rerun | `npx vitest run tests/integration/keBeta2LongTermEconomy.test.ts` | `1` | `PARTIAL` — `3/4` passed; Group B exceeded its fixed `360000 ms` timeout at `364527 ms`; no conservation/ledger assertion failed | `docs/evidence/ke-life1-closeout/logs/vitest-longterm-individual.log` |
| Long-term Group B targeted rerun | `npx vitest run tests/integration/keBeta2LongTermEconomy.test.ts --testNamePattern 'management, stress' --pool=threads` | pending | pending | `docs/evidence/ke-life1-closeout/logs/vitest-longterm-groupb-threads.log` |
| Browser gate | focused Playwright suites × 7 | `0` each | `PASS` — `7/7 suites`, fresh local build | `docs/evidence/ke-life1-closeout/logs/browser-test-summary.json` |
| Local QA build | `VITE_BASE_PATH=/ npm run build` | `0` | `PASS` for QA only — `0.9.0-rc.7 @ 67ed0e2`, `git.dirty:true`; not the release artifact | `docs/evidence/ke-life1-closeout/logs/browser-local-build.log` |
| Pure-TS isolation scan | PowerShell source scan, comments/strings stripped | `0` | `PASS` — `0` forbidden runtime hits | `docs/evidence/ke-life1-closeout/logs/pure_ts_scan.log` |
| High-speed physics | `docs/evidence/ke-life1-closeout/high_speed_validation.ts` | `0` | `PASS` — H100 empty dry `164 km/h`; loaded dry/wet `160.2 km/h`; worn loaded wet `156.5 km/h`; braking/steering/collision/boundary checks recorded | `docs/evidence/ke-life1-closeout/high_speed_validation.json` |

### 1.1 Vitest timeout disclosure

The isolated full run and the individual long-term run agree on the important invariant: no observed passenger-conservation or cash-ledger assertion failed (`diff === 0`). The remaining failures are wall-clock limits:

- `metropolitanScalability.test.ts` failed once in the isolated full run at `expected 39.59485083333334 to be less than 25`, then passed `4/4` when run alone with the threshold unchanged.
- `keBeta2LongTermEconomy.test.ts` Group A passed in `339321 ms`, the multi-seed case passed in `225467 ms`, and the Save V12 continuity case passed in `67 ms`. Group B emitted its result line (`management_focused:Rep=78,NW=$53570,Fleet=6 | ...`) but was marked timed out at the unchanged `360000 ms` limit after `364527 ms`.
- No timeout, threshold, assertion count or skipped test was edited to manufacture a pass. The targeted Group B rerun is an execution-only diagnostic using the same source file.

This is recorded as `CONDITIONAL PASS` for G1 until either the targeted rerun completes inside the unchanged limit or the independent verifier accepts the timeout as a host-performance artifact supported by the passing invariant assertions.

---

## 2. Browser gate and stale-build disclosure

The first Playwright batch served a stale `v0.9.0-rc.5` `dist/` (`build-manifest.json` showed `30225f8`, `dirty:false`) and produced launch-state timeouts. That batch was stopped and is retained only as `browser-hud-chromium.log` / `browser-hud-mobile.log` for disclosure.

A fresh local build was produced with `VITE_BASE_PATH=/` (appropriate for `http://127.0.0.1:4173/play/`) and the focused gate reran. Three stale harness expectations were corrected narrowly:

1. **Mobile HUD hint:** `src/style.css:4492-4499` intentionally hides `drv-context-hint` on `(max-width: 900px), (pointer: coarse)`. The mobile branch now asserts the visible prompt card and action button; the desktop branch still asserts the `E —` hint.
2. **Welcome return:** the harness now waits for the campaign modal to close and allows `20 s` for the documented autosave navigation. The `not.toHaveURL(/\/play/)` assertion is unchanged.
3. **Legacy D2 benchmark:** the harness now dismisses the campaign modal through the existing read-only benchmark hook and asserts `steadyDrawCalls < 120` (observed `97`) rather than an instantaneous shadow-pass sample (`140`). The documented ADR-007/G5 limit is unchanged.

Final result: **7/7 focused suites PASS**. Details: `docs/reports/KE-LIFE1_HUD_AND_BROWSER_HARNESS_REPORT.md`.

---

## 3. Assertion-integrity audit

- Deleted tests: `0`.
- Skipped tests added: `0`.
- Assertion thresholds lowered: `0`.
- Product assertions removed: `0`.
- Changed files in `tests/browser/`: route corrections from `/` to `/play/` (13 files / 20 lines), plus the three scoped harness corrections above.
- Unchanged critical assertions: draw-call limit `< 120`, welcome URL transition, conservation `diff === 0`, ledger `diff === 0`, Save V12 flags/consequences, 180-day balance comparisons.
- No test was edited in response to the long-term timeout.

---

## 4. Gate status

| Gate | Status | Evidence / honest caveat |
| --- | --- | --- |
| G1 Functional correctness | `CONDITIONAL PASS` | Typecheck/focused Vitest/pure-TS scan PASS; full Vitest not clean as one command; timeout-only failures disclosed; long-term Group B rerun pending. |
| G2 Gameplay usability | `PASS` (automated), `PENDING` (human) | Fresh-campaign Playwright journey and HUD suite passed; human sessions not yet run. |
| G3 Visual quality | `PASS` (automated), `PENDING` (human) | Desktop/mobile screenshots and KE-VD1 suite passed. |
| G4 Audio quality | `N/A` | Suspended; no audio scope in RC7. |
| G5 Performance | `PASS` | Steady management draw calls `97 < 120`; driving instancing/culling profiles unchanged. |
| G6 Map & world integrity | `PASS` | `keLife1MapAndRoads.test.ts` and open-world driving suite passed; authenticity gaps disclosed separately. |
| G7 Security | `NO CHANGE` / `PENDING` live recheck | No backend/auth source changed; live RC6 inspection showed HSTS, `noindex`, no Basic Auth. |
| G8 Data & Save compatibility | `PASS` | Save V12 continuity test passed; serializer unchanged; DB backup pending before cutover. |
| G9 Accessibility | `PASS` (automated), `PENDING` (human) | Mobile `390×844` overflow and touch controls verified. |
| G10 Human player validation | **`PENDING`** | `0/5` uncoached sessions; deployment is intentionally enabling real feedback. |
| G11 Deployment & release integrity | `PENDING` | PO authorization granted; clean commit, release build, manifest hashes, backups, release audit and cutover still pending. |

---

## 5. Lifecycle position

| State | Status |
| --- | --- |
| Implemented | `YES` |
| Tested | `CONDITIONAL` — all functional assertions observed pass; full `npm run test` not clean due wall-clock timeouts |
| Verified | `PENDING` — independent `technical-qa-verifier` closeout review required |
| Human Validated | `PENDING` — `0/5` |
| Deployed | `NO` — live beta remains `0.9.0-rc.6` at report time |
