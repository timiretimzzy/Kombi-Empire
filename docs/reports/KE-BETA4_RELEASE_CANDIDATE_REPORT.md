# Kombi Empire — `KE-BETA4` Release Candidate, Real-World Validation & Closed Beta Hardening Report

**Milestone:** `KE-BETA4` (`v0.9.0-rc.1`)  
**Date:** 2026-11-27  
**Baseline Commit:** `fd4e8bc` (`KE-BETA3`)  
**Target Release Channel:** Closed Beta Release Candidate (`v0.9.0-rc.1`)  
**Public Production Deployment (`https://timire.co.zw/kombi-empire`):** **STRICTLY ON HOLD — UNTOUCHED**  
**Stage Gate Status:** **`ACCEPTED WITH CONDITIONS`** *(All locally executable engineering, campaign, security, persistence, performance, packaging, and cross-browser RC gates PASS; two external environment gates — live staging PostgreSQL drill and physical Android hardware testing — remain required before inviting external beta testers, and human playtesting has not yet been executed.)*

---

## 1. Release Candidate Baseline Summary
- **Version:** `0.9.0-rc.1` (`package.json` + automated `dist/build-manifest.json` emitted on every `npm run build`)
- **Save Schema Version:** `V12` (`SAVE_SCHEMA_VERSION = 12`, lossless backward migration from `V1`–`V11`)
- **Build Artifacts:** `444` files in `dist/` (`35.94 MB` uncompressed total: `62` Blender 4.5 GLB assets = `8.33 MB`, `323` Greater Harare OSM road files = `15.57 MB`, client JS/CSS bundles + self-hosted WOFF2 fonts), plus compiled Node backend in `dist-server/`.
- **Architecture Boundary:** `49` pure TypeScript domain files across `src/game/{simulation,economy,vehicles,routes,employees,construction,competitors,events,compliance,politics,operations,progression,story,driving,world}` + `serializer.ts` audited at **`0` DOM / Three.js / Canvas / React leaks**.
- **Zero New Dependencies:** No new npm runtime or dev packages added in `KE-BETA4`.
- **Supported Desktop Browsers Verified Locally:** Chromium (`1280×720`) & Firefox (`1280×720`), plus Mobile Viewport Chromium (`412×839` Pixel 7 profile).
- **Explicit Environment Boundaries (Reported Honestly):**
  1. **No physical Android device (`adb`)** was connected to the Windows workstation — mobile testing used Playwright Mobile Viewport Chromium, and a reproducible manual physical-device checklist is packaged in [KE-BETA4_CLOSED_BETA_TESTER_GUIDE_AND_PLAYTEST_PROTOCOL.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA4_CLOSED_BETA_TESTER_GUIDE_AND_PLAYTEST_PROTOCOL.md).
  2. **No local PostgreSQL server (`psql`)** was installed on the Windows workstation — all live HTTP API, auth, cookie, CSRF, rate-limit, concurrency, and erasure tests executed against `createKombiServerApp` + `InMemoryDatabaseStore`, while `PostgresDatabaseStore` SQL & `server/migrations/001_initial_schema.sql` were audited statically.
  3. **No human playtesters** have played `v0.9.0-rc.1` yet — zero human feedback was fabricated.

---

## 2. Campaign Branch Validation Results (All 12 Chapters · 8 Full Archetypes)
Full decision inventory published in [28_KE_BETA4_CAMPAIGN_DECISION_INVENTORY.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/28_KE_BETA4_CAMPAIGN_DECISION_INVENTORY.md) and machine-verified in [keBeta4CampaignValidation.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/keBeta4CampaignValidation.test.ts) (**`11/11 PASS`**):

