# 08 — Architecture Decision Records (ADRs)

## ADR-001: Primary Runtime & Build Foundation (TypeScript + Vite) — *Superseded on Rendering by ADR-005*
- **Status:** Partially Superseded by ADR-005
- **Date:** 2026-11-24
- **Summary:** Selected TypeScript + Vite + browser-native deployment with strict simulation decoupling over Godot 4.6 WebAssembly export and GPLv3-encumbered `3d.city`. Initially chose HTML5 2D Canvas for rendering; **the HTML5 2D Canvas rendering decision is superseded by ADR-005 (`KE-D0-VR`)** after visual quality review determined procedural Canvas drawing cannot meet commercial stylized 3D game-art standards.

---

## ADR-002: Strict Simulation / Presentation Separation
- **Status:** Accepted (Unchanged & Enforced under ADR-005)
- **Date:** 2026-11-24
- **Decision:** All business logic—game clock, vehicle definitions & movement, route definitions & traversal, passenger demand, staff models, financial calculations, and save serialization—resides in pure TypeScript modules under `src/game/` (`simulation`, `economy`, `vehicles`, `routes`, `employees`, `competitors`, `events`, `persistence`) and must never import `three`, `window`, `document`, Canvas, or UI modules.
- **Verification:** Enforced by running the Vitest unit & integration test suite in pure Node plus static import verification.

---

## ADR-003: Local Persistence Strategy (IndexedDB + Versioned JSON Snapshots)
- **Status:** Accepted
- **Date:** 2026-11-24
- **Decision:** Persist game state using a schema-versioned `SaveSnapshotV1` stored in **IndexedDB** (`kombi-empire-db`, object store `saves`), with automatic `localStorage` fallback.

---

## ADR-004: Automated Testing Stack (Vitest + Playwright)
- **Status:** Accepted
- **Date:** 2026-11-24
- **Decision:** Use **Vitest** for headless simulation/math/serialization tests and **Playwright** for real browser verification, WebGL rendering checks, FPS profiling, and visual review screenshot capture.

---

## ADR-005: Visual Recovery — Blender + glTF/GLB + Three.js Stylized 3D Rendering Pipeline (`KE-D0-VR`)
- **Status:** Accepted (Active)
- **Date:** 2026-11-24
- **Context:** Product Owner visual review of the initial `KE-D0` HTML5 Canvas prototype concluded that programmatic Canvas shapes read as an isometric vector diagram rather than a commercial stylized 3D transport tycoon game.
- **Decision:**
  1. Adopt **Three.js (pinned `0.187.0` + `@types/three@0.187.0`)** as the WebGL 3D presentation renderer, replacing the HTML5 2D Canvas renderer cleanly behind the existing simulation snapshot boundary.
  2. Adopt **Blender** as the primary 3D modeling, UV-unwrapping, rigging, animation, and `.glb` export tool, retaining all editable `.blend` source files under `assets/source/blender/`.
  3. Author real PNG material textures, decals, and Zimbabwean signage maps under `public/assets/textures/` (zero AI image generation, zero SVG game objects).
  4. Organize the Three.js renderer cleanly under `src/game/rendering/three/{scene,camera,lighting,loaders,assets,animation,selection,environment}/` using an orthographic isometric camera, PCF soft shadows, `GLTFLoader`, `AnimationMixer`, raycasting selection, and explicit GPU disposal.
- **Consequences:**
  - Zero disruption to simulation modules, Vitest tests, economy math, or IndexedDB saves.
  - Real 3D depth, believable material definition, close-up zoom inspection of vehicles/architecture/pedestrians, and direct readiness for `KE-D1` 3D vehicle garage customization via material slots on the HiAce `.glb`.
  - Requires disciplined polygon budgets, texture sizing, instancing, and WebGL performance verification across Desktop Chrome and Desktop Firefox.

---

## ADR-006: Shared Harare Road Graph, Typed-Array Pathfinding, Route Acquisition Pricing & Save Schema V3 (`KE-D2`)
- **Status:** Accepted (Active)
- **Date:** 2026-11-25
- **Context:** `KE-D2` transitions Harare from 3 independent hardcoded waypoint loops into a unified, interconnected 5-corridor transport network supporting route acquisition, fleet assignment, bidirectional intersection navigation, and persistence across reloads.
- **Decision:**
  1. **Unified Road Graph (`HARARE_ROAD_GRAPH`):** Represent all major arterials, minor district streets, CBD Rank bays, and 5 suburban terminals as a single validated node-and-segment graph (`src/game/routes/roadGraph.ts`), keeping the `18×18` grid coordinates backward-compatible with all `KE-D1` landmarks and open buildable plots.
  2. **Deterministic Preallocated Search (`src/game/routes/pathfinding.ts`):** Implement both zero-GC preallocated typed-array BFS (`Int32Array`/`Uint8Array`) and weighted multi-leg Dijkstra (`Float64Array`) with left-hand-traffic lane offsetting and 3-point intersection corner fillets.
  3. **Defensible Route Acquisition Pricing:** Price corridor licenses (`US$1,200–US$2,800`) proportionally to distance, demand, and fare yield relative to `US$11,200` starting capital and `US$4,500–US$14,500` vehicle prices. Start 3 corridors licensed for the existing 3-kombi starter fleet and keep `warren-park-cbd` (`US$1,600`) and `chitungwiza-cbd` (`US$2,800`) available to acquire immediately.
  4. **Save Schema V3 (`SAVE_SCHEMA_VERSION = 3`):** Extend `src/game/persistence/serializer.ts` with `routeStates` and per-vehicle directional route state (`routeDirection`, `awaitingDispatch`, `currentRoadName`) while preserving automatic migration from both legacy **V1** and **V2** saves.
