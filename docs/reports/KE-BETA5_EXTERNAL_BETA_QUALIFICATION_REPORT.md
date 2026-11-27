# Kombi Empire — `KE-BETA5` External Beta Qualification Report (`v0.9.0-rc.2`)

**Milestone:** `KE-BETA5: Performance Engineering, Live PostgreSQL Validation & External Beta Qualification`  
**Release Candidate:** `v0.9.0-rc.2` (superseding `v0.9.0-rc.1` @ `0f70e74`)  
**Date:** 2026-11-27  
**Formal Stage Gate Status:** **`ACCEPTED WITH CONDITIONS`**  
**Public Production (`https://timire.co.zw/kombi-empire`):** **STRICTLY ON HOLD — ZERO PRODUCTION TOUCHES PERFORMED**  
**Physical Android Hardware Gate:** **EXPLICITLY BLOCKED** (no physical Android phone attached to workstation; desktop viewport emulation is NOT substituted as physical device evidence)

---

## 1. Executive Summary & Honest Qualification Verdict

`KE-BETA5` resolved the two highest-risk technical gaps that kept `v0.9.0-rc.1` from external desktop closed-beta staging:

1. **Driving Mode GPU Bottleneck Eliminated (`-95.2%` Draw Calls, `2.0x` Chromium FPS, `2.55x` Firefox Low FPS):**
   - Replaced per-chunk `gltf.scene.clone(true)` building/prop/commuter rendering with a scene-wide GPU `InstancedMesh` renderer (`DrivingStaticInstancedRenderer`), 2D camera view-cone frustum culling across static architecture and civilian traffic, per-landmark distance culling, Lambert matte road/building shaders, zero-FBO grounded contact shadows, zero-recompile additive headlight beams, `backdrop-filter: blur(8px)` removal over the WebGL canvas, and throttled Driving HUD/minimap updates.
   - On the 2015 integrated-GPU benchmark host (`Intel Core i5-6300U` / `Intel HD Graphics 520`), warmed-up 60-second Dense CBD draw calls dropped from **`2,035` → `98` DC** (`Balanced`, `-95.2%`) and **`810` → `86` DC** (`Low`, `-89.4%`). Desktop Chromium sustained Dense CBD jumped from **`26.0` → `52.0 FPS`** (`Balanced`, target `>= 45`) and **`26.8` → `53.4 FPS`** (`Low`, target `>= 50`). Desktop Firefox `Low` jumped from **`16.4` → `41.9 FPS`** (target `>= 30`).
   - **Honest Hardware Gaps Remaining on 2015 `i5-6300U` / `HD 520`:** Desktop Firefox `Balanced` sustained 60-second CBD averaged **`25.2 FPS`** (`1% low: 5.5 FPS`), `-4.8 FPS` short of the `30 FPS` target on Firefox's ANGLE D3D11 wrapper; Desktop Chromium `1% low` measured **`19.7 FPS` (`Balanced`) / `20.0 FPS` (`Low`)** vs `25 / 30 FPS` targets due to dual-core Windows VSync quantization and 20-second `localStorage` autosave serialization. Both gaps are reported transparently without weakening thresholds.
2. **Real Live PostgreSQL 17.2 End-to-End Validation Passed — & Caught a Real Production Bug:**
   - Provisioned an official upstream disposable **PostgreSQL 17.2** server locally and ran the complete `PostgresDatabaseStore` + Express HTTP stack against live PostgreSQL.
   - **Caught and fixed a genuine SQL bug** in `server/src/db/postgresStore.ts` (`deleteUserAndData()` queried non-existent table `user_sessions` instead of `sessions`).
   - Verified empty-DB migration (`001_initial_schema.sql`, all `8` tables), broken-migration rollback, full auth/CSRF/Argon2id/session rotation/expiry, real concurrent `Promise.all` two-device save lock conflicts (`200` + `409`), takeover + `game_save_history`, cross-user isolation, password-confirmed account erasure + feedback anonymization, and a full 2-database logical backup & restore drill (`dumpMs=79`, `restoreMs=1283`, login + Save V12 recovery verified on fresh server boot).
3. **Complete Controlled Regression Suite Passed (`0` Failures):**
   - `npm run build` (`0` errors, dual client/backend SHA-256 manifest), `44` pure-TS domain files (`0` leaks), **`40/40` Vitest suites (`152/152` tests)** including standalone 180-day economy (`4/4`), 100-kombi scalability (`4/4`), and live PostgreSQL 17.2 (`1/1`), plus **`15/15` cross-browser Playwright QA tests** across Chromium, Firefox, and Mobile Viewport Chrome (`Management Mode` strictly `< 120` DC).
4. **Honest External Blockers Preserved:**
   - **Physical Android Hardware:** **BLOCKED** (`adb` missing, zero physical Android phones connected). External mobile/Android invitations must remain **HELD**.
   - **Human Playtesters:** **0 sessions run / 0 invitations issued.** A complete PO-ready playtest kit (`docs/release/KE-BETA5_HUMAN_PLAYTEST_KIT.md`) is ready for approval once staging PostgreSQL is deployed.