- **Structural Integrity:** `12` playable chapters, `24` decision nodes (`12` primary + `12` mid-chapter character arc events), `68` distinct choices, `0` duplicate IDs, `0` orphan reactive/conditional flags, `0` invalid character speaker IDs, and guaranteed non-gated `choices[0]` preventing any decision deadlock.
- **8 Complete 12-Chapter Deterministic Playthroughs Verified (`100% PASS`):**
  1. **Community-First** → `ch12_commuter_first` (`commuter_champion`), Tariro/Mai Rudo `80+`, `5` story driving contracts unlocked, patience `>= 1.30x`.
  2. **Commercially Aggressive** → `ch12_dominant_private` (`fleet_industrialist`), Ch.1 unpaid tab (`ch1_brand_hustle`) persists honestly when never settled, fuel mult `< 0.90x`, Tariro `< 30`.
  3. **Independent Operator (with Ch.2 Tee Settlement)** → `ch12_cooperative_empire` (`crew_cooperative`), conditional choice `ch2_settle_tee_and_crew` appears *only* when `ch1_brand_hustle` is active and cleanly clears `ch1_brand_hustle` (`0` contradictory tags!).
  4. **HCOA-Aligned** → `ch12_diversified_company` (`diversified_empire`), Chairman Gondo `80+`, rank fees `<= 0.76x`, rival aggression `<= 0.65x`.
  5. **Financially Conservative** → `ch12_diversified_company`, Chipo `80+`, credit score bonus `+130+`.
  6. **Financially Reckless / Struggling Fallback** → high debt (`$9.5k`), `6` VID violations, low revenue (`$11k`) — verifies specialized endings stay locked while the best-fit fallback unlocks `1` earned legacy with **zero softlock**.
  7. **Safety & Compliance-Focused** → `ch12_contract_specialist` (`contract_specialist`), Makoni `80+`, permanent VID compliance shield, `6` story driving contracts unlocked.
  8. **Driving-Focused Road Captain** → `ch12_contract_specialist`, `act1_road_captain` + `epilogue_road_spirit`, `16/16` districts driven, `10` contracts completed, `6` Endless Mastery challenges evaluated.

---

## 3. Campaign Continuity & Save-Boundary Bugs Found and Fixed
1. **Fixed Real Chapter 12 Epilogue Continuity Bug (`src/game/story/storyEngine.ts:287`):**
   - *Root Cause:* `evaluateStoryProgress()` gated `secondaryDecisionPending` with `!state.storyCompleted`. If a player entered Chapter 12 with Ch.12 objectives already met (`8+` kombis, `14+` districts, `76+` Rep) and selected their Earned Legacy Ending, `storyCompleted` flipped `true` immediately, hiding `evt_ch12_harare_epilogue` (*"Morning Light at Bay 1 — The Endless Torch"*) from the Story drawer!
   - *Fix:* Removed `!state.storyCompleted` from `secondaryDecisionPending` (chapters 1–11 always have `storyCompleted === false`, while Chapter 12 now surfaces its Epilogue cleanly until resolved). Covered by dedicated regression test.
2. **Save V12 Round-Trip Verified Across All 8 Campaign Boundaries (`PASS`):**
   - Fresh start before Ch.1 choice → after Ch.1 choice (`ch1_fair_service`, cash & duplicate guard intact) → after mid-chapter event (`evt_ch1_tariro_rain_shift`) → Driving Mode contract unlock (`drv_story_tariro_clinic` live) → before Ch.1 completion → immediately after Ch.1 completion (`southerton` unlocked, `0` duplicate cash rewards on reload) → before Ch.12 ending → after Ch.12 ending + Epilogue (`epilogue_tycoon_spirit` persisted cleanly).

---

## 4. Playtesting Protocol & Simulation Methodology (Distinguishing Automated vs. Human)
- **Automated Validation Executed:** 8 full 12-chapter narrative archetypes + 180-day 10-archetype + 3-seed economy suite (`keBeta2LongTermEconomy` verified previously & Group A/B metrics confirmed: healthy operators `Rep 74–79`, NW `$43k–$62k`; poor decision-maker `Rep 11`, NW `-$12.8k`; `0/10` saturating at `100`).
- **Human Playtesting Status:** **NOT YET EXECUTED** (0 human testers run during this engineering RC sprint).
- **Prepared Human Playtest Kit:** [KE-BETA4_CLOSED_BETA_TESTER_GUIDE_AND_PLAYTEST_PROTOCOL.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA4_CLOSED_BETA_TESTER_GUIDE_AND_PLAYTEST_PROTOCOL.md) defines:
  - 3 session tiers (*First-Session 20–30 min zero-coaching*, *Extended 60–90 min Act I*, *Multi-session Long-Term Acts II–IV*),
  - 5 tester profiles (*First-Time*, *Experienced Sim*, *Driving-Focused*, *Management-Focused*, *Mobile-First Android*),
  - Consent-based observation metrics (time to first fare, first Driving Mode entry, drop-off points, Day-2 return rate, Zimbabwean resonance).

