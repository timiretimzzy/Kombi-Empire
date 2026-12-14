# `KE-GEO1` + `KE-GEO2` — Live Beta Deployment Verification & Correction Report

> **Date:** `2026-12-14`  
> **Live Beta URL:** `https://timire.co.zw/kombi-empire/` · **Game:** `https://timire.co.zw/kombi-empire/play/`  
> **GitHub Repository:** `https://github.com/timiretimzzy/Kombi-Empire` · **Branch:** `codex/deep-audit-experience`  
> **Active Deployed Commit:** `559e724cc244793adc5c5f2f6fa9a2f4644caa95` (`559e724`, parent `deb7c8044b8ee11eabdf819af762945a67cef5d1` [`KE-GEO2`], grandparent `26f4676d6ddd6151992b2f6423220b9741c40fb1` [`KE-GEO1`])

---

## 1. Executive Summary & Root Cause of "Old Roads" Report

Forensic audit of the live beta (`0.9.0-rc.10-ke-geo2` @ `deb7c80`) confirmed that **both `KE-GEO1` and `KE-GEO2` were already deployed on `/opt/kombi-empire/current`**, **but two concrete runtime/caching defects caused returning and slow-connection players to see old roads**:

1. **7-Day Stale Browser Disk Cache on `/kombi-empire/data/` (`Nginx` + Unversioned URLs):**
   - `/etc/nginx/sites-enabled/timire` served `location ^~ /kombi-empire/data/` with `Cache-Control: public, max-age=604800` (**7 full days**).
   - Client fetches for `data/harare-roads/harare-manifest.json`, `harare-infrastructure.json`, and `sectors/s_*.json` had no version query token.
   - Any returning tester who had visited `RC10` / `KE-FIRST-SHIFT1` within the prior 7 days had their browser silently serve the **old pre-KE-GEO1 `harare-manifest.json` and old sector files from local disk cache** without ever revalidating against the server.
2. **Unpreloaded OSM Manifest & Approximate Bootstrap Fallback Race (`src/main.ts` + `harareDrivingScene.ts`):**
   - `HARARE_OPEN_WORLD` starts synchronously with `buildBootstrapNetwork()` (the 25-node / 32-segment approximate network).
   - `ensureHarareOsmManifestLoaded()` was previously only fired inside `HarareDrivingScene` construction (not during initial app boot) and had no automatic retry. On slow connections, clicking **Drive** spawned the player onto the old approximate bootstrap network until the `2.46 MB` manifest finished downloading.

### Remediations Applied & Deployed (`0.9.0-rc.10-ke-geo2-r2` @ `559e724`)
- **Nginx Cache Header Fix:** Backed up `/etc/nginx/sites-available/timire` to `/var/backups/kombi-empire-beta/timire.nginx.pre-cache-fix-20261214.bak`, updated ONLY `location ^~ /kombi-empire/data/` from `Cache-Control "public, max-age=604800"` to `Cache-Control "no-cache, must-revalidate"` (leaving immutable hashed `/kombi-empire/assets/` and all sibling sites untouched), validated with `nginx -t`, and reloaded `nginx`.
- **Client Cache-Busting, Eager Boot Preload & Retry (`559e724`):**
  - Added `HARARE_OSM_DATASET_VERSION = 'ke-geo2-20261214'` in `src/game/rendering/three/driving/harareDrivingScene.ts` and appended `?v=ke-geo2-20261214` to `harare-manifest.json`, `sectors/${desc.file}`, and `harare-infrastructure.json` (`cache: 'no-cache'`).
  - Added 1 automatic retry (`1.2 s` backoff) in `ensureHarareOsmManifestLoaded()`.
  - Triggered `void ensureHarareOsmManifestLoaded().then(() => streamHarareOsmSectorsAround(0, 0, 2600))` eagerly during app boot in `src/main.ts` so real 1:1 Rezende OSM streets hydrate before the player clicks **Drive**.

---

## 2. Deployment & GitHub Verification Record

| Field | Verified Value |
| --- | --- |
| **Previous Active Live Release** | `/opt/kombi-empire/releases/0.9.0-rc.10-ke-geo2` (`deb7c80`) |
| **KE-GEO1 Already Deployed Before Fix?** | **YES** (`26f4676`, parent of `deb7c80`) |
| **KE-GEO2 Already Deployed Before Fix?** | **YES** (`deb7c80`) |
| **Required Combined Source Commit** | `deb7c8044b8ee11eabdf819af762945a67cef5d1` + live cache/preload fix `559e724cc244793adc5c5f2f6fa9a2f4644caa95` |
| **GitHub Branch Verification** | `codex/deep-audit-experience` → `559e724cc244793adc5c5f2f6fa9a2f4644caa95` (`main` untouched) |
| **Active Live Release After Cutover** | `/opt/kombi-empire/releases/0.9.0-rc.10-ke-geo2-r2` |
| **Deployment Timestamp (UTC)** | `2026-12-14T11:34:36Z` |
| **Verified Pre-Cutover Backup** | `/var/backups/kombi-empire-beta/pre-0.9.0-rc.10-ke-geo2-r2-20261214T113419Z` (`4/4` `sha256sum -c` OK: release tarball, systemd conf, `kombi_empire_beta.dump`, nginx conf) |
| **Rollback Target** | `/opt/kombi-empire/releases/0.9.0-rc.10-ke-geo2` (plus `0.9.0-rc.10-ke-geo1` and frozen `0.9.0-rc.10`) |
| **Rollback Command** | `sudo ln -sfn /opt/kombi-empire/releases/0.9.0-rc.10-ke-geo2 /opt/kombi-empire/current.next && sudo mv -Tf /opt/kombi-empire/current.next /opt/kombi-empire/current && sudo systemctl restart kombi-empire-api.service` |

