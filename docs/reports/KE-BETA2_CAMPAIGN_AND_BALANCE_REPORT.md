# Kombi Empire — `KE-BETA2` Campaign Depth, Gameplay Retention & Long-Term Balance Report

- **Milestone:** `KE-BETA2` — Campaign Depth, Persistent Consequences, Gameplay Retention & 180-Day Economy Balance (`ADR-019`)
- **Date:** 2026-11-26
- **Git Baseline:** `67ebfe8` (`KE-BETA1`)
- **Status:** **`ACCEPTED WITH HONEST CLOSING NOTES`** *(All `KE-BETA2` engineering, Act I playable campaign, persistent consequences, 180-day 10-archetype balance, and cross-browser QA gates passed locally; public deployment to `https://timire.co.zw/kombi-empire` remains ON HOLD pending Product Owner review)*

---

## 1. Critical Code Audit Findings (Baseline `67ebfe8`)

Inspecting the actual TypeScript implementation at `67ebfe8` (rather than trusting prior milestone summaries) exposed **seven concrete prototype gaps** that directly guided `KE-BETA2`:

1. **Dead Story Flags (`0` Consumers):** `storyState.flags` (`ch1_brand_fair`, `ch1_brand_hustle`, `ch2_crew_first`, `ch3_charter_signed`, `ch4_gold_safety`, etc.) were saved in state and never read by any simulation, economy, compliance, or driving module.
2. **Display-Only Character Perks (5 of 6 Unwired):** `computeStoryRelationshipPerks()` computed 6 perks, but only Tee Moyo's `-10%` repair discount was wired in `engine.ts`. Mai Rudo's boarding bonus, Chipo's credit boost, Big Sam's fatigue relief, Tariro's patience boost, and Inspector Makoni's VID inspection relief had zero runtime effect.
3. **Hardcoded `/6 Chapters` UI Bug:** `hud.ts` rendered `Ch.X/6` and `X/6 Chapters` even though `chapters.ts` contained 12 chapters.
4. **Thin Single-Choice Binary Chapters:** Chapters 1–4 had one binary decision each (predominantly "spend cash for +Rep" vs "take cash for -Rep"), zero mid-chapter character relationship events, zero reactive callbacks to prior choices, and zero management-to-driving contract unlocks.
5. **Linear Vehicle Hierarchy:** `newer_hiace` (`$15/day` maintenance) strictly dominated `standard_hiace` (`$18/day`) and `old_hiace` (`$22/day`) on every operational stat, removing strategic fleet-composition trade-offs.
6. **Severe Uncaught Long-Term Economy Defects (Exposed by 180-Day Runs):**
   - **Daily-Challenge Cash Printer:** `dailyChallengeEngine.ts` paid `~$380–$445/day` in automatic challenge cash on 1 kombi — 6× larger than real kombi operating net (`+$50–$75/day`).
   - **5-Day Bald-Tyre Wear:** `complianceEngine.ts` applied `-1.15/trip` tyre wear, turning fresh tyres bald (`15%`) in 6 days and triggering VID off-road restrictions on Day 7.
   - **Reputation Collapse on Route Expansion:** `transportConfig.ts` (`0.008` abandonment penalty × `0.38` unserved corridor demand) crashed every careful operator's Reputation to `12` as soon as they licensed a corridor ahead of buying another kombi.
   - **Unrepayable Mid-Game Loan Terms:** `fleet_expansion_facility` (`$435/day` over 16d) and `terminal_growth_bond` (`$600/day` over 24d) outstripped realistic multi-kombi net cashflow.
7. **Rubber-Stamp Ending & Disconnected Progression:** Chapter 12 let any player pick any ending regardless of actual performance, and `Story`, `Driving Mastery`, `Allies`, `Districts`, and `Empire` lacked a single unified progression view.

---

## 2. Campaign Architecture & Playable Act I (Chapters 1–4)