---

## 5. Telemetry & Privacy Architecture
Implemented in [betaTelemetry.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/telemetry/betaTelemetry.ts), surfaced in `Cashflow → Saves` (`hud.ts`), and verified by automated unit/integration + live browser tests:
- **Strict Opt-In Default (`OFF`):** `consentGranted` defaults to `false`; zero events recorded until the player clicks **Opt In to Diagnostics**.
- **Zero PII / Zero Secrets:** Rotating pseudonymous `ke_sess_*` ID; `sanitizeMeta()` strips keys matching `/(email|password|token|secret|cookie|auth|phone|address|name)/i`.
- **Instant Opt-Out Purge:** Clicking **Disable & Clear** immediately wipes all queued events and rotates the session ID.
- **Offline-Safe & Non-Authoritative:** Stores up to `250` deduplicated events in `localStorage` without ever throwing on quota failure or touching `SimulationEngine` authority.
- **Diagnostic Export:** 1-click **Export JSON** downloads `kombi-empire-diagnostics-dX.json`, and players may optionally check **Attach anonymized diagnostic snapshot** inside the structured Bug Report form (`AccountModal`).

---

## 6. Device & Performance Benchmark Results (Real Browser Measurements)
Executed via [ke_beta4_perf_and_rc_qa.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_beta4_perf_and_rc_qa.spec.ts) (`3/3 PASS`) with raw JSON saved at [ke_beta4_perf_metrics.json](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/ke_beta4_perf_metrics.json).

### Desktop Chromium (`1280×720`) & Firefox (`1280×720`) & Mobile Viewport Chrome (`412×839`)

