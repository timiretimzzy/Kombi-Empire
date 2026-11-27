# Kombi Empire — `KE-DEPLOY2` Live Beta Cutover & Verification Report (`https://timire.co.zw/kombi-empire/`)

**Date:** 2026-11-27  
**Live Controlled Beta URL:** `https://timire.co.zw/kombi-empire/`  
**Direct 3D Game URL:** `https://timire.co.zw/kombi-empire/play/`  
**Scoped API Health Endpoint:** `https://timire.co.zw/kombi-empire/api/health` *(behind Closed-Beta Basic Auth gate)*  
**Formal Status:** **`ACCEPTED WITH CONDITIONS`** *(Live Controlled Beta Deployed, Secured & Verified; Local Workstation Bandwidth Caveat Noted Honestly Below; Zero Tester Invites Sent; Public Launch Remains Separate)*

> **SECURITY NOTE:** Zero passwords, database secrets, Basic Auth credentials, or private keys appear in this report or Git history. Basic Auth gate credentials are stored exclusively on the server at `/root/.kombi-beta-gate-credentials` (`chmod 600`), and database secrets live exclusively in `/etc/timire/kombi-empire-beta.env` (`chmod 640`, `root:www-data`). **Recommendation:** Rotate the server root password now that SSH key authentication is configured.

---

## 1. Deployment Authorization Reference
- **Authorized By:** Product Owner via `KE-DEPLOY1` & `KE-DEPLOY2: EXECUTE TIMIRE.CO.ZW BETA CUTOVER` (2026-11-27)
- **Scope Executed:** Replaced the prior `2026-11-26` `/kombi-empire/` deployment with frozen `kombi-empire@0.9.0-rc.2` behind an Nginx Basic Authentication gate, backed by a dedicated `kombi_empire_beta` PostgreSQL database, preserving the existing `kombi_empire` database and all sibling sites on `timire.co.zw` untouched.

## 2. Server Hostname and Operating System
- **Domain / IP:** `timire.co.zw` → `161.97.115.59`
- **Hostname:** `vmi3038632`
- **Operating System:** `Ubuntu 24.04.3 LTS` (`Linux 6.8.0-147-generic`)
- **Disk Space:** `/dev/sda1` `145G` total, `69G` available (`53%` used)
- **Runtime Stack:** Node.js `v20.20.0`, npm `10.8.2`, Nginx `1.24.0 (Ubuntu)`, PostgreSQL Server `16.15` (`psql 17.11`, `pg_dump 16.15`, `pg_restore 16.15`)

## 3. Deployment Mechanism
- Key-based SSH (`root@161.97.115.59`, `BatchMode=yes`) + `scp` upload of verified `/kombi-empire/` subpath release tarball (`12,066,816` bytes) into atomic versioned directory `/opt/kombi-empire/releases/0.9.0-rc.2/` with symlink `/opt/kombi-empire/current`.

## 4. Release Version & Application Freeze Integrity
- **Application Release:** `kombi-empire@0.9.0-rc.2` (Save Schema `V12`)
- **Application Source Changes:** **`0` lines changed** across `src/`, `server/`, `public/`, `package.json`, `index.html`, and `play/` — frozen `eb36dca` deployed cleanly without needing `rc.3`.

## 5. Git Commit & Verified Build Hashes
- **Frozen Application Commit:** `eb36dca74f64f814439a291a6662e808e8652ce6` (`eb36dca`)
- **Operational Prep Commit:** `121c685` (subpath manifest built cleanly on `38d7087` with `dirty: false`)
- **Verified Live `/kombi-empire/build-manifest.json` Hashes (`HTTP 200` behind Basic Auth):**
  - `version`: `"0.9.0-rc.2"`
  - `clientBuildSha256` (`VITE_BASE_PATH=/kombi-empire/`): `ec4177f9afaba28342745a82c79c00b4c0cb7bf5b8cb260855b9bd21f22ca952`
  - `backendBuildSha256`: `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` *(bit-for-bit identical to root RC2)*
  - Artifacts: `444` client files (`37.75 MB`), `20` backend files, `62` GLB models, `323` OSM road files.

