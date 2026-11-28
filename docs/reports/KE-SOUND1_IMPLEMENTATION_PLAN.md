# KE-SOUND1 — Implementation Plan

- **Date:** 2026-11-28
- **Milestone:** Professional Audio Production, Vehicle Sound and Harare World Ambience
- **Branch / workspace:** isolated `ke-sound1` worktree at `C:\Users\TIMIRE\.local\share\opencode\worktree\62af06\ke-sound1`
- **Baseline:** current accepted KE-PLAY1 / RC5 state `c9d1811` (public beta remains live and untouched)
- **Orchestration primitive:** staged milestone cycle (`/teamwork`) with read-only Phase 0 swarm, then disjoint implementation lanes only after interface contracts are approved
- **Live deployment:** explicitly **NOT AUTHORIZED** for KE-SOUND1; no server changes permitted in this milestone

## 1. Objective & Explicit Non-Goals

### Objective
Build a coherent, simulation-driven audio system that makes Driving Mode sound like a living Harare transport environment: distinct H100/H200/Quantum vehicle identities, dynamic engine/road/mechanical layers, traffic and rank atmospheres, rain/weather, and geographically distinct district soundscapes.

### Explicit Non-Goals / Protected Scope
- No changes to the live server, Nginx, database, or deployed RC5 build.
- No changes to pure-TypeScript simulation domains, Save V12, campaign progression, passenger journey, navigation, onboarding, Blender assets, or the real Greater Harare OSM network.
- No generic AI-generated art, voices, or stereotypical dialogue.
- No foreign-language stock walla presented as authentic Harare conversation.
- No redistribution of the Sonniss library as a standalone download.
- No unlicensed or traceability-unknown audio in production assets.
- No test deletion, skipping, or assertion weakening.

## 2. Applicable Quality Gates

Declared before implementation per `docs/ops/03_PRODUCT_QUALITY_GATES.md:31`:

| Gate | Status | Evidence plan |
| --- | --- | --- |
| **G1 Functional Correctness** | **REQ** | `npm run typecheck`, focused Vitest audio lifecycle/mapping tests, pure-TS isolation unchanged, `diff === 0` ledger/passenger invariants unchanged. |
| **G2 Gameplay Usability** | **REQ** | Driving E2E with audio enabled/muted; no confusing internal copy; preserved first-shift journey and navigation QA. |
| **G3 Visual Quality** | **Check** | No visual scope except optional audio settings UI; verify desktop/mobile HUD and settings overlays remain uncluttered. |
| **G4 Audio Quality** | **REQ** | License table, curated asset catalogue, mix settings persistence, zero WebAudio console errors, recorded demonstrations, human listening assessment. |
| **G5 Performance** | **REQ** | Driving FPS/Draw-call baseline preserved; audio voice count, memory, decode latency and cleanup measured; no instancing/culling regressions. |
| **G6 Map & World Integrity** | **N/A** | No road-network or routing changes; zone logic consumes existing coordinates only. |
| **G7 Security** | **N/A** | No auth/backend/security boundary changes. |
| **G8 Data & Save Compatibility** | **Check** | Audio settings must persist without altering Save V12 campaign schema; serialization tests unchanged and green. |
| **G9 Accessibility** | **REQ** | Keyboard-accessible settings, readable labels, mobile `390×844` overflow check; volume categories independently controllable. |
| **G10 Human Player Validation** | **REQ** | Human listening and driving assessment; report `PENDING` until performed. |
| **G11 Deployment & Release Integrity** | **NO DEPLOY** | Explicit authorization required; this milestone remains local/isolated. |

## 3. Phase 0 — Recovery & Audio Audit (in progress)

### Worker Brief A — Sonniss Source & License Audit
- **Objective:** Verify the supplied local bundle, license, README, XLSX filelist, and candidate audio metadata without copying or downloading anything.
- **Scope:** `C:\Users\TIMIRE\Downloads\Sonniss.com-GDC2026-GameAudioBundle` only.
- **Dependencies:** None.
- **Worker Ownership:** Source/license lane.
- **Allowed files:** `NONE — READ-ONLY`.
- **Prohibited:** Repo writes, Git mutations, downloads, installs, server access, credential use.
- **Definition of Done:** Readability/extraction checks; actual license terms; XLSX structure; WAV inventory method; candidate folder counts; exact blockers if any.
- **Required evidence:** Absolute paths, raw counts, quoted README/license text, PDF page/section citations, tri-state verdicts.

### Worker Brief B — Existing Audio Architecture Audit
- **Objective:** Map current audio code and define the exact simulation/UI interfaces required for KE-SOUND1.
- **Scope:** `src/game/audio/**`, audio usages, driving/rendering/UI/settings seams, relevant docs and tests.
- **Dependencies:** None.
- **Worker Ownership:** Architecture lane.
- **Allowed files:** `NONE — READ-ONLY`.
- **Prohibited:** All writes, Git mutations, server access, test changes.
- **Definition of Done:** Exact `path:line` findings, integration contracts, gaps, and implementation dependency order.
- **Required evidence:** Structured findings table with `PASS / FAIL / GAP / NOT TESTED`.

### Coordinator-owned Phase 0 Work
- Confirm Git/worktree reconstruction and isolate the milestone branch.
- Audit available production tools (FFmpeg/ffprobe, Python audio modules, Audacity/DAW availability).
- Declare gates and orchestration.
- Reconcile worker findings into `KE-SOUND1_AUDIO_SOURCE_AND_ARCHITECTURE_AUDIT.md`.

## 4. Phase Sequence

1. **Phase 0 — Recovery and audit:** source library, license, filelist, tooling, current architecture. Deliver `KE-SOUND1_AUDIO_SOURCE_AND_ARCHITECTURE_AUDIT.md`.
2. **Phase 1 — Production pipeline:** searchable catalogue, approved processing workflow, asset register entries, Zimbabwean voice recording scripts. Deliver `KE-SOUND1_AUDIO_ASSET_CATALOGUE.md` and `KE-SOUND1_RECORDING_SPECIFICATION.md`.
3. **Phase 2 — Vehicle audio foundation:** three vehicle profiles, engine state mapping, road/Foley layers, cockpit/exterior perspective, demonstrations A/B/E.
4. **Phase 3 — Harare environments:** zones, ranks, crowds, traffic, Mbare/CBD/residential/industrial profiles, weather, demonstrations C/D/F/G.
5. **Phase 4 — Local voices:** integrate approved human recordings when available; otherwise record dependency honestly as pending.
6. **Phase 5 — Mixing, UI and optimization:** volume categories, persistence, voice scheduling, memory/CPU limits, performance regression.
7. **Phase 6 — Final validation:** demonstrations H and full set, automated tests, independent verification, human listening, final acceptance report.

## 5. Definition of Done

A phase is done only when implementation matches the approved scope, command-backed evidence is recorded, independent read-only verification returns `PASS`, required reports exist under `docs/reports/`, and changes are cleanly committed locally on `ke-sound1`. `Human Validated` and `Deployed` are never inferred from automated checks.
