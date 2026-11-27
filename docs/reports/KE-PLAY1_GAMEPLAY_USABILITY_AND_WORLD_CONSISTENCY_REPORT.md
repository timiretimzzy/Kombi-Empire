# KE-PLAY1 — Gameplay Usability, Navigation & Harare World Consistency Report

- **Date:** 2026-11-28
- **Milestone:** `KE-PLAY1` — `FB-001`–`FB-007`
- **Release baseline:** `v0.9.0-rc.3` (`b768c83` app / `d2e4770` governance)
- **Integration HEAD at independent verification:** `84c66bb`; local KE-PLAY1 integration commit created after this report was drafted (see `git log -1`; no RC tag).
- **Recommendation:** **`ACCEPTED FOR LOCAL INTEGRATION — HUMAN VALIDATION PENDING, DEPLOYMENT NOT AUTHORIZED`**
- **Independent technical verdict:** **`PASS`** — see [KE-PLAY1_VERIFICATION_REPORT.md](./KE-PLAY1_VERIFICATION_REPORT.md).

---

## 1. Five-State Lifecycle Tracker

| Deliverable / Requirement | Implemented | Tested | Verified | Human Validated | Deployed |
| --- | :---: | :---: | :---: | :---: | :---: |
| `FB-001` Passenger destinations, wrong-stop refusal, fare-on-delivery, `diff === 0` | YES | PASS (KE-PLAY1 unit + E2E + full Vitest) | PASS (`engine.ts`, `drivingSession.ts`, `drivingHud.ts`) | **PENDING** | NO |
| `FB-002` First-shift onboarding strip + V12 persistence | YES | PASS (onboarding/save suites + E2E) | PASS (`onboardingGuide.ts`, `engine.ts`, `hud.ts`, `main.ts`) | **PENDING** | NO |
| `FB-003` Assisted/Standard steering, sensitivity, brake-stop cushion, tangent slide | YES | PASS (physics/nav suite + E2E) | PASS (`drivingInput.ts`, `vehiclePhysics.ts`, `drivingPreferences.ts`) | **PENDING** | NO |
| `FB-004` Stable road markings, depth tiers, locked terrain UV | YES | PASS (world/map suite + screenshots + perf) | PASS (`harareDrivingScene.ts`, `harareOpenWorldMap.ts`) | **PENDING** | NO |
| `FB-005` Minimap/map correspondence, heading-up, 420 m chunk floor | YES | PASS (chirality/chunk suite + E2E) | PASS (`minimapMath.ts`, `drivingHud.ts`, scene) | **PENDING** | NO |
| `FB-006` 3-tier HUD, auto-fading toast, mobile/drawer non-overlap | YES | PASS (desktop/Firefox/mobile E2E) | PASS (`drivingHud.ts`, `style.css`, `landing.css`) | **PENDING** | NO |
| `FB-007` No developer/meta/AI copy in player-facing text | YES | PASS (negative-regex + E2E copy scan) | PASS (UI/story/engine/telemetry copy audit) | **PENDING** | NO |
| `G1` Functional correctness & pure-TS isolation | YES | PASS (`typecheck`, full Vitest) | PASS (0 code leaks) | N/A | NO |
| `G2` Gameplay usability | YES | PASS (E2E `12 passed`) | PASS | **PENDING** | NO |
| `G3` Visual quality | YES | PASS (automated geometry/overflow + artifacts) | PASS with `NOT TESTED` pixel caveat | **PENDING** | NO |
| `G5` Performance parity | YES | PASS (`12 passed` + `3 passed`) | PASS (`< 120` DC, improved Driving FPS/DC) | N/A | NO |
| `G6` Map & world integrity | YES | PASS (world/map suites + OSM hydration) | PASS | **PENDING** | NO |
| `G8` Save V12 + legacy V1..V12 | YES | PASS (serialization suites) | PASS (additive optional fields) | N/A | NO |
| `G9` Accessibility | YES | PASS (mobile/keyboard/touch checks) | PASS | **PENDING** | NO |
| `G10` Human player validation | Protocol ready | Not executed | Not applicable | **`PENDING`** | NO |
| `G11` Deployment | NO | NO | BLOCKED | N/A | **`NO`** |

---

## 2. Applicable Quality Gate Summary