- **Consequences:**
  - Zero DOM/Three.js leakage into simulation or route modules; 43 headless Vitest tests verify graph integrity, pathfinding, acquisition, dispatch, and V1/V2/V3 serialization.
  - All added 3D roadways, minor street curbs, terminal bay boxes, district buildings, and toggleable route overlays are instanced/batched, keeping initial Desktop Chrome & Firefox draw calls at `107` (`< 120` budget).

## ADR-007: Unified World-Infrastructure Batching & Per-Configuration Kombi Consolidation (KE-D2 PM Review Closure)
- **Date:** 2026-11-25
- **Decision:** Replace per-structure static batching in `ConstructionRenderer3D` and separate static material slots in `ModularKombiAssembler` with:
  1. **Unified Player Infrastructure Batch (`constructionRenderer3d.ts` + `staticEnvironmentBatcher.ts`):** Batch Central Commuter Rank (`L1/L2/L3`) and all placed player structures (operational & under-construction) into a single static material-batched group (`PlayerInfrastructureBatched3D`) rebuilt only on rank/structure state changes, with clean `disposeBatchedStaticGroup()` cleanup and exact transformed 3D `THREE.Box3` raycast hit volumes (`pickRay()`) preserving distance-sorted entity selection at zero draw-call cost. Also consolidate untextured translucent building glass into a dedicated `glass` flat vertex-color bucket.
  2. **Per-Configuration Kombi Geometry Consolidation (`modularKombiAssembler.ts`):** Since kombis already rebuild cleanly on `configSignature` changes, consolidate clearcoat `PrimaryPaint` + `StripePaint` into one vertex-colored `MeshPhysicalMaterial` mesh, merge `AccentTrim` + `SeatFabric` + `SeatAccent` + rigid roof/bumper attachments into the vehicle's single matte/chrome/self-lit meshes (keeping dynamic headlights, brake taillights, physical translucent glass, textured plates, and 4-instance spinning wheels independent), with strict per-assembly geometry disposal.
  3. **Unified Directional Route Chevrons (`routeOverlay3d.ts`):** Combine outbound and return `#FAF5EA` directional chevrons into a single `InstancedMesh`.
- **Rationale:** During `KE-D2` Project Manager Review, Desktop Chrome recorded `131` draw calls (`143` with active route overlay) at Developed Rank L3 (`4` operational structures + `6` kombi upgrades), breaching the `< 120` draw-call target. Each structure previously emitted `4–5` separate meshes and each upgraded kombi emitted `16–20` meshes.
- **Consequences:**
  - Desktop Chrome and Desktop Firefox achieve **100% identical** draw calls under identical scene state: **`88` DC** initial (down from `107`), **`95` DC** at Developed Rank L3 + 4 operational structures + 6 kombi upgrades (down from `131`, **`-36 DC`**), and **`105` DC** with active 3D bidirectional route overlay (down from `143`, **`-38 DC`**). Mobile Chrome records **`79` / `82` / `96` DC**.
  - Zero visual features, shadows, structures, or vehicle customization fidelity were removed; V1 3D vehicles remain visually unchanged.
  - Hard automated `< 120` draw-call assertions are permanently enforced across Desktop Chrome, Desktop Firefox, and Mobile Chrome in `tests/browser/perf_drawcalls.spec.ts` and `tests/browser/prototype.spec.ts`.

## ADR-008: Entity-Cohort Passenger Simulation, Bounded Congestion & 1-DC Instanced Commuter Crowds (KE-D3)
- **Date:** 2026-11-25
- **Decision:** Implement authoritative commuter simulation via deterministic `Mulberry32` seeded PRNG (`src/game/simulation/prng.ts`), centralized corridor demand/elasticity/congestion configuration (`transportConfig.ts`), integer `PassengerCohort` entities with 10 directional queues, FIFO partial splitting, patience abandonment, progressive boarding/alighting manifests, single-charge fare locking (`passengerSystem.ts`), deterministic bounded road-segment congestion (`congestion.ts`), Save Schema V4 with V1/V2/V3 migrations (`serializer.ts`), and a single `1`-draw-call `THREE.InstancedMesh` crowd (`pedestrianSystem3d.ts`) visualizing up to 72 live queue/boarding/alighting commuters. See full record in [ADR-008_KE_D3_PASSENGER_TRANSPORT_SIMULATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-008_KE_D3_PASSENGER_TRANSPORT_SIMULATION.md).
- **Consequences:** Exact passenger conservation (`diff === 0`) across all lifecycle transitions and save/reload cycles; zero rendering/DOM coupling in domain modules; Developed Rank L3 stays strictly `< 120` steady draw calls (`96` DC steady, `106` DC with active route overlay across Chrome, Firefox, and Mobile Chrome).

