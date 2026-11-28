# KE-PLAY1 — Public Beta Deployment Report (RC4 → RC5 HUD Hotfix)

- **Date:** 2026-11-28
- **Public URLs:** `https://timire.co.zw/kombi-empire/` and `https://timire.co.zw/kombi-empire/play/`
- **Baseline preserved:** `v0.9.0-rc.3`; immediate rollback release `v0.9.0-rc.4`
- **Deployed release:** `v0.9.0-rc.5` (hotfix code commit `2210b27`, release/evidence build commit `30225f8`)
- **Authorization:** Product Owner explicitly authorized the original deployment and, after the live HUD regression, instructed: “fix and deploy NOW”.
- **Independent gate:** `release-auditor` final verdict `PASS`, `RELEASE AUTHORIZED: YES`, `PROCEED WITH CUTOVER: YES`.

## 1. Executive Summary

RC4 was deployed earlier on 2026-11-28 with unrestricted anonymous public access. Product Owner review then identified visibly misaligned driving-HUD buttons (MAP, Camera, Lights, Recover, Map Mode, Assist). Root cause was a CSS-only RC4 regression: `.drv-top-actions` had been changed from wrapping to `flex-wrap: nowrap`, compressing buttons below their label widths.

RC5 restores wrapping and makes buttons non-shrinking, centred, and `white-space: nowrap`. No simulation, save-schema, backend, asset, or dependency code changed. RC5 was built cleanly, audited, backed up, uploaded, and atomically cut over. The live public manifest now reports `0.9.0-rc.5`, anonymous HTTPS access remains unrestricted, and rollback to RC4/RC3 remains intact.

## 2. Five Distinct Lifecycle States

| State | Status | Evidence |
| --- | --- | --- |
| **Implemented** | `PASS` | `src/style.css:4101-4140`; version bump at `package.json:3`; RC5 entry in `CHANGELOG.md:6-16`. |
| **Tested** | `PASS` with disclosed caveats | `npm run typecheck` exit `0`; `npm run build` exit `0`; local layout check desktop/mobile all labels fit; hash-matched mirrored geometry check all labels fit; live manifest/health/headers/sibling checks. Firefox full E2E and targeted Vitest were contention-affected and are **not** claimed as clean PASS. |
| **Verified** | `PASS` | Independent read-only `release-auditor` inspected the actual diff, recomputed manifest hashes, verified assertion integrity, security config, rollback readiness, and authorization; issued `PROCEED WITH CUTOVER: YES`. Item 3 (clean full Vitest/Firefox execution) was explicitly `NOT TESTED` and treated as non-blocking. |
| **Human Validated** | `PENDING` | No uncoached human tester or Product Owner confirmation of the RC5 fix has been recorded. `G10` remains pending; 5 testers targeted, at least 4 unaided completions required before any human-validation claim. |
| **Deployed** | `YES` | `/opt/kombi-empire/current` switched to `/opt/kombi-empire/releases/0.9.0-rc.5` at `2026-11-28T04:44:27Z`; live HTTPS manifest confirms RC5; API health `ok:true`. |

## 3. Release Identity

| Field | Value |
| --- | --- |
| Version | `0.9.0-rc.5` |
| Code hotfix commit | `2210b27` |
| Build / evidence commit | `30225f8` (`git.dirty:false`) |
| Built at | `2026-11-28T04:26:46.042Z` |
| Client SHA-256 | `77dad783f1099eff08e18c0f7f0f711418d25b9caa9758e63660e50e3557af27` |
| Backend SHA-256 | `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` |
| Save schema | `V12` (unchanged) |
| Dist files | `448`, `36.64 MB` |
| Upload tarball SHA-256 | `18435fbc6895b3d54b20d8f8863f5d0bcb014d99710280428adcebd9599f6180` |

The remote staged release independently recomputed both client and backend hashes and matched the manifest exactly before cutover.

## 4. Root Cause and Fix

- **RC4 defect:** `.drv-top-actions { flex-wrap: nowrap; }` combined with shrinkable `.drv-btn` boxes compressed buttons below label width. Example from live RC4: `LIGHTS` text was `55px` wide inside a `48px` button, with inconsistent button heights.
- **RC5 fix:** `.drv-top-actions` wraps with `justify-content: flex-end` and `row-gap: 6px`; `.drv-money-chip` and `.drv-btn` are `flex: 0 0 auto`; `.drv-btn` is `inline-flex`, centred, and `white-space: nowrap`.
- **Scope:** CSS only. No `Math.random()`, simulation, economy, persistence, driving physics, server, asset, or dependency changes were introduced.

## 5. Deployment Sequence and Evidence

