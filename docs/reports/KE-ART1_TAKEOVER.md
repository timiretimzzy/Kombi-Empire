# KE-ART1 Takeover — Live Public Beta Status (`0.9.0-rc.10`, Reconciled under KE-ART2)

> **Reconciliation Note (2026-12-06):** The original December 1 takeover draft predated RC8 (`c6fc5f4`), RC9 (`f4c3820`), and RC10 (`9e8b1b2`). Direct server and external HTTP verification under `KE-ART2` confirmed that **all KE-ART1 features and assets are already live in `0.9.0-rc.10`** alongside `KE-UX1`, frozen `KE-DRIVE1` driving physics, and `HUD-C1`.

## Live Public Beta Endpoints (`0.9.0-rc.10 @ 9e8b1b2`)

- Landing: `https://timire.co.zw/kombi-empire/` (`HTTP 200`, anonymous)
- Play: `https://timire.co.zw/kombi-empire/play/` (`HTTP 200`, anonymous)
- Health: `https://timire.co.zw/kombi-empire/api/health` (`HTTP 200`, PostgreSQL `ok: true`)
- Manifest: `https://timire.co.zw/kombi-empire/build-manifest.json` (`0.9.0-rc.10 @ 9e8b1b2`, `dirty: false`, client SHA `bbfd44c96650bb729280e9420863bba2b4b7cbf92c24444a39019db61529b7d9`)
- Live KE-ART1 Assets:
  - `https://timire.co.zw/kombi-empire/assets/models/vehicles/ke-art1-loading-kombi.glb` (`HTTP 200`, `641,296` B, SHA `c8562dd0…`)
  - `https://timire.co.zw/kombi-empire/fonts/bungee-regular.ttf` (`HTTP 200`, `118,996` B, SHA `c4f5361c…`)
  - `https://timire.co.zw/kombi-empire/assets/brand-Cdkj2iId.js` (`2,844` B, SHA `d6a8f937…`)

## Completed & Verified (`KE-ART1` + `KE-ART2` Closure)

- Licensed `Bungee` / `Inter` / `IBM Plex Mono` typography and Canvas 2D brand mark live and verified (`01_live_landing_desktop.png`).
- Blender-authored loading kombi (`ke-art1-loading-kombi.glb`) rendered through the shared Three.js game renderer (`data-renderer-mode="shared-game-renderer"`) with bounded wait, abort, and late-response disposal (`02_live_loading_desktop.png`, `keArt1BrandLoadingControls.spec.ts` `4/4` PASS).
- Rendered 3-spoke mobile steering wheel + brake/gas pedals verified; stale `keLife1HudLayout.spec.ts` assertion updated cleanly to assert `2` pedals + `2` wheel hit zones = `4` visible targets (`>= 44 px`), passing `1/1`.
- Zero-SVG guard (`scripts/check-no-svg-game-ui.mjs`: `0` SVGs across 435 files; `tests/unit/noSvgGameUi.test.ts`: `1/1`), `npm run typecheck`, and `perf_drawcalls.spec.ts` (`97`/`114` DC `< 120`) all PASS.
- Independent read-only `technical-qa-verifier` (`PASS`) and `release-auditor` (`KE-ART1 LIVE PARITY: PASS`, `NEW DEPLOYMENT NEEDED: NO`) completed.

## Remaining / Transparently Recorded

- `G10 Human Validation`: **PENDING** — ready for Product Owner & beta-tester evaluation on live `0.9.0-rc.10`.
- `tests/integration/keBeta4SaveCloudSecurity.test.ts:302`: pre-existing untouched `server/` writer-lock assertion (`expected 200 to be 409`), unrelated to `KE-ART1`.
- `tests/integration/keBeta2LongTermEconomy.test.ts`: sensitive to concurrent Chromium CPU load (timed out by 3–9 s during full parallel run; passes standalone per RC10 baseline).
- Firefox browser parity remains unexecuted in this pass.

## Rollback

Live release `0.9.0-rc.10` preserves frozen `0.9.0-rc.9` and verified pre-cutover backup `/var/backups/kombi-empire-beta/pre-0.9.0-rc.10-20261206T111509Z/` (release tarball, Nginx config, systemd unit, and PostgreSQL dump):

```bash
sudo ln -sfn /opt/kombi-empire/releases/0.9.0-rc.9 /opt/kombi-empire/current.next \
  && sudo mv -Tf /opt/kombi-empire/current.next /opt/kombi-empire/current \
  && sudo systemctl restart kombi-empire-api.service
```
