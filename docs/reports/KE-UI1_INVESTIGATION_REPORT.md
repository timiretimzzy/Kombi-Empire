# KE-UI1 — Driving HUD Investigation Report

**Phase:** Read-only investigation, completed before implementation.
**Method:** Source/test inspection and browser-contract audit. PNG files were not visually decoded by this model; the Product Owner’s written critique is the visual acceptance basis.
**Primary sources:** `src/game/ui/drivingHud.ts`, `src/style.css`, `tests/browser/**`, `docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md`.

---

## 1. Current rendered blocks

All line citations refer to the pre-KE-UI1 working tree.

| # | DOM block | Template | Data source / visibility |
| --- | --- | --- | --- |
| 1 | `.drv-topbar` | `src/game/ui/drivingHud.ts:195-236` | Flex row containing nav card, passenger pill, contract pill, four text actions. |
| 2 | `.drv-nav-card` | `src/game/ui/drivingHud.ts:196-211` | Speed limit, ZRP state, road name/district, arrival arrow, destination and distance. Updated at `:824-839`. |
| 3 | `.drv-trip-pill` | `src/game/ui/drivingHud.ts:213-218` | Passenger destination/count/status; updated by `updateTripPill()` at `:690-722`. |
| 4 | `.drv-contract-pill` | `src/game/ui/drivingHud.ts:220` | Live contract/timer/reward; updated at `:851-871`. |
| 5 | `.drv-top-actions` | `src/game/ui/drivingHud.ts:222-235` | Four large text buttons: missions/map count, map mode, assist, manage. |
| 6 | `.drv-turn-card` | `src/game/ui/drivingHud.ts:238-246` | Navigation icon/headline/subline/distance/off-route; updated at `:724-732`. |
| 7 | `.drv-wrong-way` | `src/game/ui/drivingHud.ts:248-250` | One-way warning; toggled at `:828`. |
| 8 | `.drv-toast` | `src/game/ui/drivingHud.ts:252-255` | One transient notification; shown at `:873-883`, centred by CSS at `:4179-4195`. |
| 9 | `.drv-driving-onboarding` | `src/game/ui/drivingHud.ts:257-264` | Step/title/hint plus minimise/skip/restart; `syncDrivingOnboarding()` at `:659-688`. |
| 10 | `.drv-drawer` | `src/game/ui/drivingHud.ts:266-320` | On-demand controls, assist, jobs and districts; fixed overlay CSS at `:4628-4654`. |
| 11 | `.drv-prompt` | `src/game/ui/drivingHud.ts:322-330` | Contextual prompt plus disabled/enabled action; updated at `:885-906`. |
| 12 | `.drv-bottom-row` | `src/game/ui/drivingHud.ts:332-374` | Minimap, context hint, vehicle cluster. |
| 13 | `.drv-touch-controls` | `src/game/ui/drivingHud.ts:376-387` | Mobile steering/pedals; bound at `:601-623`; shown by `@media` at `:4492-4607`. |

The root is created at `src/game/ui/drivingHud.ts:191-194` and appended at `:389`. Driving entry/exit visibility is wired at `src/main.ts:2027-2029` and `:2047-2049`. DOM updates are throttled to ~12 Hz and the minimap to ~7 Hz at `src/game/ui/drivingHud.ts:637-657`.

---

## 2. Authoritative state sources

| Display | Authoritative source | Presentation adapter |
| --- | --- | --- |
| Street / district / road class | `DrivingSessionSummary.roadName`, `districtName`, `osmHighway` (`src/game/driving/drivingSession.ts:143-146`) | `src/game/ui/drivingHud.ts:824-825` |
| Speed limit / overspeed | `session.physics.speedLimitKmh`, `physics.speedKmh` | `:826-827`, `:738-760` |
| Destination / distance | `summary.navTargetName`, `navRoadDistanceMeters`, `navNextRoadName` (`drivingSession.ts:158-162`) | `:832-839` |
| Passenger trip | `summary.activePassengerTrip` (`drivingSession.ts:164`) | `:690-722` |
| Gear / fuel / condition / pax | `session.physics.gear`, `veh.fuelLevelLitres`, `veh.condition`, `veh.passengersOnBoard` | `:926-949` |
| Turn guidance | `summary.guidance` (`drivingSession.ts:163`; shape at `src/game/driving/navigationGuidance.ts:31-42`) | `:724-732` |
| Wrong stop | `summary.nearbyPrompt.kind === 'wrong_stop'` (`drivingSession.ts:1251-1257`) | `:707-721`, `:898-901` |
| Notification | `summary.lastNotification` (`drivingSession.ts:170`) | `:873-883` |
| Onboarding | `snapshot.onboardingGuide` via `getActiveOnboardingStep()` | `:659-688` |
| Context interaction | `summary.nearbyPrompt` (`drivingSession.ts:168`) | `:762-782`, `:885-906` |
| Minimap | `session.navRoute`, `HARARE_OPEN_WORLD.pois`, `session.traffic.agents` | `:1000-1150` |

