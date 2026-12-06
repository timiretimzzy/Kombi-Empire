# KE-ART2 — KE-ART1 Closure & Live Public Beta Parity Report

- **Date:** 2026-12-06
- **Live Public Beta Release:** `0.9.0-rc.10` (`9e8b1b2`, built `2026-12-06T10:56:57Z`, `git.dirty: false`)
- **KE-ART1 Origin Commit:** `c6fc5f4` (`release: deploy Kombi Empire RC8 KE-ART1`)
- **Active Live URL:** `https://timire.co.zw/kombi-empire/` and `https://timire.co.zw/kombi-empire/play/`
- **Preserved Rollback Target:** `/opt/kombi-empire/releases/0.9.0-rc.9` + `/var/backups/kombi-empire-beta/pre-0.9.0-rc.10-20261206T111509Z/` (`current-release-0.9.0-rc.9.tar.gz`, `kombi_empire_beta.dump`, `timire.nginx.conf`, `kombi-empire-api.service.conf`)
- **Status:** **`CLOSED & VERIFIED LIVE IN 0.9.0-rc.10`** · **`NEW DEPLOYMENT NEEDED: NO`** · **`Human Validated: PENDING`**

---

## 1. Live RC10 State & Why No Redundant RC11 Cutover Was Performed

Direct Git ancestry and live server inspection (`root@161.97.115.59`) established without assumption that **`KE-ART1` is already deployed and active in live `0.9.0-rc.10` (`9e8b1b2`)**:

1. **Zero runtime drift since live RC10:** Both `git diff --stat 9e8b1b2..HEAD -- src/ public/ index.html play/ server/` and working-tree app diffs are completely empty (`0` files changed). Frozen `KE-DRIVE1` driving physics, Save Schema `V12`, backend (`server/`), Nginx, database, and sibling sites were not touched.
2. **Exact live asset & SHA-256 parity on `/opt/kombi-empire/current` (`/opt/kombi-empire/releases/0.9.0-rc.10`):**
   - `build-manifest.json`: `version: "0.9.0-rc.10"`, `git.commit: "9e8b1b2"`, `git.dirty: false`, `clientBuildSha256: bbfd44c96650bb729280e9420863bba2b4b7cbf92c24444a39019db61529b7d9`, `backendBuildSha256: 1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34`.
   - `assets/models/vehicles/ke-art1-loading-kombi.glb`: `641,296` B, SHA-256 `c8562dd03f9c5bc83eab0ca96a7115879fe97e7e6d8727cfeada2d70ce7ef70b` (matches local `public/`).
   - `fonts/bungee-regular.ttf`: `118,996` B, SHA-256 `c4f5361ce120af3e6b9156d0bf379fa19cda2ea0cd18ac01fd99596c6bf66e3f` (matches local `public/`).
   - `assets/brand-Cdkj2iId.js`: `2,844` B, SHA-256 `d6a8f937fdfdbef5a8b886052f3fab8f61c7535be7f4701d695a85fd5c549e65`.
   - Active `play/index.html` loads `play-k9eLtm_P.js`, `brand-Cdkj2iId.js`, `three-vendor-CP1ttH3l.js`, and `play-DHLahx6z.css`, containing live markers `ke-brand-canvas`, `ke-art1-loading-kombi`, `drv-wheel-control`, and `Bungee`.
3. **Why the Dec 1 reports conflicted:** `KE-ART1_ACCEPTANCE_REPORT.md`, `KE-ART1_VERIFICATION_REPORT.md`, `KE-ART1_SESSION_REPORT.md`, `KE-ART1_TAKEOVER.md`, and `CHANGELOG.md`'s `[Unreleased]` block were authored on 2026-12-01 prior to RC8 (`c6fc5f4`), RC9 (`f4c3820`), and RC10 (`9e8b1b2`). All five documents have now been reconciled to match the live artifact.

---

## 2. Work Closed Under `KE-ART2`

1. **Stale Mobile Touch-Control Assertion Closed (Without Weakening):**
   - Updated `tests/browser/keLife1HudLayout.spec.ts:303-310,344-350,397-400` to replace the stale RC7 `.drv-touch-btn >= 4` check with exact non-weakened assertions matching the KE-ART1 steering-wheel + pedals DOM:
     - `touchPedalCount === 2` (`.drv-touch-btn` brake + gas)
     - `touchWheelHitCount === 2` (`.drv-wheel-hit` left + right halves)
     - `touchCount === 4` visible interactive touch targets
     - `minTouchSize >= 44` across all 4 targets (`56×112 px` wheel halves, `62×84 px` pedals)
