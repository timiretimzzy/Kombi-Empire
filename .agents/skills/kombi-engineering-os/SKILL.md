---
name: kombi-engineering-os
description: >-
  Runbook for operating Kombi Empire's multi-agent Engineering Operating System (KE-OPS1).
  Use when starting any milestone, audit, multi-agent swarm, verification gate, or beta feedback triage in Kombi Empire.
---

# Kombi Empire Engineering Operating System Runbook

Use this skill whenever coordinating, implementing, auditing, verifying, or releasing work in the Kombi Empire repository.

## Quick Reference Map

| Concern | Authoritative Document |
| --- | --- |
| Permanent workspace rules & architecture map | [AGENTS.md](../../../AGENTS.md) |
| Specialist agent definitions (7 roles) | [.agents/agents/](../../agents/) |
| Orchestration selection & brief rules | [01_ORCHESTRATION_POLICY.md](../../../docs/ops/01_ORCHESTRATION_POLICY.md) |
| Independent verification protocol | [02_INDEPENDENT_VERIFICATION_PROTOCOL.md](../../../docs/ops/02_INDEPENDENT_VERIFICATION_PROTOCOL.md) |
| 11 Product quality gates & applicability | [03_PRODUCT_QUALITY_GATES.md](../../../docs/ops/03_PRODUCT_QUALITY_GATES.md) |
| 5 standardized report templates | [04_MILESTONE_REPORT_TEMPLATES.md](../../../docs/ops/04_MILESTONE_REPORT_TEMPLATES.md) |
| Evidence-based beta feedback workflow | [05_BETA_FEEDBACK_LOOP.md](../../../docs/ops/05_BETA_FEEDBACK_LOOP.md) |
| Active beta tester feedback register | [BETA_FEEDBACK_REGISTER.md](../../../docs/ops/BETA_FEEDBACK_REGISTER.md) |
| Legacy doc reconciliation audit | [06_DOC_RECONCILIATION_AUDIT.md](../../../docs/ops/06_DOC_RECONCILIATION_AUDIT.md) |

## Standard Milestone Lifecycle

1. **Investigate (Read-Only First):** Run read-only specialist audit(s) against the live codebase and produce an **Investigation Report** with exact `path:line` citations.
2. **Gate & Plan:** Select applicable Quality Gates (`03_PRODUCT_QUALITY_GATES.md`), choose the orchestration primitive (`01_ORCHESTRATION_POLICY.md`), and write an **Implementation Plan** with non-overlapping file lanes.
3. **Execute in Disjoint Lanes:** Assign each specialist only its owned paths; give concurrent writers isolated working copies (`workspace: "share"` or `"branch"`). Never parallelize dependent tasks.
4. **Independent Verification (Mandatory):** Invoke `technical-qa-verifier` (read-only, different model where available) to audit the real `git diff`, run tests, verify assertion integrity, and return `PASS / FAIL / NOT TESTED`.
5. **Accept & Record:** Produce the **Final Milestone Acceptance Report** distinguishing `Implemented`, `Tested`, `Verified`, `Human Validated`, and `Deployed`. Update `CHANGELOG.md` and commit cleanly locally. Never deploy without explicit Product Owner authorization and `release-auditor` sign-off.
