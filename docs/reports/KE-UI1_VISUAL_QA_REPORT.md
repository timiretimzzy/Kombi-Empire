# KE-UI1 — Visual QA Report

- **Date:** 2026-11-30
- **Visual QA candidate:** `0.9.0-rc.7 @ 67ed0e2` (pre-release QA run)
- **Deployed release:** `0.9.0-rc.7 @ 258a837`
- **Method:** PO written critique, real in-game browser screenshots, DOM geometry assertions and Review-pane image preview
- **Lifecycle state:** Implemented: **YES** · Tested: **YES (author-side gates complete)** · Verified: **PARTIAL** (round 4 source verification and live browser follow-up pass; release-audit traceability is NOT TESTED) · Human Validated: **YES (PO approved 2026-11-30)** · Deployed: **YES (RC7 cutover 2026-11-30)**

---

## 1. Evidence basis and honesty statement

The original QA evidence records human visual acceptance: the Product Owner reviewed the before/after images through the OpenCode Review pane and approved the road-first composition on 2026-11-30. The screenshots below were captured from real in-game browser sessions. The live RC7 follow-up in section 7 separately records the actual public browser rendering and its screenshots.

- Before images were extracted from the committed KE-LIFE1 screenshot blobs at `HEAD` (`67ed0e2`), so they are genuine pre-redesign captures.
- After images were captured by the final KE-UI1 layout Playwright run (`playwright-ke-ui1-layout-remediation6.log`) at `docs/reports/screenshots/ke-ui1/`.
- Geometry, duplication, overflow, clipping, overlap and font-size checks were executed in the live DOM and are reproducible from that log.
- PO visual acceptance was confirmed on 2026-11-30 through the OpenCode review prompt using these before/after images. The original source-verification result is recorded in `KE-UI1_VERIFICATION_REPORT.md`; live browser evidence is in section 7.

---

## 2. Before/after evidence pairs

| View | Before (KE-LIFE1) | After (KE-UI1) |
| --- | --- | --- |
| Desktop `1366×820` | `docs/reports/screenshots/ke-ui1/before_01_desktop_1366x820.png` | `docs/reports/screenshots/ke-ui1/01_desktop_1366x820.png` |
| Desktop `1440×900` | `docs/reports/screenshots/ke-ui1/before_02_desktop_1440x900.png` | `docs/reports/screenshots/ke-ui1/02_desktop_1440x900.png` |
| Enforcement / warning | `docs/reports/screenshots/ke-ui1/before_03_enforcement_caution.png` | `docs/reports/screenshots/ke-ui1/08_speeding_warning.png` |
| Mobile `390×844` | `docs/reports/screenshots/ke-ui1/before_04_mobile_390x844.png` | `docs/reports/screenshots/ke-ui1/10_mobile_390x844.png` |

Additional required states: `03_high_speed.png`, `04_cockpit.png`, `05_chase.png`, `06_pickup.png`, `07_wrong_stop.png`, `09_notification.png`, `11_drop_off.png`, `12_management_transition_before.png` and `12_management_transition_after.png`.

---

## 3. Reproducible geometry gates

The KE-UI1 layout suite (`tests/browser/keLife1HudLayout.spec.ts`) passed on chromium, firefox and mobile-viewport-chrome in the final remediation run. It checks the following directly in the live DOM.

### Desktop (`1366×820`, `1440×900`)

- Horizontal overflow `<= 2 px`: `tests/browser/keLife1HudLayout.spec.ts:352`
- Top strip height `> 0` and `<= 64 px`: `:353-354`
- Navigation cue height `<= 48 px`: `:356`
- No overlap among top strip, navigation cue, minimap, cluster, prompt, alert and touch controls: `:361`
- No large HUD element intruding into the central road viewport: `:362`
- Exactly one visible destination node (`[data-drv="nav-target"]`): `:363`
- Exactly one visible total-distance node and one visible maneuver-distance node: `:364-365`
- No repeated visible destination/total-distance text nodes: `:366-370`
- Duplicate keyboard hint hidden: `:371`
- Enforcement font `>= 12 px`: `:360`

### Mobile / coarse pointer (`390×844`)

- Horizontal overflow `<= 2 px`: `:375`
- Combined top strip + navigation cue `<= 100 px`: `:376`
- Minimap width `<= 110 px` (compact coarse composition): `:379`
- Cluster and touch controls remain inside the viewport: `:380-381`
- No overlap and no centre-road intrusion: `:382-383`
- Exactly one visible destination/total-distance/maneuver-distance presentation: `:384-386`
- No repeated visible destination/total-distance text nodes: `:387-388`
- Enforcement font `>= 12 px`: `:389`
- At least four visible touch controls and every visible touch target `>= 44×44 px`: `:391-392`

