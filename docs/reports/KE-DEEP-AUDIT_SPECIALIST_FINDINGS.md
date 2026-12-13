# KE-DEEP-AUDIT — Specialist Findings and Independent Review

- **Date:** 2026-12-13
- **Baseline:** `0.9.0-rc.10 @ ca2dc7e`
- **Mode:** Read-only specialist audits; the Product Director selected and implemented one narrow correction after findings converged.
- **Applicable gates:** G1, G2, G3, G5, G6 (partial), G8 (check), G9, G10. G4 not changed; G7 not changed; G11 prohibited/no deployment.

## Team and Scope

| Role | Ownership | Evidence contribution |
|---|---|---|
| Game Director / Lead Analyst | Overall coherence, motivation, prioritization | Cross-system synthesis, live fresh-session browser inspection, ranking and scope decisions. |
| Visual Experience Specialist | Environment, vehicle, presentation and mobile visual review | Source + archived screenshot review; no fresh browser run by this reviewer. |
| Gameplay and Narrative Designer | First-session objective, progression, loops, story | Source/tests audit; flagged simultaneous campaign and tutorial guidance. |
| Driving and Vehicle Dynamics Specialist | Input, handling model, camera, road behavior | Source/tests audit; isolated throttle-before-brake priority. |
| Technical Experience and Performance Specialist | Renderer lifecycle, streaming, draw calls, payload | Source audit and current run metrics; no real-device, FPS, or soak measurements. |
| Independent QA and Product Verifier | Read-only diff, test, assertion integrity, edge cases | Separate agent re-ran typecheck and focused Vitest; cross-model separation was not available. |

All specialist reviewers were read-only. No concurrent writer lanes were used. The implementation stayed with the director because it was a two-file, sequential control-priority correction. No role had permission to alter unrelated systems.

## Cross-Specialist Findings

### A. The opening identity is specific; the instruction hierarchy is not

The new campaign begins with a coherent player identity and “Bay 1 Morning Load” objective (`src/game/missions/campaignMissions.ts:112-156`). In the actual first campaign browser session, the mission pill said “Enter Driving Mode” while the legacy guide said “Step 1/5 · Take the wheel · Tap Drive to start your first run” (`src/game/simulation/onboardingGuide.ts:180-218`; `src/game/ui/hud.ts:525`). Gameplay and director review agree that the core goal is understandable, but two systems frame the same goal in parallel. The remaining argument is small: the strip is brief and reinforces the task, but it occupies more visual space and makes the new mission layer feel bolted onto older onboarding. Recommended owner: gameplay designer + UI/UX auditor, after a short human observation.

### B. Information is available, but simultaneous cues are expensive

The driving HUD has independent nodes for navigation guidance, onboarding, passenger trip, contextual boarding, contract, minimap and telemetry (`src/game/ui/drivingHud.ts:290-357,456`). The fresh browser showed several at once. The current KE-UI1 suite confirms geometry, non-duplication for selected states and road-center clearance; it does not prove that every cue is equally important or that the primary action is obvious without reading all of them. On mobile, the on-demand drawer is large but scrollable; in the fresh campaign board screenshot, the welcome toast intersects its lower content. The visual reviewer independently warns against letting the road become secondary to presentation overlays.

### C. Visual identity is more convincing than district identity

The screenshot shows Zimbabwean color, kiosks, stalls, shade umbrellas, a named rank, local signage and a kombi in a clear diorama frame. The code declares a 72 m × 72 m management ground (`src/game/rendering/three/environment/groundBuilder.ts:20`), and reuses three businesses across distinct named zones (`harareSliceBuilder.ts:47-80`). This is acceptable as a Central Rank model; it is insufficient evidence that those named districts look distinct. Visual specialist recommends fewer, more recognizable landmarks and careful framing before adding density. Director agrees, but ranks this below first-session clarity. No new art change was safe to justify from this one visual pass.

### D. Driving model has a strong technical base; human feel is still unknown

The model includes power-limited acceleration, mass, rain/surface effects, braking, stop cushion, reverse, steering assists and frame-rate coverage; see `src/game/driving/vehiclePhysics.ts:400-456` and `tests/unit/keDrive1Handling.test.ts:195-330`. The dedicated KE-DRIVE1 report measures speed and braking. Driving reviewer identified the exact control collision: prior code entered the throttle branch before considering active brake. This was independently reproduced from branch ordering and fixed without parameter tuning. However, subjective response, cockpit camera transitions, and physical phone steering remain human-test questions.