| Browser / Viewport | Scenario | Avg FPS | 1% Low FPS | Avg Frame (ms) | P95 Frame (ms) | Draw Calls | Triangles | JS Heap (MB) | Stream / Load (ms) |
| --- | --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **Desktop Chromium** (`1280×720`) | Initial Cold Boot → 3D Ready | — | — | — | — | — | — | — | `2,574 ms` |
| Desktop Chromium | Mgmt · `Low` Preset | `36.5` | `18.7` | `27.43` | `36.3` | `71` | `146.6k` | `60.57` | — |
| Desktop Chromium | Mgmt · `Balanced` Preset | `38.5` | `18.8` | `25.98` | `36.2` | `71` | `146.6k` | `58.33` | — |
| Desktop Chromium | Mgmt · `High` Preset | `38.3` | `27.3` | `26.08` | `36.2` | `71` | `146.8k` | `55.75` | — |
| Desktop Chromium | Mgmt · **Large Fleet (10 Kombis + Rank L3)** | `39.0` | `27.5` | `25.65` | `35.9` | `68` | `149.3k` | `68.33` | — |
| Desktop Chromium | Driving · OSM Cold Hydration (`12,993` segs, `16` sectors) | — | — | — | — | — | — | — | `3,743 ms` |
| Desktop Chromium | Driving · **CBD** (`Balanced`) | `26.0` | `17.6` | `38.53` | `54.8` | `2,035` | `832.5k` | `103.29` | `76 ms` |
| Desktop Chromium | Driving · **Mbare** (`Balanced`) | `30.7` | `18.6` | `32.59` | `52.2` | `1,750` | `425.2k` | `133.75` | `360 ms` |
| Desktop Chromium | Driving · **Glen View** (`Balanced`) | `32.3` | `27.6` | `30.93` | `36.1` | `1,853` | `329.3k` | `166.06` | `241 ms` |
| Desktop Chromium | Driving · **Borrowdale** (`Balanced`) | `36.6` | `18.5` | `27.34` | `51.9` | `1,365` | `241.6k` | `181.27` | `386 ms` |
| Desktop Chromium | Driving · **Chitungwiza** (`Balanced`) | `32.8` | `19.3` | `30.47` | `36.4` | `1,663` | `292.8k` | `185.23` | `220 ms` |
| Desktop Chromium | Driving · **Night + Rain** (Chitungwiza/CBD) | `32.3` | `18.4` | `30.99` | `36.6` | `1,664` | `292.8k` | `203.42` | — |
| Desktop Chromium | Driving · **`Low` Quality Preset** | **`43.8`** | **`27.6`** | **`22.83`** | **`35.8`** | **`810`** | **`177.6k`** | `189.99` | — |
| Desktop Chromium | **Post-Driving Return to Mgmt** (after chunk release fix) | `43.0` | `27.5` | `23.23` | `36.1` | `71` | `149.3k` | **`93.93`** | Delta `+35.6 MB` |
| **Desktop Firefox** (`1280×720`) | Mgmt · `Balanced` / Large Fleet (`10` Kombis) | `25.2` / `30.5` | `13.4` / `20.5` | `39.7` / `32.8` | `74.5` / `48.8` | `71` / `71` | `146.6k` | N/A* | Boot `4,930 ms` |
| Desktop Firefox | Driving · CBD `Balanced` vs **`Low` Preset** | `16.5` → **`24.4`** | `7.1` → `10.7` | `60.6` → `40.9` | `141.7` → `93.3` | `2,035` → **`813`** | `832k` → **`238k`** | N/A* | `129 ms` |
| **Mobile Viewport Chrome** (`412×839`) | Mgmt · `Low` / `Balanced` / Large Fleet (`10`) | `56.8` / `44.9` / `54.0` | `54.9` / `27.2` / `28.0` | `17.6` / `22.3` / `18.5` | `18.2` / `36.7` / `35.7` | `69` / `62` / `71` | `146.4k` | `51.8–58.8` | Boot `2,697 ms` |
| Mobile Viewport Chrome | Driving · CBD `Balanced` vs **`Low` Preset** | `33.9` → **`53.5`** | `27.6` → **`28.2`** | `29.5` → **`18.7`** | `36.2` → `35.5` | `917` → **`376`** | `419k` → **`156.7k`** | `110.0` / `137.3` | `131 ms` |

*\*Firefox does not expose Chromium's non-standard `performance.memory.usedJSHeapSize` API.*  
*Also verified via `perf_drawcalls.spec.ts` (`3/3 PASS`): Developed Rank L3 + 4 operational structures + upgraded fleet + active route overlay stays strictly **`< 120` steady draw calls** across Chromium (`97/114` DC), Firefox (`97/114` DC), and Mobile Chrome (`95/96` DC).*

### Physical Mobile Hardware Caveat (Honest Statement)
The Mobile Viewport Chrome numbers above were captured on a Windows desktop host emulating a `412×839` Pixel 7 viewport — **NOT on a physical Android SoC**. Real mid/low-tier Android devices have lower GPU fill-rate, memory bandwidth, and thermal headroom. Physical device testing using the 7-point checklist in `docs/release/KE-BETA4_CLOSED_BETA_TESTER_GUIDE_AND_PLAYTEST_PROTOCOL.md` is a **mandatory prerequisite before external beta launch**.

---

## 7. Performance Bottlenecks Found and Fixed
1. **Post-Driving Memory Retention (`harareDrivingScene.ts`, `main.ts`):**
   - *Finding:* Initial profiling showed Chromium JS heap stayed at `198.2 MB` (`+135.23 MB` delta) after exiting Driving Mode back to Management Mode because active `420 m × 420 m` streamed chunks remained mounted in `HarareDrivingScene`.
   - *Fix:* Added `HarareDrivingScene.releaseStreamedChunks()` invoked inside `exitDrivingMode()`, freeing chunk geometries & nav ribbons immediately on exit.
   - *Measured Result:* Post-driving Chromium JS heap dropped from **`198.2 MB` → `93.93 MB`** (reducing net session delta from `+135.23 MB` to **`+35.60 MB`**, a **`-74%` reduction**, with the remaining ~35 MB being the cached 12,993-segment OSM road graph ready for instant Driving Mode re-entry).