### Clearly Distinguished Scope
- **Fully Authored Playable Act I (Chapters 1–4, `arcTier: 'playable_act1'`):** Complete playable opening arc with grounded Zimbabwean stakes, 3-choice dilemmas, reactive chapter briefs & dialogues referencing earlier choices, 4 mid-chapter Character Relationship Events (`secondaryDecision`), live mechanical consequences, and a genuine Act I Payoff (*The Harare Tribune & Corridor Reckoning*).
- **Coherent Act II–IV Structured Framework (Chapters 5–12, `arcTier: 'structured_framework'`):** Documented and playable progression milestones, strategic choices, district unlocks, and 5 legacy charters leading into Endless Sandbox, transparently distinguished in the UI and Chronicle rather than misrepresented as fully branched prose chapters.

### Implemented Act I Arc (`src/game/story/chapters.ts`, `src/game/story/storyEngine.ts`)
| Chapter | Opening & Reactive Hook | Primary Decision (3 Strategic Paths) | Mid-Chapter Character Event (`secondaryDecision`) | Real Unlocks & Payoff |
| --- | --- | --- | --- | --- |
| **Ch. 1 · One Key, One Bay** | 06:00 AM Bay 1 inheritance of Uncle Tendai's battered H100 `"First Light"` | **Tee's Spanner Tab:** Honor Tab & Fair Fares (`-$120`) vs Chipo Sacco Split (`-$50`, `+15` credit) vs Defer Tab & Market Charter (`+$150`, `+8%` repair markup) | **Tariro's 05:30 AM Clinic Shift:** Pledge Early Coverage (`-$40`, unlocks *Tariro Clinic Express* driving contract) vs Peak-Only Margin (`-3%` fuel, `-3%` patience) | Unlocks **Southerton Industrial** & **Highfield** |
| **Ch. 2 · Two Kombis, Half the Sleep** | *Reacts to Ch.1!* If you deferred Tee's tab, Tee explicitly calls out the unpaid `$120` markup | **Big Sam's Crew Standards:** Rested Shifts (`-$220`) vs **Reconcile Tee's Tab + Crew** (`-$300`, clears `+8%` markup!) vs Strict Cash Targets (`+$180`, `+3` daily fatigue) | **Kuda Chari's Driver Poaching:** Crew Loyalty Stipend (`-$140`) vs Informal Bay Truce (`-14%` rival aggression, `-3%` Mai Rudo priority) vs Chairman Gondo Mediation (`-5%` rank fees) | Unlocks **Westgate** commercial corridor |
| **Ch. 3 · There Is a Price for Every Route** | *Reacts to Ch.2!* Calls back Gondo's mediation favor or Kuda's expiring bay truce | **HCOA vs Commuters vs Independent:** Formal HCOA Charter (`-12%` rank fees, unlocks *HCOA Delegate Transfer*) vs Tariro Commuter Pact (`+6%` demand, `+5%` rank fees) vs Independent Maverick (unlocks *Kuda Corridor Duel*) | **Tee's Southerton Hydraulic Lift:** Co-Invest (`-$320`, `-8%` repairs & `-5%` upkeep) vs Chipo–Tee Micro-Lease (`$0`, `-4%` repairs & `+18` credit) vs Arm's-Length | Unlocks Zone 3 (**Budiriro, Kuwadzana, Dzivarasekwa, Mount Pleasant UZ**) |
| **Ch. 4 · The Fleet That Almost Broke You** | *Reacts to Ch.3!* Connects independent rivalry or HCOA scrutiny to Makoni's VID blitz | **VID Safety Audit & Financing:** Full VID Overhaul (`-$420`, VID shield, unlocks *Makoni Inspection Run*) vs Chipo Audited Fuel & Credit Covenant (`-$150`, `+30` credit, `-4%` fuel) vs Lean Cash Preservation (`+$200`, `-6%` upkeep) | **Act I Payoff — Harare Tribune Reckoning:** Claim your Act I Identity (*People's Rank Carrier* vs *Commercial Fleet Builder* vs *Harare Road Captain*) | Completes **Act I**, unlocks Zone 4 (**Mabvuku, Tafara, Borrowdale**) |

---

## 3. Persistent Choice & Consequence Engine (`src/game/story/consequences.ts`)

