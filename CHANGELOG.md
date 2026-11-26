# Changelog

All notable changes to **Kombi Empire** are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added & Verified — Assignments KE-D21 through KE-D26 (Self-Hosted Accounts & Cloud Saves, Zimbabwean Compliance & Enforcement, Active Rival Competition, Harare Operating Chaos & Beta Release Candidate)
- **Self-Hosted Accounts, Auth & Multi-Device Cloud Saves (`KE-D21`):**
  - Built compact self-hosted Node.js + PostgreSQL API server (`server/`) with reproducible DDL migration (`server/migrations/001_initial_schema.sql`), Argon2id password hashing (`@node-rs/argon2`), HttpOnly/SameSite/Secure session cookies with `24h` rotation, session-bound CSRF headers, sliding-window rate limiting, configurable Nodemailer SMTP + dev outbox, unlimited device sessions, optimistic revision concurrency + active-writer session takeover, 10-revision recovery history, and Linux VPS deployment/backup scripts (`server/deploy/`, [24_LINUX_SELF_HOSTED_DEPLOYMENT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/24_LINUX_SELF_HOSTED_DEPLOYMENT.md)).
  - Added browser [cloudSyncClient.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/cloud/cloudSyncClient.ts) and game-native Harare Operator Passbook [accountModal.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/ui/accountModal.ts) with automatic guest-to-account migration, conflict resolution UI, and self-hosted Beta Feedback submission (`POST /api/feedback`).
- **Zimbabwean Compliance, Police & Enforcement (`KE-D22`):**
  - Implemented [complianceEngine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/compliance/complianceEngine.ts) tracking 7 vehicle compliance dimensions (VID Certificate of Fitness, ZINARA disc, PSV Passenger Insurance, Route Authority/Rank Disk, tyres, brakes, lights) and driver PSV/TSCZ DDC/medical credentials, with calibrated non-punishing roadside checks (`routine_pass` guaranteed for compliant vehicles/drivers; proportional warnings, fines, defect restrictions, VID impoundment, and driver detention for real violations).
- **Active Rival Operators & Route Competition (`KE-D23`):**
  - Upgraded [competitorEngine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/competitors/competitorEngine.ts) to 5 named fictional Harare operators with dynamic route invasions, active territory disputes, transparent market-share drivers, insolvency dynamics, and 6 tactical competitive actions in `Market → Rivals`.
- **Zimbabwean Operating Chaos, Seasonality, Roads, Fuel & USD/ZiG Reality (`KE-D24`):**
  - Implemented [zimbabweChaosEngine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/operations/zimbabweChaosEngine.ts) covering Harare seasonal demand cycles, corridor pothole/flooded road surfaces, refueling source choices, USD/ZiG conductor small-change float, and 9 balanced contextual Harare operating decisions surfaced in `Market → Harare`.
  - Upgraded persistence to **`SAVE_SCHEMA_VERSION = 11`** (`SaveSnapshotV11`) with lossless `V1..V10 → V11` migrations and grounded design in [22_ZIMBABWE_TRANSPORT_AUTHENTICITY_RESEARCH.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/22_ZIMBABWE_TRANSPORT_AUTHENTICITY_RESEARCH.md).
- **Beta Release Candidate Verification (`KE-D25` / `KE-D26`):**
  - Verified `npm run build` (`0` errors across frontend + `dist-server/`), **32 / 32 Vitest suites · 119 / 119 tests PASS**, **0 code leaks across all 41 pure-TS domain files**, clean static-preview `/api/auth/me` fallback (`0` browser console errors), and cross-browser Playwright verification across Chrome (`108` DC), Firefox (`108` DC), and Mobile Chrome (`95` DC) plus Phone ↔ Desktop cloud sync.
  - Published [KE-D21_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D21_SESSION_REPORT.md), [KE-D22_TO_D24_ZIMBABWE_GAMEPLAY_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D22_TO_D24_ZIMBABWE_GAMEPLAY_REPORT.md), and [KE-D25_D26_BETA_RELEASE_CANDIDATE_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D25_D26_BETA_RELEASE_CANDIDATE_REPORT.md).

### Added & Verified — Assignments KE-D13 through KE-D20 (Game-Feel Overhaul, Living Harare World, Kombi Dealership, Empire Facilities, Daily Ops, HCOA Politics, Playstyles & Release Candidate QA)
- **Game Experience & Visual Identity Overhaul (`KE-D13`):**
  - Published [docs/20_KE_D13_PRODUCT_AUDIT_AND_GAME_UX.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/20_KE_D13_PRODUCT_AUDIT_AND_GAME_UX.md), added zero-DC 3D-to-2D projected floating world popups (`src/game/ui/worldFeedbackOverlay.ts`), Harare Celebration Ribbons, topbar cash delta chips, unclipped 11-item desktop rail (`1280×720`), City Focus Mode (`[H]`), 1-click inspector Repair/Refuel, Story Objective `Go →` jumps, and `prefers-reduced-motion` support (`KE-D13_SESSION_REPORT.md`).
- **The Living Harare World (`KE-D14`):**
  - Added 2-DC GPU-instanced 14-car animated Zimbabwean left-hand ambient traffic (`src/game/rendering/three/animation/ambientTraffic3d.ts`) and 0-extra-DC statically batched district dressing across Mbare, Avondale, Seke, Warren Park, and CBD (`harareSliceBuilder.ts`), holding Developed Rank L3 + active route overlay + traffic at **`108` DC** on Chrome/Firefox and **`99` DC** on Mobile Chrome (`KE-D14_SESSION_REPORT.md`).
- **Kombi Dealership, Ownership & Garage (`KE-D15`):**
  - Added lifetime `VehicleOwnershipHistory` & ROI ledger (`revenue`, `fuel`, `repair`, `upgrades`, `netProfit`, `roiPercent`), custom fleet naming (`engine.renameVehicle()`), and a reputation-tiered Harare Kombi Dealership Showroom (`0`/`48`/`62` rep) with class badges and visual spec bars (`tests/unit/vehicleOwnership.test.ts`, `KE-D15_SESSION_REPORT.md`).
