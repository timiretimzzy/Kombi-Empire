# KE-UI1 — Verified Public Beta Deployment Report (RC7)

- **Deployment date:** 2026-11-30
- **Live verification follow-up:** 2026-12-01
- **Status:** **DEPLOYED** to `https://timire.co.zw/kombi-empire/` and `/kombi-empire/play/`
- **Release:** `0.9.0-rc.7 @ 258a837`
- **Authorization record:** This report records Product Owner authorization and a release-auditor `RELEASE AUTHORIZED: YES` / `PROCEED WITH CUTOVER: YES` result; the auditor decision is not separately tracked (see the current forensic conclusion).

---

## Current forensic conclusion (2026-12-01)

The reported old-UI symptom was **not caused by the live server serving a stale release**. The public play route serves the RC7 release and its KE-UI1 JS/CSS. The gap was in the earlier smoke procedure: it checked the manifest and HTML references but did not enter Open-World Driving Mode, where KE-UI1 is rendered. A fresh anonymous browser first presents the campaign/management entry flow; after starting the campaign and choosing **Drive**, the road-first HUD appears. The user’s previously open browser profile was not available for inspection, so its individual cache/tab state cannot be established.

No server correction or RC8 deployment was warranted. Ordinary and cache-busted requests returned identical play HTML, JS, and CSS hashes. Play HTML is `no-cache, must-revalidate`; the versioned assets are `public, max-age=31536000, immutable`. No service-worker registration code was found in `src/` or `public/`. The public responses identify Nginx and expose no `Age`, `Via`, or `X-Cache` header; the exact public asset bytes also match the active server files.

The deployment report records the prior release-auditor authorization, but a separate release-auditor report is not present in the tracked evidence. The current task’s deployment authorization was explicit; because the live release passed direct verification, no new release or cutover was performed.

## 1. Release identity

| Item | Value |
| --- | --- |
| Clean build commit | `258a837ccee01ebb61c5c376a8069dec7794c8b2` |
| Manifest built at | `2026-11-30T10:15:19.262Z` |
| `git.dirty` | `false` |
| Version | `0.9.0-rc.7` |
| Save schema | `12` |
| Client SHA-256 | `577356c165195d1056b8a91c42c411c470a77a0bf55eeecae2303cda316a5523` |
| Backend SHA-256 | `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` (identical to RC6) |
| Dist artifacts | 462 files / 58,110,754 bytes |
| Upload tarball SHA-256 | `beac248f2a711407026bd37b414e2c4360997c1fc9e672ee892a5dcd0a328db6` (28,894,933 bytes) |
| Release build log | `docs/evidence/ke-ui1/logs/rc7_release_build_final.log` |
| Deployment log | `docs/evidence/ke-ui1/logs/rc7_deployment.log` |
| Live smoke log | `docs/evidence/ke-ui1/logs/rc7_live_smoke.txt` |

The prior deployment record states that the release-auditor independently recomputed the client and backend hashes using `scripts/generate_build_manifest.mjs:27-58`; both matched `dist/build-manifest.json`. The upload tarball hash matched locally and remotely before staging. The separate release-auditor output is not in tracked evidence, so that sign-off claim is not independently reproducible here. Technical verification round 4 was `PASS` (`docs/reports/KE-UI1_VERIFICATION_REPORT.md`).

## 2. Backup and rollback readiness

Fresh pre-cutover backup created on the live host at `/var/backups/kombi-empire-beta/ke-rc7-precutover-20261130T101325Z/`:

- dereferenced RC6 release: `current-release-rc6.tar.gz`
- native PostgreSQL custom dump: `kombi_empire_beta.dump` (3,584,768 bytes; `pg_restore --list` reported 60 entries)
- active Nginx and service configs
- `SHA256SUMS` verified `OK` for all five artifacts

The deployment script also created its own verified pre-cutover backup at `/var/backups/kombi-empire-beta/pre-0.9.0-rc.7-20261130T102012Z/` with all checksums `OK`.

