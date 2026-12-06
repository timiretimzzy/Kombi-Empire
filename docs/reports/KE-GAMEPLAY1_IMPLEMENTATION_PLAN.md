# KE-GAMEPLAY1 — Implementation Plan (Phase 3 & 4)

- **Date:** 2026-12-06
- **Baseline:** `main @ 3c85563` (live `0.9.0-rc.10 @ 9e8b1b2` preserved untouched as rollback target)
- **Deployment Policy:** **NO DEPLOYMENT** (local commits & verification only until explicit Product Owner authorization)
- **Frozen / Prohibited Layers:** `src/game/driving/vehiclePhysics.ts`, `server/**`, database migrations, Nginx/ops scripts, existing test assertions (zero weakening/deletion), SVG markup/assets (`0` SVGs).

---

## 1. Applicable Product Quality Gates (`docs/ops/03_PRODUCT_QUALITY_GATES.md`)

- **REQUIRED:** `G1` Functional Correctness (pure-TS isolation, cash ledger, passenger conservation `diff === 0`), `G2` Gameplay Usability (first-hour clarity, mission flow, failure/recovery), `G3` Visual Quality (`KE-VD1` / `KE-UI1` road-first, `0` SVGs), `G5` Performance (`< 120` Mgmt DC), `G8` Data & Save Compatibility (`V1..V12` additive), `G9` Accessibility (`390×844` mobile zero overflow, readable HUD), `G10` Human Validation (reported honestly as `PENDING`).
- **N/A / BLOCKED:** `G4` Audio (`N/A` — untouched), `G6` Map/OSM (`N/A` — untouched), `G7` Security (`N/A` — `server/` untouched), `G11` Deployment (`BLOCKED` — not authorized).

---

## 2. Save Schema Compatibility Decision (`SaveSnapshotV12` Additive)

- Keep **`SAVE_SCHEMA_VERSION = 12`** (`SaveSnapshotV12`) with strictly additive optional field:
  - `SaveSnapshotV12.missionState?: MissionSystemState`
- **Legacy Save Hydration:** Any existing `V1..V12` save lacking `missionState` cleanly hydrates `createInitialMissionSystemState()` (starting cleanly with `m1_01_first_fare` available/active for Day 1 fresh campaigns, or unlocked in `Mission Board` for existing veteran saves without clobbering any cash, fleet, story flags, or saves!).

---

## 3. Clean Vertical-Slice Architecture & File Scope

| Slice | Files | Responsibility |
| --- | --- | --- |
| **1. Pure-TS Mission Engine** | `src/game/missions/types.ts` *(new)*<br>`src/game/missions/campaignMissions.ts` *(new)*<br>`src/game/missions/missionEngine.ts` *(new)* | Reusable mission definitions (`m1_01`–`m1_08` + `m2_01`), 6-stage campaign progression (`Newcomer` → `Transport Empire`), primary & optional objective evaluation, failure conditions, anti-farming one-time reward locks, deterministic state cloning & hydration (`0` DOM/Three/`Math.random()`). |
| **2. Authoritative Simulation & Save Wiring** | `src/game/simulation/engine.ts`<br>`src/game/persistence/serializer.ts` | Integrate `missionState` into `SimulationEngine` (`startCampaignMission`, `abandonCampaignMission`, `retryCampaignMission`, `recordMissionDrivingEvent`, `evaluateAndApplyMissions`), route ALL mission cash rewards through `applyCashChange('progression_reward', ...)`, route trust deltas into `storyState.relationships`, preserve `verifyPassengerConservation().diff === 0`, persist `missionState` in `SaveSnapshotV12`. |
| **3. Driving Session Integration** | `src/game/driving/drivingSession.ts` | Connect `HarareDrivingSession` to `SimulationEngine`'s active mission via `DrivingBusinessBridge`: emit real driving events (boarding, validated drop-off, collision, pothole, speeding citation, repair, arrival at mission POI, per-step `dt` + speed), and align GPS navigation target with active mission destination when appropriate. |
| **4. Game-First Mission UI (Management & Driving)** | `src/game/ui/hud.ts`<br>`src/game/ui/drivingHud.ts`<br>`src/main.ts`<br>`src/style.css` | Compact **Campaign Mission Board** inside the Story/Missions drawer (Chapter 1–6 Stage Roadmap, active mission card with Primary/Optional objectives + Failure/Retry recovery + Sandbox Free-Play toggle, locked/available/completed mission list), crisp 1-line **Active Mission Pill** in Management Mode, and unified Mission status inside Driving Mode's existing drawer/strip (preserving `KE-UI1` road-first clearance, `KE-UX1` concise copy, zero SVGs, and `390×844` mobile zero overflow). |
| **5. Automated & Independent QA** | `tests/unit/keGameplay1Missions.test.ts` *(new)*<br>`tests/browser/ke_gameplay1_campaign_qa.spec.ts` *(new)*<br>`docs/reports/KE-GAMEPLAY1_SESSION_REPORT.md` *(new)* | Unit tests covering all 8 Chapter 1 missions, failure/retry, anti-farming double-claim prevention, wrong-stop rejection, Save V12 round-trip + legacy hydration, pure-TS isolation; Playwright desktop + mobile journey; independent read-only `pro`-model `technical-qa-verifier` audit. |