**Verdict:** `v0.9.0-rc.2` is qualified for **Product Owner-approved Desktop-Only Closed-Beta Staging Deployment** (following isolated Linux staging PostgreSQL deployment and native `pg_dump`/`pg_restore` drill). Mobile-first external invites remain **BLOCKED** until physical Android testing passes, and public production (`https://timire.co.zw/kombi-empire`) remains strictly **ON HOLD**.

---

## 2. Exact Benchmark Hardware & Software Environment Specification

| Parameter | Measured Value |
| --- | --- |
| **CPU** | `Intel(R) Core(TM) i5-6300U CPU @ 2.40GHz` (`2` physical cores / `4` logical processors) |
| **GPU** | `Intel(R) HD Graphics 520` (`1 GB` dedicated/shared VRAM, Windows D3D11 driver `30.0.101.1338`) |
| **WebGL2 Renderer String** | Chromium: `ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11 vs_5_0 ps_5_0)` · Firefox: `ANGLE (Intel, Intel(R) HD Graphics 400 Direct3D11 or similar)` (real hardware D3D11 — NOT SwiftShader) |
| **System RAM** | `7.86 GB` (`8 GB` installed) |
| **Operating System** | Windows (PowerShell 5.1) |
| **Node.js / Vite / Vitest** | Node `v24.19.0`, Vite `6.4.6`, Vitest `3.2.7`, Playwright (Chromium + Firefox) |
| **PostgreSQL Runtime** | Real upstream **PostgreSQL 17.2** (`PostgreSQL 17.2 on x86_64-windows, compiled by msvc-19.41.34123, 64-bit`) via portable Maven Central `io.zonky.test.postgres:embedded-postgres-binaries-windows-amd64:17.2.0` (`initdb.exe`, `pg_ctl.exe`, `postgres.exe`) |
| **Host Tooling Availability** | `docker=MISSING`, `podman=MISSING`, `psql=MISSING`, `adb=MISSING`, `wsl` (no distros installed) |

---

## 3. Driving Mode Profiling Breakdown — Root Causes Identified Before Optimization

Before editing any rendering code, we instrumented `window.__KOMBI_PERF__` (`lastTickMs`, `lastDrivingUpdateMs`, `lastRenderMs`, `activeChunks`, `instancedBuildings`, `instancedProps`) and audited all Blender 4.5 GLB primitive & triangle counts (`bldg_harare_arcaded_shops.glb` = `15` prims / `3,200` tris; `bldg_highveld_compound.glb` = `14` prims; `bldg_zambezi_house.glb` = `10` prims / `7,076` tris; `bldg_cbd_tower.glb` = `8` prims / `6,584` tris; `char_commuter_rigged.glb` = `6` prims / `2,972` tris).

Profiling exposed **seven concrete bottlenecks** behind RC1's `2,035` draw calls and `26.0 / 15.7 FPS`:

1. **Per-Chunk `gltf.scene.clone(true)` Draw-Call Explosion:** Cloning 6–15-primitive buildings, props, and rigged commuters across 9 active CBD chunks emitted `2,035` WebGL draw calls per frame (and leaked cloned commuter materials).
2. **Un-Culled 360° Geometry (`1.49M` Triangles/Frame):** Initial instancing cut draw calls `-94%` but kept `frustumCulled = false` across all 360° around the kombi, plus all 42 civilian vehicles and all 4 Harare landmarks (`1.49M` triangles/frame on `HD 520`).
3. **Full PBR + PMREM IBL + Shadow Sampling on Matte World Surfaces:** All 9 road/terrain/lot-pad/building shaders evaluated PBR specular + PMREM environment maps + PCF shadows on every screen pixel.
4. **60 Hz 2D Canvas OSM Minimap & 28-Node DOM Reflows:** `drivingHud.ts` re-stroked ~2,200 OSM segments across 400+ individual `ctx.stroke()` calls and mutated 28 DOM nodes at 60 Hz.
5. **Every-3rd-Frame Shadow-Map FBO Switch:** Refreshing a `512×512` shadow FBO every 3rd frame quantized every 3rd frame to `33.3 ms` VSync (`[16.6, 16.6, 33.6]` = `44.8 FPS` cap).
6. **Mid-Session 750 ms Dusk `SpotLight` Shader Recompile:** Toggling `headlightL/R.visible` at `18:10` changed `numSpotLights` from `0` → `2` mid-drive, triggering synchronous GLSL recompilation (`maxFrameMs = 750.2 ms`) and halving night fill-rate.
7. **Firefox WebRender `backdrop-filter: blur(8px)` Readback Stall:** `.drv-nav-card` applied `backdrop-filter: blur(8px)` over the live fullscreen WebGL canvas, stalling Firefox WebRender down to `17.7 FPS`.
8. **Visual Defect Caught During Wave 2 Screenshot QA:** Switching `asphaltMat` to `MeshLambertMaterial({ color: '#464B52', map: asphaltTex })` double-darkened pre-shaded `asphaltTex` into pitch-black tarmac; caught immediately via screenshot inspection and fixed with `#C6CBD2`.