## ADR-009: Deterministic Staff Simulation, Shifts, Fatigue, Payroll & Save Schema V5 (KE-D4)
- **Date:** 2026-11-25
- **Decision:** Implement pure-TypeScript staff simulation under `src/game/employees/staffManager.ts` covering drivers, conductors, and depot mechanics, 4 shift windows, fatigue accumulation/recovery, overtime pay, condition-driven staff incidents with player choices, real vehicle/depot crew multipliers (`computeVehicleCrewEffects`), company payroll settlement, and Save Schema V5 with V1–V4 migrations. See [ADR-009_KE_D4_STAFF_SYSTEM.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-009_KE_D4_STAFF_SYSTEM.md).
- **Consequences:** Staff choices have direct operational and financial consequences with zero rendering/DOM coupling; 64/64 Vitest tests and KE-VD1 desktop/mobile QA pass cleanly.

## ADR-010: Authoritative Cash Ledger, Harare Credit Facility & Multi-Slot Save Schema V6 (KE-D5)
- **Date:** 2026-11-25
- **Decision:** Centralize all cash mutations via `SimulationEngine.applyCashChange()` into `FinanceLedgerState` (`src/game/economy/ledger.ts`), implement Harare loans & Emergency Continuity Bridge (`src/game/economy/loans.ts`), upgrade to Save Schema V6 with V1–V5 migrations, and expose 4-slot IndexedDB save/load controls in the Finance drawer. See [ADR-010_KE_D5_FINANCE_LOANS_SAVES.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-010_KE_D5_FINANCE_LOANS_SAVES.md).
- **Consequences:** Guaranteed zero-drift cash reconciliation (`diff === 0`), zero bankruptcy softlocks, and `69/69` passing Vitest tests.

## ADR-011: Deterministic AI Competitors, Interactive Harare Events & Road Disruption Rerouting (KE-D6)
- **Date:** 2026-11-25
- **Decision:** Implement 3 deterministic AI competitors (`src/game/competitors/competitorEngine.ts`) exerting real corridor demand pressure, all 10 interactive Harare random events (`src/game/events/eventEngine.ts`), weighted Dijkstra road-disruption detouring (`src/game/routes/pathfinding.ts`), transparent reputation drivers, and Save Schema V7 with V1–V6 migrations. See [ADR-011_KE_D6_COMPETITORS_EVENTS.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-011_KE_D6_COMPETITORS_EVENTS.md).
- **Consequences:** Rich market dynamics and genuine street detours with zero DOM/Three.js coupling and `73/73` passing Vitest tests.

## ADR-012: Entrepreneurial Tiers, Empire Milestones & Save Schema V8 (KE-D7)
- **Date:** 2026-11-25
- **Decision:** Implement 5 entrepreneurial tiers (`Hustler` → `Transport Magnate`) and 7 gameplay milestones under `src/game/progression/progressionEngine.ts` integrated with credit limits and ledger-reconciled grants, persisted via Save Schema V8 with V1–V7 migrations. See [ADR-012_KE_D7_PROGRESSION_SYSTEM.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-012_KE_D7_PROGRESSION_SYSTEM.md).
- **Consequences:** Clear long-term tycoon motivation with zero DOM/Three.js coupling and `76/76` passing Vitest tests.

## ADR-013: Greater Harare 16-District World & 3-Tier Off-Screen Highway Simulation (`KE-D10`)
- **Status:** Accepted (Full detail in [ADR-013_METROPOLITAN_OFFSCREEN_SIMULATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-013_METROPOLITAN_OFFSCREEN_SIMULATION.md))
- **Decision:** Model Greater Harare as 16 geographically oriented districts across 4 progressive zones and 14 corridors while simulating kombis on corridors `> 5 km` through a deterministic 3-tier state machine (`local_3d | district_lod | offscreen_corridor`) with perimeter portal exit/re-entry, `mesh.visible = false` off-screen culling, and `MAX_VISIBLE_LOCAL_3D_KOMBIS = 5`.
- **Consequences:** Supports 25–100 simultaneous kombis at `< 120` WebGL steady draw calls (`103 DC` measured at 25 kombis on Desktop Chrome) and `~19 ms/tick` at 100 kombis with `diff === 0` passenger conservation and `diff === 0` ledger reconciliation.

## ADR-014: Data-Driven Six-Month Story Engine & Save Schema V9 (`KE-D11`)
- **Status:** Accepted (Full detail in [ADR-014_DATA_DRIVEN_NARRATIVE_ENGINE.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-014_DATA_DRIVEN_NARRATIVE_ENGINE.md))
- **Decision:** Implement the 6-month narrative arc, 8 original Harare characters, persistent `-100..+100` relationships, remembered decision logs, and Track C story-driven district unlocks purely in `src/game/story/` (zero UI/renderer imports) and persist via `SAVE_SCHEMA_VERSION = 9` with lossless `V1..V8 → V9` migrations.
- **Consequences:** Full deterministic narrative progression verifiable headlessly in Vitest (`102/102` tests passing) and seamlessly bound to real metropolitan expansion.