### E. Performance is within the focused draw-call gate; cold-load and soak are open

This audit's draw-call test passed: desktop Chromium `97` initial / `114` developed L3; mobile-viewport Chromium `95` / `96`. These numbers are the test’s steady-call diagnostic, not an FPS or memory result. The diagnostics separately logged shadow-pass counts higher than 120; the test asserts the steady/last draw-call value (`tests/browser/perf_drawcalls.spec.ts:83,142,157`). Low/Balanced/High profiles, streamed chunks and explicit disposal are present (`src/game/rendering/graphicsQuality.ts:29-70`; `src/game/rendering/three/driving/harareDrivingScene.ts:73-74,513-537,1728-1772`). The `ke_beta5_perf_and_soak` suite and real-network load were not run. Current build chunk size warrants measurement before any asset/content expansion, but does not by itself prove a player-visible failure.

### F. QA confirms the code fix and identifies what is still unverified

Independent read-only QA found the **runtime diff** limited to `src/game/driving/vehiclePhysics.ts` and its handling test; the complete worktree also includes the five requested audit reports, four dedicated screenshot artifacts, and the one lifecycle row in `docs/09_ROADMAP.md`. `git diff --check` was clean, and no assertions were deleted, weakened, or skipped. The verifier independently ran:

```text
npx vitest run tests/unit/keDrive1Handling.test.ts
PASS — 1 file, 8 tests

npm run typecheck
PASS — exit 0
```

Covered: forward motion with accelerator+brake, and held conflict at a stop. Not explicitly covered: reverse motion with both controls, clearing the conflict after stop, or values exactly at the `0.02` deadband. The ordinary brake-only stop/reverse path remains covered in the same suite. A different-model verifier could not be selected in this session; independence is by separate read-only agent/session, not model diversity.

## Disagreements and Resolution

| Question | Specialist views | Director resolution |
|---|---|---|
| Should the legacy tutorial be removed now? | Gameplay and director see visible redundancy; visual review says current evidence alone did not justify a UI code edit. | Do not remove blindly. Make tutorial consolidation the next scoped implementation after measuring first-session success. |
| Is the management city visually inauthentic? | Visual review notes repetition and 72 m scale, but also recognizes the product explicitly uses a rank diorama and this audit lacks a full world survey. | Call it a compact diorama with weak district differentiation, not a false claim that the whole product lacks Zimbabwean identity. Defer art work until the first-session pass is stable. |
| Is driving enjoyable? | Physics suite supports predictable model behavior; no specialist completed a subjective human drive. | Not established. Preserve model values; organize a player test before tuning feel or camera. |
| Is the full suite green? | The previous closure report classified the save-cloud writer-lock failure as pre-existing. This audit reproduced it. | Record full-suite FAIL honestly: 49 pass / 1 skipped / 1 fail files. Do not attribute it to this driving fix, and do not hide it. |

## Evidence Reference

- Fresh captures: `screenshots/ke-deep-audit/01_desktop_campaign_board.png`, `02_desktop_driving_mission_drawer.png`, `03_mobile_campaign_board.png`, `04_mobile_driving_mission_drawer.png`, `05_desktop_driving_hud.png`, and `06_mobile_driving_hud.png`. Image 05 shows the normal road HUD. Image 06 shows a drawer-closed mobile HUD after the scripted collision state, not a clean first trip; the first-trip cue stack was observed in the live browser but not saved as a separate image.
- Browser command: `npx playwright test tests/browser/ke_gameplay1_campaign_qa.spec.ts tests/browser/keLife1HudLayout.spec.ts tests/browser/perf_drawcalls.spec.ts --project=chromium --project=mobile-viewport-chrome` → **8 passed**.
- Additional road-first recapture: `npx playwright test tests/browser/keLife1HudLayout.spec.ts --project=chromium` → **1 passed**.
- Full Vitest: `npm run test` → **49 passed, 1 skipped, 1 failed files; 241 passed, 1 skipped, 1 failed tests**, 328.04s. Failure: `tests/integration/keBeta4SaveCloudSecurity.test.ts:302`, expected HTTP 409 / received 200 on writer-lock conflict.
- Build: `npm run build` → exit 0; existing Vite >500 kB advisory; local manifest identifies `0.9.0-rc.10 @ ca2dc7e` and was generated while the worktree was dirty.
- Typecheck: `npm run typecheck` → exit 0.
- Human validation: pending. Deployment: no.
