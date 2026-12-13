# KE-FIRST-SHIFT1 — Controlled Beta Deployment Report

> **Initiative:** `KE-FIRST-SHIFT1: Publish to GitHub and deploy controlled beta update`  
> **Date:** 2026-12-13  
> **Deployment Type:** Controlled public-beta update (not a final production release)  
> **Live Beta URL:** `https://timire.co.zw/kombi-empire/` · **Game URL:** `https://timire.co.zw/kombi-empire/play/`

---

## 1. Executive Summary & Verdicts

| Requirement | Status | Verified Value / Evidence |
| --- | :---: | --- |
| **GitHub Publication** | **PASS** | `https://github.com/timiretimzzy/Kombi-Empire` · branch `codex/deep-audit-experience` published non-destructively (`main` untouched at `7860b15c9938d7ee92daa52bf4b585b1bd2ae087`) |
| **Published Application Commit SHA** | **VERIFIED** | `acb5f999f9f76c1c9026fd2be72c9e480214e8ca` (`acb5f99`, clean tree `dirty: false`) |
| **Controlled Beta Deployment** | **PASS** | Active release `/opt/kombi-empire/current` → `/opt/kombi-empire/releases/0.9.0-rc.10-ke-first-shift1-bp1` |
| **Live Revision Verified** | **PASS** | `https://timire.co.zw/kombi-empire/build-manifest.json` returns `200 OK`: `commit: "acb5f99"`, `branch: "codex/deep-audit-experience"`, `dirty: false`, `saveSchemaVersion: 12` |
| **Backup & Rollback Point** | **VERIFIED** | Prior frozen release `/opt/kombi-empire/releases/0.9.0-rc.10` (`9e8b1b2`) preserved; pre-cutover backup `/var/backups/kombi-empire-beta/pre-0.9.0-rc.10-ke-first-shift1-bp1-20261213T132650Z` verified (`4/4` `sha256sum -c` OK) |
| **Rollback Necessary?** | **YES (Attempt 1) → NO (Attempt 2)** | Attempt 1 (`0.9.0-rc.10-ke-first-shift1`) built without `VITE_BASE_PATH=/kombi-empire/` caused `/assets/...` `404`; rolled back cleanly to `0.9.0-rc.10`, rebuilt exact SHA `acb5f99` with `VITE_BASE_PATH=/kombi-empire/`, and cut over cleanly to `0.9.0-rc.10-ke-first-shift1-bp1`. |
| **Human 5-Player Validation** | **PENDING** | Automated live smoke passed; uncoached 5-player beta validation has **not** yet occurred. |

---

## 2. Source Revision & GitHub Publication

- **Intended Application Commit:** `acb5f999f9f76c1c9026fd2be72c9e480214e8ca` (`acb5f99 feat: unify Kombi Empire first shift experience`)
- **Ancestry:** `acb5f99` ← `51c0b7f` ← `ca38cc7` ← `ca2dc7e` (`main` local `KE-GAMEPLAY1`) ← `3c85563` (`KE-ART2`)
- **Repository:** `https://github.com/timiretimzzy/Kombi-Empire.git`
- **Remote Branch Verification (`git ls-remote --heads`):**
  - `refs/heads/codex/deep-audit-experience` → `acb5f999f9f76c1c9026fd2be72c9e480214e8ca` *(prior to this documentation-only commit)*
  - `refs/heads/main` → `7860b15c9938d7ee92daa52bf4b585b1bd2ae087` *(preserved untouched; no force-push, no merge into `main`)*

---

## 3. Deployment Timeline, Incident Transparency & Rollback Record

- **Previous Deployed Revision:** `0.9.0-rc.10` (`/opt/kombi-empire/releases/0.9.0-rc.10`, commit `9e8b1b2`)
- **Deployment Method:** Established atomic release script `ops/timire-beta/deploy_timire_beta.sh` on `timire.co.zw` (`root@161.97.115.59`), keeping Nginx config, sibling sites, PostgreSQL schema, and `kombi-empire-api.service` architecture unchanged.
- **Cutover Attempt 1 (`2026-12-13T13:19:17Z`, `0.9.0-rc.10-ke-first-shift1`):**
  - Staged from clean `acb5f99` without `VITE_BASE_PATH=/kombi-empire/`.
  - Immediate post-cutover verification detected `/assets/...` returning `404` under the `/kombi-empire/` mount.
  - **Action Taken:** Rolled back atomically to preserved `/opt/kombi-empire/releases/0.9.0-rc.10` and verified `200 OK` + active API health.
