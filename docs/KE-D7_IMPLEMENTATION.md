# KE-D7 Implementation Guide: Progression, 5 Entrepreneurial Tiers & Empire Milestones

## 1. Entrepreneurial Tier System (`src/game/progression/progressionEngine.ts`)
Defines 5 progressive Harare transport entrepreneur tiers:
1. **Hustler** (Starter rank, 1+ kombi, 1+ route)
2. **The Operator** (3+ kombis, 3+ routes, Rep 55+, `+5%` credit limit)
3. **Fleet Boss** (4+ kombis, 4+ routes, Rep 66+, `$1,500+` lifetime rev, Rank L2, `+$750` grant, `+12%` credit limit)
4. **Harare Baron** (6+ kombis, 5 routes, Rep 74+, `$5,000+` lifetime rev, Rank L3, `+$1,800` grant, `+20%` credit limit)
5. **Transport Magnate** (8+ kombis, 5 routes, Rep 84+, `$12,000+` lifetime rev, Rank L3, `+$4,000` trophy grant, `+30%` credit limit)

## 2. Empire Milestones & Goals
7 concrete gameplay milestones (`Corridor Expansion`, `Organized Terminal`, `Harare Infrastructure`, `In-House Technical Crew`, `Growing Fleet`, `Commuter Backbone`, `All Roads of Harare`) paying real cash & reputation rewards cleanly through `SimulationEngine.applyCashChange('progression_reward', ...)`.

## 3. Save Schema V8 & KE-VD1 Empire Drawer
- Upgraded persistence to `SAVE_SCHEMA_VERSION = 8` (`SaveSnapshotV8`) migrating V1–V7 saves cleanly.
- Added `Empire` nav tab (`data-testid="nav-empire"`) showing current tier, next-tier requirements grid, milestones checklist, and 5-tier roadmap, verified on desktop and mobile `360×800`.
