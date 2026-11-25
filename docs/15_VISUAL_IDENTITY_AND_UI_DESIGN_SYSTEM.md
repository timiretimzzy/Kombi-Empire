# 15 — Visual Identity & UI Design System (`KE-VD1`)

**Directive:** `KE-VD1` — Global Visual Identity & UI Design Directive (Permanent Product Mandate)  
**Effective:** Immediately across all existing screens and all subsequent milestones (`KE-D2` through `KE-D9`)  
**Source Implementation:** [src/styles/fonts.css](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/styles/fonts.css), [src/styles/tokens.css](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/styles/tokens.css), [src/styles/components.css](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/styles/components.css), [src/style.css](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/style.css), [src/game/ui/icons.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/ui/icons.ts)

---

## 1. Art Direction & Brand Personality

**Kombi Empire** is a premium, stylized 3D African transport and business management simulation grounded in contemporary **Harare, Zimbabwe**.

Every interface screen must embody three non-negotiable pillars:
1. **Personality:** Tactile transport signage, Harare terracotta brickwork, dispatch manifests, and workshop order sheets — **never** a generic dark-navy SaaS dashboard or enterprise ERP admin panel.
2. **Readability:** Effortless at-a-glance comprehension without squinting, enforced by real display/body/mono typographic roles and strict desktop/mobile minimum sizes.
3. **Immersion:** The 3D Harare world and operating Toyota HiAce kombis remain the centerpiece; UI frames and supports the city rather than burying it under opaque stacked cards.

**Directional Benchmarks (inspiration, not templates):**
- *Cities: Skylines* — clear city-management information hierarchy and uncluttered HUD framing.
- *Two Point Hospital* — approachable warmth, crisp light editorial surfaces, and playful management clarity.
- *Transport Fever 2* — purposeful operational tables, financial clarity, and vehicle/route telemetry.

**Anti-Patterns Permanently Prohibited:**
- Uniform dark-navy (`#0C1524` / `#132036`) + neon-orange SaaS cards everywhere.
- Sub-12px tiny uppercase metadata labels.
- Excessive pill-shaped buttons (`border-radius: 999px`) and nested rounded cards inside rounded cards.
- Generic glassmorphism blur panels with thin uniform borders around every element.

---

## 2. Typography System

Three complementary typefaces create unmistakable functional separation:

| Role | Font Family | Weights Self-Hosted | Where to Use |
| --- | --- | --- | --- |
| **Display & Signage** | `Barlow Condensed` | `600`, `700`, `800` | Main screen titles, panel headers, section/item headings, dealership model titles, prominent CTA buttons, architectural status stamps |
| **Body & Interface** | `Inter` | Variable `400–700` | General UI copy, descriptions, navigation labels, tooltips, dropdowns, instructions, operations ticker |
| **Financial & Telemetry** | `IBM Plex Mono` | `400`, `500`, `600`, `700` | Cash balances (`US$`), daily revenue, fuel quantities, vehicle specs, simulation clock, tabular statistics (`font-variant-numeric: tabular-nums`) |

### Minimum Desktop Type Scale (`src/styles/tokens.css`)
| Element | Token | Target Range | Implemented Default |
| --- | --- | --- | --- |
| Main screen titles | `--ke-text-display` | `26–32px` | `28px` (HUD brand `26px`, Garage title `28px`) |
| Panel headings | `--ke-text-panel` | `19–23px` | `22px` |
| Section / item headings | `--ke-text-section` | `16–18px` | `17px–18px` |
| Body text | `--ke-text-body` | `14–16px` | `14px` |
| Secondary descriptions | `--ke-text-desc` | `13–14px` | `13px` |
| Small metadata / labels | `--ke-text-meta` | `12px` minimum | `12px` (hard floor across desktop & mobile) |
| Major financial figures | `--ke-text-kpi` | `20–26px` | `22px` (Cash / Garage Cash / Net Profit), `20px` (Rev / Fleet / Rep / Clock) |

