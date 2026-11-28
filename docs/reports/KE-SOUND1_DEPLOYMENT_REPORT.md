# KE-SOUND1 — Public Beta Deployment Report (RC5 → RC6 Audio Release)

- **Date:** 2026-11-28
- **Public URLs:** `https://timire.co.zw/kombi-empire/` and `https://timire.co.zw/kombi-empire/play/`
- **Baseline preserved:** `v0.9.0-rc.5` (code `2210b27`, release `30225f8`); immediate rollback release
- **Deployed release:** `v0.9.0-rc.6` (audio code commit `212bfe5`; build commit `87c0294`; final evidence commit `e51d83d`)
- **Authorization:** Product Owner explicitly wrote “push to my site and let’s test” in the 2026-11-28 session. Interpreted as live public cutover to the existing beta URLs (no git remote exists in this workspace, so no branch push was possible or performed).
- **Independent gate:** `release-auditor` final verdict **PASS**, `RELEASE AUTHORIZED: YES`, `PROCEED WITH CUTOVER: YES`; re-audit after manifest correction also **PASS**.

## 1. Executive Summary

RC6 promotes the completed `KE-SOUND1` presentation-layer soundscape to the live public beta. It adds simulation-driven Harare ambience, five vehicle engine identities, six-zone environmental beds, traffic/crowd/weather/effects layers, six persisted mix controls with mute and restore, and 13 licensed, traceable optional audio assets. No simulation, economy, persistence, save-schema, backend, dependency, Nginx, PostgreSQL or DNS change is included. RC5 remains intact at `/opt/kombi-empire/releases/0.9.0-rc.5/` and is a one-command rollback.

## 2. Five Distinct Lifecycle States

| State | Status | Evidence |
| --- | --- | --- |
| **Implemented** | `PASS` | Audio code commit `212bfe5`: `src/game/audio/*`, `src/main.ts`, `src/game/ui/hud.ts`, 13 curated WAVs under `public/audio/`. No pure-TS domain imports or cash/ledger changes. |
| **Tested** | `PASS` with disclosed caveats | `VITE_BASE_PATH=/kombi-empire/ npm run build` exit `0`; `npm run typecheck` exit `0` inside build; focused `vitest run tests/unit/audioSystem.test.ts` `14 passed`; demos A–H `24 passed (5.1m)` across Chromium/Firefox/mobile. Full Vitest under CPU saturation and the full legacy Playwright harness remain `NOT TESTED` as clean gates. |
| **Verified** | `PASS` | Independent read-only `technical-qa-verifier` final verdict `PASS` (`docs/reports/KE-SOUND1_VERIFICATION_REPORT.md`) plus `release-auditor` G11 `PASS` with hash recomputation and rollback proof. Same-model limitation disclosed. |
| **Human Validated** | `PENDING` | No uncoached human listening pass, no loop-seam/spectral review, no G10 tester confirmation. All 13 curated assets remain `PENDING — technical candidate only`; voice bus is controllable but `voiceAssetsEnabled = false` with no voice asset shipped. |
| **Deployed** | `YES` | `/opt/kombi-empire/current` switched atomically from `0.9.0-rc.5` to `0.9.0-rc.6` at `2026-11-28T10:14:43Z`; live HTTPS manifest reports `0.9.0-rc.6`; API health `ok:true`; all 13 audio URLs and both HTML entrypoints return `200`. |

## 3. Release Identity

| Field | Value |
| --- | --- |
| Version | `0.9.0-rc.6` |
| Audio code commit | `212bfe5` |
| Build / manifest commit | `87c0294` (`git.dirty:false`) |
| Final evidence commit | `e51d83d` (CHANGELOG-only after build) |
| Built at | `2026-11-28T10:09:31.917Z` |
| Client SHA-256 | `42094779abc01b26686db07a77a8975c8794513273eebf0192f28502cc32e615` |
| Backend SHA-256 | `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` (identical to live RC5) |
| Save schema | `V12` (unchanged) |
| Dist files / bytes | `461` / `57,504,396` |
| Curated audio | `13` WAVs, `18,912,572` bytes |
| Upload tarball SHA-256 | `6a13ffd1029319d4101ae165eea7975778f21ec5ebd0220fac0879496f75c54f` (`28,726,593` bytes) |

The remote staged release independently recomputed both manifest hashes and matched them exactly before cutover.

## 4. Windows CRLF Normalisation (Disclosed)

Windows `core.autocrlf=true` injected CRLF into two compiled backend files (`dist-server/email.js`, `dist-server/db/postgresStore.js`) even though the committed Git blobs are LF. The first build therefore recorded backend hash `1390eb8b…`, which differed from the deployed RC5 backend only by line endings. Rather than deploy different backend bytes, the two build-output files were normalised back to Git's LF and the manifest regenerated. The corrected backend hash `1f9970ab…` is byte-for-byte identical to the live RC5 backend; the two individual file hashes also match (`b860f1ba…`, `75dbb3dd…`). No backend source, migration or DB schema changed. The release-auditor re-audit confirmed the correction.

## 5. Deployment Sequence and Evidence