| Gate | Status | Evidence |
| --- | --- | --- |
| `G1` Functional Correctness | **PASS** | `npm run typecheck` exit `0`; full Vitest `42 passed / 1 skipped` files and `176 passed / 1 skipped` tests; pure-TS scan `0` code leaks; `verifyPassengerConservation().diff === 0`. |
| `G2` Gameplay Usability | **PASS** (human pending) | `tests/browser/ke_play1_usability_qa.spec.ts` passes on Chromium, Firefox, mobile; full first-shift journey covered. |
| `G3` Visual Quality | **PASS** with caveat | Geometry/overflow/copy assertions + generated screenshots; independent pixel inspection `NOT TESTED` (no image input in verifier environment). |
| `G4` Audio Quality | **N/A** | `KE-SOUND1` suspended; `src/game/audio` untouched. |
| `G5` Performance | **PASS** | Management steady DC Chromium `97/114`, Firefox `97/114`, mobile `95/96`, all `< 120`; KE-BETA5 Chromium Balanced `93 DC / 55.9 FPS` vs baseline `98 / 52`, Low `76 / 56.3`. |
| `G6` Map & World Integrity | **PASS** | `minimapMath` chirality, 420 m road chunk floor, real OSM hydration `> 6000` segments, 16 districts, left-hand traffic/RHD preserved. |
| `G7` Security (check) | **PASS (no regressions)** | `server/**`, dependencies, auth/CSRF/cloud-save code untouched; security suites pass; live PostgreSQL not exercised in this milestone. |
| `G8` Data & Save Compatibility | **PASS** | `SAVE_SCHEMA_VERSION = 12`; additive optional `onboardingGuide` / `activePassengerTrip`; legacy `V1..V12` hydration preserved. |
| `G9` Accessibility | **PASS** | High contrast, `aria-live`, `>=44px` touch targets, `<=2px` mobile overflow, configurable assist + minimap orientation. |
| `G10` Human Player Validation | **`PENDING`** | [KE-PLAY1_HUMAN_VALIDATION_REPORT.md](./KE-PLAY1_HUMAN_VALIDATION_REPORT.md): `0/5` evidenced, `4/5` required. |
| `G11` Deployment | **`BLOCKED / NO`** | No PO authorization, no release-auditor, no live checks, no rollback cutover. |

---

## 3. Executed Evidence

### 3.1 Commands and raw outcomes
```text
$ npm run typecheck
Exit code: 0

$ npm run build
Exit code: 0
[build-manifest] 0.9.0-rc.3 @ 84c66bb, client=d1ef273712c6, server=1f9970ab1dfe,
448 files, 36.64 MB, saveSchemaVersion=12

$ npm test -- --reporter=dot
Test Files  42 passed | 1 skipped (43)
Tests       176 passed | 1 skipped (177)
Duration    757.34s

$ npx playwright test tests/browser/ke_play1_usability_qa.spec.ts \
    tests/browser/open_world_driving_qa.spec.ts \
    tests/browser/fresh_device_beta_qa.spec.ts \
    tests/browser/perf_drawcalls.spec.ts \
    --project=chromium --project=firefox --project=mobile-viewport-chrome
12 passed (5.7m)
Management steady draw calls: Chromium 97/114, Firefox 97/114, mobile 95/96 — all < 120

$ npx playwright test tests/browser/ke_beta5_perf_and_soak.spec.ts
3 passed (6.4m)
Chromium Balanced avgDrawCalls=93, avgFps=55.9; Low avgDrawCalls=76, avgFps=56.3

$ pure-TS isolation scan (simulation/economy/vehicles/routes/employees/construction/
  competitors/events/progression/world + persistence/serializer.ts)
0 code leaks; only comment hit: src/game/simulation/prng.ts:3

$ git diff d2e4770 --check
clean (LF/CRLF warnings only)
```

The single Vitest skip is the pre-existing `tests/integration/keBeta5LivePostgres.test.ts` `describe.skipIf(!RUN_LIVE_PG)` live-PostgreSQL gate; it was not introduced or weakened by `KE-PLAY1`.

### 3.2 Reports and artifacts
- Implementation plan and gate declarations: [KE-PLAY1_IMPLEMENTATION_PLAN.md](./KE-PLAY1_IMPLEMENTATION_PLAN.md)
- Lane session reports: `KE-PLAY1_LANE_A_SESSION_REPORT.md`, `KE-PLAY1_LANE_B_SESSION_REPORT.md`, `KE-PLAY1_LANE_C_SESSION_REPORT.md`, `KE-PLAY1_LANE_D_SESSION_REPORT.md`
- Independent verification: [KE-PLAY1_VERIFICATION_REPORT.md](./KE-PLAY1_VERIFICATION_REPORT.md) — **`PASS`**
- Human validation protocol: [KE-PLAY1_HUMAN_VALIDATION_REPORT.md](./KE-PLAY1_HUMAN_VALIDATION_REPORT.md) — **`PENDING`**
- Before/after screenshots: `docs/reports/screenshots/ke-play1/before_01..05_*.png`, `after_01..04_*.png`
- Continuous performance record: `docs/reports/ke_beta5_sustained_perf.json`