## ADR-015: Game-Feel Overlay, 2-DC Ambient Traffic, Dealership ROI, Empire Facilities, Daily Ops, HCOA Politics, Playstyles & Save Schema V10 (`KE-D13`–`KE-D20`)
- **Status:** Accepted
- **Date:** 2026-11-26
- **Context:** After achieving full metropolitan simulation depth (`KE-D0`–`KE-D12`), the game required stronger tactile feedback, a livelier Harare streetscape, meaningful fleet ownership/dealership progression, deeper depot construction choices, a structured daily operating loop, Harare transport association politics, and long-term playstyle mastery without violating simulation independence or the `< 120` WebGL draw-call budget.
- **Decision:**
  1. Project floating 3D world feedback (`WorldFeedbackOverlay`) purely in DOM screen-space (`+0` WebGL draw calls) and render 14 animated civilian vehicles obeying left-hand road rules via a single 2-material `InstancedMesh` controller (`AmbientTraffic3D`, `+2` DC) alongside statically batched district dressing (`+0` DC).
  2. Author all new gameplay domains strictly as pure TypeScript modules under `src/game/{operations/dailyChallengeEngine.ts, politics/associationEngine.ts, progression/playstylePerks.ts}` plus extended vehicle ownership ROI (`src/game/vehicles/`) and 4 new empire facilities (`fuel_bowser`, `wash_bay`, `crew_lounge`, `depot_hub` in `src/game/construction/catalog.ts`), wiring all cash mutations through `SimulationEngine.applyCashChange()`.
  3. Upgrade persistence to `SAVE_SCHEMA_VERSION = 10` (`SaveSnapshotV10`) with lossless `V1..V9 → V10` migrations.
- **Consequences:** All **39** pure-TS domain modules remain 100% free of renderer/DOM imports and `Math.random()`; **105/105** Vitest tests pass; Developed Rank L3 + 4 operational structures + active route overlay + 14-car ambient traffic stays strictly `< 120` steady draw calls (`108` DC Chrome & Firefox, `99` DC Mobile Chrome).

## ADR-016: Self-Hosted Node/PostgreSQL Account & Cloud Save Architecture (`KE-D21`)
- **Status:** Accepted
- **Date:** 2026-11-26
- **Decision:** Introduce a minimal, self-hosted Node.js 24 TypeScript API server under `server/` backed by PostgreSQL (`pg`), Argon2id password hashing (`@node-rs/argon2`), configurable Nodemailer SMTP (`nodemailer`), HttpOnly/SameSite cookie sessions with automatic rotation, session-bound CSRF headers, sliding-window rate limiting, strict `owner_id` save isolation, monotonic revision optimistic concurrency + active-writer session lock + 10-revision recovery history, and zero-loss guest-to-account migration. Keep offline IndexedDB persistence intact via `src/game/cloud/cloudSyncClient.ts` and `src/game/ui/accountModal.ts`.
- **Consequences:** Zero third-party auth lock-in (no Supabase/Firebase/Auth0), full Phone ↔ Desktop cross-device continuity verified in Playwright + Vitest (`4/4` security & concurrency suites pass), with clean Linux VPS deployment scripts ready under `server/deploy/`.

## ADR-017: Zimbabwean Compliance, Active Rival Route Competition, Operating Chaos & Save Schema V11 (`KE-D22`–`KE-D26`)
- **Status:** Accepted
- **Date:** 2026-11-26
- **Decision:** Author Zimbabwean PSV compliance & fair roadside enforcement (`src/game/compliance/complianceEngine.ts`), 5-operator dynamic rival route competition (`src/game/competitors/competitorEngine.ts`), and Harare seasonality/roads/fuel/USD-ZiG operating chaos (`src/game/operations/zimbabweChaosEngine.ts`) strictly as pure deterministic TypeScript domain modules using `SeededRng` and ledger-reconciled `SimulationEngine.applyCashChange()`, persisted via `SAVE_SCHEMA_VERSION = 11` with lossless `V1..V10 → V11` migrations and surfaced via game-native tabs in `Market` and Vehicle Inspector.
- **Consequences:** All **41** pure-TS domain files remain 100% free of renderer/DOM imports and `Math.random()`; **119 / 119** Vitest tests pass; cross-browser Playwright RC & draw-call verification holds Developed Rank L3 + 4 operational structures + overlay + 14-car traffic at `108` DC (Chrome/Firefox) and `95` DC (Mobile Chrome) — strictly `< 120` DC with `0` console errors.