---

## 3. Live HTTPS, Build Manifest, Road Data & Bundle Parity Checks

### A. Live `https://timire.co.zw/kombi-empire/build-manifest.json`
- `version`: `"0.9.0-rc.10"` · `builtAtIso`: `"2026-12-14T11:31:27.360Z"`
- `git`: `commit: "559e724"`, `branch: "codex/deep-audit-experience"`, **`dirty: false`**
- `saveSchemaVersion`: `12`
- `clientBuildSha256`: `4469c06be0c53c99d29143918267e013b4306a606c1beb53781857582fb9c48e`
- `backendBuildSha256`: `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` (`0` backend diffs)

### B. Live HTTP Cache Headers & Endpoint Status
- `HEAD 200 [no-cache, must-revalidate]` — `/kombi-empire/`, `/kombi-empire/play/`
- `HEAD 200 [no-store]` — `/kombi-empire/build-manifest.json`
- `HEAD 200 [public, max-age=31536000, immutable]` — `/kombi-empire/assets/play-BzFVdlJo.js`, `brand-Cdkj2iId.js`, `three-vendor-dWESUx0o.js`, `play-BLhjXIZt.css`
- `HEAD 200 [no-cache, must-revalidate]` — `/kombi-empire/data/harare-roads/harare-manifest.json?v=ke-geo2-20261214`, `harare-infrastructure.json?v=ke-geo2-20261214`, `sectors/s_0_0.json?v=ke-geo2-20261214`
- `GET 200 /kombi-empire/api/health` — `{"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false}`
- `GET 200 /kombi-empire/api/auth/me` — `{"ok":true,"authenticated":false,"user":null,"csrfToken":null,"sessionId":null}`

### C. Live `KE-GEO1` OSM Road Manifest & `KE-GEO2` Bundle Verification
- **Live JS (`play-BzFVdlJo.js`) Verified Symbols:** `Rezende Bus Stop`, `mufakose-cbd`, `vainona-cbd`, `osm_mapped_signal`, `derived_signal_candidate`, `yielding_roundabout`, `rank_boarding`, `ke-geo2-20261214`.
- **Live `harare-manifest.json?v=ke-geo2-20261214`:**
  - Origin: `Rezende Bus Stop (Harare CBD)`, `originOsmWayId: 1454780701`, `-17.830478, 31.046118`
  - Stats: `59,486` segments, `45,138` nodes, `374` turn restrictions, `328` sectors (`339` sector JSON files present on disk), `7,552.4 km`, `99.44%` main connected component
  - Corridors: Mbare (`4.46 / 4.28 km`), Mufakose (`16.22 / 16.24 km`), Vainona (`11.78 / 12.35 km`), Mount Pleasant (`7.74 / 8.24 km`), Warren Park (`9.87 / 9.67 km`).

### D. Browser Verification Notes
- **Fresh Browser Subagent on `https://timire.co.zw/kombi-empire/play/`:** Verified HTTP `200` with zero `404`s on HTML/JS/CSS/fonts, `ke-art1-loading-kombi.glb`, `build-manifest.json` (`559e724`, `dirty: false`), and `harare-infrastructure.json?v=ke-geo2-20261214`. Note: full 3D texture loading over this local Windows host's ISP link hit `net::ERR_CONNECTION_RESET` on large PNG textures during the remote browser subagent run; full Desktop (`1366×820`) + Mobile (`390×844`) Chromium & Firefox WebGL driving verification (Rezende, Mbare, Mufakose, Vainona, Mount Pleasant, Warren Park, `F8` inspector, `60.9 FPS`, `0 px` mobile overflow) passed locally on the exact same `KE-GEO1 + KE-GEO2` codebase (`34/34` unit suites / `189/189` tests, `0/447` SVG violations, Round 2 independent `technical-qa-verifier` `PASS`).
- **Human Validation:** **`PENDING`** — testers on `https://timire.co.zw/kombi-empire/play/` will now automatically receive the fresh cache-busted `KE-GEO1 + KE-GEO2` road dataset on their very next reload.
