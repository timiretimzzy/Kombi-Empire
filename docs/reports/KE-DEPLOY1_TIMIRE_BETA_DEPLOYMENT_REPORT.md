# Kombi Empire — `KE-DEPLOY1` Authorized Beta Deployment Report (`https://timire.co.zw/kombi-empire`)

**Date:** 2026-11-27  
**Deployment Target:** `https://timire.co.zw/kombi-empire` (Closed Beta behind Access Gate)  
**Formal Status:** **`BLOCKED — MISSING AUTHORIZED SERVER ACCESS CREDENTIALS`**  
**Frozen Application Commit:** `eb36dca74f64f814439a291a6662e808e8652ce6` (`v0.9.0-rc.2`)  
**Operational Prep Commit:** `38d7087` (`KE-BETA6`)

> **HONESTY DECLARATION:** Although Product Owner authorization to deploy to `https://timire.co.zw/kombi-empire` has been granted, **no authorized SSH username, key, password, or remote deployment credentials are configured in this environment**. Per `KE-DEPLOY1` Section 1 ("If no authorized access is available, stop and report the exact requirement to the Product Owner. Do not claim deployment"), zero unauthorized login attempts or credential guesses were made, and live deployment stops cleanly at the exact access blocker while all local subpath compatibility checks and server-ready beta templates are complete.

---

## 1. Deployment Authorization Reference
- **Authorized By:** Product Owner via `KE-DEPLOY1: AUTHORIZED BETA DEPLOYMENT TO TIMIRE.CO.ZW` (2026-11-27)
- **Authorized Scope:** Controlled Closed Beta deployment of frozen `kombi-empire@0.9.0-rc.2` at `https://timire.co.zw/kombi-empire` behind an Nginx Basic Authentication gate with a dedicated beta PostgreSQL database (`kombi_empire_beta`), backups, and rollback path — strictly protecting `https://timire.co.zw/` and all sibling applications.

## 2. Server Hostname and Operating System
- **Domain & Resolved IP (Verified Live via `Resolve-DnsName`):** `timire.co.zw` → **`161.97.115.59`**
- **Observed HTTP Server Header (Verified Live via `curl -sSI`):** `nginx/1.24.0 (Ubuntu)`
- **Observed Live Baseline Prior to Deployment:**
  - `https://timire.co.zw/`: `HTTP/1.1 200 OK` (`1,854` bytes, `Last-Modified: Tue, 27 Oct 2026`, `Strict-Transport-Security: max-age=31536000`)
  - `https://timire.co.zw/kombi-empire/`: `HTTP/1.1 200 OK` (`20,253` bytes, `Last-Modified: Thu, 26 Nov 2026 09:29:25 GMT` — prior `D26` deployment)
  - `https://timire.co.zw/kombi-empire/api/health`: `HTTP/1.1 200 OK` (`{"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false,"timestamp":"2026-11-27T12:43:05.187Z"}`)
- **Host Internals (OS kernel, disk space, Node version, live Nginx config):** **BLOCKED** — requires authorized SSH access to `161.97.115.59`.

## 3. Deployment Mechanism
- **Checked Legitimate Local Mechanisms:**
  - `git remote -v`: none configured
  - Environment variables (`TIMIRE*`, `DEPLOY*`, `SSH*`, `SERVER*`, `KOMBI*`, `VPS*`): none configured
  - `~/.ssh/config`: not present
  - `ssh-agent` (`ssh-add -l`): not running / no identities loaded
  - Installed plugin accounts (`list_plugin_accounts`): none
  - `~/.ssh/known_hosts`: contains prior host fingerprint for `161.97.115.59` from 2026-11-26, but no credentials/user are persisted
- **Result:** **BLOCKED** until Product Owner supplies SSH connection details (`user@161.97.115.59`, port if non-22, and authorized key/password via secure mechanism).
- **Prepared Turnkey Deployment Bundle (Ready to Execute Immediately Upon Access):**
  - [deploy_timire_beta.sh](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/timire-beta/deploy_timire_beta.sh)
  - [kombi-empire-beta.env.example](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/timire-beta/kombi-empire-beta.env.example)
  - [nginx-timire-kombi-empire-beta.conf.snippet](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/timire-beta/nginx-timire-kombi-empire-beta.conf.snippet)

## 4. Release Version
- **`kombi-empire@0.9.0-rc.2`** (Save Schema `V12`, **0** source files modified — no `rc.3` bump needed because subpath support is already native in frozen `eb36dca`).