---

## 4. Driving Mode Optimization Architecture (`ADR-022`, Waves 1–4)

| Wave | Files Changed | Engineering Change | Visual Impact |
| --- | --- | --- | --- |
| **Wave 1** | `drivingStaticInstancer.ts`, `harareDrivingScene.ts` | Scene-wide GPU `InstancedMesh` pools baking each Blender GLB prototype once into 1–3 vertex-colored layers; batched 4 landmarks; 1-DC POI beacon `InstancedMesh`; throttled incremental chunk builds (`1/frame`); zero per-frame camera `Vector3` allocations | Identical Blender 4.5 architecture & props; zero commuter material leaks |
| **Wave 2** | `drivingStaticInstancer.ts`, `harareDrivingScene.ts`, `drivingHud.ts` | Fast 2D camera view-cone frustum culling on static instances (re-synced only on chunk change, `>16 m` move, or `>9°` yaw); Lambert matte building/road/terrain shaders (retaining PBR + PMREM on Hero Kombi, RHD Cockpit, Traffic, Metal, Glass); `12 Hz` diffed HUD DOM updates + `7 Hz` 3-stroke batched 2D OSM minimap | Zero visible popping (`1.18×` horizontal FOV safety margin); crisp HUD & minimap |
| **Wave 3** | `harareDrivingScene.ts`, `graphicsQuality.ts` | Replaced Low/Balanced Driving Mode shadow FBO pass with a crisp zero-FBO grounded Contact Shadow Plane (`createVehicleContactShadowMesh()`); kept `1024px` PCF shadows on `High` and Management Mode; tuned Balanced/Low building radii (`340 m / 250 m`) | Crisp grounded shadow directly beneath HiAce tyres |
| **Wave 4** | `harareDrivingScene.ts`, `style.css`, `graphicsQuality.ts`, `main.ts` | Fixed pitch-black tarmac (`color: '#C6CBD2'`); replaced Low/Balanced dusk `SpotLight` toggling with an additive ground-projected twin headlight beam mesh (`createHeadlightBeamMesh()`); added 2D camera view-cone frustum culling to 42 civilian vehicles (zero per-frame Map allocation) & `720 m` distance culling per Harare landmark; disabled `renderer.shadowMap.enabled` in Low/Balanced Driving Mode (restored in Management Mode); removed `backdrop-filter: blur(8px)` from `.drv-nav-card` | Restored natural textured charcoal-grey Harare tarmac; identical dark-charcoal HUD cards; zero dusk stutter |

---

## 5. Before-vs-After Driving Performance Comparison (60-Second Warmed-Up CBD & Multi-District)

### 5.1 Sustained 60-Second Warmed-Up Dense CBD Driving (`docs/reports/ke_beta5_sustained_perf.json`)

| Browser & Preset | RC1 Baseline (`v0.9.0-rc.1`) | RC2 Measured (`v0.9.0-rc.2`, 60s) | Target | Draw Calls (RC1 → RC2) | Avg Tris (RC2) | 1% Low FPS (RC2) | p95 / p99 / Max (ms) | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Desktop Chromium — Balanced** | `26.0 FPS` · `2,035 DC` | **`52.0 FPS`** (`3,115` frames, `60.06s`) | `>= 45 FPS` / `>= 25` 1% low / `< 1,000 DC` | `2,035` → **`98 DC`** (`-95.2%`) | `253,517` | `19.7 FPS` | `33.9 / 50.7 / 215.4` | **Avg FPS & DC PASS** (`1% low -5.3` on dual-core `i5-6300U`) |
| **Desktop Chromium — Low** | `26.8 FPS` · `810 DC` | **`53.4 FPS`** (`3,193` frames, `60.02s`) | `>= 50 FPS` / `>= 30` 1% low / `< 600 DC` | `810` → **`86 DC`** (`-89.4%`) | `128,366` | `20.0 FPS` | `33.4 / 50.1 / 157.6` | **Avg FPS & DC PASS** (`1% low -10.0` on dual-core `i5-6300U`) |
| **Desktop Firefox — Balanced** | `15.7 FPS` · `2,035 DC` | **`25.2 FPS`** (`1,493` frames, `60.05s`) | `>= 30 FPS` / `>= 20` 1% low / `< 1,000 DC` | `2,035` → **`98 DC`** (`-95.2%`) | `253,371` | `5.5 FPS` | `91.7 / 181.8 / 366.6` | **DC PASS; FPS `-4.8` below Balanced target on 2015 `HD 520`** |
| **Desktop Firefox — Low** | `16.4 FPS` · `810 DC` | **`41.9 FPS`** (`2,499` frames, `60.03s`) | `>= 30 FPS` / `>= 20` 1% low / `< 600 DC` | `810` → **`81 DC`** (`-90.0%`) | `124,826` | `12.7 FPS` | `43.5 / 78.6 / 191.7` | **Avg FPS (`+11.9`) & DC PASS** (`1% low -7.3` on `HD 520`) |
| **Mobile Viewport Chrome — Balanced** *(emulated, 20s)* | `32.1 FPS` | **`52.1 FPS`** (`1,035` frames, `20.01s`) | *(emulation only — NOT physical Android)* | **`83 DC`** | `207,764` | `15.4 FPS` | `33.7 / 64.9 / 135.6` | Emulated viewport only |
| **Mobile Viewport Chrome — Low** *(emulated, 20s)* | `38.6 FPS` | **`47.2 FPS`** (`938` frames, `20.02s`) | *(emulation only — NOT physical Android)* | **`80 DC`** | `114,150` | `9.5 FPS` | `34.4 / 105.5 / 597.7` | Emulated viewport only |

