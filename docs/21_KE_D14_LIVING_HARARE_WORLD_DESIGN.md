# 21 — KE-D14 Living Harare World Design & Visual Audit

- **Milestone:** `KE-D14` — The Living Harare World
- **Performance Guardrail:** Preserve strictly `< 120` steady WebGL draw calls across Desktop Chrome, Desktop Firefox, and Mobile Chrome (including Developed Rank L3 + 4 operational structures + active route overlay + 25 active kombis).

---

## 1. World Visual Audit (Pre-D14)
Inspecting the `KE-D13` 3D Harare viewport identified three concrete environmental gaps:
1. **Empty Arterial Roads Between Kombi Runs:** Outside the player's own kombis, Harare's major avenues (`Samora Machel Ave`, `Julius Nyerere Way`, `Simon Mazorodze Rd`, `Chinhoyi St`) had zero civilian traffic, making peak morning rush feel strangely deserted.
2. **Sparse Outer District Edge Framing:** While Central Rank and Zambezi House read well, the Mbare Musika market fringe, Avondale northern boulevard, Warren Park western strip, and Seke Highway gateway had noticeable bare patches between buildings.
3. **Subtle Arterial Highway Portals:** Long-distance kombis transitioning to `offscreen_corridor` needed unmistakable roadside signage and billboard landmarks at the north, west, southwest, and southeast gateways.

---

## 2. Authentic Harare Urban Identity (Grounded in Harare's Real Geography)
- **CBD Core (`Jason Moyo / Julius Nyerere / Samora Machel`):** Terracotta-trimmed multi-storey Harare commercial blocks (`Zambezi House`, `Chinhoyi Hardware`, `Sunrise Bakery`), crisp streetlamp columns, and shaded acacia edges bordering the Central Rank apron.
- **Mbare Musika (South-Central):** Vibrant open-air produce & commuter market clusters with corrugated stalls, colorful striped vendor umbrellas, and dense pedestrian footfall around Mbare Terminus.
- **Avondale (North):** Harare's signature purple **Jacaranda avenue** framing low-rise suburban commercial plazas and leafy pedestrian walkways.
- **Warren Park & Glen View (West / South-West):** Dense residential & light-industrial frontage along Bulawayo Road and Willowvale / High Glen Road with roadside shelters and arterial signage.
- **Chitungwiza / Seke Highway Gateway (South-East):** High-volume arterial gateway framed by commercial blocks, highway signage, and Harare billboards.

---

## 3. Draw-Call-Safe Implementation Architecture
1. **Zero-Extra-DC Batched District Dressing (`harareSliceBuilder.ts`):** Expanded authored GLB placements across all 5 inner-3D sectors (`Mbare`, `Avondale`, `Warren Park`, `Glen View`, `Seke Gateway`, `CBD`), all merged automatically into the existing material buckets of `HarareSliceEnvironment3D` (**`+0` draw calls**!). Every coordinate verified collision-free against roads and open player build plots `(9..12, 10..12)`.
2. **2-Draw-Call Instanced Ambient Harare Traffic (`ambientTraffic3d.ts`):** 14 civilian sedans, compact hatchbacks, and pickup bakkies circulating smoothly in proper **Zimbabwean left-hand traffic** along Harare's perimeter and arterial loops using just **2 GPU `InstancedMesh` calls** (1 body mesh with per-instance colors + 1 dark cabin/wheel trim mesh), automatically scaling speed with `snapshot.clock.speed` and pausing cleanly when `snapshot.clock.paused === true`.