## 5. Git Commit
- **Frozen Application Commit:** `eb36dca74f64f814439a291a6662e808e8652ce6` (`eb36dca`)
- **KE-BETA6 Prep Commit:** `38d7087`
- **Source Drift Check (`src/`, `server/`, `public/`, `package.json`):** `0` bytes changed.

## 6. Client and Backend SHA-256 Hashes (Both Root & `/kombi-empire/` Subpath Verified)
| Build Target | `VITE_BASE_PATH` | `clientBuildSha256` (`dist/`) | `backendBuildSha256` (`dist-server/`) |
| --- | --- | --- | --- |
| **Frozen Root RC2** (`eb36dca`) | `/` *(default)* | `d94dcd74fafb9c0401bc7fadbc0d1fc2325b8a7388bffd01da447a0d7b82b092` | `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` |
| **Verified Subpath RC2** (`38d7087`, `0` src changes) | `/kombi-empire/` | `ec4177f9afaba28342745a82c79c00b4c0cb7bf5b8cb260855b9bd21f22ca952` | `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` *(bit-for-bit identical)* |

## 7. Deployment Directory (Planned Atomic Structure)
- **Target Versioned Directory:** `/opt/kombi-empire/releases/0.9.0-rc.2/` with atomic symlink `/opt/kombi-empire/current`
- **Prior Deployment Preservation:** Existing `/var/www/kombi-empire` (from 2026-11-26) and `/etc/nginx/sites-available/timire` will be archived to `/var/backups/kombi-empire-beta/` before switching.
- **Execution Status:** **BLOCKED** (awaiting SSH access).

## 8. Application Service Status
- **Existing Live Service Observed Externally:** `https://timire.co.zw/kombi-empire/api/health` currently responds from the prior 2026-11-26 `D26` installation (`database: postgres`, `smtpConfigured: false`).
- **`v0.9.0-rc.2` Beta Service Deployment:** **BLOCKED** (awaiting SSH access).

## 9. Database Name and PostgreSQL Version
- **Planned Dedicated Beta Database:** `kombi_empire_beta` with unprivileged role `kombi_empire_beta_app` (preserving existing `kombi_empire` DB untouched).
- **Live Provisioning Status:** **BLOCKED** (awaiting SSH access; prior 2026-11-26 report noted PostgreSQL 17 on host, to be re-verified live on connection).

## 10. Migration Result
- **Target Migration:** `server/migrations/001_initial_schema.sql` against fresh `kombi_empire_beta`.
- **Execution Status:** **BLOCKED** (awaiting SSH access).

## 11. Backup and Restoration Evidence
- **Automated 14-Step Native Drill Ready:** `scripts/staging/run_native_pg_backup_restore_drill.sh` + `scripts/staging/verify_drill_http.mjs`.
- **Live Server Drill Execution:** **BLOCKED** (awaiting SSH access).

## 12. HTTPS Verification
- **Existing Live TLS Confirmed (`curl -sSI`):** `https://timire.co.zw/` and `https://timire.co.zw/kombi-empire/` both respond over HTTPS with valid TLS and `Strict-Transport-Security: max-age=31536000`.
- **Post-Deploy RC2 HTTPS & HTTP→HTTPS Redirect Verification:** **BLOCKED** (awaiting deployment).

## 13. Access-Gate Configuration Status
- **Prepared Template:** [nginx-timire-kombi-empire-beta.conf.snippet](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/timire-beta/nginx-timire-kombi-empire-beta.conf.snippet) applies `auth_basic "Kombi Empire Closed Beta"` + `auth_basic_user_file /etc/nginx/htpasswd-kombi-beta` + `X-Robots-Tag: noindex, nofollow, noarchive` across `/kombi-empire/`, `/kombi-empire/play/`, `/kombi-empire/assets/`, `/kombi-empire/data/`, `/kombi-empire/build-manifest.json`, and `/kombi-empire/api/`.
- **Live Server Status:** **BLOCKED** (not yet applied; awaiting SSH access).