Coarse stacking bands are fixed in CSS at coachmark `top:100px`, prompt `top:150px` and alert/toast `top:216px`, with top-band cards capped at `48px` (`src/style.css:6159-6203`). The final browser pass proves these bands do not overlap or invade the centre road area in the tested states.

---

## 4. Required-state coverage

| Required state | Evidence |
| --- | --- |
| Normal driving | `01_desktop_1366x820.png`, `02_desktop_1440x900.png`; layout assertions pass. |
| High speed | `03_high_speed.png`; velocity seeded through real `vx/vz` in the harness, not by weakening an assertion. |
| Cockpit | `04_cockpit.png`; camera preserved via existing callback. |
| Chase | `05_chase.png`; camera preserved via existing callback. |
| Pickup | `06_pickup.png`; KE-PLAY1 real boarding journey passed on the final bundle (`playwright-ke-ui1-preservation-final.log`). |
| Drop-off | `11_drop_off.png`; KE-PLAY1 real fare-paying delivery passed on the final bundle (`playwright-ke-ui1-preservation-final.log`). |
| Wrong stop | `07_wrong_stop.png`; edge alert visible, no actionable prompt, no passenger/cash mutation. |
| Speeding warning | `08_speeding_warning.png`; one ZRP caution plus one edge alert, transient toast suppressed. |
| Notification | `09_notification.png`; single toast after leaving the higher-priority alert state. |
| Mobile | `10_mobile_390x844.png`; combined top `<=100 px`, no overflow/overlap, touch targets `>=44 px`. |
| Management transition | `12_management_transition_before.png`, `12_management_transition_after.png`; mode transition remains functional. |

The KE-PLAY1 suite additionally verifies `>=44 px` on the real drop-off action (`tests/browser/ke_play1_usability_qa.spec.ts`) and the wrong-stop edge alert on mobile. Those assertions passed on the final remediation bundle; raw evidence is `playwright-ke-ui1-preservation-final.log`.

---

## 5. Visual-system conformance

- The PO-specified HUD palette is implemented as documented `--drv-*` aliases at `src/style.css:5369-5384`; canonical KE-VD1 tokens remain in `src/styles/tokens.css`. The rationale is recorded in ADR-024.
- Font aliases `--font-display`, `--font-body` and `--font-mono` point to the existing canonical font stacks in `src/styles/tokens.css:71-73`. No new font file or dependency was introduced.
- Typography follows the requested hierarchy: large speed numeral, compact street/destination/nav copy and `12px` enforcement/turn metadata. Exact computed sizes are checked where relevant by the browser suite; the PO review remains the final visual authority.
- Control icons use one inline outline SVG family generated from `ICON_PATHS` at `src/game/ui/drivingHud.ts:92-111`. No emoji or Unicode glyphs are used as controls; ordinary text punctuation is not an icon family.
- No new icon library, texture, model or runtime dependency was introduced.

---

## 6. Verdict

- **Automated KE-UI1 layout evidence:** PASS. All 3 projects passed in `playwright-ke-ui1-layout-remediation6.log`.
- **Preservation browser evidence:** PASS on the final bundle (`playwright-ke-ui1-preservation-final.log`): `11 passed`, `4 pre-existing skips`, steady draw calls `97/114` desktop and `95/96` mobile (all `< 120`).
- **Independent technical verification:** PASS (round 4). Rounds 1–3 failed on HUD, documentation and citation defects; all D1–D9 findings were remediated and independently closed in `docs/reports/KE-UI1_VERIFICATION_REPORT.md`.
- **Human visual acceptance:** PO ACCEPTED on 2026-11-30. The Product Owner confirmed the road-first HUD meets the acceptance criterion from the before/after screenshots.
- **Deployment:** YES. RC7 `258a837` is active. The live browser follow-up below confirms the KE-UI1 HUD is rendered after entering Open-World Driving Mode.

## 7. Live browser verification follow-up (2026-12-01)

The fresh-profile desktop and mobile captures in `docs/evidence/ke-ui1/live-verification-rc7/` show the actual public game after the campaign launch step and entry into driving. The live HTML references `play-BUa76jte.js` and `play-BOQ7Lifc.css`; those public files match the active RC7 server files byte-for-byte. Chrome loaded the JS, CSS, and Three.js vendor bundle with HTTP 200 at `1366×820` and `390×844`, with no cookies, Authorization header, page errors, console errors, failed requests, or mobile horizontal overflow.

The gameplay check clicked `BOARD [E]` in the fresh local-only session and advanced the passenger count from `0/15` to `15/15`. This establishes that the road-first HUD is live and interactive, not just present in the HTML shell. The initial campaign/management screen is intentional; the KE-UI1 redesign is specifically the driving HUD and only appears after selecting **Drive**. Exact hashes, screenshot SHA-256 values, response evidence, and DOM measurements are in `docs/reports/KE-UI1_DEPLOYMENT_REPORT.md` and `docs/evidence/ke-ui1/live-verification-rc7/verification.json`.