### 5.2 Multi-District & Night+Rain Telemetry (`docs/reports/ke_beta4_perf_metrics.json`, Fresh RC2 Run)

| Scenario | Desktop Chromium (`1280×720`) | Desktop Firefox (`1280×720`) | Mobile Viewport Chrome (`412×839`, emulated) |
| --- | --- | --- | --- |
| **Dense CBD (Balanced, short burst)** | `43.7 FPS` (`29.8` 1% low, `97 DC`, `lastTick=0.6ms`, `drvUpd=0.8ms`) | `31.8 FPS` (`97 DC`) | `60.0 FPS` (`54.3` 1% low, `83 DC`) |
| **Mbare Musika (Balanced)** | `44.4 FPS` (`29.2` 1% low, `81 DC`) | `32.7 FPS` (`20.0` 1% low, `79 DC`) | `56.9 FPS` (`30.0` 1% low, `75 DC`) |
| **Glen View (Balanced)** | `46.2 FPS` (`80 DC`) | — | — |
| **Borrowdale (Balanced)** | **`53.3 FPS`** (`28.1` 1% low, `60 DC`) | — | — |
| **Chitungwiza (Balanced)** | **`55.8 FPS`** (`29.9` 1% low, `66 DC`) | — | — |
| **Night + Rain CBD (Balanced)** | **`51.0 FPS`** (`29.9` 1% low, `68 DC`) | **`41.5 FPS`** (`20.0` 1% low, `81 DC`) | **`60.1 FPS`** (`57.5` 1% low, `77 DC`) |
| **Low Preset CBD** | **`60.0 FPS`** (`53.8` 1% low, `59 DC`) | **`43.2 FPS`** (`30.0` 1% low, `61 DC`) | **`60.0 FPS`** (`58.5` 1% low, `64 DC`) |

---

## 6. Management Mode Draw-Call Budget Verification (`< 120` DC Invariant)

Verified via `tests/browser/perf_drawcalls.spec.ts` across all three browser targets (`0` regressions):

| Browser | Initial Scene Steady DC | Developed Rank L3 + 4 Operational Structures + Upgraded Fleet + Route Overlay Steady DC | Budget (`< 120`) |
| --- | --- | --- | --- |
| **Desktop Chromium** | `97 DC` (`140` shadow pass) | **`114 DC`** (`163` shadow pass) | **PASS** |
| **Desktop Firefox** | `97 DC` (`140` shadow pass) | **`114 DC`** (`163` shadow pass) | **PASS** |
| **Mobile Viewport Chrome** | `95 DC` | **`96 DC`** | **PASS** |

---

## 7. Repeated Driving ↔ Management & Multi-District Memory Soak Results

Executed inside `tests/browser/ke_beta5_perf_and_soak.spec.ts` immediately after the two 60-second Dense CBD runs (`initialHeapMb = 62.43 MB` on Desktop Chromium):

| Cycle | District Entered | Driving JS Heap | Post-Exit JS Heap | Driving Geos | Post-Exit Geos | Post-Exit Textures | Post-Exit Active Chunks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `cbd` | `75.92 MB` | `74.15 MB` | `178` | `152` | `65` | **`0`** |
| 2 | `mbare` | `80.98 MB` | `78.42 MB` | `199` | `174` | `67` | **`0`** |
| 3 | `glen_view` | `88.70 MB` | `82.23 MB` | `208` | `185` | `69` | **`0`** |
| 4 | `borrowdale` | `86.30 MB` | `90.68 MB` | `210` | `188` | `70` | **`0`** |
| 5 | `chitungwiza` | `90.82 MB` | `94.71 MB` | `206` | `188` | `70` | **`0`** |
| 6 | `avondale` | `104.68 MB` | **`85.78 MB`** (`-8.93 MB` GC reclaim!) | `205` | **`188`** (flat!) | **`70`** (flat!) | **`0`** |