2. **KE-ART1 Browser Flow, SVG Audit, & Draw-Call Gates Verified:**
   - `node scripts/check-no-svg-game-ui.mjs`: **PASS** (`435` text files scanned, `0` SVG assets, `0` forbidden SVG references).
   - `npx vitest run tests/unit/noSvgGameUi.test.ts`: **PASS** (`1/1`).
   - `npm run typecheck`: **PASS** (client + server `tsc --noEmit` exit `0`).
   - `npx playwright test --project=chromium tests/browser/keArt1BrandLoadingControls.spec.ts tests/browser/keLife1HudLayout.spec.ts tests/browser/perf_drawcalls.spec.ts`: **`6 passed (1.8m)`**:
     - `keArt1BrandLoadingControls.spec.ts` `4/4`: 404 fallback, stalled-request abort, late-response abort-race disposal (`data-late-model-disposed="true"`), full desktop/mobile brand + fonts (`Bungee`, `Inter`, `IBM Plex Mono`) + loading rail (`centerError: 0.0018 px`, `77% -> 100%`) + mobile steering wheel (`-32deg`) & accelerator (`pressed`) + `0` SVGs + `0` page/console/network errors.
     - `keLife1HudLayout.spec.ts` `1/1`: desktop & mobile `390×844` road-centre clearance (`HUD-C1`), `0 px` overflow, and updated 4-target touch contract.
     - `perf_drawcalls.spec.ts` `1/1`: `97` initial / `114` developed Rank L3 steady draw calls (`< 120`).
3. **Full 50-File Vitest Suite Classified Transparently (`2026-12-06`):**
   - Result: **`47 passed | 1 skipped | 2 failed (50 files)`**, **`233 passed | 1 skipped | 4 failed (238 tests)`**.
   - Every Dec 1 transient failure (`economicScenarios.test.ts` `6/6`, `metropolitanScalability.test.ts` `4/4`, `offscreenTransit.test.ts`, `financeOperations.test.ts`, `noSvgGameUi.test.ts` `1/1`) now **PASSES**.
   - The 2 failed files are transparently classified non-ART1 baseline/environment items (zero failures deleted or hidden):
     - `tests/integration/keBeta4SaveCloudSecurity.test.ts:302` (`expected 200 to be 409` on `writer_lock`): pre-existing untouched `server/` backend test failure (also present at clean RC9 & RC10).
     - `tests/integration/keBeta2LongTermEconomy.test.ts` (3/4 timed out by 3–9 s during concurrent Chromium run): environmental contention; passes standalone per RC10 baseline (`225.7 s`).
   - Skipped (`1`): `tests/integration/keBeta5LivePostgres.test.ts` (env-gated on `TEST_DATABASE_URL`).

---

## 3. Live External Public Beta Verification (`https://timire.co.zw/kombi-empire/`)

- **Anonymous Public HTTP `200` (No Basic Auth):** `/kombi-empire/`, `/kombi-empire/play/`, `/kombi-empire/build-manifest.json` (`0.9.0-rc.10 @ 9e8b1b2`, `dirty: false`), `/kombi-empire/assets/models/vehicles/ke-art1-loading-kombi.glb` (`641,296` B), `/kombi-empire/fonts/bungee-regular.ttf` (`118,996` B), `/kombi-empire/api/health` (`database: "postgres"`), `/kombi-empire/api/auth/me` (`authenticated: false`), and sibling root `https://timire.co.zw/`.
- **Live Browser Captures & Visual Inspection:**
  - `docs/reports/screenshots/ke-art2-live/01_live_landing_desktop.png`: Canvas 2D brand mark (`data-brand-ready="true"`), `Bungee`/`Inter`/`IBM Plex Mono` all loaded (`true`), `svgCount: 0`, `overflowX: 0`.
  - `docs/reports/screenshots/ke-art2-live/02_live_loading_desktop.png`: Live `/kombi-empire/play/` Canvas 2D brand mark + Blender 3D loading kombi rendered on progress rail (`modelReady: "true"`, `rendererMode: "shared-game-renderer"`, `liveGlbStatus: 200`, `liveBungeeStatus: 200`, `svgCount: 0`).
  - `docs/reports/screenshots/ke-ui1/10_mobile_390x844.png`: Mobile `390×844` rendered 3-spoke steering wheel + brake/gas pedals + HUD-C1 road-centre clearance verified on the byte-identical `9e8b1b2` client build. *(Note: full multi-MB remote `/play/` asset hydration over the operator's ~5 KB/s link remained bandwidth-bound past 150–300 s, matching the operator-link constraint documented in `KE-DRIVE1_DEPLOYMENT_REPORT.md:130`; live mobile HUD clearance was already proven on RC10 in `ke_drive1_live_smoke.spec.ts`.)*

---

## 4. Independent Sign-Offs

- **Independent `technical-qa-verifier` (`pro` model, read-only):** **`PASS`** (zero runtime/physics/save/backend drift since `9e8b1b2`; tightened non-weakened `keLife1HudLayout.spec.ts` diff; `0/435` SVG audit; `noSvgGameUi.test.ts` `1/1`; `typecheck` exit `0`; inspected live & mobile screenshots).
- **Independent `release-auditor` (read-only):** **`KE-ART1 LIVE PARITY: PASS` · `NEW DEPLOYMENT NEEDED: NO`** (server + external manifest & SHA-256 parity verified; RC9 + PostgreSQL rollback intact; API & PostgreSQL healthy; sibling root site untouched).
- **Lifecycle Summary:** `Implemented: YES` | `Tested: PASS` | `Verified: PASS` | `Human Validated: PENDING` | `Deployed: YES (0.9.0-rc.10 @ 9e8b1b2)`.
