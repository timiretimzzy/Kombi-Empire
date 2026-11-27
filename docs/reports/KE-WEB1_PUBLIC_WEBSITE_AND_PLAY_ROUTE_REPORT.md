# Kombi Empire — `KE-WEB1` Public Website & `/play/` Route Correction Report (`v0.9.0-rc.3`)

**Date:** 2026-11-27  
**Status:** **`ACCEPTED` — LIVE PUBLIC BETA VERIFIED AT `https://timire.co.zw/kombi-empire/` & `https://timire.co.zw/kombi-empire/play/`**  
**Active Server Release:** `/opt/kombi-empire/releases/0.9.0-rc.3` (via `/opt/kombi-empire/current`)  
**Reconciled Git Commit:** `b768c83` (`git.dirty: false` in live `build-manifest.json`)  
**Verified Live Build Hashes (`/kombi-empire/build-manifest.json`):**
- `version`: `"0.9.0-rc.3"`
- `clientBuildSha256`: `f667a5849bdee5af99e597edd974e66dfe789f7d4affd0a958bdde3ac03cbe4e`
- `backendBuildSha256`: `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` *(bit-for-bit identical to `0.9.0-rc.2` — zero backend/database/simulation changes)*

---

## 1. Forensic Root Cause of the Old `/play/` Experience & Previous `401`
Full delivery-path tracing across DNS (`timire.co.zw` A `161.97.115.59`, `www.timire.co.zw` CNAME `timire.co.zw`, zero `AAAA` record, zero CDN proxy), all 11 `/etc/nginx/sites-enabled/*` virtual hosts, filesystem directories, service workers (`0` registered or present on disk), and live HTTP responses established the exact timeline and root causes:

1. **Why the external check hit `401`:** During `KE-DEPLOY2` (`13:25–14:48 UTC`), Nginx served `auth_basic` on `/kombi-empire*`. That restriction was permanently removed and `/etc/nginx/htpasswd-kombi-beta` was deleted in `KE-DEPLOY3` (`14:48 UTC`), after which all anonymous requests return `HTTP 200` with zero `WWW-Authenticate` header.
2. **Why `/kombi-empire/` and `/kombi-empire/play/` looked like the old site:**
   - The landing page (`index.html`) deployed in `0.9.0-rc.2` was still the unmodified **`2026-11-26` (`D26`)** landing page (`20,253` bytes, identical size to legacy `/var/www/kombi-empire/dist/index.html`) with the old `US$11,200 / 3 Kombis` hero screenshot, zero mention of Driving Mode, and developer jargon.
   - Inside `/etc/nginx/sites-available/timire`, `location ^~ /kombi-empire/play/` used `try_files $uri $uri/ /kombi-empire/play/index.html;` combined with `alias` (a known Nginx `alias + try_files` edge case) and `Cache-Control: no-cache` without `must-revalidate`.
   - Verified directly on disk and over HTTPS that Nginx was NOT serving legacy `/var/www/kombi-empire/dist/play/index.html` (`play-DeRZ48oN.js`), and now unambiguously serves `/opt/kombi-empire/current/dist/play/index.html` referencing **`/kombi-empire/assets/play-Csg5BXds.js`** (`899.87 kB`, containing `0.9.0-rc.3`, `First Light`, `harare-manifest.json`, and Driving Mode) with `Cache-Control: no-cache, must-revalidate` and clean `try_files $uri $uri/ =404;`.

---

## 2. Build Identity Reconciliation (`eb36dca` vs `38d7087` → Clean `b768c83`)
- **Cause of the RC2 Discrepancy:** `eb36dca` was the frozen `0.9.0-rc.2` application commit; `38d7087` (`KE-BETA6`) added only `ops/staging/`, `scripts/staging/`, and `docs/` (`0` source changes, proven by `git diff --stat eb36dca 38d7087` and identical `backendBuildSha256 = 1f9970ab1dfe...`). When `VITE_BASE_PATH=/kombi-empire/ npm run build` ran at HEAD `38d7087`, `build-manifest.json` recorded `38d7087`.
- **Permanent Resolution in `KE-WEB1`:** Cut clean release **`v0.9.0-rc.3`** at commit **`b768c83`**, committed ALL source/landing-page changes BEFORE building so `dist/build-manifest.json` records `"version": "0.9.0-rc.3"`, `"git.commit": "b768c83"`, `"git.dirty": false` — matching the deployed `/opt/kombi-empire/releases/0.9.0-rc.3/` directory 1-to-1.

---

