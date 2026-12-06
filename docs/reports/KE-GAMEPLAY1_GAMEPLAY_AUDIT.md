# KE-GAMEPLAY1 — Complete Gameplay Audit (Phase 1)

- **Date:** 2026-12-06
- **Baseline Audited:** `main` at `3c85563` (`0.9.0-rc.10` runtime code frozen at `9e8b1b2`)
- **Audit Mode:** Direct source inspection across `src/game/{simulation,story,progression,driving,operations,events,persistence,ui}/`

---

## 1. Truthful System Inventory

| Subsystem | Source (`path:line`) | Status | Truthful Assessment |
| --- | --- | :---: | --- |
| **Opening Campaign Launch** | `src/game/ui/campaignLaunchModal.ts:1-315` | `Implemented` | Fast 30-second visual selection (`Rank Connections`, `Workshop Trained`, `Saved Capital`), company name, 3 save slots. Drops player straight into Day 1 with 1 H100 (`"First Light"`), 1 route (`Mbare–CBD`), and 1 crew. |
| **First-Shift Onboarding Strip** | `src/game/simulation/onboardingGuide.ts:14-230` | `Partially Implemented` | Pure-TS 5-step sequence (`enter_driving` → `board_passengers` → `follow_gps` → `deliver_passengers` → `return_manage`). Stops completely after 1 trip and is disconnected from story chapters, driving contracts, and progression unlocks. |
| **Story Campaign & Cast** | `src/game/story/characters.ts:8-101`, `chapters.ts:8-1637`, `storyEngine.ts:126-416` | `Partially Implemented` | Strong Zimbabwean foundation: 8 authentic Harare characters (`Mai Rudo`, `Tee Moyo`, `Chipo Dube`, `Big Sam`, `Kuda Chari`, `Tariro`, `Chairman Gondo`, `Inspector Makoni`) with ally perks at `50+` trust, 12 chapters, decisions, flags, and earned endings. **Gap:** Chapter objectives are passive aggregate counters (`22 journeys`, `Rep 42+`) buried inside the Story drawer; no sequential playable missions, no failure states, no direct link to active Driving Mode targets. |
| **Driving Contracts** | `src/game/driving/drivingSession.ts:53-100, 397-620` | `Partially Implemented` | 6–10 Harare contracts with constraints (`zeroDamageRequired`, `maxSpeedKmh`, `minPassengersOnboard`, `timeLimitSeconds`, `minConditionPct`) and daily cooldowns. **Gap:** Session-ephemeral (wiped when exiting Driving Mode), not persisted in `SaveSnapshotV12`, flat list (Day 1 player sees 22 km Chitungwiza alongside Mbare), no prerequisites, no optional bonus goals, no management-mode visibility or multi-step mission progression. |
| **Passenger & Navigation Loop** | `src/game/simulation/engine.ts:3822-4110`, `src/game/driving/drivingSession.ts:339-395`, `navigationGuidance.ts` | `Implemented` | Explicit `ActivePassengerTrip` origin/destination binding, wrong-stop refusal, origin seat top-up, Dijkstra turn-by-turn GPS, strict `verifyPassengerConservation().diff === 0`, authoritative fare ledger via `applyCashChange()`. |
| **Driving Physics & Enforcement** | `src/game/driving/vehiclePhysics.ts`, `speedEnforcement.ts` | `Implemented (FROZEN)` | Physical 58 kW H100 power/drag model (`RC10`), ZRP caution → citation speeding enforcement. **Must not be modified during `KE-GAMEPLAY1`.** |
| **Economy, Fleet, Routes, Staff, Compliance** | `src/game/simulation/engine.ts`, `economy/`, `routes/`, `vehicles/`, `employees/`, `compliance/` | `Implemented` | Authoritative cash ledger, loans/credit score, 5 corridors / 16 districts, 5 vehicle archetypes + garage upgrades, crew fatigue/morale, ZRP/VID roadblocks, USD/ZiG float, seasonal weather, HCOA politics, rival market share. |
| **Progression Tiers & Daily Ops** | `src/game/progression/progressionEngine.ts:45-323`, `operations/dailyChallengeEngine.ts:48-210` | `Partially Implemented` | 5 tiers (`Hustler` → `Transport Magnate`), 9 passive milestones, 2 rotating daily challenges. **Gap:** Evaluated passively in background; players can grind the easiest loop for cash without mastering driving/service/competition milestones; long-term empire ladder is hidden inside the Empire drawer. |
| **Unified Campaign Mission System** | *(none)* | **`Missing`** | No authoritative, persisted, multi-objective, failure-capable, prerequisite-gated campaign mission engine bridging Driving Mode, Management Mode, Story Cast, and Empire Progression. |

---

## 2. Answers to the 10 Audit Questions

1. **What does a new player currently experience?** A crisp 30-second launch modal → Day 1 Harare Central Rank with 1 H100 and a 5-step strip (`Take the wheel`). After completing 1 trip and returning to Management Mode, the strip disappears permanently.
2. **What is the actual gameplay loop?** Either watch the starter H100 auto-run Bay 1 in Management Mode, or enter Driving Mode to repeat an ad-hoc `Passenger Service: Mbare Musika` run and browse open tabs.
3. **What activities can players perform?** Drive 1:1 Harare streets, board/deliver commuters, pick isolated driving contracts, buy/upgrade kombis, license corridors, hire/assign crews, take loans, handle ZRP/VID/city events, and make chapter decisions.
4. **What systems exist but are disconnected?**
   - `onboardingGuide.ts` ≠ `storyEngine.ts` ≠ `drivingSession.ts` contracts ≠ `progressionEngine.ts` ≠ `dailyChallengeEngine.ts`.
   - Active driving contracts evaporate when returning to Management Mode (`HarareDrivingSession` is destroyed on exit).
   - Management goals (`22 journeys`, `Rep 42+`) never surface in Driving Mode; Driving Mode contracts never surface in Management Mode.
5. **What progression exists?** 5 entrepreneur tiers + 12 story chapters + 9 empire milestones + driving mastery XP — all passive counters rather than earned, mission-gated progression stages.
6. **What rewards exist?** Mostly raw cash + small reputation bumps; rewards rarely feel tied to unlocking the next operational capability or mission tier.
7. **What causes failure?** Driving contract constraint breaks fail only the ephemeral session contract (zero persistent stakes or structured recovery flow); company cash can drop low (mitigated by emergency bridge loan).
8. **What makes the game difficult?** Physical traffic/potholes/speed enforcement in driving and tight Day 1 cash/payroll/VID costs in management — but early gameplay lacks curated, escalating challenges that teach and test these mechanics in order.
9. **What makes the game repetitive?** After Trip 1, the player can repeat the same Mbare shuttle indefinitely or idle at 4× speed in Management Mode without an escalating sequence of distinct transport challenges.
10. **Which features are under-integrated?** The 8 Harare characters (great writing, rarely driving active objectives), the Workshop/Garage repair loop, rival competition against Kuda Chari, and the 6-stage journey from newcomer to transport empire.