---

## 4. Cross-System Consistency Findings

- **Business ↔ driving loop:** Boarding at `poi_cbd_rank` creates an explicit `ActivePassengerTrip` bound to `poi_mbare_stop`; GPS priority follows the onboard passengers, wrong stops refuse interaction, and fare is settled only on valid alighting. `applyCashChange()` remains the only cash mutation path; passenger and ledger reconciliation hold at `diff === 0`.
- **Management ↔ driving onboarding:** The 5-step pure-TS guide persists through Save V12 and is wired once in `src/main.ts`; Management strip, driving strip, skip/minimize/restart, and exit-to-Management completion all use the same state machine.
- **World ↔ minimap ↔ guidance:** `+X = East`, `-Z = North`, `+Z = South` is shared across rendering, minimap projection, and Dijkstra route guidance. The 280 m minimap sits inside a 420 m minimum road-chunk radius; long crossing segments are clipped deterministically.
- **Rendering stability:** Depth tiers, opposing `polygonOffset`, junction-trimmed markings, world-arc-length dashes, and world-locked terrain UV remove the observed shimmer/UV-treadmill without touching `graphicsQuality.ts` budgets.
- **HUD clarity:** 3-tier visibility, auto-fading toasts, compact minimap, docked prompt, and coarse-pointer drawer offset remove the mobile overlap that previously blocked `btn-drv-missions`.
- **Copy integrity:** Player-facing strings no longer expose `Off-Screen`, `TERTIARY`, `Local 3D`, `REAL HARARE OSM`, `Sim Tier`, `Schema V12`, `Route Recon`, `Story Contract`, `zero PII`, or similar meta labels. No new telemetry event types were added.

---

## 5. Post-Verification Integrator Remediations

The independent report was issued on the working tree as verified. Before this local commit, the integrator applied only the following non-functional cleanups from verifier §6:

1. Restored prohibited historical screenshot churn in `docs/reports/screenshots/ke-beta1/**`, `ke-vd2/**`, and `ke-beta5/**` to `HEAD`; only intentional `ke-play1/**` before/after evidence remains.
2. Removed the trailing blank line at `src/game/world/harareOpenWorldMap.ts:1654` so `git diff d2e4770 --check` is clean.
3. Re-ran `npm run build` after the whitespace fix; final manifest is `clientBuildSha256=d1ef273712c67f4f01b84f575852c3a1443997076506c969c284345b91565d61`, `backendBuildSha256=1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34`. The verification report remains a verbatim historical record and still quotes the earlier `6021bd022876…` build; no runtime behaviour changed between those builds.
4. Normalized trailing whitespace in the copied verification report so `git diff --cached --check` is clean; no substantive verifier wording was changed.
5. Updated `docs/ops/BETA_FEEDBACK_REGISTER.md` to `FIXED — AWAITING HUMAN RETEST` for `FB-001`–`FB-007`.

No application behaviour, test assertion, save schema, or gameplay contract was changed after the verifier's `PASS`.

---

## 6. Known Non-Blocking Follow-Ups (recorded, not silently fixed)

From verifier §6, the following are acknowledged as future work and do **not** alter the `PASS` verdict:

- `onToggleMap` / `onToggleHelp` callbacks exist in `drivingInput.ts` but are not wired in `src/main.ts`; `KeyM` retains the pre-existing exit behaviour, and the minimap/assist drawers remain reachable by their HUD buttons.
- Drawer-first Escape interception is not implemented; the drawer has an explicit `CLOSE` control.
- `ActivePassengerTrip` is structurally duplicated in `engine.ts` and `drivingSession.ts`; the follow-up plan verification already records the session as authoritative.
- Engine `mode:'alight'` relies on the session layer for destination validation; direct engine calls with a wrong `poi.id` are not an in-game path.
- `graphicsQuality.ts` plan line cites are `:39,55`, not `:38,54`; file is unchanged.
- Verifier did not independently reproduce the build SHA, re-run Playwright, inspect PNG pixels, exercise live PostgreSQL, or re-measure the Firefox FPS baseline; those items are explicitly `NOT TESTED` by the verifier and are covered by author evidence where available.

---

## 7. Final Decision

`KE-PLAY1` is **technically accepted for local integration** with independent `PASS`, all prescribed automated gates green, Save V12 continuity preserved, and no unauthorised deployment. `G10` human validation is **`PENDING`** and `G11` deployment is **`NO`**. Any future RC promotion requires the 4/5 unaided human result and explicit Product Owner release authorization followed by a `release-auditor` check.
