# KE-PLAY1 — Implementation Plan (`Gameplay Usability, Navigation & World Consistency`)

- **Date:** 2026-11-27
- **Product Release Baseline:** `v0.9.0-rc.3` (App commit `b768c83`; `KE-OPS1` governance commit `d2e4770` on `main`)
- **Preserved Prior WIP Branch:** `wip/ke-play1-pre-ops1` (`3f71322`)
- **Orchestration Mode:** 4 Disjoint Specialist Implementation Lanes (isolated git worktrees `workspace: "share"` for concurrent writers) → Single Integration Owner (`src/main.ts` + E2E + Phase 5 docs) → Independent Read-Only `pro`-Model Verification (`technical-qa-verifier`) → Uncoached Human Beta Validation (`G10`)
- **Plan Review:** Independent read-only `technical-qa-verifier` review completed 2026-11-27; see [KE-PLAY1_PLAN_VERIFICATION_REPORT.md](./KE-PLAY1_PLAN_VERIFICATION_REPORT.md). Content/ownership/contracts passed for remaining work. The required pre-implementation chronology gate was missed for already-landed Lanes A and C and is recorded as a governance deviation; this review does not retroactively certify their ordering. A subsequent UI audit and verifier follow-up identified contract attribution and exact browser assertion gaps for Lane D; the plan was corrected, and the required follow-up read-only verification passed all six readiness checks on 2026-11-27 before Lane D implementation — see [KE-PLAY1_FOLLOW_UP_PLAN_VERIFICATION_REPORT.md](./KE-PLAY1_FOLLOW_UP_PLAN_VERIFICATION_REPORT.md).
- **Applicable Product Quality Gates (`docs/ops/03_PRODUCT_QUALITY_GATES.md`):**
  - **REQUIRED:** `G1` Functional Correctness, `G2` Gameplay Usability, `G3` Visual Quality, `G5` Performance (`< 120` Mgmt DC & `KE-BETA5` Driving FPS/DC parity), `G6` Map & World Integrity, `G8` Data & Save Compatibility (`V1..V12`), `G9` Accessibility, `G10` Human Player Validation (4/5 uncoached testers — reported `PENDING` until real testers run).
  - **CHECK:** `G7` Security (verify zero regressions to auth/CSRF/cloud saves; backend untouched).
  - **N/A / BLOCKED:** `G4` Audio Quality (`N/A` — `KE-SOUND1` remains strictly suspended); `G11` Deployment (`BLOCKED` — no live deployment during `KE-PLAY1`).

---

## 1. Phase 0 — Evaluation & Disposition of `wip/ke-play1-pre-ops1` (`3f71322`)

Before writing code, `git diff --stat 30a1172..wip/ke-play1-pre-ops1` was audited across all 42 changed files (`19` source/test/script files + `23` docs/screenshots). Rather than blindly cherry-picking or discarding prior work, each file is assigned an explicit disposition below:

