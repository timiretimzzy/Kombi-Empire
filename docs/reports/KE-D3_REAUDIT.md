# KE-D3 Technical Re-Audit & Balance Correction Report

**Date:** 2026-11-25  
**Scope:** Independent technical verification of `KE-D3` passenger lifecycle, conservation, revenue integrity, starter economy balance, `1×/2×/4×` speed invariance, and persistence reliability prior to beginning `KE-D4`.

---

## 1. Repository & Codebase Audit Findings

- **Git Tree & Stubs Scan:** Working tree clean on `main` (`99a9245`); zero `TODO`, `FIXME`, `HACK`, `PLACEHOLDER`, or `Math.random()` occurrences in `src/`.
- **Authoritative Roadmap Alignment (`docs/01_GAME_DESIGN_DOCUMENT.md`, `docs/03_GAME_SYSTEMS.md`, `docs/09_ROADMAP.md`):**
  - `src/game/employees/` contained static starter roster (`6` employees) & basic wage lookup — no recruitment pool, shifts, fatigue, mechanics, incidents, or staff UI (`KE-D4`).
  - `src/game/economy/finance.ts` contained pure formula calculators — no authoritative transaction ledger, daily P&L history, loans/credit, or multi-slot save UI (`KE-D5`).
  - `src/game/competitors/types.ts` (`3` AI operators) and `src/game/events/types.ts` (`10` event definitions) were typed catalog stubs awaiting active simulation & rerouting (`KE-D6`).
  - Entrepreneurial tier progression (`KE-D7`), procedural audio/polish (`KE-D8`), and 6-scenario release QA (`KE-D9`) remain ahead on the roadmap.

---

## 2. Genuine KE-D3 Defects Identified & Fixed

| # | Audit Area | Defect Found | Root Cause | Fix Implemented |
| --- | --- | --- | --- | --- |
| **1** | **Starter Economy & Abandonment Trap** | Starter 3-kombi fleet experienced excessive queue abandonment (`>800` pax/day) and reputation drop (`64 → 30`) while completing only `1–2` round-trips/day per kombi. | Compact `18×18` Harare road graph polylines (`~19.5` tiles one-way) combined with `0.56` tiles/sim-min cruise speed produced `~130` sim-min round-trips while patience was `36–48` sim min and `directionalBase = 0.58 × baseDemandPerHour` over-spawned `~180` pax/hr. | Calibrated `TRANSPORT_SIM_CONFIG.roadSpeedScale = 2.15` (yielding realistic `15–35` sim-min trips and `10+` daily trips across starter fleet, matching GDD) and `directionalBaseDemandShare = 0.28`, restoring healthy profitable starter operations (`+$150–$350/day` net) with reputation staying `>= 50` and abandonment pressure remaining manageable. |
| **2** | **`4×` Speed Step Drift** | At `4×` speed with large `dtRealSeconds` (`0.25s` → `6.0` sim min/tick), boarding/alighting transitions discarded leftover tick time (`return`), causing drift relative to `1×` speed. | `SimulationEngine.tick()` processed entire `deltaSimMinutes` in a single un-substepped pass. | Added fixed `<= 1.0` sim-minute substepping (`stepSimulationQuanta`, `maxSubstepSimMinutes = 1.0`) inside `SimulationEngine.tick()` so `1×`, `2×`, and `4×` execute equivalent fine-grained transitions. |
| **3** | **Interrupted Journey / Breakdown Path** | While maintenance, reassignment, and vehicle sale safely returned passengers to origin queues, no dedicated breakdown handler existed to guarantee conservation and zero fare duplication on sudden breakdowns. | `broken_down` transitions were deferred to later milestones. | Added `SimulationEngine.triggerVehicleBreakdown(vehicleId, reason)` cleanly returning all boarding/onboard/alighting cohorts to origin queues (`diff === 0`) with zero fake revenue or double charges (since fares are locked on boarding and credited strictly on completed alighting). |

---

## 3. Verified Audit Invariants

- **Passenger Conservation:** `verifyPassengerConservation()` passes (`diff === 0`) on every tick across full round-trips, partial cohort splits, abandonment, breakdown, maintenance, reassignment, vehicle sale, and Save V4 reload (`54/54` Vitest tests passing).
- **Revenue Integrity:** Single-charge alighting credit prevents interrupted journeys, breakdowns, or reassignments from fabricating or losing cash.
- **Determinism:** Zero `Math.random()` across all `src/` modules; identical seeds produce identical outcomes.
- **Verdict:** **`KE-D3` Foundation Hardened & Cleared for `KE-D4`**.
