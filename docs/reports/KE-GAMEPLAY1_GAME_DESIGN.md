# KE-GAMEPLAY1 — Game Design Document (Phase 2)

- **Date:** 2026-12-06
- **Product Vision:** **Story first, missions as the gameplay backbone, free transport-business operation between missions, and the Harare empire as the visible long-term ambition.**
- **Design Constraints:** Pure-TS simulation authority (`SimulationEngine`), zero parallel cash/passenger/route systems, frozen `KE-DRIVE1` driving physics, `KE-UX1` concise copy (no prose walls), `KE-UI1` road-first driving HUD, zero SVGs, additive `SaveSnapshotV12` compatibility.

---

## 1. Core Player Promise (The Five Non-Negotiables)

1. **Clarity:** One compact **Active Mission Tracker** is always accessible across Management Mode and Driving Mode — showing mission title, next concrete action, destination/progress (`0/1`), optional bonus, and reward.
2. **Momentum:** Completing a mission triggers a clear celebration & reward summary and immediately makes the next chapter mission available — while allowing the player to run their business freely before accepting it.
3. **Challenge:** Missions escalate across 8 distinct Harare transport disciplines (`Passenger Service`, `Driving Precision`, `Time Challenge`, `Emergency / Maintenance`, `Business Shift`, `Reputation / Compliance`, `Rival Competition`, `Fleet Expansion`) — impossible to beat by grinding one easy loop.
4. **Consequences:** Breaking a mission condition (collision on a no-damage run, exceeding speed cap on a worn engine, missing a clinic/rival deadline, getting a ZRP speeding citation on a clean-record run) fails the attempt with an honest consequence (e.g., `-1 Rep` on missed deadline/rival loss, never softlocking cash) and offers an immediate **Retry** or **Free Operations** recovery path.
5. **Satisfaction:** Rewards combine **Cash** (routed strictly through `SimulationEngine.applyCashChange`), **Reputation**, **Character Trust** (unlocking real Ally Perks from the 8 Harare characters), **Operator XP**, and **Stage / Mission Unlocks** — granted **strictly once** per mission (anti-farming).

---

## 2. Guided First-Hour Experience & Sandbox Freedom

- **Zero separate tutorial walls:** Chapter 1's opening 8 missions *are* the guided journey.
- **Step-by-step pacing:**
  - *Minutes 0–10 (`M1.1`–`M1.2`):* Take the wheel of Uncle Tendai's H100 `"First Light"`, board commuters at Harare Central Rank, deliver to Mbare Musika, then prove clean handling on Simon Mazorodze Rd.
  - *Minutes 10–25 (`M1.3`–`M1.4`):* Face real time pressure (Tariro's clinic shift deadline) and real vehicle wear/operating costs (Tee Moyo's low-speed Southerton workshop service run).
  - *Minutes 25–45 (`M1.5`–`M1.7`):* Run a profitable business shift for Chipo Dube, protect your VID/ZRP reputation for Inspector Makoni, and race Kuda Chari's Mbare Kings crew to Highfield Machipisa.
  - *Minutes 45–60 (`M1.8`):* Earn enough cash and standing to license a 2nd corridor and buy your 2nd kombi — graduating from **Newcomer** to **Independent Operator** and opening Chapter 2.
- **Sandbox Freedom Between Missions:** Players can pause, abandon, or defer starting the next mission anytime to freely drive Harare streets, adjust fares, recruit staff, repair vehicles, or trade loans — without being locked out of any management or driving feature.

---

## 3. Harare Cast Integration (Preserving All 8 Existing Characters)

Rather than inventing generic NPCs, `KE-GAMEPLAY1` elevates the existing cast in `src/game/story/characters.ts` as active mission givers whose brief 1-line callouts frame every job:
- **Auntie Mai Rudo** *(Mbare Rank Matriarch & Mentor)* — Opening Bay 1 pickup (`M1.1`) and Chapter 1 finale (`M1.8`). Ally Perk: `+6% boarding speed`.
- **Big Sam Chikwava** *(Veteran Highway Driver)* — Clean driving discipline (`M1.2`). Ally Perk: `-8% crew fatigue`.
- **Tariro Mupfumi** *(Clinic Nurse & Commuter Voice)* — Timed morning clinic shuttle (`M1.3`). Ally Perk: `+5% passenger patience`.
- **Tawanda "Tee" Moyo** *(Southerton Mechanic)* — Emergency low-speed workshop service (`M1.4`). Ally Perk: `-10% repairs`.
- **Chipo Dube** *(Bookkeeper)* — Shift cashflow benchmark (`M1.5`). Ally Perk: `+35 credit score`.
- **Inspector Makoni** *(VID & Compliance)* — Zero-violation reputation streak (`M1.6`). Ally Perk: lower inspection friction.
- **Kuda Chari** *(Mbare Kings Rival)* — Highfield corridor rivalry duel (`M1.7`).
- **Chairman Gondo** *(HCOA Chair)* — Chapter 2+ corridor charter & association progression.

