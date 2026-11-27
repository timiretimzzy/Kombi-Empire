# Kombi Empire — Active Beta Feedback Register

**Baseline Under Test:** `v0.9.0-rc.3` (`b768c83` / `30a1172`)  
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