| File(s) on `wip/ke-play1-pre-ops1` | Evaluation | Disposition & Lane Assignment |
| --- | --- | --- |
| `docs/reports/screenshots/ke-play1/before_01..05_*.png` | Genuine `v0.9.0-rc.3` baseline screenshots proving `FB-001`–`FB-007` visually. | **KEEP** — Restore verbatim into `docs/reports/screenshots/ke-play1/` during Phase 3 as baseline before-evidence. |
| `docs/reports/screenshots/ke-beta1/*`, `ke-vd2/*`, `after_01_*.png`, `docs/29_KE_PLAY1_*`, `scripts/capture_ke_play1_shots.mjs` | Side-effect screenshot churn / throwaway capture script from interrupted pre-OPS1 run; superseded by `KE-PLAY1_INVESTIGATION_REPORT.md` and `tests/browser/ke_play1_usability_qa.spec.ts`. | **DO NOT CHERRY-PICK** — Keep historical RC3 screenshots untouched; capture all `after_*.png` deterministically inside Playwright (`ke_play1_usability_qa.spec.ts`). |
| `src/game/simulation/onboardingGuide.ts` | Clean pure-TS 5-step onboarding state machine (`0` DOM/Three imports). | **ADAPT IN LANE A** — Incorporate and tighten with full unit tests (`kePlay1GameplayAndSave.test.ts`). |
| `src/game/simulation/engine.ts` | Added onboarding + `mode: 'board' \| 'alight'`, **BUT missed `passengerState.accounting` conservation reconciliation** (`diff === 0` bug caught by `KE-OPS1` audit!). | **ADAPT & FIX IN LANE A** — Add strict `passengerState.accounting` updates (`totalGenerated`, `totalBoarded`, `totalCompleted`) + `activePassengerTrip` persistence in `cloneDrivingCareerStats` and `onboardingGuide` in `restoreFromState`. |
| `src/game/persistence/serializer.ts` | Clean additive optional `onboardingGuide?: OnboardingGuideState` on `SaveSnapshotV12`. | **ADAPT IN LANE A** — Preserve optional `onboardingGuide` and `drivingStats.activePassengerTrip` cleanly in `serializeSnapshot` / `deserializeSnapshot`, verified against legacy `V1..V12` saves. |
| `src/game/story/chapters.ts` + `src/game/progression/playstylePerks.ts` | Only fixed 3 of 16 audited copy leaks; missed `chapters.ts:429, 647, 781, 1054, 1123, 1181, 1299, 1414, 1454–1628` and `playstylePerks.ts:65` (`"off-screen highway trips"`). | **REWRITE COPY IN LANE A** — Clean every audited string from `KE-PLAY1_INVESTIGATION_REPORT.md` and `playstylePerks.ts:65`. |
| `src/game/driving/navigationGuidance.ts` | Solid pure-TS turn-by-turn math (`computeTurnByTurnGuidance`, chirality, off-route `> 38 m`). | **ADAPT IN LANE B** — Verify against real Harare intersections + add unit tests (`kePlay1DrivingAndNav.test.ts`). |
| `src/game/driving/vehiclePhysics.ts`, `drivingInput.ts`, `drivingSession.ts` | Strong baseline for progressive steer, stop-before-reverse cushion, tangent boundary slide, passenger destinations; still had `Story Contract · ...` / `STORY UNLOCK` copy leaks in `drivingSession.ts:416-545`. | **ADAPT & FINISH IN LANE B** — Bind cleanly to Lane A's frozen interfaces and scrub remaining `Story Contract` / `STORY UNLOCK` copy leaks. |
| `src/game/rendering/three/driving/harareDrivingScene.ts` | Fixed `groundTex.offset` UV treadmill bug + depth precision / `polygonOffset` / road-class Y-tiering / endpoint-trimmed yellow lines / arc-length dashes; **still needs quantitative visual + `KE-BETA5` performance validation & clean chunk-crossing road coverage**. | **ADAPT & VALIDATE IN LANE C** — Treat `camera.near` / `polygonOffset` / Y-tiers as hypotheses validated visually (Chase + Cockpit, multiple headings) and quantitatively (`<= 110` DC Balanced CBD, zero cockpit clipping). |
| `src/game/ui/drivingHud.ts`, `drivingPreferences.ts`, `hud.ts`, `campaignLaunchModal.ts`, `accountModal.ts`, `src/style.css` | Clean 3-tier Driving HUD, Heading-Up minimap (`280 m`), Controls/Assist drawer, auto-fading toast, Management onboarding strip; **still missed `accountModal.ts:384` (`zero PII`), `accountModal.ts:312` (`Rev`), `hud.ts:1020, 1249, 1401, 3000-3003`**. | **ADAPT & COMPLETE IN LANE D** — Close 100% of `FB-006` and `FB-007` items after Phase 1 contracts freeze, keeping all existing `data-testid` hooks intact. |
| `src/main.ts` | Cross-lane wiring for Driving preferences, onboarding hooks, and drawer Escape handling. | **OWNED EXCLUSIVELY BY INTEGRATION OWNER (PHASE 3)** — Zero edits by Lanes A–D. |
| `tests/unit/kePlay1UsabilityAndNavigation.test.ts` | Mixed gameplay, save, driving, and nav tests in one file. | **SPLIT INTO DISJOINT PER-LANE TEST FILES** — `kePlay1GameplayAndSave.test.ts` (Lane A), `kePlay1DrivingAndNav.test.ts` (Lane B), `kePlay1WorldAndMap.test.ts` (Lane C), and `tests/browser/ke_play1_usability_qa.spec.ts` (Integration Owner). |

---

## 2. Phase 1 — Frozen Shared Interfaces & Persistence Strategy

All 4 lanes code strictly against the contracts below. **No lane may break or silently alter a shared interface without coordinator approval.**

### 2.1 Explicit Save Schema Compatibility Decision (`V12` Additive vs `V13`)
- **Decision:** Retain **`SAVE_SCHEMA_VERSION = 12`** (`SaveSnapshotV12`) with **strictly additive, optional backward-compatible fields**:
  - `SaveSnapshotV12.onboardingGuide?: OnboardingGuideState`
  - `DrivingCareerStats.activePassengerTrip?: ActivePassengerTrip | null` (optional, defaults to `null`)
- **Justification:**
  1. Preserves 100% compatibility with live `v0.9.0-rc.3` PostgreSQL cloud saves (`server/src/validation.ts:57-114`, `server/src/db/postgresStore.ts`, `JSONB` payload) and existing `V1..V12` migration suites (`serialization.test.ts`, `openWorldDriving.test.ts`, `keBeta4CampaignValidation.test.ts`) with **zero destructive DB migrations**.
  2. When deserializing any pre-`KE-PLAY1` `V1..V12` save lacking `onboardingGuide`: if `clock.day > 1 || company.finances.lifetimeRevenue > 0 || drivingStats.totalDrivingPassengers > 0`, `deserializeSnapshot()` hydrates `onboardingGuide` as completed (so veteran players are never nagged); otherwise fresh Day 1 saves start at Step 1 (`enter_driving`).
  3. `drivingStats.activePassengerTrip` defaults to `null` when absent and is preserved cleanly through `cloneDrivingCareerStats` (`engine.ts`), `restoreFromState` (`engine.ts`), and `serializeSnapshot` / `deserializeSnapshot` (`serializer.ts`).

### 2.2 Frozen Cross-Lane Type Contracts

