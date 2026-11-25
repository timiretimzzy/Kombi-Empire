# ADR-010: Authoritative Cash Ledger, Harare Credit Facility & Multi-Slot Save Schema V6 (KE-D5)

- **Status:** Accepted
- **Date:** 2026-11-25
- **Scope:** `src/game/economy/ledger.ts`, `src/game/economy/loans.ts`, `src/game/simulation/engine.ts`, `src/game/persistence/{serializer,storage}.ts`, `src/game/ui/hud.ts`

## Decision
1. **Single Cash Mutation Channel (`applyCashChange`):** Centralize all company cash mutations in `SimulationEngine.applyCashChange()` so every dollar is logged to `FinanceLedgerState` and mathematically reconcilable (`openingCash + lifetimeInflow - lifetimeOutflow === cash`).
2. **Harare Credit Facility & Anti-Bankruptcy Bridge:** Provide 3 growth facilities governed by credit score/limit plus an `Emergency Continuity Bridge` unlocked below `US$500` cash so distressed players always have a realistic turnaround path.
3. **Save Schema V6 & Multi-Slot Storage:** Persist ledger history and active loans in `SaveSnapshotV6` (migrating V1–V5 cleanly) and expose `autosave` + 3 manual save slots directly in the HUD.

## Consequences
- Zero cash drift across multi-day simulations and save/reload cycles (`69/69` Vitest tests passing).
- Zero external dependencies; zero DOM/Three.js imports in `src/game/economy/`.