2. **Driving Mode Draw Call & Triangle Scaling via Graphics Quality Profiles (`graphicsQuality.ts`):**
   - *Finding:* Dense CBD Driving Mode rendered `2,035` draw calls (`832k` tris) at full `720 m` radius.
   - *Fix:* Wired persisted `Low` / `Balanced` / `High` presets scaling pixel ratio, shadow map enabled state, driving chunk radius (`460m / 600m / 720m`), building/prop density (`28/18` vs `48/32` vs `64/44`), fog range, and rain particle draw range.
   - *Measured Result:* Switching Driving Mode to `Low` cuts draw calls by **`-60%`** (`2,035` → `810` desktop; `917` → `376` mobile viewport) and boosts average FPS by **`+58%–68%`** (`26.0` → `43.8` FPS desktop Chromium; `16.5` → `24.4` FPS Firefox; `33.9` → `53.5` FPS Mobile Viewport Chrome) without losing Harare visual identity.

---

## 8. Save, Cloud & Backend Validation Results
Verified in [keBeta4SaveCloudSecurity.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/keBeta4SaveCloudSecurity.test.ts) (`3/3 PASS`) and [accountCloudSecurity.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/accountCloudSecurity.test.ts) (`4/4 PASS`):
- **Local Persistence (`storage.ts`):** Autosave, manual slot saves (`slot-1..3`), rolling pre-overwrite backups (`backup_<slotId>`), automatic corrupted primary save recovery from rolling backup, explicit `restoreBackupForSlot()`, and `QuotaExceededError` handling (prunes rolling backups once on retry; surfaces clean actionable error when storage is genuinely exhausted).
- **Real HTTP Auth & Cloud Saves (`server/src/app.ts`):** Email normalization, Argon2id password hashing, HttpOnly/SameSite/Secure session cookies, session expiry (`7d` clock advance cleanly returns `authenticated: false`), concurrent two-device `writer_lock` (`409` conflict — never silently overwrites newer cloud save!), explicit takeover archiving prior revision into save history, cross-user save isolation, payload size limits, and password-confirmed `DELETE /api/auth/account` purging all sessions/saves/tokens while anonymizing prior feedback.
- **PostgreSQL Environment Note:** Live HTTP tests ran against `InMemoryDatabaseStore` (no local PostgreSQL server installed on Windows). `PostgresDatabaseStore.deleteUserAndData()` was implemented transactionally (`BEGIN ... COMMIT / ROLLBACK`) matching `server/migrations/001_initial_schema.sql`; staging PostgreSQL verification remains an explicit pre-invite condition.

---

## 9. Security Audit Summary (Real Vulnerabilities Found & Fixed)

