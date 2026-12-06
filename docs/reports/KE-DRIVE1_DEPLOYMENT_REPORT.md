# KE-DRIVE1 / KE-UI1 `HUD-C1` — Public Beta Deployment Report (RC10)

- **Deployment date:** 2026-12-06 (cutover `2026-12-06T11:15:23Z`)
- **Release:** `0.9.0-rc.10` at commit `9e8b1b2` (built `2026-12-06T10:56:57Z`)
- **Previous live release:** `0.9.0-rc.9` at `f4c3820` (preserved for rollback)
- **Target:** `https://timire.co.zw/kombi-empire/` and `/kombi-empire/play/` (public, unauthenticated)
- **Status:** **DEPLOYED**; live in-browser driving verification recorded in §7.

---

## 1. Release content

| Change | Commit | Scope |
| --- | --- | --- |
| Physical kombi handling replacing the `KE-LIFE1` overdrive band | `4d65ad0` | `src/game/driving/vehiclePhysics.ts`, 3 unit suites, evidence harness, report |
| Road-centre HUD clearance on touch screens (`KE-UI1-HUD-C1`) | `9e8b1b2` | `src/style.css` layout only, regenerated screenshots, report/CHANGELOG |

No changes to `server/`, `package-lock.json`, dependencies, persistence, save schema, Nginx configuration, sibling sites or root routes. `git diff f4c3820..HEAD` touches 32 files: physics, CSS, tests, docs/evidence, screenshots, version strings only.

## 2. Pre-cutover gates

| Gate | Result | Evidence |
| --- | --- | --- |
| `npm run typecheck` | PASS | client + server `tsc` clean |
| Focused Vitest (`keDrive1Handling`, `openWorldDriving`, `keLife1SpeedAndEnforcement`) | PASS | 3 files / 23 tests |
| Full `npm run test` | 1 known pre-existing failure, + 1 environmental timeout | `keBeta4SaveCloudSecurity.test.ts:302`; `keBeta2LongTermEconomy` passes standalone at `225.7 s` |
| Browser QA on RC10 build (root base) | PASS | `open_world_driving_qa.spec.ts` 2/2 (`chromium`, `mobile-viewport-chrome`) |
| HUD layout gate | Centre/overflow/overlap/44 px assertions PASS; stale `touchCount >= 4` FAIL | `keLife1HudLayout.spec.ts:391`, pre-existing contract, not weakened |
| Independent technical QA (read-only, separate session) | **PASS** | assertions re-baselined not weakened; simulation independence intact; no new failure |
| Independent release audit (read-only, separate session) | **RELEASE AUTHORIZED: YES / PROCEED WITH CUTOVER: YES** | hashes, tarball, rollback, public-access safety all reconciled |

## 3. Artefact

| Item | Value |
| --- | --- |
| Build base | `VITE_BASE_PATH=/kombi-empire/` |
| Manifest | `0.9.0-rc.10`, `9e8b1b2`, `dirty:false`, schema `12` |
| Client SHA-256 | `bbfd44c96650bb729280e9420863bba2b4b7cbf92c24444a39019db61529b7d9` (`466` files, `59,024,144` B) |
| Backend SHA-256 | `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` (unchanged from RC9) |
| Tarball | `kombi-empire-0.9.0-rc.10.tar.gz`, `29,168,901` B, SHA-256 `32564395cef327155b6b4e4dec1935751155fba058fe76cf7359c66755a3422d` |
| Tarball contents | `dist/` + `package.json` only (backend inherited byte-identically from RC9) |

The deployed artefact was built from `9e8b1b2`; the evidence commit that follows the cutover contains documentation, screenshots and the gated live spec only, so it does not change the deployed client hash.

Remote upload was re-hashed before execution and matched `32564395…422d`.

## 4. Backup and rollback

Backup created before any mutation and verified with `sha256sum -c`:

```text
/var/backups/kombi-empire-beta/pre-0.9.0-rc.10-20261206T111509Z/
  current-release-0.9.0-rc.9.tar.gz   OK
  kombi_empire_beta.dump              OK   (pg_dump custom format, read-only)
  timire.nginx.conf                   OK
  kombi-empire-api.service.conf       OK
```

Rollback (RC9 remains a frozen release directory):

```bash
sudo ln -sfn /opt/kombi-empire/releases/0.9.0-rc.9 /opt/kombi-empire/current.next \
  && sudo mv -Tf /opt/kombi-empire/current.next /opt/kombi-empire/current \
  && sudo systemctl restart kombi-empire-api.service
```

No database data, accounts, saves, schema, sibling site or root route was modified.

## 5. Cutover log (server)

```text
[1/7] Current release: /opt/kombi-empire/releases/0.9.0-rc.9
[2/7] Creating fresh verified backup in /var/backups/kombi-empire-beta/pre-0.9.0-rc.10-20261206T111509Z...
[3/7] Staging frozen release 0.9.0-rc.10 into /opt/kombi-empire/releases/0.9.0-rc.10...
[4/7] Verifying staged build manifest... version 0.9.0-rc.10, commit 9e8b1b2, dirty false
[5/7] Atomic cutover /opt/kombi-empire/current -> /opt/kombi-empire/releases/0.9.0-rc.10...
[6/7] Restarting only kombi-empire-api.service and verifying local health... active
      {"ok":true,"service":"kombi-empire-api","database":"postgres","smtpConfigured":false,...}
[7/7] Deployed 0.9.0-rc.10. Nginx and sibling sites were not changed.
```