Every choice flag and every Trusted Ally relationship perk (`>= 50` standing) is now calculated deterministically by `computeCampaignConsequences(storyState)` and executed live inside `SimulationEngine` (`engine.ts`), `takeLoanOffer()` (`loans.ts`), and `HarareDrivingSession` (`drivingSession.ts`):
- **Boarding Speed (`boardingSpeedMult`):** Mai Rudo Ally (`+6%`), Ch.1 Fair Service (`+4%`), Act I People's Rank Carrier (`+5%`), Ch.2 Kuda Bay Truce (`-3%`).
- **Workshop Repairs (`repairCostMult`):** Tee Moyo Ally (`-10%`), Ch.1 Fair Service (`-5%`), Ch.1 Unpaid Tab (`+8%` until squared in Ch.2!), Ch.3 Southerton Lift (`-8%`), Ch.3 Micro-Lease (`-4%`).
- **Credit Capacity (`creditScoreBonus`):** Chipo Dube Ally (`+35`), Ch.1 Sacco Split (`+15`), Ch.3 Micro-Lease (`+18`), Ch.4 Bank Covenant (`+30`), Act I Commercial Builder (`+25`).
- **Crew Fatigue (`crewFatigueDailyDelta`):** Big Sam Ally (`-4.0/day`), Ch.2 Crew Standards (`-3.5/day`), Ch.2 Loyalty Pact (`-2.5/day`), Ch.2 Cash Targets (`+3.0/day`).
- **Commuter Demand & Patience:** Tariro Ally (`+5%` patience), Ch.1 Clinic Pledge (`+6%` patience, `+3%` demand), Ch.3 Commuter Pact (`+8%` patience, `+6%` demand).
- **Rank Fees, Fuel, Compliance & Rival Aggression:** HCOA Charter (`-12%` rank fees, `-12%` rival pressure), Gondo Mediation (`-5%` rank fees), Makoni Ally / Ch.4 VID Gold (`complianceShieldActive`), Ch.4 Bank Covenant (`-4%` fuel), Ch.1 Peak-Only (`-3%` fuel).
- **Exploit & Integrity Guards:** Duplicate decision submission is blocked (`resolvedDecisionIds`), conditional choices enforce `requiresFlag`/`excludesFlag`, `clearFlags` cleanly settles prior debts, and all flags/consequences survive Save V12 reload without re-firing rewards.

---

## 4. Expanded Story-Gated Driving Contracts & Fair Failure Recovery

Expanded [drivingSession.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/driving/drivingSession.ts) and [drivingHud.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/ui/drivingHud.ts) from 7 to **11 varied contracts** connecting management decisions directly to open-world driving:
- **4 Story-Choice-Unlocked Contracts:** *Tariro's 05:30 Clinic Express* (`240s` timer, unlocked by Ch.1 Clinic Pledge), *HCOA Delegate Transfer* (zero damage + max `70 km/h`, unlocked by Ch.3 HCOA Charter), *Kuda's Highfield Turnaround Duel* (`260s` timer, unlocked by Ch.3 Independent Path), and *VID Gold Safety Showcase* (zero damage + `75%+` condition, unlocked by Ch.4 VID Gold Audit).
- **Emergency Limp-Home Recovery:** Automatically unlocks when vehicle condition drops `< 55%` (limp to Southerton Workshop below `45 km/h` for a `\$110` tow-fee rebate + Tee trust).
- **Fair Failure Explanation & 1-Click Recovery:** Breaking a zero-damage, max-speed, time-budget, or condition rule displays the exact cause in the HUD (`FAILED: ...`) with zero crushing fines and immediate **`RETRY`** / **`SWITCH`** buttons (`session.retryActiveContract()`).

---

## 5. 180-Day 10-Archetype Economy Simulation & Calibrated Results

### Methodology
We built [keBeta2LongTermEconomy.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/keBeta2LongTermEconomy.test.ts) running the **real, unmocked `SimulationEngine`** in `fresh_beta` mode for **180 full in-game days** (`43,200` ticks / `259,200` substeps per run) across **10 distinct player archetypes** (`seed = 2026`) plus **3 additional deterministic seeds (`101`, `404`, `909`)** over 90 days.

