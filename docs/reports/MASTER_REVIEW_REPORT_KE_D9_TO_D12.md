# Kombi Empire — Master Review Report (`KE-D9` through `KE-D12`)

- **Project:** Kombi Empire (Stylized 3D Zimbabwean Public Transport Tycoon — Harare)
- **Reporting Scope:** `KE-D9` Release Hardening → `KE-D10` Greater Harare Metropolitan World & Off-Screen 3-Tier Simulation → `KE-D11` Six-Month Harare Story Engine & Onboarding → `KE-D12` City-Scale Stress Testing, Cross-Browser & 5-Viewport Visual QA
- **Branch:** `main`
- **Build & Test Verdict:** **READY FOR PRODUCT OWNER REVIEW — ALL AUTOMATED GATES PASSING (`102/102` Vitest · `0` Static Leaks · Cross-Browser Chrome/Firefox/Mobile Chrome `< 120` DC)**
- **Date:** 2026-11-26

---

## 1. Executive Summary
Following the Product Owner directive to transform Kombi Empire from an isolated multi-system prototype into a cohesive, scalable, story-driven Harare metropolitan transport tycoon, we executed four disciplined milestones end-to-end:
1. **KE-D9 Release Hardening:** Hardened credit anti-exploit rules (7-day Emergency Continuity Bridge cooldown + credit-score impact), calibrated multi-day reputation balance across 5 full operating days, and locked Scenarios A–F into automated regression tests (`tests/integration/keD9ReleaseScenarios.test.ts`).
2. **KE-D10 Greater Harare Metropolitan World:** Expanded the game world to **16 geographically accurate Greater Harare districts** across **4 progressive zones** and **14 corridors**, engineered a true **3-tier off-screen highway simulation (`local_3d | district_lod | offscreen_corridor`)** where kombis physically leave and re-enter 3D Harare CBD without teleportation, and delivered an **Interactive SVG Greater Harare Metropolitan Map** + upgraded **City-Scale Fleet Operations UI**.
3. **KE-D11 Six-Month Story Engine & Onboarding:** Built a pure-TS narrative engine featuring **8 authentic Harare characters** with `-100..+100` persistent relationships and remembered decisions, **6 monthly story chapters** bound to real gameplay objectives and **Track C story-driven district unlocks**, a non-blocking **Onboarding/Chapter Tracker Pill**, and **Save Schema V9** (`V1..V8 → V9`).
4. **KE-D12 Scalability, Optimization & 5-Viewport Visual QA:** Stress-tested **10, 25, 50, and 100 simultaneous active kombis**, eliminated an O(V × E) crew-lookup bottleneck, fixed a mobile pointer-interception bug on `.save-toast`, enforced a 5-kombi local 3D LOD cap to hold **25–100-vehicle scenes strictly under `< 120` WebGL draw calls**, and visually inspected fresh screenshots across all 5 target viewports.

---

## 2. Roadmap & Gap-Analysis Alignment (`KE-D9 → KE-D12`)
- Full gap analysis & architectural roadmap documented in [docs/17_GAP_ANALYSIS_AND_EXTENDED_ROADMAP.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/17_GAP_ANALYSIS_AND_EXTENDED_ROADMAP.md).
- Track A design & ADR: [docs/18_GREATER_HARARE_METROPOLITAN_WORLD.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/18_GREATER_HARARE_METROPOLITAN_WORLD.md), [ADR-013](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-013_METROPOLITAN_OFFSCREEN_SIMULATION.md).
- Track B + C story bible & ADR: [docs/19_HARARE_STORY_BIBLE_AND_RESEARCH.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/19_HARARE_STORY_BIBLE_AND_RESEARCH.md), [ADR-014](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-014_DATA_DRIVEN_NARRATIVE_ENGINE.md).

---

## 3. Core Architecture & Simulation-Independence Verification
- **Strict Pure-TS Domain Isolation:** All simulation, economy, fleet, route, staff, construction, competitor, event, progression, metropolitan world, story, and serializer modules remain 100% decoupled from Three.js, Canvas, React, and DOM APIs.
- **Static Audit Result:** Executed `Select-String` across all **36 domain `.ts` files** (`simulation`, `economy`, `vehicles`, `routes`, `employees`, `construction`, `competitors`, `events`, `progression`, `world`, `story`, `persistence/serializer.ts`):
  - **Renderer / DOM leaks:** **`0`**
  - **`Math.random()` occurrences (non-comment):** **`0`** (100% deterministic `Mulberry32` seeded PRNG).