1. **Onboarding Contract (`src/game/simulation/onboardingGuide.ts` — Owned by Lane A, consumed by Lanes B, D & Phase 3):**
   ```ts
   export type OnboardingStepId =
     | 'enter_driving'
     | 'board_passengers'
     | 'follow_gps'
     | 'deliver_passengers'
     | 'return_manage';

   export interface OnboardingGuideState {
     completedSteps: OnboardingStepId[];
     skipped: boolean;
     minimized: boolean;
     completedAtDay: number | null;
   }

   export interface OnboardingStepPresentation {
     id: OnboardingStepId;
     stepNumber: number;
     totalSteps: number;
     title: string;
     hint: string;
     mode: 'management' | 'driving';
   }

   export const ONBOARDING_STEP_ORDER: readonly OnboardingStepId[];
   export function createInitialOnboardingGuideState(options?: { completed?: boolean; day?: number }): OnboardingGuideState;
   export function cloneOnboardingGuideState(state: OnboardingGuideState): OnboardingGuideState;
   export function isOnboardingComplete(state: OnboardingGuideState): boolean;
   export function getActiveOnboardingStep(
     state: OnboardingGuideState,
     context?: { pickupName?: string; destinationName?: string; inDrivingMode?: boolean },
   ): OnboardingStepPresentation | null;
   ```
   - `SimulationSnapshot.onboardingGuide: OnboardingGuideState`
   - `SimulationEngine` methods (exact signatures):
     - `markOnboardingStep(stepId: OnboardingStepId): boolean`
     - `setOnboardingSkipped(skipped: boolean): void`
     - `setOnboardingMinimized(minimized: boolean): void`
     - `restartOnboardingGuide(): void`
     - `getActivePassengerTrip(): ActivePassengerTrip | null`
     - `setActivePassengerTrip(trip: ActivePassengerTrip | null): void`

2. **Passenger Trip & Exchange Contract (`src/game/simulation/engine.ts` ↔ `src/game/driving/drivingSession.ts` — Owned by Lane A, consumed by Lanes B & D):**
   ```ts
   // Exported from src/game/simulation/engine.ts (re-exported by drivingSession.ts if convenient for UI)
   export interface ActivePassengerTrip {
     originPoiId: string;
     originName: string;
     destinationPoiId: string;
     destinationName: string;
     routeId: string;
     passengerCount: number;
     farePerPassenger: number;
     estimatedFareUsd: number;
   }
   ```
   - `DrivingCareerStats` (`src/game/simulation/engine.ts`) adds optional `activePassengerTrip?: ActivePassengerTrip | null`.
   - `SimulationEngine.performDrivingPassengerExchange(params)` accepts:
     ```ts
     {
       vehicleId: string;
       stopName: string;
       poiKind: 'rank_bay' | 'bus_stop';
       routeId: string | null;
       destinationStopName?: string;
       mode?: 'board' | 'alight' | 'exchange'; // default 'exchange' for backward compatibility
     }
     ```
   - **Responsibility Split & Conservation Invariant (`verifyPassengerConservation().diff === 0`):**
     - **Session layer (`HarareDrivingSession`, Lane B):** Enforces stop speed (`< 12 km/h`) and destination validation (`poi.id === activePassengerTrip.destinationPoiId` for `'alight'`). At `originPoiId` with open seats (`passengersOnBoard < capacity`), allows origin seat top-up (`mode: 'board'`) with zero fake unload and zero fake payout. Once full or at any wrong stop (`poi.id !== destinationPoiId`), prompt returns `kind: 'wrong_stop'`, `canExecute: false`, refusing unload/payout.
     - **Engine layer (`SimulationEngine.performDrivingPassengerExchange`, Lane A):**
       - On **both** `'board'` and `'alight'` (and `'exchange'`), safely drain/reconcile any pending `vehicle.manifest.boardingQueue` (return unboarded cohorts to their origin stop queue or decrement `totalGenerated` cleanly if orphaned, avoiding capacity overflow) and `vehicle.manifest.alightingQueue` (complete into `passengerState.accounting.totalCompleted`) BEFORE mutating `onboardCohorts`.
       - `'board'`: boards up to remaining open seats (`vehicle.capacity - vehicle.passengersOnBoard`), appends onboard cohort to `vehicle.manifest.onboardCohorts`, **reconciles `passengerState.accounting.totalGenerated += boarded` and `totalBoarded += boarded`**, and marks `'board_passengers'`.
       - `'alight'`: unloads all onboard passengers, settles exact fare via `applyCashChange('fare_revenue', fareEarned, ...)`, **reconciles `passengerState.accounting.totalCompleted += alightedTotal`**, clears `vehicle.manifest.onboardCohorts` and `drivingStats.activePassengerTrip`, and marks `'deliver_passengers'`.
       - Guaranteed invariant: `engine.verifyPassengerConservation().diff === 0` before and after every `'board'`, top-up, `'alight'`, and `'exchange'`.

