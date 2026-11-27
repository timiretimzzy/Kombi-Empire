# Kombi Empire — Release Candidate `v0.9.0-rc.2` Release & Staging Deployment Package (`KE-BETA5`)

**Release Tag / Version:** `v0.9.0-rc.2` (`0.9.0-rc.2`, channel: `closed-beta-rc`)  
**Supersedes:** `v0.9.0-rc.1` (`0f70e74`)  
**Save Schema Version:** `V12` (`SAVE_SCHEMA_VERSION = 12`, backward compatible with `V1`–`V11`)  
**Deployment Status:** **STAGING-READY (DESKTOP CLOSED BETA ONLY) · PUBLIC PRODUCTION (`https://timire.co.zw/kombi-empire`) STRICTLY ON HOLD**  
**Physical Android Gate:** **BLOCKED** — external mobile/Android tester invitations must NOT be issued until physical Android device testing is completed on real hardware.

---

## 1. What Changed in `v0.9.0-rc.2` (vs `v0.9.0-rc.1`)

1. **Driving Mode GPU Instancing, Frustum Culling & Renderer Overhaul (`ADR-022`):**
   - Added scene-wide GPU `InstancedMesh` renderer (`src/game/rendering/three/driving/drivingStaticInstancer.ts`) baking each Blender 4.5 static GLB prototype once into 1–3 vertex-colored layers and instancing all buildings, props, traffic lights, POI structures, and commuters with 2D camera view-cone frustum culling and zero material cloning leaks.
   - Added 2D camera frustum culling to the 7-class civilian traffic pool, 720 m distance culling per Harare landmark, and collapsed ~40 individual POI ground beacon meshes into 1 `InstancedMesh`.
   - Switched matte roads, sidewalks, lot pads, buildings, and Highveld terrain to `MeshLambertMaterial` (retaining PBR + PMREM IBL on the Hero Kombi, RHD Cockpit, civilian vehicles, metal, and glass), restored authentic charcoal-grey Harare tarmac (`#C6CBD2`), replaced Low/Balanced Driving Mode dynamic shadow FBO passes with a zero-FBO grounded contact shadow plane, replaced Low/Balanced night `SpotLight` toggling with an additive ground-projected headlight beam mesh (eliminating 750 ms dusk shader recompiles), and removed `backdrop-filter: blur(8px)` from `.drv-nav-card` over the WebGL canvas.
   - Throttled Driving HUD DOM updates to `12 Hz` with state-signature diffing and batched the 2D OSM minimap into `3` `ctx.stroke()` passes at `7 Hz`.
   - **Measured 60-second Dense CBD improvement (`Intel Core i5-6300U` / `Intel HD Graphics 520`):**
     - Desktop Chromium Balanced: `26.0` → **`52.0 FPS`** (`2,035` → **`98` draw calls**, `-95.2%`)
     - Desktop Chromium Low: `26.8` → **`53.4 FPS`** (`810` → **`86` draw calls**, `-89.4%`)
     - Desktop Firefox Balanced: `15.7` → **`25.2 FPS`** (`98` draw calls; `-4.8 FPS` below 30 FPS target on 2015 `HD 520`)
     - Desktop Firefox Low: `16.4` → **`41.9 FPS`** (`81` draw calls; `+11.9 FPS` above 30 FPS target)
2. **Real PostgreSQL 17.2 Live Validation & Erasure Table Bug Fix (`server/src/db/postgresStore.ts`):**
   - **Caught and fixed a genuine PostgreSQL production bug** in `PostgresDatabaseStore.deleteUserAndData()`: it previously queried `DELETE FROM user_sessions WHERE user_id = $1`, which failed against the actual `001_initial_schema.sql` table name (`sessions`). Fixed to `DELETE FROM sessions WHERE user_id = $1` and verified end-to-end against live **PostgreSQL 17.2**.
   - Added live PostgreSQL integration & 2-database backup/restore verification harness (`tests/integration/keBeta5LivePostgres.test.ts` and `scripts/run_live_postgres_validation.mjs`).