## 3. Exact Files & Nginx Configuration Changed
- **Landing Page & Real In-Engine Media:**
  - [index.html](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/index.html) — full commercial player-focused rewrite across all 6 sections (Hero, What the Game Is, Build Your Business, Take the Wheel, Your Campaign, Public Beta + concise FAQ).
  - Added 4 real in-engine JPEGs from verified gameplay builds: `public/media/harare-driving-cbd.jpg` (`138 KB`), `public/media/harare-cockpit-rhd.jpg` (`89 KB`), `public/media/harare-sunset-mbare.jpg` (`77 KB`), `public/media/harare-campaign-story.jpg` (`144 KB`).
- **Version Alignment (`0.9.0-rc.3`, zero gameplay/simulation/DB changes):**
  - `package.json`, `src/game/telemetry/betaTelemetry.ts`, `src/game/ui/accountModal.ts`.
- **Nginx Configuration (`/etc/nginx/sites-available/timire` & [nginx-timire-kombi-empire-beta.conf.snippet](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/timire-beta/nginx-timire-kombi-empire-beta.conf.snippet)):**
  - Upgraded HTML entrypoints (`/kombi-empire/` and `/kombi-empire/play/`) to `Cache-Control: no-cache, must-revalidate`.
  - Replaced `try_files $uri $uri/ /kombi-empire/play/index.html;` with clean `try_files $uri $uri/ =404;` alongside `alias /opt/kombi-empire/current/dist/play/;` and `index index.html;`.
  - Retained `Cache-Control: public, max-age=31536000, immutable` on `/kombi-empire/assets/`, `public, max-age=604800` on `/kombi-empire/data/`, `no-store` on `/kombi-empire/build-manifest.json`, `Strict-Transport-Security: max-age=31536000`, `X-Robots-Tag: noindex, nofollow, noarchive`, and **zero `auth_basic` directives**.

---

## 4. Before-and-After Landing Page Screenshots (Directly Inspected)
- **Before (Old D26 Copy & Hero):** [00_before_welcome_desktop.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-web1/00_before_welcome_desktop.png)
- **After (Full Desktop Page, Local QA):** [01_after_welcome_desktop_full.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-web1/01_after_welcome_desktop_full.png)
- **After (Mobile Viewport, Local QA):** [02_after_welcome_mobile.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-web1/02_after_welcome_mobile.png)
- **Live Hosted on `https://timire.co.zw/kombi-empire/` (Desktop, Anonymous):** [03_live_timire_welcome_desktop.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-web1/03_live_timire_welcome_desktop.png)
- **Live Hosted on `https://timire.co.zw/kombi-empire/` (Mobile `390×844`, Anonymous):** [04_live_timire_welcome_mobile.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-web1/04_live_timire_welcome_mobile.png)

---

## 5. Final Landing Page Copy Summary (Verified Zero Dev Jargon / Zero AI Filler)
- **Title:** `Kombi Empire — Harare Transport Tycoon & Driving Game`
- **Hero:** `RUN HARARE'S KOMBI ROUTES.` — *"Build a commuter transport business in Harare and get behind the wheel yourself. Start with a single battered kombi, manage routes, fuel, repairs, and crews, and drive your own vehicles through the city's streets."* — Primary CTA: **`PLAY NOW →`** (`./play/`).
- **What the Game Is:** *"Manage the Company, Then Take the Wheel"* — explains switching between city management and driving any fleet kombi yourself, alongside the 3 HiAce generations (`1998 H100 High-Roof`, `2007 H200 Siyaya`, `2018 Quantum`).
- **01 / Build Your Business:** *"Grow From One Ageing Kombi to a City-Wide Fleet"* — fares, fuel, tyre wear, repairs, staff shifts, 3D garage upgrades, Central Rank & depot facilities, VID/ZINARA/PSV compliance, and rival operators.
- **02 / Take the Wheel:** *"Drive Across Greater Harare Yourself"* — real Greater Harare road network across 16 districts, RHD cockpit/chase/hood views, left-hand traffic, potholes, fuel/workshop stops, day/sunset/night/rain, and direct connection to company finances.
- **03 / Your Campaign:** *"Missions, Decisions, and a Reputation You Earn"* — 12 story chapters, recurring Harare characters, timed driving contracts, lasting consequences, and conduct-driven reputation.
- **Public Beta & Concise FAQ:** Honest free browser beta note, local + optional cloud saves, Desktop Chrome/Edge/Firefox (`Low` preset tip for older laptops), and in-game `Account → Feedback` reporting. Automated scan confirmed `hasDevJargon: false` (zero mentions of PostgreSQL, IndexedDB, WebGL draw calls, Blender, Git, or schema versions).

