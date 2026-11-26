# 17 — Comprehensive Gap Analysis & Extended Roadmap (`KE-D9` → `KE-D12`)

**Date:** 2026-11-26  
**Scope:** Full audit of `docs/00..16`, `src/game/`, automated tests, and the expanded Product Owner directive (Metropolitan Greater Harare World + 6-Month Narrative Progression).

---

## 1. Honest Gap Analysis (Design vs. Current Implementation at `02e9a02`)

| Domain | Claimed / Designed | Actual Code State Before Hardening | Concrete Gap / Defect Found | Action Plan |
| --- | --- | --- | --- | --- |
| **Credit & Emergency Bridge (`KE-D5`)** | Anti-softlock bridge without infinite credit exploit | `emergency_bridge_loan` only checked `cash < $500` & 1 active — lacked cooldown & lifetime misuse guard | **Exploit Risk:** Player could drain cash, take bridge, pay off early, and repeat without cooldown | **Fixed in KE-D9 Hardening:** Added `emergencyBridgeCooldownDays: 7`, `lastEmergencyBridgeDay`, and credit-score penalty (`-15`) on emergency bridge usage. |
| **Save Recovery (`KE-D5`)** | Graceful recovery from corrupted saves | `deserializeSnapshot` threw error; `loadGameFromLocalStore` let error propagate on manual load | Manual slot load error handling + corrupted JSON resilience needed explicit unit & integration coverage | **Fixed in KE-D9 Hardening:** Verified strict validation + safe fallback + all 6 PO Release Scenarios (`A–F`). |
| **Metropolitan World (`Track A`)** | Greater Harare metropolitan scale (16 districts, off-screen real-distance journeys) | `18×18` inner Harare grid with 5 short routes that turned around on-screen | **Major Product Gap:** Kombis never left the visible city; only 5 corridors existed; no progressive district unlocking or metropolitan map | **Built in KE-D10:** 16 geographically grounded Greater Harare districts, 14 corridors (preserving all 5 legacy IDs), 4 progressive unlock zones, **3-tier vehicle simulation (`local_3d` / `district_lod` / `offscreen_corridor`)** with physical highway portal exit & return, interactive SVG Metropolitan Map, and City-Scale Fleet Operations UI. |
| **Long-Form Story & Onboarding (`Track B`)** | 6-month narrative arc, original Zimbabwean cast, relationships, branching choices, onboarding | Progression had 5 tiers + 7 numeric milestones; zero story engine, zero characters, zero onboarding | **Major Product Gap:** No narrative arc, no characters, no choice consequences, no progressive onboarding | **Built in KE-D11:** Pure-TS data-driven Narrative Engine, 8 original Harare characters with persistent `-100..+100` relationships, 6 Chapters (`Month 1–6`) + Endless Endgame, real gameplay objectives, branching trade-off choices, non-blocking onboarding mission pill, and Save Schema V9 (`V1..V8 → V9`). |
| **Fleet Scalability & Multi-Viewport QA (`Track A/D`)** | 10 / 25 / 50 / 100 vehicles + `1280×720`, `1920×1080`, Tablet, `390×844`, `360×800` | Tested 3–4 starter vehicles at `1440×900` + mobile `390×844`/`360×800` | Untested at city scale (25–100 kombis) and `1280×720` / `1920×1080` / Tablet viewports | **Built in KE-D12:** 10/25/50/100-vehicle scalability stress test + 5-viewport Playwright visual QA + `< 120` draw-call enforcement. |

---

## 2. Extended Authoritative Roadmap (`KE-D9` → `KE-D12`)

| Assignment | Codename | Player-Facing Outcome | Save Impact | Verification Gate |
| --- | --- | --- | --- | --- |
| **KE-D9 (Hardened)** | Release Hardening & Anti-Exploit Audit | Anti-exploit credit bridge cooldown, 6 PO Release Scenarios (`A–F`), corrupted save safety, speed/pause invariance | Compatible with V8 | `tests/integration/keD9ReleaseScenarios.test.ts` + full Vitest |
| **KE-D10** | *Greater Harare* — 16-District Metropolitan World & 3-Tier Off-Screen Simulation | 16 coherent Harare districts in 4 progressive unlock zones, 14 routes, physical highway portal exit → real-km off-screen traversal → return re-entry, interactive Metropolitan Map, City-Scale Fleet Operations UI (`20–100+` kombis) | Save Schema V9 (with KE-D11) | `tests/unit/metropolitanWorld.test.ts`, `tests/integration/offscreenTransit.test.ts`, Playwright + screenshots |
| **KE-D11** | *The Road to Harare* — 6-Month Story Engine, 8 Characters, Relationships & Onboarding | Data-driven narrative engine, 8 persistent characters (Mai Rudo, Tee Moyo, Chipo Dube, Big Sam, Kuda Chari, Tariro, Chairman Gondo, Officer Makoni), Chapters 1–6 + Endless Endgame, real objectives, branching choices, Story-driven district unlocks, non-blocking onboarding tracker | Save Schema V9 (`V1..V8 → V9`) | `tests/unit/storyEngine.test.ts`, `tests/integration/storyMapIntegration.test.ts`, Playwright + screenshots |
| **KE-D12** | City-Scale Scalability (10–100 Vehicles), 5-Viewport Visual QA & Master Handover | Verified 10/25/50/100-vehicle stress suite, `1280×720` / `1920×1080` / Tablet / `390×844` / `360×800` visual QA across Chrome, Firefox & Mobile Chrome, `< 120` DC verified, Master Review Report | Verified `V1..V9` | `tests/integration/metropolitanScalability.test.ts`, `tests/browser/ke_d10_metropolitan_story.spec.ts`, full regression |
