# KE-FIRST-SHIFT1 — Implementation Report

**Scope:** Make the existing M1.1 first fare journey read as one campaign-led experience. No physics, economy, save-schema, backend, asset, or deployment changes.

## Outcome

M1.1 is the authoritative opening guide during its active first shift. The management onboarding strip and Driving HUD coachmark are suppressed only while `m1_01_first_fare` is active. Their persisted state and behavior remain available in free play and after the mission. The campaign mission remains the owner of progression; the UI does not write objective state.

Management notifications are deferred while a drawer is open and surfaced on close. Driving notifications are visually suppressed when a drawer, actionable interaction, coachmark, or alert takes priority; their lifetime pauses during suppression so feedback is not silently consumed. At mission completion, the existing story pill presents a first-shift result sourced from `fare_revenue` and `progression_reward` ledger transactions and identifies the next available mission. No reward is granted by presentation code.

Small-phone adjustments address measured layout pressure: the 360 px view hides the camera quick action from the top row (the same camera choices remain in the drawer), adjusts the lower shelf, and places the toast below the top navigation strip. The HUD was not broadly redesigned.

## Changes

- `src/game/ui/hud.ts`: guide suppression, drawer-aware deferred management toast, and ledger-backed completed M1.1/next mission pill.
- `src/game/ui/drivingHud.ts`: campaign coachmark suppression, duplicate actionable hint removal, and paused driving-toast lifetime during occlusion.
- `src/style.css`: first-shift result layout, mobile toast position, and <=380 px action/shelf layout.
- `tests/browser/ke_gameplay1_campaign_qa.spec.ts`: campaign guide, drawer/toast intersection, overflow, mission start coverage.
- `tests/browser/keLife1HudLayout.spec.ts`: free-play legacy guidance, driving prompt/feedback, drawer scrolling/toast retention, 390/360 viewports, and ledger-linked completion assertions.

## Before / after

Before, first-shift players could receive both a campaign objective and an independently persisted onboarding instruction, while a welcome toast could sit under a management drawer. The completed mission did not clearly bridge the fare to the next opportunity in the opening pill.

After, M1.1 owns the visible instruction while active; the legacy tutorial is retained for other play modes. Drawer conflicts defer the notice. The completed state reports recorded fare and mission reward values and names M1.2. Desktop and mobile captures are in [`screenshots/ke-first-shift1/`](screenshots/ke-first-shift1/): `00_before_*` are audit baselines; `01`, `02`, `03`, `05`, `06`, and `07` are post-change management, guide, result and HUD captures. `04_after_boarding_feedback.png` records the live pickup feedback state, including a wrong-stop warning after the test vehicle leaves its origin; this is expected by the current route rule, not hidden as a success state.

## Status

- **Implemented:** Yes, locally.
- **Tested:** Typecheck, production build, focused unit tests, 9 campaign/HUD browser tests, and 3 draw-call checks passed. Details in the test report.
- **Independently verified:** PASS for inspected UI changes and focused automated checks; save migration across reload was not independently tested.
- **Human validated:** Pending; protocol prepared, no human sessions claimed.
- **Deployed:** No.

No physics or authoritative simulation code changed. Existing first-shift expenses are not rolled up into a new UI total: there is no persisted mission-scoped expense window, and inventing one would duplicate simulation accounting. The existing company cash, daily revenue and Cashflow surfaces remain available.
