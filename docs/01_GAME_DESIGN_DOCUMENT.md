# 01 — Game Design Document (GDD)

## 1. High-Level Overview
- **Working Title:** Kombi Empire
- **Genre:** Transport Tycoon / Business Management Simulation
- **Camera & Visual Style:** 2.5D Isometric view with smooth panning, zoom, depth-sorted buildings, animated vehicles, pedestrians, and day/night lighting.
- **Session Structure:** Continuous simulated operating days with pause and variable speed (`1x`, `2x`, `4x`)—no real-world waiting timers.

## 2. Operating Day & Time Model
- An operating day runs across commuter service hours (e.g., `05:00` to `21:00`, wrapping cleanly across midnight for day rollover or settling accounts at `21:00` / end-of-day).
- **Speed Controls:** `Paused (0x)`, `Normal (1x)`, `Fast (2x)`, `Turbo (4x)`.
- **Demand Waves:**
  - **Morning Peak (`06:00–09:00`):** Heavy inbound residential-to-CBD demand (Mbare, Glen View, Chitungwiza, Warren Park → CBD).
  - **Midday Lull (`10:00–15:00`):** Moderate bidirectional shopping, market, and Avondale/CBD business traffic.
  - **Evening Peak (`16:00–19:30`):** Heavy outbound CBD-to-suburb commuter rush.
- **End-of-Day Settlement:** Daily ledger reconciles fare revenue against fuel, driver/conductor wages, rank fees, licensing, and maintenance/repairs. Net cash and company reputation update transparently.

## 3. Core Entities
### 3.1 Vehicles (Kombis & Commuter Omnibuses)
Proposed vehicle archetypes across `KE-01` and future expansion:
| Archetype | Tier | Role / Characteristics |
| --- | --- | --- |
| **Old HiAce** | Starter (`KE-01`) | Low purchase price, lower capacity (15 seats), higher breakdown risk, high fuel burn |
| **Standard HiAce** | Mid (`KE-01`) | Balanced price, 18 seats, solid reliability and maintenance curve |
| **Newer HiAce** | Upper (`KE-01`) | Higher capacity (18–20 seats), superior comfort, fuel efficiency, and reliability |
| **Nissan Caravan** | Expansion | Alternative operating profile: nimble urban handling, distinct maintenance profile |
| **Coaster Bus** | Late-game | High capital cost, 28–32 passenger capacity, dominates high-volume corridors |

**Vehicle Attributes:** Purchase price, passenger capacity, fuel consumption (L/km), condition (`0–100`), max condition, maintenance cost, reliability (`0–1`), speed, comfort (`0–1`), registration plate, and visual customization slots.

### 3.2 Routes (Harare-Inspired Compact Network)
| Route | Distance Profile | Demand Profile | Strategic Character |
| --- | --- | --- | --- |
| **Mbare ↔ CBD** | Short | Very High | Fast turnaround, fierce rank competition, high wear |
| **Glen View ↔ CBD** | Medium | High | Classic residential peak-hour commuter earner |
| **Chitungwiza ↔ CBD** | Long | Very High | Large volume & higher fare, heavy fuel burn & traffic risk |
| **Warren Park ↔ CBD** | Short-Medium | Medium-High | Balanced suburban corridor with steady reliability |
| **Avondale ↔ CBD** | Short-Medium | Medium | Higher fare tolerance, demands cleaner/more comfortable kombis |

### 3.3 Staff (Drivers & Conductors)
Every assigned kombi requires a **Driver** and (optionally/optimally) a **Conductor** who speeds up boarding and improves fare collection.
- **Attributes:** Experience, Reliability, Driving Skill, Discipline, Customer Service, Loyalty.
- **Personality Archetypes:** *The Veteran*, *The Hustler*, *The Reckless Driver*, *The Newcomer*, *The Loyal Employee*.

### 3.4 Economy & Currency
- Uses internal **Game Dollars (`$`)** decoupled from real-world exchange rates so numbers stay readable, balanced, and intuitive.
- Core Profit Formula:
  $$\text{Profit} = \text{Revenue} - \text{Operating Costs}$$
  $$R = P \times F \times T$$
  where $P$ = passengers per trip, $F$ = fare per passenger, and $T$ = completed trips.
- **Operating Costs:** Fuel, Driver wages, Conductor wages, Routine maintenance, Rank fees, Licensing/operating fees, Unexpected repairs.

### 3.5 AI Competitors & Random Events
- **3 Deterministic AI Operators** (`KE-01`) with distinct profiles (e.g., aggressive discounter, high-volume rank incumbent, quality-focused suburban operator). They acquire vehicles, adjust fares, and respond to route profitability without opaque LLM calls.
- **10 Initial Random Events** (`KE-01`): Fuel price hike, mechanical breakdown, absent driver, temporary road closure, commuter demand surge, rival entering route, traffic accident, rank dispute, public stadium/market event surge, heavy Harare rainstorm.

## 4. Interface Layout (Commercial Tycoon HUD)
- **Top Bar:** Cash balance, daily net revenue/profit indicator, fleet count, company reputation, active route status.
- **Left Navigation Rail:** Fleet / Garage, Routes, Staff, Finances, Competitors, Map Layers / Save.
- **Center Viewport:** Full-bleed living 2.5D isometric Harare city with interactive picking of kombis, ranks, and landmarks.
- **Right Contextual Inspector:** Appears smoothly when selecting a kombi, rank, or route—showing live telemetry, route assignment, condition bar, passenger load, and quick actions.
- **Bottom Control Bar:** Operating day & clock, `Pause / 1x / 2x / 4x` speed buttons, live event ticker / notification log.