3. **Driving Bridge, Navigation & Assist Contracts (`src/game/driving/` — Owned by Lane B, consumed by Lane D & Phase 3):**
   - `DrivingBusinessBridge` (`src/game/driving/drivingSession.ts`) extends cleanly with optional methods:
     - `markOnboardingStep?: (stepId: OnboardingStepId) => boolean;`
     - `getActivePassengerTrip?: () => ActivePassengerTrip | null;`
     - `setActivePassengerTrip?: (trip: ActivePassengerTrip | null) => void;`
     - `performDrivingPassengerExchange` parameter type accepts `poiKind: 'rank_bay' | 'bus_stop'`, `routeId: string | null`, `mode?: 'board' | 'alight' | 'exchange'`, and `destinationStopName?: string`.
   - `DrivingPromptAction['kind']` extends union with **`'wrong_stop'`**.
   - **Navigation Target Priority in `getNavigationTarget()`:**
     1. If `activePassengerTrip` exists → **`activePassengerTrip.destinationPoiId`** (onboard passengers always govern GPS).
     2. Else if `activeContract` is active & unfailed and requires `minPassengersOnboard > vehicle.passengersOnBoard` → **`poi_cbd_rank`** (guide player to pickup bay first).
     3. Else if `activeContract` is active & unfailed → `activeContract.targetPoiId`.
     4. Else → route destination or CBD rank.
   - **`TurnByTurnGuidance` DTO (`src/game/driving/navigationGuidance.ts`):**

   > **Coordinator-approved amendment (2026-11-27):** Lane B exports `TurnManeuverKind` with `turn_left` / `turn_right` (not `left` / `right`) and represents rerouting via `offRoute: true` + `deviationMeters` instead of a separate `rerouting` maneuver. UI consumers bind to `icon`, `headline`, `subline` and `offRoute`, so no consumer change is required.
      ```ts
     export type TurnManeuverKind =
       | 'straight'
       | 'slight_left'
       | 'turn_left'
       | 'sharp_left'
       | 'slight_right'
       | 'turn_right'
       | 'sharp_right'
       | 'u_turn'
       | 'arrive';

     export interface TurnByTurnGuidance {
       maneuver: TurnManeuverKind;
       icon: string;
       headline: string;
       subline: string;
       distanceToTurnMeters: number;
       totalRemainingMeters: number;
       nextRoadName: string | null;
       offRoute: boolean;
       deviationMeters: number;
       lookAheadBearingDeltaRad: number;
     }
     ```
     Off-route threshold: `> 38 m` triggers automatic reroute (cooldown `1.8 s`).
   - **`DrivingAssistSettings` DTO (`src/game/driving/vehiclePhysics.ts`):**
     ```ts
     export type DrivingAssistMode = 'assisted' | 'standard';
     export interface DrivingAssistSettings {
       assistMode: DrivingAssistMode;
       steeringSensitivity: number; // 0.60..1.40, default 1.0
     }
     export const DEFAULT_DRIVING_ASSIST_SETTINGS: DrivingAssistSettings;
     export function sanitizeDrivingAssistSettings(input?: Partial<DrivingAssistSettings> | null): DrivingAssistSettings;
     ```
     `PhysicsStepContext` accepts optional `assist?: DrivingAssistSettings`.
   - **`DrivingSessionSummary` (`src/game/driving/drivingSession.ts`):** adds:
     - `guidance: TurnByTurnGuidance;`
     - `activePassengerTrip: ActivePassengerTrip | null;`
     - `assistSettings: DrivingAssistSettings;`
   - **`HarareDrivingSession` methods (`src/game/driving/drivingSession.ts`):**
     - `setDrivingAssist(settings: Partial<DrivingAssistSettings>): DrivingAssistSettings;`
     - `getDrivingAssist(): DrivingAssistSettings;`
   - **`DrivingInputCallbacks` (`src/game/driving/drivingInput.ts`):** adds optional `onToggleMap?: () => void;` (`KeyM`) and `onToggleHelp?: () => void;` (`F1` / `?` via `Slash`), keeping `KeyH` strictly as Horn and `KeyR` strictly as `Recover to Nearest Road` (`Tab` / `Escape` handled via `onExitDriving` with Phase 3 drawer-first Escape handling).

4. **World & Minimap Alignment Contract (`src/game/world/minimapMath.ts` & `harareDrivingScene.ts` — Owned by Lane C, consumed by Lane D):**
   - Coordinate frame: `+X = East`, `-Z = North`, `+Z = South`; forward `f = (sin(headingRad), cos(headingRad))`; left normal `L = (cos(headingRad), -sin(headingRad))`.
   - Frozen exports in `src/game/world/minimapMath.ts`:
     ```ts
     export interface MinimapPoint {
       x: number;
       y: number;
     }
     export function projectWorldToMinimap(
       dx: number,
       dz: number,
       headingRad: number,
       scale: number,
       headingUp: boolean,
     ): MinimapPoint;
     export function getMinimapRotationRad(headingRad: number, headingUp: boolean): number;
     export function getMinimapNorthAngleRad(headingRad: number, headingUp: boolean): number;
     ```
   - `projectWorldToMinimap` returns canvas-center-relative `(x, y)` pixel offsets (`+y` down on 2D canvas; straight ahead is `(0, -d*scale)` in `headingUp`, left is `(-d*scale, 0)`, right is `(+d*scale, 0)`).
   - `src/game/rendering/graphicsQuality.ts` (`lines 38, 54`) remains untouched to preserve Low/Balanced building & prop draw-call budgets (`250 m`/`340 m`); `harareDrivingScene.ts` independently enforces a minimum road-chunk radius of `Math.max(420, this.chunkActiveRadius)` (exceeding the `280 m` minimap radius across Low, Balanced, and High).

---

## 3. Phase 2 — Disjoint Worker Briefs (8 Mandatory Fields Each)

> **Strict Rule:** Zero overlapping writable files across Lanes A, B, C, D, and Phase 3 Integration Owner. Concurrent lanes run in isolated working copies (`workspace: "share"`). `src/main.ts` is **prohibited** for all 4 specialist lanes and owned exclusively by the Phase 3 Integration Owner.

