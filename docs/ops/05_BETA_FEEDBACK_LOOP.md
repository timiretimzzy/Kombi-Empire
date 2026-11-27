# 05 — Evidence-Based Beta Feedback Loop (`KE-OPS1`)

> **Non-Negotiable Rule:** Never dismiss a real beta tester observation merely because an automated test passes. Passing unit or browser tests prove only what the test asserted — if a player is confused, stuck, or seeing broken visuals, the product has a real defect until proven otherwise.

---

## 1. Feedback Lifecycle

```mermaid
flowchart LR
    Intake["1. Capture Observation<br/>(Beta Register FB-NNN)"] --> Repro["2. Independent Reproduction<br/>(Desktop/Mobile + Screenshot)"]
    Repro --> Audit["3. Read-Only Root-Cause Audit<br/>(Specialist path:line Proof)"]
    Audit --> Plan["4. Proposed Fix + Regression Test<br/>(Assigned to Milestone)"]
    Plan --> Verify["5. Independent Verification<br/>(Diff + New Test + Visual QA)"]
    Verify --> Retest["6. Human Retest<br/>(Uncoached Player Confirmation)"]
```

---

## 2. Mandatory 9-Field Beta Feedback Record Schema

Every beta tester observation recorded in [BETA_FEEDBACK_REGISTER.md](./BETA_FEEDBACK_REGISTER.md) **must** include all nine fields:

1. **Description:** Plain-language account of what the player experienced (verbatim quote or faithful paraphrase).
2. **Reproduction Steps:** Numbered steps from a known starting state (fresh campaign or specific save/route/device).
3. **Severity:** `Critical` (blocks core loop / misleading world) | `High` (major usability/visual/copy harm) | `Medium` (friction/polish) | `Low` (minor cosmetic).
4. **Affected Subsystem:** Exact subsystem (`Onboarding`, `Driving Controls`, `Passenger Navigation`, `3D Road Rendering`, `Minimap/Map`, `Driving HUD`, `Copy/Writing`, `Economy`, `Cloud/Auth`, `Deployment`).
5. **Supporting Screenshot or Recording:** Relative path to captured screenshot/video (or `Not yet captured — capture required in reproduction step`).
6. **Suspected Root Cause:** Initial hypothesis logged at intake (clearly marked as unverified until audited).
7. **Verified Root Cause:** Proven root cause with exact repo-relative `path:line` citations confirmed by read-only audit (or `UNVERIFIED` until audited).
8. **Proposed Solution:** Specific architectural/gameplay fix scoped to owned lanes.
9. **Regression Test:** Exact automated unit/integration/Playwright test name + uncoached human retest check that prevents recurrence.

---

## 3. Triage & Closure Rules
- **Intake Sources:** In-game `Account → Feedback` submissions (stored via `POST /api/feedback`), Product Owner playtest notes, direct external tester messages, and visual QA captures.
- **No Silent Closure:** A `Critical` or `High` feedback item cannot move to `CLOSED` until:
  1. `Verified Root Cause` has exact `path:line` proof,
  2. A new targeted automated regression test fails before the fix (or specifically exercises the defect path) and passes after,
  3. `technical-qa-verifier` verifies the fix independently, AND
  4. Human validation is either `CONFIRMED` or explicitly tracked as `FIXED — AWAITING HUMAN RETEST`.
- **Priority Escalation:** Any `Critical` feedback breaking core gameplay loops (such as missing passenger destinations or unstable road markings) pauses lower-priority feature expansion (e.g., audio `KE-SOUND1`) until resolved.
