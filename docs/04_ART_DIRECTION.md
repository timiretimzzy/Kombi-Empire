# 04 — Art Direction: Contemporary African Urbanism

## 1. Visual Mandate
**Kombi Empire** must look unmistakably like **contemporary Harare, Zimbabwe**—vibrant, sun-drenched, busy, commercial-grade, and grounded in real Southern African urban life.

### Strict Guardrails
- **DO:** Depict sunlit Zimbabwean concrete and brick commercial blocks, corrugated iron & steel rank canopies, jacaranda trees in purple bloom alongside green acacia/msasa foliage, striped vendor umbrellas, bustling market stalls, painted destination boards (`MBARE`, `CBD`, `CHITUNGWIZA`, `AVONDALE`), bold kombi stripes & roof racks, red-earth verges, asphalt roads with crisp white/yellow markings and speed humps.
- **DO NOT:** Produce a sterile generic low-poly block city with tinted roofs.
- **DO NOT:** Use generic sci-fi "Afrofuturism" tropes or plaster arbitrary tribal patterns onto unrelated architectural surfaces. Use geometric motifs with architectural restraint (e.g., subtle frieze bands, rank signage borders, and UI dividers).

## 2. Core Color Palette
The starting art-direction palette establishes visual harmony across both the isometric city and the commercial game HUD:

| Swatch | Hex | Role |
| --- | --- | --- |
| **Midnight Navy** | `#132036` | Deep UI chrome, asphalt shadows, night ambience, typography anchors |
| **Warm Ochre** | `#D98A2B` | Primary brand accent, taxi/kombi stripes, Harare sunlight highlights, active HUD controls |
| **Terracotta** | `#B84A32` | Harare brick facades, market roofs, clay verges, warm architectural contrast |
| **African Green** | `#2D6A4F` | Positive profit indicators, lush urban foliage, kombi livery accent, signage |
| **Sand** | `#E8D8B9` | Sidewalks, concrete plazas, sunlit plaster walls, warm neutral surfaces |
| **Ivory** | `#F9F5EB` | Crisp HUD text, road markings, kombi white base coats, signage backgrounds |

Supporting environmental accents:
- **Jacaranda Bloom:** `#8E6AC8` (signature Harare avenue trees)
- **Harare Asphalt:** `#3A3F4B` (warm slate-charcoal roadways)
- **Red Earth Verge:** `#9E5136` (exposed soil edges along peri-urban roads)

## 3. Environmental Storytelling (Making the City Alive)
Even in the `KE-D0` visual prototype, the Harare commuter rank scene must feel inhabited:
- **Architectural Variety:**
  - Central Commuter Rank canopy (steel trusses, corrugated pitched roof, numbered loading bays `BAY 1–3`, destination signboards, rank marshal booth).
  - Contemporary Harare commercial blocks (2–5 story concrete/brick buildings with ground-floor shopfront awnings—hardware store, airtime/mobile-money kiosk, bakery, tyre & spares shop).
  - Informal market stalls & vendor umbrellas along the rank perimeter (fresh produce crates, shaded canopies).
  - Harare skyline anchor building (terracotta & cream modernist mid-rise with recessed window balconies).
- **Road & Street Furniture:** Multi-lane asphalt avenues, yellow curb markings at rank bays, pedestrian zebra crossings, speed humps, street lamps, billboards, bus stop shelters, and trash bins.
- **Life & Motion:**
  - Animated kombis with distinct liveries, roof racks, windshields, headlights, tail lights, wheels, and directional facing along road vectors.
  - Animated pedestrians walking sidewalks, queuing inside rank bays, and browsing vendor stalls.
  - Dynamic subtle sunlight & time-of-day color grading (warm golden morning, bright midday, rich amber late afternoon, deep navy dusk with glowing headlights and streetlamps).

## 4. HUD & Commercial Game Interface
The interface must look like a polished commercial tycoon game (inspired by tactile modern city/transport sims), never a flat SaaS admin table:
- Warm Midnight Navy frosted surfaces with subtle Warm Ochre hairline borders and crisp Ivory typography.
- High-contrast financial figures in tabular monospace numerals so live cash and revenue updates never jitter.
- Clear visual hierarchy:
  - **Top Resource Bar:** Brand emblem, Cash (`$`), Daily Net, Fleet Count, Company Reputation, Current Harare District.
  - **Left Navigation Rail:** Tactile icon+label buttons (`City View`, `Fleet`, `Routes`, `Staff`, `Finances`) with clear active state and clean `KE-D0` scope indicators where future panels plug in.
  - **Right Contextual Inspector:** Slides cleanly into view when clicking a kombi or the commuter rank on the canvas—displaying live status badge, vehicle livery swatch, passenger load bar, condition meter, route badge, and quick camera-follow toggle.
  - **Bottom Control Dock:** Operating Day & Clock, Time-of-Day sun/moon indicator, Pause / `1x` / `2x` / `4x` speed buttons, camera zoom/reset shortcuts, and live Operations Ticker.