## 6. Live HTTP verification (public, unauthenticated)

| Check | Result |
| --- | --- |
| `GET /kombi-empire/build-manifest.json` | `200`, `0.9.0-rc.10 @ 9e8b1b2`, `dirty:false`, schema `12`, client `bbfd44c9…` |
| `GET /kombi-empire/` | `200` |
| `GET /kombi-empire/play/` | `200` |
| `GET /kombi-empire/assets/main-B18htKag.js` | `200` |
| `GET /kombi-empire/assets/play-k9eLtm_P.js` | `200` |
| `GET /kombi-empire/assets/play-DHLahx6z.css` | `200` |
| `GET /kombi-empire/api/health` | `200` `{"ok":true,"database":"postgres"}` |
| `GET /kombi-empire/api/auth/me` | `200`, `authenticated:false` (public access, no gate) |
| `GET https://timire.co.zw/` (root site) | `200` |

Byte identity of the deployed client (server-side `sha256sum` of `/opt/kombi-empire/current/dist`) with the audited local build:

```text
play-k9eLtm_P.js 36ee6a92fcefa0ad92bf03d82d54461e255b849240e5b32e4a0dea0056cb171f  (== local)
play-DHLahx6z.css a97521d7048029f8c347d35730e9fbb0c4cd8bb3a32ac3488f435dbdc6dcf2ea (== local)
main-B18htKag.js 34aa79fa30bf350625a69925ec388bb005f01efacfd014dab536b3d5718d1e8b  (== local)
build-manifest.json 4291d6a9dd5bfef3a4d0c7d2ec2075a1f3b03cc34438b8e136ee2bcfe3b53b15 (== local)
```

## 7. Live in-browser driving and HUD verification

Gate: `tests/browser/ke_drive1_live_smoke.spec.ts` (new, env-gated on `KE_DRIVE1_LIVE_URL`) against `https://timire.co.zw/kombi-empire/play/` in Chromium.

```text
LIVE_EXIT=0 · 1 passed (14.6m)
[KE-DRIVE1 LIVE] travelled=55.1m max=44.9km/h at6s=35.8km/h
samples: 1.7 → 3.4 → 4.8 → 6.6 → 8.2 → 9.9 → 11.5 → 13.0 → 14.5 → 16.0 → 17.6 → 19.2
         → 20.7 → 22.3 → 23.8 → 25.4 → 26.9 → 28.3 → 30.0 → 31.7 → 33.2 → 34.7 → 35.8
         → 37.3 → 38.5 → 39.6 → 40.8 → 41.8 → 42.9 → 43.9 → 44.9 km/h (250 ms steps)
```

| Live assertion | Result |
| --- | --- |
| Live manifest is `0.9.0-rc.10`, schema `12`, `dirty:false` | PASS |
| Driving Mode launches and hydrates real OSM sectors on the live host | PASS (`osmHydrated: true`) |
| Full throttle from standstill stays physically gradual | PASS — smooth `~6.4 km/h/s`, `44.9 km/h` at 8 s |
| RC9 overdrive explosion absent (< 100 km/h bound, 6 s band 15–65 km/h) | PASS — `35.8 km/h` at 6 s |
| Kombi covers real ground (not frozen) | PASS — `55.1 m` in 8 s |
| Mobile `390×844` road-centre box clear (topstrip, nav, alert, toast, prompt, minimap, cluster, drawer) | PASS — `centreIntruders: []` |
| No horizontal overflow, touch controls visible | PASS — `overflowPx <= 0`, touch row `> 40 px` |
| Console errors | only `net::ERR_HTTP2_PROTOCOL_ERROR` transport noise from the constrained operator link; no application errors |

Screenshots: `docs/reports/screenshots/ke-drive1/live_desktop_acceleration.png`, `docs/reports/screenshots/ke-drive1/live_mobile_hud.png`.

**Network note:** from the operator link the first live boots were bandwidth-bound (~5 KB/s, `235 s` for a 1 MB asset, HTTP/2 EOFs), so the live session was given a 40-minute readiness budget; it reached the cockpit and completed the drive in 14.6 minutes. This is an operator-network constraint, not an application defect: the deployed client is byte-identical to the audited build.

## 8. Residual items

| Item | Status |
| --- | --- |
| `keLife1HudLayout.spec.ts:391` stale `touchCount >= 4` | Open, pre-existing; not weakened, no unapproved buttons added. Needs a separately approved contract update that counts the two pedals plus two wheel hit zones. |
| `keBeta4SaveCloudSecurity.test.ts:302` writer-lock `200 vs 409` | Open, pre-existing at clean RC9. |
| `keBeta2LongTermEconomy` group A timeout under full parallel load | Environmental; passes standalone at `225.7 s`. |
| PO riding-feel sign-off and G10 unaided 5-session validation | **PENDING — not claimed.** |
| Deploy script does not self-verify the tarball hash | Mitigated manually: remote `sha256sum` matched before execution. |