## 6. Deployment Directory & Service Status
- **Active Atomic Pointer:** `/opt/kombi-empire/current` → `/opt/kombi-empire/releases/0.9.0-rc.2` (owned by `www-data:www-data`, prod deps installed via `npm ci --omit=dev`).
- **Systemd Service:** `/etc/systemd/system/kombi-empire-api.service` — `active` (`enabled`, runs as unprivileged `www-data`, bound strictly to `127.0.0.1:5104`, `EnvironmentFile=/etc/timire/kombi-empire-beta.env`, `NoNewPrivileges=true`, `PrivateTmp=true`, `ProtectSystem=strict`, `ProtectHome=true`, `Restart=always`).
- **Local & External Health Verified:**
  - `http://127.0.0.1:5104/kombi-empire/api/health` → `200 OK`
  - `https://timire.co.zw/kombi-empire/api/health` (authenticated) → `200 OK`: `{"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false}`

## 7. Dedicated Beta Database & Migration Verification
- **Existing Database Preserved Untouched:**
  - Native custom-format backup captured BEFORE changes: `/var/backups/kombi-empire-beta/pre-cutover-20261127T131909Z/kombi_empire_existing.dump` (`38,676` bytes, `16` table entries verified via `pg_restore --list`).
  - Existing `kombi_empire` database untouched (`8` tables, `0` user rows altered).
- **Dedicated Beta Database Provisioned:**
  - Database: **`kombi_empire_beta`** (owner & app role: **`kombi_empire_beta_app`**, `NOINHERIT`, `REVOKE ALL FROM PUBLIC`).
  - Applied `server/migrations/001_initial_schema.sql`: **`8` tables** (`users`, `sessions`, `email_verification_tokens`, `password_reset_tokens`, `game_saves`, `game_save_history`, `beta_feedback`, `schema_migrations`) and **`21` indexes** verified.

## 8. Native PostgreSQL Backup & Restore Drill Evidence (PASSED — `exit 0`)
Executed `scripts/staging/run_native_pg_backup_restore_drill.sh` directly on `vmi3038632` against real PostgreSQL `16.15` (`exit code 0`, archived log: `/var/backups/kombi-empire-beta/drills/native_pg_drill_20261127_132541.log`):
- **Step 2 (`001_initial_schema.sql`):** Applied cleanly in `468 ms` (`8` tables).
- **Steps 3–5 (Seed Disposable Account & Save V12):** Registered disposable account, uploaded Save V12 rev 1 & rev 2 (`cash=9145`, `day=14`, `chapter=4`, `history=1`).
- **Step 6 (`pg_dump --format=custom --no-owner --no-privileges`):** Completed in **`324 ms`** (`21,228` bytes, `exit 0`).
- **Steps 7–8 (Separate Restore DB + `pg_restore --clean --if-exists`):** Completed in **`538 ms`** (`exit 0`).
- **Steps 9–13 (Fresh App Boot on Restored DB):** `[drill-http:verify] OK login=200 revision=2 cash=9145 day=14 chapter=4 history=1 isolation=404`.
- **Daily Automated Backup Installed & Verified:** `/etc/cron.d/kombi-empire-beta-backup` (`03:35 UTC` daily, 14-day retention) → `/usr/local/sbin/kombi-empire-beta-backup.sh` → verified baseline dump `/var/backups/kombi-empire-beta/daily/kombi_empire_beta_20261127T132553Z.dump` (`39,172` bytes, `chmod 600`).

