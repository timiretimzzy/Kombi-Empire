# ADR-009: KE-D4 Deterministic Staff Simulation & Crew-Driven Operations

- **Status:** Accepted
- **Date:** 2026-11-25
- **Scope:** `src/game/employees/`, `src/game/simulation/engine.ts`, `src/game/persistence/serializer.ts` (Save Schema V5), `src/game/ui/hud.ts`

## Context
Kombi Empire's transport business loop requires staff (drivers, conductors, and depot mechanics) to be genuine operational assets rather than static flavor labels. Staff recruitment, shift coverage, fatigue, overtime payroll, and operational incidents must remain deterministic, simulation-independent, and backward-compatible with existing saves.

## Decision
1. **Pure Domain Module (`staffManager.ts`):** All recruitment, assignment, shift windows, fatigue/recovery, overtime accrual, incident evaluation, and crew effect calculations run in pure TypeScript backed by a serializable `SeededRng` inside `StaffSystemState`.
2. **Real Crew Multipliers (`computeVehicleCrewEffects`):** Active drivers, conductors, and depot mechanics directly modulate kombi speed, fuel consumption, wear rate, boarding speed, fare collection efficiency, and depot repair costs. Unassigned or suspended drivers halt departures cleanly without corrupting passenger manifests.
3. **Condition-Driven Incidents:** Burnout (`fatigue >= 84%`), reckless driving complaints, and wage disputes (`morale <= 48%`) trigger deterministically from actual operational conditions and offer meaningful player choices (cost vs morale/fatigue/reputation/wage).
4. **Save Schema V5:** Persists `staffState` and extended `Employee` fields while migrating V1–V4 saves cleanly.

## Consequences
- Zero external dependencies added; zero DOM/Three.js imports in `src/game/employees/`.
- Full company payroll (including standby staff, depot mechanics, and overtime) settles cleanly from the single company cash wallet.
- All 64 unit & integration tests and KE-VD1 desktop/mobile QA checks pass cleanly.