---

## 3. Self-Hosted Font Assets & Verified Licenses

Zero runtime requests are made to external font CDNs. All `.woff2` font files are self-hosted in `public/fonts/` and tracked in [docs/06_ASSET_REGISTER.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/06_ASSET_REGISTER.md):

| Family | Self-Hosted Files (`public/fonts/`) | Author | License |
| --- | --- | --- | --- |
| **Barlow Condensed** | `barlow-condensed-600.woff2`, `barlow-condensed-700.woff2`, `barlow-condensed-800.woff2` | Jeremy Tribby | SIL Open Font License 1.1 |
| **Inter** | `inter-variable.woff2` (weights `400–700`) | Rasmus Andersson | SIL Open Font License 1.1 |
| **IBM Plex Mono** | `ibm-plex-mono-400.woff2`, `ibm-plex-mono-500.woff2`, `ibm-plex-mono-600.woff2`, `ibm-plex-mono-700.woff2` | Mike Abbink / IBM Corp. | SIL Open Font License 1.1 |

Fallback stacks are preserved in `--ke-font-display`, `--ke-font-body`, and `--ke-font-mono`.

---

## 4. Controlled Color System & Semantic Tokens

### Core Harare Brand Palette
| Color Name | Token | Hex | Deliberate Role |
| --- | --- | --- | --- |
| **Asphalt Charcoal** | `--ke-charcoal` | `#252B30` | Primary dark HUD chrome (top status bar, dispatch rail, time dock, panel headers, 3D showroom surround) |
| **Warm Ivory** | `--ke-ivory` | `#F1E8D7` | Primary light management sheets (drawers, inspectors, workshop order ledger, dealership spec sheets) & crisp light text on dark chrome |
| **Transport Amber** | `--ke-amber` | `#E9A13B` | Important primary actions (`Garage`, `Acquire Kombi`, `Buy`, `Upgrade`), active studio angle, company cash highlight |
| **Terracotta** | `--ke-terracotta` | `#A95637` | Harare architectural & cultural identity (brand pennant, panel top edge, active nav spine, generation badges, paused state) |
| **Kombi Green** | `--ke-green` | `#579B4B` | Fleet & positive operational states (`Boarding`, `Profitable Day`, `Installed`, positive revenue, valid construction) |
| **Road Concrete** | `--ke-concrete` | `#B9B3A7` | Secondary neutral surfaces, muted dark-chrome labels, subtle structural dividers |

### Light / Dark Surface Hierarchy Rules
- **HUD Chrome (Dark Surface `#252B30`):** Anchors the perimeter of the 3D viewport without washing out daylight scenes. Uses `--ke-text-on-dark` (`#F1E8D7`) and `--ke-text-on-dark-muted` (`#C6C0B4`).
- **Management Sheets & Ledgers (Light Surface `#F1E8D7`):** Every readable management document (Fleet, Construction, Routes, Daily Ledger, Vehicle/Rank/Structure Inspector, Garage Workshop catalog, Dealership Spec Cards) sits on **Warm Ivory** with high-contrast charcoal ink (`--ke-text-on-light: #1E2327`) and a full-bleed **Charcoal + Terracotta** header band.
- **Restraint Rule:** Do not apply every brand color to every control. Amber = primary player action; Green = positive operational/financial state; Terracotta = Harare brand structure & alerts/pauses.

---

## 5. Spacing, Shape & Elevation System