- **Empire Construction Expansion (`KE-D16`):**
  - Added 4 mechanically meaningful buildable facilities in `src/game/construction/catalog.ts` & `engine.ts`: **Depot Bulk Fuel Bowser** (`-14%/-24%` fuel), **Kombi Wash & Valet Bay** (`-10%/-16%` wear, `+1.2/+2.4` daily rep), **Driver & Conductor Rest Lounge** (`+4/+8` daily morale + fatigue relief), and **Regional Fleet Depot** (`+6` staging, `-30%` repair), plus live Empire Facility Bonuses strip in `Build` drawer (`KE-D16_SESSION_REPORT.md`).
- **Daily Operating Loop, HCOA Association Politics, Playstyle Mastery & Save Schema V10 (`KE-D17`–`KE-D19`):**
  - Added deterministic 2/day Operating Challenges & archived End-of-Day Operating Reviews (`src/game/operations/dailyChallengeEngine.ts`).
  - Added Harare Commuter Operators Association (`src/game/politics/associationEngine.ts`) with 3 membership tiers, standing `0..100`, rank fee discounts, and 3 cooldown-gated political actions (`Broker Fare Truce`, `Municipal Safety Audit`, `Crew Retention Pact`) surfaced under `Market → HCOA`.
  - Added 5 Playstyle Mastery Badges & active Story Philosophy Perks (`src/game/progression/playstylePerks.ts`) and upgraded persistence to **`SAVE_SCHEMA_VERSION = 10`** (`SaveSnapshotV10` with lossless `V1..V9 → V10` migration).
- **Release Candidate Verification (`KE-D20`):**
  - Verified `npm run build` (`0` errors), **28 / 28 Vitest suites · 105 / 105 tests PASS**, **0 static leaks / 0 `Math.random()` across all 39 domain files**, and **6 / 6 cross-browser Playwright RC & draw-call parity tests PASS** across Desktop Chrome (`108` DC), Desktop Firefox (`108` DC), and Mobile Chrome (`99` DC).
  - Published [KE-D17_TO_D19_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D17_TO_D19_SESSION_REPORT.md) and [KE-D20_RELEASE_CANDIDATE_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D20_RELEASE_CANDIDATE_REPORT.md).

### Added & Verified — Assignments KE-D10, KE-D11 & KE-D12 (Greater Harare Metropolitan World, Six-Month Story Engine, City-Scale Stress Testing & 5-Viewport QA)
- **Greater Harare Metropolitan World & 3-Tier Off-Screen Simulation (`KE-D10`):**
  - Expanded Harare into **16 geographically coherent districts** across **4 progressive expansion zones** (`src/game/world/metropolitanHarare.ts`) and **14 commuter corridors** (`src/game/routes/harareRoutes.ts`, preserving all 5 original Zone-1 route IDs).
  - Implemented the **3-tier off-screen highway transit state machine** (`local_3d | district_lod | offscreen_corridor`) in `engine.ts` and `harareThreeScene.ts` (`offscreen_corridor` culling + `MAX_VISIBLE_LOCAL_3D_KOMBIS = 5` LOD cap), allowing kombis on corridors `> 5 km` to physically exit and re-enter 3D Harare CBD with real highway fuel/wear/ETA and `diff === 0` passenger conservation.
  - Added the interactive **SVG Greater Harare Metropolitan Map** (`Routes → Metro Map`) with clickable district unlock charters and live moving kombi markers, plus upgraded **City-Scale Fleet Operations** (`All | 3D | Hwy | Alerts`) in `hud.ts`.
- **Six-Month Harare Story Engine, Cast & Save Schema V9 (`KE-D11`):**
  - Built pure-TS narrative domain (`src/game/story/{types,characters,chapters,storyEngine}.ts`) with **8 original Harare characters**, `-100..+100` persistent relationships, remembered decision notes, **6 monthly story chapters** bound to real simulation objectives, meaningful trade-off decisions, and **Track C story-driven district unlocks**.
  - Added non-blocking dismissible **Onboarding / Chapter Tracker Pill** (`#hud-story-pill`), dedicated **`Story` drawer (`Chapter | Cast | Chronicle`)**, and **Save Schema V9** (`V1..V8 → V9` lossless migration in `serializer.ts` & `storage.ts`).
- **City-Scale Scalability, Hot-Path Optimization & 5-Viewport Visual QA (`KE-D12`):**
  - Added `metropolitanScalability.test.ts` stress-testing **10, 25, 50, and 100 active kombis** simultaneously (`diff === 0` passenger conservation & ledger reconciliation, `~19 ms/tick` at 100 vehicles after O(V) `Map`-indexed crew optimization in `staffManager.ts` & `engine.ts`).
  - Fixed mobile/tablet `.save-toast` pointer-event interception (`style.css`), `purchaseNewVehicle()` metropolitan initialization (`garage.ts`), and responsive `360×800` / `820×1180` layout polish.
  - Verified **102 / 102 Vitest tests passing across 26 files**, **0 renderer/DOM leaks and 0 `Math.random()` across 36 domain files**, and cross-browser Playwright verification across Desktop Chrome, Desktop Firefox & Mobile Chrome (**`103 DC`** at 25 active kombis — strictly `< 120` DC) across all 5 viewports (`1280×720`, `1920×1080`, `820×1180`, `390×844`, `360×800`).
  - Published [KE-D10_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D10_SESSION_REPORT.md), [KE-D11_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D11_SESSION_REPORT.md), [KE-D12_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D12_SESSION_REPORT.md), and [MASTER_REVIEW_REPORT_KE_D9_TO_D12.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/MASTER_REVIEW_REPORT_KE_D9_TO_D12.md).

### Verified & Fixed — Assignment KE-D9 (Final QA, 6-Scenario Economic Audit & Cross-Browser Stabilization)
- **6-Scenario Economic Balance & Recovery Suite (`tests/integration/economicScenarios.test.ts`):**
  - Verified Conservative Starter, Aggressive Leveraged Expansion, Financial Distress & Emergency Bridge Recovery, Strong Active Management, Poor Management, and Crisis Recovery (`83/83` Vitest tests passing across `20/20` files; `0` simulation-independence leaks; `0` `Math.random()` calls).