Rollback command:

```bash
sudo ln -sfn /opt/kombi-empire/releases/0.9.0-rc.6 /opt/kombi-empire/current.next
sudo mv -Tf /opt/kombi-empire/current.next /opt/kombi-empire/current
sudo systemctl restart kombi-empire-api.service
```

No schema migration or DB mutation was part of RC7. The release auditor marked a full restore-from-dump drill `NOT TESTED` but non-blocking because the backend hash is unchanged from live RC6.

## 3. Deployment sequence

The deployment script `ops/timire-beta/deploy_timire_beta.sh` ran on the authorized host with `RELEASE_TARBALL=/tmp/kombi-empire-0.9.0-rc7.tar.gz`:

1. Confirmed current release `/opt/kombi-empire/releases/0.9.0-rc.6`.
2. Created and hash-verified a fresh backup.
3. Staged `/opt/kombi-empire/releases/0.9.0-rc.7` from RC6, preserving backend and production dependencies.
4. Overlaid the audited `dist/` and `package.json`; staged manifest matched the local build exactly.
5. Switched `/opt/kombi-empire/current` atomically through `current.next`.
6. Restarted only `kombi-empire-api.service`; service returned `active` and local `/api/health` returned `{"ok":true,...}`.
7. Nginx and all sibling sites were left untouched.

No Basic Auth, password prompt, invite code or IP restriction was introduced at any step.

## 4. Anonymous live smoke evidence

All checks were anonymous HTTPS requests from the workspace and are recorded in `docs/evidence/ke-ui1/logs/rc7_live_smoke.txt`.

| URL | Status | Evidence |
| --- | ---: | --- |
| `/kombi-empire/build-manifest.json` | 200 | `0.9.0-rc.7 @ 258a837`, `dirty:false`, schema 12, exact client/backend hashes, 462 files / 58,110,754 bytes |
| `/kombi-empire/` | 200 | HTML references RC7 `main-DBqJT3y6.js`; `no-cache, must-revalidate`, HSTS, `noindex`, `nosniff`, `X-Frame-Options: DENY` |
| `/kombi-empire/play/` | 200 | HTML references RC7 `play-BUa76jte.js`; same HTML security/cache headers |
| `/kombi-empire/api/health` | 200 | `{"ok":true,"service":"kombi-empire-api","database":"postgres",...}`; `no-store` |
| `/`, `/stacked/`, `/crazy-eights/`, `/site/`, `/speed-roulette/` | 200 | Sibling sites unaffected |

`ANY_WWW_AUTHENTICATE=False`, `ANY_401=False`, `INDEX_HAS_RC7_MAIN=True`, `PLAY_HAS_RC7_PLAY=True`, `SMOKE_RESULT=PASS`.

## 5. Actual live application verification (2026-12-01)

All four required public URLs were requested anonymously and returned HTTP 200: `/kombi-empire/`, `/kombi-empire/play/`, `/kombi-empire/api/health`, and `/kombi-empire/build-manifest.json`. The live manifest still reports RC7 at `258a837`, `dirty:false`, client build SHA-256 `577356c165195d1056b8a91c42c411c470a77a0bf55eeecae2303cda316a5523`, and backend SHA-256 `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34`.

The active symlink resolves to `/opt/kombi-empire/releases/0.9.0-rc.7`; the release directory contains the served app. The loaded Nginx config maps `/kombi-empire/play/` to `/opt/kombi-empire/current/dist/play/` and hashed assets to `/opt/kombi-empire/current/dist/assets/`. The active server files and anonymous public responses have matching SHA-256 values:

| Artifact | Public URL / active file | SHA-256 |
| --- | --- | --- |
| Play HTML | `play/index.html` | `17e13f03e425bb2a001d16fd0051d421506b41f2948806ead093192796d1a56c` |
| Play JS | `assets/play-BUa76jte.js` | `cbcc0d0d4369a2b48fe94aee99145228feff6ce8201806ce78b1e63ba3edfa1b` |
| Play CSS | `assets/play-BOQ7Lifc.css` | `280a6e629069138886ab1ef4dd76090e82512a340a8339293b5130e571cb0aa9` |

