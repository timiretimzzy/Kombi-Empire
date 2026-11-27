# KE-PLAY1 — Specialist Session Report (`driving-engineer` / Lane B)

- **Date:** 2026-11-27
- **Role:** `driving-engineer` (Lane B sole owner)
- **Baseline Commit:** `7a54b07` (Lane A + Lane C merged; app baseline `b768c83`, governance `d2e4770`)
- **Worktree:** `C:\Users\TIMIRE\Desktop\KOMBI EMPIRE\.worktrees\lane-b` (isolated `workspace: "share"`)
- **Lifecycle State:** Implemented: `YES` | Tested: `YES` | Verified: `PENDING` | Human Validated: `PENDING` | Deployed: `NO`

---

## 1. Changes Made (Within Assigned Lane Only)

| File | Summary of Change | Requirement / Feedback ID |
| --- | --- | --- |
| `src/game/driving/navigationGuidance.ts` *(new)* | Pure-TS turn-by-turn guidance: `TurnManeuverKind`, `TurnByTurnGuidance`, `OFF_ROUTE_THRESHOLD_METERS = 38`, `computeSignedLeftTurnRad`, `computeTurnByTurnGuidance`, `formatNavDistance`. Projects the vehicle onto the real Harare Dijkstra polyline, emits actionable left/right/U-turn/arrive instructions with road names and distances, and flags off-route deviation for automatic reroute. | `FB-001`, `G2`, `G6` |
| `src/game/driving/drivingSession.ts` | Binds onboard commuters to an `ActivePassengerTrip` with explicit destination, prioritises that destination in `getNavigationTarget()`, exposes `wrong_stop` prompts with `canExecute: false`, permits origin seat top-up with zero fake payout, auto-initialises trips for vehicles already carrying passengers, recomputes guidance on a throttled cadence with 1.8 s off-route reroute cooldown, flushes onboarding steps (`enter_driving`, `board_passengers`, `follow_gps`, `deliver_passengers`), and adds `guidance` / `activePassengerTrip` / `assistSettings` to `DrivingSessionSummary`. Rewrote all audited `Story Contract`, `STORY UNLOCK`, `Route Recon` and chapter-code copy into grounded Harare language. | `FB-001`, `FB-002`, `FB-003`, `FB-007` |
| `src/game/driving/vehiclePhysics.ts` | Added `DrivingAssistMode`, `DrivingAssistSettings`, `DEFAULT_DRIVING_ASSIST_SETTINGS` and `sanitizeDrivingAssistSettings` (sensitivity clamped `0.6..1.4`). Added progressive steering ramp with fast centre return, assisted lane-holding when cruising straight, higher assisted lateral grip, a `0.28 s` brake-to-stop cushion before reverse gear engages, and forgiving tangent guardrail slide (outward velocity removed instead of violent bounce). Preserves distinct HiAce / Caravan / Coaster handling specs. | `FB-003`, `G9` |
| `src/game/driving/drivingInput.ts` | Added optional `onToggleMap` (`KeyM`) and `onToggleHelp` (`F1` / `Slash`) callbacks while keeping `KeyH` horn, `KeyR` recover, and `Tab`/`Escape` exit semantics intact. | `FB-003`, `G9` |
| `tests/unit/kePlay1DrivingAndNav.test.ts` *(new)* | 8 lane-exclusive Vitest tests covering chirality, straight/left/arrive/U-turn guidance, off-route threshold, assist sanitisation, brake-to-stop cushion, sensitivity scaling, archetype differentiation, wrong-stop refusal, navigation priority, and a negative-regex copy audit. | `FB-001`, `FB-003`, `FB-007` |

---

## 2. Commands Executed & Raw Results

```text
$ npm run typecheck
Exit code: 0
> kombi-empire@0.9.0-rc.3 typecheck
> tsc --noEmit && tsc -p tsconfig.server.json --noEmit
```

```text
$ npx vitest run tests/unit/kePlay1DrivingAndNav.test.ts
Exit code: 0
 ✓ tests/unit/kePlay1DrivingAndNav.test.ts (8 tests) 368ms
 Test Files  1 passed (1)
      Tests  8 passed (8)
```

```text
$ npx vitest run tests/unit/kePlay1GameplayAndSave.test.ts tests/unit/kePlay1WorldAndMap.test.ts tests/unit/openWorldDriving.test.ts tests/unit/serialization.test.ts
Exit code: 0
 ✓ tests/unit/kePlay1WorldAndMap.test.ts (10 tests) 2864ms
 ✓ tests/unit/kePlay1GameplayAndSave.test.ts (7 tests) 2693ms
 ✓ tests/unit/serialization.test.ts (9 tests) 2529ms
 ✓ tests/unit/openWorldDriving.test.ts (4 tests) 5309ms
 Test Files  4 passed (4)
      Tests  30 passed (30)
```

```text
$ Select-String -Path src/game/driving/*.ts -Pattern 'Route Recon|Story Contract|STORY UNLOCK|TERTIARY|Local 3D|Sim Tier|Schema V12|zero PII|NO HANDOUTS|Math\.random\('
Exit code: 0
(0 matches — zero audited copy leaks and zero Math.random() in owned production files)
```

---

## 3. Defect Found and Fixed During Lane Testing

- `computeTurnByTurnGuidance` originally sampled route chords every `16 m`, which smoothed a real 90° Harare junction into `slight_left` ("Keep left"). The new lane test failed with `expected 'turn_left', received 'slight_left'`. **Fixed in production** by reducing the sampling interval to `8 m` (`navigationGuidance.ts:300`), preserving OSM curve-noise filtering while correctly announcing `Turn left/right`. No assertion was loosened.

---

## 4. Self-Audit of Constraints

- **Pure-TS isolation:** `PASS` — `navigationGuidance.ts`, `vehiclePhysics.ts` and `drivingSession.ts` contain zero `three`/`window`/`document`/Canvas imports and zero `Math.random()`; `drivingInput.ts` is the assigned browser input layer.
- **Prohibited files untouched:** `CONFIRMED` — no edits to `src/game/simulation/**`, `src/game/persistence/**`, `src/game/world/**`, `src/game/rendering/**`, `src/game/ui/**`, `src/main.ts`, `src/style.css`, `server/**`, or any pre-existing test file.
- **Assertion integrity:** `CONFIRMED` — zero existing assertions deleted, skipped or weakened; one new lane-exclusive test file added.
- **Contract note:** Lane B exports `TurnManeuverKind` with `turn_left`/`turn_right` and represents off-route via `offRoute: true` rather than a separate `rerouting` maneuver. The coordinator approved a documented amendment to the frozen DTO in the implementation plan; UI consumers use `icon`/`headline`/`offRoute`, so no consumer change is required.
- **Known limitations / follow-up:** Desktop/mobile HUD rendering of `guidance` and `assistSettings` belongs to Lane D; full fresh-campaign delivery E2E and `KE-BETA5` performance parity belong to Phase 3/4. Independent verification and uncoached human validation remain `PENDING`.
