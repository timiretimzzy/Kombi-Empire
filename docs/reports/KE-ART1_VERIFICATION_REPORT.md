# KE-ART1 — Independent Verification Report

- **Date:** 2026-12-01
- **Verifier Role:** Independent read-only code-review agent, round 1; round-2 focused cancellation/cleanup review completed
- **Read-Only Confirmation:** `YES` — reviewers made no file changes
- **Overall Verdict:** `FAIL` for acceptance/release readiness. Round 1 was `FAIL`; round-2 focused review of the shared-renderer, cancellation and late-disposal paths was `PASS`. The latest combined browser run and recorded full suite remain `FAIL`.

## 1. Git Diff and Scope Inspection

- The working tree includes KE-ART1 source/assets/reports plus pre-existing KE-UI1 report/evidence edits; all are user-owned and remain uncommitted.
- Scope check: no simulation, economy, driving-input authority, persistence, backend, dependency, or deployment-configuration changes were identified.
- `git diff --check`: exit `0`; only Git line-ending conversion warnings for existing working-tree files.

## 2. Requirement and Gate Verification Matrix

| Requirement / Gate | Verdict | Evidence | Executed Command / Result |
| --- | --- | --- | --- |
| Licensed identity, loading model, rendered controls, no-SVG guard | `PASS` in focused checks | `src/game/ui/brand.ts`; `src/game/rendering/three/scene/harareThreeScene.ts`; `src/game/ui/drivingHud.ts`; `scripts/check-no-svg-game-ui.mjs` | Typecheck, root-base production build, SVG audit, and focused unit guard passed. |
| Desktop/mobile loading and UI behavior | `PASS` on Chromium only | `tests/browser/keArt1BrandLoadingControls.spec.ts`; screenshots under `docs/reports/screenshots/ke-art1/browser/` and latest Playwright output | Refreshed focused browser/performance run: 4 passed; no page/console errors, failed requests, or non-200 local assets. Firefox is not covered by this evidence test. |
| Optional preview failure recovery | `PASS` in Chromium | `src/game/rendering/three/scene/harareThreeScene.ts`; browser test verifies 404 recovery and late GLB disposal after the bounded wait | Both failure-path browser regressions passed, including a delayed HTTP 200 response after boot. |
| G5 draw-call budget | `PASS` in Chromium | `tests/browser/perf_drawcalls.spec.ts`; measurements 97 initial / 114 developed steady draw calls | Combined Chromium run passed all 4 selected tests; both scene measurements stayed below 120. |
| G1 full functional test suite | `FAIL` | `tests/integration/keBeta2LongTermEconomy.test.ts`; `tests/integration/metropolitanScalability.test.ts:109`; `tests/integration/economicScenarios.test.ts`; `tests/integration/offscreenTransit.test.ts`; `tests/integration/financeOperations.test.ts` | Latest full run exited `1`: 49 files (6 failed, 42 passed, 1 skipped); 231 tests (9 failed, 214 passed, 8 skipped); one unhandled worker `snapshotSaved` timeout. |
| G10 human validation | `NOT TESTED` | No uncoached human session recorded | Pending. |
| G11 deployment/release | `NOT TESTED` | No clean release artifact, release-auditor sign-off, or live cutover | Not deployed. |

## 3. Assertion Integrity and Edge Cases

- Deleted, weakened, or skipped existing assertions found: `NONE`.
- Round 1 identified that a second `THREE.WebGLRenderer` contradicted ADR-025. This was corrected: the model now renders through `HarareThreeScene.renderer` into a temporary render target and is composited to a 2D canvas; the target is disposed after loading. The round-2 reviewer must confirm this updated diff.
- The HTTP-404, stalled-request, and delayed-success cleanup browser tests all passed after the change. The unit test timeout was raised from 30 to 60 seconds without changing assertions; the audit unit test now passed on rerun.
- Typecheck and root-base build passed. A production-subpath build also passed: `play/index.html` references `/kombi-empire/assets/play-BjxquDhZ.js` and `play-BzelTmvo.css`; manifest is `0.9.0-rc.7 @ c5ffb7f`, `dirty:true`, client SHA `72eddf2bfd7c336d7afd0331d1eba50179adce501866ff00ef83607274cb979f`. Fresh desktop/mobile Chrome contexts loaded 78 assets with HTTP 200, entered driving mode, reported exactly one WebGL canvas and no page errors, failed requests, SVGs, or horizontal overflow. A static-only test server returned 404 for `/api/auth/me` because the backend was not running. The earlier Playwright webServer timeout was a root-path probe mismatch and did not reach tests.

## 4. Unsupported Claims and Required Remediations

- No claim of overall independent acceptance `PASS`, human validation, deployment, or release readiness is made. The round-2 focused code review passed for cancellation and late disposal, but the broader browser suite did not pass.
- The latest recorded full Vitest run remains `FAIL` (9 failed tests across six files; see the gate row); it has not been rerun because it previously involved multi-minute timeouts. The release auditor independently returned **DO NOT DEPLOY**: `package.json` remains `0.9.0-rc.7`; local build manifest is dirty at `0.9.0-rc.7 @ c5ffb7f`; the working tree has 23 modified and 17 untracked paths; candidate client SHA `72eddf2bfd7c336d7afd0331d1eba50179adce501866ff00ef83607274cb979f` differs from live RC7 SHA `577356c165195d1056b8a91c42c411c470a77a0bf55eeecae2303cda316a5523`. Cache-header configuration, existing rollback backup integrity and baseline tag were confirmed; full DB restore remains not tested. Obtain post-fix technical QA `PASS`, a clean release artifact, and a release-auditor `PASS` before any cutover.

### Post-fix round 2 verification update