---

## 4. KE-D9 Release Hardening & Anti-Exploit Verification
- **Emergency Continuity Bridge Hardening (`src/game/economy/loans.ts`):** Enforced `emergencyBridgeCooldownDays: 7`, `lastEmergencyBridgeDay`, `emergencyBridgeUsesLifetime`, and `-18` credit-score penalty per bridge use so players can recover from distress without farming infinite cash.
- **5-Day Reputation Equilibrium (`src/game/simulation/transportConfig.ts`):** Calibrated `abandonmentReputationPenaltyPerPax: 0.008` and `completedJourneyReputationBonusPerPax: 0.022` after 5-day testing revealed steady reputation bleed (`64 → 45.35`).
- **Scenarios A–F Verified (`tests/integration/keD9ReleaseScenarios.test.ts`):** Clean startup, 5-day profitable operations (`200+` completed journeys, growing cash, stable reputation), compound operational crisis (breakdown + roadworks + fuel surge + severe fatigue + missing driver), full expansion (staff + vehicle + route + workshop + Rank L2), financial distress + asset liquidation + bridge cooldown, and pause/determinism/mid-transit save-reload + corrupted save rejection — **6/6 passing**.

---

## 5. Greater Harare Metropolitan World (`KE-D10`)
- **16 Districts across 4 Progressive Zones (`src/game/world/metropolitanHarare.ts`):**
  - **Zone 1 (Day 1 Core):** Harare CBD, Mbare Musika (`4.5 km`), Avondale (`6.2 km`), Warren Park (`8.5 km`), Glen View (`11.5 km`), Chitungwiza (`24.0 km`).
  - **Zone 2 (Industrial & Inner West — Ch.2+):** Southerton Industrial (`6.8 km`), Highfield Machipisa (`9.2 km`), Westgate Mall (`13.8 km`).
  - **Zone 3 (Outer High-Density & UZ Belt — Ch.3–4+):** Budiriro (`16.5 km`), Kuwadzana (`15.2 km`), Dzivarasekwa (`14.6 km`), Mount Pleasant / UZ (`10.4 km`).
  - **Zone 4 (Mutare Corridor & Executive North — Ch.5+):** Mabvuku (`17.5 km`), Tafara (`19.2 km`), Borrowdale Village (`16.0 km`).
- **14 Greater Harare Corridors (`src/game/routes/harareRoutes.ts`):** All 5 original starter/Zone-1 corridor IDs preserved with 100% backward compatibility + 9 new corridors spanning every Zone 2–4 district.
- **District Locking:** Attempting to acquire a corridor in a locked district is cleanly rejected in `engine.acquireRoute()` and surfaced in the Route Inspector with a 1-click jump to the **Greater Harare Metro Map**.

---

## 6. Three-Tier Off-Screen Highway Simulation & Conservation Proof
- **Tiers:** `local_3d` (inside inner Harare 3D sector) ↔ `offscreen_corridor` (long arterial highways beyond `5.0 km` perimeter portal; `mesh.visible = false`, `0` WebGL DC) + `district_lod` cap (`MAX_VISIBLE_LOCAL_3D_KOMBIS = 5`).
- **Lifecycle:**
  1. Kombi boards at Harare Central Rank Bay in 3D (`local_3d`), departs along inner Harare streets, reaches perimeter portal.
  2. For corridors `> 5 km` (e.g., `chitungwiza-cbd` `24 km` → `19 km` off-screen leg), kombi physically exits 3D Harare onto Seke Highway (`simTier = 'offscreen_corridor'`), burns real fuel, wears real condition, updates `offscreenProgressKm` & `etaSimMinutes`, and moves live across the SVG Metro Map.
  3. At outer suburban terminus (`Chitungwiza Makoni`), kombi alights outbound passengers (crediting locked fares once!), boards return commuters from the directional suburban queue, and drives the `19 km` return highway leg.
  4. Kombi physically re-enters visible 3D Harare CBD (`simTier = 'local_3d'`) and alights return commuters at Central Rank.
- **Proof (`tests/integration/offscreenTransit.test.ts`):** Verified full round-trip + mid-offscreen Save V9 reload with `verifyPassengerConservation().diff === 0` and `verifyLedgerReconciliation().diff === 0`.

---

