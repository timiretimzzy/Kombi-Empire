# Kombi Empire — Permanent Agent Engineering Instructions

> **Baseline:** `v0.9.0-rc.3` (`b768c83` / `30a1172`) · **Live Public Beta:** `https://timire.co.zw/kombi-empire/` (do **not** deploy without explicit Product Owner authorization).  
> **Scope:** Always-on workspace instructions for every human-assisted agent, subagent, workflow worker, and `/swarm` member. Detailed policies live in [docs/ops/](docs/ops/) and specialist definitions live in [.agents/agents/](.agents/agents/).

---

## 1. Product Vision & Target Player Experience
- **Identity:** **Kombi Empire** (*"From one kombi to an empire"*) is a browser-first **Harare Transport Tycoon × Open-World 3D Driving Simulator** set in **Harare, Zimbabwe** (superseding the legacy `KE-01` "Driving Never" note in `docs/00_PRODUCT_VISION.md`, per `docs/25_OPEN_WORLD_DRIVING_ARCHITECTURE.md` and `docs/08_ARCHITECTURE_DECISIONS.md` ADR-013/014).
- **Core Thesis:** The kombi is the centerpiece, the business is the game, and driving connects directly to the business. **Fun, clarity, and reliability come before feature count.**
- **Target Player Experience:**
  1. Start on Day 1 from zero with one aging 1998 Toyota HiAce H100 (`"First Light"`), one Mbare–CBD permit, tight cash, and a clear first-shift objective.
  2. Switch seamlessly between **Management Mode** (3D Harare Central Rank diorama, fleet, crews, routes, fares, loans, depot construction, compliance, rivals, 12-chapter story) and **Open-World Driving Mode** (real 1:1 Greater Harare streets across 16 districts, boarding commuters with explicit destinations, turn-by-turn GPS, fuel/workshop stops, ZRP/VID checkpoints).
  3. Every liter of diesel, repair bill, passenger fare, fine, and story decision reconciles against a **single source of truth** in `SimulationEngine`.
  4. Readable, uncluttered UI and controls on both desktop browsers (Chrome, Firefox, Edge) and mobile viewports.

---

## 2. Technical Architecture & Repository Map
- **Stack:** TypeScript (`5.8`), Vite (`6.3`), Three.js (`0.187.0`), Vitest (`3.1`), Playwright (`1.52`), Blender `4.5` (`.blend` → `.glb`), and self-hosted Node.js 24 + PostgreSQL backend (`server/`, `pg`, `@node-rs/argon2`, `nodemailer`).
- **Two Runtime Layers + Backend:**
  - `src/game/{simulation,economy,vehicles,routes,employees,construction,competitors,events,progression,story,compliance,operations,politics,world}/`, `src/game/driving/{vehiclePhysics,drivingSession,drivingMastery,openWorldTraffic}.ts`, `src/game/persistence/serializer.ts` → **Pure TypeScript Simulation Core** (authoritative state, deterministic `SeededRng`, Save Schema `V12`).
  - `src/game/{rendering,ui,audio,cloud,telemetry}/`, `src/game/driving/drivingInput.ts`, `src/game/persistence/storage.ts`, `src/main.ts`, `src/style.css`, `index.html`, `play.html` → **Browser Presentation, WebGL 3D & Local/Cloud Client Layer**.
  - `server/` → Self-hosted auth, session/CSRF, PostgreSQL cloud saves, revision locking, account erasure (`DELETE /api/auth/account`), beta feedback API.
  - `public/` → Blender `.glb` models, PBR PNG textures, self-hosted fonts, `public/data/harare-roads/` (1:1 Geofabrik Zimbabwe OSM manifest + 322 `2 km × 2 km` sectors).
  - `tests/{unit,integration,browser}/` → Vitest headless suites and Playwright WebGL/desktop/mobile suites.
  - `docs/` → Product, architecture (`docs/08_ARCHITECTURE_DECISIONS.md`, `docs/architecture/`), release (`docs/release/`), engineering OS (`docs/ops/`), and milestone reports (`docs/reports/`).

---

## 3. Non-Negotiable Engineering Constraints
1. **Read before changing.** Inspect relevant `docs/*.md`, `docs/ops/*.md`, and existing code before proposing or editing anything.
2. **Pure-TS simulation independence.** Domain modules listed in Section 2 must have **zero** imports from `three`, `window`, `document`, DOM, Canvas, or UI/React layers, and **zero** `Math.random()` calls (use deterministic `SeededRng`). All cash mutations go through `SimulationEngine.applyCashChange()`; passenger conservation and ledger reconciliation must hold with `diff === 0`.
3. **Never silently change product scope.** Do not invent unapproved systems, leave fake/stubbed features disguised as working gameplay, or bypass suspended milestones (e.g., audio work `KE-SOUND1` stays suspended whenever explicitly paused by the Product Owner).
4. **Document architectural & dependency changes.** Never replace a working system or add a runtime/dev dependency without justification in `docs/08_ARCHITECTURE_DECISIONS.md` and license verification in `docs/06_ASSET_REGISTER.md`. Never use copyrighted or unlicensed code/assets.
5. **Preserve performance & save continuity:**
   - Management Mode must stay strictly **`< 120` steady WebGL draw calls** (ADR-007).
   - Driving Mode must preserve GPU instancing (`drivingStaticInstancer.ts`), frustum culling, throttled HUD/minimap updates, and `Low / Balanced / High` graphics profiles (ADR-021/022).
   - Save Schema `V12` (`serializer.ts`) must remain backward-compatible with existing `V1..V12` saves and never corrupt or silently overwrite player progress.
