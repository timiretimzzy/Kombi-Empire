# KE-FIRST-SHIFT1 — Test Report

## Executed checks

| Check | Result | Evidence |
| --- | --- | --- |
| `npm run typecheck` | PASS | Completed with exit code 0 after runtime changes. |
| `npm run build` | PASS with advisory | Final production build completed after rerunning with required filesystem access; Vite reported the existing large-chunk advisory. Build manifest identifies a dirty local tree and is not release evidence. |
| `npx vitest run tests/unit/kePlay1GameplayAndSave.test.ts tests/unit/keGameplay1Missions.test.ts tests/unit/keDrive1Handling.test.ts` | PASS | 3 files, 19 tests passed. |
| `npx playwright test tests/browser/ke_gameplay1_campaign_qa.spec.ts tests/browser/keLife1HudLayout.spec.ts` | PASS | Final run: **9 passed** across Chromium, Firefox, and mobile Chromium (two campaign tests and one HUD test per project). 360×800 and 390×844 assertions execute in the HUD scenario. |
| `npx playwright test tests/browser/perf_drawcalls.spec.ts` | PASS | **3 passed**: developed-rank steady draw calls 114 Chromium, 114 Firefox, 96 mobile Chromium; all under 120. |
| Full `npm run test` | NOT RUN | Scoped implementation does not touch backend or pure simulation. The known cloud writer-lock failure remains visible in prior baseline records; it was not rerun or reclassified in this initiative. |

## Coverage added

Browser checks cover single-guide visibility, restoring legacy onboarding in free play, mission reactivation, notification deferral/retention, measured toast/drawer/control intersections, scrollability, viewport overflow at `390×844` and `360×800`, road-center intrusion, destination duplication, boarding status, delivery, ledger-derived completion values, next objective, and repeated reward prevention. Exact coverage is in `tests/browser/ke_gameplay1_campaign_qa.spec.ts` and `tests/browser/keLife1HudLayout.spec.ts`.

## Not established

No physical-device test or human playtest was performed. Save migration across reload was not independently established by these UI tests, although no save code changed. The backend writer-lock defect is unrelated and remains an open known failure from the established baseline.

## Lifecycle

- **Implemented:** Yes.
- **Tested:** Typecheck, build, 19 focused unit tests, 9 campaign/HUD browser cases, and 3 draw-call browser cases passed. Full Vitest suite not run.
- **Independently verified:** PASS for inspected UI changes and focused automated checks; save reload compatibility and human playtesting not tested.
- **Human validated:** Pending.
- **Deployed:** No.
