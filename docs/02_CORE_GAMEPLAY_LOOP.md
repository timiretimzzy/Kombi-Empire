# 02 — Core Gameplay Loop

## 1. The Six-Stage Entrepreneurial Cycle
Kombi Empire is structured around a continuous, compounding management loop:

```mermaid
flowchart LR
    A["1. Acquire Capital<br/>Starting cash, loans, revenue"] --> B["2. Buy & Customize Kombi<br/>Select model, paint, maintain"]
    B --> C["3. Acquire Profitable Route<br/>Evaluate demand, distance, rivals"]
    C --> D["4. Recruit & Operate<br/>Assign driver & conductor, dispatch"]
    D --> E["5. Collect Revenue & Settle<br/>Fares minus fuel, wages, rank fees, repairs"]
    E --> F["6. Expand the Empire<br/>More kombis, routes, depots, reputation"]
    F --> A
```

## 2. Micro-Loop (Single Trip — Seconds to Minutes of Real Time)
1. **Stage at Rank:** An active kombi enters the departure bay at its assigned rank (e.g., Mbare Musika or Copacabana/Fourth Street CBD Rank).
2. **Board Passengers:** Waiting commuters queue and board up to vehicle capacity. Boarding rate scales with conductor skill and route demand.
3. **Transit Corridor:** The kombi departs, visually orienting along the isometric road waypoints through intersections and traffic congestion.
4. **Arrive & Alight:** At the destination terminus, passengers disembark, trip fare revenue ($P \times F$) is credited to daily revenue, fuel is deducted, and vehicle condition degrades slightly based on distance, road quality, and driver skill.
5. **Turnaround:** The kombi loads return commuters and loops continuously until end-of-day or manual recall to the garage.

## 3. Meso-Loop (Operating Day)
- **Morning Prep (`05:00`):** Review vehicle condition, repair critical wear, adjust fares or route assignments while paused.
- **Live Operations (`05:00–21:00`):** Run simulation at `1x`, `2x`, or `4x`. Respond to random events (breakdowns, fuel hikes, commuter surges, rank disputes) via quick decision prompts.
- **End-of-Day Settlement (`21:00`):** Operating summary displays gross fare revenue, itemized expenses (fuel, wages, rank fees, maintenance), net profit, and reputation delta.

## 4. Macro-Loop (Fleet & Empire Expansion)
- Reinvest accumulated profits into a second kombi, then upgrade from aging Old HiAces to Standard/Newer HiAces and eventually Coaster buses.
- Diversify across Harare routes so a single corridor disruption or price war does not bankrupt the company.
- Unlock higher reputation tiers, better staff applicants, custom fleet liveries, and depot upgrades.

## 5. Strategic Tension (Why It Is Fun)
The player cannot blindly pick the highest-demand route:
- **Short high-demand routes (Mbare ↔ CBD)** generate rapid trip turnover ($T$) but suffer heavy rank competition, lower fare ceilings, and frequent wear.
- **Long commuter routes (Chitungwiza ↔ CBD)** command higher fares ($F$) and full loads ($P$) but burn significantly more fuel and take longer per trip.
- **Premium routes (Avondale ↔ CBD)** punish dirty, poorly maintained, or reckless kombis with rapid passenger defection.
