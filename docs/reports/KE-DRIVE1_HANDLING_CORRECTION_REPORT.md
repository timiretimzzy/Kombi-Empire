# KE-DRIVE1 — Deliberate Physical Kombi Handling Report

- **Date:** 2026-12-06
- **Milestone:** KE-DRIVE1 (driving-physics regression correction)
- **Scope:** `src/game/driving/vehiclePhysics.ts` handling model only. No road navigation, pathfinding, camera, mobile-control, management-simulation, rendering, save-schema, backend, dependency, or asset changes.
- **Release:** `0.9.0-rc.10` (from `0.9.0-rc.9`)
- **Status:** Implemented, author-tested, reproducible evidence generated. Independent verification / release audit / deployment recorded below as they complete.

---

## 1. Reported problem

The public beta kombi accelerated to roughly `160 km/h` within `5–10 s`, then became uncontrollable: explosive acceleration, a weightless feel, and twitchy high-speed steering. High speed was also an explicit `KE-LIFE1` objective, so the correction had to preserve genuine highway usability without the arcade overdrive.

## 2. Root cause (proven from Git history, not guessed)

`git log --all -- src/game/driving/vehiclePhysics.ts` showed the only physics commits after the 1:1 open-world integration were `55138e4` and its duplicate `5057b54`, both titled **"feat(ke-life1): add real 160 km/h kombis and observed speeding enforcement"**.

`git show 55138e4 -- src/game/driving/vehiclePhysics.ts` proved the regression introduced:

| Change | Value |
| --- | --- |
| `OVERDRIVE_START_KMH` / `OVERDRIVE_FULL_KMH` | `58` / `94` |
| `OVERDRIVE_TORQUE_MULTIPLIER` | `3.1` |
| `LOADED_CRUISE_TORQUE_MULTIPLIER` | `1.65` (from `32 km/h`) |
| Rolling drag in band | `0.16v` → `0.062v` |
| Aero drag in band | `0.0042v²` → `0.00155v²` |
| Ceilings | H100 `94→164`, H200 `110→174`, Quantum `124→186` |
| `HIGH_SPEED_GRIP_LOSS_MAX` | `0.32` above `90 km/h` |
| Gear thresholds | `[22, 42, 72, 108, 168]` |

The last known-good physics commit is **`4b8c55a`** (parent of `55138e4`). Its problem was the opposite: linear rolling drag capped the H100 at ~`54 km/h`, which is why the overdrive had been added in the first place.

## 3. Chosen correction

The fix is physical rather than another tuned band:

```text
drive force  = min( low-speed traction limit, engine power / speed )
resistance   = constant rolling resistance + quadratic aerodynamic drag
```

- `engineAccelMs2` remains the low-speed traction limit, preserving the well-liked rank/parking pull-away.
- `enginePowerKw` is the crank power: H100 `58`, H200 `75`, Quantum `120`, Caravan `80`, Coaster `96`.
- `dragAreaCdM2` and `rollingResistanceMs2` per archetype replace the speed-scaled drag.
- Drivetrain efficiency `0.82`; passenger mass `70 kg`; rain reduces tyre traction but not engine power.
- No mid-range torque multiplier, no loaded-cruise assist, no high-speed grip tax, no mechanical-stress overlay.
- Steering keeps the low-speed lock and replaces unbounded speed-scaled yaw with `atan(maxYawRate · wheelbase / |v|)`, bounded at `1.15 rad/s` assisted and `1.35 rad/s` standard.