### Lane A Brief — `@gameplay-designer` (`gameplay-designer`)
- **Objective:** Implement pure-TS first-shift onboarding, passenger conservation-safe driving passenger exchange, Save V12 additive persistence, and clean narrative copy in `chapters.ts` and `playstylePerks.ts`.
- **Scope:** `FB-001` (engine exchange + conservation + persisted trip), `FB-002` (onboarding state), `FB-007` (`chapters.ts` & `playstylePerks.ts` meta/arc copy), and `SaveSnapshotV12` compatibility.
- **Dependencies:** Phase 1 frozen contracts (Section 2).
- **Worker Ownership:** `gameplay-designer` (Lane A sole owner).
- **Files Allowed to Change:**
  - `src/game/simulation/onboardingGuide.ts` *(new)*
  - `src/game/simulation/engine.ts`
  - `src/game/persistence/serializer.ts`
  - `src/game/story/chapters.ts`
  - `src/game/progression/playstylePerks.ts`
  - `tests/unit/kePlay1GameplayAndSave.test.ts` *(new — Lane A exclusive test file)*
  - `docs/reports/KE-PLAY1_LANE_A_SESSION_REPORT.md` *(new)*
- **Files Prohibited from Changing:** `src/game/driving/**`, `src/game/world/**`, `src/game/rendering/**`, `src/game/ui/**`, `src/main.ts`, `src/style.css`, `server/**`, and any existing test files outside `tests/unit/kePlay1GameplayAndSave.test.ts`.
- **Definition of Done:**
  1. `performDrivingPassengerExchange` supports `mode: 'board' | 'alight' | 'exchange'`, drains/reconciles pending `boardingQueue`/`alightingQueue` cleanly on both `'board'` and `'alight'`, preserves `verifyPassengerConservation().diff === 0` after boarding, top-up, and alighting (including mid-boarding transitions), and settles exact fares via `applyCashChange()`.
  2. `onboardingGuide` and `drivingStats.activePassengerTrip` progress cleanly, preserve through `cloneDrivingCareerStats` and `restoreFromState`, and round-trip through `SaveSnapshotV12` while hydrating legacy `V1..V12` saves safely.
  3. All audited `chapters.ts` strings (`429, 647, 781, 1054, 1123, 1181, 1299, 1414, 1454–1628`) and `playstylePerks.ts:65` (`"off-screen highway trips"`) rewritten into grounded Harare copy.
  4. `npm run typecheck`, `npx vitest run tests/unit/kePlay1GameplayAndSave.test.ts tests/unit/serialization.test.ts tests/integration/keBeta4CampaignValidation.test.ts`, and pure-TS import scan (`0` DOM/Three/`Math.random()` leaks) pass.
- **Required Evidence:** Session report (`docs/reports/KE-PLAY1_LANE_A_SESSION_REPORT.md`) with exact file list, raw command outputs, copy-cleanup table, and conservation/save test results.

### Lane B Brief — `@driving-engineer` (`driving-engineer`)
- **Objective:** Implement passenger destination binding, turn-by-turn GPS navigation with off-route recalculation, accessible `Assisted/Standard` driving physics with steering sensitivity & stop-before-reverse cushion, tangent boundary slide, and clean contract copy.
- **Scope:** `FB-001` (driving session destination/prompt/routing), `FB-003` (physics, assists, input smoothing), `FB-007` (`drivingSession.ts` contract copy).
- **Dependencies:** Phase 1 frozen contracts (Section 2); compiles against Lane A's frozen `OnboardingStepId`, `ActivePassengerTrip`, and `performDrivingPassengerExchange` signatures.
- **Worker Ownership:** `driving-engineer` (Lane B sole owner).
- **Files Allowed to Change:**
  - `src/game/driving/navigationGuidance.ts` *(new)*
  - `src/game/driving/vehiclePhysics.ts`
  - `src/game/driving/drivingInput.ts`
  - `src/game/driving/drivingSession.ts`
  - `tests/unit/kePlay1DrivingAndNav.test.ts` *(new — Lane B exclusive test file)*
  - `docs/reports/KE-PLAY1_LANE_B_SESSION_REPORT.md` *(new)*
- **Files Prohibited from Changing:** `src/game/simulation/**`, `src/game/persistence/**`, `src/game/world/**`, `src/game/rendering/**`, `src/game/ui/**`, `src/main.ts`, `src/style.css`, `server/**`, and any existing test file (do NOT modify `tests/unit/openWorldDriving.test.ts`).
- **Definition of Done:**
  1. Boarding commuters assigns explicit `ActivePassengerTrip` destination, auto-routes GPS to drop-off, blocks wrong-stop unload (`kind: 'wrong_stop'`, `canExecute: false`), allows origin seat top-up without fake payout, and auto-initializes trips for vehicles already carrying passengers when entering Driving Mode.
  2. `computeTurnByTurnGuidance` outputs accurate left/right/straight/U-turn/arrive maneuvers and triggers automatic off-route recalculation (`> 38 m`).
  3. Keyboard steering ramps progressively with fast center-return; `Assisted` (default) & `Standard` + `steeringSensitivity` (`0.6..1.4`) preserve real H100 / H200 / Quantum / Coaster differences; brake stops cleanly with brief hold cushion before Reverse gear `'R'` (while `KeyR` remains `Recover to Nearest Road`); guardrail slides along road tangent without violent bounce.
  4. All `drivingSession.ts` copy (`Route Recon`, `Story Contract ·`, `STORY UNLOCK`, `Emergency Honest Work`) rewritten cleanly.
  5. `npx vitest run tests/unit/kePlay1DrivingAndNav.test.ts tests/unit/openWorldDriving.test.ts` and pure-TS import scan (excluding `drivingInput.ts`) pass with `0` modified assertions in existing tests.