- **Cross-Browser HUD Drawer Stability Fix (`src/game/ui/hud.ts`):**
  - Refactored `GameHud.renderDrawerIfNeeded()` from a monolithic shared dirty-key to minimal tab-scoped dirty-keys, eliminating mid-click DOM detaches under `4×` simulation speed across Firefox and Mobile Chrome (`12/12` KE-D4 & KE-D6 cross-browser verification passing).
- **Full Performance & Visual QA Sign-Off:**
  - Confirmed `< 120` WebGL steady draw calls across Desktop Chrome (`89`/`96`/`104` DC), Desktop Firefox (`87`/`96`/`105` DC), and Mobile Chrome (`87`/`77`/`92` DC), `0` horizontal overflow at `390×844` and `360×800`, and `KE-VD1` typography compliance.
  - Published [docs/reports/KE-D9_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D9_SESSION_REPORT.md) and [docs/reports/OVERNIGHT_AUTONOMOUS_DEVELOPMENT_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/OVERNIGHT_AUTONOMOUS_DEVELOPMENT_REPORT.md).

### Added — Assignment KE-D8 (Procedural Harare Audio Soundscape & Responsive Polish)
- **Zero-Asset Web Audio Engine (`src/game/audio/harareAudio.ts`):**
  - Added pure procedural Web Audio API sound effects (UI clicks, fare coins, dual-tone kombi dispatch horn, construction mallet, alert chime, and marimba-inspired milestone triad) with zero external audio assets and safe headless fallback.
  - Added persistent topbar audio mute toggle (`data-testid="btn-toggle-audio"`) and responsive desktop/mobile dispatch rail polish.
  - Added `tests/unit/audioEngine.test.ts` and published [docs/reports/KE-D8_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D8_SESSION_REPORT.md).

### Added — Assignment KE-D7 (Progression, 5 Entrepreneurial Tiers, Unlocks & Save Schema V8)
- **Entrepreneurial Progression (`src/game/progression/progressionEngine.ts`, `engine.ts`):**
  - Implemented 5 Entrepreneurial Tiers (`Hustler`, `The Operator`, `Fleet Boss`, `Harare Baron`, `Transport Magnate`) with real credit-limit scaling (`+5%` to `+30%`) and tier grants, plus 7 playable Harare Empire Milestones reconciled through `FinanceLedgerState` (`progression_reward`).
- **Save Schema V8 & `Empire` Drawer (`serializer.ts`, `storage.ts`, `hud.ts`, `style.css`):**
  - Upgraded persistence to `SAVE_SCHEMA_VERSION = 8` (`SaveSnapshotV8`) with seamless V1–V7 → V8 migrations and added the `Empire` navigation tab and progression roadmap drawer.
- **Verification & Documentation:**
  - Added `tests/unit/progression.test.ts`, extended `serialization.test.ts` (**76/76 Vitest tests passing across 18 files**), and added `tests/browser/ke_d7_progression.spec.ts` (desktop + mobile `360×800`, `< 120` DC, screenshots in `docs/reports/screenshots/ke-d7/`).
  - Published [docs/KE-D7_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D7_IMPLEMENTATION.md), [ADR-012](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-012_KE_D7_PROGRESSION_SYSTEM.md), and [docs/reports/KE-D7_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D7_SESSION_REPORT.md).

### Added — Assignment KE-D6 (AI Competitors, Harare Random Events, Road Rerouting & Reputation)
- **3 Deterministic AI Competitors (`src/game/competitors/competitorEngine.ts`):**
  - Activated `Mbare Kings Transport` (volume), `ZimDollar Express` (discount), and `Jacaranda Executive Shuttles` (premium) with per-corridor market share, daily strategic adaptation, and real competitive demand pressure (`0.78×–1.20×`) feeding directly into `passengerSystem.ts`.
- **10 Interactive Harare Events & Real Road-Graph Rerouting (`src/game/events/eventEngine.ts`, `pathfinding.ts`, `harareRoutes.ts`):**
  - Implemented all 10 `KE01_EVENT_CATALOG` events with deterministic cooldowns, active modifiers (fuel, demand, traffic speed, boarding), and clickable player response choices.
  - Added weighted road-disruption detouring (`4.5×` segment penalty) so kombis reroute onto alternate connected Harare streets during roadworks or scrapes without stranding.
- **Transparent Reputation Breakdown, `Market` Drawer & Save Schema V7 (`hud.ts`, `serializer.ts`, `storage.ts`):**
  - Added `Market` nav tab (`Rivals | Events | Reputation`) with live unanswered-event badge and upgraded persistence to `SAVE_SCHEMA_VERSION = 7` with V1–V6 → V7 migrations.
- **Verification & Documentation:**
  - Added `tests/unit/competitorsAndEvents.test.ts`, extended `serialization.test.ts` (**73/73 Vitest tests passing across 17 files**), and added `tests/browser/ke_d6_market_events.spec.ts` (desktop + mobile `390×844` & `360×800`, `< 120` DC, screenshots in `docs/reports/screenshots/ke-d6/`).
  - Published [docs/KE-D6_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D6_IMPLEMENTATION.md), [ADR-011](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-011_KE_D6_COMPETITORS_EVENTS.md), and [docs/reports/KE-D6_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D6_SESSION_REPORT.md).

### Added — Assignment KE-D5 (Financial Management, Authoritative Ledger, Loans & Multi-Slot Saves)
- **Authoritative Transaction Ledger & Daily P&L History (`src/game/economy/ledger.ts`, `engine.ts`):**
  - Routed every cash inflow/outflow through `SimulationEngine.applyCashChange()`, enforcing exact accounting reconciliation (`openingCash + lifetimeInflow - lifetimeOutflow === cash`, `diff === 0`) and archiving structured 30-day P&L statements.