6. **Protect tests.** Never delete, skip, or weaken assertions to make a failing suite pass.

---

## 4. Art, Visual & Cultural Authenticity Standards
- **Visual Identity (`KE-VD1`):** Follow [docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md](docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md) — self-hosted Barlow Condensed / Inter / IBM Plex Mono, Asphalt Charcoal / Warm Ivory / Transport Amber / Terracotta / Kombi Green / Road Concrete palette, deliberate light/dark hierarchy, uncluttered HUD, and mandatory desktop + mobile visual QA.
- **3D Pipeline:** Follow [docs/27_KE_BETA3_ART_DIRECTION_AND_VISUAL_BIBLE.md](docs/27_KE_BETA3_ART_DIRECTION_AND_VISUAL_BIBLE.md) and [docs/10_3D_ART_PIPELINE.md](docs/10_3D_ART_PIPELINE.md) — Blender 4.5 authored `.blend` + `.glb` assets, ground-zero origin (`Z = 0`), applied transforms, zero placeholder primitive boxes in gameplay.
- **Zimbabwean Geographical & Cultural Authenticity:** Keep Harare authentic and grounded — real 1:1 Harare corridors and 16 districts (`CBD`, `Mbare`, `Southerton`, `Highfield`, `Glen View`, `Budiriro`, `Warren Park`, `Kuwadzana`, `Dzivarasekwa`, `Westgate`, `Avondale`, `Mount Pleasant`, `Borrowdale`, `Mabvuku`, `Tafara`, `Chitungwiza`), **left-hand traffic**, **right-hand-drive** Toyota HiAce H100/H200/Quantum kombis, authentic Zimbabwean operating realities (USD/ZiG float, VID/ZINARA/ZRP/HCOA, potholes, seasonal rains), and natural Harare voices free of internal developer jargon or generic AI filler.

---

## 5. Multi-Agent Orchestration & Independent Verification
- **Specialist Roles:** Use the custom roles in [.agents/agents/](.agents/agents/): `project-orchestrator`, `gameplay-designer`, `driving-engineer`, `world-integrity-auditor`, `ui-ux-auditor`, `technical-qa-verifier`, and `release-auditor`.
- **Orchestration Policy:** Follow [docs/ops/01_ORCHESTRATION_POLICY.md](docs/ops/01_ORCHESTRATION_POLICY.md). Split only genuinely independent lanes; every worker brief must state `Objective`, `Scope`, `Dependencies`, `Worker Ownership`, `Allowed Files`, `Prohibited Files`, `Definition of Done`, and `Required Evidence`. Use isolated working copies (`git worktree` / `workspace: "share"` or `"branch"`) whenever parallel workers edit or build concurrently.
- **Mandatory Independent Verification:** Follow [docs/ops/02_INDEPENDENT_VERIFICATION_PROTOCOL.md](docs/ops/02_INDEPENDENT_VERIFICATION_PROTOCOL.md). **No developer may be the final authority on their own work.** Every milestone or substantive change requires a read-only `technical-qa-verifier` (on a different model where available) to inspect the actual `git diff`, run prescribed commands, verify no assertions were weakened, check edge cases, cite `path:line`, and issue `PASS`, `FAIL`, or `NOT TESTED`.

---

## 6. Testing, Quality Gates & Beta Feedback
- **Verification Commands:**
  - `npm run typecheck` — client + server TypeScript checks
  - `npm run build` — full build + `dist/build-manifest.json` generation
  - `npm run test` — Vitest headless simulation, economy, driving, and serialization suites
  - `npm run test:browser` — Playwright WebGL, draw-call, desktop, and mobile visual checks
- **Quality Gates:** Before implementation starts, declare which of the 11 gates in [docs/ops/03_PRODUCT_QUALITY_GATES.md](docs/ops/03_PRODUCT_QUALITY_GATES.md) apply to the milestone.
- **Beta Feedback Loop:** Capture and triage all tester observations in [docs/ops/BETA_FEEDBACK_REGISTER.md](docs/ops/BETA_FEEDBACK_REGISTER.md) per [docs/ops/05_BETA_FEEDBACK_LOOP.md](docs/ops/05_BETA_FEEDBACK_LOOP.md). Never dismiss real player feedback merely because automated tests pass.

---

## 7. Git, Release Discipline & Definition of Done
- **Git Safeguards:** Preserve `v0.9.0-rc.3` as the current stable baseline. Never silently reset, discard, or overwrite another worker's changes. Commit clean, logical units with descriptive messages; update `CHANGELOG.md` on milestone completion.
- **Deployment Safeguards:** Never deploy to `timire.co.zw` without explicit Product Owner release authorization and a passing `release-auditor` check (`git.dirty: false`, reconciled build manifest hashes, preserved prior release & DB backup for rollback).
- **Five Distinct Lifecycle States (Never Conflate):** Every milestone report (templates in [docs/ops/04_MILESTONE_REPORT_TEMPLATES.md](docs/ops/04_MILESTONE_REPORT_TEMPLATES.md)) must report each requirement separately as:
  1. **Implemented** (code/docs written)
  2. **Tested** (executed commands & raw results recorded)
  3. **Verified** (independent read-only verifier sign-off on diff & tests)
  4. **Human Validated** (uncoached human tester/PO confirmation — report `PENDING` honestly if not yet executed)
  5. **Deployed** (live production cutover verified externally — only after explicit authorization)
- **Definition of Done:** A task is complete only when implementation matches approved scope, all applicable quality gates have command-backed evidence, independent verification returns `PASS`, required reports are written under `docs/reports/`, and changes are cleanly committed locally.