**Consequence:** the stock 1998 H100 (the game catalog's `eng_stock` 2.4 diesel) now has a physical ceiling around `130–135 km/h`. This intentionally supersedes the earlier unrealistic `~160 km/h` H100 target. The Quantum retains a higher ceiling.

## 4. Before / after measurements

Method: real `stepVehiclePhysics()` at a fixed `0.05 s`, full throttle, full-lock steering, zero obstacles, a real hydrated Harare OSM arterial (Prince Edward Street, asphalt, 13.4 m), and a rolling-road pose reset so the result measures the vehicle model rather than one segment's length. Harness: `docs/evidence/ke-drive1/measure_driving.ts`; raw output: `docs/evidence/ke-drive1/h100_driving_sweep.json`.

| Scenario | Before (RC9 overdrive) | After (RC10 physical) |
| --- | ---: | ---: |
| H100 0–40 km/h | `3.1 s` | `4.1 s` |
| H100 0–60 km/h | `8.95 s` | `7.65 s` |
| H100 0–100 km/h | `14.55 s` | `22.65 s` |
| H100 0–160 km/h | `16.3 s` | not reachable |
| H100 top speed | `164 km/h` | `133.6 km/h` (5th) |
| H100 5 s speed | `51.0 km/h` | `46.2 km/h` |
| H100 10 s speed | `61.7 km/h` | `69.5 km/h` |
| Full-lock yaw @ 130 km/h | `>140 °/s` | `59.9 °/s` assisted / `72.7 °/s` standard |
| Baseline `4b8c55a` top speed | `54.3 km/h` | n/a |

Full corrected archetype ceilings: H200 `145.6 km/h`, Quantum `175 km/h` (its `175` safety ceiling), Caravan `149.6`, Coaster `112.9`.

Load / weather on the H100: loaded dry top `119.8 km/h` (0–100 `44.9 s`), empty wet `131.7 km/h`, loaded wet `117.0 km/h`.

Braking (H100): `40–0` `5 m` / `0.95 s`, `60–0` `11 m` / `1.40 s`, `100–0` `31 m` / `2.30 s`, `130–0` `52 m` / `2.95 s`.

Frame rate: 30/60/144 fps all reach `69.5 km/h` at `10 s`; `100–0` braking differs by ≤`1 m`. Driving physics steps on real frame `dt` (`src/main.ts:2116-2154`); management `SimSpeed 1×/2×/4×` does not scale it.

Steering (full lock, 1 s heading change): assisted `56.9 → 59.9°` and standard `61.0 → 72.7°` between `20` and `130 km/h` — flat and predictable rather than accelerating with speed.

## 5. Tests and commands

New permanent suite: `tests/unit/keDrive1Handling.test.ts` — 7 tests:

1. Progressive acceleration instead of explosive highway speed.
2. Payload, wear and rain reduce performance.
3. Progressive braking with mass-scaled distances and no abrupt brake-to-reverse.
4. Predictable full-lock yaw from 40 to 130 km/h.
5. Smooth coast-down without stopping dead or accelerating.
6. Stable across 30/60/144 fps.
7. Not scaled by management `1×/4×` SimSpeed.

Updated (not weakened) suites:

- `tests/unit/keLife1SpeedAndEnforcement.test.ts`: the three overdrive-expectation tests now assert the physical ceiling, mass/rain order, and preserved low-speed band; all enforcement tests untouched.
- `tests/unit/openWorldDriving.test.ts`: odometer drive window extended `5 s → 7 s` with the threshold raised `>0.02 → >0.03 km`, because the corrected van covers less ground in the same time.

Commands run:

```text
npm run typecheck   -> PASS
npx vitest run tests/unit/keDrive1Handling.test.ts -> 7/7 PASS
npx vitest run tests/unit/openWorldDriving.test.ts tests/unit/keLife1SpeedAndEnforcement.test.ts -> 16/16 PASS
npm run test -> 48 passed / 1 failed / 1 skipped (236 passed / 1 failed / 1 skipped tests)
```

The single failure is the pre-existing, unrelated `tests/integration/keBeta4SaveCloudSecurity.test.ts:302` (`expected 200 to be 409`, writer lock). It also fails at clean RC9 HEAD with the KE-DRIVE1 work stashed, so it is not caused by this change.

Independent re-verification on the same machine observed a second, environmental failure: `tests/integration/keBeta2LongTermEconomy.test.ts` group A exceeded the global `360 s` test timeout during a full parallel run (`374 s`), then passed standalone in `225.7 s` with a larger timeout (`npx vitest run keBeta2LongTermEconomy -t "core & expansion" --testTimeout=900000`). It is a management-only suite that does not call the driving physics and is a hardware-load timeout, not a regression. No timeout was changed to hide it.

## 6. Browser QA and the KE-UI1 `HUD-C1` follow-up

The browser gates use a root-base build (Playwright navigates `/play/`), so `dist/` is rebuilt with `VITE_BASE_PATH=/kombi-empire/` only for the deployable artefact.

| Gate | Project | Result |
| --- | --- | --- |
| `tests/browser/open_world_driving_qa.spec.ts` | `chromium` | PASS — real OSM Harare driving, cockpit wheel, missions, night/rain |
| `tests/browser/open_world_driving_qa.spec.ts` | `mobile-viewport-chrome` | PASS — mobile touch controls, management return |
| `tests/browser/keLife1HudLayout.spec.ts` | `chromium` | FAIL at `:391` `touchCount >= 4` (stale, see below); all centre-intrusion/overflow/overlap/touch-size assertions pass |
| `tests/browser/keLife1HudLayout.spec.ts` | `mobile-viewport-chrome` | FAIL at `:391` `touchCount >= 4` (same stale assertion) |

After deployment, `tests/browser/ke_drive1_live_smoke.spec.ts` (new, env-gated on `KE_DRIVE1_LIVE_URL`) ran against the live public beta: the RC10 build launched Driving Mode with hydrated OSM sectors, and 8 s of full throttle from a standstill produced `35.8 km/h` at 6 s, `44.9 km/h` at 8 s and `55.1 m` travelled — smooth, monotonic acceleration with no overdrive explosion. The same live session cleared the mobile `390×844` road-centre box (`centreIntruders: []`) with no horizontal overflow and visible touch controls. Only HTTP/2 transport errors from the constrained operator link appeared in the console. Full record in `KE-DRIVE1_DEPLOYMENT_REPORT.md`.

### HUD-C1 correction

The HUD gate initially failed on `centreIntruders` for `.drv-cluster` and `.drv-minimap-wrap`. A temporary geometry probe measured the real boxes before any CSS change:

| Viewport / pointer | Cluster before | Minimap before | Centre intruders |
| --- | --- | --- | --- |
| `1366×820` fine | `224×111` at `y697` | `152×162` at `y646` | none |
| `390×844` fine | `254×88` at `y624` (crosses centre line `633`) | `104×110` at `y602` | `.drv-minimap-wrap`, `.drv-cluster` |
| `1366×820` coarse | `1230×88` (phone rule at desktop width) | `104px` | `.drv-cluster` |
| `390×844` coarse | `254×88` | `104px` | `.drv-minimap-wrap`, `.drv-cluster` |

The fix keeps the approved road-first composition and only changes spacing/scaling at the bottom edge: mobile padding `8px 10px 6px`, bottom-row margin `0`, minimap `96px` / canvas `88×88`, touch row `margin-top: 0`, plus `@media (pointer: coarse) and (min-width: 901px)` restoring the `224px` cluster, `152px` minimap and desktop spacing. After the fix, the probe reports `centreIntruders: []` in all four viewport/pointer combinations, and the desktop cluster/minimap geometry is byte-identical to the pre-fix measurement.

### Stale `touchCount` contract (reported, not weakened)

At RC7 `88e3d7f` the touch row held four `.drv-touch-btn` elements — steer left, steer right, brake and gas. The later cockpit steering wheel replaced the two steer buttons with `.drv-wheel-hit` hit zones, so the selector now counts two. The `>= 4` assertion is therefore pre-existing and stale, not a regression from KE-DRIVE1 or HUD-C1. It was left intact: the test was not weakened or deleted, and no unapproved touch buttons were added to satisfy it. The correct fix is a separate approved test-contract update that counts all visible touch targets (two pedals plus the two wheel hit zones); that is out of scope for this milestone and is recorded as an open item.

## 7. Lifecycle honesty

| State | Status |
| --- | --- |
| Implemented | YES |
| Tested | YES — typecheck, new suite, updated suites, full Vitest, and desktop + mobile browser QA |
| Verified | YES — independent read-only technical QA `PASS` (assertions re-baselined not weakened, simulation independence intact, no new failure) and independent release audit `RELEASE AUTHORIZED: YES` |
| Human Validated | PO riding-feel sign-off **PENDING**; broader G10 unaided five-session validation remains **PENDING** |
| Deployed | YES — `0.9.0-rc.10` cut over to `https://timire.co.zw/kombi-empire/` on 2026-12-06T11:15:23Z; see `KE-DRIVE1_DEPLOYMENT_REPORT.md` |

This report does not claim that unaided human riding sessions occurred.
