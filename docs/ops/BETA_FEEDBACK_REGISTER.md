# Kombi Empire — Active Beta Feedback Register

**Historical Baseline:** `v0.9.0-rc.3` (`b768c83` / `30a1172`)  
**Current Beta Under Test:** live public beta remains `v0.9.0-rc.6`; `v0.9.0-rc.7` is the authorized QA/release candidate pending verified cutover. Confirm the live manifest before intake.  
**Policy:** Managed under [05_BETA_FEEDBACK_LOOP.md](./05_BETA_FEEDBACK_LOOP.md). Never dismiss an item because existing automated tests pass.

---

### `FB-001` — Passengers Can Be Loaded Without Clear Directions to Their Destinations
- **Status:** `FIXED — AWAITING HUMAN RETEST` — `KE-PLAY1` engineering verification `PASS` (2026-11-28); uncoached human retest pending
- **Description:** Players can board commuters at a rank or bus stop without being told where those passengers are going, how to get there, or where drop-off is valid.
- **Reproduction Steps:**
  1. Launch `v0.9.0-rc.3` (`/play/`), start a fresh campaign, and click `Drive`.
  2. Stop at `Harare Central Rank (CBD)` and inspect the prompt (`Unload & Board at Harare Central Rank (CBD) · Press [E]`).
  3. Press `E` to board/unload commuters and observe the HUD and GPS arrow.
- **Severity:** `Critical`
- **Affected Subsystem:** `Passenger Navigation` / `Driving Session`
- **Supporting Screenshot or Recording:** Preserved on local branch `wip/ke-play1-pre-ops1` (`docs/reports/screenshots/ke-play1/before_02_driving_initial.png`); fresh before/after captures required in `KE-PLAY1`.
- **Suspected Root Cause:** Driving passenger exchange lacks destination tracking and does not bind onboard passengers to GPS routing.
- **Verified Root Cause:** `src/game/simulation/engine.ts:3822-3913` (`performDrivingPassengerExchange` unloads at any stop, allows same-stop fare farming, stores no destination POI, and skips `passengerState.accounting` conservation), `src/game/driving/drivingSession.ts:261, 927-944, 991-1006, 1025-1035` (`Route Recon` overrides onboard pax in `getNavigationTarget()`), and `src/game/ui/drivingHud.ts:489`. See [KE-PLAY1_INVESTIGATION_REPORT.md](../reports/KE-PLAY1_INVESTIGATION_REPORT.md).
- **Proposed Solution:** Track explicit `ActivePassengerTrip` destination on boarding, display destination before/after boarding, auto-route turn-by-turn GPS to drop-off stop, block invalid drop-offs at wrong stops, reconcile `passengerState.accounting` (`diff === 0`), and pay fares only on validated destination arrival.
- **Regression Test:** New pure-TS Vitest passenger destination/wrong-stop/drop-off/conservation suite + Playwright fresh-campaign delivery E2E + uncoached human retest.

---

### `FB-002` — New Players Do Not Know What They Are Supposed to Do Next
- **Status:** `FIXED — AWAITING HUMAN RETEST` — `KE-PLAY1` engineering verification `PASS` (2026-11-28); uncoached human retest pending
- **Description:** After starting a new campaign, players are dropped into Harare with no clear step-by-step first-shift objective linking Management Mode, Driving Mode, passenger pickup, delivery, and fleet growth.
- **Reproduction Steps:**
  1. Open `/play/` in a fresh browser profile (no local saves).
  2. Complete the opening launch modal (`TAKE THE KEYS & START DAY 1`).
  3. Observe Management Mode and enter Driving Mode without coaching.
- **Severity:** `Critical`
- **Affected Subsystem:** `Onboarding` / `Gameplay Loop`
- **Supporting Screenshot or Recording:** Fresh before/after captures required in `KE-PLAY1`.
- **Suspected Root Cause:** Only a small story pill exists in Management Mode and Driving Mode starts with `"Route Recon"` instead of a guided first passenger run.
- **Verified Root Cause:** `src/game/simulation/engine.ts:457-658, 856-858`, `src/game/ui/hud.ts:831-890, 1051`, and `src/game/driving/drivingSession.ts:261-289` (no persisted progressive first-shift state; tips buried in Story drawer; Driving Mode spawns on `Route Recon`). See [KE-PLAY1_INVESTIGATION_REPORT.md](../reports/KE-PLAY1_INVESTIGATION_REPORT.md).
- **Proposed Solution:** Add persisted pure-TS progressive First-Shift Onboarding Guide (`onboardingGuide.ts`) with a compact single-line Next Objective strip across Management & Driving Modes, skip/reopen controls, and additive V12 save compatibility.
- **Regression Test:** Vitest onboarding progression + Save V12 backward-compatibility test + Playwright fresh-start walkthrough + uncoached human retest.