## 14. Subpath Routing Verification (`/kombi-empire/`)
- **Static Code & Build Verification (PASSED Locally on Frozen `v0.9.0-rc.2`, `0` Source Changes):**
  - Scanned all `src/**/*.ts` and `src/**/*.css` for hardcoded root-relative `/api/`, `/data/`, `/assets/`, `/fonts/`, or `url(/...)` paths: **`0` violations**.
  - Verified `VITE_BASE_PATH=/kombi-empire/ npm run build` (exit code `0`, `7.67s`):
    - `dist/play/index.html` emits `/kombi-empire/assets/play-CQHfRRrU.js`, `/kombi-empire/assets/three-vendor-CMRsE8fZ.js`, and `/kombi-empire/assets/play-CkqZqR5I.css`.
    - `dist/index.html` emits `/kombi-empire/assets/main-B0QeaHwq.js`, `/kombi-empire/assets/main-CM0VOC_-.css`, relative `./play/` launch links, and `./media/*.jpg`.
    - `assetRegistry.ts` prefixes all 62 Blender GLB models & 4 textures with `import.meta.env.BASE_URL` (`/kombi-empire/`).
    - `harareDrivingScene.ts` prefixes `harare-manifest.json` & all 322 OSM sector files with `import.meta.env.BASE_URL` (`/kombi-empire/`).
    - `main.ts` initializes `CloudSyncClient` with `apiBase = import.meta.env.BASE_URL` stripped of trailing slash → **`/kombi-empire/api/*`** (never conflicts with global `/api/`).
    - `server/src/config.ts` mounts routes under `API_BASE_PATH=/kombi-empire` and scopes session cookies to `COOKIE_PATH=/kombi-empire`.
- **Live Hosted Browser Subpath Verification:** **BLOCKED** (awaiting deployment).

## 15. API Verification
- **Live Hosted RC2 `/kombi-empire/api/*` Verification:** **BLOCKED** (awaiting deployment).

## 16–19. Browser, Fresh Account, Save Continuity & Existing Website Regression Results
- **Pre-Deploy Baseline Confirmed:** `https://timire.co.zw/` currently returns `HTTP/1.1 200 OK` (`1,854` bytes) untouched.
- **Post-Deploy Live Browser QA (Desktop/Mobile, Fresh Account, Save Continuity, Sibling Site Regression):** **BLOCKED** (awaiting SSH access & deployment).

## 20. Screenshots
- **Live Post-Deploy Screenshots:** **BLOCKED** (will be captured immediately after authorized deployment and saved under `docs/reports/screenshots/ke-deploy1/`).

## 21. Known Issues
- Inherits `KE-BETA5` Known Issues (`KI-01` Physical Android Blocked, `KI-02` Firefox Balanced `25.2 FPS` on older `HD 520` integrated GPUs — recommend Chrome Balanced or Firefox Low, `KI-03` dual-core `1% low` autosave hitches, `KI-06` Vite chunk warning).
- Existing `timire.co.zw` SMTP status was `smtpConfigured: false` in the live health check; email verification/password-reset delivery requires staging SMTP variables in `/etc/timire/kombi-empire-beta.env`.

## 22. Rollback Location and Commands
Prepared inside [deploy_timire_beta.sh](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/timire-beta/deploy_timire_beta.sh):
- Backups stored at `/var/backups/kombi-empire-beta/` (`timire.nginx.<ts>.bak`, `prev_var_www_kombi_empire_<ts>.tar.gz`, `prev_current_target_<ts>.txt`, plus pre-upgrade `pg_dump` of `kombi_empire_beta`).
- Instant rollback steps (preserves `kombi_empire_beta` database and tester data):
  ```bash
  sudo ln -sfn <previous_release_or_path> /opt/kombi-empire/current
  sudo cp -a /var/backups/kombi-empire-beta/timire.nginx.<ts>.bak /etc/nginx/sites-available/timire
  sudo nginx -t && sudo systemctl reload nginx
  sudo systemctl restart kombi-empire-api.service
  ```

## 23. Final Beta Access Instructions
- Ready to finalize from [KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md) once live deployment and Basic Auth gate provisioning succeed (no passwords will ever be written to Git or reports).

## 24. Unresolved Blockers — Exact Details Needed From Product Owner
To execute `KE-DEPLOY1` live on `timire.co.zw` (`161.97.115.59`) right now, please provide through a secure channel / environment mechanism:
1. **SSH Connection Details:** SSH username, port (if not `22`), and authorized authentication method (SSH private key path or temporary access credential) with `sudo` rights to manage `/opt/kombi-empire`, `/etc/nginx/sites-available/timire`, `systemd`, and PostgreSQL on `161.97.115.59`.
2. **Confirmation on Existing `/kombi-empire` Data:** Confirm whether we should back up and replace the live 2026-11-26 `D26` `/kombi-empire/` deployment in place behind the new Closed-Beta Basic Auth gate using the new dedicated `kombi_empire_beta` database (leaving the old `kombi_empire` database backed up and untouched).
3. *(Optional)* **SMTP Relay Details** if you want verification/reset emails active during Closed Beta (`smtpConfigured` is currently `false` on `timire.co.zw`).
