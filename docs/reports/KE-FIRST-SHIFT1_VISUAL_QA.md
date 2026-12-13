# KE-FIRST-SHIFT1 — Visual QA

## Method

Playwright Chromium captures and DOM rectangle assertions were added for desktop `1366×820`, mobile `390×844`, and narrow mobile `360×800`. Intersections are calculated from `getBoundingClientRect()` for toast versus drawer, drawer close action, and mission start action; viewport overflow is checked as `documentElement.scrollWidth - innerWidth <= 2 px`. HUD assertions measure road-center intruders, duplicate destination/distance nodes, and touch target reachability. Automated screenshots are evidence of the rendered build, not human visual acceptance.

## Captures

Baseline captures from the preceding audit: [`00_before_management_guide_1366x820.png`](screenshots/ke-first-shift1/00_before_management_guide_1366x820.png) and [`00_before_mobile_management_guide_390x844.png`](screenshots/ke-first-shift1/00_before_mobile_management_guide_390x844.png).

Post-change captures: [`01 desktop management`](screenshots/ke-first-shift1/01_after_management_primary_objective_1366x820.png), [`02 390 px management`](screenshots/ke-first-shift1/02_after_mobile_management_primary_objective_390x844.png), [`03 driving guide`](screenshots/ke-first-shift1/03_after_driving_primary_guide.png), [`04 boarding feedback`](screenshots/ke-first-shift1/04_after_boarding_feedback.png), [`05 shift result`](screenshots/ke-first-shift1/05_after_first_shift_result.png), [`06 mobile drawer`](screenshots/ke-first-shift1/06_mobile_campaign_drawer_390x844.png), and [`07 360 px driving HUD`](screenshots/ke-first-shift1/07_driving_hud_360x800.png).

## Findings

- Management M1.1 presents one primary mission objective; the legacy strip is not concurrently rendered. The first-use toast remains visible in open scene space when no drawer is open.
- While the mission drawer is open, the nonessential toast is hidden/deferred. Tests check actual notification/drawer/control rectangle intersections and confirm the drawer can scroll to later actions.
- On completion, the compact result presentation wraps its ledger values and next mission name rather than truncating them. It does not claim a shift expense total that the current persisted data cannot support.
- At 360 px, the camera shortcut is removed from the crowded top row but remains inside the camera drawer. The lower instrument shelf is shifted to avoid a measured center-space collision. At both phone widths, the tests require no horizontal overflow (>2 px) and verify controls remain reachable.
- The post-boarding screenshot can show “Wrong stop” because the automated scenario advances the kombi from Central Rank before capture. The session correctly treats any non-origin/non-destination stop with passengers aboard as wrong; this warning should not be mistaken for the pickup result itself.

## Result / limitations

Final browser geometry checks passed in 9 campaign/HUD cases across Chromium, Firefox, and mobile Chromium. The draw-call suite also passed separately. The independent verifier returned PASS for the inspected UI changes and focused automated checks. Physical phones, contrast tooling, and human visual acceptance were not performed; browser viewport emulation is not hardware validation.
