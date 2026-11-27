# 04 — Standardized Milestone Report Templates (`KE-OPS1`)

All reports live under `docs/reports/`. Every report **must** distinguish the five lifecycle states and **never** treat them as equivalent:

| State | Meaning |
| --- | --- |
| **Implemented** | Code, assets, or docs have been written locally. |
| **Tested** | Prescribed commands were actually executed; raw command + exit code + output are recorded. |
| **Verified** | An independent read-only verifier (`technical-qa-verifier` / `release-auditor`) inspected the actual `git diff`, checked assertions, and signed off `PASS`. |
| **Human Validated** | Uncoached human testers or the Product Owner played/reviewed and confirmed the result (`PENDING` if not yet run — never fabricated). |
| **Deployed** | Live build cut over to `timire.co.zw` with explicit Product Owner authorization and external post-deploy verification (`NOT DEPLOYED` until authorized). |

---

## Template 1: Investigation Report (`docs/reports/<MILESTONE>_INVESTIGATION_REPORT.md`)

```markdown
# <MILESTONE> — Read-Only Investigation Report

- **Date:** YYYY-MM-DD
- **Baseline Audited:** `<version> @ <git-commit>`
- **Mode:** Strictly Read-Only (`0` files modified)
- **Auditors:** `<list of specialist roles>`
- **Cross-Check Verifier:** `technical-qa-verifier` (`<model>`)

## 1. Executive Summary
Concise synthesis of verified root causes ranked by player impact.

## 2. Prioritized Defect Register
| ID | Feedback Ref | Severity | Subsystem | Verified Root Cause (`path:line`) | Proposed Remediation | Regression Test Needed |
| --- | --- | --- | --- | --- | --- | --- |

## 3. Detailed Specialist Findings
### Lane A — <Specialist Role>
- **Finding:** ...
- **Exact Citation:** `repo/path.ts:123-145`
- **Observed Code / Math Proof:** ...

## 4. Verifier Cross-Check Summary
- Paths & line numbers checked: `<X / Y verified>`
- Corrections requested & resolved: `<details>`
- Verdict: `PASS` | `FAIL`
```

---

## Template 2: Implementation Plan (`docs/reports/<MILESTONE>_IMPLEMENTATION_PLAN.md`)

```markdown
# <MILESTONE> — Implementation Plan

- **Date:** YYYY-MM-DD
- **Baseline:** `<version> @ <git-commit>`
- **Orchestration Mode:** `Single-Agent Orchestrator` | `/boost` | `/swarm` | `/teamwork` | `/run-workflow`
- **Applicable Quality Gates:** `G1, G2, G3, ...` (with N/A justifications for omitted gates)

## 1. Objective & Explicit Non-Goals
- **Objective:** ...
- **Explicit Non-Goals / Suspended Scope:** ...

## 2. Lane Decomposition & Non-Overlapping Ownership
| Lane | Specialist Role | Workspace Mode | Allowed Files | Prohibited Files | Dependencies | Definition of Done |
| --- | --- | --- | --- | --- | --- | --- |

## 3. Execution Order & Verification Plan
1. Sequential dependencies (what must finish before what).
2. Exact commands `technical-qa-verifier` will execute.
3. Rollback / Git preservation plan.
```

---

## Template 3: Specialist Session Report (`docs/reports/<MILESTONE>_<LANE>_SESSION_REPORT.md`)

```markdown
# <MILESTONE> — Specialist Session Report (<Role / Lane>)

- **Date:** YYYY-MM-DD
- **Role:** `<specialist-role>`
- **Baseline Commit:** `<hash>`
- **Lifecycle State:** Implemented: `YES` | Tested: `YES/NO` | Verified: `PENDING` | Human Validated: `PENDING` | Deployed: `NO`

## 1. Changes Made (Within Assigned Lane Only)
| File | Summary of Change | Requirement / Feedback ID |
| --- | --- | --- |

## 2. Commands Executed & Raw Results
```text
$ <exact command>
Exit code: <0|1>
<key verbatim output lines>
```

## 3. Self-Audit of Constraints
- Pure-TS isolation check: `<PASS / N/A>`
- Assertion integrity (no deleted/weakened tests): `<CONFIRMED>`
- Known limitations or follow-up risks: `<honest list>`
```

---

## Template 4: Independent Verification Report (`docs/reports/<MILESTONE>_VERIFICATION_REPORT.md`)

```markdown
# <MILESTONE> — Independent Verification Report

- **Date:** YYYY-MM-DD
- **Verifier Role:** `technical-qa-verifier` (or `release-auditor`)
- **Verifier Model:** `<model / tier>` (Author model: `<model / tier>`)
- **Read-Only Confirmation:** `YES` (zero files modified by verifier)
- **Overall Verdict:** `PASS` | `FAIL` | `CONDITIONAL (NOT TESTED items listed)`

## 1. Git Diff & Scope Inspection
- `git status -s` / `git diff --stat`: `<exact output>`
- Scope boundary check: `PASS | FAIL`

## 2. Requirement & Gate Verification Matrix
| Requirement / Gate | Verdict (`PASS`/`FAIL`/`NOT TESTED`) | Exact Citation (`path:line`) | Executed Command & Result |
| --- | --- | --- | --- |

## 3. Assertion-Integrity & Edge-Case Audit
- Deleted/weakened/skipped assertions found: `NONE` | `<exact path:line>`
- Edge cases checked: `<list with pass/fail/not-tested>`

## 4. Unsupported Claims Rejected / Required Remediations
- `<none, or exact itemized rejections back to author>`
```

---

## Template 5: Final Milestone Acceptance Report (`docs/reports/<MILESTONE>_ACCEPTANCE_REPORT.md`)

```markdown
# <MILESTONE> — Final Milestone Acceptance Report

- **Date:** YYYY-MM-DD
- **Release / Commit:** `<version> @ <git-commit>`
- **Recommendation:** `ACCEPTED` | `ACCEPTED WITH CONDITIONS` | `REJECTED` | `BLOCKED`

## 1. Five-State Lifecycle Tracker
| Deliverable / Requirement | Implemented | Tested | Verified | Human Validated | Deployed |
| --- | :---: | :---: | :---: | :---: | :---: |
| `<Item 1>` | YES | PASS (`<cmd>`) | PASS (`<verifier>`) | PENDING / PASS | NO / YES |

## 2. Applicable Quality Gate Summary
| Gate | Status (`PASS`/`FAIL`/`NOT TESTED`/`PENDING`) | Evidence Link |
| --- | --- | --- |

## 3. Executed Evidence & Independent Verification Links
- Investigation Report: `[...]`
- Verification Report: `[...]`
- Screenshots / Metrics: `[...]`

## 4. Open Risks, Limitations & Next Step
- Honest list of remaining limitations, pending human validation scripts, and rollback instructions.
```
