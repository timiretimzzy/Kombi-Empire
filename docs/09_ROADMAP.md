# 09 — Development Roadmap

Kombi Empire is executed in gated assignments culminating in First Playable Release **`KE-01 – The First Fleet`**. Every investment delivers financial, gameplay, and real 3D visual progression across the Harare world.

| Stage | Codename / Objective | Key Deliverables | Status |
| --- | --- | --- | --- |
| **KE-D0** | Engineering Foundation | Repo audit, ADRs, docs, pure simulation core, 24 Vitest tests, IndexedDB save/load, HUD | **Complete (Conditionally Accepted)** |
| **KE-D0-VR (Gate A)** | Visual Recovery — 3D Art Pipeline & Vertical Slice | Blender `.blend` → `.glb` pipeline, authored PNG textures, Three.js (`0.187.0`) WebGL renderer, detailed HiAce Kombi, Harare Central Rank, 3 distinct buildings, 7 props, rigged animated pedestrians, 9-shot visual review package | **Approved With Conditions** |
| **KE-D1** | Modular Vehicles, Customization & World Construction | 3 distinct Blender-modeled HiAce generations (H100 / H200 / Quantum), 27 modular upgrades across 9 slots + 7 swappable 3D parts, interactive 3D Vehicle Inspection Studio, 7 buildable Harare structures with 3D ghost preview & construction sites, Central Rank L1→L2→L3 visual progression, `< 120` draw-call optimization (`104` DC), Save Schema V2 + V1→V2 migration, 33 Vitest + 3 Playwright suites, 12-shot review package | **Submitted for PM Review Gate (Current)** |
| **KE-D2** | Road Network & Route Management | Full 5-route Harare 3D compact network, route acquisition, assignment, pathfinding | Waiting on KE-D1 Approval |
| **KE-D3** | Passenger Demand & Transport Simulation | Full time-of-day commuter demand curves, rank queues, animated boarding/alighting, congestion | Planned |
| **KE-D4** | Employees & Staff Management | Recruitment pool, drivers & conductors (6 attributes, 5 personalities), shifts, disputes | Planned |
| **KE-D5** | Revenue, Expenses & Financial Management | Complete daily ledger, settlement modal, fuel prices, loans, multi-slot save/load UI | Planned |
| **KE-D6** | Competitor Simulation & Random Events | 3 deterministic AI operators, 10 interactive Harare random events | Planned |
| **KE-D7** | Progression, Upgrades & Business Expansion | 5 entrepreneurial tiers (Hustler → Magnate), reputation unlocks, regional depots | Planned |
| **KE-D8** | Art, Animation, Sound & Polish | Expanded Harare building library, Harare ambient audio & UI soundscape, mobile polish | Planned |
| **KE-D9** | Full QA, Balancing & `KE-01` Release Prep | Economic balance, cross-browser QA (Chrome, Firefox, Mobile Safari), release packaging | Planned |
