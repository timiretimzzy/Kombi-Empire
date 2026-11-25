# KE-D6 Implementation Guide: AI Competitors, Harare Random Events & Road Disruption Rerouting

## 1. Deterministic AI Competitors (`src/game/competitors/competitorEngine.ts`)
- Activates all 3 Harare rivals (`Mbare Kings Transport` — volume, `ZimDollar Express` — discount, `Jacaranda Executive Shuttles` — premium) with serializable `SeededRng` state.
- Computes live per-corridor `CorridorMarketSummary` (`playerSharePct`, `competitorSharePct`, `demandPressureMultiplier` in `[0.78..1.20]`, `lowestRivalFare`, `leadingOperatorName`).
- Feeds competitive demand pressure directly into `passengerSystem.ts` (`tickPassengerDemandAndQueues`), so overpricing against budget rivals reduces ridership while high reputation and strong coverage capture market share.
- Adapts rival fares and fleet sizes deterministically on daily rollover (`runDailyCompetitorAdaptation`).

## 2. 10 Interactive Harare Random Events & Road-Graph Rerouting (`src/game/events/eventEngine.ts`, `pathfinding.ts`, `harareRoutes.ts`)
- Activates all 10 `KE01_EVENT_CATALOG` events (`Fuel Pump Surge`, `Fan Belt Snap`, `Driver No-Show`, `Samora Machel Roadworks`, `Payday Commuter Rush`, `Rival Price Cut`, `Intersection Scrape`, `Rank Marshal Dispute`, `Rufaro Stadium Derby`, `Heavy Harare Downpour`), each with 2 meaningful player response choices.
- Real Road-Graph Rerouting: When `ev-road-closure` (`seg_samora_w`, `seg_samora_e`) or `ev-fender-bender` (`seg_nyerere_s`) is active, `findOptimalRoadPath` applies a `4.5×` penalty to disrupted segments and releases fixed corridor `viaNodeIds`, causing kombis to genuinely detour onto alternate connected Harare streets without ever stranding or breaking passenger conservation.

## 3. Transparent Reputation Breakdown & Save Schema V7
- Added `reputationBreakdown` telemetry (`overallScore`, `serviceReliabilityPct`, `fleetConditionAvgPct`, `staffMoraleAvgPct`, `infrastructureScore`, `marketShareAvgPct`) displayed inside `Market → Reputation`.
- Upgraded persistence to `SAVE_SCHEMA_VERSION = 7` (`SaveSnapshotV7`) migrating V1–V6 saves cleanly.