- **Required Evidence:** Session report (`docs/reports/KE-PLAY1_LANE_B_SESSION_REPORT.md`) with exact files, raw Vitest output, and physics comparison numbers.

### Lane C Brief — `@world-integrity-auditor` (`world-integrity-auditor`)
- **Objective:** Eliminate moving/shimmering yellow & white road markings and terrain UV sliding, guarantee chunk-boundary road continuity, and provide pure-TS Heading-Up/North-Up minimap projection math aligned with 3D road coverage.
- **Scope:** `FB-004` (road markings, depth precision, terrain UVs) and `FB-005` (minimap math, road chunk radius `>= 420 m` & long-segment rendering). `src/game/rendering/graphicsQuality.ts` (`38, 54`) intentionally stays unchanged to preserve Low/Balanced building/prop draw-call budgets while `harareDrivingScene.ts` overrides road-chunk radius independently.
- **Dependencies:** Phase 1 frozen contracts (Section 2).
- **Worker Ownership:** `world-integrity-auditor` (Lane C sole owner).
- **Files Allowed to Change:**
  - `src/game/world/minimapMath.ts` *(new — pure-TS projection + rotation/compass helpers)*
  - `src/game/world/harareOpenWorldMap.ts` *(only if read-only helper/export needed — keep pure TS!)*
  - `src/game/rendering/three/driving/harareDrivingScene.ts`
  - `tests/unit/kePlay1WorldAndMap.test.ts` *(new — Lane C exclusive test file)*
  - `docs/reports/KE-PLAY1_LANE_C_SESSION_REPORT.md` *(new)*
- **Files Prohibited from Changing:** `src/game/simulation/**`, `src/game/driving/**`, `src/game/ui/**`, `src/game/rendering/graphicsQuality.ts`, `src/main.ts`, `src/style.css`, `server/**`, and any existing test files.
- **Definition of Done:**
  1. Terrain `groundTex.offset` strictly locked to `groundMesh.position` (`groundSnapX/Z`) — zero ground sliding.
  2. Road/marking depth precision, opposing `polygonOffset`, road-class Y-tiering, sunken intersection discs, flush potholes, junction-trimmed yellow lines, and continuous arc-length white dashes validated empirically (zero cockpit clipping, zero Z-fighting shimmer, zero `KE-BETA5` draw-call regression).
  3. Road chunks enforce `>= 420 m` coverage (exceeding `280 m` minimap radius across Low/Balanced/High) and include long chunk-crossing polylines deterministically so no road visible on the minimap disappears in 3D.
  4. `projectWorldToMinimap`, `getMinimapRotationRad`, and `getMinimapNorthAngleRad` verified in unit tests for North (`π`), South (`0`), East (`π/2`), West (`-π/2`) chirality in both `heading_up` and `north_up`.
  5. `npx vitest run tests/unit/kePlay1WorldAndMap.test.ts` and pure-TS import scan on `src/game/world/**` pass.
- **Required Evidence:** Session report (`docs/reports/KE-PLAY1_LANE_C_SESSION_REPORT.md`) with exact chosen camera/material/Y-elevation parameters justified empirically, raw Vitest output, and verification notes for Phase 3 visual & performance checks.