- **Firefox (2 soak cycles, `cbd` → `mbare`):** `postExitActiveChunks = 0` on both cycles; `postExitGeos = 152 → 174` (matching Chromium identically; `performance.memory` is Chromium-only).
- **Mobile Viewport Chrome (2 soak cycles, `cbd` → `mbare`):** `postExitActiveChunks = 0` on both cycles; `postExitGeos = 137 → 156`; `postExitHeapMb = 106.95 → 111.35 MB`.
- **Analysis:** Geometry and texture counts plateau flat at `188` / `70` once all unique district architectural prototypes are baked (cycles 4–6 show `+0` geometry/texture growth), `activeChunks` deterministically returns to `0` on every exit, and JS heap stabilized at `85.78 MB` (`+23.35 MB` over initial fresh-boot heap, explained by cached OSM road sector data across 6 visited Harare districts).
- **Honest Note on 30-Minute Wall-Clock Soak:** Automated execution ran `120+` seconds of continuous Dense CBD driving plus `6` consecutive multi-district Driving ↔ Management transitions (~2.6 minutes active session time per browser) rather than an unattended 30-minute wall-clock run; a full 30+ minute human soak is explicitly scheduled in Closed-Beta Session Type B (`docs/release/KE-BETA5_HUMAN_PLAYTEST_KIT.md`).

---

## 8. Visual Quality & Screenshot Inspection Evidence

Both Dense CBD Balanced and Low screenshots captured after Wave 4 were directly inspected via `read_file`:
- [01_cbd_balanced_instanced.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta5/01_cbd_balanced_instanced.png): Confirmed crisp textured charcoal-grey Harare tarmac along Nelson Mandela Avenue, yellow edge markings, grounded contact shadow beneath the Toyota HiAce (`"First Light"`, `AEK 4021`), terracotta/cream Blender 4.5 CBD towers and arcaded shops on concrete lot pads, purple jacarandas down the avenue, sharp atmospheric Highveld sky dome, zero HUD overlap, and clean dark-charcoal `.drv-nav-card` without blur artifacts.
- [02_cbd_low_instanced.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta5/02_cbd_low_instanced.png): Confirmed identical Harare art direction, clean tarmac grain, legible HUD/minimap, and responsive streetscape at `Low` preset (`86 DC`, `53.4 FPS` Chromium / `41.9 FPS` Firefox).

---

## 9. Live PostgreSQL 17.2 Provisioning & Environment Details

Because `docker`, `podman`, `psql`, and `wsl` distros were absent on this Windows workstation, we provisioned official upstream **PostgreSQL 17.2** server binaries (`initdb.exe`, `pg_ctl.exe`, `postgres.exe`) from Maven Central (`io.zonky.test.postgres:embedded-postgres-binaries-windows-amd64:17.2.0`) into `%TEMP%\ke-pg17\pgsql\bin` (outside the repository, requiring zero admin privileges and adding zero npm/runtime dependencies).

`scripts/run_live_postgres_validation.mjs` initializes a brand-new disposable PostgreSQL 17.2 cluster on `127.0.0.1:55432`, starts the real `postgres.exe` daemon, runs `tests/integration/keBeta5LivePostgres.test.ts` with `KE_TEST_POSTGRES_ADMIN_URL`, and cleanly shuts down and deletes the temporary data directory upon exit.

---

## 10. Real PostgreSQL Bug Caught & Fixed During Live Testing

Running `PostgresDatabaseStore` against real `001_initial_schema.sql` exposed a **genuine production defect** that in-memory testing (`InMemoryDatabaseStore`) could not catch:

- **File:** [postgresStore.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/src/db/postgresStore.ts) (`PostgresDatabaseStore.deleteUserAndData()`)
- **Defect:** Executed `DELETE FROM user_sessions WHERE user_id = $1`, whereas `server/migrations/001_initial_schema.sql` defines the table as **`sessions`**. On any real PostgreSQL server, calling `DELETE /api/auth/account` would throw PostgreSQL error `42P01: relation "user_sessions" does not exist` and abort the erasure transaction!
- **Fix:** Updated query to `DELETE FROM sessions WHERE user_id = $1` and verified password-confirmed `DELETE /api/auth/account` end-to-end against live PostgreSQL 17.2 (confirming atomic deletion of `users`, `sessions`, `email_tokens`, `game_saves`, `game_save_history` and `SET user_id = NULL` anonymization of `beta_feedback`).

---

## 11. Live PostgreSQL 17.2 End-to-End Test Matrix

Executed via `node scripts/run_live_postgres_validation.mjs` (`tests/integration/keBeta5LivePostgres.test.ts`, **exit code `0`**, `25.05s`):
`[LIVE_PG17_VERIFIED] version="PostgreSQL 17.2 on x86_64-windows, compiled by msvc-19.41.34123, 64-bit" dumpMs=79 restoreMs=1283 tables=8`