- **4px Base Grid:** `--ke-space-1` (`4px`), `--ke-space-2` (`8px`), `--ke-space-3` (`12px`), `--ke-space-4` (`16px`), `--ke-space-5` (`20px`), `--ke-space-6` (`24px`).
- **Tight Architectural Radii:** `--ke-radius-xs: 2px` (stamps/badges), `--ke-radius-sm: 4px` (buttons, inputs, stat cells), `--ke-radius-md: 6px` (HUD bars, Warm Ivory sheets, modals). Avoid soft `14px–16px` SaaS boxes and `999px` pill bloat.
- **Tactile Elevation:** Crisp directional shadows (`--ke-shadow-hud`, `--ke-shadow-sheet`, `--ke-shadow-modal`) plus `2px–3px` physical bottom-border bevels on interactive buttons.

---

## 6. Component Standards

### Button Hierarchy (`src/styles/components.css`)
1. **Primary Action (`.primary-btn`, `.hud-action-primary`, `.part-action-btn`):** Transport Amber (`#E9A13B`), `Barlow Condensed` uppercase (`16–18px` bold), dark charcoal ink (`#1C2125`), `3px` deep amber bottom bevel (`#BF7A1B`), subtle lift on hover and press-down on `:active`.
2. **Secondary Action (`.secondary-btn`, `.svc-btn`):** Warm Ivory Bright (`#FAF5EA`) on light sheets or Asphalt Elevated (`#313940`) on dark chrome, `Inter` `13–14px` SemiBold, crisp structural border.
3. **Positive / Active Confirmation (`.part-action-btn.done`, `.following`):** Kombi Green (`#579B4B`) with Warm Ivory Bright text (maintains `opacity: 0.94` when disabled so `INSTALLED` stays razor-sharp).
4. **Destructive Action (`.danger-outline`, `.svc-btn.danger`):** Terracotta-crimson (`#B53A2D`) outline + soft tint; fills solid red with ivory text on hover.
5. **Disabled State:** `opacity: 0.46`, `cursor: not-allowed`, zero hover lift.

### Panel Hierarchy
- **Tier 1 — Perimeter HUD Chrome:** Top Status Bar (`64px`), Left Dispatch Rail (`76px`), Bottom Time & Operations Dock (`56px`) in Asphalt Charcoal.
- **Tier 2 — Contextual Warm Ivory Sheets:** Floating Left Management Drawer (`356px`) and Right Selection Inspector (`356px`) with Charcoal/Terracotta headers and clean concrete-divided editorial rows (no cards-inside-cards).
- **Tier 3 — Full-Focus Workspace Modal:** Garage & Dealership (`min(1248px, 100%) × min(760px, 94vh)`) pairing an Asphalt Charcoal 3D showroom stage with a Warm Ivory workshop order ledger.

---

## 7. Iconography Standards (`src/game/ui/icons.ts`)

- Custom weighted `2.1px–2.3px` stroke geometric silhouettes with subtle `0.25–0.28` opacity solid fills to read cleanly at `18px–24px` on both Charcoal and Warm Ivory.
- Every icon reflects Harare commuter operations (boxy HiAce kombi, Zambezi House skyline, wrench/workshop, terminal arch canopy, highway route pin, banknote ledger).
- Future icons introduced in `KE-D2` (staff/driver cap, spanner breakdown, fuel nozzle, route frequency) must match the same `24×24` viewBox and `2.1px` stroke weight.

---

## 8. Responsive Rules (Desktop `1280×720+` & Mobile `390×844`)

Mobile layouts are deliberately adapted rather than scaled down:
- **Top Status Bar (`<= 860px`):** Two-row Asphalt Charcoal fascia — Row 1 holds compact Terracotta `KOMBI EMPIRE` title + Garage & Save icon buttons; Row 2 displays a clean `2×2` tabular KPI grid (`Company Cash`, `Today Revenue`, `Active Fleet`, `Reputation`) with `12px` labels and `16px` mono figures — zero truncation or horizontal scroll.
- **Navigation (`<= 860px`):** Docks cleanly above the bottom time bar (`bottom: 64px`, full width minus `16px` margins) with 7 evenly distributed flex tabs using `18px` icons and `12px` Barlow Condensed labels.
- **Sheets & Inspectors (`<= 860px`):** Anchor cleanly at `bottom: 126px` with `max-height: 44vh`, guaranteeing the live 3D Harare Central Rank remains visible in the upper half of the viewport.
- **Garage (`<= 960px`):** Transitions to a single vertical scrollable flex stack (`240px` 3D showroom canvas + single-row horizontally scrollable camera bar + `3×2` Warm Ivory telemetry strip + full-width Workshop catalog) with zero element overlap.