## ADR-013: Open-World Driving Transformation, Pure-TS Vehicle Physics & Blender-First Asset Architecture
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Product vision expanded from isometric transport tycoon to *Transport Tycoon × Open-World Harare Driving Simulator* (ETS2-inspired physical driving fused with existing business depth) with strict Blender-first visual quality enforcement and zero placeholder box traffic/buildings.
- **Decision:**
  1. Keep our Three.js + TypeScript + Vite + PostgreSQL browser stack; reject engine migration to Godot (`opencity`) and reject unlicensed repositories (`terrain-editor`, `ToTheHorizon`, `drive-sim`, `Bus-Simulator`, `apex-drive`) for code copying.
  2. Selectively adapt MIT-licensed concepts from `appleweiping/overdrive-city` (forward/lateral slip & traffic probe) and `lianeheidemann/mini-driving-simulator-3d` (Standard Gamepad API input) into a **pure-TS fixed-timestep (`1/60s`) driving physics and traffic engine** under `src/game/driving/` — preserving `AGENTS.md` Rule #3 (zero renderer/DOM imports in simulation/domain modules) and avoiding heavy WASM physics bundle bloat or kerb-snag rigid-body flips.
  3. Build a geographically authentic **Greater Harare Open-World Road Network** (`src/game/world/harareOpenWorldMap.ts`) covering all 16 real Harare districts at true compass bearings and scaled distances (`~6.0 km × 5.2 km`), rendered via spatial chunk streaming (`250m` chunks), true curved asphalt road ribbons with kerbs/pavements/markings/roundabouts/potholes, and **100% Blender 4.5-authored civilian traffic vehicles, district architectural families, fuel stations, traffic robots, and ZRP checkpoints**.
  4. Enforce **Single Source of Truth**: Driving Mode directly controls the real `FleetVehicle` inside `SimulationEngine` (fuel, condition, mileage, passengers, fares, compliance, ledger) while all other company kombis keep operating autonomously.
  5. Extend campaign to **12 months / 4 seasons** with 5 strategic endings & sandbox, upgrading persistence losslessly to **`SAVE_SCHEMA_VERSION = 12`**.
- **Consequences:** Full architectural details, license salvage matrix, and Blender visual QA criteria recorded in `docs/25_OPEN_WORLD_DRIVING_ARCHITECTURE.md`. Zero regressions to existing 119 Vitest tests or D0–D26 business systems.