---

### `FB-003` — Driving Is Too Difficult Without Instruction or Assist
- **Status:** `FIXED — AWAITING HUMAN RETEST` — `KE-PLAY1` engineering verification `PASS` (2026-11-28); uncoached human retest pending
- **Description:** Keyboard steering feels twitchy, braking transitions abruptly into reverse, roadside impacts bounce violently, and there is no accessible controls reference or beginner driving assist.
- **Reproduction Steps:**
  1. Enter Driving Mode in `v0.9.0-rc.3`.
  2. Tap `A`/`D` at urban/highway speed, brake to a stop with `S` at a bus bay, and look for an in-game Controls/Assist settings drawer.
- **Severity:** `Critical`
- **Affected Subsystem:** `Driving Controls` / `Vehicle Physics`
- **Supporting Screenshot or Recording:** Fresh before/after captures required in `KE-PLAY1`.
- **Suspected Root Cause:** Digital keyboard steer jumps instantaneously `0 → ±1`, brake enters reverse with zero stop cushion, and no steering sensitivity or assist mode exists.
- **Verified Root Cause:** `src/game/driving/drivingInput.ts:91-93, 133-146, 180-214`, `src/game/driving/vehiclePhysics.ts:327-335, 353-364, 386-404`, and `src/game/ui/drivingHud.ts:120-140, 183-191`. See [KE-PLAY1_INVESTIGATION_REPORT.md](../reports/KE-PLAY1_INVESTIGATION_REPORT.md).
- **Proposed Solution:** Add progressive keyboard steering ramp/return, persisted `Assisted` (default) vs `Standard` modes + Steering Sensitivity slider, brief brake-to-stop cushion (`0.3–0.45 s`) before Reverse `R`, forgiving tangent guardrail slide, and an on-demand Controls drawer — preserving H100/H200/Quantum handling differences.
- **Regression Test:** Vitest physics tests (brake stop cushion, steering sensitivity curve, H100 vs Quantum differentiation, tangent slide) + Playwright Controls drawer persistence test + human retest.

---

### `FB-004` — Yellow and White Road Markings Visually Shimmer and Appear to Move
- **Status:** `FIXED — AWAITING HUMAN RETEST` — `KE-PLAY1` engineering verification `PASS` (2026-11-28); uncoached human retest pending
- **Description:** While driving down Harare roads, yellow edge lines and white center markings appear unstable and seem to crawl or move along the road.
- **Reproduction Steps:**
  1. Enter Driving Mode in Harare CBD on `v0.9.0-rc.3`.
  2. Drive forward along Nelson Mandela Avenue across intersections in Chase and Cockpit views.
- **Severity:** `Critical`
- **Affected Subsystem:** `3D Road Rendering`
- **Supporting Screenshot or Recording:** Fresh before/after multi-heading captures required in `KE-PLAY1`.
- **Suspected Root Cause:** Coplanar road/marking depth Z-fighting (`camera.near = 0.2`, no `polygonOffset`, overlapping intersections) plus terrain UV scrolling bug.
- **Verified Root Cause:** `src/game/rendering/three/driving/harareDrivingScene.ts:267, 294-332, 375-381, 628-632, 672-673, 1136-1212` (near/far `4100:1`, zero `polygonOffset`, compressed Y stack `0.02..0.048`, coplanar junctions, pothole overlap `0.018..0.058`, per-edge dash resets, AND `groundTex.offset` scrolling continuously against `200 m`-snapped `groundMesh`). See [KE-PLAY1_INVESTIGATION_REPORT.md](../reports/KE-PLAY1_INVESTIGATION_REPORT.md).
- **Proposed Solution:** Raise chase `camera.near` (`0.55`, cockpit `0.32`), add opposing `polygonOffset` on terrain/asphalt vs road markings, tier road-class Y heights, lower intersection discs below arterial tarmac, trim markings at junctions, compute continuous world-arc-length white dashes, and lock `groundTex.offset` strictly to `groundMesh.position`.
- **Regression Test:** Multi-heading Chase + Cockpit visual verification screenshots + Driving Mode draw-call/FPS parity test + human retest.

