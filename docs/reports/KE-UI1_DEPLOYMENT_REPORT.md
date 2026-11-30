# KE-UI1 — Verified Public Beta Deployment Report (RC7)

- **Date:** 2026-11-30
- **Status:** **DEPLOYED** to `https://timire.co.zw/kombi-empire/` and `/kombi-empire/play/`
- **Release:** `0.9.0-rc.7 @ 258a837`
- **Authorization:** Product Owner authorized deployment of the next verified build to the existing public beta URLs. The release-auditor returned `RELEASE AUTHORIZED: YES` and `PROCEED WITH CUTOVER: YES`.

---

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

The release-auditor independently recomputed the client and backend hashes using `scripts/generate_build_manifest.mjs:27-58`; both matched `dist/build-manifest.json`. The upload tarball hash matched locally and remotely before staging. Technical verification round 4 was `PASS` (`docs/reports/KE-UI1_VERIFICATION_REPORT.md`).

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

The audited script `ops/timire-beta/deploy_timire_beta.sh` ran on the authorized host with `RELEASE_TARBALL=/tmp/kombi-empire-0.9.0-rc7.tar.gz`:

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

## 5. Lifecycle honesty

| State | Status |
| --- | --- |
| Implemented | YES |
| Tested | YES — author-side gates complete; clean single-worker full Vitest and final-bundle browser suites pass |
| Verified | YES — round 4 independent technical `PASS` |
| Human Validated | YES for PO visual acceptance on 2026-11-30; broader `G10` five unaided sessions remain **PENDING** |
| Deployed | YES — live manifest reconciled to `0.9.0-rc.7 @ 258a837` after atomic cutover |

This report does not claim that five unaided human sessions occurred. Beta feedback intake continues under `docs/ops/BETA_FEEDBACK_REGISTER.md`.
