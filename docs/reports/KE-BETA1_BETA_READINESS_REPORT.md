# Kombi Empire — `KE-BETA1` Beta Readiness, Campaign, Economy & Game Quality Report

- **Milestone:** `KE-BETA1` — Beta Readiness, Fresh-Device Launch, New Campaign, Economy Balance, Driving Mastery & Iconic Harare Landmarks (`ADR-018`)
- **Date:** 2026-11-26
- **Status:** **`ACCEPTED`** *(Local repository verified; public deployment to `https://timire.co.zw/kombi-empire` intentionally kept ON HOLD pending Product Owner review)*
- **Baseline Commit:** `e7f1647` (`KE-VD2: The Real Harare World`)

---

## 1. Executive Verdict

Kombi Empire has transitioned from a systems-and-driving prototype into a cohesive, fresh-device-ready **Closed Beta** build. Every brand-new device with zero local saves now opens into an authentic 06:00 AM Harare First-Launch Experience instead of dropping players into a preloaded `$11,200`, 3-kombi developer sandbox. Players name their operator company, choose an Operator Background with distinct starting trade-offs, select a protected save slot (or sign in to restore a cloud save), and build upward from a single battered 1998 Toyota HiAce H100 (`"First Light"`) on one Mbare–CBD corridor.

All **34 Vitest suites (`126 / 126` tests)**, all **10 executed cross-browser Playwright tests** across Desktop Chrome, Desktop Firefox, and Mobile Chrome, the **46-file pure-TS domain independence audit (`0` leaks)**, and **desktop + mobile visual QA inspections** pass with zero regressions and Management Mode holding strictly below the `120` draw-call budget (`95–103` DC).

---

## 2. Baseline Audit & Adopted Design Research (`docs/26_KE_BETA1_DESIGN_AND_AUDIT.md`)

Before modifying code, we audited commit `e7f1647` and identified six structural prototype gaps:
1. **Preloaded Sandbox on Fresh Devices:** First-time players inherited 3 kombis, 3 routes, `$11,200` cash, and Tier 2 (*The Operator*) status.
2. **No Opening Framing or Save-Slot Protection:** Players had no company-naming or origin screen, and overwriting a slot carried no warning or rolling backup.
3. **Weak First-Hour Economy Tension:** Starting with 3 profitable routes masked cashflow trade-offs and early milestone excitement.
4. **Shallow Character Stakes:** The 8 Harare cast members had dialogue and relationship scores, but high standing did not unlock distinct mechanical perks.
5. **Generic Driving Missions & No Earned Skill Progression:** Driving contracts lacked failure constraints, anti-farming cooldowns, or persistent driving mastery.
6. **Silent Mechanical Cues & Sparse Skyline Landmarks:** Driving lacked ignition, gear-shift, pothole, collision, wrong-way, and rain sound cues, and major Harare landmarks were absent from the 1:1 OSM skyline.

Design principles were selectively adapted from *Euro Truck Simulator 2* (earned skill mastery + constrained jobs), *Stardew Valley* (character standing unlocking real utility), *Two Point* management sims (tight early unit economics + clear cashflow feedback), and roguelite run framing (meaningful origin trade-offs + anti-softlock recovery without free handouts).

---

## 3. Genuine Fresh-Device Experience & From-Zero `fresh_beta` Mode

| Dimension | Legacy Dev Sandbox (`classic_sandbox`) | Closed Beta Fresh Start (`fresh_beta`) |
| --- | --- | --- |
| **Opening Flow** | Drops straight into live running city | Pauses cleanly at Day 1 06:00 AM and opens `CampaignLaunchModal` |
| **Starter Fleet** | 3 kombis across 3 corridors | **1 battered 1998 H100 (`"First Light"`, `68%` condition, `0` pax, `0` trips)** |
| **Starter Routes** | 3 owned corridors | **1 corridor (`Mbare ↔ CBD`)** |
| **Starting Cash** | `$11,200` | **`$1,250`–`$1,950`** depending on chosen Operator Origin |
| **Starter Staff** | 5 staff | **2 staff (1 driver + 1 conductor, `$36/day` payroll)** |
| **Starting Tier** | Tier 2 (*The Operator*) | **Tier 1 (*Hustler*)** with 2 early stepping-stone milestones |
| **Lifetime Revenue** | Pre-populated operational state | **`$0.00`** |