1. **Pre-cutover live state:** `/opt/kombi-empire/current` → `0.9.0-rc.5`; `kombi-empire-api.service` `active`; live manifest `0.9.0-rc.5 @ 30225f8`; anonymous HTTPS `200` on `/kombi-empire/`, `/play/`, `/api/health` and all sibling sites.
2. **Fresh backups:** `/var/backups/kombi-empire-beta/ke-rc6-cutover-20261128T100732Z/` containing:
   - `current-release-rc5.tar.gz` (dereferenced RC5 release snapshot)
   - `kombi_empire_beta.dump` (native PostgreSQL custom-format dump, `pg_restore --list` succeeded)
   - `timire.nginx.conf`, `kombi-empire-api.service`, `SHA256SUMS`
   - `sha256sum -c SHA256SUMS` → all four artifacts `OK`
3. **Upload:** RC6 tarball uploaded to `/tmp/kombi-empire-0.9.0-rc6.tar.gz`; remote SHA-256 `6a13ffd1…` matched local exactly.
4. **Staged install:** `/opt/kombi-empire/releases/0.9.0-rc.6/` created from RC5 (preserving `dist-server`, `node_modules`, `server`, scripts); `dist/` replaced from the tarball; `package.json` set to `0.9.0-rc.6`; ownership `www-data:www-data`. Remote hash recomputation: client `42094779…` and backend `1f9970ab…` matched the manifest; HTML references `/kombi-empire/assets/`; `13` audio files / `18,912,572` bytes confirmed.
5. **Atomic cutover:** `ln -sfn … current.next && mv -Tf current.next current`; no in-place overwrite of RC5. Symlink mtime `2026-11-28T11:14:43+0100` (`10:14:43Z`).
6. **Service:** `systemctl restart kombi-empire-api.service`; `systemctl is-active` → `active`; `GET /kombi-empire/api/health` → `{"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false,…}`.

## 6. Post-Deployment Public Verification

- **Anonymous HTTPS:** `/kombi-empire/` → `200`; `/kombi-empire/play/` → `200`; `/kombi-empire/api/health` → `200`; `/kombi-empire/build-manifest.json` → `200` and reports `0.9.0-rc.6 @ 87c0294`, client `42094779…`, backend `1f9970ab…`, `V12`.
- **No access gate:** no `WWW-Authenticate` header and no Basic Auth popup.
- **Headers preserved:** `Strict-Transport-Security: max-age=31536000`; `X-Robots-Tag: noindex, nofollow, noarchive`; `X-Content-Type-Options: nosniff`; HTML `Cache-Control: no-cache, must-revalidate`; API/manifest `no-store`.
- **Sibling sites:** `https://timire.co.zw/`, `/site/`, `/stacked-postgres/` all returned `200`.
- **Asset spot checks (200):** `assets/play-DvwsfwGM.js`, `assets/play-jdn3KysI.css`, `audio/beds/cabin_city_drive_loop.wav`, `audio/beds/rain_exterior_loop.wav`, `audio/cues/traffic_passby.wav`, `assets/models/vehicles/hiace_old_h100.glb`, `data/harare-roads/harare-manifest.json`.
- **Live browser smoke:** anonymous Chromium loaded the welcome page and the `/play/` HUD with **zero console errors**; the new `Toggle Audio` control is present. Clicking it initiated all `13` curated audio fetches (`6` beds + `7` cues) with zero console errors. Full 3D world load remained slow over the current route, consistent with the RC5 report (≈90 s per 300 KB texture); this does not affect artifact identity. Direct live browser full sessions remain the purpose of `G10`.

## 7. Rollback

Immediate rollback is available without database migration:

```bash
ln -sfn /opt/kombi-empire/releases/0.9.0-rc.5 /opt/kombi-empire/current.next
mv -Tf /opt/kombi-empire/current.next /opt/kombi-empire/current
systemctl restart kombi-empire-api.service
```

RC4 and RC3 remain at `/opt/kombi-empire/releases/0.9.0-rc.4/` and `0.9.0-rc.3/`. The pre-RC6 database dump and full RC5 release snapshot are preserved in the verified backup directory in Section 5. No destructive migration was performed.

## 8. Honest Caveats

- `G10 Human Validation` remains `PENDING`; automated checks do not substitute for real tester listening and play sessions.
- No human listening pass, loop-seam/spectral review or voice recording was performed; all curated assets remain `PENDING — technical candidate only`, and no voice asset is active.
- Full Vitest rerun after the final remediation was environment-limited by host CPU saturation; full legacy Playwright harness is not green as one suite (legacy specs target `/` while the game route is `/play/`). Both recorded as `NOT TESTED`, not hidden or asserted away.
- Author and both verifiers were the same model (Big Pickle); no alternate model was available.
- No git remote is configured, so “push” was executed as a live server cutover, not a git branch push.
- `releaseChannel` remains `closed-beta-rc` as an honest label; public access itself is unrestricted.

## 9. Conclusion

RC6 is live at `https://timire.co.zw/kombi-empire/`. The `KE-SOUND1` soundscape is deployed in the public beta, public access remains unrestricted, security/indexing safeguards are preserved, backend bytes are unchanged from RC5, and RC5/RC4/RC3 rollback plus a fresh database backup are verified. Real human listening and player validation are the remaining gates and must be executed with this live build.
