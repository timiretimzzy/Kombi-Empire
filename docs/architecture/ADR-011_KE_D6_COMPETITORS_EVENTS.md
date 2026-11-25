# ADR-011: Deterministic AI Competitors, Interactive Harare Events & Road Disruption Rerouting (KE-D6)

- **Status:** Accepted
- **Date:** 2026-11-25
- **Scope:** `src/game/competitors/competitorEngine.ts`, `src/game/events/eventEngine.ts`, `src/game/routes/{pathfinding,harareRoutes}.ts`, `src/game/simulation/{engine,passengerSystem}.ts`, `src/game/persistence/serializer.ts` (Save V7)

## Decision
1. **Competitive Market Pressure:** Evaluate corridor market share and bounded demand pressure (`0.78×–1.20×`) from 3 deterministic AI operators (`volume`, `discount`, `premium`) and feed directly into `tickPassengerDemandAndQueues`.
2. **Soft-Penalized Road-Graph Rerouting:** Penalize disrupted road segments (`4.5×` Dijkstra edge weight) instead of hard-deleting edges so vehicles cleanly detour onto alternate connected Harare streets when available and degrade smoothly without impossible/stranded states on single-spur terminals.
3. **Interactive Harare Events & Save Schema V7:** All 10 catalog events include concrete player response choices and persist cleanly in `SaveSnapshotV7` (with V1–V6 migrations).

## Consequences
- Zero DOM/Three.js leakage into competitor or event modules; `73/73` Vitest tests passing.
- Draw calls remain strictly `< 120` with zero new 3D draw-call overhead.
