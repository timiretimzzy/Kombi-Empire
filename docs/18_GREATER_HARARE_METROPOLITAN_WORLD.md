# 18 — Greater Harare Metropolitan World Design & Geographic Reference (`KE-D10`)

## 1. Geographic Research vs. Game-World Fictionalization
Kombi Empire's metropolitan map is grounded in the real spatial layout of **Greater Harare, Zimbabwe**, scaled and streamlined for engaging tycoon gameplay and browser performance:

### Real Geographic Relationships Preserved
- **Harare CBD (Centre):** Anchored by Jason Moyo Ave, Julius Nyerere Way, Samora Machel Ave, and Chinhoyi Street — serving as the radial commuter hub.
- **Inner South & Industrial Belt:** **Mbare Musika** lies directly south of CBD along Simon Mazorodze Road; **Southerton** forms the adjacent south-western industrial zone; **Highfield (Machipisa)** sits south-west beyond Southerton.
- **South-West High-Density Belt:** **Glen View** and **Budiriro** extend further south-west along High Glen / Willowvale Road.
- **Western Corridor (Bulawayo Road / A5 & Lomagundi Road):** **Warren Park** lies immediately west of CBD along Samora Machel West / Bulawayo Rd, followed outward by **Dzivarasekwa** (north-west of Bulawayo Rd) and **Kuwadzana** (further west along Bulawayo Rd), with **Westgate** serving the north-western Lomagundi Rd retail corridor.
- **Northern Commercial, University & Executive Belt:** **Avondale** sits immediately north of CBD, leading outward along Second Street Extension to **Mount Pleasant (University of Zimbabwe)** and north-east along Borrowdale Road to **Borrowdale Village**.
- **South-East Satellite Metropolis:** **Chitungwiza** lies ~24 km south-east of Harare CBD along the **Seke Highway**, generating massive daily two-way commuter volumes.
- **Eastern Corridor (Mutare Road / A3):** **Mabvuku** and **Tafara** anchor the eastern commuter axis along Mutare Road (~19.5–21.5 km east of CBD).

### Game-Scale Fictionalization & Design Decisions
- The live 3D WebGL scene represents the **Inner Harare Core (~5 km radius around Central Rank & key arterial portals)** at crisp isometric diorama detail (`< 120` draw calls).
- Outer suburbs beyond 5 km are simulated via **3-Tier Metropolitan Vehicle Simulation**: kombis physically depart Central Rank in full 3D (`local_3d`), drive out through the arterial highway portal, **physically leave the visible 3D world** into authoritative off-screen highway transit (`offscreen_corridor`) across their real remaining kilometers, complete suburban terminal operations, and physically drive back onto the visible 3D map on their return leg!

## 2. Progressive 4-Zone World Expansion (16 Districts · 14 Corridors)
- **Zone 1 (Chapter 1 — Unlocked):** Harare CBD, Mbare Musika, Glen View, Avondale, Warren Park, Chitungwiza gateway.
- **Zone 2 (Chapters 2–3):** Southerton Industrial, Highfield (Machipisa Rank), Westgate.
- **Zone 3 (Chapters 3–4):** Budiriro, Kuwadzana, Dzivarasekwa, Mount Pleasant (UZ).
- **Zone 4 (Chapters 5–6):** Mabvuku, Tafara, Borrowdale Village.
