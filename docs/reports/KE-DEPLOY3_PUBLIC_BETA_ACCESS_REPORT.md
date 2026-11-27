# Kombi Empire — `KE-DEPLOY3` Public Beta Access Restoration Report

**Date:** 2026-11-27  
**Status:** **`ACCEPTED` — PUBLICLY ACCESSIBLE WITHOUT HTTP AUTHENTICATION**  
**Live Public Beta URL:** `https://timire.co.zw/kombi-empire/`  
**Direct 3D Game URL:** `https://timire.co.zw/kombi-empire/play/`  
**Public API Health Endpoint:** `https://timire.co.zw/kombi-empire/api/health`  
**Release Version:** `kombi-empire@0.9.0-rc.2` *(unchanged — zero application code, database, or save modifications)*

---

## 1. Root Cause of the `401 Unauthorized`
During `KE-DEPLOY2`, `auth_basic "Kombi Empire Closed Beta";` and `auth_basic_user_file /etc/nginx/htpasswd-kombi-beta;` directives were added across all six `/kombi-empire*` Nginx location blocks inside `/etc/nginx/sites-available/timire` on `vmi3038632` (`161.97.115.59`). Any visitor opening `https://timire.co.zw/kombi-empire/` without Basic Auth credentials was immediately blocked by Nginx with `HTTP 401 Unauthorized` and a browser credential popup.

---

## 2. Exact Nginx Configuration Changes & Removed Restrictions
- **Pre-Change Backup Saved:** `/var/backups/kombi-empire-beta/timire.nginx.pre-deploy3-20261127T144812Z.bak`
- **Removed Directives (`12` lines total across all 6 `/kombi-empire*` location blocks):**
  - Removed all `6` occurrences of `auth_basic "Kombi Empire Closed Beta";`
  - Removed all `6` occurrences of `auth_basic_user_file /etc/nginx/htpasswd-kombi-beta;`
- **Removed Credential Files:** Confirmed `0` remaining references to `htpasswd-kombi-beta` anywhere under `/etc/nginx/`, then permanently deleted `/etc/nginx/htpasswd-kombi-beta` and `/root/.kombi-beta-gate-credentials`.
- **Preserved Protections:** HTTPS TLS 1.2/1.3, `Strict-Transport-Security: max-age=31536000`, `X-Robots-Tag: noindex, nofollow, noarchive` (non-blocking beta search-engine tag), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `proxy_set_header X-Forwarded-For $remote_addr`, `autoindex off`, gzip + immutable asset caching, `kombi-empire-api.service`, `kombi_empire_beta` database, and in-game optional guest/account cloud saves.
- **Validation & Reload:** `nginx -t` (`syntax is ok`, `test is successful`) → `systemctl reload nginx` (`exit code 0`).
- **Repo Operational Template Synced:** Removed `auth_basic` / `htpasswd` from [ops/timire-beta/nginx-timire-kombi-empire-beta.conf.snippet](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/timire-beta/nginx-timire-kombi-empire-beta.conf.snippet).

---

## 3. Live Anonymous HTTPS Verification Results (ZERO Auth Headers, ZERO Cookies, ZERO Credentials)

Verified live after Nginx reload with completely unauthenticated requests (both server-side and external workstation `curl.exe`):

| URL | Anonymous HTTP Status | `WWW-Authenticate` Header | Size (bytes) | Security Headers Verified |
| --- | --- | --- | --- | --- |
| `https://timire.co.zw/kombi-empire/` | **`200`** | `NONE` | `20,253` | HSTS (`31536000`), `X-Robots-Tag: noindex, nofollow, noarchive` |
| `https://timire.co.zw/kombi-empire/play/` | **`200`** | `NONE` | `1,821` | HSTS (`31536000`), `X-Robots-Tag: noindex, nofollow, noarchive` |
| `https://timire.co.zw/kombi-empire/api/health` | **`200`** | `NONE` | `124` | HSTS (`31536000`), `{"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false}` |
| `https://timire.co.zw/kombi-empire/build-manifest.json` | **`200`** | `NONE` | `708` | `version: "0.9.0-rc.2"`, `clientBuildSha256: ec4177f9...`, `backendBuildSha256: 1f9970ab...` |
| `https://timire.co.zw/kombi-empire/assets/models/vehicles/hiace_old_h100.glb` | **`200`** | `NONE` | `607,824` | HSTS (`31536000`), `X-Robots-Tag: noindex` |
| `https://timire.co.zw/kombi-empire/assets/textures/environment/harare_asphalt_albedo.png` | **`200`** | `NONE` | `304,877` | HSTS (`31536000`), `X-Robots-Tag: noindex` |
| `https://timire.co.zw/kombi-empire/data/harare-roads/harare-manifest.json` | **`200`** | `NONE` | `2,375,106` | HSTS (`31536000`), `X-Robots-Tag: noindex` |

---

## 4. Clean Anonymous Real Browser Verification (NO HTTP Auth Popup)
Executed a fresh Chromium session with **zero `httpCredentials`, zero cookies, and zero `Authorization` headers** directly against `https://timire.co.zw/kombi-empire/` and `https://timire.co.zw/kombi-empire/play/` (`exit code 0`):

```json
{
  "homeStatus": 200,
  "homeTitle": "Kombi Empire — Harare Transport Tycoon (Public Beta)",
  "playStatus": 200,
  "playTitle": "Play Kombi Empire — Harare Transport Tycoon (Public Beta)",
  "loadingText": "KOMBI EMPIRE",
  "auth401Count": 0,
  "okAssetsSample": [
    "/kombi-empire/",
    "/kombi-empire/assets/main-B0QeaHwq.js",
    "/kombi-empire/assets/main-CM0VOC_-.css",
    "/kombi-empire/assets/modulepreload-polyfill-BTn-X1SE.js",
    "/kombi-empire/media/harare-rank-closeup.jpg",
    "/kombi-empire/media/fleet-trio-blender.jpg"
  ]
}
```
Confirmed **`auth401Count: 0`**, no Basic Auth dialog, welcome page renders cleanly, and `/kombi-empire/play/` boots directly into `#game-canvas` and the `KOMBI EMPIRE` 3D loader.

---

## 5. Unrelated Websites Regression Verification (`PASS`)
Verified live after Nginx reload — completely untouched:
- `https://timire.co.zw/` → **`HTTP 200`** (`1,854` bytes)
- `https://timire.co.zw/stacked/` → **`HTTP 200`** (`1,894` bytes)
- `https://timire.co.zw/crazy-eights/` → **`HTTP 200`** (`918` bytes)
- `https://timire.co.zw/site/` → **`HTTP 200`** (`1,169` bytes)

---

## 6. Rollback Instructions
Pre-change Nginx configuration is preserved at `/var/backups/kombi-empire-beta/timire.nginx.pre-deploy3-20261127T144812Z.bak` (and pre-cutover `D26` backup remains at `/var/backups/kombi-empire-beta/pre-cutover-20261127T131909Z/`). Note that `/etc/nginx/htpasswd-kombi-beta` was deleted, so restoring the `pre-deploy3` Nginx file would only be done if a fresh htpasswd file were intentionally re-provisioned; to roll back to the prior `D26` public deployment instead:
```bash
sudo cp -a /var/backups/kombi-empire-beta/pre-cutover-20261127T131909Z/timire.nginx.bak /etc/nginx/sites-available/timire
sudo nginx -t && sudo systemctl reload nginx
```
