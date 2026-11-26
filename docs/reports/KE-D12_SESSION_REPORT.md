# Kombi Empire — Assignment KE-D12 Session Report

- **Assignment:** `KE-D12` — Metropolitan Scalability Stress Testing (10/25/50/100 Kombis), Hot-Path Optimization & 5-Viewport Cross-Browser Visual QA
- **Status:** **ACCEPTED**
- **Branch:** `main`
- **Date:** 2026-11-26

---

## 1. Executive Summary
`KE-D12` stress-tested Kombi Empire at full metropolitan scale (`10`, `25`, `50`, and `100` active kombis across all 16 Greater Harare districts and 14 corridors), fixed real engineering defects discovered during stress & responsive testing, and verified cross-browser & 5-viewport visual compliance (`1280×720`, `1920×1080`, Tablet `820×1180`, Mobile `390×844`, and Narrow Mobile `360×800`).

## 2. Real Defects Caught & Fixed During Stress & Cross-Browser QA
1. **Newly Purchased Vehicle Metropolitan Init (`src/game/vehicles/garage.ts`):** `purchaseNewVehicle()` initially omitted `vehicle.metropolitan`, leaving newly bought dealership kombis uninitialized until route reassignment. Fixed so every purchased kombi initializes its `local_3d` / `offscreenLegDistanceKm` state cleanly.
2. **Legacy V8 → V9 Owned-Route District Sync (`src/game/persistence/serializer.ts`):** Legacy saves with owned routes outside starter defaults now automatically ensure their corresponding districts are unlocked in `metropolitanWorld`.
3. **100-Kombi Tick Latency O(N²) Hot Path (`staffManager.ts`, `engine.ts`, `congestion.ts`):** Stress-testing 100 active kombis + 106 employees surfaced `27.66 ms/tick` due to O(V × E) `employees.find()` inside `computeVehicleCrewEffects()` and double `recomputeCongestion()` per substep. Refactored to O(V) `Map`-indexed crew lookup + single substep congestion refresh + `Map`-indexed corridor lookup, cutting 100-kombi runtime from `3.42s → 2.39s` (`~19 ms/tick` even under full 26-file parallel CPU load) and 5-day simulation runtime from `11.7s → 6.7s`.
4. **Mobile/Tablet Pointer Interception Bug (`src/style.css`):** `#hud-root > * { pointer-events: auto }` had higher CSS specificity than `.save-toast { pointer-events: none }`, allowing the hidden toast container to intercept taps over the bottom navigation rail on `820×1180` and `390×844`. Fixed via `#hud-root > .save-toast { pointer-events: none !important; }`.
5. **25-Kombi Draw-Call Budget Cap (`harareThreeScene.ts`):** At 25 simultaneous kombis on Mobile Chrome, `MAX_VISIBLE_LOCAL_3D_KOMBIS = 6` hit `121` DC (`+2` DC over `< 120` budget). Tuned to `MAX_VISIBLE_LOCAL_3D_KOMBIS = 5` (`-11` DC), locking 25–100-kombi city-scale scenes strictly below `< 120` DC (`103` DC measured on Desktop Chrome).
6. **Narrow Mobile (`360×800`) Onboarding Pill Overlap & Tablet SVG Map Scaling (`src/style.css`):** Visual inspection of screenshots caught the mobile story pill touching the bottom of the topbar KPI strip and oversized SVG height on Tablet `820×1180`. Fixed (`top: 152px`, `.metro-svg { max-height: 220px }`) and verified via fresh re-captured screenshots.

## 3. Scalability & Performance Evidence
| Test / Scenario | Vehicles | Result | Passenger Diff | Ledger Diff | Avg Tick / Steady DC |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Vitest `metropolitanScalability` | 10 | **PASS** | `0` | `0` | `< 11 ms/tick` (parallel) |
| Vitest `metropolitanScalability` | 25 | **PASS** | `0` | `0` | `< 11 ms/tick` (parallel) |
| Vitest `metropolitanScalability` | 50 | **PASS** | `0` | `0` | `< 13 ms/tick` (parallel) |
| Vitest `metropolitanScalability` | 100 (+ Save V9 round-trip) | **PASS** | `0` | `0` | `~19 ms/tick` (`< 25 ms` gate) |
| Playwright Chrome (`1280×720`) | 25 active kombis | **PASS** | `0` | `0` | **`103` steady DC** (`< 120`) |
| Playwright Chrome (`perf_drawcalls`) | Rank L3 + 4 Structs + Overlay | **PASS** | — | — | **`89` init / `106` dev DC** |
| Playwright Firefox (`perf_drawcalls`) | Rank L3 + 4 Structs + Overlay | **PASS** | — | — | **`87` init / `106` dev DC** |
| Playwright Mobile Chrome (`perf_drawcalls`) | Rank L3 + 4 Structs + Overlay | **PASS** | — | — | **`87` init / `97` dev DC** |

## 4. Test Totals & Static Integrity
- **Vitest Suite:** **26 / 26 test files · 102 / 102 tests passing** (`npm run test`).
- **Static Independence & Determinism Audit:** **0 renderer/DOM imports** and **0 `Math.random()` calls** across all **36** pure-TS domain files (`simulation`, `economy`, `vehicles`, `routes`, `employees`, `construction`, `competitors`, `events`, `progression`, `world`, `story`, `persistence/serializer.ts`).
- **5-Viewport Visual QA:** Verified pixel-clean with `0` horizontal overflow and `0` console/page errors at `1280×720`, `1920×1080`, `820×1180`, `390×844`, and `360×800`.
