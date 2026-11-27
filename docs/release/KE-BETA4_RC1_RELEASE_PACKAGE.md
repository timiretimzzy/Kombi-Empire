# Kombi Empire — Closed Beta Release Candidate Package (`v0.9.0-rc.1`)

**Version:** `0.9.0-rc.1` (`KE-BETA4`)  
**Save Schema Version:** `V12` (automatic backward migration from `V1`–`V11`)  
**Release Channel:** Closed Beta Release Candidate (**Public Deployment ON HOLD pending Product Owner authorization & staging/real-device sign-off**)

---

## 1. Release Notes (`v0.9.0-rc.1`)
- **Complete 12-Chapter Harare Campaign (Acts I–IV):** All 12 monthly chapters (`24` decision nodes, `68` choice branches), 8 complete Zimbabwean character arcs with mechanical Trusted Ally perks, reactive chapter briefs & dialogues, live consequence engine (`consequences.ts`), 7 story-gated Driving Mode contracts, 5 Earned Chapter 12 Legacy Endings with anti-softlock fallback, and Endless Harare Sandbox continuation.
- **Open-World Real Harare Driving & Business Integration:** 1:1 OpenStreetMap Greater Harare road network (`59,600` segments across `16` districts), right-hand-drive Blender 4.5 Toyota HiAce cockpit, 4 iconic Harare landmarks, GPU-instanced Blender 4.5 civilian traffic, full business coupling (fuel, repairs, fares, contracts, compliance, VID inspections).
- **Graphics Quality Profiles (`KE-BETA4`):** New in-game `Low` / `Balanced` / `High` selector under `Cashflow → Saves` adjusting pixel ratio, shadows, open-world driving streaming radius (`460m / 600m / 720m`), streetscape density, and rain particle density cleanly.
- **Privacy-Respectful Opt-In Closed Beta Diagnostics (`KE-BETA4`):** Disabled by default (`OFF`). Players who opt in log anonymized local gameplay milestones (zero emails, passwords, or PII), can download a diagnostic JSON bundle in 1 click, or attach it to a structured Bug Report.
- **Account Privacy & Security Hardening (`KE-BETA4`):** Password-confirmed `DELETE /api/auth/account` erasure endpoint, `TRUST_PROXY` guard blocking `X-Forwarded-For` rate-limit spoofing, rate limiting on password-reset & email-verification token submission, hardened static path-traversal guard, CSP/HSTS/X-Frame-Options headers, and `QuotaExceededError` local save recovery.

---

## 2. Reproducible Build & Packaging Procedure

```bash
# 1. Clean dependency install
npm ci

# 2. Typecheck, build client bundle, emit dist/build-manifest.json, and compile Node backend
npm run build

# 3. Verify generated build manifest
cat dist/build-manifest.json
```

**Produced Release Artifacts:**
- `dist/` — Static frontend SPA + welcome page (`index.html`, `game.html`), Blender 4.5 GLB models (`assets/models/`), 1:1 Harare OSM road sectors (`data/harare-roads/`), and `dist/build-manifest.json` (recording version, git commit, timestamp, save schema version, and asset counts).
- `dist-server/` — Compiled TypeScript Node.js HTTP/PostgreSQL API server (`dist-server/index.js`).
- `server/migrations/001_initial_schema.sql` — Idempotent PostgreSQL schema migration.

---

## 3. Environment Separation Policy

| Environment | `NODE_ENV` | Database | `COOKIE_SECURE` | `TRUST_PROXY` | `EXPOSE_DEV_TOKENS` | Purpose |
| --- | --- | --- | :-: | :-: | :-: | --- |
| `development` | `development` | Optional (`InMemoryDatabaseStore` default) | `false` | `false` | `true` | Local engineering |
| `test` | `test` | Isolated `InMemoryDatabaseStore` | `false` | `false` | `true` | Vitest / Playwright CI |
| `staging` | `production` | Dedicated `kombi_empire_staging` PostgreSQL DB | `true` | `true` (behind Nginx) | `false` | **Closed Beta cohort testing** |
| `production` | `production` | Dedicated `kombi_empire_prod` PostgreSQL DB | `true` | `true` (behind Nginx) | `false` | **ON HOLD — do not touch during Closed Beta** |

> **Hard Isolation Rule:** Staging and Closed Beta testers MUST use a dedicated PostgreSQL database (`kombi_empire_staging`) and dedicated cookie name (`SESSION_COOKIE_NAME=ke_beta_session`) so staging can never read, lock, or mutate production user accounts or cloud saves.

---

## 4. Database Migration, Backup & Rollback Instructions

### Initial Staging Migration
```bash
# Ensure PostgreSQL 15+ database & dedicated role exist first
psql "$DATABASE_URL" -f server/migrations/001_initial_schema.sql
```
*(Note: `PostgresDatabaseStore.init()` also runs idempotent `CREATE TABLE IF NOT EXISTS` statements on startup, matching `001_initial_schema.sql`.)*

### Pre-Upgrade Database Backup Drill
```bash
# Timestamped compressed PostgreSQL dump before every release deployment
pg_dump "$DATABASE_URL" --format=custom --file="backups/kombi_staging_$(date +%Y%m%d_%H%M%S).dump"
```

### Rollback Procedure
1. Stop the Node service (`systemctl stop kombi-empire-staging` or `pm2 stop kombi-empire-staging`).
2. Restore the previous release bundle (`dist/` and `dist-server/` from the prior versioned release tarball).
3. If a schema change occurred (none in `v0.9.0-rc.1` — `001_initial_schema.sql` is unchanged), restore the pre-upgrade dump:
   ```bash
   pg_restore --clean --if-exists --dbname="$DATABASE_URL" backups/kombi_staging_YYYYMMDD_HHMMSS.dump
   ```
4. Restart the service and verify `GET /api/health` returns `{"ok":true,"db":"ok"}`.

---

## 5. Known Issues & Limitations (`v0.9.0-rc.1`)

| Severity | ID | Area | Description & Mitigation |
| :-: | --- | --- | --- |
| **High (Pre-Launch Gate)** | `KI-01` | Physical Mobile Hardware | Desktop Chrome, Desktop Firefox, and Mobile Viewport (`390×844` Pixel 7 profile) were verified locally, but **physical mid/low-tier Android devices were not attached to the build workstation**. Mandatory manual Android test pass must complete before external beta launch. |
| **High (Pre-Launch Gate)** | `KI-02` | Live PostgreSQL Integration | Real HTTP backend auth/save/security tests passed against `InMemoryDatabaseStore` and `PostgresDatabaseStore` SQL was statically audited, but **no local PostgreSQL instance was present on the Windows build machine**. Run staging PostgreSQL smoke + backup/restore drill before inviting testers. |
| **Medium** | `KI-03` | Driving OSM Sector Cold Stream | Jumping instantly to an uncached outer district (e.g. Chitungwiza) streams `2 km × 2 km` JSON road sectors asynchronously (`~50–250 ms` locally; longer on 3G mobile data). Existing arterials remain drivable while residential side streets hydrate. |
| **Low** | `KI-04` | Headless Software WebGL FPS | In software-rendered headless environments without hardware GPU acceleration, frame times are higher than native GPU browsers; players on integrated GPUs or older Android phones should select `Graphics Quality: Low` in `Cashflow → Saves`. |
| **Low** | `KI-05` | Ch.4 vs Ch.7/8 District Unlock Overlap | `mabvuku`, `tafara`, and `borrowdale` are listed in Ch.4's district unlocks and referenced idempotently in Ch.7/8; unlocks are safely idempotent with zero gameplay impact. |
