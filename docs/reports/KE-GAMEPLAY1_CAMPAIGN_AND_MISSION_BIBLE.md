# KE-GAMEPLAY1 — Campaign & Mission Bible (Chapter 1 Complete + Arc Roadmap)

- **Date:** 2026-12-06
- **Design Focus:** Make **Chapter 1 ("First Shift to Second Key" — 8 connected, escalating Harare missions)** an exceptional, fully playable 30–60 minute opening campaign, with seamless sandbox business operation between missions and clear visibility into Chapters 2–6.

---

## 1. Chapter 1: First Shift to Second Key (8 Playable Missions)

| # | Mission ID & Title | Type | Giver | Difficulty | Prerequisites | Primary Objectives | Optional Bonus | Failure Conditions & Recovery | Authoritative One-Time Rewards | Follow-Up |
| :-: | --- | --- | --- | :-: | --- | --- | --- | --- | --- | --- |
| **1.1** | `m1_01_first_fare`<br>**Bay 1 Morning Load** | Passenger Service | Auntie Mai Rudo | ★☆☆☆☆ | None (auto-available Day 1) | 1. Enter Driving Mode (`1/1`)<br>2. Board commuters at Harare Central Rank (`1/1`)<br>3. Deliver passengers to Mbare Musika Terminus (`1/1`) | Zero collisions during delivery (`+$40`, `+1 Rep`) | Wrong-stop delivery is blocked & never counts; vehicle breakdown (`cond <= 5%`) fails attempt → repair/recover & retry. | `+$120` · `+2 Rep` · `+100 XP` · `+8 Mai Rudo` · Unlocks `m1_02` | `m1_02_clean_run` |
| **1.2** | `m1_02_clean_run`<br>**No Scratches on Mazorodze** | Driving | Big Sam Chikwava | ★★☆☆☆ | `m1_01_first_fare` | 1. Complete 1 valid passenger delivery (`1/1`)<br>2. Finish with `0` collisions & condition `>= 65%` | Zero ZRP speeding citations (`+$50`, `+1 Rep`) | Any collision or condition `< 65%` fails immediately (no cash loss; retry cleanly from Mission Board or Driving drawer). | `+$150` · `+3 Rep` · `+140 XP` · `+10 Big Sam` · Unlocks `m1_03` | `m1_03_clinic_deadline` |
| **1.3** | `m1_03_clinic_deadline`<br>**Tariro's 05:30 Clinic Run** | Time Challenge | Tariro Mupfumi | ★★★☆☆ | `m1_02_clean_run` | 1. Deliver `8+` passengers in one valid trip to Mbare Musika (`1/1`)<br>2. Beat the **240-second** clinic shift timer | Zero collisions & zero citations (`+$60`, `+1 Rep`) | Timer expires (`> 240s`) → fails with `-1 Rep` (commuters late for shift); instant Retry or Free Ops recovery. | `+$185` · `+3 Rep` · `+180 XP` · `+12 Tariro` · Unlocks `m1_04` | `m1_04_tee_workshop` |
| **1.4** | `m1_04_tee_workshop`<br>**Tee's Southerton Service** | Emergency / Maintenance | Tee Moyo | ★★★☆☆ | `m1_03_clinic_deadline` | 1. Service/repair a kombi so condition reaches `>= 85%` (driving workshop or Garage)<br>2. Keep speed `<= 65 km/h` while driving during mission | Zero pothole slams during mission (`+$55`, `+1 Rep`) | Exceed `68 km/h` on the worn cylinder head or crash (`>= 2` collisions) → fails attempt with repair warning; Retry anytime. | `+$160` · `+2 Rep` · `+180 XP` · `+14 Tee Moyo` · Promotes Stage 2 (**Independent Operator**) | `m1_05_shift_target` |
| **1.5** | `m1_05_shift_target`<br>**Chipo's Cashbox Benchmark** | Business | Chipo Dube | ★★★☆☆ | `m1_04_tee_workshop` | 1. Earn **`+$160`** in new farebox revenue since mission start (driving + fleet ops)<br>2. Keep company cash `>= $750` | Complete `2+` valid driving deliveries during shift (`+$70`, `+1 Rep`) | Cash drops below `$200` (distress) → fails shift benchmark; stabilize cashflow or use bridge loan & retry. | `+$220` · `+3 Rep` · `+220 XP` · `+14 Chipo Dube` · Unlocks `m1_06` | `m1_06_clean_reputation` |
| **1.6** | `m1_06_clean_reputation`<br>**Zero-Defect Corridor Run** | Reputation | Inspector Makoni | ★★★★☆ | `m1_05_shift_target` | 1. Complete **`2` valid passenger deliveries** cleanly (`0` collisions, `0` speeding citations)<br>2. Hold Company Reputation `>= 44` | Deliver `20+` total passengers across the 2 runs (`+$80`, `+2 Rep`) | Any speeding citation or collision fails the compliance streak (`-1 Rep`); retry immediately. | `+$240` · `+4 Rep` · `+260 XP` · `+14 Insp. Makoni` · Unlocks `m1_07` | `m1_07_kuda_duel` |
| **1.7** | `m1_07_kuda_duel`<br>**Beat Kuda to Machipisa** | Competition | Kuda Chari | ★★★★☆ | `m1_06_clean_reputation`, `Rep >= 44` | 1. Reach Highfield Machipisa Rank (`poi_highfield_stop`) or complete a valid delivery with `10+` passengers onboard within **300 seconds**<br>2. Keep vehicle condition `>= 55%` | Zero collisions during the duel (`+$95`, `+2 Rep`) | Timer expires (`> 300s`) or condition drops `< 55%` → Kuda claims the bay (`-2 Rep`); retry duel anytime. | `+$310` · `+4 Rep` · `+320 XP` · `+10 Mai Rudo`, `-8 Kuda Chari` · Unlocks `m1_08` | `m1_08_second_key` |
| **1.8** | `m1_08_second_key`<br>**Two Keys on the Board** *(Ch.1 Finale)* | Expansion | Mai Rudo & Chipo Dube | ★★★★★ | `m1_07_kuda_duel`, `Rep >= 45` | 1. Own **`2+`** Harare commuter corridors<br>2. Own **`2+`** active company kombis<br>3. Hold Company Reputation `>= 46` | Hire a Depot Mechanic OR upgrade Rank to Level 2 (`+$150`, `+2 Rep`) | No hard timer — tests real financial planning & fleet sustainability; cannot be bypassed by repeating `M1.1`. | `+$450` · `+5 Rep` · `+500 XP` · `+12 Mai Rudo`, `+10 Chipo` · Promotes Stage 3 (**Established Operator**) & unlocks Chapter 2 (`Southerton & Highfield`) | Chapter 2 (`m2_01_southerton_shift`) |