### Evidence-Based Balance Fixes Applied from First Run
1. **Daily Challenge Calibration (`dailyChallengeEngine.ts`):** Reduced automatic daily challenge payouts from `\$380–\$445/day` down to `\$80–\$120/day` supplementary bonuses so farebox profit minus operating costs drives progression.
2. **Realistic Compliance Wear (`complianceEngine.ts`):** Tuned trip wear (`tyres -0.38`, `brakes -0.30`, `lights -0.14` per trip) for a realistic ~18–25 day maintenance cycle instead of 5-day bald tyres.
3. **Fair Corridor Abandonment (`transportConfig.ts`):** Calibrated `abandonmentReputationPenaltyPerPax` (`0.008 -> 0.003`) and `unservedCorridorDemandFactor` (`0.38 -> 0.14`) so licensing a new route no longer craters Reputation to `10`.
4. **Repayable Commercial Loan Terms (`loans.ts`):** Extended `fleet_expansion_facility` (`29d @ \$240/day`) and `terminal_growth_bond` (`40d @ \$360/day`) while preserving `micro_working_capital` legacy expectations.
5. **Authentic HiAce Vehicle Trade-offs (`catalog.ts`):** `old_hiace` (`\$4,500`, `\$18/day` upkeep), `standard_hiace` H200 Siyaya (`\$8,200`, **`\$16/day`** rugged lowest-upkeep workhorse), and `newer_hiace` 2018 Quantum (`\$14,500`, **`\$26/day`** executive upkeep — faster/higher comfort/fuel-efficient, rewarding premium corridors instead of universally dominating).

### Final Calibrated 180-Day Empirical Matrix (`seed = 2026`, `diff === 0` Conservation & Ledger Across Every Run)

| # | Player Archetype | Day 180 Cash | Net Worth | Debt | Lifetime Rev | Fleet | Routes | Rep | 2nd Route | 2nd Kombi | Distress Days | Bridges |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: |
| 1 | `poor_decision_maker` | `-\$12,068` | `-\$12,778` | `\$5,210` | `\$0` | `1` | `1` | `11` | `—` | `—` | `163` | `1` |
| 2 | `average_operator` | `\$24,655` | `\$42,655` | `\$0` | `\$94,353` | `4` | `4` | `100` | `Day 4` | `Day 59` | `1` | `1` |
| 3 | `careful_efficient` | `\$35,241` | `\$53,241` | `\$0` | `\$105,265` | `4` | `4` | `100` | `Day 4` | `Day 57` | `1` | `1` |
| 4 | `aggressive_expansion` | `\$37,240` | `\$64,240` | `\$0` | `\$151,018` | `6` | `5` | `100` | `Day 3` | `Day 15` | `0` | `1` |
| 5 | `driving_focused` | `\$48,770` | `\$62,270` | `\$0` | `\$103,973` | `3` | `3` | `100` | `Day 3` | `Day 31` | `0` | `0` |
| 6 | `management_focused` | `\$25,164` | `\$52,164` | `\$0` | `\$114,721` | `6` | `5` | `100` | `Day 4` | `Day 59` | `1` | `1` |
| 7 | `early_vehicle_buyer` | `\$41,037` | `\$59,037` | `\$0` | `\$121,813` | `4` | `4` | `100` | `Day 3` | `Day 11` | `2` | `1` |
| 8 | `debt_heavy_operator` | `\$31,968` | `\$49,968` | `\$0` | `\$104,510` | `4` | `4` | `100` | `Day 4` | `Day 53` | `1` | `0` |
| 9 | `staff_maint_first` | `\$30,445` | `\$48,445` | `\$0` | `\$103,365` | `4` | `4` | `100` | `Day 4` | `Day 58` | `1` | `0` |
| 10 | `skilled_route_optimizer` | `\$35,066` | `\$62,066` | `\$0` | `\$128,719` | `6` | `5` | `100` | `Day 4` | `Day 57` | `0` | `0` |

