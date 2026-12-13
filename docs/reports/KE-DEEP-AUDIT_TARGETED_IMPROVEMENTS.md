# KE-DEEP-AUDIT — Targeted Improvements

- **Date:** 2026-12-13
- **Baseline:** `0.9.0-rc.10 @ ca2dc7e`
- **Implemented changes:** 1 of maximum 3. No physics constants or save fields changed.

## Selected Improvement — Brake Priority for Overlapping Inputs

### Why it was selected

The prior control branch evaluated throttle first. With forward speed and both accelerator and brake active, the brake branch was never reached (`src/game/driving/vehiclePhysics.ts`, before edit `if (throttle > 0.02)` at line 425). This is a direct, reproducible control failure. It affects keyboard overlap and touch users who may not release one pedal before pressing the other. The correction is small and does not retune handling.

### Before and after

| Before | After |
|---|---|
| Active throttle always entered the first branch; brake input did not decelerate a forward-moving van if throttle was also active. | Active brake takes priority during forward motion. Combined input matches brake-only deceleration for the first step. |
| With the accelerator still active, a player could press the brake and continue accelerating; at a standstill, the same overlap could launch forward. | While both remain active at the stop, the van holds at zero and does not enter reverse. Normal brake-only stop-cushion and reverse behavior is preserved. |
| No regression assertion described simultaneous input. | Added a regression that compares the combined-input result to brake-only, then holds both for 20 steps and asserts gear is not `R` and forward speed remains zero. |

### Files changed

- `src/game/driving/vehiclePhysics.ts` — deterministic overlapping-input priority and stop hold.
- `tests/unit/keDrive1Handling.test.ts` — additive combined-input regression.

### Tests performed

```text
npx vitest run tests/unit/keDrive1Handling.test.ts
Exit 0 — 1 file passed, 8 tests passed.

npm run typecheck
Exit 0 — client and server TypeScript checks passed.

npm run build
Exit 0 — production build and manifest generated. Vite retained its existing large-chunk advisory.

npx playwright test tests/browser/ke_gameplay1_campaign_qa.spec.ts tests/browser/keLife1HudLayout.spec.ts tests/browser/perf_drawcalls.spec.ts --project=chromium --project=mobile-viewport-chrome
Exit 0 — 8 passed. Campaign and driving HUD flows, mobile viewport, overflow and draw-call gates.

npm run test
Exit 1 — 49 passed / 1 skipped / 1 failed files; 241 passed / 1 skipped / 1 failed tests. Unrelated existing writer-lock conflict expected 409 but received 200 at tests/integration/keBeta4SaveCloudSecurity.test.ts:302.
```

### Limitations

- The regression does not yet explicitly test both controls during reverse movement, releasing one control after the stop hold, or values at the exact `0.02` threshold. These behaviors were not silently changed through parameter tuning.
- No real phone, controller, or human drive validation was performed.
- No visual change is expected from this physics rule; the captures document the current campaign/HUD baseline rather than a before/after driving image.
- Independent QA passed the two-file implementation diff and focused checks. Cross-model separation was unavailable. Human validation is pending. Nothing was deployed.

## Deferred Candidates (Not Implemented)

1. Consolidate the first-shift guide into the active M1.1 campaign instruction. The fresh browser shows both telling the player to enter driving mode. Implement only after the first-time interaction contract is written and tested.
2. Keep the first-run welcome toast from covering the mobile mission drawer. The `390×844` screenshot shows a temporary intersection, but vertical overlap is not measured by the current suite. First add a geometry assertion, then adjust toast placement or visibility.
3. Reduce simultaneous driving HUD cues on mobile. The road view has several useful cues, but their combined priority needs testing in task states before hiding anything.