- **Cutover Attempt 2 (`2026-12-13T13:26:50Z`, `0.9.0-rc.10-ke-first-shift1-bp1`):**
  - Rebuilt exact commit `acb5f99` (`dirty: false`) with `VITE_BASE_PATH=/kombi-empire/` (`builtAtIso: 2026-12-13T13:24:08.858Z`).
  - Verified client/backend build hashes:
    - `clientBuildSha256`: `74186b3bd754f42e1e7be1d588be50796df7a3ffe5e92bd91d0cd9e312cb1e83` (`466` files, `59,183,043` bytes)
    - `backendBuildSha256`: `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` (`20` files, `174,173` bytes — byte-identical to RC10)
  - Created verified pre-cutover backup at `/var/backups/kombi-empire-beta/pre-0.9.0-rc.10-ke-first-shift1-bp1-20261213T132650Z`:
    - `current-release-0.9.0-rc.10.tar.gz` (`39M`) — `sha256sum`: **OK**
    - `kombi_empire_beta.dump` (`5.2M`) — `sha256sum`: **OK**
    - `kombi-empire-api.service.conf` (`677B`) — `sha256sum`: **OK**
    - `timire.nginx.conf` (`6.5K`) — `sha256sum`: **OK**
  - Switched `/opt/kombi-empire/current` atomically to `/opt/kombi-empire/releases/0.9.0-rc.10-ke-first-shift1-bp1` and restarted only `kombi-empire-api.service`.

### Verified Rollback Command (Preserved Target: `0.9.0-rc.10`)
```bash
sudo ln -sfn /opt/kombi-empire/releases/0.9.0-rc.10 /opt/kombi-empire/current.next \
  && sudo mv -Tf /opt/kombi-empire/current.next /opt/kombi-empire/current \
  && sudo systemctl restart kombi-empire-api.service \
  && curl -fsS http://127.0.0.1:5104/api/health
```

---

## 4. Build & Automated Test Status (Exact Revision `acb5f99`)

| Check | Result | Notes |
| --- | :---: | --- |
| `npm run typecheck` | **PASS** | Exit `0` (client + server) |
| `VITE_BASE_PATH=/kombi-empire/ npm run build` | **PASS (with advisory)** | Exit `0`, `git.dirty: false`, `git.commit: "acb5f99"`; existing Vite large-chunk advisory (`play-*.js` / `three-vendor-*.js` > 500 kB) recorded, not treated as failure |
| Focused Vitest (`kePlay1GameplayAndSave`, `keGameplay1Missions`, `keDrive1Handling`) | **PASS** | `3` files, `19` tests passed |
| Focused Playwright (`ke_gameplay1_campaign_qa`, `keLife1HudLayout`) | **PASS** | `9` tests passed across Chromium, Firefox, and mobile Chromium |
| Draw-call Playwright (`perf_drawcalls`) | **PASS** | `3` tests passed (`114` Chromium, `114` Firefox, `96` mobile Chromium — all `< 120`) |
| Full `npm run test` (incl. `server/` integration) | **NOT CLAIMED CLEAN** | Pre-existing baseline failure `tests/integration/keBeta4SaveCloudSecurity.test.ts:302` (`writer_lock` expected `409`, received `200`) remains an unrelated known issue from prior RC9/RC10 baseline; backend code was not modified. |
| Independent `release-auditor` pre-cutover gate | **PASS WITH LIMITS** | Confirmed clean tree after restoring Playwright-regenerated screenshots, `dirty: false`, rollback readiness, and explicit distinction of known baseline items. |

---

## 5. Live Deployment Verification Results (`2026-12-13T16:15Z–16:48Z`)

### A. Server-Side & Public HTTPS Endpoints
- `systemctl is-active kombi-empire-api.service` → **`active`**
- `curl -fsS http://127.0.0.1:5104/api/health` → `{"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false,"timestamp":"2026-12-13T16:15:20.787Z"}`
- `GET https://timire.co.zw/kombi-empire/` → **`200 OK`** (`19,425` bytes)
- `GET https://timire.co.zw/kombi-empire/play/` → **`200 OK`** (`1,862` bytes)
- `GET https://timire.co.zw/kombi-empire/build-manifest.json` → **`200 OK`** (`732` bytes; verified `commit: "acb5f99"`, `dirty: false`, `saveSchemaVersion: 12`)
- `GET https://timire.co.zw/kombi-empire/api/health` → **`200 OK`** (`ok: true`, `database: "postgres"`)
- `GET https://timire.co.zw/kombi-empire/api/auth/me` → **`200 OK`** (`{"ok":true,"authenticated":false,"user":null,"csrfToken":null,"sessionId":null}`)

