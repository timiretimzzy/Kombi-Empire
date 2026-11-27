# 02 — Independent Verification Protocol (`KE-OPS1`)

> **Core Rule:** A developer (or implementing agent) must **never** be the final authority on their own work. "Done" is a verified state backed by an independent read-only check, not an author's claim.

---

## 1. Separation of Builder & Verifier

| Property | Implementing Specialist | Independent Verifier (`technical-qa-verifier` / `release-auditor`) |
| --- | --- | --- |
| **Role** | Author code, docs, or tests within owned lane | Challenge claims, inspect diff, run checks, approve or reject |
| **Write Access** | Scoped to brief's `Allowed Files` | **Strictly Read-Only** (`permissionMode: plan`, zero edit/write tools) |
| **Model Selection** | Fast executor / default tier (`inherit` / `flash` / Hydrogen) | **Different model where available** (`pro` / Carbon or distinct provider model pinned by coordinator) |
| **Authority** | Proposes `[done]` with self-test logs | Final technical sign-off (`PASS`, `FAIL`, or `NOT TESTED`); rejection sends work back to author |

**Why a different model matters:** Models favor their own outputs and share their own blind spots when self-reviewing. Running verification in a fresh, read-only session on a different model catches misquoted line numbers, skipped edge cases, weakened assertions, and architecture drift.

---

## 2. Mandatory 8-Point Verification Checklist

Every `technical-qa-verifier` review must execute and record all 8 checks:

1. **Actual Git Diff Inspection:** Run `git status -s` and `git diff` (or `git diff <base>..HEAD`). Verify every changed file sits inside approved scope and no unapproved application/infrastructure files were modified.
2. **Requirement Traceability:** Check every milestone requirement and acceptance criterion one-by-one against actual code/docs — never rely on the author's summary alone.
3. **Prescribed Command Execution:** Re-run the milestone's verification commands directly (`npm run typecheck`, `npm run build`, pure-TS isolation check, Vitest suites, Playwright suites as applicable) and capture exact exit codes and key summary lines.
4. **Assertion-Integrity Audit:** Inspect every modified test file in `git diff -- tests/` to confirm **zero** assertions were deleted, commented out, loosened (`toBeGreaterThan` lowered arbitrarily), or skipped (`it.skip` / `test.skip` added without PO waiver).
5. **Architecture & Invariant Audit:** Verify compliance with `AGENTS.md` Section 3 (pure-TS domain isolation, zero `Math.random()` in simulation, `< 120` Management Mode draw calls, Save V12 compatibility, zero unlicensed dependencies/assets, zero contradictions with `docs/08_ARCHITECTURE_DECISIONS.md`).
6. **Untested Edge-Case Probe:** Explicitly list edge cases relevant to the change (e.g., empty fleet, legacy save missing optional field, wrong-stop unload attempt, off-route U-turn, mobile `390×844` overflow, offline cloud sync) and confirm whether each is tested or exposed.
7. **Zero Unsupported Claims:** Reject any number, metric, file path, or line reference that cannot be reproduced directly from repository files or executed command output.
8. **Exact Path & 1-Based Line Citations + Tri-State Verdict:** Report every finding with repo-relative path + 1-based line number (`src/game/driving/drivingSession.ts:934`) and classify every requirement strictly as:
   - **`PASS`** — Verified directly against diff/files and executed command output.
   - **`FAIL`** — Defect, contradiction, missing requirement, weakened test, or failing command observed.
   - **`NOT TESTED`** — Check was not executed in this environment (must state exact blocker/reason; never disguise `NOT TESTED` as `PASS`).

---

## 3. Rejection & Re-Verification Loop

1. If any required gate or acceptance criterion is `FAIL`, the verifier posts a structured rejection citing exact `path:line`, failure output, and required remediation.
2. The verifier **does not** patch the bug themselves. Control returns to the responsible specialist (or coordinator).
3. After the specialist fixes the defect, a fresh verification pass re-inspects the updated diff and re-runs affected tests before issuing `PASS`.
4. The coordinator may only assemble the **Final Milestone Acceptance Report** after independent verification closes all `FAIL` items.

---

## 4. When Read-Only Verification Applies to Documentation/Ops Milestones
Even when a milestone changes **zero** application code (such as `KE-OPS1`), independent verification is still mandatory:
- Confirm `git diff -- src/ server/ public/ index.html play.html package.json` is completely empty (`0` lines).
- Confirm all created/modified governance documents, agent specs, templates, and feedback workflows exist, parse cleanly, use exact valid tool names, and **do not contradict** existing architecture (`docs/08_ARCHITECTURE_DECISIONS.md`, `docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md`, `docs/25_OPEN_WORLD_DRIVING_ARCHITECTURE.md`).
- Cross-check any demonstration audit's cited file paths and 1-based line numbers directly against the repository at `HEAD`.