### Lane D Brief — `@ui-ux-auditor` (`ui-ux-auditor`)
- **Objective:** Implement the clean 3-tier Driving HUD (turn-by-turn GPS, passenger destination pill, Heading-Up minimap using Lane C's `minimapMath.ts`, Controls & Driving Assist drawer, auto-fading toast, non-overlapping stop prompt), compact Management onboarding strip, mobile layout improvements, and complete player-facing copy scrub.
- **Scope:** `FB-001` (passenger destination, passenger count, and correct arrival/stop status bound to `DrivingSessionSummary.activePassengerTrip`), `FB-002` (UI strip), `FB-003` (Controls/Assist drawer), `FB-005` (Heading-Up minimap + `N` compass + toggle), `FB-006` (3-tier HUD & mobile layout), `FB-007` (all UI modal/HUD copy).
- **Dependencies:** Phase 1 contracts frozen; runs in Wave 2 after Lanes A, B, and C merge so it compiles directly against Lane A `onboardingGuide.ts`, Lane B `DrivingSessionSummary` + `DrivingAssistSettings`, and Lane C `minimapMath.ts`.
- **Worker Ownership:** `ui-ux-auditor` (Lane D sole owner).
- **Files Allowed to Change:**
  - `src/game/ui/drivingPreferences.ts` *(new)*
  - `src/game/ui/drivingHud.ts`
  - `src/game/ui/hud.ts`
  - `src/game/ui/campaignLaunchModal.ts`
  - `src/game/ui/accountModal.ts`
  - `src/style.css`
  - `src/styles/**` *(per the Product Owner's Lane D ownership brief; landing-page CSS blur remediation)*
  - `docs/reports/KE-PLAY1_LANE_D_SESSION_REPORT.md` *(new)*
- **Files Prohibited from Changing:** `src/main.ts`, `src/game/simulation/**`, `src/game/driving/**`, `src/game/world/**`, `src/game/rendering/**`, `src/game/story/**`, `server/**`, `tests/**`.
- **Definition of Done:**
  1. 3-tier Driving HUD hierarchy implemented with auto-fading toast (`~3.6 s`), docked prompt clear of kombi center, Heading-Up minimap (`280 m`) with rotating `N` badge & `HDG UP / NORTH UP` toggle powered by `minimapMath.ts`, on-demand Controls & Assist drawer (`Assisted/Standard`, Sensitivity slider, Lights, Recover, Restart Guide, accurate bindings), and zero `backdrop-filter` stalls.
  2. When a passenger trip is active, the HUD presents destination name and passenger count from `DrivingSessionSummary.activePassengerTrip`, next-turn and arrival guidance from `DrivingSessionSummary.guidance`, and valid-stop/wrong-stop status from `DrivingSessionSummary.nearbyPrompt`; the mobile layout retains an accessible destination and next-turn/mission cue even when the map is collapsed or hidden. UI must not mutate simulation calculations.
  3. All 28+ audited dev/meta strings in UI files (`REAL HARARE OSM`, `TERTIARY`, `Local 3D`, `Off-Screen`, `Sim Tier`, `Schema V12`, `Rev`, `zero PII`, `Closed Beta Campaign`, `Classic Sandbox`, `Acts I–IV Playable`, `NO HANDOUTS`, `self-hosted`) replaced with natural player copy while preserving all existing Playwright `data-testid` hooks.
  4. Zero horizontal overflow on desktop (`1366×820`) and mobile (`390×844`) with readable typography and `>= 44px` touch controls.
- **Required Evidence:** Session report (`docs/reports/KE-PLAY1_LANE_D_SESSION_REPORT.md`) with verbatim before/after copy closure table and list of preserved `data-testid` hooks.

### Phase 3 & Phase 5 Integration Brief — `@integration-owner` (Coordinator / Designated Single Integrator)
- **Objective:** Merge Lanes A–D cleanly, wire `src/main.ts` once, restore baseline `before_*.png` screenshots, author the full fresh-campaign Playwright E2E usability/copy/minimap/mobile suite (`tests/browser/ke_play1_usability_qa.spec.ts`), execute full Vitest + Playwright + `KE-BETA5` performance parity benchmarks, visually inspect all after-screenshots, and (after Phase 4 verifier `PASS`) publish Phase 5 reports & local commits.
- **Scope:** Cross-lane integration (`src/main.ts`), E2E browser QA, `KE-BETA5` performance parity verification, visual inspection (`Chase` + `Cockpit` + desktop/mobile), `BETA_FEEDBACK_REGISTER.md` updates, Human Validation Protocol, Final Acceptance Report, and `CHANGELOG.md`.
- **Dependencies:** Lanes A, B, C, and D completed cleanly with session reports; Phase 5 report finalization and local release commit depend on Phase 4 `technical-qa-verifier` returning `PASS`.
- **Worker Ownership:** Single Integration Owner (coordinator — zero concurrent writers during Phase 3/5).
- **Files Allowed to Change:**
  - `src/main.ts`
  - `src/game/simulation/engine.ts` *(post-merge integration correction: FB-007 player-facing transit-label copy only; no simulation behaviour changes)*
  - `src/game/ui/drivingHud.ts` *(post-merge integration correction: FB-001 correct stop status when the kombi is full at its pickup origin; no simulation mutation)*
  - `src/style.css` *(post-merge integration correction: FB-006 coarse-pointer drawer must not cover the top control row; no simulation mutation)*
  - `tests/browser/ke_play1_usability_qa.spec.ts` *(new)*
  - `docs/reports/screenshots/ke-play1/before_*.png` *(restored verbatim from `wip/ke-play1-pre-ops1`)*
  - `docs/reports/screenshots/ke-play1/after_*.png` *(new)*
  - `docs/reports/KE-PLAY1_VERIFICATION_REPORT.md` *(verbatim recording of Phase 4 verifier output)*
  - `docs/reports/KE-PLAY1_HUMAN_VALIDATION_REPORT.md` *(new)*
  - `docs/reports/KE-PLAY1_GAMEPLAY_USABILITY_AND_WORLD_CONSISTENCY_REPORT.md` *(new)*
  - `docs/ops/BETA_FEEDBACK_REGISTER.md`
  - `CHANGELOG.md`
- **Files Prohibited from Changing:** `server/**`, `src/game/audio/**` (`KE-SOUND1` suspended), historical `docs/reports/screenshots/ke-beta1/**` and `ke-vd2/**`, existing test assertions in `tests/unit/*.test.ts` and `tests/browser/*.spec.ts`, and any live deployment files/configs on `timire.co.zw`.
- **Definition of Done:**
  1. `npm run typecheck`, `npm run build`, pure-TS isolation check (`0` leaks), full Vitest suite (plus standalone `keBeta2LongTermEconomy.test.ts` if needed), `ke_play1_usability_qa.spec.ts`, `open_world_driving_qa.spec.ts`, `fresh_device_beta_qa.spec.ts`, `perf_drawcalls.spec.ts` (`< 120` Mgmt DC), and `ke_beta5_perf_and_soak.spec.ts` (Balanced CBD Driving DC/FPS parity vs `98 DC / 52 FPS` baseline) all executed with raw logs recorded.
  2. `tests/browser/ke_play1_usability_qa.spec.ts` asserts active-trip destination name, passenger count, next-turn guidance, correct-stop versus wrong-stop state, and mobile destination/next-turn visibility with the map collapsed or hidden.
  3. All `after_*.png` screenshots (desktop + mobile, Chase + Cockpit, multi-heading road markings) inspected via `read_file` with zero clipping, zero text overlap, and zero shimmer artifacts.
  4. Phase 4 independent verifier certifies `PASS` before final Phase 5 reports and local commits are finalized.
- **Required Evidence:** Raw command logs, before/after screenshot evidence, `KE-PLAY1_HUMAN_VALIDATION_REPORT.md` (`PENDING` honestly stated), updated `BETA_FEEDBACK_REGISTER.md` (`FIXED — AWAITING HUMAN RETEST`), and `KE-PLAY1_GAMEPLAY_USABILITY_AND_WORLD_CONSISTENCY_REPORT.md`.

### Phase 4 Verification Brief — `@technical-qa-verifier` (Fresh Read-Only `pro`-Model Verifier)
- **Objective:** Perform strict read-only independent verification of the integrated `KE-PLAY1` changes against all `FB-001`–`FB-007` requirements, Phase 1–3 contracts, and `KE-OPS1` quality gates, issuing an adversarial `PASS`, `FAIL`, or `NOT TESTED` verdict.
- **Scope:** Full `git diff d2e4770..HEAD`, requirement traceability, assertion integrity across all test files, pure-TS isolation, passenger conservation, legacy Save V12 compatibility, navigation/wrong-stop edge cases, minimap chirality & chunk boundaries, desktop/mobile UI screenshots, and `KE-BETA5` performance parity comparison.
- **Dependencies:** Phase 3 integration complete with all build/test/benchmark artifacts present locally.
- **Worker Ownership:** Fresh `technical-qa-verifier` (`Model: "pro"`, `permissionMode: plan`, strictly read-only).
- **Files Allowed to Change:** **NONE — STRICTLY READ-ONLY.**
- **Files Prohibited from Changing:** **ALL FILES IN THE REPOSITORY (`**`).**
- **Definition of Done:**
  1. Every changed file and hunk in `git diff d2e4770..HEAD` inspected with `path:line` citations.
  2. Assertion integrity confirmed (`0` deleted, skipped, or weakened test assertions).
  3. Prescribed verification commands (`npm run typecheck`, `npm run build`, pure-TS scan, Vitest suites, Playwright suites) independently executed with raw exit codes and pass counts recorded.
  4. Edge cases audited (wrong-stop refusal, origin seat top-up, mid-boarding conservation, legacy V12 save hydration, off-route reroute, 4-cardinal minimap chirality, mobile overflow, zero leaked dev/meta strings, performance delta vs `KE-BETA5` baseline).
  5. Clear overall verdict (`PASS` or `FAIL`) issued; any `FAIL` specifies exact remediation routed back to the responsible lane owner.
- **Required Evidence:** Structured **Independent Verification Report** following `docs/ops/04_MILESTONE_REPORT_TEMPLATES.md` (exact `path:line` citations, raw executed command outputs, assertion-integrity check, edge-case audit, and explicit separation of `Implemented`, `Tested`, `Verified`, `Human Validated`, `Deployed`).

---

## 4. Execution Sequence & Dependency Guardrails
1. **Plan Gate (Phase 0):** Independent read-only verifier (`pro` model) reviewed this plan after Lane A/C commits had already landed. The review passed the plan content for remaining Lane B/D and integration work; the pre-implementation chronology failure for A/C is retained as a deviation in the verification report and final acceptance report.
2. **Parallel Implementation (Phase 2):**
   - **Wave 1 (Parallel, `workspace: "share"`):** Spawn **Lane A (`gameplay-designer`)**, **Lane B (`driving-engineer`)**, and **Lane C (`world-integrity-auditor`)** concurrently in isolated git worktrees — zero shared files!
   - Merge Waves 1A, 1B, and 1C cleanly into `main` integration workspace and run a quick compile check.
   - **Wave 2 (`workspace: "share"`):** Spawn **Lane D (`ui-ux-auditor`)** against the real merged Lane A/B/C exports (`onboardingGuide.ts`, `DrivingSessionSummary`, `DrivingAssistSettings`, `minimapMath.ts`). Merge Lane D cleanly.
3. **Integration & Benchmarking (Phase 3):** Single Integration Owner wires `src/main.ts`, restores `before_*.png`, runs all Vitest + Playwright + `KE-BETA5` perf benchmarks, and inspects all `after_*.png` screenshots (desktop + mobile, Chase + Cockpit).
4. **Independent Verification (Phase 4):** Fresh read-only `technical-qa-verifier` (`pro` model) audits the actual `git diff`, checks every assertion and edge case, and certifies `PASS` (any `FAIL` returns to the responsible lane owner).
5. **Human Beta Validation Pack & Final Reports (Phase 5):** Produce the uncoached 5-tester human validation protocol (`docs/reports/KE-PLAY1_HUMAN_VALIDATION_REPORT.md` — honestly marked `PENDING` for unexecuted human sessions!), update `BETA_FEEDBACK_REGISTER.md` (`FIXED — AWAITING HUMAN RETEST` for Critical/High items until real testers sign off!), write `docs/reports/KE-PLAY1_GAMEPLAY_USABILITY_AND_WORLD_CONSISTENCY_REPORT.md`, update `CHANGELOG.md`, and commit locally (**no deployment**, **no RC tag until all technical gates pass**).