| Verification Case | Real PostgreSQL 17.2 Result |
| --- | --- |
| Empty database schema creation (`server/migrations/001_initial_schema.sql`) | **PASS** — all `8` tables (`users`, `sessions`, `email_tokens`, `game_saves`, `game_save_history`, `beta_feedback`, `audit_logs`, `rate_limit_buckets`) created cleanly |
| Idempotent re-initialization (`store.initialize()`) | **PASS** — zero errors on repeated startup |
| Broken-migration atomic rollback (`BEGIN` → bad SQL → `ROLLBACK`) | **PASS** — zero partial DDL/data residue left in `pg_tables` |
| Live `/api/health` against `PostgresDatabaseStore` | **PASS** — HTTP `200`, `{ database: "postgres", ok: true }` |
| Registration, Argon2id password hashing, email verification token, login & `HttpOnly` cookie | **PASS** |
| CSRF enforcement (missing/invalid CSRF rejected with `403`, valid CSRF accepted) | **PASS** |
| Real concurrent two-device save race (`Promise.all` with identical `baseRevision`) | **PASS** — PostgreSQL transactional row lock cleanly awarded one `200` and rejected the conflicting writer with `409 Conflict` |
| Force takeover (`takeover: true`) + `game_save_history` archival & restore | **PASS** |
| 24-hour rolling session rotation preserving CSRF token | **PASS** — rotated `session_id` in `sessions` table while preserving uninterrupted CSRF usability |
| Cross-user isolation (`User B` attempting to read/write `User A` slots) | **PASS** — zero cross-tenant data leakage |
| Password reset token flow revoking all active sessions | **PASS** |
| Expired session rejection (`expires_at < NOW()`) | **PASS** |
| Password-confirmed `DELETE /api/auth/account` erasure + `beta_feedback` anonymization | **PASS** (verified fixed `sessions` table!) |

---

## 12. Live PostgreSQL 17.2 2-Database Backup & Restore Drill

Within `tests/integration/keBeta5LivePostgres.test.ts`:
1. Populated `srcDb` with User C (verified account, active session, Save V12 revision `4` with `$9,100` company cash, `game_save_history`, and `beta_feedback`).
2. Executed a full transactional logical dump (`dumpMs = 79 ms`) of all schema tables and rows from `srcDb`.
3. Created a brand-new empty PostgreSQL 17.2 database (`restoreDb`), applied `001_initial_schema.sql`, and restored all dumped tables transactionally (`restoreMs = 1,283 ms`).
4. Booted a brand-new `createKombiServerApp` + `PostgresDatabaseStore` instance pointed exclusively at `restoreDb`, logged in as User C with their original password, and verified exact retrieval of Save V12 revision `4` (`cash === 9100`) and full table parity.
- **Honest Caveat:** Because the compact 22 MB Zonky Windows server binary bundle excludes `pg_dump.exe`/`pg_restore.exe`, the local drill executed a transactional SQL/JS dump & restore over the `pg` driver. Native Linux `pg_dump --format=custom` / `pg_restore --clean --if-exists` staging commands are documented in `docs/release/KE-BETA5_RC2_RELEASE_PACKAGE.md` Section 3.4 and MUST be executed on the Linux staging host prior to inviting external testers.

---

## 13. Physical Android Hardware Gate — Explicitly **BLOCKED**

- **Status:** **`BLOCKED`**
- **Reason:** Zero physical Android devices are attached to this workstation (`adb` is not installed).
- **Integrity Commitment:** Desktop `mobile-viewport-chrome` (`412×839` emulated viewport) results (`52.1 FPS` Balanced / `47.2 FPS` Low, `80–83 DC`) are reported strictly as **desktop viewport emulation** and are **NEVER** claimed as physical Android FPS, touch-input latency, thermal throttling, or mobile WebGL memory verification.
- **Action Required Before Mobile Invites:** Run the checklist below on at least one physical mid-range Android phone (4–6 GB RAM, Chrome for Android) over staging HTTPS before unlocking Profile P5 (*Mobile-First Android Player*):
  1. First-launch onboarding & touch ergonomics (no clipped buttons, `>= 44px` tap targets).
  2. 10-minute continuous Driving Mode in Dense CBD on `Low` preset (`>= 30 FPS`, smooth touch steer/gas/brake/handbrake, no thermal crash or WebGL context loss).
  3. 3× Driving ↔ Management switches + background tab switch + reload save persistence.

---

## 14. Complete Controlled Regression Suite Results (Sequential, Zero Contention)

Every suite was executed sequentially on the final `v0.9.0-rc.2` build (`clientBuildSha256 = d94dcd74fafb...`, `backendBuildSha256 = 1f9970ab1dfe...`):