### Operator Backgrounds (`src/game/simulation/types.ts`, `src/game/simulation/engine.ts`)
1. **Mbare Rank Protégé (`rank_protege`):** `$1,250` cash, `40` reputation, strong opening standing with Auntie Mai Rudo (`+16` trust boost toward Trusted Ally boarding perk).
2. **Tee's Apprentice (`mechanic_protege`):** `$1,450` cash, healthier starter H100 (`78%` condition), strong opening standing with Tee Moyo (`+18` trust boost toward `-10%` repair discount).
3. **Diaspora Savings Hustler (`savings_hustler`):** `$1,950` working cash, `34` reputation, neutral rank politics — faster liquidity for route licensing, higher early reputation climb.

### Implementation Files
- [campaignLaunchModal.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/ui/campaignLaunchModal.ts)
- [engine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/simulation/engine.ts)
- [catalog.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/vehicles/catalog.ts)
- [roster.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/employees/roster.ts)
- [progressionEngine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/progression/progressionEngine.ts)

---

## 4. Save Slot Safety, Rolling Backups & Cloud Continuity

- **Fresh-Device Auto-Detection:** `hasAnyLocalSave()` in [storage.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/persistence/storage.ts) determines whether to launch `CampaignLaunchModal` (fresh device) or seamlessly continue the player's active slot on reload.
- **Two-Step Overwrite Protection:** Selecting an occupied Campaign Slot in `CampaignLaunchModal` triggers a high-contrast crimson overwrite warning (`data-testid="cl-overwrite-warning"`) requiring explicit second confirmation before replacing an empire.
- **Automatic Rolling Backups (`backup_<slotId>`):** Before overwriting any existing slot, `saveGameToLocalStore()` snapshots the previous valid state into a rolling backup key. If a primary slot ever fails checksum or schema validation on load, `loadGameFromLocalStore()` automatically falls back to the rolling backup, and `Cashflow → Saves` exposes a manual **`Restore Backup`** button.
- **Dual Autosave & Cloud Restore Dismissal:** Active campaigns autosave to both `autosave` and the active named slot (`slot-1..3`). Signing into a cloud account on a brand-new device automatically restores the cloud save and dismisses the first-launch modal cleanly.

---

## 5. Grounded Zimbabwean Campaign & Tangible Relationship Perks

Re-authored Chapters 1–2 (*One Key, One Bay* and *Two Kombis, Half the Sleep*) in [chapters.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/story/chapters.ts) to match the tense from-zero 1-kombi climb, and deepened all 8 Harare characters in [characters.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/story/characters.ts) with authentic motives, flaws, secrets, and mechanical **`Trusted Ally` (`>= 50` standing)** perks calculated deterministically in [storyEngine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/story/storyEngine.ts):

| Character | Role | Mechanical Trusted Ally Perk (`>= 50` Standing) |
| --- | --- | --- |
| **Auntie Mai Rudo** | Mbare Rank Elder | `+6%` faster passenger boarding speed at rank bays |
| **Tee Moyo** | Veteran Mechanic | **`-10%` workshop repair discount** (live-wired into `engine.repairVehicle()`) |
| **Chipo Dube** | Microfinance Manager | `+35` credit score boost for earlier fleet financing |
| **Big Sam Ncube** | Senior Driver | `-8%` crew fatigue accumulation |
| **Tariro Mupfumi** | Commuter Advocate | `+5%` commuter patience & reputation protection |
| **Inspector Makoni** | VID / Compliance Officer | Faster VID compliance clearance & lower friction |
| **Blessing Gondo** | Rival Operator | Negotiable truce leverage in route disputes |
| **Chairman Macheso** | HCOA Chairman | Stronger association political leverage |

---

## 6. Economy Curve, Balance Testing & Anti-Softlock Protection