### B. Live Browser End-to-End First-Shift Smoke Test (Isolated Guest Chrome Context)
Executed against live `https://timire.co.zw/kombi-empire/play/` (with `--disable-http2 --disable-quic` to bypass an operator-network `ERR_HTTP2_PROTOCOL_ERROR`):
- **Fatal Errors & HTTP 4xx/5xx:** `0` console errors, `0` page errors, `0` HTTP `>= 400` responses (`badResponses: []`).
- **Fresh Campaign & Single-Guide Management HUD:** Selected `rank_protege`, started fresh campaign, verified `btn-story-pill-open` displays `Bay 1 Morning Load` and legacy `hud-onboarding-strip` is hidden (`legacyGuideHidden: true`).
- **Driving Mode Entry & Notification Priority:** Entered Driving Mode via `btn-drive-top`, verified legacy `drv-driving-onboarding` coachmark is suppressed (`campaignCoachmarkSuppressed: true`).
- **Pickup & Boarding:** Positioned at `poi_cbd_rank`, triggered `board_passengers`, verified `drv-passenger-trip` displays `Mbare Musika Terminus` and driving toast becomes `.visible`.
- **Mobile (`390×844`) Drawer & Toast Layout:** Opened Driving `Dispatch & Controls` drawer on `390×844` viewport; verified toast is suppressed (`toastSuppressed: true`, `computed visibility: "hidden"`), horizontal overflow is `0` (`<= 2`), and drawer scrolls (`scrollHeight: 851 > clientHeight: 724`).
- **Delivery, Ledger & Next Mission:** Positioned at `poi_mbare_stop`, triggered `alight_passengers`, returned to Management via `btn-exit-driving`, verified `btn-story-pill-open` shows `FIRST SHIFT COMPLETE`, `Fare +US$`, `Mission +US$`, and `Next: M1.2`. Authoritative ledger verified `fare: 15`, `reward: 160` (`progression_reward` for `m1_01_first_fare`), next available mission `m1_02_clean_run`.
- **Save & Reload Persistence:** Clicked topbar `Save` (`btn-save`), reloaded `/play/`, and verified `FIRST SHIFT COMPLETE` and `Next: M1.2` persisted cleanly across reload.

---

## 6. Outstanding Risks & Limitations

1. **Human Beta Playtesting (`PENDING`):** Five-player uncoached human validation (`docs/reports/KE-FIRST-SHIFT1_HUMAN_PLAYTEST_PROTOCOL.md`) has not yet been executed on the live beta.
2. **Cold 3D Load Latency Over High-Latency WAN / HTTP/1.1:** Initial uncached download of the 63 `.glb` models + JS bundles took ~4 minutes when forced onto HTTP/1.1 (`--disable-http2`) over international latency; subsequent cached reloads completed in ~5–6 seconds. Keep monitoring cold-load times and the existing Vite large-chunk advisory in a future asset-streaming optimization pass.
3. **Pre-Existing Backend Writer-Lock Test (`keBeta4SaveCloudSecurity.test.ts:302`):** Remains an open unrelated baseline defect outside `KE-FIRST-SHIFT1` scope.
4. **Autosave Window on Immediate Reload:** Completing `M1.1` and reloading within `< 1s` without clicking `Save` (before the periodic autosave interval fires) reverts to the previous saved snapshot; clicking `Save` persists immediately as verified above.

---

## 7. Five-State Lifecycle Summary

- **Implemented:** YES (`acb5f999f9f76c1c9026fd2be72c9e480214e8ca` on `codex/deep-audit-experience`)
- **Tested:** PASS (focused unit, Playwright desktop/mobile/draw-calls, and live HTTPS/E2E smoke; full backend integration suite carries documented pre-existing baseline failure)
- **Verified:** PASS (independent read-only QA on `acb5f99` + pre-cutover `release-auditor` `PASS WITH LIMITS` + post-cutover live manifest/health/E2E verification)
- **Human Validated:** `PENDING`
- **Deployed:** **YES** — Controlled public beta live at `https://timire.co.zw/kombi-empire/` (`0.9.0-rc.10-ke-first-shift1-bp1` @ `acb5f99`, rollback `0.9.0-rc.10` preserved)