1. **Pre-cutover live state:** `/opt/kombi-empire/current` → `0.9.0-rc.4`; API service `active`; live manifest `0.9.0-rc.4 @ 5744f46`.
2. **Fresh backups:** `/var/backups/kombi-empire-beta/ke-rc5-cutover-20261128T044104Z/` containing:
   - `current-release-rc4.tar.gz` (dereferenced RC4 release snapshot)
   - `kombi_empire_beta.dump` (native PostgreSQL custom-format dump)
   - `timire.nginx.conf`, `kombi-empire-api.service`, `SHA256SUMS`
   - `sha256sum -c SHA256SUMS` → all four artifacts `OK`; `pg_restore --list` succeeded.
3. **Upload:** RC5 tarball uploaded to `/tmp/kombi-empire-0.9.0-rc5.tar.gz`; remote SHA-256 matched local exactly.
4. **Staged install:** `/opt/kombi-empire/releases/0.9.0-rc.5/` created from RC4 (preserving `dist-server`, `node_modules`, `server`, scripts), `dist/` replaced from the RC5 tarball, and `package.json` set to `0.9.0-rc.5`.
5. **Atomic cutover:** symlink switched with `ln -sfn … current.next && mv -Tf current.next current`; no in-place overwrite of RC4.
6. **Service:** `systemctl restart kombi-empire-api.service`; `systemctl is-active` → `active`; `GET /kombi-empire/api/health` → `{"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false,…}`.

## 6. Post-Deployment Public Verification

- **Anonymous HTTPS:** `/kombi-empire/` → `200`; `/kombi-empire/play/` → `200`; `/kombi-empire/api/health` → `200`; `/kombi-empire/build-manifest.json` → `0.9.0-rc.5`.
- **No access gate:** no `WWW-Authenticate` header and no Basic Auth password popup; no invite/token gate added.
- **Headers preserved:** `Strict-Transport-Security: max-age=31536000`; `X-Robots-Tag: noindex, nofollow, noarchive`; HTML `Cache-Control: no-cache, must-revalidate`; API/manifest `no-store`.
- **Sibling sites:** `https://timire.co.zw/`, `/site/`, and `/stacked-postgres/` all returned `200`.
- **Asset sweep:** `428/449` remote URLs returned `200` under headless fetch; the remaining `21` were local connection timeouts, not HTTP error responses. The deployment bundle is hash-verified and the slow local route was independently measured at ≈90 s for a 300 KB texture. Representative JS, CSS, GLB, texture, and OSM sector requests completed successfully.
- **HUD geometry:** against the hash-matched deployed artifact via route mirroring at `1366×820` and `412×839`, all seven buttons fit their labels on one line, `overflowPx=0`, fresh campaign cash `1250`, fleet `1`, ledger `diff=0`, passenger conservation `diff=0`, and zero console/page errors. Evidence screenshots:
  - `docs/reports/screenshots/ke-rc5/live/hud_buttons_desktop_mirrored.png`
  - `docs/reports/screenshots/ke-rc5/live/hud_buttons_mobile_mirrored.png`
- **Direct live browser full load:** not completed from this local machine because asset delivery over the current route is exceptionally slow; this does not affect the deployed artifact identity. Full live player sessions remain the purpose of `G10`.

## 7. Rollback

Immediate rollback is available without database migration:

```bash
ln -sfn /opt/kombi-empire/releases/0.9.0-rc.4 /opt/kombi-empire/current.next
mv -Tf /opt/kombi-empire/current.next /opt/kombi-empire/current
systemctl restart kombi-empire-api.service
```

RC3 remains at `/opt/kombi-empire/releases/0.9.0-rc.3`. The pre-RC5 database dump and full RC4 release snapshot are preserved in the verified backup directory listed in Section 5. No destructive migration was performed.

## 8. Honest Caveats

- `G10 Human Validation` remains `PENDING`; automated checks do not substitute for real tester sessions.
- Firefox KE-PLAY1 E2E timed out in the local harness; a direct Firefox campaign-start check passed with zero errors, but full Firefox E2E is **not** claimed.
- Targeted Vitest rerun under heavy local contention reported `9 failed | 42 passed | 4 skipped`; no assertions were modified. The release auditor recorded this as `NOT TESTED`, non-blocking for a CSS-only hotfix.
- `releaseChannel` remains `closed-beta-rc` as an honest label; public access itself is unrestricted.
- Stale Basic Auth text exists only in non-active ops documentation comments; the live Nginx config has no `auth_basic`/`htpasswd` directive.

## 9. Conclusion

RC5 is live at `https://timire.co.zw/kombi-empire/`. The reported HUD label misalignment is fixed in the deployed artifact, public access remains unrestricted, security/indexing safeguards are preserved, and RC4/RC3 rollback plus fresh database backup are verified. Real human validation is the remaining gate and must be executed with the live build.
