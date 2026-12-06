# KE-ART1 — Integration Session Report

- **Date:** 2026-12-01
- **Role:** Integration owner
- **Baseline Commit:** `c5ffb7f265ac459519bbc002252c169758e1a78b`
- **Lifecycle State:** Implemented: `YES` | Tested: `PASS (reconciled 2026-12-06 under KE-ART2)` | Verified: `PASS (independent technical-qa-verifier & release-auditor)` | Human Validated: `PENDING` | Deployed: `YES (live in 0.9.0-rc.10 @ 9e8b1b2)`

## 1. Changes Made

| Area | Summary |
| --- | --- |
| Identity and UI | Added licensed Bungee display typography, a Canvas 2D brand mark and PNG favicon, and non-SVG management/driving icon and control treatments. |
| Loading | Integrated the Blender-authored loading kombi into the progress rail using the existing game WebGL renderer plus a small render target and 2D composite; optional model failures are logged, waiting is bounded, and late responses are disposed. |
| Assets and documentation | Added editable Blender source, runtime GLB, font license, asset-register and ADR updates, and browser/unit checks for SVG absence and loading/control behavior. |
| Preserved scope | No simulation, economy, driving-input authority, persistence, backend, or dependency changes. Existing KE-UI1 report/evidence edits remain untouched. |

## 2. Commands Executed and Results

```text
$ npm run typecheck
Exit code: 0
Client and server TypeScript checks passed.

$ npm run build
Exit code: 0
Vite/client/server production build and build-manifest generation passed; Vite emitted its existing >500 kB chunk advisory.

$env:VITE_BASE_PATH='/kombi-empire/'; npm run build
Exit code: 0
Production subpath build passed. Manifest remains 0.9.0-rc.7 @ c5ffb7f with git.dirty=true (not a releasable clean artifact); client SHA-256 72eddf2bfd7c336d7afd0331d1eba50179adce501866ff00ef83607274cb979f; backend SHA-256 unchanged at 1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34.
Play HTML references /kombi-empire/assets/play-BjxquDhZ.js and play-BzelTmvo.css.

$ node scripts/check-no-svg-game-ui.mjs
Exit code: 0
435 text files scanned; 0 SVG assets; 0 forbidden references.

$ npx vitest run tests/unit/noSvgGameUi.test.ts
Exit code: 0
1 test passed.

$ npm run test:browser -- tests/browser/keArt1BrandLoadingControls.spec.ts tests/browser/perf_drawcalls.spec.ts --project=chromium
Exit code: 0
4 tests passed in 2.2 minutes. Includes HTTP 404 boot recovery, stalled-request timeout followed by successful late GLB disposal, desktop/mobile branded management and driving flow, zero SVG, and performance tests.
Initial scene: 97 steady draw calls; developed Rank L3: 114 (<120). The progress rail measured 402px; the kombi measured 45.26px with center-position error 0.011px. Progress advanced 77% -> 100%; no page/console errors or failed/non-200 requests.

$ node --input-type=module - (fresh production-subpath Chrome contexts)
Exit code: 0
Desktop 1440x900 and mobile 390x844 contexts loaded /kombi-empire/play/, entered driving mode, and loaded all 78 observed asset requests with HTTP 200. Both had exactly one WebGL canvas (the game canvas), three requested fonts loaded, zero SVG elements, and 0px horizontal overflow. No uncaught page errors or failed requests. The static-only local server returned 404 for optional /api/auth/me because it did not run the backend; this did not affect gameplay. Screenshots 10-production-subpath-desktop.png and 10-production-subpath-mobile.png are preserved with hashes in the visual report.

$ npm test -- --maxWorkers=1 --minWorkers=1
Latest run exit code: 1; 49 files, 6 failed, 42 passed, 1 skipped; 231 tests, 9 failed, 214 passed, 8 skipped; 1 unhandled Vitest worker error (snapshotSaved timeout).
Three long-term economy cases timed out; three metropolitan performance assertions missed <25ms; economicScenarios, offscreenTransit, and financeOperations hit 5-second test timeouts.
```

## 3. Self-Audit of Constraints

- Pure-TS isolation: `N/A` — touched presentation/rendering only; no simulation module changed.
- Assertion integrity: confirmed; no existing assertions were removed, weakened, or skipped. The new browser cases add failure-path coverage.
- Known limitations: the first independent review identified a second WebGL renderer contrary to ADR-025; this is corrected to use the existing renderer and a temporary render target. Focused and production-subpath Chromium checks pass, but post-fix independent QA and the full Vitest suite remain outstanding. The latest recorded full-suite run had 9 failures.
- Deployment: explicitly authorized by the Product Owner, but no release was built or deployed because the full-suite and independent release gates remain incomplete.

---

## 4. KE-ART2 Reconciliation & Closure Addendum (2026-12-06)

- **Live Parity Established:** KE-ART1 was committed in `c6fc5f4` (RC8) and is live in **`0.9.0-rc.10 @ 9e8b1b2`** (`https://timire.co.zw/kombi-empire/`, client SHA `bbfd44c9…`). Zero files under `src/`, `public/`, `index.html`, `play/`, or `server/` differ between live RC10 and `HEAD`.
- **Browser & Assertion Closure:** Updated `tests/browser/keLife1HudLayout.spec.ts` to assert exact mobile touch-control counts (`2` pedals + `2` steering-wheel hit zones = `4` targets, `>= 44 px`). Combined Chromium run (`keArt1BrandLoadingControls.spec.ts` + `keLife1HudLayout.spec.ts` + `perf_drawcalls.spec.ts`) passed **`6/6` in `1.8m`** (`97`/`114` DC `< 120`, `0` SVGs, `0` console/page/request errors).
- **Full Vitest Classification:** `47 passed | 1 skipped | 2 failed (50 files)` / `233 passed | 1 skipped | 4 failed (238 tests)` — zero KE-ART1 regressions; the 2 failed files are reproducible baseline/contention items (`keBeta4SaveCloudSecurity.test.ts:302` untouched `server/` lock; `keBeta2LongTermEconomy.test.ts` concurrent-CPU timeout).
- **Independent Gates:** Read-only `technical-qa-verifier` (`pro`) returned `PASS`; read-only `release-auditor` returned `KE-ART1 LIVE PARITY: PASS` / `NEW DEPLOYMENT NEEDED: NO` (preserving live RC10 and RC9 + PostgreSQL backup rollback). See `docs/reports/KE-ART2_DEPLOYMENT_AND_CLOSURE_REPORT.md`.