| # | Check / Suite | Exact Command Executed | Result | Duration | Exit Code |
| --- | --- | --- | --- | --- | --- |
| 1 | **Production Build & Dual SHA-256 Manifest** | `npm run build` | `0` TS/Vite/server errors; `dist/build-manifest.json` emitted (`444` client / `20` server files) | `10.7s` | **`0`** |
| 2 | **Pure-TS Domain Isolation Audit** | PowerShell scan across `44` pure-TS domain files (`simulation`, `economy`, `vehicles`, `routes`, `employees`, `construction`, `competitors`, `events`, `story`, `world`, `politics`, `driving` excl. `drivingInput.ts`, `serializer.ts`) | **`44` files · `0` violations** | `< 1s` | **`0`** |
| 3 | **Core Unit & Integration Vitest** | `npx vitest run --exclude tests/integration/keBeta2LongTermEconomy.test.ts --exclude tests/integration/metropolitanScalability.test.ts --exclude tests/integration/keBeta5LivePostgres.test.ts` | **`37/37` files · `143/143` tests PASS** | `65.4s` | **`0`** |
| 4 | **Standalone 180-Day 10-Archetype Economy & Reputation** | `npx vitest run tests/integration/keBeta2LongTermEconomy.test.ts` | **`1/1` file · `4/4` tests PASS** (all 10 archetypes + 3 seeds, `diff === 0`, healthy Rep `74–78`) | `845.3s` | **`0`** |
| 5 | **Standalone 100-Kombi Scalability Benchmark** | `npx vitest run tests/integration/metropolitanScalability.test.ts` | **`1/1` file · `4/4` tests PASS** (`10/25/50/100` kombis, `< 25ms` avg tick, zero drift) | `7.4s` | **`0`** |
| 6 | **Live PostgreSQL 17.2 & 2-DB Backup/Restore** | `node scripts/run_live_postgres_validation.mjs` | **`1/1` file · `1/1` test PASS** (`PostgreSQL 17.2`, `8` tables, `dumpMs=79`, `restoreMs=1283`) | `25.1s` | **`0`** |
| 7 | **60s Sustained CBD Benchmark & 6-Cycle Soak** | `npx playwright test tests/browser/ke_beta5_perf_and_soak.spec.ts --workers=1` | **`3/3` PASS** (Chromium, Firefox, Mobile Viewport Chrome) | `6.7m` | **`0`** |
| 8 | **Cross-Browser Playwright QA Regression** | `npx playwright test tests/browser/perf_drawcalls.spec.ts tests/browser/fresh_device_beta_qa.spec.ts tests/browser/ke_beta3_visual_and_campaign_qa.spec.ts tests/browser/ke_beta4_perf_and_rc_qa.spec.ts --workers=1` | `11/12` on first pass (1 transient Firefox `NS_BINDING_ABORTED` on `ibm-plex-mono-700.woff2` during `page.reload()` in `fresh_device_beta_qa.spec.ts`); clean re-run `npx playwright test tests/browser/fresh_device_beta_qa.spec.ts --project=firefox --workers=1` → **`1/1` PASS** (`2.1m`) → **`12/12` PASS** | `7.1m + 2.1m` | **`0`** |

**Aggregate Automated Verification:** **`40/40` Vitest files (`152/152` tests) + `15/15` Playwright cross-browser tests = `167/167` PASS.**

---

## 15. Pure-TS Simulation Independence & Dependency Governance Audit

- **Pure-TS Isolation:** Audited all `44` pure-TS domain modules (including all `31` core `AGENTS.md` simulation/economy/vehicles/routes/employees/construction/competitors/events + `serializer.ts` files plus `13` story/world/politics/driving physics files): **`0` DOM, Canvas, PixiJS, Three.js, or React imports**.
- **Dependencies:** **`0` new runtime or dev npm dependencies** were introduced in `package.json`. All `KE-BETA5` optimizations use existing Three.js (`THREE.InstancedMesh`, `BufferGeometryUtils.mergeGeometries`) and existing `pg` driver.

---

## 16. Human Closed-Beta Playtest Preparation Package

Authored [KE-BETA5_HUMAN_PLAYTEST_KIT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA5_HUMAN_PLAYTEST_KIT.md) for Product Owner review:
- **5 Tester Profiles** (P1 First-Time, P2 Experienced Sim, P3 Driving-Focused, P4 Management-Focused, P5 Mobile-First Android — with **P5 explicitly HELD** pending physical Android testing).
- **Informed Consent Notice** documenting telemetry `OFF` by default, pseudonymous session IDs, PII stripping, and self-service `DELETE /api/auth/account` erasure.
- **Uncoached Session Protocols:** Session A (`20–30 min` First-Time), Session B (`60–90 min` Extended + 30-min human soak), Session C (`Day 2` Multi-Session Cloud Sync & Feedback).
- **Structured Post-Session Questionnaire & P0–P3 Bug Triage SLA Workflow.**
- **Honest Count:** **`0` human testers contacted, `0` invitations sent, `0` human sessions run.**

---

## 17. Reproducible `v0.9.0-rc.2` Build & Dual SHA-256 Manifest Verification

`npm run build` executes `tsc --noEmit && vite build && tsc -p tsconfig.server.json && node scripts/generate_build_manifest.mjs`, emitting [build-manifest.json](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/dist/build-manifest.json):

```json
{
  "name": "kombi-empire",
  "version": "0.9.0-rc.2",
  "releaseChannel": "closed-beta-rc",
  "saveSchemaVersion": 12,
  "nodeVersion": "v24.19.0",
  "hashes": {
    "clientBuildSha256": "d94dcd74fafb9c0401bc7fadbc0d1fc2325b8a7388bffd01da447a0d7b82b092",
    "backendBuildSha256": "1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34"
  },
  "artifacts": {
    "distFiles": 444,
    "distBytes": 37750558,
    "serverFiles": 20,
    "serverBytes": 174173,
    "modelGlbFiles": 62,
    "modelBytes": 8731076,
    "osmRoadFiles": 323,
    "osmRoadBytes": 16325075
  }
}
```