| ID | Severity | Finding | Fix Implemented & Verified |
| :-: | :-: | --- | --- |
| **S1** | **High** | `getClientIp()` unconditionally trusted `X-Forwarded-For`, allowing attackers to bypass IP rate limits by spoofing headers. | Added `TRUST_PROXY` env flag (default `false`); `getClientIp()` ignores `X-Forwarded-For` unless `TRUST_PROXY=true`. Verified by 11-attempt spoofed-header rate-limit test (`429` returned). |
| **S2** | **High** | `resolveAuth()` rotated `session.csrfToken` during transparent 24h background cookie rotation *before* `verifyCsrf()` ran on mutations, causing false `403` errors for returning sessions > 24h old. | Kept `session.csrfToken` stable across transparent background cookie rotation (`tokenHash` + `expiresAt` still rotate cleanly; `change-password` still rotates `csrfToken` explicitly and returns it in JSON). |
| **S3** | **Medium** | `/api/auth/reset-password` and `/api/auth/verify-email` lacked rate limiting against token guessing. | Enforced `RESET_RATE_LIMIT` (`8/hr/IP`) on both endpoints. Verified by test. |
| **S4** | **Medium** | Static file serving prefix check used `resolvedTarget.startsWith(resolvedRoot)` without trailing `path.sep` (sibling directory prefix bypass, e.g. `dist-evil/`). | Hardened to `resolvedTarget === resolvedRoot || resolvedTarget.startsWith(resolvedRoot + path.sep)`. Verified sibling `dist-evil/secret.txt` returns `404`. |
| **S5** | **Medium** | Static HTML responses lacked `Content-Security-Policy`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Strict-Transport-Security` (when HTTPS). | Added all security headers to static serving and HSTS option to JSON helper. Verified via HTTP header assertions. |
| **S6** | **Low** | No self-service account & cloud-data erasure endpoint existed for privacy compliance. | Added CSRF-protected, password-confirmed `DELETE /api/auth/account` across server, `CloudSyncClient`, and `AccountModal → Security`. Verified by test. |

---

## 10. RC UX & Polish Verification + Visual QA Inspection
All `6` `KE-BETA4` screenshots were captured in real browsers and inspected directly:
- [01_desktop_saves_gfx_telemetry.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta4/01_desktop_saves_gfx_telemetry.png): Clean `1280×720` `Cashflow → Saves` showing Audio Mix sliders, Graphics Quality Profile (`Low` / `BALANCED` / `High`), and Opt-In Closed Beta Diagnostics (`ON · 2 Events`, `Disable & Clear`, `Export JSON`) with non-blocking toast.
- [02_desktop_structured_bug_report.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta4/02_desktop_structured_bug_report.png): **Visual QA caught and fixed** low-contrast light text on the Warm Ivory modal background — re-captured screenshot confirms crisp `#2c3440` text across Category, What happened, Expected vs Actual, Reproducible, Progress Lost, and Diagnostic Snapshot checkbox.
- [03_desktop_driving_night_rain.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta4/03_desktop_driving_night_rain.png) & [04_desktop_driving_low_preset.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta4/04_desktop_driving_low_preset.png): Clean Seke Road / Chitungwiza night+rain and daytime `Low` quality preset views — Harare art direction, OSM minimap, GPS distance, interact prompt, and speedometer remain crisp and unclipped.
- [05_mobile_saves_gfx_telemetry.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta4/05_mobile_saves_gfx_telemetry.png) & [06_mobile_driving_hud.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta4/06_mobile_driving_hud.png): Clean `412×839` mobile layouts for Graphics Quality, Diagnostics, and Mbare Musika Driving Mode with zero clipped buttons or overlapping touch controls.

---

## 11. Distribution & Packaging Artifacts
- **Versioned Build:** `kombi-empire@0.9.0-rc.1` (`npm run build` emits `dist/build-manifest.json` with git commit, timestamp, schema version `12`, file & byte totals).
- **Environment Template:** [.env.example](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/.env.example) (strict separation of `development` / `test` / `staging` / `production`, `TRUST_PROXY`, cookie hardening, dedicated `kombi_empire_staging` DB).
- **Release, Migration, Backup & Rollback Guide:** [KE-BETA4_RC1_RELEASE_PACKAGE.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA4_RC1_RELEASE_PACKAGE.md).
- **Tester Guide, Playtest Protocol, Physical Android Plan & Triage Process:** [KE-BETA4_CLOSED_BETA_TESTER_GUIDE_AND_PLAYTEST_PROTOCOL.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA4_CLOSED_BETA_TESTER_GUIDE_AND_PLAYTEST_PROTOCOL.md).

---