---

## 6. Fresh & Returning Browser Test Results (Real Chrome, Zero Auth)
Executed directly against live `https://timire.co.zw/kombi-empire/` and `https://timire.co.zw/kombi-empire/play/` (`exit code 0`):
```json
{
  "freshHomeStatus": 200,
  "freshPlayStatus": 200,
  "freshPlayScript": "/kombi-empire/assets/play-Csg5BXds.js",
  "fresh401s": 0,
  "returningPlayStatus": 200,
  "returningPlayScript": "/kombi-empire/assets/play-Csg5BXds.js",
  "returning401s": 0,
  "swRegistrations": 0,
  "mobOverflow": false,
  "homeData": {
    "title": "Kombi Empire — Harare Transport Tycoon & Driving Game",
    "h1": "RUN HARARE'S\n              KOMBI ROUTES.",
    "cta": "PLAY NOW →",
    "hasDevJargon": false
  }
}
```

---

## 7. Anonymous External & Origin HTTPS Verification Results
All requests executed with **zero authentication headers, zero cookies, and zero credentials**:
- `https://timire.co.zw/kombi-empire/` → **`200`** (`20,619` bytes, `no-cache, must-revalidate`)
- `https://timire.co.zw/kombi-empire/play/` → **`200`** (`1,821` bytes, `no-cache, must-revalidate`, mounts `play-Csg5BXds.js`)
- `https://timire.co.zw/kombi-empire/play/index.html` → **`200`** (`1,821` bytes, `no-cache, must-revalidate`)
- `https://timire.co.zw/kombi-empire/api/health` → **`200`** (`{"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false}`, `no-store`)
- `https://timire.co.zw/kombi-empire/build-manifest.json` → **`200`** (`0.9.0-rc.3 @ b768c83`, `dirty: false`, `no-store`)
- `https://timire.co.zw/kombi-empire/assets/play-Csg5BXds.js` → **`200`** (`899,871` bytes, `public, max-age=31536000, immutable`)
- `https://timire.co.zw/kombi-empire/assets/models/vehicles/hiace_old_h100.glb` → **`200`** (`607,824` bytes, `immutable`)
- `https://timire.co.zw/kombi-empire/data/harare-roads/harare-manifest.json` → **`200`** (`2,375,106` bytes, `public, max-age=604800`)
- `https://timire.co.zw/kombi-empire/media/harare-driving-cbd.jpg`, `harare-cockpit-rhd.jpg`, `harare-campaign-story.jpg` → **`200`**

---

## 8. Gameplay Verification Results (`0.9.0-rc.3`)
- `npx playwright test tests/browser/welcome_and_launch.spec.ts --project=chromium --workers=1` → **`1/1` PASS** (`26.3s`): verified desktop (`1440×900`), tablet (`820×1180`), and mobile (`390×844`) zero overflow & zero broken images, clicked `PLAY NOW` → `/play/`, booted 3D WebGL game, started fresh campaign, returned to welcome page with `CONTINUE YOUR EMPIRE`, `0` console errors.
- `npx playwright test tests/browser/fresh_device_beta_qa.spec.ts --project=chromium --workers=1` → **`1/1` PASS** (`1.2m`): verified fresh-device First-Launch modal, from-zero Day 1 campaign, Management Mode, Driving Mode, save-slot protection, reload persistence, and mobile layout with `0` console errors.

---

## 9. Confirmation: Databases, Saves & Sibling Applications Untouched
- `kombi_empire_beta` and `kombi_empire` databases untouched (pre-upgrade backup taken at `/var/backups/kombi-empire-beta/kombi_empire_beta_pre_rc3_20261127T154634Z.dump`).
- `kombi-empire-api.service`: `active`.
- Root & sibling sites verified **`HTTP 200`** untouched: `https://timire.co.zw/`, `/stacked/`, `/crazy-eights/`, `/site/`.

---

## 10. Rollback Instructions
Previous release `/opt/kombi-empire/releases/0.9.0-rc.2/` and pre-RC3 Nginx config (`/var/backups/kombi-empire-beta/timire.nginx.pre-rc3-20261127T154634Z.bak`) remain intact on `161.97.115.59`:
```bash
sudo ln -sfn /opt/kombi-empire/releases/0.9.0-rc.2 /opt/kombi-empire/current
sudo cp -a /var/backups/kombi-empire-beta/timire.nginx.pre-rc3-20261127T154634Z.bak /etc/nginx/sites-available/timire
sudo nginx -t && sudo systemctl reload nginx
sudo systemctl restart kombi-empire-api.service
```