The HUD reads only `DrivingSessionSummary`, `SimulationSnapshot`, physics and existing callbacks; it does not mutate simulation state. That boundary must remain intact.

---

## 3. Duplicate-information groups

| Group | Repeated presentations | Why it competes with the road |
| --- | --- | --- |
| D1 Destination / distance | Nav card destination + distance (`:205-210`, `:832-839`), trip pill destination (`:213-218`, `:697`), guidance subline total distance (`:729`), wrong-stop text repeating destination (`:711`). | Same destination/distance appears up to four times in separate cards. |
| D2 Passenger status | Trip pill (`:213-218`), prompt label/detail (`:885-890`), cluster pax (`:368-371`, `:944`), service notification from `lastNotification`. | Count and service state compete across top, prompt and bottom. |
| D3 Speed / limit | Limit circle (`:198`, `:826`), enforcement overspeed text (`:738-760`), large cluster speed (`:353-357`, `:928`), brake context hint (`:775`). | Four separate numeric/text treatments. |
| D4 Navigation | GPS arrow/target/dist (`:206-210`) plus turn card icon/headline/subline/distance (`:238-246`) plus off-route banner (`:245`, `:731`). | Two route cards and two arrows describe the same maneuver. |
| D5 Wrong stop | Trip status (`:707-721`), prompt card with disabled button (`:885-906`), separate wrong-way banner (`:828`). | Central/redundant warning card obscures the forward view. |
| D6 Onboarding | Driving onboarding panel (`:257-264`) plus management onboarding strip (`src/style.css:5313-5355`). | Permanent instruction wall rather than compact coachmark. |
| D7 Notifications | Toast (`:252-255`) plus prompt detail repeating fare/instruction (`:889`) plus contract pill (`:220`, `:851-871`). | Stacked transient and persistent messages. |
| D8 Map / route | Minimap route ribbon (`:1071-1087`), nav card arrow/destination, turn-card distance. | Route shown three ways at once. |
| D9 Vehicle flags | Cluster indicators/tags (`:343-352`, `:946-949`) plus top map/assist/manage actions and drawer controls. | Decorative duplicate status chips increase chrome. |

---

## 4. Mobile / coarse-pointer behaviour

- `@media (max-width: 900px), (pointer: coarse)` at `src/style.css:4492-4607` hides contract pill and context hint (`4496-4499`), wraps the top bar (`4500-4504`), makes nav/trip cards full width (`4516-4520`), stretches the prompt (`4521-4528`), turns the cluster into a full-width row (`4560-4587`) and reveals touch controls (`4588-4606`).
- The result is vertical card stacking inside a 390 px viewport, exactly the “narrow vertical wrapping” and “giant nav card” problem in the PO brief.
- Later overrides at `src/style.css:5356-5363` keep large touch targets but do not solve the stacked composition.

---

## 5. Protected contracts

Existing browser specs require:

- Ten preserved testids at `tests/browser/keLife1HudLayout.spec.ts:17-28`, checked at `:180-190`.
- Context hint visibility at `:217-226` (desktop) — obsolete duplicate; replace with prompt/no-duplicate gate.
- Four top action buttons at `:185` — obsolete chrome count; replace with accessible-name and function checks.
- Prompt/touch geometry at `:261-287` and mobile overflow at `:266-282`.
- Passenger destination, boarding status, wrong-stop status, correct-stop class and prompt text at `tests/browser/ke_play1_usability_qa.spec.ts:267-354`.
- Minimap orientation text contract at `tests/browser/ke_play1_usability_qa.spec.ts:257-265`.
- Touch controls and drawer access at `tests/browser/open_world_driving_qa.spec.ts:105-135`.

`data-testid` identifiers must be preserved. Any assertion replacement must be equal or stronger and be recorded in the verification report.

---

## 6. Safe presentation removals vs protected logic

**Safe to remove or relocate (presentation only):** duplicate destination/distance text, trip-status verbose copy from visible area, second route arrow, permanent key hints, contract timer from the top row, wrong-way/all-caps centre banner, onboarding wall, duplicate lights/engine chips, large text action buttons.

**Protected (must not change):** `DrivingSession`, `SimulationEngine`, `DrivingSessionSummary`, passenger conservation, cash mutations, navigation graph, save schema V12, minimap projection math, throttles, camera/lights/assist/recovery callbacks, onboarding persistence, all Playwright testids.

---

## 7. Conclusion

The problem is information architecture, not font size. The HUD currently presents nine persistent or semi-persistent cards around the centre of the screen, with four duplicate destination/distance treatments and four passenger-status treatments. The redesign must replace those cards with one edge-anchored top strip, one navigation cue, one passenger indicator, one instrument cluster, one minimap, one contextual prompt, one alert and one transient notification, all derived from the same `DrivingSessionSummary` state.
