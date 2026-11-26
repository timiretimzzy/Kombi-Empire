# Kombi Empire — Public Beta Launch & Deployment Report

**Date:** 2026-11-26  
**Status:** **LIVE IN PUBLIC BETA (`ACCEPTED`)**  
**Shareable Public Beta URL:** `https://timire.co.zw/kombi-empire`  
**Direct 3D Game URL:** `https://timire.co.zw/kombi-empire/play/`  
**API Health Endpoint:** `https://timire.co.zw/kombi-empire/api/health`

---

## 1. Deployment Architecture & Isolation

Kombi Empire is deployed cleanly under the existing `timire` Linux server and Nginx virtual host without altering or disrupting `https://timire.co.zw/` or any sibling subpath applications (`/stacked/`, `/speed-roulette/`, `/crazy-eights/`, `/site/`).

| Layer | Live Production Configuration |
| --- | --- |
| **Welcome Page** | `https://timire.co.zw/kombi-empire/` — Editorial `KE-VD1` launch page (`Barlow Condensed` / `Inter` / `IBM Plex Mono`, Warm Ivory / Asphalt Charcoal / Transport Amber / Terracotta), Blender-authored HiAce fleet render + real in-engine Harare screenshots (`580 KB` total optimized JPEGs, lazy-loaded below the fold), OpenGraph & Twitter Card `summary_large_image` tags |
| **3D Game Client** | `https://timire.co.zw/kombi-empire/play/` — Multi-page Vite build (`VITE_BASE_PATH=/kombi-empire/`), `BASE_URL`-prefixed 35 3D models/textures, resilient 4-worker concurrency loader with retry & live progress (`assetLoader.ts`), safe autosave-and-return header button |
| **Nginx Reverse Proxy** | `/etc/nginx/sites-available/timire` (pre-change backup saved at `/etc/nginx/sites-available/timire.bak.pre-kombi-20261126T091150Z`) with isolated `/kombi-empire`, `/kombi-empire/play`, `/kombi-empire/assets/` (gzip + `Cache-Control: public, max-age=31536000, immutable`, reducing GLB transfer size by ~78%), and `/kombi-empire/api/` |
| **Backend API Service** | `kombi-empire-api.service` running as unprivileged `www-data` on `127.0.0.1:5104`, `WorkingDirectory=/var/www/kombi-empire-api`, secrets in `/etc/timire/kombi-empire.env` (`chmod 640`, `EXPOSE_DEV_TOKENS=false`, `COOKIE_SECURE=true`, `COOKIE_PATH=/kombi-empire`, `API_BASE_PATH=/kombi-empire`) |
| **PostgreSQL 17 Database** | Database `kombi_empire`, role `kombi_empire_app`, 8 public tables migrated (`users`, `sessions`, `game_saves`, `game_save_history`, `email_verification_tokens`, `password_reset_tokens`, `beta_feedback`, `schema_migrations`) |
| **Backups & Recovery** | Daily automated `03:20 UTC` `pg_dump` cron installed at `/etc/cron.d/kombi-empire-backup` (14-day retention) writing to `/var/backups/kombi-empire/`; live dump + restore drill into temporary DB `kombi_empire_restore_test` executed and verified (`8` tables restored, temp DB dropped) |

---

## 2. Executed Live Production Verification Results

All checks below were executed directly against the live HTTPS deployment at `https://timire.co.zw/kombi-empire` (not localhost only):

