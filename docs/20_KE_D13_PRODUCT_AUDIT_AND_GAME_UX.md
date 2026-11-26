# 20 — KE-D13 Honest Product Audit & Game Experience Overhaul

- **Milestone:** `KE-D13` — Game Experience, Visual Identity & Tactile Feedback Overhaul
- **Audit Method:** Direct inspection of live screenshots (`docs/reports/screenshots/ke-d10-d12/01..09`), source code (`hud.ts`, `garageModal.ts`, `main.ts`, `tokens.css`, `components.css`, `style.css`), and playthrough across `1920×1080`, `1280×720`, `820×1180`, `390×844`, and `360×800`.

---

## 1. Honest Product Audit — Concrete Defects Found in Pre-D13 Build

| # | Screen / Component | Specific Visual or UX Failure Observed | Root Cause | KE-D13 Concrete Fix |
| :---: | :--- | :--- | :--- | :--- |
| 1 | Desktop `1280×720` Left Nav Rail (`01_desktop_1280_story_chapter.png`) | **`Cashflow` button is clipped/scrolled out of view** on `720px`-tall laptops; 11 uniform buttons read like an admin sidebar rather than grouped game tools | `.nav-btn` height `52px` × 11 + padding = `616px > 560px` available viewport height | Compact tactile `44px` grouped dispatch rail with clear category dividers so **all 11 buttons fit 100% visible at `1280×720` with zero scrolling** |
| 2 | 3D Harare World Viewport (`harareThreeScene.ts` + `main.ts`) | **Zero world-space feedback** when kombis earn fares, depart bays, leave onto highways, or get repaired; economic life feels disconnected from the 3D vans | Revenue/status updates only mutated topbar text & bottom log line | New `WorldFeedbackOverlay` (`src/game/ui/worldFeedbackOverlay.ts`) projecting floating `+$18.00`, `DISPATCHED!`, `SEKE HWY`, `REPAIRED!` popups directly above 3D kombis & Central Rank (`0` extra WebGL draw calls) |
| 3 | Major Achievements (District Unlock, Chapter Complete, New Kombi, Tier Promotion) | Major milestones use the exact same plain 1-line green toast as clicking `Save` | Single `hud.showToast()` channel for routine & celebratory events | New non-blocking **Harare Dispatch Celebration Banner** (`#hud-celebration-banner`) with brass/terracotta ribbon, reward stamp, sound triad, and click-to-dismiss |
| 4 | Vehicle World Inspector (`hud.ts` lines 2280–2410) | **No 1-click Repair or Refuel** on the selected kombi card; players must open the full 3D Garage modal just to refuel or repair | Only `Dispatch`, `Garage`, and `Follow` were exposed on the inspector | Add direct 1-click **Repair** (`btn-inspector-repair`) & **Refuel** (`btn-inspector-refuel`) action buttons with live USD cost right inside Vehicle Inspector |
| 5 | Story Objectives (`Story → Chapter`) & Rank Inspector | Story objectives list progress bars (`0/45`, `3/4 routes`) with **no action shortcut**; Rank Inspector has no jump to `Build` or `Metro Map` | Passive text list without contextual navigation hooks | Add contextual **`Go →`** jump buttons on every incomplete Story objective (jumping straight to Routes, Garage, Build, Staff, or Metro Map) + quick shortcuts in Rank Inspector |
| 6 | Topbar Financial Feedback & World Immersion | Cash jumps silently with only a subtle scale pulse; no way to collapse secondary chrome to admire the 3D city | No delta pop chip and no focus-mode toggle | Add animated **Topbar Cash Delta Chip** (`+$24` / `-$120`) + **City Focus Mode toggle (`[H]`)** (`btn-toggle-hud-focus`) |
| 7 | Reduced-Motion Accessibility (`style.css` / `components.css`) | Animations lacked `@media (prefers-reduced-motion: reduce)` handling | No reduced-motion media query | Add full `prefers-reduced-motion` guard across CSS and `WorldFeedbackOverlay` |

---

## 2. Visual Identity Upgrade (`KE-VD1` → `KE-VD2` Game Feel)
- Preserves the approved `KE-VD1` Harare palette (**Asphalt Charcoal**, **Warm Ivory**, **Transport Amber**, **Harare Terracotta**, **Kombi Green**, **Road Concrete**) and self-hosted fonts (**Barlow Condensed**, **Inter**, **IBM Plex Mono**).
- Elevates the game chrome with **Harare Rank Brass/Amber Signage accents**, **floating world-space coin/status popups**, **celebratory Dispatch Stamp ribbons**, **grouped tactile rail ergonomics**, and **context-sensitive world-to-management jumps** — zero SaaS dashboard bloat, zero extra WebGL draw calls, and 100% compatibility across all 5 target viewports (`1920×1080`, `1280×720`, `820×1180`, `390×844`, `360×800`).
