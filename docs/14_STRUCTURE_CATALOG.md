# 14 — Buildable Structure Catalog (`KE-D1`)

All buildable and upgradeable structures are declared in `src/game/construction/catalog.ts`. Structures marked **KE-D1 Functional** have complete 3D `.glb` models, placement previews, construction site transitions, and active simulation effects; additional categories establish the catalog schema for upcoming phases (`KE-D2`–`KE-D7`).

| Structure ID | Display Name | Category | Footprint (Tiles) | Cost (Build) | Daily Maint. | Build Time | Gameplay Effects | KE-D1 Status |
| --- | --- | --- | :---: | ---: | ---: | ---: | --- | --- |
| `central_kombi_rank` | **Harare Central Kombi Rank** | `transport` | `6 × 2` | L2: `$1,200` / L3: `$2,800` | `$18 / $28 / $45` | Instant / Modular | L1→L2→L3 physically transforms rank; boosts queue capacity (`30 → 54 → 88`) & boarding speed (`1.0× → 1.35× → 1.75×`) | **Full 3-Level 3D Progression** |
| `passenger_shelter` | **Commuter Shelter & Seating** | `passenger` | `2 × 1` | `$450` | `$6` | 20 sim min | `+12` district passenger queue capacity, `+2` reputation | **KE-D1 Buildable 3D** |
| `maintenance_workshop` | **Kombi Service Workshop** | `operations` | `2 × 2` | `$1,400` | `$24` | 35 sim min | `-25%` vehicle repair cost in Garage, faster fleet upkeep | **KE-D1 Buildable 3D** |
| `commuter_kiosk` | **Airtime & Refreshment Kiosk** | `business` | `1 × 1` | `$600` | `$8` | 20 sim min | `+$35/day` passive commercial rent revenue, `+2` reputation | **KE-D1 Buildable 3D** |
| `dispatch_office` | **Transport Company Office** | `business` | `2 × 2` | `$1,800` | `$28` | 40 sim min | `+4` reputation, `+1` fleet management efficiency bonus | **KE-D1 Buildable 3D** |
| `security_gate` | **Rank Security Gate & Lighting** | `security` | `2 × 1` | `$520` | `$10` | 20 sim min | Reduces rank dispute risk, `+3` passenger safety reputation | **KE-D1 Buildable 3D** |
| `parking_bay` | **Fleet Staging Bay** | `operations` | `2 × 1` | `$750` | `$10` | 25 sim min | `+2` fleet parking capacity | **KE-D1 Buildable 3D** |
| `jacaranda_planter` | **Harare Jacaranda Landscaping** | `decoration` | `1 × 1` | `$180` | `$2` | 10 sim min | `+1` company reputation & urban visual appeal | **KE-D1 Buildable 3D** |
| `perimeter_fencing` | **Security Perimeter Fence** | `security` | `1 × 1` | `$140` | `$2` | 10 sim min | Secures depot/rank boundaries | Catalog Defined |
| `depot_hub` | **Regional Fleet Depot** | `operations` | `3 × 2` | `$4,200` | `$65` | 60 sim min | High-capacity multi-corridor depot (full ops in KE-D7) | Catalog Defined |