---

## 4. Reusable Pure-TS Mission Architecture (`src/game/missions/`)

- **`MissionDefinition`:** `id`, `chapterNumber`, `sequenceIndex`, `category` (`passenger_service | driving | time_challenge | emergency | business | reputation | competition | expansion`), `title`, `briefing` (1 crisp sentence), `giverId` (`StoryCharacterId`), `difficulty` (`1..5`), `prerequisites` (`missionIds`, `minReputation?`, `minStageIndex?`), `destinationPoiId?`, `timeLimitSec?`, `primaryObjectives[]`, `optionalObjectives[]`, `failureConditions[]`, `rewards` (`cash`, `reputation`, `xp`, `characterTrust?`, `unlockSummary`), `optionalBonusReward` (`cash`, `reputation`), `nextMissionId?`.
- **Authoritative State (`MissionSystemState` inside `SimulationEngine` & optional `SaveSnapshotV12.missionState`):**
  - `activeMission: ActiveMissionRun | null` (tracks live per-objective progress, elapsed time, baseline snapshots at mission start so pre-existing cash/trips cannot cheese new missions, failure reason, and whether optional objectives remain intact)
  - `completedMissionIds: string[]` (one-time reward guard — **anti-farming**)
  - `claimedOptionalBonusIds: string[]` (one-time bonus guard)
  - `failedAttemptsByMissionId: Record<string, number>`
  - `operatorXp: number`
  - `currentStageId: CampaignStageId`
- **Event Hooks (Single Source of Truth):**
  - `SimulationEngine` feeds real events directly into `MissionEngine`: driving entered, passenger boarded/delivered (with exact `destinationPoiId`, passenger count, fare earned, zero wrong-stop credit), collision/pothole/speeding citation, workshop repair/refuel, cashflow revenue earned, route purchased, vehicle bought, mechanic hired, rank upgraded, and per-tick `dt` for timed runs.
  - When a driving mission specifies `destinationPoiId`, `HarareDrivingSession.getNavigationTarget()` automatically honors it (after onboard passenger destination) so GPS always guides the player straight to the mission location.

---

## 5. Six-Stage Campaign Progression ("From One Kombi to an Empire")

| Stage | Title | Earned Requirements (Ability + Business, Never Cash Alone) | Unlocks / Long-Term Visibility |
| :---: | --- | --- | --- |
| 1 | **Newcomer** | Day 1 start (`1` H100, `1` route) | Bay 1 operations & Chapter 1 missions (`M1.1`–`M1.4`) |
| 2 | **Independent Operator** | Complete `M1.1`–`M1.4`, `Rep >= 42`, `2+` clean deliveries | Chapter 1 business/rival missions (`M1.5`–`M1.8`) & workshop discounts |
| 3 | **Established Operator** | Complete Chapter 1 (`M1.8`), `2+` kombis, `2+` routes, `Rep >= 48` | Chapter 2 Southerton & Highfield operations + multi-crew scheduling |
| 4 | **Route Owner** | `3+` kombis, `3+` routes, Rank L2, `Rep >= 58`, `150+` lifetime pax | Corridor dominance duels, HCOA charters & depot facilities |
| 5 | **Fleet Owner** | `5+` kombis, `4+` routes, `1+` depot facility, `Rep >= 70` | Metropolitan trunk contracts (Chitungwiza / Borrowdale) & Council run |
| 6 | **Transport Empire** | `8+` kombis, `5` corridors, Rank L3, `Rep >= 84`, `$12,000+` lifetime rev | Harare Transport Magnate legacy & Chapter 12 earned endings |