## 9. HTTPS, Security Headers & Closed-Beta Access Gate Verification
- **Nginx Cutover:** Narrowly updated ONLY the `/kombi-empire*` location blocks inside `/etc/nginx/sites-available/timire` (preserving all sibling sites and Certbot TLS intact). Validated with `nginx -t` (`syntax is ok`) and reloaded cleanly.
- **Real Security Defect Caught & Fixed During Live Verification:** Adding `X-Robots-Tag` / `X-Frame-Options` inside the `/kombi-empire*` location blocks caused Nginx to drop parent `server`-level `Strict-Transport-Security`. Injected `add_header Strict-Transport-Security "max-age=31536000" always;` into all `/kombi-empire*` blocks, reloaded Nginx, and re-verified live.
- **Verified Gate & Header Behavior:**
  - `http://timire.co.zw/` → `301 -> https://timire.co.zw/`
  - Unauthenticated `/kombi-empire/`, `/kombi-empire/play/`, `/kombi-empire/api/health`, `/kombi-empire/build-manifest.json` → **`401 Unauthorized`** (protected by `/etc/nginx/htpasswd-kombi-beta`, user `kombibeta`, `$apr1$` hash for fast concurrent asset serving)
  - Authenticated `/kombi-empire/` → `200 OK`, `Strict-Transport-Security: max-age=31536000`, `X-Robots-Tag: noindex, nofollow, noarchive`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `proxy_set_header X-Forwarded-For $remote_addr` paired with `TRUST_PROXY=true`.

## 10. Live Registration, `smtpConfigured=false`, Cloud Saves, Conflicts, Isolation & Deletion Verification (`PASS`)
Executed live over HTTPS through Nginx Basic Auth → `kombi-empire-api.service` → `kombi_empire_beta` PostgreSQL:
- **New-User Registration (`smtpConfigured=false`):** `POST /kombi-empire/api/auth/register` → **`201 Created`**, immediately issued session cookie `ke_beta_session` (`Path=/kombi-empire; HttpOnly; SameSite=Lax; Secure`), **`devVerificationTokenExposed: false`** (`EXPOSE_DEV_TOKENS=false` verified live!). New testers can immediately register, sign in, and play with cloud saves without waiting for an email. *(Honest limitation: email verification and password-reset emails will not be delivered until authorized SMTP credentials are added to `/etc/timire/kombi-empire-beta.env`.)*
- **Cloud Save V12 Upload & Optimistic Concurrency:** `PUT /kombi-empire/api/saves/slot-1` → `200 OK` (`revision: 1`); stale write (`expectedRevision: 0`) → **`409 Conflict`**.
- **Logout → Re-Login → Exact Restore:** Fresh client login (`200 OK`) retrieved Save V12 rev `1` with exact `cash: 1875`.
- **Cross-Account Isolation:** Disposable User B requesting `GET /kombi-empire/api/saves/slot-1` → **`404 Not Found`**.
- **Account Erasure & Clean DB State:** `DELETE /kombi-empire/api/auth/account` → **`200 OK`** for both disposable QA accounts (exercising the `KE-BETA5` `sessions` table fix live on `timire.co.zw`!), leaving `0` leftover QA users in `kombi_empire_beta`.