- **Loans, Credit Score & Anti-Softlock Bridge (`src/game/economy/loans.ts`):**
  - Implemented 4 Harare credit facilities (Working Capital Note, Fleet Expansion Facility, Terminal Growth Bond, Emergency Continuity Bridge unlocked below `US$500`), dynamic credit limits, credit score (`300..850`), daily installment deductions, missed-payment handling, and early payoff discounts.
- **Save Schema V6 & Multi-Slot Save/Load (`serializer.ts`, `storage.ts`, `hud.ts`, `main.ts`):**
  - Upgraded to `SAVE_SCHEMA_VERSION = 6` (`SaveSnapshotV6`) with V1–V5 → V6 migrations and added 4-slot Save/Load/Clear management (`autosave`, `slot-1..3`) inside the upgraded `P&L | Ledger | Loans | Saves` Finance drawer.
- **Verification & Documentation:**
  - Added `tests/unit/financeLedgerAndLoans.test.ts`, `tests/integration/financeOperations.test.ts`, extended `serialization.test.ts` (**69/69 Vitest tests passing across 16 files**), and added `tests/browser/ke_d5_finance.spec.ts` (desktop + mobile `390×844` & `360×800`, `< 120` DC, screenshots in `docs/reports/screenshots/ke-d5/`).
  - Published [docs/KE-D5_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D5_IMPLEMENTATION.md), [ADR-010](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-010_KE_D5_FINANCE_LOANS_SAVES.md), and [docs/reports/KE-D5_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D5_SESSION_REPORT.md).

### Added — Assignment KE-D4 (Staff Recruitment, Shifts, Fatigue, Payroll & Incidents)
- **Deterministic Staff Simulation (`src/game/employees/types.ts`, `roster.ts`, `staffManager.ts`):**
  - Expanded staff roles (`driver`, `conductor`, `mechanic`), 12 traits, 4 shift windows (`morning`, `afternoon`, `full_day`, `night` with midnight wrap), fatigue accumulation/recovery, overtime accrual past `8.5h/day`, and `SeededRng` candidate pool generation.
  - Wired real operational crew effects (`computeVehicleCrewEffects`) into `SimulationEngine`: driver skill/traits/fatigue govern transit speed, fuel burn, and wear (missing/suspended drivers hold departures cleanly); conductors govern boarding speed and fare collection efficiency; depot mechanics reduce fleet wear and discount repair costs.
  - Added condition-driven staff incidents (burnout alerts, reckless driving complaints, wage disputes) with player-selectable resolutions affecting cash, morale, fatigue, wages, and reputation.
  - Integrated full company payroll settlement (base wages + overtime) and daily candidate pool refresh into `settleOperatingDay()`.
- **Save Schema V5 & `KE-VD1` Staff Interface (`serializer.ts`, `storage.ts`, `hud.ts`, `main.ts`, `style.css`):**
  - Upgraded persistence to `SAVE_SCHEMA_VERSION = 5` (`SaveSnapshotV5`) with seamless V1/V2/V3/V4 → V5 migrations.
  - Added `Staff` navigation tab with live open-incident alert badge, 3-tab drawer (`Roster`, `Recruit`, `Incidents`), payroll summary strip, live crew telemetry in Vehicle Inspector, and horizontally scrollable mobile nav rail (`390×844` and `360×800`, zero overflow).
- **Verification & Documentation:**
  - Added `tests/unit/staffManagement.test.ts`, `tests/integration/staffOperations.test.ts`, extended `serialization.test.ts` (**64/64 Vitest tests passing across 14 files**), and added `tests/browser/ke_d4_staff.spec.ts` (desktop + mobile `390×844` & `360×800`, `< 120` draw calls, fresh screenshots in `docs/reports/screenshots/ke-d4/`).
  - Published [docs/KE-D4_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D4_IMPLEMENTATION.md), [ADR-009](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-009_KE_D4_STAFF_SYSTEM.md), and [docs/reports/KE-D4_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D4_SESSION_REPORT.md).

### Added — Assignment KE-D3 (Passenger Demand, Rank Queues & Transport Simulation)
- **Deterministic Seeded Demand & Centralized Balancing Config (`src/game/simulation/prng.ts`, `src/game/simulation/transportConfig.ts`):**
  - Replaced uncontrolled random/counter stubs with a serializable `Mulberry32` seeded PRNG (`SeededRng`) and centralized corridor-specific demand profiles for all 5 Harare corridors (`mbare-cbd`, `glen-view-cbd`, `chitungwiza-cbd`, `warren-park-cbd`, `avondale-cbd`) featuring distinct morning inbound / evening outbound / midday / night curves, fare elasticity exponents, patience thresholds, cohort size weights, and willingness-to-pay ceilings.
- **Entity-Based Passenger Cohorts, 10 Directional Queues, Progressive Boarding/Alighting & Exact Conservation (`src/game/simulation/passengerSystem.ts`, `src/game/simulation/engine.ts`):**
  - Implemented `PassengerCohort` entities (`waiting → boarding → onboard → alighting → completed | abandoned`) across all 10 directional station queues (5 CBD outbound queues + 5 suburban return queues), FIFO ordering with exact partial cohort splitting, strict destination compatibility, patience-based abandonment tracking, progressive time-based boarding & alighting transfers, return-leg boarding at suburban terminals, and per-vehicle `VehiclePassengerManifest` enforcing `0 <= onboard <= capacity` and `verifyPassengerConservation()` (`diff === 0`).
- **Single-Charge Fare Revenue Attribution & Smoothed Fare Elasticity (`passengerSystem.ts`, `engine.ts`, `routeManager.ts`):**
  - Locked each boarding cohort's fare and credited fare revenue (`fareLockedPerPax * vehicleRevenueMultiplier`) exactly once upon alighting completion to vehicle, route, daily revenue, lifetime revenue, and company cash.
  - Added player-controlled corridor fare adjustments (`setRouteFare` / `adjustRouteFareByStep`, clamped to `[minFare, maxFare]` in `$0.25` steps) with smooth exponential elasticity response (`τ = 24` sim min).