**Key Long-Term Takeaways:**
- **Earned Early Grind:** Debt-free operators earn their 2nd kombi around **Days 53–59** (or **Day 31** when actively driving contracts, or **Days 11–15** with leveraged financing) — no effortless Day 2 snowball.
- **Bad Decisions Truly Fail:** `poor_decision_maker` (overpricing + neglecting tyres/compliance) collapses to `-\$12,778` net worth and `11` Rep.
- **No Unavoidable Softlocks:** `early_vehicle_buyer` hits 2 tight distress days after borrowing early, uses recovery mechanics cleanly, pays off `\$0` remaining debt, and finishes healthy at `\$59,037` net worth.
- **Both Playstyles Thrive:** `driving_focused` (`\$62,270` NW, 3 kombis) and `management_focused` (`\$52,164` NW, 6 kombis) both achieve distinct, rewarding 6-month trajectories.

---

## 6. Unified Progression, Multi-Dimensional Legacy & Replayability

- **Unified Empire Progression (`src/game/ui/hud.ts`):** One glanceable overview linking Campaign Chapter (`Ch.X/12`), Entrepreneur Tier (`1–5`), Driving Mastery Rank, Active Trusted Allies (`X/6`), Greater Harare Districts Driven (`X/16`), Daily Challenges, Playstyle Badges, and Milestones.
- **6-Dimension Empire Legacy (`src/game/story/endings.ts`):** Evaluates Financial Discipline, Commuter Trust, Harare Relationships, Fleet & Depot Scale, Safety & Compliance, and Harare Road Mastery to recommend an earned Legacy Title and cite your actual defining decisions.
- **6 Post-Campaign Endless Mastery Challenges:** Optional long-term goals (*Every Road of Greater Harare 16/16*, *Debt-Free 10-Kombi Flagship*, *Council of Harare Legends 5+ Allies*, *Full HiAce Heritage Lineup*, *Harare Road Captain 10 Contracts*, *Citywide Gold Standard 85+ Rep / 8+ Routes*).

---

## 7. Build, Automated Tests & Cross-Browser Verification

| Verification Gate | Command / Scope | Result |
| --- | --- | --- |
| **Production Build** | `npm run build` (`tsc --noEmit && vite build && tsc -p tsconfig.server.json`) | **PASS** (`0` TS errors, built in `9.82s`) |
| **Pure-TS Independence Audit** | 48 domain files (`simulation`, `story`, `economy`, `driving`, `vehicles`, `routes`, `compliance`, `serializer`, etc.) | **PASS** (`PURE_TS_AUDIT files=48 leaks=0`) |
| **Core Unit & Integration Suite** | `npx vitest run --maxWorkers=2 --exclude tests/integration/keBeta2LongTermEconomy.test.ts` | **PASS** (**35 / 35 suites · 128 / 128 tests PASS**, `38.97s`) |
| **180-Day Long-Term Economy Suite** | `npx vitest run tests/integration/keBeta2LongTermEconomy.test.ts` (10 archetypes × 180d + 3 seeds × 90d + Save V12) | **PASS** (**4 / 4 tests PASS**, `diff === 0` conservation & ledger) |
| **KE-BETA2 Campaign UX QA** | `npx playwright test tests/browser/ke_beta2_campaign_qa.spec.ts` (Chromium, Firefox, Mobile Chrome) | **PASS** (**3 / 3 PASS**, `0` console errors) |
| **Fresh-Device & Draw-Call QA** | `npx playwright test tests/browser/fresh_device_beta_qa.spec.ts tests/browser/perf_drawcalls.spec.ts` (Chromium, Firefox, Mobile Chrome) | **PASS** (**6 / 6 PASS**, Chromium `97/114` DC, Firefox `97/114` DC, Mobile `95/96` DC — strictly `< 120` DC) |

---

## 8. Visually Inspected `KE-BETA2` Screenshots

