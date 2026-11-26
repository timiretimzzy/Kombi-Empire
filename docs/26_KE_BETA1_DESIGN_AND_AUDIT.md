# Kombi Empire — `KE-BETA1` Baseline Audit & Game-Design Research

- **Baseline Commit:** `e7f1647` (`main`, clean working tree)
- **Automated Baseline Status:** `npm run build` PASS · `33 / 33` Vitest suites (`123 / 123` tests) PASS · `0` pure-TS domain leaks across `37` files · `7 / 7` cross-browser Playwright tests PASS (`97–103` DC in Management Mode, strictly `< 120` DC).
- **Real Harare OSM World Baseline:** `59,600` connected segments (`7,559.2 km`) across all 16 districts (`322` `2 km × 2 km` sectors) + 23 Blender 4.5 assets.

---

## 1. Honest Baseline Audit: What Works vs. What Blocks Closed Beta

| Area | What Works Today (`e7f1647`) | What Is Broken / Prototype-Grade for Beta |
| --- | --- | --- |
| **First-Time Player Launch** | Game boots reliably into 3D Harare CBD in <3s with resilient 4-worker GLB loading. | **CRITICAL GAP:** New devices skip any opening experience and drop players straight into an inherited dev-like state (`$11,200` cash, `3` kombis including a `$14,500` flagship Quantum, `3` owned routes, `59` already-carried passengers, Tier 2 *The Operator*, Reputation `64`). |
| **Campaign & Story** | 12 chapters across 4 seasons, 8 named characters, relationship scores, decision flags, and district unlocks. | Chapter 1 assumes a multi-kombi starter fleet; choices are isolated one-shot cash/rep trades without lasting gameplay perks; driving and management objectives are only loosely coupled until Chapter 7; no emotional "start from one key" hook. |
| **Economy & Difficulty Curve** | Solid underlying conservation (`diff === 0`), ledger reconciliation, loans, fuel, wear, compliance, and payroll. | Starting with `$11,200` and 3 kombis removes all early financial tension — players can immediately buy upgrades/routes without making hard choices. Early game has no "poor hustler → capable operator → powerful magnate" arc. |
| **Save & Device Protection** | IndexedDB + localStorage fallback, 4 save slots (`autosave`, `slot-1..3`), PostgreSQL cloud sync with revision conflicts. | No explicit "New Campaign" flow with confirmation/backup protection; no active-slot indicator; no rolling backup key on overwrite; no sign-in shortcut on fresh-device launch. |
| **Driving Gameplay & Mastery** | Real 1:1 Harare OSM roads, 4 cameras, animated RHD cockpit steering wheel, Dijkstra GPS ribbon, 42 AI vehicles, ZRP checkpoints. | Missions are mostly simple "drive to point B" trips without distinct driving constraints (zero-damage, passenger haul, limp-home recovery, story parts run); no skill/mastery progression earned from driving cleanly; no anti-farming cooldown on contract rewards. |
| **Audio & Game Feel** | Procedural WebAudio clicks, coins, horn, alerts, milestone arpeggio, and RPM diesel hum. | No independent SFX / Engine / Ambience volume controls; missing ignition crank, gear-shift chirp, pothole thump, collision crunch, passenger chime, wrong-way warning tone, and rain ambience. |
| **World Landmarks & District Identity** | 14 Blender building families + 12 props across 16 real OSM districts. | Lacks iconic recognizable Harare architectural silhouettes (Reserve Bank tower, Eastgate Centre, Mbare Musika Water Tower, Borrowdale Sam Levy's Archway) that anchor district identity from blocks away. |

---

## 2. Game-Design Research: Proven Principles Adopted for `KE-BETA1`

| Reference Craft | Core Principle Adopted (Zero IP / Asset Copying) | Exact Implementation in Kombi Empire (`KE-BETA1`) |
| --- | --- | --- |
| **Euro Truck Simulator 2** | Journey satisfaction, earned vehicle ownership, varied job contracts with damage/fuel discipline, and skill mastery earned through real driving. | **Driving Mastery Engine** (`drivingMastery.ts`: Smooth Operator, Harare Navigator, Diesel Saver, Lawful Pro) earned strictly from real km, zero-collision runs, clean ZRP passes & district discovery; **7 distinct Harare contracts** with real constraints (damage cap, speed cap, passenger haul, story parts delivery). |
| **GTA / Open-World Design** | Living city exploration, recognizable skyline landmarks, organic encounters, and freedom to switch between macro empire & street-level driving anytime. | **4 Blender 4.5 Hero Harare Landmarks** placed at real 1:1 GPS anchors (Reserve Bank, Eastgate, Mbare Water Tower, Borrowdale Arch), distinct district ground/architecture palettes, and seamless Driving ↔ Management switching on any owned company kombi. |
| **Stardew Valley** | Starting humble ("one inherited tool & modest savings"), meaningful character relationships that unlock tangible perks, and steady daily rhythm. | **Fresh Beta Start** (Uncle Tendai's 1998 HiAce H100 `"First Light"`, 1 bay on Mbare–CBD, `$1,250–$1,950` working capital, Tier 1 *Hustler*); **Character Standing Perks** (`>= 50` Trusted Ally with Tee = `-10%` repairs, Chipo = `+35` credit score, Mai Rudo = `+5%` boarding speed, Big Sam = `-8%` fatigue). |
| **Two Point / Tycoon Craft** | Transparent cause-and-effect economy, humorous/grounded local crises, clear immediate goals, and escalating operational complexity without clutter. | Clean **First-Launch Opening Experience** (`NewCampaignOverlay`), transparent operator origin trade-offs, legible daily P&L & compliance feedback, and crisp **Audio/Settings** controls without adding modal bloat. |
| **Roguelite Risk & Reward** | Calculated risk contracts, honest recovery paths after mistakes (no free handouts, no softlocks), and replayable starting builds. | **3 Operator Origins** (Rank Protégé, Workshop Apprentice, Disciplined Saver), **Hustler Quick Shuttle** sweat-equity recovery contract when cash `< $800` (with 1/day anti-farming cooldown), and high-pay zero-damage executive charters. |
| **Narrative-Driven Games** | Personal opening hook, flawed/motivated cast, choices with enduring consequences, and story objectives woven directly into gameplay. | Re-authored **"Roads of Harare: From One Key to an Empire"** campaign weaving management + driving objectives (`driving_km`, `missions_completed`, `districts_explored`) and lasting relationship/perk consequences. |

---

## 3. Closed Beta Definition & Scope Guardrails
- **Included in `KE-BETA1`:** Fresh-device opening & company creation, 3 campaign slots with rolling backups & confirmation guard, balanced from-zero `fresh_beta` economy (while preserving `classic_sandbox` for backward compatibility & legacy test suites), re-authored Zimbabwean campaign with relationship perks, Driving Mastery + 7 varied contracts with anti-farming cooldowns, 4 new Blender 4.5 Harare landmarks, expanded procedural audio + Settings volume controls, full 5-archetype economy stress suite, exploit audit, and true clean-storage fresh-device Playwright QA.
- **Deliberately Deferred Post-Beta:** SRTM terrain elevation hills, extruded OSM `building=*` footprints for all 40,000 lots, multiplayer/leaderboards, and live production deployment to `timire.co.zw` (remains **ON HOLD** until review).