Tested via [keBeta1EconomyAndFreshStart.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/keBeta1EconomyAndFreshStart.test.ts):
- **Tight Yet Winnable Early Loop:** Starting with 1 H100 (`"First Light"`) and `$1,250–$1,950` working cash yields real operating revenue over Days 1–3 while fuel, maintenance, and `$36/day` starter payroll keep every dollar meaningful.
- **Stepping-Stone Milestones:** Added `ms_first_second_route` (*Second Corridor*) and `ms_second_kombi` (*Two-Kombi Fleet*) so players feel immediate, earned momentum before chasing Tier 2–5 Empire expansion.
- **Honest Anti-Softlock Guard:** When company cash drops below `$900`, Driving Mode unlocks the **`Hustler Cashflow Shuttle`** (a short, earned CBD–Mbare fare run with real driving effort) alongside the existing `Emergency Bridge` micro-loan (`< $500`), preventing dead-end bankruptcy without injecting free cheat cash.
- **Anti-Farming Exploit Controls:** `contractCooldownByDay` prevents re-running the same high-paying driving contract repeatedly on the same game day, while passenger conservation (`diff === 0`) and financial ledger reconciliation (`diff === 0`) remain invariant across all 126 automated tests.

---

## 7. Earned Driving Mastery, 7 Constrained Contracts & Expanded Audio

### Driving Mastery (`src/game/driving/drivingMastery.ts`, persisted in `SaveSnapshotV12`)
Four skill tracks (`Lv. 1–5`) earned strictly from actual driving behavior:
1. **Smooth Operator** — clean km driven without collisions or pothole slams (reduces driving wear).
2. **Harare Navigator** — real contracts completed and outer Harare districts explored (boosts contract payouts).
3. **Diesel Saver** — steady throttle / eco-speed driving (reduces driving fuel burn).
4. **Lawful Pro** — compliant ZRP/VID roadblock passes and zero wrong-way violations (reduces inspection friction).

### 7 Constrained Harare Driving Contracts (`src/game/driving/drivingSession.ts`)
1. **Harare Route Recon** (CBD → Avondale, `4.77 km`)
2. **Peak Commuter Express** (Mbare → CBD, **requires `>= 8` real passengers onboard**)
3. **Tee's Urgent Spares Run** (CBD → Southerton, **max `65 km/h` speed cap**, grants `+10` Tee Moyo trust)
4. **Borrowdale VIP Charter** (CBD → Borrowdale, **zero-damage integrity constraint**)
5. **Tariro's Glen View Corridor Survey** (CBD → Glen View)
6. **Seke Highway 22 km Endurance** (CBD → Chitungwiza, full 1:1 `22.64 km` arterial run)
7. **Hustler Cashflow Shuttle** (anti-softlock emergency hustle contract unlocked when cash `< $900`)

### Expanded Procedural WebAudio & Mix Controls (`src/game/audio/harareAudio.ts`)
- Independent persisted **Master**, **UI & World SFX**, and **Diesel Engine** volume sliders in `Cashflow → Saves`.
- Synthesized `playEngineStart()`, `playGearShift()`, `playPotholeThump()`, `playCollisionImpact()`, `playWrongWayBeep()`, `playPassengerChime()`, and procedural pink-noise `updateRainAmbience()` driven per-frame by `drivingSession.lastAudioPulses`.

---

## 8. Blender 4.5 Iconic Harare Hero Landmarks

Authored in Blender 4.5 (`assets/source/blender/scripts/build_harare_landmarks_beta1.py`), studio-rendered and visually inspected in [qa_harare_landmarks_beta1.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta1/blender/qa_harare_landmarks_beta1.png), registered in [assetRegistry.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/assets/assetRegistry.ts), and mounted at real 1:1 Harare GPS coordinates inside `mountIconicHarareLandmarks()` in [harareDrivingScene.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/rendering/three/driving/harareDrivingScene.ts):