- **Deterministic Road-Network Congestion (`src/game/simulation/congestion.ts`):**
  - Implemented bounded per-segment and per-corridor congestion (`[0..1]` index → `[0.42..1.0]` speed multiplier) driven by active segment occupancy, peak-hour ambient Harare arterial load, corridor `trafficFactor`, and CBD Rank saturation — visibly affecting travel times, turnarounds, waits, and profitability.
- **1-Draw-Call Instanced 3D Commuter Crowds & `KE-VD1` Transport UI (`pedestrianSystem3d.ts`, `hud.ts`, `main.ts`, `style.css`):**
  - Connected the 6 skeletal rank-bay commuters directly to live bay queues/boarding and added a single `1`-draw-call `THREE.InstancedMesh` rendering up to 72 live waiting, suburban-terminal, boarding, and alighting commuters (`96` steady DC Developed Rank L3, `106` steady DC worst-case with active route overlay across Desktop Chrome & Firefox; `93` / `106` DC Mobile Chrome — strictly `< 120` DC).
  - Extended Routes Drawer, Route Inspector (interactive fare controls, elasticity indicator, demand rate, directional queues, congestion & travel time), Vehicle Inspector (manifest destination breakdown, `+boarding`/`-alighting` pills, leg fare, left-behind count), Rank Inspector (destination-specific bay breakdown, avg/max wait, abandonment & rank load), and Daily Operating Ledger with full `390×844` mobile support.
- **Save Schema V4 & Backward-Compatible Migrations (`src/game/persistence/serializer.ts`, `storage.ts`):**
  - Upgraded persistence to `SAVE_SCHEMA_VERSION = 4` (`SaveSnapshotV4`) persisting `passengerState` (PRNG state, all 10 queues/cohorts, pricing, accounting), vehicle `manifest`s, and route revenue/served/abandoned counters, with seamless non-destructive V1→V4, V2→V4, and V3→V4 migrations.
- **Verification & Documentation:**
  - Added `tests/unit/passengerDemandAndQueues.test.ts` (5 suites), `tests/integration/passengerTransportLoop.test.ts` (4 end-to-end suites), extended `serialization.test.ts` (**53/53 Vitest tests passing across 12 files**), and added `tests/browser/ke_d3_transport.spec.ts` (**12/12 active Playwright suites passing** across Chrome, Firefox & Mobile Chrome, 11 fresh live-simulation screenshots in `docs/reports/screenshots/ke-d3/`).
  - Published [docs/KE-D3_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D3_IMPLEMENTATION.md), [ADR-008](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-008_KE_D3_PASSENGER_TRANSPORT_SIMULATION.md), updated `docs/08_ARCHITECTURE_DECISIONS.md` & `docs/09_ROADMAP.md`, and published [docs/reports/KE-D3_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D3_SESSION_REPORT.md).

### Fixed & Optimized — Assignment KE-D2 Project Manager Review Closure (Draw-Call Budget & Cross-Browser Parity)
- **Root-Cause Diagnosis & Cross-Browser Parity (`tests/browser/prototype.spec.ts`, `tests/browser/perf_drawcalls.spec.ts`, `harareThreeScene.ts`):**
  - Proven that the prior `131` (Chrome) vs `110` (Firefox) draw-call difference was caused by test-path asymmetry in `prototype.spec.ts` (Chromium built Rank L3 + 4 operational structures + 6 kombi upgrades while Firefox/Mobile ran Rank L2 + 1 uncompleted kiosk), combined with unbatched per-structure meshes (`26` DC for Rank L3 + 4 structures) and per-slot kombi meshes (`53` DC for 3 kombis). Under identical Developed Rank L3 + active route overlay state, Chrome and Firefox were identically `143` steady DC (`209` shadow-pass DC) prior to optimization.
- **Legitimate Zero-Visual-Loss Rendering Optimizations (ADR-007):**
  - **Unified Infrastructure Batching (`constructionRenderer3d.ts`, `staticEnvironmentBatcher.ts`, `raycastSelector.ts`, `harareThreeScene.ts`):** Batched Central Rank (`L1/L2/L3`) and all player structures into a single static material-batched group (`PlayerInfrastructureBatched3D`, cutting `26` → `14` meshes and `25` → `13` shadow casters), added untextured translucent glass bucketing, added clean GPU geometry disposal on rebuild, and preserved exact distance-sorted click selection via transformed 3D `Box3` hit volumes.
  - **Per-Configuration Kombi Consolidation (`modularKombiAssembler.ts`):** Consolidated clearcoat primary + stripe paint, matte trim + interior seats, and rigid roof rack / front bumper guard attachments + self-lit DRL/LED accents into unified per-config meshes (`53` → `33` meshes across 3 kombis, `11` DC per kombi even with expedition rack & bullbar), with zero visual degradation to the frozen V1 3D vehicles and full per-assembly geometry disposal.
  - **Unified Route Overlay Chevrons (`routeOverlay3d.ts`):** Merged outbound and return directional chevrons into a single `InstancedMesh` (`8` → `7` DC).
- **Live WebGL Telemetry & Hard Automated Budget Enforcement (`hud.ts`, `main.ts`, `style.css`, `perf_drawcalls.spec.ts`, `prototype.spec.ts`, `ke_d2_routes.spec.ts`):**
  - Added read-only `HarareThreeScene.getRenderDiagnostics()` and a toggleable `KE-VD1` WebGL Performance Telemetry overlay (`#hud-perf-overlay`).
  - Aligned Desktop Chrome, Desktop Firefox, and Mobile Chrome to build and assert the identical Developed Rank L3 + 4 operational structures + 6 upgrades state (`< 120` draw calls enforced via hard Playwright assertions):
    - **Desktop Chrome & Firefox (100% parity):** Initial **`88` DC**, Developed Rank L3 **`95` DC** (down from `131`, `-36 DC`), Developed Rank L3 + Active Route Overlay **`105` DC** (down from `143`, `-38 DC`).
    - **Mobile Chrome (`390×844`):** Initial **`79–86` DC**, Developed Rank L3 **`82` DC**, Developed Rank L3 + Active Route Overlay **`96` DC**.
  - Re-captured and visually verified all fresh `KE-D2` screenshots (14 shots including `09b_dispatch_state.png` and `13_developed_rank_l3_perf_verified.png`) with `10/10` active Playwright suites and `43/43` Vitest tests passing.