---

## 2. Anti-Farming & Exploit Protections

1. **One-time reward lock:** `completedMissionIds` permanently blocks claiming any mission's primary cash/rep/XP/trust reward more than once. `claimedOptionalBonusIds` enforces the same lock on optional bonuses.
2. **Baseline delta tracking:** Business (`+$160` new revenue), delivery count, and passenger count objectives snapshot starting values at `startMission()`, preventing already-accumulated lifetime numbers from auto-completing fresh missions.
3. **Wrong-stop rejection:** Passenger delivery objectives increment **only** on validated `SimulationEngine.performDrivingPassengerExchange({ mode: 'alight' })` at the authorized destination stop (never on wrong-stop attempts or origin seat top-ups).
4. **Prerequisite & ability gating:** Missions unlock strictly in sequence (`m1_01` → `m1_08`), and later missions (`m1_07`, `m1_08`) enforce both prior mission mastery AND Reputation/fleet thresholds.

---

## 3. Campaign Roadmap (Chapters 2–6 — Visible Long-Term Ambition)

- **Chapter 2 — Southerton & Highfield Expansion** *(Stage 3: Established Operator)*: First preview mission `m2_01_southerton_shift` (*"Southerton Factory Rush"*: earn `+$350` across 2+ corridors with avg fleet condition `>= 75%`) + Chapter 2 story decisions.
- **Chapter 3 — Corridor Wars & HCOA Charter** *(Stage 4: Route Owner)*: 3+ routes, Rank Level 2, Chairman Gondo charter vs independent path.
- **Chapter 4 — Rainy Season & VID Blitz** *(Stage 4 → 5)*: Zero-defect compliance audits, Depot Workshop construction, Glen View & Warren Park expansion.
- **Chapter 5 — Seke Highway & Northern Suburbs** *(Stage 5: Fleet Owner)*: 5+ kombis, Borrowdale VIP charters, Chitungwiza Makoni express runs.
- **Chapter 6 — Harare Transport Empire** *(Stage 6: Transport Empire)*: 8+ kombis, 5 corridors, Rank L3, 84+ Reputation, and earned Legacy Endings.