## 7. Interactive Metropolitan Map & City-Scale Fleet Operations UI
- **Interactive SVG Greater Harare Metropolitan Map (`Routes → Metro Map`):** Plots all 16 districts geographically, differentiates unlocked (solid colored) vs locked (dashed muted) corridors, renders **live moving kombi markers** (green = Local 3D, amber = Off-Screen Highway), displays live highway telemetry (`On Highway`, `Off-Screen Trips`, `km Logged`), and opens an interactive **District Detail & Unlock Charter Card** on click.
- **City-Scale Fleet Operations (`Fleet` drawer):** Summary header (`X Kombis · Y Local 3D · Z Off-Screen`), instant filter tabs (`All | 3D | Hwy | Alerts`), per-vehicle sim-tier pill (`HWY · ETA Xm`), live highway/street location label, and condition%.

---

## 8. Six-Month Story Engine, Cast & Persistent Relationships (`KE-D11`)
- **8 Original Harare Characters:** `Auntie Mai Rudo`, `Tawanda "Tee" Moyo`, `Chipo Dube`, `Big Sam Chikwava`, `Kuda Chari`, `Tariro Mupfumi`, `Chairman Gondo`, `Inspector Makoni`.
- **6 Chapters (`Month 1: The First Load` → `Month 6: The Road to Harare`):** Every chapter combines narrative dialogue, a meaningful branching trade-off decision (cash vs reputation vs character relationships), simulation-bound objectives, chapter rewards reconciled via `FinanceLedgerState`, and Track C physical district unlocks culminating in 1 of 3 permanent Company Philosophies (`Commuter Champion`, `Fleet Industrialist`, `Crew Cooperative`) + Endless Metropolitan play.
- **Remembered Decisions:** Each choice appends a day-stamped memory note to impacted characters visible in `Story → Cast (8)`.

---

## 9. Onboarding, Mission Guidance & Player Clarity
- Added non-blocking, dismissible **Onboarding / Active Chapter Tracker Pill** (`#hud-story-pill`) showing the active Month, Chapter title, lead character monogram, and next actionable objective or pending decision.
- Automatically hides whenever any management drawer or mobile inspector is open so it never competes with gameplay controls, and can be permanently dismissed via `×` (`dismissStoryOnboarding()`, persisted in Save V9).

---

## 10. Economic Balance, Accounting & Conservation Invariants
- **Single Authoritative Cash Channel (`applyCashChange`):** Every fare collection, fuel purchase, payroll settlement, loan disbursement/repayment, district charter, route license, structure build/upgrade/demolish, vehicle buy/sell/repair/upgrade, and story/milestone reward reconciles identically (`openingCash + lifetimeInflow - lifetimeOutflow === cash`, `diff === 0`).
- **Passenger Conservation (`verifyPassengerConservation`):** Verified `diff === 0` across every lifecycle phase (waiting, boarding, onboard, off-screen highway, alighting, breakdown, reassignment, vehicle sale, and Save V9 reload).

---

## 11. Save Schema V9 & Legacy Migration Integrity
- Upgraded `SAVE_SCHEMA_VERSION = 9` (`SaveSnapshotV9`) across `serializer.ts` and `storage.ts`.
- Verified lossless migrations across `V1 → V9`, `V2 → V9`, `V3 → V9`, `V4 → V9`, `V5 → V9`, `V6 → V9`, `V7 → V9`, and `V8 → V9` (including automatic district unlock reconciliation for routes already owned in legacy saves), plus 100-kombi city-scale round-trip and corrupted JSON/truncated payload rejection.

---

## 12. City-Scale Scalability Stress Results (`KE-D12`)
Executed `tests/integration/metropolitanScalability.test.ts` across all 4 fleet tiers with licensed drivers actively dispatching across all 14 corridors:
- **10 Kombis:** PASS · `diff === 0` conservation · `diff === 0` ledger · `< 11 ms/tick`
- **25 Kombis:** PASS · `diff === 0` conservation · `diff === 0` ledger · `< 11 ms/tick`
- **50 Kombis:** PASS · `diff === 0` conservation · `diff === 0` ledger · `< 13 ms/tick`
- **100 Kombis + Save V9 Round-Trip:** PASS · `diff === 0` conservation · `diff === 0` ledger · `~19 ms/tick` (`< 25 ms` budget under full 26-file parallel load!)

---