1. **Reserve Bank of Zimbabwe Tower** (`landmark_reserve_bank.glb`, `153.4 KB`) — tapered fluted concrete/glass high-rise silhouette along Samora Machel Ave.
2. **Eastgate Centre** (`landmark_eastgate_centre.glb`, `91.7 KB`) — iconic biomimetic termite-mound terracotta-and-stone passive-cooling chimneys on Robert Mugabe Rd / 2nd St.
3. **Mbare Musika Water Tower & Arch** (`landmark_mbare_water_tower.glb`, `37.0 KB`) — steel-truss elevated water tank and market gateway welcoming Mbare commuters.
4. **Borrowdale Village Gateway Arch** (`landmark_borrowdale_arch.glb`, `59.2 KB`) — northern suburb masonry pavilion arch along Borrowdale Rd.

---

## 9. Verification Evidence (Commands & Actual Outputs)

### A. Production Build (`npm run build`)
- Command: `npm run build` (`tsc --noEmit && vite build && tsc -p tsconfig.server.json`)
- Result: **PASS** (`0` TypeScript errors across client & server; built in `19.71s`; `play.js` `212.50 kB` gzip, `three-vendor.js` `156.43 kB` gzip, `play.css` `14.66 kB` gzip).

### B. Full Automated Unit & Integration Test Suite (`npx vitest run --maxWorkers=2`)
- Result: **PASS — 34 / 34 test files · 126 / 126 tests PASS** (`0` failed), including:
  - `tests/integration/keBeta1EconomyAndFreshStart.test.ts` (`3/3` PASS: fresh origins, multi-day balance & anti-softlock, Driving Mastery + constrained contracts + Tee `-10%` repair discount + anti-farming exploit checks + Save V12 round-trip)
  - `tests/integration/metropolitanScalability.test.ts` (`4/4` PASS: 10, 25, 50, and 100 active kombis `< 25 ms/tick` with `diff === 0` conservation & ledger reconciliation)
  - `tests/integration/accountCloudSecurity.test.ts` (`4/4` PASS)
  - `tests/unit/openWorldDriving.test.ts` (`4/4` PASS)
  - `tests/unit/complianceAndEnforcement.test.ts` (`4/4` PASS)

### C. Pure-TS Simulation Independence Audit
- Scope: All `46` pure-TS domain modules across `simulation`, `economy`, `vehicles`, `routes`, `employees`, `construction`, `competitors`, `events`, `compliance`, `politics`, `operations`, `progression`, `story`, `driving` (excluding browser `drivingInput.ts` adapter), `world`, and `persistence/serializer.ts`.
- Output: **`PURE_TS_AUDIT files=46 leaks=0`** (zero imports from `three`, `pixi`, `react`, and zero references to `document.`, `window.`, `HTMLElement`, `CanvasRenderingContext2D`).

### D. Cross-Browser Playwright QA & Draw-Call Parity
Command: `npx playwright test tests/browser/fresh_device_beta_qa.spec.ts tests/browser/open_world_driving_qa.spec.ts tests/browser/perf_drawcalls.spec.ts tests/browser/welcome_and_launch.spec.ts`

| Browser Project | `fresh_device_beta_qa` | `open_world_driving_qa` | `perf_drawcalls` (Init / Dev L3) | `welcome_and_launch` | Console Errors |
| --- | --- | --- | --- | --- | --- |
| **Desktop Chromium** | **PASS** (`59.0s`) | **PASS** (`44.4s`) | **PASS** (`97` DC / `103` DC `< 120`) | **PASS** (`13.7s`) | `0` |
| **Desktop Firefox** | **PASS** (`1.2m`) | **PASS** (`1.2m`) | **PASS** (`97` DC / `103` DC `< 120`) | *(desktop-chrome scoped)* | `0` |
| **Mobile Chrome (`390×844`)** | **PASS** (`47.9s`) | **PASS** (`1.5m`) | **PASS** (`95` DC / `101` DC `< 120`) | *(desktop-chrome scoped)* | `0` |

**Total:** **10 passed, 2 intentionally project-scoped skipped, 0 failed (`7.4m`).**

---