3. **Reproducible Build Manifest with Client & Backend SHA-256 Digests (`scripts/generate_build_manifest.mjs`, `package.json`):**
   - `npm run build` now compiles both the Vite client (`dist/`) and Node/Express backend (`dist-server/`) before emitting `dist/build-manifest.json` with deterministic `clientBuildSha256` and `backendBuildSha256` hashes.

---

## 2. Reproducible Build & Artifact Integrity Verification

Run on any clean Linux staging/CI host with Node `>= 20` (verified on Node `v24.19.0`):

```bash
npm ci
npm run build
cat dist/build-manifest.json
```

Expected `dist/build-manifest.json` fields:
- `"version": "0.9.0-rc.2"`
- `"releaseChannel": "closed-beta-rc"`
- `"saveSchemaVersion": 12`
- `"hashes.clientBuildSha256"` (64-char SHA-256 over all deterministic client files in `dist/`, excluding `build-manifest.json`)
- `"hashes.backendBuildSha256"` (64-char SHA-256 over all compiled backend `.js`/`.d.ts`/`.map` files in `dist-server/`)
- `"artifacts"`: `distFiles: 444`, `serverFiles: 20`, `modelGlbFiles: 62`, `osmRoadFiles: 323`

**Verified RC2 Local Build Hashes (`v0.9.0-rc.2`):**
- `clientBuildSha256`: `d94dcd74fafb9c0401bc7fadbc0d1fc2325b8a7388bffd01da447a0d7b82b092`
- `backendBuildSha256`: `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34`

---

## 3. Staging Server & Isolated PostgreSQL Deployment Procedure (When Authorized)

> **CRITICAL:** Staging MUST use a dedicated database (`kombi_empire_staging`) and dedicated credentials — NEVER point staging at production databases or deploy to `https://timire.co.zw/kombi-empire` without explicit Product Owner authorization.

### 3.1 Environment Configuration
Copy `.env.example` to `/etc/kombi-empire-staging/.env` (`chmod 600`) and set:
- `NODE_ENV=production`
- `PORT=4010` (dedicated staging port)
- `APP_ORIGIN=https://<staging-host>`
- `DATABASE_URL=postgres://<staging_user>:<strong_password>@127.0.0.1:5432/kombi_empire_staging`
- `SESSION_SECRET=<64-hex random string>` (`openssl rand -hex 32`)
- `TRUST_PROXY=1` (ONLY when strictly behind Nginx/Caddy reverse proxy that overwrites `X-Forwarded-For`)
- `COOKIE_SECURE=true`

### 3.2 Database Initialization & Migration
```bash
createdb -U postgres kombi_empire_staging
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f server/migrations/001_initial_schema.sql
```
Verify all 8 tables exist:
```bash
psql "$DATABASE_URL" -c "\dt"
# Expected: users, sessions, email_tokens, game_saves, game_save_history,
#           beta_feedback, audit_logs, rate_limit_buckets
```

### 3.3 Start & Smoke-Check Backend
```bash
node dist-server/index.js
curl -fsS http://127.0.0.1:4010/api/health
# Expected: {"ok":true,"status":"healthy","database":"postgres",...}
```

### 3.4 Staging `pg_dump` / `pg_restore` Verification Commands (Linux)
*(Note: Local Windows validation ran a full transactional 2-database logical dump/restore on live PostgreSQL 17.2 because the compact Zonky server binary bundle omits `pg_dump.exe`. On Linux staging with full PostgreSQL client tools installed, run the native custom-format drill before inviting testers:)*

```bash
# 1. Create custom-format backup
pg_dump --format=custom --no-owner --no-privileges \
  --file=/var/backups/kombi_empire_staging_$(date +%Y%m%d_%H%M%S).dump \
  "$DATABASE_URL"

# 2. Restore into disposable verification DB
createdb -U postgres kombi_empire_restore_drill
pg_restore --no-owner --no-privileges --clean --if-exists \
  -d postgres://<staging_user>:<pw>@127.0.0.1:5432/kombi_empire_restore_drill \
  /var/backups/kombi_empire_staging_*.dump

# 3. Verify row counts & drop drill DB
psql "postgres://<staging_user>:<pw>@127.0.0.1:5432/kombi_empire_restore_drill" \
  -c "SELECT 'users' AS tbl, count(*) FROM users UNION ALL SELECT 'game_saves', count(*) FROM game_saves;"
dropdb -U postgres kombi_empire_restore_drill
```