## 13. Hot-Path Engineering Optimizations Landed
1. **O(V) Indexed Crew Lookup (`staffManager.ts`, `engine.ts`):** Eliminated O(V × E) `employees.find()` scans during `tickVehicle`, cutting 100-kombi tick cost by `~30%+` and 5-day simulation runtime from `11.7s → 6.7s`.
2. **Single Congestion Pass per Substep + Map-Indexed Routes (`engine.ts`, `congestion.ts`):** Removed redundant double `recomputeCongestion()` call per substep.
3. **Off-Screen 3D Visibility Culling + 5-Kombi Local 3D LOD Cap (`harareThreeScene.ts`):** Guarantees constant `< 120` WebGL draw calls regardless of whether the player owns `3`, `25`, `50`, or `100` kombis.

---

## 14. WebGL Rendering Performance & Draw-Call Budget Evidence
All measured in live Playwright browser runs (hard ceiling: **`< 120` steady draw calls**):
- **Desktop Chrome (`1280×720`):** Initial `89` DC · Developed Rank L3 + 4 Structs + Route Overlay `106` DC · **25 Active Kombis City-Scale `103` DC (`< 120` PASS)**
- **Desktop Firefox (`1280×720`):** Initial `87` DC · Developed Rank L3 + 4 Structs + Route Overlay `106` DC · **25 Active Kombis City-Scale `< 120` PASS**
- **Mobile Chrome (`390×844`):** Initial `87` DC · Developed Rank L3 + 4 Structs + Route Overlay `97` DC · **25 Active Kombis City-Scale `< 120` PASS**

---

## 15. Cross-Browser Compatibility Matrix
| Browser / Target | Status | Evidence |
| :--- | :---: | :--- |
| Desktop Chrome (Chromium) | **VERIFIED PASS** | `ke_d10_metropolitan_story`, `perf_drawcalls`, `ke_d2_routes`, `ke_d3_transport` — `0` errors, `< 120` DC |
| Desktop Firefox | **VERIFIED PASS** | `ke_d10_metropolitan_story`, `perf_drawcalls` — `0` errors, `< 120` DC |
| Mobile Chrome (Viewport Emulated) | **VERIFIED PASS** | `ke_d10_metropolitan_story`, `perf_drawcalls` — `0` errors, `< 120` DC |
| Physical iOS Safari / Dedicated Mobile GPU | **PENDING DEVICE** | Responsive CSS, touch controls, safe-area & `390×844` / `360×800` layouts verified in Chromium; physical iOS hardware test required before public App/Web launch |

---

## 16. Five-Viewport Visual QA & Screenshot Evidence
All 9 fresh screenshots visually inspected in `docs/reports/screenshots/ke-d10-d12/`:
1. **Desktop `1280×720` Story Chapter 1:** [01_desktop_1280_story_chapter.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/01_desktop_1280_story_chapter.png)
2. **Desktop `1280×720` Story Cast (8) + Remembered Decision:** [02_desktop_1280_story_cast.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/02_desktop_1280_story_cast.png)
3. **Desktop `1280×720` Live SVG Metro Map + Off-Screen Kombis:** [03_desktop_1280_metro_map_live_offscreen.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/03_desktop_1280_metro_map_live_offscreen.png)
4. **Desktop `1280×720` City-Scale Fleet Ops (`Hwy` Filter + ETA):** [04_desktop_1280_fleet_ops_offscreen.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/04_desktop_1280_fleet_ops_offscreen.png)
5. **Desktop `1280×720` 25 Active Kombis (`103 DC` Telemetry Pass):** [05_desktop_1280_25_kombis_city_scale.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/05_desktop_1280_25_kombis_city_scale.png)
6. **Desktop FHD `1920×1080` HUD + Metro Map:** [06_desktop_1920x1080_hud_metro.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/06_desktop_1920x1080_hud_metro.png)
7. **Tablet `820×1180` Full SVG Metro Map (Zero Clipping):** [07_tablet_820x1180_metro_map.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/07_tablet_820x1180_metro_map.png)
8. **Mobile `390×844` Metro Map & Nav Rail:** [08_mobile_390x844_story_and_map.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/08_mobile_390x844_story_and_map.png)
9. **Narrow Mobile `360×800` Onboarding Pill & Clean HUD:** [09_mobile_360x800_narrow_hud.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d10-d12/09_mobile_360x800_narrow_hud.png)

---