`play/index.html` references those release assets. The JS includes KE-UI1 markers such as `drv-topstrip`, `drv-nav-cue`, `drv-cluster`, and `drv-drawer`; the checked-out product source has no differences from `258a837` in `src/`, `server/`, `tests/`, `public/`, the entry HTML, or package manifests. Ordinary and cache-busted requests for the play HTML, JS, and CSS returned the same status, ETag, byte count, and hash.

A production-base parity build from the current source, `$env:VITE_BASE_PATH='/kombi-empire/'; npm run build`, exited `0` and reproduced the live client build SHA-256 `577356c165195d1056b8a91c42c411c470a77a0bf55eeecae2303cda316a5523`, play asset names, and JS/CSS hashes. Its local manifest is marked `dirty:true` because this documentation/evidence follow-up is uncommitted; it is a parity check only and was not a release or deployment. The ordinary root-base build was not used for production.

Fresh Chrome contexts (Chrome `158.0.8127.37`) with no cookies and no Authorization header completed the actual gameplay path at desktop `1366×820` and mobile `390×844`. Both loaded the referenced JS/CSS with HTTP 200, rendered one top strip, one navigation cue, one instrument cluster and one contextual prompt; the mobile view also rendered touch controls with no horizontal document overflow. No page errors, console errors, or failed requests were recorded. Clicking the live `BOARD [E]` action advanced the local-only test game from `0/15` to `15/15` passengers, confirming the UI was interactive rather than a static shell.

Screenshots and machine-readable network/DOM results are retained in `docs/evidence/ke-ui1/live-verification-rc7/`:

| Evidence | SHA-256 |
| --- | --- |
| `ke-ui1-live-desktop.png` | `AF5CF469B1E341F62A166CC21A431EC8D709C51BF0E0B7BFE36DFFCC4062AECA` |
| `ke-ui1-live-desktop-interaction.png` | `6DACD02A341A7E1B9C9F9DB0F6C3C27464152F795FD7BF3324D3713633EC0199` |
| `ke-ui1-live-mobile.png` | `A35FB2CAF2AD51ED76AD5FDE0CDB8319A3BCC0E9145FAA6BAF30B469155250D1` |
| `ke-ui1-live-mobile-interaction.png` | `C96D49A152697C9678755CC9DE04E5582AAD9E0569824D20CCA158E6E3617149` |
| `verification.json` | `3E1590392C8F30198472F61BCB15D9327990630037E7D54543AA6457F400383A` |
| `live-http-verification.json` | `37C6EF6E0517C6022C0983A85DCC93B8B5E569C8DA629B8177991D7806DC662D` |

No Basic Auth, password prompt, invite code, or IP restriction is present. Nginx, sibling applications, and the database were not changed during this follow-up. The verified RC6 pre-cutover backup remains the rollback target; rollback was not exercised. Outstanding items remain the full database restore drill (`NOT TESTED`) and broader G10 unaided player sessions (`PENDING`).

## 6. Lifecycle honesty

| State | Status |
| --- | --- |
| Implemented | YES |
| Tested | YES — author-side gates complete; clean single-worker full Vitest and final-bundle browser suites pass |
| Verified | PARTIAL — round 4 source `PASS` and live UI follow-up `PASS`; historical release-audit traceability remains `NOT TESTED`. |
| Human Validated | YES for PO visual acceptance on 2026-11-30; broader `G10` five unaided sessions remain **PENDING** |
| Deployed | YES — live manifest reconciled to `0.9.0-rc.7 @ 258a837` after the recorded atomic cutover |

This report does not claim that five unaided human sessions occurred. Beta feedback intake continues under `docs/ops/BETA_FEEDBACK_REGISTER.md`.
