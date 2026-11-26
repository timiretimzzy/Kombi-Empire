# ADR-014: Data-Driven Six-Month Narrative Engine & Story-Map Integration (`KE-D11`)

- **Status:** Accepted
- **Date:** 2026-11-26
- **Scope:** `src/game/story/{types,characters,chapters,storyEngine}.ts`, `src/game/simulation/engine.ts`, `src/game/persistence/serializer.ts` (Save V9), `src/game/ui/hud.ts`

## Decision
1. **Pure Data-Driven Narrative Engine (`src/game/story/`):** Keep all 8 characters, 6 chapters, objectives, and branching choices strictly in pure TypeScript with zero DOM/Three.js dependencies.
2. **Real Simulation-Bound Objectives:** Every chapter objective evaluates authoritative `SimulationEngine` state (`completedTrips`, `completedJourneys`, `ownedRoutes`, `fleetCount`, `reputation`, `rankLevel`, `operationalStructures`, `mechanicCount`, `unlockedDistrictCount`, `offscreenTripsCompleted`). No fake completion buttons exist.
3. **Track C Map-Story Coupling:** Completing story chapters and choices physically unlocks Greater Harare districts (`Zones 2–4`) inside `MetropolitanWorldState`, immediately revealing new corridors and markets on the interactive Metropolitan Map.
4. **Anti-Duplicate Guarantees & Save Schema V9:** Persist `claimedChapterIds`, `resolvedDecisionIds`, `flags`, `relationships`, and `metropolitanWorld` in `SaveSnapshotV9` with full backward-compatible migration from `V1..V8 → V9`.

## Consequences
- Future chapters and regional expansions can be authored purely by appending `StoryChapterDef` entries without changing engine code.
- Reward duplication and exploit re-claiming are structurally impossible.