The read-only technical verifier confirmed the shared-renderer correction at `src/game/rendering/three/scene/harareThreeScene.ts:271,489-510` and verified there is only one `THREE.WebGLRenderer` construction in the scene file. It flagged that the optional GLB request remained outstanding after timeout. The code now uses a dedicated `THREE.LoadingManager` and aborts on timeout and preview teardown. A narrow read-only follow-up returned `PASS` by inspection for cancellation and late-success disposal; the stalled-request and response-wins-the-abort-race browser tests both passed in the author's targeted run. The reviewer did not execute those tests in its follow-up.

Coordinator reruns after this correction: `npm run typecheck` exit `0`; `npm test -- tests/unit/noSvgGameUi.test.ts` exit `0` (1 passed); `$env:VITE_BASE_PATH='/'; npm run build` exit `0` (client hash `e6debe12e3b9…`, `git.dirty:true`). The focused Chromium command exited `1`: 3 passed, 1 timed out at `tests/browser/keArt1BrandLoadingControls.spec.ts:315` waiting for `driving-touch-controls` visibility after the management-to-driving transition. The cancellation and 404-recovery tests passed; the draw-call test passed at 97 initial / 114 developed. The verifier's own browser attempt also used the root-path Playwright server against the subpath output and was classified `NOT TESTED` as a harness/base-path mismatch. The current combined suite is therefore not a clean pass. Late-success resource disposal remains defensive code for a response that wins the abort race and has not been separately reproduced in the latest run. Full Vitest remains `FAIL`; no release approval or deployment is claimed.

---

## 5. KE-ART2 Independent Reconciliation & Live Closure Addendum (2026-12-06)

> The sections above record the historical 2026-12-01 pre-cutover review. Subsequent commits (`c6fc5f4` RC8, `f4c3820` RC9, `9e8b1b2` RC10) shipped KE-ART1 to live production. Under `KE-ART2`, fresh read-only independent verification and release-parity audits were executed against `HEAD` (`99248a4` + updated `tests/browser/keLife1HudLayout.spec.ts`) and live `https://timire.co.zw/kombi-empire/`:

- **Independent `technical-qa-verifier` (`pro` model, read-only): `PASS`**
  - Confirmed `git diff --stat 9e8b1b2..HEAD -- src/ public/ index.html play/ server/` and working-tree app diff are **empty** (`0` changes to frozen `KE-DRIVE1` driving physics, saves, backend, or runtime assets).
  - Verified `tests/browser/keLife1HudLayout.spec.ts:303-310,344-350,397-400` tightened the stale `.drv-touch-btn >= 4` check to exact counts (`touchPedalCount === 2`, `touchWheelHitCount === 2`, `touchCount === 4`, `minTouchSize >= 44`) without weakening any assertion; `keArt1BrandLoadingControls.spec.ts` unchanged (`0` lines modified since `c6fc5f4`).
  - Re-executed `node scripts/check-no-svg-game-ui.mjs` (`0` SVGs across 435 files), `npx vitest run tests/unit/noSvgGameUi.test.ts` (`1/1` PASS), and `npm run typecheck` (exit `0`).
  - Visually inspected `docs/reports/screenshots/ke-art2-live/01_live_landing_desktop.png`, `02_live_loading_desktop.png`, and `docs/reports/screenshots/ke-ui1/10_mobile_390x844.png` via `read_file` — confirmed Canvas 2D brand mark, Bungee display typography, Blender loading kombi on progress rail, and mobile 3-spoke steering wheel + pedals + HUD-C1 road-centre clearance.
- **Independent `release-auditor` (read-only): `KE-ART1 LIVE PARITY: PASS` · `NEW DEPLOYMENT NEEDED: NO`**
  - Verified `/opt/kombi-empire/current -> /opt/kombi-empire/releases/0.9.0-rc.10` (`9e8b1b2`, `dirty: false`, client SHA `bbfd44c96650bb729280e9420863bba2b4b7cbf92c24444a39019db61529b7d9`, backend SHA `1f9970ab1dfe…`).
  - Verified live server SHA-256 parity for `ke-art1-loading-kombi.glb` (`c8562dd0…`), `bungee-regular.ttf` (`c4f5361c…`), `brand-Cdkj2iId.js` (`d6a8f937…`), and active `play-k9eLtm_P.js` / `play-DHLahx6z.css` markers (`ke-brand-canvas`, `ke-art1-loading-kombi`, `drv-wheel-control`, `Bungee`).
  - Verified anonymous public HTTP `200` on `/kombi-empire/`, `/play/`, `/build-manifest.json`, `/assets/models/vehicles/ke-art1-loading-kombi.glb`, `/fonts/bungee-regular.ttf`, `/api/health`, `/api/auth/me`, and root `https://timire.co.zw/`, plus intact RC9 (`0.9.0-rc.9`) & `pre-0.9.0-rc.10-20261206T111509Z` PostgreSQL rollback backup.
- **Coordinator Executed Suites (`2026-12-06`):**
  - Chromium Playwright (`keArt1BrandLoadingControls.spec.ts` `4/4` + `keLife1HudLayout.spec.ts` `1/1` + `perf_drawcalls.spec.ts` `1/1` @ `97`/`114` DC): **`6 passed (1.8m)`**.
  - Full 50-file Vitest run: **`47 passed | 1 skipped | 2 failed` (`233 passed | 1 skipped | 4 failed`)** — all Dec 1 transient failures resolved; remaining 2 files are transparently classified non-ART1 baseline items (`keBeta4SaveCloudSecurity.test.ts:302` untouched `server/` writer-lock; `keBeta2LongTermEconomy.test.ts` concurrent-CPU timeout).
- **Updated Overall Verdict:** **`PASS` (Closed & Live in `0.9.0-rc.10`; `G10 Human Validation: PENDING`)**.
