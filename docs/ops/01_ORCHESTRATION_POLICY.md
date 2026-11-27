# 01 — Multi-Agent Orchestration Policy (`KE-OPS1`)

Adapted from Google Antigravity's orchestration primitives and *Gemini 4 Neon AI Agents Swarms* (`gemini-4-neon-ai-agents-swarms.pdf`) for the Kombi Empire repository and installed toolset.

---

## 1. Orchestration Primitive Decision Matrix

Choose the **simplest** primitive that fits the task structure. Parallelism helps significantly on genuinely independent lanes and degrades quality on tightly coupled sequential work.

| Task Shape | Primitive | When to Use in Kombi Empire | Model / Role Guidance |
| --- | --- | --- | --- |
| **Tightly coupled or small change** (1–3 files, sequential dependency) | **Single-Agent Orchestrator** | Ordinary bug fixes, single-module edits, tightly coupled state + UI tweaks | Planner + fast executor in one conversation; finish with a separate read-only `technical-qa-verifier` subagent |
| **One hard technical problem** (subtle race condition, shader/depth precision bug, physics instability, memory leak) | **`/boost`** | Deep root-cause analysis or hard algorithmic/rendering fixes where iterative challenge beats breadth | Iterative implement → challenge → fix → re-verify loop |
| **Broad task with disjoint lanes** (independent audits, parallel subsystems, multi-file refactors with clear boundaries) | **`/swarm`** *(or parallel specialist subagents when interactive `/swarm` is not invoked)* | Broad read-only audits (`KE-PLAY1` multi-domain audit), independent implementation lanes (e.g., `driving-engineer` on `src/game/driving/` + `world-integrity-auditor` on `src/game/rendering/three/driving/` + `ui-ux-auditor` on `src/game/ui/`) | Coordinator on Orchestrator (never edits code); workers on fast executor; `@verifier` (`technical-qa-verifier`) pinned to a **different model** |
| **Multi-day / multi-milestone initiative** | **`/teamwork`** (or staged milestone cycle) | Large multi-phase releases spanning days (`KE-PLAY1` → `KE-SOUND1` → `v1.0`) requiring fresh context handoffs and formal audit gates | Milestone decomposition + fresh successor sessions + formal acceptance gates |
| **Repeated, predictable checks** | **Dynamic Workflows (`/run-workflow`)** | Repetitive deterministic fan-outs: pure-TS isolation scans across all 21 `src/game/` folders, copy-hygiene scans, asset-register license audits | Python script using `parallel()` and `pipeline()` with typed JSON outputs |

### Quick Selection Heuristic
1. Same check on repeat across many files? → **`/run-workflow`**
2. One hard bug, physics instability, or rendering defect? → **`/boost`**
3. Broad investigation or multiple independent file lanes? → **`/swarm`** (read-only first!)
4. Multi-day project with sequential milestones? → **`/teamwork`**
5. Tightly coupled ordinary work? → **Single-Agent Orchestrator + independent `technical-qa-verifier` subagent**

---

## 2. Mandatory Coordinator Brief Schema

Before spawning **any** specialist worker (in `/swarm`, `invoke_subagent`, or `/run-workflow`), the `project-orchestrator` must define all eight fields explicitly:

```markdown
### Worker Brief — <@worker-name> (<specialist-role>)
- **Objective:** One concrete sentence describing the outcome.
- **Scope:** Exact subsystem, user defect IDs (`FB-xxx`), or audit questions covered.
- **Dependencies:** Upstream findings/interfaces that must be resolved before this lane begins (`None` if independent).
- **Worker Ownership:** Single lane owner responsible for this slice.
- **Files Allowed to Change:** Explicit repo-relative paths/globs (`NONE — READ-ONLY` for audits and verifiers).
- **Files Prohibited from Changing:** Explicit paths owned by peers or protected layers (e.g., `src/game/simulation/**`, `tests/**` assertions, `server/**`).
- **Definition of Done:** Exact observable checks and commands (`npm run typecheck`, `npx vitest run ...`, Playwright spec, screenshot check).
- **Required Evidence:** Exact `path:line` citations, raw command outputs, before/after screenshots where applicable, and handoff target (`@verifier [done]` or parent report).
```

---

## 3. Workspace Isolation & Non-Overlapping Ownership Rules

1. **One Lane, One Owner:** Never assign two editing workers to the same file. Overlapping edits degrade success rates and create silent merge hazards.
2. **Isolated Working Copies for Concurrent Writers:** Whenever two or more workers edit or build concurrently, assign each writer its own isolated working copy (`workspace: "share"` for git worktree sharing the repo object store, or `workspace: "branch"` for an isolated clone). Read-only auditors and verifiers keep `workspace: "inherit"`.
3. **Land Before Cleanup:** Removing or killing a worker with an isolated workspace deletes its working copy permanently. The coordinator must verify the worker's changes are merged or committed locally before retiring the worker.
4. **No Premature Parallelism:** Never parallelize an implementation lane whose interface or root cause depends on an unresolved investigation lane. Always run **read-only investigation first**, reconcile findings into an approved **Implementation Plan**, and only then dispatch disjoint write lanes.
5. **Quota & Context Discipline:**
   - Start broad swarms only with adequate quota headroom; keep worker briefs tight and focused so worker output tokens stay bounded.
   - Retire finished workers cleanly once verified and landed.
   - Keep `AGENTS.md` concise and current so every worker starts from the same shared prefix.

---

## 4. Reusable Kombi Empire Prompt Shapes

### A. Read-Only Multi-Domain Audit (Recommended First Step)
> Audit `[milestone/defects]` strictly read-only with three specialists: `@gameplay-driving` (`gameplay-designer` + `driving-engineer`), `@world-integrity` (`world-integrity-auditor`), and `@ui-ux` (`ui-ux-auditor`). Each cites exact repo-relative paths and 1-based line numbers without editing any file. Have `@verifier` (`technical-qa-verifier` on a different model) cross-check every reported path, line number, and claim before returning a ranked Investigation Report.

### B. Disjoint Multi-Lane Implementation + Cross-Model Verification
> Execute approved plan `[docs/reports/KE-XX_IMPLEMENTATION_PLAN.md]` in disjoint lanes with isolated working copies (`workspace: "share"`):
> - `@driving` owns `src/game/driving/**` (must not touch `src/game/rendering/**` or `src/game/ui/**`)
> - `@world` owns `src/game/rendering/three/driving/**` and `src/game/world/**`
> - `@ui` owns `src/game/ui/**` and `src/style.css`
> Do NOT delete or weaken test assertions. Once all lanes pass `npm run typecheck` and targeted Vitest/Playwright checks, wake `@verifier` on a different model to inspect the full `git diff`, run the full verification matrix, and reject any gap back to the lane owner.

---

## 5. Pre-Launch Checklist (Before Any Multi-Agent Run)
- [ ] Does the task split into non-overlapping lanes with zero shared writable files?
- [ ] Are all upstream investigation dependencies already resolved?
- [ ] Are the applicable Product Quality Gates (`03_PRODUCT_QUALITY_GATES.md`) declared upfront?
- [ ] Does every brief specify `Allowed Files`, `Prohibited Files`, `Definition of Done`, and `Required Evidence`?
- [ ] Do concurrent writers have isolated working copies (`workspace: "share"` / `"branch"`)?
- [ ] Is `technical-qa-verifier` assigned read-only on a different model where available?
- [ ] Does the prompt explicitly forbid deleting/weakening test assertions and require raw command output?
- [ ] Is `AGENTS.md` current and under budget (`< 24 KB`)?