---

### `FB-005` — Minimap / Map Does Not Reliably Correspond to the Roads Players See
- **Status:** `FIXED — AWAITING HUMAN RETEST` — `KE-PLAY1` engineering verification `PASS` (2026-11-28); uncoached human retest pending
- **Description:** Intersections and left/right turns on the minimap do not intuitively match what the player sees through the windshield, and some roads shown on the minimap are absent in 3D on Low/Balanced presets.
- **Reproduction Steps:**
  1. Enter Driving Mode on Balanced/Low preset and drive South or East in Harare CBD.
  2. Compare left/right turns out the windshield with the static North-Up minimap (`540 m` radius) vs active 3D chunks (`300–400 m`).
- **Severity:** `Critical`
- **Affected Subsystem:** `Minimap/Map` / `World Streaming`
- **Supporting Screenshot or Recording:** Fresh before/after captures required in `KE-PLAY1`.
- **Suspected Root Cause:** Static North-Up minimap without a compass badge confuses left/right orientation; minimap query radius (`540 m`) exceeds Low/Balanced 3D chunk radius (`300–400 m`); midpoint-only chunk ownership drops long crossing segments.
- **Verified Root Cause:** `src/game/ui/drivingHud.ts:178-181, 552, 561-566, 678`, `src/game/rendering/graphicsQuality.ts:38, 54`, and `src/game/rendering/three/driving/harareDrivingScene.ts:1004, 1015-1023, 1122-1126`. See [KE-PLAY1_INVESTIGATION_REPORT.md](../reports/KE-PLAY1_INVESTIGATION_REPORT.md).
- **Proposed Solution:** Default minimap to Heading-Up GPS with rotating `N` badge and `HDG UP / NORTH UP` toggle, align minimap radius (`280 m`) strictly inside minimum 3D road chunk coverage (`>= 420 m`), and handle long chunk-crossing segments deterministically.
- **Regression Test:** Coordinate-transform chirality unit tests + chunk-crossing segment test + Playwright minimap toggle & visual road-correspondence inspection + human retest.

---

### `FB-006` — Driving HUD Is Overloaded With Text and Competing Overlays
- **Status:** `FIXED — AWAITING HUMAN RETEST` — `KE-PLAY1` engineering verification `PASS` (2026-11-28); uncoached human retest pending
- **Description:** Top action buttons wrap into multiple rows, raw OSM tags (`TERTIARY · ONE-WAY`), permanent keyhints, sticky never-fading toasts, verbose contract pills, and centered prompts clutter the driving view (especially on mobile).
- **Reproduction Steps:**
  1. Enter Driving Mode on desktop (`1366×820`) and mobile (`390×844`) in `v0.9.0-rc.3`.
  2. Observe top bars, sticky recovery toast, centered prompt over the kombi, and bottom hint bar.
- **Severity:** `High`
- **Affected Subsystem:** `Driving HUD` / `UI/UX`
- **Supporting Screenshot or Recording:** Fresh before/after desktop & mobile captures required in `KE-PLAY1`.
- **Suspected Root Cause:** No strict visibility hierarchy separating always-visible driving essentials from on-demand tools and transient alerts.
- **Verified Root Cause:** `src/game/ui/drivingHud.ts:86, 102-191, 407-456` and `src/style.css:3887-3904, 4152-4181, 4439-4463` (no toast auto-fade timer, `margin-top: auto` prompt overlaps kombi, wrapping topbar, permanent 7-item desktop keyhint bar). See [KE-PLAY1_INVESTIGATION_REPORT.md](../reports/KE-PLAY1_INVESTIGATION_REPORT.md).
- **Proposed Solution:** Reorganize into 3-tier HUD hierarchy (Always Visible / On-Demand / Hidden Unless Relevant), auto-fade toasts after ~3.6 s, move prompts clear of the kombi silhouette, and keep mobile HUD compact.
- **Regression Test:** Playwright desktop & mobile (`390×844`) zero-overflow + auto-fade toast + HUD hierarchy assertions + visual QA inspection.