## 17. Real Bugs Discovered & Resolved During Autonomous QA
| # | Severity | Defect Discovered | Root Cause | Resolution & Proof |
| :---: | :---: | :--- | :--- | :--- |
| 1 | High | Mobile/Tablet bottom nav taps blocked by hidden toast | `#hud-root > * { pointer-events: auto }` beat `.save-toast { pointer-events: none }` | Added `#hud-root > .save-toast { pointer-events: none !important }` (`style.css`); 5-viewport Playwright passed |
| 2 | High | Newly bought kombis missing `metropolitan` state | `purchaseNewVehicle()` omitted initial `metropolitan` block | Initialized `metropolitan` in `garage.ts`; 10–100 kombi stress suite passed |
| 3 | Medium | 25-kombi Mobile Chrome hit `121` DC (`> 120` gate) | `MAX_VISIBLE_LOCAL_3D_KOMBIS = 6` added +11 DC | Tuned cap to `5` (`harareThreeScene.ts`); confirmed `103 DC` desktop & `< 120` mobile |
| 4 | Medium | 100-kombi tick hit `27.66 ms` under parallel CPU load | O(V × E) `employees.find()` + double congestion pass | Map-indexed crew lookup + single congestion pass (`~19 ms/tick`) |
| 5 | Low | Legacy `V8 → V9` saves didn't auto-unlock owned-route districts | `deserializeSnapshot` initialized default Zone 1 districts only | Added owned-route district sync loop in `serializer.ts`; verified in `storyMapIntegration.test.ts` |
| 6 | Low | Narrow mobile `360×800` story pill touched KPI strip & tablet SVG oversized | Fixed `top: 124px` + unconstrained SVG height | Adjusted to `top: 152px` + `.metro-svg { max-height: 220px }`; visually verified |

---

## 18. Automated Verification Summary
- **Production Build (`npm run build`):** PASS (`tsc --noEmit && vite build`, `0` TypeScript errors, `6.15s` clean bundle).
- **Unit & Integration Tests (`npm run test`):** **26 / 26 test files · 102 / 102 tests PASS** (`0` skipped, `0` failed).
- **Browser E2E & Perf Tests (`npx playwright test`):**
  - `ke_d10_metropolitan_story.spec.ts` + `perf_drawcalls.spec.ts`: **7 / 7 PASS** across `chromium`, `firefox`, and `mobile-viewport-chrome`.
  - `ke_d2_routes.spec.ts` + `ke_d3_transport.spec.ts` regression sweep: **4 / 4 PASS** on `chromium`.
- **Static Architecture Audit:** **36 / 36 domain files clean** (`0` Three.js/DOM imports, `0` `Math.random()`).

---

## 19. Honest Residual Risks & Post-V1 Recommendations
1. **Physical iOS Safari & Real Mobile GPU Profiling:** Emulated Mobile Chrome passed cleanly, but real iPhone/iPad Safari WebGL memory, audio unlock gestures, and thermal FPS profiling still require a physical iOS device before public release.
2. **Outer-District 3D Sub-Maps (Post-V1):** Currently inner Harare CBD is rendered in full 3D while outer suburban highways/termini run faithfully via off-screen simulation + interactive SVG Metro Map. Future `V2` work can add switchable 3D terminal scenes for Chitungwiza Makoni and Mbare Musika reusing the exact same 3-tier simulation state.
3. **Vite Bundle Splitting:** `three-vendor` (`624 kB`) and main app chunk (`492 kB`) are clean and fast locally (`156 kB` / `132 kB` gzipped), and could optionally be lazy-split for Garage 3D Inspector on slow 3G mobile networks.

---

## 20. Final Product Owner Sign-Off Checklist
- [x] `KE-D9` Release Hardening Scenarios A–F & Anti-Exploit Bridge Cooldown passing
- [x] `KE-D10` 16-District Greater Harare World, 14 Corridors, 3-Tier Off-Screen Highway Simulation & Interactive SVG Map
- [x] `KE-D11` Six-Month Story Engine, 8 Original Harare Characters, Persistent Relationships, Track C District Unlocks, Non-Blocking Onboarding & Save Schema V9
- [x] `KE-D12` 10/25/50/100-Vehicle Scalability Stress Tests (`diff === 0` conservation & ledger), `< 120` WebGL DC across Chrome/Firefox/Mobile Chrome, and 5-Viewport Visual QA
- [x] V1 Frozen 3D Vehicle Models & `KE-VD1` Visual Identity fully preserved
- [x] Zero simulation-independence leaks & zero `Math.random()` in domain modules