## 10. Visual QA Bugs Caught & Fixed Before Sign-Off

Direct visual inspection of our initial screenshots and mobile Playwright execution surfaced **3 real defects**, all fixed and re-verified:
1. **Mobile `.drv-drawer` Topbar Overlap:** On mobile/touch viewports (`<= 900px` / `pointer: coarse`), `.drv-drawer` (`top: 76px`) was declared after the media query in `src/style.css`, covering the wrapped `MANAGE EMPIRE` button. Fixed by placing the mobile `.drv-drawer` override (`top: 132px; left: 10px; right: 10px`) after the base rule and verifying clean drawer open/close/exit on `mobile-viewport-chrome`.
2. **Phantom Promotion Banner & `-$9,950` Cash Delta on Day 1 Fresh Start:** Resetting the engine from default `classic_sandbox` (`$11,200`, `the_operator`) to `fresh_beta` (`$1,250`, `hustler`) caused `main.ts` and `hud.ts` visual diff trackers to flash a false `ENTREPRENEURIAL PROMOTION: Hustler` ribbon and red `-$9,950` chip on Minute 1. Fixed via `syncLiveFeedbackTrackers()` in `src/main.ts` and `hud.resetVisualDiffTrackers()` in `src/game/ui/hud.ts` across fresh starts, slot loads, and cloud restores — re-verified in the updated screenshots.
3. **Topbar Fleet Singular/Plural Grammar:** Updated `1 Kombis` → `1 Kombi` vs `N Kombis` in `src/game/ui/hud.ts`.

---

## 11. Visually Verified Screenshot Gallery

- **Blender 4.5 Hero Landmarks Studio QA:** [qa_harare_landmarks_beta1.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta1/blender/qa_harare_landmarks_beta1.png)
- **Desktop Fresh-Device Opening Experience:** [01_fresh_device_opening_desktop.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta1/game/01_fresh_device_opening_desktop.png)
- **Day 1 From-Zero Management (`US$1,250`, `1 Kombi`, `"First Light"` at Bay 1):** [02_day1_from_zero_management.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta1/game/02_day1_from_zero_management.png)
- **Saves, Campaign Slots & Audio Mix Controls:** [03_saves_and_audio_mix.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta1/game/03_saves_and_audio_mix.png)
- **Two-Step Overwrite Confirmation Guard:** [04_overwrite_confirmation_guard.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta1/game/04_overwrite_confirmation_guard.png)
- **Driving Mastery & 6+ Constrained Harare Contracts Drawer:** [05_driving_mastery_and_contracts.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta1/game/05_driving_mastery_and_contracts.png)
- **Mobile (`390×844`) Fresh-Device Opening (`<= 2 px` overflow):** [06_fresh_device_opening_mobile.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta1/game/06_fresh_device_opening_mobile.png)

---

## 12. Honest Limitations & Deferred Post-Beta Items

1. **Public Production Deployment Still ON HOLD:** Per Product Owner directive, `KE-BETA1` has been verified and committed locally on `main` only; `https://timire.co.zw/kombi-empire` has not been overwritten yet.
2. **Chapters 3–12 Full Prose Polish:** Chapters 1–2 were fully re-authored for the from-zero 1-kombi start and all 8 characters have full profiles + Trusted Ally perks; deeper side-story branching scenes for late Chapters 6–12 remain a natural post-beta content expansion.
3. **Real Recorded Ambient Audio Stems:** Current audio uses 100% zero-license procedural WebAudio synthesis (diesel engine RPM, horn, gear shift, pothole thump, collision, rain pink noise, UI chimes) with independent mix sliders; optional CC0/original recorded Zimbabwean street ambience can be layered post-beta.
4. **Playwright 100-Kombi Tick Sensitivity Under Heavy Parallel CPU Load:** `metropolitanScalability.test.ts` runs comfortably at `~15–19 ms/tick` (`< 25 ms` target) under normal concurrency (`--maxWorkers=2`), though saturating all Windows CPU threads simultaneously right after a full Vite build can push the 100-kombi tick slightly over `25 ms`.