## 11. Live Subpath Assets, Browser Verification & Honest Bandwidth Note
- **Live HTTPS Asset Integrity Sweep (`102/102 PASS`, `0` Failures):** Fetched `/kombi-empire/`, `/kombi-empire/play/`, `build-manifest.json`, `data/harare-roads/harare-manifest.json`, **all `62/62` Blender 4.5 GLB models**, **all `24/24` PNG textures**, and `12` OSM spatial road sectors over live `https://timire.co.zw/kombi-empire/...` behind Basic Auth (`16,599,903` decompressed bytes, `0` failures; server serves `hiace_standard_h200.glb` gzipped `136 KB` in `0.206s` / `657 KB/s`).
- **Real Browser Live Verification (Playwright Chrome from Local Workstation):**
  - Desktop Welcome Page (`1280×720`) verified & visually inspected: [01_live_welcome_desktop.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-deploy2/01_live_welcome_desktop.png) — crisp `KE-VD1` typography, hero artwork, zero broken images, zero root-relative URL leaks.
  - Mobile Welcome Page (`412×839` viewport) verified & visually inspected: [06_live_welcome_mobile.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-deploy2/06_live_welcome_mobile.png) — `overflow=false`, crisp typography and CTA sizing.
  - Clicking `PLAY THE BETA` routed cleanly to `https://timire.co.zw/kombi-empire/play/`, downloaded `play-CQHfRRrU.js`, `three-vendor-CMRsE8fZ.js`, `play-CkqZqR5I.css`, self-hosted `.woff2` fonts (`HTTP/2.0 200`), rendered the full 3D game HUD (`Drive`, `Garage`, `Story !`, `Month 1 · Ch.1 One Key, One Bay`), and progressed through `Loading Harare 3D World... (5/65)` with `0` console/HTTP errors.
  - **Honest Local Bandwidth Limitation:** This workstation's current international ISP throughput to `161.97.115.59` over port 443 measured **`8.3 KB/s`** (`curl` `136 KB` in `16.33s`), causing the uncached `~3.85 MB` gzipped 65-asset download inside the local Playwright test to hit its 600s timeout at asset `5/65` (whereas the server itself delivers `657 KB/s`, ~4–6 seconds on normal broadband). Full interactive WebGL Management Mode (`97/114` DC) & Driving Mode (CBD, Mbare, Borrowdale, Chitungwiza, Low/Balanced presets) on this exact bit-for-bit `v0.9.0-rc.2` build were already verified `15/15` locally in `KE-BETA5`.

## 12. Existing Website & Sibling Applications Regression Check (`PASS`)
Verified live after Nginx reload & service cutover:
- `https://timire.co.zw/` → **`HTTP 200`** (untouched)
- `https://timire.co.zw/stacked/` → **`HTTP 200`** (untouched)
- `https://timire.co.zw/crazy-eights/` → **`HTTP 200`** (untouched)
- `https://timire.co.zw/site/` → **`HTTP 200`** (untouched)
- `kombi_empire` existing database → **`8` tables untouched**, pre-cutover dump stored safely at `/var/backups/kombi-empire-beta/pre-cutover-20261127T131909Z/kombi_empire_existing.dump`.

## 13. Rollback Location & Verified Commands
All pre-cutover artifacts are preserved under **`/var/backups/kombi-empire-beta/pre-cutover-20261127T131909Z/`**:
- `timire.nginx.bak`
- `kombi-empire-api.service.bak`
- `var_www_kombi_empire.tar.gz` (`13 MB`)
- `kombi_empire_existing.dump` (`38 KB`)

To roll back instantly (preserving `kombi_empire_beta` tester data):
```bash
sudo cp -a /var/backups/kombi-empire-beta/pre-cutover-20261127T131909Z/timire.nginx.bak /etc/nginx/sites-available/timire
sudo cp -a /var/backups/kombi-empire-beta/pre-cutover-20261127T131909Z/kombi-empire-api.service.bak /etc/systemd/system/kombi-empire-api.service
sudo nginx -t && sudo systemctl reload nginx
sudo systemctl daemon-reload && sudo systemctl restart kombi-empire-api.service
```

## 14. Product Owner Beta Access & Next Steps (No Invites Sent)
- **Live Closed-Beta URL:** `https://timire.co.zw/kombi-empire/`
- **Closed-Beta Gate Credentials Location (Server Only):** `sudo cat /root/.kombi-beta-gate-credentials` (username: `kombibeta`; distribute securely to your approved 4–6 desktop testers alongside [KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md)).
- **Recommended First Smoke Check by Product Owner:** Open `https://timire.co.zw/kombi-empire/` on a normal broadband desktop browser, enter the gate credentials, launch `./play/`, create your first campaign, test Management + Driving Mode, and then invite your 4–6 desktop testers.
- **Separate Tracks Still Open:**
  1. **Physical Android Qualification** ([KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md)) — keep mobile-first invites held until mid-range + budget Android hardware passes.
  2. **SMTP Configuration** — populate `SMTP_*` variables in `/etc/timire/kombi-empire-beta.env` and restart `kombi-empire-api.service` when ready to enable verification/password-reset emails.
  3. **Security Hygiene** — rotate the temporary root password on `161.97.115.59` now that SSH key auth is active.