---

### `FB-007` — Visible Writing Reads Like Internal Dev Notes or Generic AI Filler
- **Status:** `FIXED — AWAITING HUMAN RETEST` — `KE-PLAY1` engineering verification `PASS` (2026-11-28); uncoached human retest pending
- **Description:** Players see internal GIS/engine terms (`REAL HARARE OSM`, `TERTIARY`, `Local 3D`, `Off-Screen`, `Sim Tier`, `Schema V12`, `Classic Sandbox`, `DAY 1 STARTING REALITY (NO HANDOUTS)`) and mechanical/meta copy (`Route Recon`, `Emergency Honest Work`, `Completes X's redemption arc`, `zero PII`).
- **Reproduction Steps:**
  1. Inspect Campaign Launch Modal, Management Mode Fleet/Routes/Story/Inspector/Saves tabs, Account Modal, and Driving Mode HUD in `v0.9.0-rc.3`.
- **Severity:** `High`
- **Affected Subsystem:** `Copy/Writing` / `UI/UX`
- **Supporting Screenshot or Recording:** Copy audit table in `KE-PLAY1_INVESTIGATION_REPORT.md` + UI screenshots.
- **Suspected Root Cause:** Engineering phase labels and internal simulation terminology leaked directly into player-facing templates.
- **Verified Root Cause:** 28+ player-visible strings verified across `src/game/ui/{drivingHud,hud,campaignLaunchModal,accountModal}.ts`, `src/game/driving/drivingSession.ts`, and `src/game/story/chapters.ts` (`TERTIARY`, `Local 3D`, `Off-Screen`, `Sim Tier`, `Schema V12`, `zero PII`, `redemption arc`, `character arc`, `Acts I–IV Playable`). See [KE-PLAY1_INVESTIGATION_REPORT.md](../reports/KE-PLAY1_INVESTIGATION_REPORT.md).
- **Proposed Solution:** Complete player-facing copy rewrite across UI modals, HUDs, driving contracts, and chapter objectives while preserving Harare character voices.
- **Regression Test:** Automated Playwright negative-regex scan forbidding leaked dev terms in player UI + manual copy review.

---

### `FB-008` — Kombi Cannot Reach Believable Open-Road Speed
- **Status:** `FIXED — AWAITING HUMAN RETEST` — `KE-LIFE1` engineering verification recorded in `KE-LIFE1_VERIFICATION_REPORT.md`; uncoached human retest pending
- **Description:** A loaded H100 settles around `35–41 km/h` and even an empty dry kombi only reaches about `54 km/h`, so Harare journeys never feel like real long-distance driving.
- **Reproduction Steps:**
  1. Start a fresh `v0.9.0-rc.6` campaign, enter Driving Mode on a dry open road, hold full throttle, and observe the speedometer over 20–120 seconds.
  2. Repeat with passengers and in rain; compare against the nominal kombi capability and expected high-road pace.
- **Severity:** `Critical`
- **Affected Subsystem:** `Driving Controls` / `Vehicle Physics`
- **Supporting Screenshot or Recording:** `docs/evidence/ke-life1-baseline/h100_speed_sweep.json`; post-fix district capture `docs/reports/screenshots/ke-life1/stage4/07_borrowdale_high_speed_road.png`.
- **Suspected Root Cause:** Display clamp or low engine power.
- **Verified Root Cause:** Physics equilibrium, not a clamp. At pre-fix baseline `337ed23` this was `src/game/driving/vehiclePhysics.ts:73-169` (`maxForwardKmh: 94`, torque falloff), `:323-324`, `:337-358`, `:386-389`; see [KE-LIFE1_INVESTIGATION_REPORT.md](../reports/KE-LIFE1_INVESTIGATION_REPORT.md). Current tree uses `src/game/driving/vehiclePhysics.ts:78` (`maxForwardKmh: 164`) with rebalanced torque/drag.
- **Proposed Solution:** Rebalance high-speed torque/drag while preserving the 0–60 km/h curve, low-speed rank control, braking, collision response and steering assist.
- **Regression Test:** `tests/unit/keLife1SpeedAndEnforcement.test.ts`; Playwright Stage 4 Borrowdale high-speed road capture; uncoached human retest of fast driving plus rank parking/reversing.

---

