# Kombi Empire — Agent Governance & Engineering Rules

## 1. Project Identity
- **Title:** Kombi Empire
- **Genre:** Isometric 2.5D Transport Tycoon / Business Management Simulation
- **Platform:** Browser-first (Desktop Chrome, Desktop Firefox, Mobile Safari compatibility target)
- **Initial Setting:** Harare, Zimbabwe
- **Core Thesis:** The kombi is the centerpiece, but the business is the game. Fun before complexity.

## 2. Roles & Authority
| Role | Responsibility |
| --- | --- |
| **Product Owner (Human)** | Final product authority, scope approval, visual quality bar |
| **Project Manager / Architect / QA Supervisor** | Stage gates, architecture review, acceptance verification |
| **Coding Agent** | Research, implementation, automated testing, documentation, session reporting |

## 3. Mandatory Engineering Rules
1. **Read documentation before changing code.** All `docs/*.md` files are the source of truth.
2. **Never silently change product scope.** Do not invent a different genre, add unapproved systems prematurely, or leave fake features disguised as working systems.
3. **Simulation independence is non-negotiable.** Everything under `src/game/simulation/` (and domain sub-modules: `economy`, `vehicles`, `routes`, `employees`, `construction`, `competitors`, `events`, plus `persistence/serializer.ts`) must have zero imports from DOM, Canvas, PixiJS, Three.js, or React/UI layers. A route profitability, vehicle customization, or construction validation calculation must execute cleanly in Node/Vitest without rendering.
4. **Never replace a working system without documented justification** in `docs/08_ARCHITECTURE_DECISIONS.md`.
5. **Never introduce dependencies without justification** recorded in `docs/08_ARCHITECTURE_DECISIONS.md` and `docs/06_ASSET_REGISTER.md`.
6. **Verify every license.** Never use copyrighted or unverified commercial assets. Every third-party asset, font, icon, sound, or adapted code snippet must be listed in `docs/06_ASSET_REGISTER.md` with source URL, author, and license.
7. **Evidence-based completion.** Never report a feature complete or a browser compatible without executed commands, actual outputs, and visual verification. Report failed tests honestly.
8. **Maintain history.** Update `CHANGELOG.md`, commit meaningful units of work with descriptive Git commit messages, and write a session report under `docs/reports/` at the end of every assignment.
9. **Protect visual quality.** Prefer one richly rendered, lively Harare commuter rank with operating kombis over a huge barren map with twenty half-built systems.
10. **Enforce `KE-VD1` Visual Identity & UI Design System.** All UI screens must conform to `docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md` (self-hosted Barlow Condensed / Inter / IBM Plex Mono, Asphalt Charcoal / Warm Ivory / Transport Amber / Terracotta / Kombi Green / Road Concrete palette, deliberate light/dark hierarchy, minimum desktop & mobile typography, and mandatory desktop + mobile Visual QA).

## 4. Repository Structure
```text
kombi-empire/
├── AGENTS.md
├── README.md
├── CHANGELOG.md
├── docs/
│   ├── 00_PRODUCT_VISION.md
│   ├── 01_GAME_DESIGN_DOCUMENT.md
│   ├── 02_CORE_GAMEPLAY_LOOP.md
│   ├── 03_GAME_SYSTEMS.md
│   ├── 04_ART_DIRECTION.md
│   ├── 05_TECHNICAL_ARCHITECTURE.md
│   ├── 06_ASSET_REGISTER.md
│   ├── 07_REUSABLE_CODE_AUDIT.md
│   ├── 08_ARCHITECTURE_DECISIONS.md
│   ├── 09_ROADMAP.md
│   ├── 10_3D_ART_PIPELINE.md
│   ├── 11_VISUAL_ASSET_SPECIFICATION.md
│   ├── 12_VEHICLE_CUSTOMIZATION.md
│   ├── 13_WORLD_CONSTRUCTION_SYSTEM.md
│   ├── 14_STRUCTURE_CATALOG.md
│   ├── 15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md
│   └── reports/
├── src/
│   ├── game/
│   │   ├── simulation/
│   │   ├── economy/
│   │   ├── vehicles/
│   │   ├── construction/
│   │   ├── routes/
│   │   ├── employees/
│   │   ├── competitors/
│   │   ├── events/
│   │   ├── rendering/
│   │   ├── ui/
│   │   └── persistence/
│   └── main.ts
├── public/
│   ├── assets/
│   └── fonts/
└── tests/
    ├── unit/
    ├── integration/
    └── browser/
```

## 5. Stage Gate Workflow
Each assignment (`KE-D0` through `KE-D9`) ends with a formal session report (`docs/reports/KE-DX_SESSION_REPORT.md`) using one of four statuses: `ACCEPTED`, `ACCEPTED WITH CONDITIONS`, `REJECTED`, or `BLOCKED`.