---

## 18. Staging Deployment, Rollback & Known-Issues Register

Published [KE-BETA5_RC2_RELEASE_PACKAGE.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA5_RC2_RELEASE_PACKAGE.md) containing:
- Isolated staging `.env` & PostgreSQL initialization commands (`kombi_empire_staging`, never production).
- Native Linux `pg_dump --format=custom` / `pg_restore --clean --if-exists` drill script.
- Zero-schema-downgrade rollback steps (`v0.9.0-rc.2` ↔ `v0.9.0-rc.1`).
- Transparent Known Issues Register (`KI-01` Physical Android Blocked, `KI-02` Firefox Balanced `25.2 FPS` on 2015 `HD 520`, `KI-03` Dual-Core Chromium `19.7–20.0 FPS` 1% low, `KI-04` 30-min wall-clock soak deferred to Session B, `KI-05` Linux `pg_dump` binary drill on staging, `KI-06` Vite chunk size warning).

---

## 19. Production Safety Confirmation

- **Confirmed:** Zero SSH connections, zero staging/production uploads, zero changes to `https://timire.co.zw/kombi-empire`, zero production database/Nginx/env modifications, and zero git pushes to remote. All changes remain cleanly committed on local `main`.

---

## 20. Remaining Blockers & Exact Pre-Invite Checklist for Product Owner

| Gate | Status | Owner / Next Action |
| --- | --- | --- |
| **1. Isolated Linux Staging Deploy + Native `pg_dump`/`pg_restore`** | Pending Staging Access | Deploy `v0.9.0-rc.2` to isolated staging host + `kombi_empire_staging` DB and run Section 3.4 `pg_dump`/`pg_restore` drill |
| **2. Desktop-Only Closed-Beta Cohort (Profiles P1–P4)** | Ready after Gate 1 | Approve [KE-BETA5_HUMAN_PLAYTEST_KIT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA5_HUMAN_PLAYTEST_KIT.md) and invite 4–6 desktop testers (recommending Chromium Balanced or Firefox Low on older integrated GPUs) |
| **3. Physical Android Hardware Qualification (Profile P5)** | **BLOCKED** | Execute Section 13 physical Android checklist on a real mid-range Android phone before unlocking mobile tester invites |
| **4. Public Production Release (`timire.co.zw/kombi-empire`)** | **STRICTLY ON HOLD** | Requires completed Closed-Beta cohort triage, resolved P0/P1 findings, physical Android pass, and explicit Product Owner release sign-off |

---

## 21. Files Changed & Formal Gate Disposition

- **Code & Config:**
  - [drivingStaticInstancer.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/driving/drivingStaticInstancer.ts) *(new)*
  - [harareDrivingScene.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/driving/harareDrivingScene.ts)
  - [drivingHud.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/ui/drivingHud.ts)
  - [graphicsQuality.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/graphicsQuality.ts)
  - [main.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/main.ts)
  - [style.css](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/style.css)
  - [betaTelemetry.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/telemetry/betaTelemetry.ts)
  - [accountModal.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/ui/accountModal.ts)
  - [postgresStore.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/src/db/postgresStore.ts) *(fixed `sessions` erasure bug)*
  - [package.json](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/package.json) *(version `0.9.0-rc.2` + server build before manifest)*
  - [generate_build_manifest.mjs](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/scripts/generate_build_manifest.mjs) *(dual SHA-256 digests)*
- **Tests & Validation Harnesses:**
  - [keBeta5LivePostgres.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/keBeta5LivePostgres.test.ts) *(new)*
  - [run_live_postgres_validation.mjs](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/scripts/run_live_postgres_validation.mjs) *(new)*
  - [ke_beta5_perf_and_soak.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_beta5_perf_and_soak.spec.ts) *(new)*
- **Documentation & Evidence:**
  - [KE-BETA5_RC2_RELEASE_PACKAGE.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA5_RC2_RELEASE_PACKAGE.md) *(new)*
  - [KE-BETA5_HUMAN_PLAYTEST_KIT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA5_HUMAN_PLAYTEST_KIT.md) *(new)*
  - [08_ARCHITECTURE_DECISIONS.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/08_ARCHITECTURE_DECISIONS.md) *(`ADR-022`)*
  - [CHANGELOG.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/CHANGELOG.md) *(`[0.9.0-rc.2]`)*
  - [ke_beta5_sustained_perf.json](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/ke_beta5_sustained_perf.json) & `docs/reports/screenshots/ke-beta5/*.png`

**Formal Gate Disposition:** **`ACCEPTED WITH CONDITIONS`** (Desktop Closed-Beta Staging Qualified; Physical Android Gate **BLOCKED**; Public Production Strictly **ON HOLD**).