### `FB-009` — Speeding Enforcement Felt Sparse, Binary and Disconnected From Visible Police
- **Status:** `FIXED — AWAITING HUMAN RETEST` — `KE-LIFE1` engineering verification recorded in `KE-LIFE1_VERIFICATION_REPORT.md`; uncoached human retest pending
- **Description:** A single fixed-poi fine model with no caution, visible patrol, offence history or graduated consequence makes speeding feel arbitrary.
- **Reproduction Steps:**
  1. Enter Driving Mode, exceed the posted limit near a ZRP checkpoint, then repeat away from every checkpoint.
  2. Observe warnings, fines, cooldowns and whether any patrol can be connected to the event.
- **Severity:** `Critical`
- **Affected Subsystem:** `Economy` / `Compliance` / `Driving Session`
- **Supporting Screenshot or Recording:** `docs/reports/screenshots/ke-life1/stage4/01_cbd_rank.png`; Stage 4 diagnostics `docs/evidence/ke-life1-integration/logs/stage4-browser-summary.json`.
- **Suspected Root Cause:** Missing police AI or broken fine display.
- **Verified Root Cause (pre-fix baseline `337ed23`):** `src/game/driving/drivingSession.ts:955-969` checked only the nearest `zrp_checkpoint` within ~`22 m`; `src/game/simulation/engine.ts:4172-4212` applied a flat `US$35` fine; only five POIs existed at `src/game/world/harareOpenWorldMap.ts:669-687`, `:1025-1039`. Current implementation: `src/game/driving/speedEnforcement.ts:13-16,51-99`, `src/game/driving/drivingSession.ts:844-856,924-953`, `src/game/simulation/engine.ts:4197-4219`.
- **Proposed Solution:** Deterministic caution→citation observations from fixed sources and visible mobile patrols, duplicate suppression, graduated fines, and all debits through `SimulationEngine.applyCashChange()`.
- **Regression Test:** `tests/unit/keLife1SpeedAndEnforcement.test.ts`, `tests/unit/keLife1TrafficAndPatrol.test.ts`; uncoached human retest must confirm fines are explainable and cautions come first.

---

### `FB-010` — Harare Felt Static: Thin Traffic, Empty Ranks and Repeated Roadside Buildings
- **Status:** `FIXED WITH KNOWN DATA LIMITATION — AWAITING HUMAN RETEST` — derived infrastructure is present; full OSM footprint/land-use tag pass remains incomplete
- **Description:** Traffic density never changed with time/weather, ranks had only static commuter copies, and buildings felt like the same asset repeated with different colours.
- **Reproduction Steps:**
  1. Drive through CBD, Mbare, Southerton, Highfield, Glen View and Borrowdale in the baseline `v0.9.0-rc.6` build at different times.
  2. Compare traffic volume, rank activity, street people, road furniture and district character.
- **Severity:** `High`
- **Affected Subsystem:** `Traffic` / `NPC Ecosystem` / `3D World Rendering` / `Driving HUD`
- **Supporting Screenshot or Recording:** `docs/reports/screenshots/ke-life1/stage4/01_cbd_rank.png`, `03_mbare.png`, `04_southerton.png`, `05_highfield.png`, `06_glen_view_residential.png`, `07_borrowdale_high_speed_road.png`.
- **Suspected Root Cause:** Missing assets rather than unwired systems.
- **Verified Root Cause (pre-fix baseline `337ed23`):** `src/game/driving/openWorldTraffic.ts:26-33`, `:146-155`, `:112-144`; Driving Mode had only static POI commuters at `src/game/rendering/three/driving/harareDrivingScene.ts:1530-1549`; buildings were procedural at `:1394-1471`; OSM extractor kept roads only at `scripts/extract_harare_osm.mjs:45-60`, `:263-295`, `:335-348`. Current dynamic rank/static commuter gate: `src/game/rendering/three/driving/harareDrivingScene.ts:508-510,1660-1668`.
- **Proposed Solution:** Bounded district/hour/weather traffic profiles, pure-TS rank NPC roles, instanced decor/NPC rendering with camera culling, and additive derived crossing/signal/restriction/speed-sign records without changing road IDs or Save V12.
- **Regression Test:** `tests/unit/keLife1TrafficAndPatrol.test.ts`, `tests/unit/keLife1RankNpcs.test.ts`, `tests/unit/keLife1MapAndRoads.test.ts`, `tests/browser/keLife1Stage4World.spec.ts`; human retest must judge whether Harare feels alive without developer terminology or performance loss.