### Added — Assignment KE-D2 (Road Network & Route Management — "The Roads of Harare")
- **Interconnected Harare Road Graph (`src/game/routes/roadGraph.ts`):**
  - Replaced isolated hardcoded route loops with a unified, validated 25-node / 32-segment bidirectional road graph (`HARARE_ROAD_GRAPH`) linking the CBD Central Rank interchange to all 5 Harare corridors (**Mbare–CBD**, **Glen View–CBD**, **Chitungwiza–CBD**, **Warren Park–CBD**, **Avondale–CBD**) across 14 named intersections and distinct major/minor road classes.
- **Deterministic Road Pathfinding & Bidirectional Movement (`src/game/routes/pathfinding.ts`, `src/game/routes/harareRoutes.ts`, `src/game/simulation/engine.ts`):**
  - Implemented zero-GC preallocated typed-array BFS (`findShortestNodePathBFS`) and weighted multi-leg Dijkstra (`findOptimalRoadPath`) with Zimbabwean left-hand-traffic lane separation, 3-point intersection corner fillets, automatic intersection deceleration (`0.65×`), destination terminal turnaround dwell (`alighting`), and deterministic reverse return legs back to CBD.
- **Commercial Route Acquisition, Fleet Assignment & Dispatch (`src/game/routes/routeManager.ts`, `engine.ts`):**
  - Added authoritative per-route ownership (`RouteRuntimeState`), defensible corridor acquisition pricing (`US$1,200–US$2,800`, with Warren Park & Chitungwiza initially available to acquire), affordability & duplicate checks, fleet-to-route assignment rules (blocking unowned routes and maintenance vehicles), explicit vehicle dispatch, and live route coverage & fleet capacity summaries.
- **Extended 3D Harare Road Network & Toggleable Corridor Overlay (`harareMap.ts`, `groundBuilder.ts`, `harareSliceBuilder.ts`, `routeOverlay3d.ts`):**
  - Rendered connected asphalt roadways, narrower concrete-curbed minor streets, intersection stop lines, zebra crossings, 5 district terminal stop bays, and distinct surroundings for all 5 corridors within the `< 120` draw-call budget (**`107`** DC Desktop Chrome/Firefox, **`93`** DC Mobile Chrome).
  - Built `RouteOverlay3D` displaying toggleable outbound & return directional ribbons, instanced chevrons, and pulsing Origin/Destination terminal beacons.
- **`KE-VD1` Routes Management Interface & Save Schema V3 (`hud.ts`, `garageModal.ts`, `style.css`, `serializer.ts`):**
  - Built Warm Ivory Routes drawer (5 corridors, coverage summary, overlay toggle) and Contextual Route Inspector (road connections, commercial specs, route acquisition CTA, assigned kombis, reassignment & dispatch controls) with full mobile (`390×844`) support.
  - Upgraded persistence to `SAVE_SCHEMA_VERSION = 3` (`SaveSnapshotV3`) retaining acquired routes and directional vehicle route state while seamlessly migrating legacy V1 & V2 saves.
- **Verification & Documentation:**
  - Added `tests/unit/roadNetworkAndRoutes.test.ts` (8 tests), `tests/integration/routeOperations.test.ts` (1 end-to-end test), extended `serialization.test.ts` (**43/43 Vitest tests passing**), and added `tests/browser/ke_d2_routes.spec.ts` (**6/6 active Playwright suites passing**, 12-shot visual review package).
  - Added [docs/16_ROAD_NETWORK_AND_ROUTE_MANAGEMENT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/16_ROAD_NETWORK_AND_ROUTE_MANAGEMENT.md), ADR-006, and [docs/reports/KE-D2_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D2_SESSION_REPORT.md).

### Added & Refactored — Directive KE-VD1 (Global Visual Identity & UI Design System)
- **Self-Hosted Typography (`public/fonts/`, `src/styles/fonts.css`):**
  - Bundled verified SIL OFL 1.1 WOFF2 files for **Barlow Condensed** (`600/700/800`), **Inter** (`400–700` variable), and **IBM Plex Mono** (`400/500/600/700`) with zero external runtime CDN dependencies and zero new npm dependencies.
- **Centralized Design Tokens & Reusable Game UI Primitives (`src/styles/tokens.css`, `src/styles/components.css`):**
  - Replaced dark-navy/orange SaaS dashboard styling with the controlled Harare palette (**Asphalt Charcoal** `#252B30`, **Warm Ivory** `#F1E8D7`, **Transport Amber** `#E9A13B`, **Terracotta** `#A95637`, **Kombi Green** `#579B4B`, **Road Concrete** `#B9B3A7`), semantic light/dark surface tokens, `4px` spacing grid, tactile beveled buttons, mechanical gauges, and minimum desktop type sizes (`26–28px` titles, `22px` panel headings, `20–22px` financial KPIs, `14px` body, `12px` metadata floor).
- **Applied Across Main HUD, Navigation, Garage & Management Panels (`src/style.css`, `src/game/ui/hud.ts`, `src/game/ui/garageModal.ts`, `src/game/ui/icons.ts`):**
  - Top status bar rebuilt as a Harare transport fascia with Terracotta brand pennant, concrete-divided tabular KPIs (`US$` cash pulse), and tactile Transport Amber `GARAGE` button.
  - Left navigation rail upgraded with custom weighted transport iconography and Warm Ivory active folder tab connecting into Warm Ivory (`#F1E8D7`) management sheets (Fleet, Construction, Routes, Daily Operating Ledger with intraday revenue/fuel bar chart, and Vehicle/Rank/Structure inspectors).
  - Garage & Dealership transformed into a two-tone Asphalt Charcoal 3D showroom + Warm Ivory workshop order sheet with live Kombi Green upgrade/acquisition confirmation banners and Warm Ivory dealership spec brochures.
  - Deliberate responsive mobile layout (`390×844`): 2-row non-clipping top bar, bottom-docked 7-tab dispatch nav, `44vh` bottom inspector sheet preserving 3D city visibility, and clean stacked mobile Garage.
