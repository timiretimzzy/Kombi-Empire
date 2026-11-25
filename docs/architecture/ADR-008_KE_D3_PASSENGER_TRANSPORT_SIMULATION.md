# ADR-008: Entity-Cohort Passenger Simulation, Bounded Congestion & 1-DC Instanced Commuter Crowds (KE-D3)

- **Date:** 2026-11-25
- **Status:** Accepted (KE-D3 Implementation)
- **Context:** `KE-D2` established the 25-node/32-segment Harare road graph and 5 commercial corridors, but passenger waiting queues remained raw numeric bay counters without destinations, waiting timers, abandonment, progressive boarding/alighting, return-leg boarding, dynamic congestion, or player fare elasticity. `KE-D3` must simulate real passenger entities and economic feedback deterministically while preserving `< 120` steady draw calls across Desktop Chrome, Desktop Firefox, and Mobile Chrome.

## Decisions
1. **Integer Passenger Cohorts (`1–4` pax) with Exact Partial Splitting:**
   - Represent commuters as stateful `PassengerCohort` entities carrying origin, destination, count, wait timer, patience, willingness-to-pay, locked fare, and lifecycle state (`waiting → boarding → onboard → alighting → completed | abandoned`).
   - Support partial cohort splitting when vehicle remaining seats `< cohort.count` and enforce the exact conservation invariant `totalGenerated === waiting + boarding + onboard + alighting + completed + abandoned` across every tick, reassignment, and save/reload.
2. **Mulberry32 Seeded PRNG + Fixed-Cadence Demand Generation (`2.0` sim min):**
   - Eliminate `Math.random()` from authoritative simulation; store `SeededRngState` in `PassengerSimulationState` and `SaveSnapshotV4` so identical seeds/inputs and save/reload cycles replay identically across `1×/2×/4×` speeds.
3. **Smoothed Corridor Fare Elasticity (`τ = 24` sim min, Clamped `[minFare, maxFare]`):**
   - Smooth perceived `effectiveFare` toward player `setFare` to prevent exploitative price-flickering while delivering clear corridor-specific demand & profitability tradeoffs.
4. **Deterministic Bounded Congestion Model (`[0.42..1.0]` Speed Multiplier):**
   - Compute per-segment and per-corridor congestion deterministically from active segment vehicle occupancy, time-of-day ambient arterial load, corridor `trafficFactor`, and CBD Rank saturation rather than random traffic events.
5. **1-Draw-Call Instanced Commuter Crowds (`PedestrianSystem3D`):**
   - Keep the existing 8 skeletal walkers + 6 live queue-driven skeletal rank-bay leads (`14` DC) and render up to 72 live waiting, suburban-terminal, boarding, and alighting commuters in **1 `THREE.InstancedMesh` (`+1` DC total)** using vertex-colored geometry + per-instance shirt tinting.
6. **Save Schema V4 with V1/V2/V3 Backward-Compatible Migration (`serializer.ts`):**
   - Persist `passengerState` and per-vehicle `manifest` cleanly in `SaveSnapshotV4`; automatically migrate legacy V1/V2/V3 saves by initializing deterministic queues and converting legacy `passengersOnBoard` counters into valid onboard cohorts.

## Consequences
- Zero DOM/Three.js imports in all pure simulation modules (`0` violations).
- Developed Rank L3 steady draw calls remain well within budget (`96` DC on Desktop Chrome & Firefox; `106` DC worst-case with active route overlay; `93` / `106` DC on Mobile Chrome).
- All 53 Vitest unit/integration tests and 12 active Playwright browser suites pass with `0` console/page errors.