## ADR-014: KE-VD2 1:1 Real Harare OpenStreetMap Sector Streaming & Wave-2 Blender Pipeline (2026-11-26)
- **Status:** Accepted & Implemented
- **Context:** While `KE-VD1` delivered a playable 1:4 arterial open world (`~6 km × 5 km`), public Overpass API mirrors timed out (`502`/`504`) and a 1:4 arterial-only skeleton omitted Harare's real residential streets, one-way CBD grid, unpaved suburban lanes, and genuine 1:1 inter-district distances.
- **Decision:**
  1. **Offline Geofabrik PBF Extraction (`scripts/extract_harare_osm.mjs`):** Parse the official MD5-verified Geofabrik Zimbabwe OpenStreetMap extract (`zimbabwe-latest.osm.pbf`, `182,035,932 bytes`, MD5 `8b7d8f7177d77204f94e1ddb11330504`, ODbL 1.0) into true 1:1 metric coordinates (`111,132 m/deg lat`, `105,973.69 m/deg lon` around `-17.8292°, 31.0522°`) covering all 16 Greater Harare districts (`59,600` connected segments, `45,242` nodes, `7,559.2 km`, `99.55%` largest connected component).
  2. **Two-Tier Spatial Streaming (`public/data/harare-roads/`):** Ship an instant citywide arterial manifest (`harare-manifest.json`, `7,801` arterial segments + `6,663` arterial junctions + 16 district hubs + real directed Dijkstra distances) alongside `322` on-demand `2 km × 2 km` spatial sector files (`sectors/s_<sx>_<sz>.json`) containing all `51,799` residential/unclassified/service/living_street roads. Zero runtime dependencies added to `package.json`.
  3. **O(1) Pure-TS Spatial Hash & Dynamic GPU Road/Building Chunks:** Index loaded segments/potholes/nodes into `250 m` spatial buckets inside `src/game/world/harareOpenWorldMap.ts` (zero DOM/Three/fs imports) and stream `420 m × 420 m` merged GPU road + Blender 4.5 architecture chunks inside `src/game/rendering/three/driving/harareDrivingScene.ts` with promise-coalesced sector fetches and instant camera snap on >55 m district teleports.
  4. **Wave-2 Blender 4.5 Asset Expansion:** Expand sculpted civilian traffic from 4 to 7 classes (14 GPU-instanced draw calls in Open-World Driving while preserving Management Mode's 4-class 8-DC `< 120` DC budget) and expand district architecture to 14 Blender 4.5 families + 12 streetscape props.
- **Consequences:** All 16 Greater Harare districts are 100% reachable at real 1:1 scale (e.g., Avondale `4.77 km`, Mbare `5.04 km`, Chitungwiza `22.64 km`), Management Mode stays strictly `< 120` DC (`97–103` DC across Chrome/Firefox/Mobile Chrome), and all 33 Vitest suites (`123/123` tests) and cross-browser Playwright suites pass with zero regressions.

## ADR-018: KE-BETA1 Fresh-Device Launch, From-Zero Economy, Driving Mastery, Safe Save Slots & Hero Harare Landmarks (2026-11-26)
- **Status:** Accepted & Implemented
- **Context:** After `KE-VD2` proved real 1:1 Harare OpenStreetMap driving and Blender 4.5 streaming, a closed-beta readiness audit (`docs/26_KE_BETA1_DESIGN_AND_AUDIT.md`) showed that new devices still dropped players straight into a pre-built 3-kombi, `$11,200`, 3-route, Tier 2 dev sandbox with no opening experience, shallow early stakes, overwriteable save slots without backup recovery, and generic driving contracts without earned skill progression.
- **Decision:**
  1. **Dual Campaign Initialization (`CampaignMode = 'fresh_beta' | 'classic_sandbox'`):** Preserve `classic_sandbox` as the default constructor mode for zero-regression compatibility across all 33 legacy integration suites while routing every fresh device (zero local saves detected via `hasAnyLocalSave()`) and every "New Campaign" creation through `fresh_beta`: 1 battered 1998 H100 (`"First Light"`, `68%` condition, `0` pax, `0` trips), 1 Mbare–CBD corridor, 2 starter staff (`$36/day` payroll), Tier 1 *Hustler*, `0` lifetime revenue, and 3 distinct **Operator Backgrounds** (`rank_protege`, `mechanic_protege`, `savings_hustler`, starting cash `$1,250–$1,950`).
  2. **First-Launch Opening Experience & Rolling-Backup Save Slots (`campaignLaunchModal.ts`, `storage.ts`):** Present a dedicated Harare 06:00 AM opening modal on fresh devices with company naming, origin selection, Campaign Slot 1–3 targeting, Cloud Sign-In restore shortcut, two-step overwrite confirmation guard when targeting an occupied slot, automatic pre-overwrite rolling backups (`backup_<slotId>`), and automatic backup fallback if a primary slot fails checksum/schema validation.
  3. **Grounded Harare Narrative & Real Trusted Ally Perks (`characters.ts`, `chapters.ts`, `storyEngine.ts`):** Deepen all 8 Harare characters with motives, flaws, secrets, and mechanical `Trusted Ally` perks (`>= 50` standing, e.g., Tee Moyo `-10%` repair costs wired into `engine.repairVehicle()`, Mai Rudo `+6%` boarding, Chipo `+35` credit, Big Sam `-8%` fatigue, Tariro `+5%` patience, Makoni fast VID clearance) and re-author Chapters 1–2 around the from-zero 1-kombi climb.
  4. **Pure-TS Driving Mastery, 7 Constrained Contracts & Anti-Softlock Guard (`drivingMastery.ts`, `drivingSession.ts`):** Add 4 earned Driving Mastery skills (`smoothOperator`, `harareNavigator`, `dieselSaver`, `lawfulPro` Lv.1–5) persisted losslessly in `SaveSnapshotV12`, upgrade Harare Dispatch to 7 constrained contracts (including zero-damage VIP, min-passenger express, speed-capped spares run, 22 km Seke endurance, anti-farming daily cooldown, and honest `Hustler Cashflow Shuttle` emergency recovery when cash `< $900`), and expand WebAudio with persisted Master/SFX/Engine mix sliders plus engine-start, gear-shift, pothole, collision, wrong-way, and procedural pink-noise rain ambience.
  5. **4 Iconic Blender 4.5 Harare Landmarks:** Author and mount `landmark_reserve_bank.glb`, `landmark_eastgate_centre.glb`, `landmark_mbare_water_tower.glb`, and `landmark_borrowdale_arch.glb` at real 1:1 Harare GPS coordinates inside `harareDrivingScene.ts`.
- **Consequences:** All **46** pure-TS domain files remain 100% free of renderer/DOM imports (`0` leaks); **34 / 34 Vitest suites · 126 / 126 tests** pass; **10 / 10 executed Playwright tests** pass across Desktop Chrome, Desktop Firefox, and Mobile Chrome with Management Mode holding strictly `< 120` DC (`95–103` DC); public deployment stays locked pending Product Owner sign-off.

## ADR-019: KE-BETA2 Persistent Choice & Consequence Engine, Playable Act I (Chapters 1–4), Multi-Dimensional Legacy & 180-Day Economy Calibration (2026-11-26)
- **Status:** Accepted & Implemented
- **Context:** A code-level audit of `67ebfe8` (`KE-BETA1`) revealed four real structural gaps: (1) `storyState.flags` had zero simulation consumers and 5 of 6 `computeStoryRelationshipPerks()` outputs were display-only; (2) Chapters 1–4 were single binary choices with no mid-chapter character events or reactive callbacks; (3) the economy had only been validated over Days 1–3, and running a 180-day simulation exposed severe daily-challenge cash inflation (`~$400/day` free money), excessive 5-day tyre wear (`-1.15/trip`), punishing abandonment reputation drain on newly licensed routes (`Rep` crashing to `12` even for careful operators), and over-compressed commercial loan repayment terms; and (4) `newer_hiace` strictly dominated `standard_hiace` on every operational metric including maintenance.
- **Decision:**
  1. **Persistent Choice & Consequence Engine (`src/game/story/consequences.ts`):** Introduce a single pure-TS aggregator `computeCampaignConsequences(storyState)` wired directly into `SimulationEngine` (boarding speed, workshop repair cost, daily maintenance, rank fees, leg fuel burn, passenger demand, commuter patience, daily crew fatigue, effective credit limit, routine VID shield, and story-choice-unlocked Driving Mode contracts). Zero promises in dialogue without live engine wiring.
  2. **Playable Act I (Chapters 1–4) + Transparent Act II–IV Framework (`src/game/story/chapters.ts`, `storyEngine.ts`):** Upgrade Chapters 1–4 to 3-option non-binary dilemmas, reactive chapter briefs & dialogues reacting to prior flags (including Tee's Month 1 deferred-tab reconciliation in Ch.2), and mid-chapter Character Relationship Events (`evt_ch1_tariro_rain_shift`, `evt_ch2_kuda_poach_warning`, `evt_ch3_tee_workshop_pitch`, `evt_ch4_act1_reckoning`). Transparently label Chapters 5–12 as `structured_framework` while preserving full playability through Chapter 12 and Endless Sandbox.
  3. **Multi-Dimensional Empire Legacy & Post-Campaign Mastery (`src/game/story/endings.ts`):** Evaluate actual empire performance across 6 dimensions (`Financial Discipline`, `Commuter Trust`, `Harare Relationships`, `Fleet & Depot Scale`, `Safety & Compliance`, `Harare Road Mastery`) and track 6 optional Endless Mastery challenges surfaced in a unified `Empire` progression overview.
  4. **Expanded Story-Gated Driving Contracts & Fair Failure Recovery (`drivingSession.ts`, `drivingHud.ts`):** Add 5 new contracts (4 unlocked directly by campaign choices + 1 emergency limp-home recovery when condition `< 55%`), real-time timer & condition constraints, explicit failure explanations, and 1-click `RETRY` / `SWITCH` recovery UI.
  5. **Evidence-Based 180-Day Economy & Vehicle Calibration:** Rebalance Daily Operating Challenges (`dailyChallengeEngine.ts`, `~$80–$120/day` supplementary bonuses instead of `$400+/day`), realistic tyre/brake/lights trip wear (`complianceEngine.ts`, ~18–25 day cadence), fair unserved-corridor demand & abandonment reputation tuning (`transportConfig.ts`), repayable commercial loan terms (`loans.ts`, `29d @ $240/day` & `40d @ $360/day`), authentic vehicle maintenance trade-offs (`catalog.ts`: H100 `$18/day`, H200 Siyaya `$16/day` rugged workhorse, 2018 Quantum `$26/day` executive upkeep), and per-tick invariant hoisting + disrupted-route caching (`engine.ts`, `harareRoutes.ts`).
- **Consequences:** All **48** pure-TS domain files remain 100% free of renderer/DOM imports (`0` leaks); **35/35 core Vitest suites (`128/128` tests)** and **180-day 10-archetype + 3-seed economy simulations** verify clear differentiation between skilled/careful/driving/management/leveraged operators and poor decision-makers with `diff === 0` conservation & ledger reconciliation; cross-browser Playwright QA (`ke_beta2_campaign_qa`, `fresh_device_beta_qa`, `perf_drawcalls`) passes across Chromium, Firefox, and Mobile Chrome strictly `< 120` DC (`95–114` DC). Public deployment remains ON HOLD.

---

## ADR-020: Complete 12-Chapter Campaign, Conduct-Driven Reputation Engine & KE-BETA3 Visual Transformation (`KE-BETA3`)
- **Date:** 2026-11-27
- **Status:** Accepted
- **Context:** Following `KE-BETA2` review, three gaps blocked Closed Beta quality: (1) Chapters 5–12 were still a lightweight 2-choice framework lacking reactive callbacks, mid-chapter character arc payoffs, and earned Chapter 12 ending eligibility; (2) Reputation saturated permanently at `100` for 9 of 10 healthy 180-day archetypes due to unbounded linear passenger-completion gains; and (3) Open-World Driving still exhibited prototype presentation cues (flat untextured green ground, no atmospheric sky dome, primitive box cockpit interior, low urban density) alongside a `1280×720` topbar cash-delta overlap.
- **Decision:**
  1. **Complete Playable Chapters 5–12 & Earned Ending Eligibility (`chapters.ts`, `consequences.ts`, `endings.ts`, `storyEngine.ts`, `drivingSession.ts`):** Author all 12 chapters across Acts I–IV as `playable_complete` with 3-choice trade-offs, reactive briefs/dialogues citing prior acts, 8 new mid-chapter Character Arc Events completing every cast member's personal storyline, live persistent consequences wired across all 12 chapters (including 3 new late-game story-unlocked Driving Mode contracts), and real earned ending eligibility rules (`evaluateEndingChoicesEligibility`) backed by a best-fit track-record fallback guaranteeing zero Chapter 12 softlocks.
  2. **Pure-TS Conduct-Driven Reputation Engine (`src/game/simulation/reputationEngine.ts`):** Replace unbounded linear passenger/challenge reputation clamps with diminishing marginal gains above `62/76/86/93` Rep, heightened public expectations at `Rep >= 80/90`, and a transparent daily conduct evaluator (`evaluateDailyReputationConduct`) tied strictly to real fleet condition, crew fatigue, fare fairness, VID/ZRP compliance, queue abandonment, and infrastructure — with **zero arbitrary passive decay**.
  3. **Blender 4.5 Visual Overhaul & Open-World Atmospheric Upgrade (`build_ke_beta3_visual_overhaul.py`, `common_utils.py`, `harareDrivingScene.ts`, `harareLighting.ts`):** Fix static GLB join-origin grounding (`transform_apply`), author `kombi_cockpit_rhd.glb` (with procedural gauge dial texture), `bldg_harare_arcaded_shops.glb`, `bldg_highveld_compound.glb`, and upgraded `char_commuter_rigged.glb` (verified via Blender EEVEE studio QA sheets); replace flat driving ground with a world-locked tiled Mashonaland Highveld terrain texture + merged urban concrete lot pads + vertex-colored atmospheric Highveld sky dome + higher urban density (`64` buildings / `44` props per chunk) + commuter crowds at ranks and bus stops; and warm Management Mode Highveld lighting at zero extra draw calls.
  4. **UI/UX Precision Fixes (`src/styles/components.css`, `src/style.css`, `src/game/ui/hud.ts`):** Anchor `#hud-cash-delta-slot` directly to `.kpi-cash` (setting `.kpi-cash-wrap { position: static }`) to eliminate `1280×720` topbar overlap, move `.hud-celebration-banner` and `.save-toast` clear of open drawers and mobile topbars, render Chapter 12 earned/locked badges and Reputation Conduct breakdowns, and add a collapsible Harare Operator Quick Guide.
- **Consequences:** All **49** pure-TS domain files have **0 renderer/DOM leaks**; Management Mode stays strictly **`< 120` WebGL draw calls** (`95–114` DC across Chromium, Firefox, and Mobile Chrome); **9/9 cross-browser Playwright tests** pass with full visual inspection across 13 desktop/mobile screenshots and 3 Blender EEVEE studio sheets; reputation no longer saturates unconditionally at `100`; and public deployment remains ON HOLD pending Product Owner review.

## ADR-021: Closed Beta Release Candidate Hardening, Opt-In Diagnostics & Graphics Quality Profiles (`KE-BETA4`)
- **Date:** 2026-11-27
- **Status:** Accepted
- **Context:** Transitioning Kombi Empire from an accepted engineering milestone (`KE-BETA3`) to a disciplined Closed Beta Release Candidate (`v0.9.0-rc.1`) required exhaustive campaign branch validation, real frame-time/memory/streaming profiling across hardware tiers, backend security hardening, privacy-respectful opt-in diagnostics, and reproducible release packaging — without adding unapproved new game systems or touching public production deployment.
- **Decision:**
  1. **Exhaustive Campaign Continuity Gate:** Added `tests/integration/keBeta4CampaignValidation.test.ts` validating all `12` chapters (`24` decision nodes, `68` choices, `0` orphan flags) across `8` deterministic full-campaign archetypes and `8` Save V12 round-trip boundaries, plus fixed a real Chapter 12 continuity bug in `storyEngine.ts` where `secondaryDecisionPending` hid `evt_ch12_harare_epilogue` when Chapter 12 objectives were already satisfied before the Ending choice.
  2. **Graphics Quality Profiles (`src/game/rendering/graphicsQuality.ts`):** Added persisted `Low` / `Balanced` / `High` quality presets wired into `HarareThreeScene` and `HarareDrivingScene` (scaling pixel ratio, shadow map enabled state, driving chunk streaming radius `460m / 600m / 720m`, building/prop caps, fog range, and rain particle draw range) while preserving Harare art direction and keeping Management Mode strictly `< 120` draw calls.
  3. **Privacy-Respectful Opt-In Telemetry (`src/game/telemetry/betaTelemetry.ts`):** Disabled by default (`consentGranted = false`); uses a rotating pseudonymous session ID (`ke_sess_*`), strips PII/secret keys, queues up to `250` deduplicated offline events in `localStorage`, and provides 1-click Diagnostic JSON export and optional attachment in the structured Beta Bug Report form (`AccountModal`). Kept strictly outside pure-TS simulation authority.
  4. **Backend Security & Persistence Hardening (`server/src/{config,app}.ts`, `server/src/db/*`, `storage.ts`):** Added `TRUST_PROXY` guard preventing `X-Forwarded-For` IP rate-limit spoofing, rate limiting on `/api/auth/reset-password` and `/api/auth/verify-email`, strict `path.sep` prefix check on static file serving, CSP/HSTS/X-Frame-Options headers, password-confirmed `DELETE /api/auth/account` data erasure, and `QuotaExceededError` rolling-backup pruning recovery in `storage.ts`.
  5. **Reproducible RC Packaging:** Bumped package version to `0.9.0-rc.1`, added `scripts/generate_build_manifest.mjs` emitting `dist/build-manifest.json` on every `npm run build`, and added `.env.example`, RC1 release/rollback packaging docs, and Closed Beta playtest/triage protocol docs.
- **Consequences:** Zero new third-party dependencies introduced; pure-TS domain isolation remains at `0` leaks; public production deployment (`timire.co.zw/kombi-empire`) remains untouched and ON HOLD pending staging PostgreSQL verification, physical Android device testing, and Product Owner release authorization.