- **Visual QA Regression Suite & Documentation:**
  - Added [tests/browser/ke_vd1_ui_qa.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_vd1_ui_qa.spec.ts) enforcing loaded font families, minimum computed font sizes, and desktop/mobile overflow checks alongside 9 Before + 9 After browser screenshots.
  - Created [docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md), updated `docs/06_ASSET_REGISTER.md` & `AGENTS.md`, and published [docs/reports/KE-VD1_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-VD1_SESSION_REPORT.md).

### Refined — Assignment KE-D1-VR (Hero Vehicle Visual Refinement)
- **Full Sculpted Re-authoring of All 3 Toyota HiAce Generations in Blender 4.2.16 LTS (`build_kombis_modular.py`):**
  - Replaced blocky low-poly shells with Catmull-Clark subdivided automotive bodies featuring compound tumblehome curvature, boolean-carved semicircular wheel wells with inner arch liners & sculpted eyebrow lips, recessed flush windshields & side windows with rubber gaskets/mullions, detailed visible RHD interiors (multi-tier dashboard, 3-spoke steering wheel, gear shifter, door trim cards, sculpted seats with twin chrome headrest posts), and properly oriented front & rear `AEK 4821` registration plates.
  - `hiace_old_h100.glb` (`10,362` tris, `593.6 KB`): bulbous cab-over H100 High-Roof with chrome slatted grille, square halogens + wrap-around amber corners, deep black bumper, twin roof brow lamps, twin upper skylights, vertical B-pillar vent, and 2 large rounded side windows.
  - `hiace_standard_h200.glb` (`10,943` tris, `622.5 KB`): long-wheelbase `5.32 m` H200 Siyaya with stepped nose, 2-bar chrome grille, tall crystal headlights, stepped cab door glass, swept leading passenger glass across 4 sliding bays, stainless side step rail, chrome mirrors, and realistic metallic-satin lime paint (`#5DA62A`).
  - `hiace_newer_quantum.glb` (`12,070` tris, `710.5 KB`): true semi-bonnet modern Quantum (`5.26 m L × 1.92 m W × 2.02 m H`) with forward front axle, swept angular LED DRL headlights, two-tier chrome wing bar + wide gloss-black trapezoid grille, tall vertical fog/DRL cheek bezels, 3-pane executive glasshouse, roof antenna, and rear roof spoiler with red third brake light.
- **Revolved 32-Segment Automotive Wheels & Accessory Refinement:**
  - Re-authored `wheel_steel.glb` (`2,084` tris), `wheel_alloy.glb` (`2,484` tris, deep-dish chrome + whitewall ring), and `wheel_premium.glb` (`2,412` tris, 10-spoke bi-tone machined executive alloy + ventilated brake disc & caliper) with contoured bulging sidewalls, tread grooves, concave rim dishes, hubs, and lug nuts.
- **Automotive PBR Shading, Studio IBL & Wheel Instancing (`modularKombiAssembler.ts`, `vehicleInspector3d.ts`, `harareThreeScene.ts`):**
  - Upgraded body paint (`Kombi_PrimaryPaint`, `Kombi_StripePaint`) and cabin glass (`Kombi_Glass`) to `MeshPhysicalMaterial` with automotive clearcoat & studio/city `RoomEnvironment` PMREM reflections, and separated static/component meshes into Matte Rubber vs Gleaming Chrome (`metalness: 0.96`) vs true Emissive buckets (fixing glTF default `emissiveIntensity = 1` on black-emissive materials).
  - Mounted all 4 wheels per kombi via `THREE.InstancedMesh` (2 draw calls total per kombi instead of 8), maintaining **103 draw calls** on Desktop Chrome & Firefox and **87 draw calls** on Mobile Viewport Chrome (well below the `< 120` performance budget).
  - Extended 3D Inspection Studio camera presets to 6 angles (`Front | Front 3/4 | Side | Rear 3/4 | Rear | Interior`, Perspective + Orthographic) and added a 3-van side-by-side comparison showcase mode without redesigning the Garage UI.
- **Visual Verification & Session Report:**
  - Added Blender Cycles 3-generation comparison harness (`render_ke_d1_vr_previews.py` → 4 source comparison renders) and Playwright live-WebGL evidence capture (`tests/browser/ke_d1_vr_vehicles.spec.ts` → 22 browser screenshots across all 6 views × 3 generations + comparison sheets + city close-up), documented in `docs/reports/KE-D1-VR_SESSION_REPORT.md`.

### Added & Optimized — Assignment KE-D1 (Modular Vehicles, 3D Inspection, World Construction & Draw-Call Optimization)
- **Three Distinct Blender-Modeled Toyota HiAce Generations (`build_kombis_modular.py`):**
  - `hiace_old_h100.glb` (1998 H100 High-Roof — flat nose, matte bumper, amber corners, domed roof + twin brow lamps).
  - `hiace_standard_h200.glb` (2007 H200 Siyaya — chrome twin-bar grille, tall clear headlights, stepped cab door window, chrome mirrors, side step rails).
  - `hiace_newer_quantum.glb` (2018+ H200 Facelift Quantum — sweeping facelift grille, angular LED DRL headlights, gloss-black lower air dam, arch flares, rear aero spoiler, executive seats).
- **Modular Vehicle Customization & Garage System (`src/game/vehicles/components.ts`, `garage.ts`, `modularKombiAssembler.ts`):**
  - 27 data-driven upgrades across 9 slots (`engine`, `suspension`, `wheels`, `front_bumper`, `headlights`, `roof`, `interior`, `windows`, `sound`) + 6 `PAINT_LIVERY_PRESETS`, compatibility checks, free owned-part re-equip, derived stat recalculation, buy/sell dealership, refuel, and repair with `-25%`/`-40%` Maintenance Workshop discount.
  - 7 swappable 3D attachment `.glb` assets (`wheel_steel`, `wheel_alloy`, `wheel_premium`, `roof_rack`, `roof_expedition`, `bumper_nudge`, `bumper_guard`) dynamically mounted in BOTH the Harare city scene and the interactive **3D Vehicle Inspection Studio** (`vehicleInspector3d.ts` & `garageModal.ts` with 360° orbit, zoom, 5 camera angle presets, and Stock vs Upgraded comparison).
