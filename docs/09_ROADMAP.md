# 09 — Development Roadmap

Kombi Empire is executed in gated assignments culminating in First Playable Release **`KE-01 – The First Fleet`**. Every investment delivers financial, gameplay, and real 3D visual progression across the Harare world.

| Stage | Codename / Objective | Key Deliverables | Status |
| --- | --- | --- | --- |
| **KE-D0** | Engineering Foundation | Repo audit, ADRs, docs, pure simulation core, 24 Vitest tests, IndexedDB save/load, HUD | **Complete (Conditionally Accepted)** |
| **KE-D0-VR (Gate A)** | Visual Recovery — 3D Art Pipeline & Vertical Slice | Blender `.blend` → `.glb` pipeline, authored PNG textures, Three.js (`0.187.0`) WebGL renderer, detailed HiAce Kombi, Harare Central Rank, 3 distinct buildings, 7 props, rigged animated pedestrians, 9-shot visual review package | **Approved With Conditions** |
| **KE-D1 / KE-D1-VR / KE-VD1** | Modular Vehicles, Construction & Visual Identity System | 3 refined Toyota HiAce generations (H100 / H200 / Quantum), revolved wheels, automotive clearcoat PBR, 27 modular upgrades, 3D Inspection Studio, 7 buildable structures, Central Rank L1→L3, `< 120` draw calls, Save V2, and permanent `KE-VD1` Harare UI Design System (self-hosted Barlow Condensed / Inter / IBM Plex Mono, Warm Ivory & Asphalt Charcoal hierarchy) | **Approved (V1 Vehicles Frozen, KE-VD1 Active)** |
| **KE-D2** | Road Network & Route Management (*The Roads of Harare*) | Interconnected 5-corridor Harare road graph & 3D road network, preallocated BFS + weighted Dijkstra pathfinding, smooth intersection turns & bidirectional turnarounds, commercial route acquisition, fleet-to-route assignment & dispatch, toggleable 3D corridor overlay, `KE-VD1` Routes UI, Save Schema V3 (V1/V2 migration), unified infrastructure/kombi rendering optimization (`95` DC Developed Rank L3 / `105` DC with overlay `< 120` across Chrome, Firefox & Mobile Chrome), 43 Vitest + 10 active Playwright suites, 14-shot verified closure package | **Corrections Verified — Ready for PM Review Gate (Current)** |
| **KE-D3** | Passenger Demand & Transport Simulation | Full time-of-day commuter demand curves, rank queues, animated boarding/alighting, fare elasticity, congestion | Waiting on KE-D2 Approval |
| **KE-D4** | Employees & Staff Management | Recruitment pool, drivers & conductors (6 attributes, 5 personalities), shifts, disputes | Planned |
| **KE-D5** | Revenue, Expenses & Financial Management | Complete daily ledger, settlement modal, fuel prices, loans, multi-slot save/load UI | Planned |
| **KE-D6** | Competitor Simulation & Random Events | 3 deterministic AI operators, 10 interactive Harare random events | Planned |
| **KE-D7** | Progression, Upgrades & Business Expansion | 5 entrepreneurial tiers (Hustler → Magnate), reputation unlocks, regional depots | Planned |
| **KE-D8** | Art, Animation, Sound & Polish | Expanded Harare building library, Harare ambient audio & UI soundscape, mobile polish | Planned |
| **KE-D9** | Full QA, Balancing & `KE-01` Release Prep | Economic balance, cross-browser QA (Chrome, Firefox, Mobile Safari), release packaging | Planned |