---

## 4. Rollback Procedure (`v0.9.0-rc.2` → `v0.9.0-rc.1` or Prior Snapshot)

1. **Take immediate pre-rollback snapshot:**
   `pg_dump --format=custom -f /var/backups/pre_rollback_$(date +%s).dump "$DATABASE_URL"`
2. **Stop staging service:** `systemctl stop kombi-empire-staging`
3. **Restore previous release artifact / commit:** `git checkout v0.9.0-rc.1 && npm ci && npm run build`
4. **Database compatibility note:** `v0.9.0-rc.2` introduces **zero schema migrations** beyond `001_initial_schema.sql` and keeps `SAVE_SCHEMA_VERSION = 12`, so rolling back the application binary between `rc.1` and `rc.2` requires no destructive DB downgrade. If rolling back data state is required, restore the custom dump via `pg_restore --clean --if-exists`.
5. **Restart & verify `/api/health`:** `systemctl start kombi-empire-staging && curl -fsS http://127.0.0.1:4010/api/health`

---

## 5. Known Issues & Explicit Hardware / Gate Caveats (`v0.9.0-rc.2`)

| ID | Severity | Area | Known Issue / Caveat | Mitigation / Status |
| --- | --- | --- | --- | --- |
| `KI-01` | **Blocker (Mobile)** | Physical Android Hardware | No physical Android phone (`adb` unavailable) was attached during `KE-BETA5`. Touch latency, mobile GPU thermal throttling, and real Android Chrome/Safari memory limits remain **UNVERIFIED**. | **Do not invite mobile-first testers** until physical Android qualification passes on real hardware. |
| `KI-02` | Medium | Firefox Integrated GPU (`Balanced`) | On a 2015 dual-core `Intel Core i5-6300U` + `Intel HD Graphics 520` (1 GB VRAM), Desktop Firefox Dense CBD `Balanced` averages `25.2 FPS` (`1% low 5.5 FPS`), below the `30 FPS` Balanced target; switching Firefox to `Low` raises sustained CBD FPS to **`41.9 FPS`**. | Recommend Desktop Chromium (hits `52.0 FPS` Balanced) or Firefox `Low` preset (`41.9 FPS`) for older integrated laptop GPUs. |
| `KI-03` | Medium | Dual-Core `1% Low` Frame Spikes | On the dual-core `i5-6300U` benchmark host, Desktop Chromium Dense CBD `1% low` measures `19.7 FPS` Balanced / `20.0 FPS` Low (vs `25 / 30 FPS` targets), driven by 20s periodic `localStorage` autosave serialization and OS VSync quantization. | Documented honestly; consider async/idle autosave deferral in post-RC2 polish if testers notice hitches on older laptops. |
| `KI-04` | Low | Wall-Clock 30-Minute Soak | Automated soak executed `6` consecutive Driving <-> Management multi-district cycles + `120+` seconds of continuous Dense CBD driving (`postExitActiveChunks = 0`, geometries flat at `188`, heap reclaimed to `85.78 MB`), rather than a 30-minute unattended wall-clock idle soak. | Execute one 30-minute continuous human playtest soak during Cohort Session 2 (Extended Session). |
| `KI-05` | Low | External Staging `pg_dump` Binary | Live PostgreSQL 17.2 validation verified full 2-database dump & restore via transactional SQL/JS dump over `pg` because the portable Zonky Windows binary excludes `pg_dump.exe`. | Run native `pg_dump --format=custom` / `pg_restore` on Linux staging before Cohort Day 1 (Section 3.4). |
| `KI-06` | Low | Bundle Size Warning | Vite reports `play-*.js` (`899.8 kB` raw / `246.5 kB` gzip) and `three-vendor-*.js` (`625.6 kB` raw / `156.8 kB` gzip) above 500 kB chunk warning threshold. | Acceptable for RC2; dynamic code-splitting for Driving Mode vs Management Mode deferred to post-beta polish. |