- **World Construction & Central Rank Visual Progression (`src/game/construction/`, `constructionRenderer3d.ts`):**
  - 7 player-buildable Harare structures (`passenger_shelter`, `maintenance_workshop`, `commuter_kiosk`, `dispatch_office`, `security_gate`, `parking_bay`, `jacaranda_planter`) with 3D translucent valid/invalid placement ghost, `0°/90°/180°/270°` rotation, collision validation, active `construction_site.glb` → operational model transition, level upgrades, and salvage demolition.
  - Physical **Central Rank Progression (Level 1 → Level 2 → Level 3)** dynamically swapping `rank_lvl1_basic.glb` → `harare_central_rank.glb` → `rank_lvl3_terminal.glb` (white tensile wing canopies + 2-story Terminal Administration Building) with matching queue capacity (42 → 72 → 108) and boarding speed boosts (1.00× → 1.35× → 1.75×).
  - Refined `prop_jacaranda_tree.glb` with 18 finer dappled blossom sprays replacing oversized spheres.
- **Performance Optimization (`556` → `104` Draw Calls, `-81.3%`):**
  - Added `staticEnvironmentBatcher.ts` (vertex-colored PBR & per-texture mesh merging for static buildings, props, ranks, and structures), instanced ground markings in `groundBuilder.ts`, cached batched modular kombi templates in `modularKombiAssembler.ts`, and 1-draw-call merged vertex-colored `SkinnedMesh` pedestrians in `pedestrianSystem3d.ts`.
- **Persistence & Testing:**
  - Upgraded to `SAVE_SCHEMA_VERSION = 2` (`SaveSnapshotV2`) with backward-compatible **V1 → V2 schema migration**.
  - Added `vehicleCustomization.test.ts`, `constructionAndRank.test.ts`, and extended `serialization.test.ts` (**33/33 Vitest tests passing**) plus full cross-browser Playwright verification across Desktop Chrome, Desktop Firefox, and Mobile Viewport Chrome with 12-shot KE-D1 visual review package (`docs/reports/KE-D1_SESSION_REPORT.md`).
- **Documentation:** Created `docs/12_VEHICLE_CUSTOMIZATION.md`, `docs/13_WORLD_CONSTRUCTION_SYSTEM.md`, `docs/14_STRUCTURE_CATALOG.md`, and updated `docs/03`, `05`, `06`, `09`, `10`, `11`, and `AGENTS.md`.

### Changed — Assignment KE-D0-VR Gate A (Visual Recovery & Stylized 3D Art Pipeline)
- **ADR-005:** Replaced the programmatic HTML5 2D Canvas renderer with an asset-based **Blender 4.2 LTS → glTF 2.0 (`.glb`) → Three.js (`0.187.0`)** stylized 3D WebGL presentation layer while keeping 100% of pure TypeScript simulation modules (`clock`, `vehicles`, `routes`, `passengers`, `economy`, `employees`, `persistence`) untouched and rendering-independent.
- Established reproducible Blender 4.2 LTS asset-production pipeline (`assets/source/blender/scripts/`) generating editable `.blend` source files, 21 authored PNG PBR/signage textures, and 13 game-ready `.glb` 3D models:
  - Hero **Toyota HiAce Kombi** (`kombi_hiace.glb`) with modeled body, sloped nose, chrome grille, bumpers, 4 beveled wheels & 5-spoke rims, wing mirrors, visible interior dashboard/steering wheel/commuter seats, roof luggage rack + spare tyre, Zimbabwean registration plates, destination board, and material-driven paint/stripe customization slots.
  - Landmark **Harare Central Commuter Rank** (`harare_central_rank.glb`) with raised concrete boarding deck, safety-yellow curb, steel H-beam columns & roof trusses, corrugated terracotta canopy, overhead gantry & bay signage, steel queue barriers, brick Rank Marshal Office with AC unit, slat benches, and waste bins.
  - 3 visually distinct Harare commercial buildings (`bldg_zambezi_house.glb`, `bldg_chinhoyi_hardware.glb`, `bldg_sunrise_bakery.glb`) featuring recessed framed windows, sun-breakers, balconies, corrugated & striped awnings, roll-up shutters, exterior AC units, drainpipes, rooftop water tank/chimney, and painted Harare signage.
  - 7 distinct environmental props (`prop_jacaranda_tree`, `prop_acacia_tree`, `prop_market_stall` with 3D produce crates & plastic stools, `prop_vendor_umbrella`, `prop_street_lamp`, `prop_billboard_harare`, `prop_road_sign`).
  - Rigged & animated 3D commuter character (`char_commuter_rigged.glb`) with hierarchical armature and `Walk` + `Idle` animation clips driven by `THREE.AnimationMixer` with varied Zimbabwean clothing/skin palettes.
- Implemented Three.js orthographic isometric camera (pan, zoom to 4.2x close-up, Q/E & right-drag orbit rotation, vehicle follow), dynamic Harare daytime/evening lighting with PCFSoftShadowMap and dusk streetlamp pools, 3D Raycaster picking, and animated 3D route ribbons.
- Added `docs/10_3D_ART_PIPELINE.md`, `docs/11_VISUAL_ASSET_SPECIFICATION.md`, and the Gate A 9-shot Visual Review Package (`docs/reports/KE-D0-VR_SESSION_REPORT.md`).

### Added — Assignment KE-D0 (Engineering Foundation)
- Established full project documentation suite (`AGENTS.md`, `README.md`, `docs/00` through `docs/09`), hands-on audit of 4 GitHub repositories, ADRs 001–004, decoupled simulation core, IndexedDB persistence, commercial tycoon HUD, 24 Vitest tests, and Playwright browser smoke tests.
