# ADR-012: Entrepreneurial Tiers, Empire Milestones & Save Schema V8 (KE-D7)

- **Status:** Accepted
- **Date:** 2026-11-25
- **Scope:** `src/game/progression/progressionEngine.ts`, `src/game/simulation/engine.ts`, `src/game/persistence/serializer.ts` (Save V8), `src/game/ui/hud.ts`

## Decision
Implement a pure-TypeScript progression system (`src/game/progression/progressionEngine.ts`) evaluating 5 entrepreneurial tiers (`Hustler` → `Transport Magnate`) and 7 Empire Milestones every simulation quantum, granting real credit-limit expansions, reputation boosts, and ledger-reconciled cash bonuses, persisted in Save Schema V8 with full V1–V7 migrations.

## Consequences
- Every reward flows through `applyCashChange('progression_reward', ...)` preserving `diff === 0` ledger reconciliation.
- Zero DOM/Three.js leakage; `76/76` Vitest tests passing.