---

## 9. Animation & Interaction Principles

Every consequential management action must provide immediate, purposeful feedback without hurting frame pacing:
- **Financial Transactions:** Cash readouts trigger `.ke-pulse` (`320ms`) when cash changes; profitable vs deficit days show distinct Kombi Green vs Terracotta banners in the Operating Ledger.
- **Garage Upgrades & Acquisitions:** Installing a part, applying a respray, repairing, refueling, or buying a kombi triggers the Kombi Green `.ke-feedback-strip` slide-in confirmation (`180ms`) plus immediate live 3D vehicle update.
- **Simulation Speed & Pause:** Active speed (`1×`, `2×`, `4×`) glows in Transport Amber; Pause snaps unmistakably to Terracotta red.
- **Tactile Controls:** `110ms` hover lift (`-1px`) and active press (`+1px` + bevel compression) across all buttons.

---

## 10. Screen-Specific Guidelines (Progressive Roadmap)

| Screen | Milestone | Visual Standard |
| --- | --- | --- |
| **Main HUD & Navigation** | `KE-VD1` (Applied) | Charcoal fascia + Terracotta pennant, tabular concrete-divided KPIs, Warm Ivory active dispatch folder tab |
| **Garage & Dealership** | `KE-VD1` (Applied) | Two-tone Charcoal 3D turntable + Warm Ivory workshop order sheet & showroom brochures |
| **Vehicle / Rank / Structure Inspectors** | `KE-VD1` (Applied) | Warm Ivory manifest sheets, mechanical gauges, bold upgrade callout blocks |
| **Construction & Fleet Drawers** | `KE-VD1` (Applied) | Editorial Warm Ivory list rows separated by concrete rules |
| **Daily Operating Ledger** | `KE-VD1` (Applied) | Profit/Loss status banner + visual Fare Revenue vs Fuel Burn bar comparison |
| **Route Dispatch & Schedule Manager** | `KE-D2` (Next) | Must inherit Warm Ivory sheet + Charcoal header, Barlow Condensed corridor titles, IBM Plex Mono headway/profit tables, Kombi Green active bays |
| **Staff & Crew Management** | `KE-D2` / `KE-D3` | Must inherit Warm Ivory roster rows, trait tags, wage telemetry, and tactile hiring buttons |
| **Multi-Day Financial Analytics** | `KE-D2` / `KE-D3` | Expand Operating Ledger with multi-day bar/trend chart using Kombi Green (revenue) & Terracotta (expenses) on Warm Ivory |

---

## 11. Mandatory Visual QA Acceptance Criteria

Every future UI milestone must pass [tests/browser/ke_vd1_ui_qa.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_vd1_ui_qa.spec.ts) and a human-eye visual review of captured browser screenshots before sign-off:
1. All 3 self-hosted font families (`Barlow Condensed`, `Inter`, `IBM Plex Mono`) report `status === 'loaded'` in `document.fonts`.
2. Automated desktop font-size gates pass: Cash KPI `>= 20px`, Panel heading `>= 19px`, Body `>= 14px`, KPI & Nav labels `>= 12px`.
3. Zero horizontal overflow (`scrollWidth <= innerWidth`) on Desktop (`1280×720`) and Mobile (`390×844`).
4. Zero overlapping containers, clipped buttons, or unreadable disabled/status states across captured Desktop & Mobile screenshots.
5. 3D Harare world remains dominant, interactive, and within the `< 120` draw-call performance budget.
