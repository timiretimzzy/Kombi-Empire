# 09 — Development Roadmap

Kombi Empire is executed in gated assignments culminating in First Playable Release **`KE-01 – The First Fleet`**. Following Product Owner review of `KE-D0`, `KE-D1` is paused until **`KE-D0-VR` (Visual Recovery)** passes both Gate A and Gate B.

| Stage | Codename / Objective | Key Deliverables | Status |
| --- | --- | --- | --- |
| **KE-D0** | Engineering Foundation | Repo audit, ADRs, docs, pure simulation core, 24 Vitest tests, IndexedDB save/load, HUD | **Complete (Conditionally Accepted)** |
| **KE-D0-VR (Gate A)** | Visual Recovery — 3D Art Pipeline & Vertical Slice | Blender `.blend` -> `.glb` pipeline, authored PNG textures, Three.js (`0.187.0`) WebGL renderer, detailed HiAce Kombi, Harare Central Rank, 3 distinct buildings, 5+ props, 6+ rigged animated pedestrians, 9-shot visual review package | **In Progress (Current Gate)** |
| **KE-D0-VR (Gate B)** | Full KE-D0 Visual Migration | Expand approved 3D slice across Harare district, all 3 operating kombis, full pedestrian/HUD/regression migration | Waiting on Gate A Approval |
| **KE-D1** | Vehicle Garage & Customization | Buy/sell 3 kombi models, repair flow, live 3D material-driven paint/stripe/accessory customization | Paused (Awaiting KE-D0-VR) |
| **KE-D2** | Road Network & Route Management | Full 5-route Harare 3D compact network, route acquisition, assignment, pathfinding | Planned |
| **KE-D3** | Passenger Demand & Transport Simulation | Full time-of-day commuter demand curves, rank queues, animated boarding/alighting, congestion | Planned |
| **KE-D4** | Employees & Staff Management | Recruitment pool, drivers & conductors (6 attributes, 5 personalities), shifts, disputes | Planned |
| **KE-D5** | Revenue, Expenses & Financial Management | Complete daily ledger, settlement modal, fuel prices, loans, multi-slot save/load UI | Planned |
| **KE-D6** | Competitor Simulation & Random Events | 3 deterministic AI operators, 10 interactive Harare random events | Planned |
| **KE-D7** | Progression, Upgrades & Business Expansion | 5 entrepreneurial tiers (Hustler → Magnate), reputation unlocks, depot upgrades | Planned |
| **KE-D8** | Art, Animation, Sound & Polish | Expanded Harare building library, Harare ambient audio & UI soundscape, mobile polish | Planned |
| **KE-D9** | Full QA, Balancing & `KE-01` Release Prep | Economic balance, cross-browser QA (Chrome, Firefox, Mobile Safari), release packaging | Planned |