| Verification Gate | Command / Method | Actual Observed Result |
| --- | --- | --- |
| **Sibling Site Intactness** | `curl -fsSI https://timire.co.zw/` + Playwright check | `HTTP/2 200` — untouched |
| **API Health & Restart Survival** | `systemctl restart kombi-empire-api && curl -fsS https://timire.co.zw/kombi-empire/api/health` | `active`, `HTTP/2 200`, `{"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false}` |
| **Asset Compression (Gzip)** | `curl -H "Accept-Encoding: gzip"` on `play-*.js` & `hiace_old_h100.glb` | JS gzipped (`634 KB` → `169 KB`), GLB gzipped (`608 KB` → `133 KB`, **-78%**) |
| **Live Welcome Page Visual QA** | Playwright Chromium against `https://timire.co.zw/kombi-empire` (`1440×900`, `820×1180`, `390×844`) | **PASS** — `0` broken images, `0` horizontal overflow, `0` console/HTTP errors (`live_01_welcome_desktop.png`, `live_02_welcome_mobile.png`) |
| **Live 3D Game Launch & Perf** | Playwright Chromium against `https://timire.co.zw/kombi-empire/play/` | **PASS** — Desktop **`89` steady DC**, Mobile **`73` steady DC** (strictly `< 120` DC), `0` failed requests (`live_03_game_desktop.png`, `live_04_game_mobile.png`) |
| **Live Guest → Cloud Account → Cross-Device PostgreSQL Sync** | `tests/browser/live_production_qa.spec.ts` against live `timire.co.zw/kombi-empire` | **PASS (1/1, 3.3m)** — Mobile guest purchased kombi + acquired Warren Park route → registered & auto-migrated to live PostgreSQL → verified HTTPS `ke_session` cookie (`httpOnly=true`, `secure=true`, `path=/kombi-empire`) → submitted live Beta Feedback (`201`) → logged out & wiped `localStorage`/`IndexedDB`/cookies → reloaded & logged in on Desktop → restored exact fleet, route, and cash from live PostgreSQL → returned cleanly to `/kombi-empire/` |
| **Production DB Cleanup** | `psql -d kombi_empire` cleanup post-QA | Temporary QA users/feedback deleted (`users=0`, `saves=0`, `feedback=0`) |
| **Backup & Restore Drill** | Live `pg_dump` → `kombi_empire_verify_20261126T091150Z.sql.gz` → restore into `kombi_empire_restore_test` | **PASS** — 8 public tables verified, temp DB removed |

### Live Production Defect Caught & Fixed During QA
- **Finding:** Unthrottled `Promise.all` loading of all 35 binary 3D GLB/PNG assets simultaneously triggered HTTP/2 `net::ERR_CONNECTION_RESET` bursts over slower connections, leaving the loading overlay stuck.
- **Fix:** Added a 4-worker bounded concurrency pool, exponential-backoff retries (4 attempts per asset), live `(completed/35)` progress reporting in `src/game/rendering/three/loaders/assetLoader.ts`, and Nginx gzip + immutable caching on `/kombi-empire/assets/`. Re-verified live to `0` failed requests.

---

## 3. Honest Remaining Limitations

1. **Production SMTP Not Yet Configured (`smtpConfigured: false`):** Real SMTP credentials were not supplied during this sprint. Accounts, cloud saves, cross-device sync, and beta feedback work immediately without SMTP, while **email verification and password-reset emails will not be delivered** until SMTP variables are populated in `/etc/timire/kombi-empire.env` and `kombi-empire-api` is restarted (instructions in `docs/24_LINUX_SELF_HOSTED_DEPLOYMENT.md`).
2. **Physical iOS Safari Hardware:** Mobile Safari layout and WebGL rendering were verified via responsive mobile Chromium (`390×844`, `73`–`82` DC) and Desktop Firefox/Chrome, while **physical iPhone/iPad Safari hardware testing** requires an Apple device.

---

## 4. Operational Paths & Evidence

- **Deployment & Operations Guide:** `docs/24_LINUX_SELF_HOSTED_DEPLOYMENT.md`
- **Live Screenshots:** `docs/reports/screenshots/launch/live_01_welcome_desktop.png`, `live_02_welcome_mobile.png`, `live_03_game_desktop.png`, `live_04_game_mobile.png`
- **Live QA Test Suite:** `tests/browser/live_production_qa.spec.ts` and `tests/browser/welcome_and_launch.spec.ts`
- **Server Service Logs:** `journalctl -u kombi-empire-api -n 100 --no-pager`
- **Server Backups:** `/var/backups/kombi-empire/` (cron: `/etc/cron.d/kombi-empire-backup`)
- **Nginx Pre-Change Backup:** `/etc/nginx/sites-available/timire.bak.pre-kombi-20261126T091150Z`