All 6 desktop screenshots were directly inspected via `read_file`:
- [01_ch1_three_choices_and_consequences.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta2/game/01_ch1_three_choices_and_consequences.png) — Act I Chapter 1 brief & Harare Ops Guide (`Ch.1/12 · Act I Playable Arc`)
- [02_mid_chapter_character_event.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta2/game/02_mid_chapter_character_event.png) — Chapter 1 opening decided -> Tariro's 05:30 AM Clinic Shift mid-chapter event
- [03_cast_relationships_and_perks.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta2/game/03_cast_relationships_and_perks.png) — Cast panel with Auntie Mai Rudo `TRUSTED ALLY (+70)`, `ALLY PERK ACTIVE`, and multi-decision memory
- [04_chronicle_active_consequences.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta2/game/04_chronicle_active_consequences.png) — Chronicle showing Live Legacy Trajectory, Active Persistent Consequences, and 12-Chapter Arc
- [05_unified_empire_and_legacy.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta2/game/05_unified_empire_and_legacy.png) — Unified Empire Progression Overview & 6-Dimension Legacy Assessment
- [06_story_unlocked_driving_contract.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-beta2/game/06_story_unlocked_driving_contract.png) — Management-unlocked *Tariro's 05:30 Clinic Express* live in 1:1 Open-World Driving Mode with 240s timer & real OSM GPS route

---

## 9. Playtest Evaluation (Internal Simulated Playthroughs)

*Transparency note: All evaluations below are from internal automated and manual simulated playthroughs across all 3 Operator Origins and 10 archetypes — no external human beta feedback is invented or claimed.*

- **Time to First Meaningful Action:** Immediate (~15s after naming company and selecting origin -> Bay 1 arrival + Ch.1 opening choice).
- **Time to First Income:** ~30–45 real seconds (`First Light` boards at Bay 1 and completes first Mbare fares, or immediate earnings via Driving Mode).
- **Time to First Expansion Decision:** Day 3–4 (2nd corridor licensing), followed by a real saving/financing decision for the 2nd kombi (Days 11–15 leveraged, Day 31 driving-focused, Days 53–59 organic debt-free).
- **Bugs Caught & Fixed During QA:**
  1. `StaffCandidate.candidateId` vs `.id` mismatch in the simulation harness.
  2. `VIP charter voided:` failure string regression caught by `keBeta1EconomyAndFreshStart.test.ts` and fixed cleanly.
  3. Conditional Ch.2 choice ordering (`ch2_settle_tee_and_crew`) fixed so unconditional `ch2_back_crew` sits at index 0.
  4. Per-tick invariant hoisting in `engine.ts` + disrupted-route caching in `harareRoutes.ts`, cutting 100-kombi tick execution cleanly.

---

## 10. Honest Limitations, Deferred Work & Beta-Readiness Assessment

1. **Chapters 5–12 Remain Structured Framework (Not Yet Deeply Branched):** Per `KE-BETA2` priority, Chapters 1–4 are fully authored with 3-way dilemmas, reactive callbacks, and mid-chapter character events; Chapters 5–12 are playable and structurally connected to endings/districts, but deep mid-chapter character scenes for Act II–IV remain planned post-`KE-BETA2` content.
2. **Late-Game Reputation Saturation (`100` Rep by Day 180):** All 9 healthy archetypes eventually reach `100` Reputation over 180 days; adding gentle high-tier reputation maintenance decay above `85` Rep would make sustaining `90–100` Rep an engaging late-game challenge.
3. **Topbar Cash-Delta Chip Spacing at `1280×720`:** Visual inspection of screenshots `02`–`03` noticed the transient `-$120` cash-delta chip briefly overlaps `+US$0.00` during the 1-second pulse at `1280px` width — minor cosmetic polish item queued for the next UI pass.
4. **World-Art Visual Standard:** As directed, `KE-BETA2` intentionally did not run a large Blender asset-production wave; broader open-world road/building visual uplift remains a dedicated future art pass.
5. **External Beta Verdict:** **Ready for a small, controlled Closed Beta (first 4+ hours / Act I + multi-week sandbox)** once you review and authorize deployment, with clear expectation that Act II–IV narrative depth and broader world-art polish continue iterating in beta. Public deployment remains **ON HOLD**.