---

### `FB-011` — Driving HUD Still Occupies Too Much of the Road
- **Status:** `PO ACCEPTED — AWAITING VERIFIED RELEASE` — `KE-LIFE1` Lane E fix was rejected by the Product Owner; `KE-UI1` road-first redesign is implemented, author-tested, PO-approved from before/after screenshots and independently verified `PASS`; release audit/cutover remain pending
- **Description:** Permanent key-hint walls, stacked action buttons and competing pills confuse the player instead of returning screen space to the road. Product Owner rejection: “when I look at the screen, I should see Harare and the road first. I should not have to look through five different text boxes to find the road.”
- **Reproduction Steps:**
  1. Enter Driving Mode on desktop `1366×820` and mobile `390×844` in the baseline build.
  2. Observe top actions, key hints, prompt placement, minimap, speed and passenger information.
- **Severity:** `High`
- **Affected Subsystem:** `Driving HUD`
- **Supporting Screenshot or Recording:** Before: `docs/reports/screenshots/ke-ui1/before_*.png` (committed KE-LIFE1 blobs); after: `docs/reports/screenshots/ke-ui1/*.png` across desktop, mobile, camera, pickup, drop-off, wrong-stop, speeding, notification and management transition states.
- **Suspected Root Cause:** CSS-only tier labels without runtime visibility policy.
- **Verified Root Cause:** Read-only audit at `docs/reports/KE-UI1_INVESTIGATION_REPORT.md`: the pre-redesign HUD rendered up to four duplicate destination/distance treatments, four passenger-status treatments and two route cards; see `src/game/ui/drivingHud.ts` pre-change template lines cited in that report. The problem was information architecture, not font size.
- **Proposed Solution:** `KE-UI1` road-first edge composition with one authoritative display per category, icon-only labelled actions, compact dismissible coachmark, on-demand drawer, edge alert and single transient toast.
- **Regression Test:** `tests/browser/keLife1HudLayout.spec.ts` plus `tests/browser/ke_play1_usability_qa.spec.ts`; stronger geometry, duplication, no-centre-panel, overlap, accessibility and touch-target gates pass across chromium, firefox and mobile-viewport-chrome. PO retest approved the road-first composition on 2026-11-30; broader unaided player validation remains `PENDING`.

---

## RC7 public-beta intake workflow (2026-11-30)

Use this workflow for every new observation received after the next authorized RC7 public beta cutover is live.

1. **Confirm the build first.** Record the live `/kombi-empire/build-manifest.json` version and commit hash, plus the player's browser/device. If the manifest does not match the authorized release candidate, stop and check deployment state before assigning a code root cause.
2. **Create the next `FB-NNN` record** with all nine mandatory fields from `docs/ops/05_BETA_FEEDBACK_LOOP.md:20-32`. Use plain-language player description, not internal milestone jargon.
3. **Reproduce independently** on desktop and, where relevant, at mobile `390×844`. Capture screenshot or recording. If reproduction fails, record that honestly; do not dismiss the report.
4. **Triage severity** using `Critical / High / Medium / Low`. Any `Critical` core-loop break or misleading world issue pauses lower-priority feature work.
5. **Read-only root-cause audit** must cite exact `repo/path:line` evidence. Until then, `Verified Root Cause` remains `UNVERIFIED`.
6. **Fix in a scoped lane** with a targeted regression test that exercises the observed defect path. Never weaken or delete assertions.
7. **Independent verification** must inspect the actual diff, run prescribed commands and issue exactly `PASS`, `FAIL` or `NOT TESTED`, per `docs/ops/02_INDEPENDENT_VERIFICATION_PROTOCOL.md:31-34`. `CONDITIONAL PASS` is not a valid verifier verdict.
8. **Human retest is mandatory.** A report can only close when the original or another uncoached player confirms the fix. Automated green tests alone are never closure evidence.
9. **Feed unresolved patterns into the next milestone.** Prefer issues that damage fun, clarity, driving feel, Harare authenticity or performance over feature-count expansion.

Player-facing copy is in `docs/reports/KE-LIFE1_BETA_TESTING_INSTRUCTIONS.md`.