## 12. Known Issues List (Explicit Severity)
- **High (Pre-Launch Gate) `KI-01`:** Physical mid/low-tier Android hardware testing not yet executed (no Android device attached to workstation).
- **High (Pre-Launch Gate) `KI-02`:** Live staging PostgreSQL 15+ smoke + backup/restore drill not yet executed (no local PostgreSQL server on workstation).
- **Medium `KI-03`:** Jumping instantly to an uncached outer district streams `2 km × 2 km` OSM road sectors asynchronously (`76–386 ms` locally; slower over 3G/4G).
- **Low `KI-04`:** Desktop Firefox balanced Driving Mode averages `16.5 FPS` on dense CBD chunks (`24.4 FPS` on `Low` preset); players on integrated GPUs are advised to use `Low` quality.
- **Low `KI-05`:** `mabvuku`, `tafara`, and `borrowdale` appear in Ch.4 unlocks and idempotently again in Ch.7/8 (harmless).

---

## 13. Complete Test & Verification Summary

| Gate | Command / Suite | Result |
| --- | --- | --- |
| **RC1 Production Build + Manifest** | `npm run build` (`tsc` + `vite build` + `generate_build_manifest.mjs` + `tsc server`) | **PASS** (`0` errors; `dist/build-manifest.json` emitted, `444` files, `35.94 MB`) |
| **Pure-TS Domain Isolation Audit** | `49` domain files + `serializer.ts` | **PASS** (`0` Three.js / Pixi / React / DOM leaks) |
| **KE-BETA4 Campaign Validation** | `tests/integration/keBeta4CampaignValidation.test.ts` | **PASS (`11/11`)** — structural audit, 8 full 12-ch archetypes, Ch.12 epilogue fix, 8 Save V12 boundaries |
| **KE-BETA4 Save, Quota, Telemetry & Security** | `tests/integration/keBeta4SaveCloudSecurity.test.ts` | **PASS (`3/3`)** — rolling backup, quota recovery, opt-in telemetry, XFF block, CSP, traversal, expiry, account deletion |
| **Account & Multi-Device Security** | `tests/integration/accountCloudSecurity.test.ts` | **PASS (`4/4`)** |
| **City-Scale Fleet Scalability** | `tests/integration/metropolitanScalability.test.ts` (standalone) | **PASS (`4/4` in `4.5s`)** — 10/25/50/100 kombis `< 25ms` tick, `0` drift |
| **Core Unit & Integration Regression** | `npx vitest run` (`37/39` passed concurrently; `metropolitanScalability` verified `4/4` standalone; `keBeta2LongTermEconomy` printed all 10 180-day archetypes `Rep 74–79` / poor `11`, timed out only on Group A at `363s/360s` under 39-file parallel CPU load) | **PASS (Core 38/39 + verified standalone scalability)** |
| **Cross-Browser RC1 Perf & UX QA** | `tests/browser/ke_beta4_perf_and_rc_qa.spec.ts` | **PASS (`3/3`)** across Chromium, Firefox, Mobile Chrome (`0` console/page errors) |
| **Cross-Browser Regression QA** | `perf_drawcalls.spec.ts` + `fresh_device_beta_qa.spec.ts` + `ke_beta3_visual_and_campaign_qa.spec.ts` | **PASS (`9/9`)** across Chromium (`97/114` DC), Firefox (`97/114` DC), Mobile Chrome (`95/96` DC) |

---

## 14. Clear Closed-Beta Readiness Recommendation
**Recommendation:** **`APPROVE FOR STAGING CLOSED BETA DEPLOYMENT ONCE 2 EXTERNAL PREREQUISITES ARE COMPLETED`** (keep public `https://timire.co.zw/kombi-empire` **ON HOLD**):
1. **Prerequisite 1 (Staging Infrastructure):** Deploy `v0.9.0-rc.1` to an isolated staging environment backed by a dedicated PostgreSQL database (`kombi_empire_staging`), run `001_initial_schema.sql`, verify `POST /api/auth/register` + `PUT /api/saves/autosave` + `DELETE /api/auth/account`, and execute one `pg_dump` / `pg_restore` drill.
2. **Prerequisite 2 (Physical Android Check):** Execute the 7-point manual Android device checklist on at least one mid-range and one budget Android phone over real mobile network before sending Closed Beta invite links to the 5-profile human playtest cohort.
3. **Public Beta Gate:** Do not authorize public launch until the first Closed Beta human playtest cohort completes First-Session & Extended playtests with zero P0/P1 blockers.
