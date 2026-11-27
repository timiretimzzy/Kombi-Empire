# KE-BETA3 Art Direction & Visual Transformation Bible

**Status:** Authoritative Visual Standard for `KE-BETA3` (Closed Beta Quality)  
**Target Style:** **Grounded Stylized Realism with Distinct Zimbabwean Architectural & Transport Identity**  
**Primary Art Tool:** Blender 4.5 LTS (`public/assets/models/**/*.glb`, PBR Metallic-Roughness glTF 2.0)  
**Real-Time Renderer:** Three.js WebGL2 (ACES Filmic Tone Mapping, Hemisphere + Warm Highveld Sun, Procedural Atmospheric Sky Dome, Instanced Urban Props & Traffic)

---

## 1. Core Visual Thesis

Harare is not a generic flat green grid with boxy blocks. Its visual personality comes from five unmistakable signatures that MUST read clearly at both Management isometric altitude and 1:1 street-level Driving camera:

1. **Highveld Sun & Golden-Earth Palette:** Warm Zimbabwean sunlight (`#FFF4DF` midday, `#FFAF68` golden-hour sunset), iron-rich red-ochre road verges (`#9B5B3B`), sun-cured Highveld grass (`#768650`–`#8A9459`), weathered grey-charcoal tar (`#3B3E42`–`#46494E`), and crisp white/amber road markings.
2. **Iconic Zimbabwean Hero Vehicles:** Toyota HiAce H100 (*Chikokoko* / *Dzimba*), H200 Siyaya, and 2018 Quantum Executive rendered with authentic proportions, recessed window glass, wipers, side mirrors, exterior door handles, roof drip rails, bumper steps, exhaust pipes, destination placards, and a **true Right-Hand-Drive (RHD) sculpted cockpit interior** (`kombi_cockpit_rhd.glb`) with A-pillars, sun visors, rearview mirror, instrument binnacle, center console, and steering column.
3. **Authentic Harare Urban Grounding:** Buildings never float on bare green grass. CBD, Mbare, and Southerton blocks sit on **concrete / paved urban lot pads** with kerbed sidewalks, perimeter precast durawalls, colonnade shopfront verandahs (`bldg_harare_arcaded_shops.glb`), and high-density walled compounds (`bldg_highveld_compound.glb`).
4. **Living Streetscape & Commuter Presence:** Harare streets feel inhabited — commuters wait at Central Rank bays and suburban stops, vendors shelter under colourful awnings, streetlamps, bollards, bus stop shelters, and jacaranda/msasa trees frame the avenues.
5. **Coherent Stylized PBR + Strict Performance Budget:** Rich matte plaster, weathered corrugated iron, brushed aluminium trim, and glossy kombi clearcoat — while keeping Management Mode strictly **`< 120` WebGL draw calls** across Chromium, Firefox, and Mobile Chrome.

---

## 2. Blender 4.5 Asset Production & QA Standards

Every new or upgraded `KE-BETA3` Blender asset obeys these non-negotiable standards:
- **Real-world metric scale:** `1 Blender unit = 1.0 meter`, ground plane at `Z = 0`, forward axis aligned consistently with existing `assetRegistry.ts` conventions.
- **Zero primitive placeholder geometry:** Every vehicle, cockpit, building, and commuter mesh uses sculpted/extruded/beveled forms, recessed glazing, trim bands, and clean multi-material PBR slots (`Principled BSDF`).
- **Clean scene hierarchy:** Named collections and semantic object names (no `Cube.001` junk).
- **Mandatory Blender EEVEE Studio Inspection:** Every upgraded/new asset is rendered in Blender 4.5 studio lighting (`docs/reports/screenshots/ke-beta3/blender/`) and directly visually inspected before Three.js integration.

---

## 3. KE-BETA3 Visual Upgrade Inventory

| Asset / System | Target Path | Visual Upgrade Delivered |
| --- | --- | --- |
| **Hero Kombis (H100, H200, Quantum)** | `public/assets/models/vehicles/hiace_*.glb` | Added sculpted side mirrors, twin windshield wipers, exterior door handles, roof gutter rails, rear bumper step, exhaust tip, recessed license plate housing, interior bench seats & dash visible through tinted glass. |
| **RHD HiAce Cockpit Interior** | `public/assets/models/vehicles/kombi_cockpit_rhd.glb` | Brand-new Blender 4.5 RHD cockpit: sculpted wraparound dash, recessed speedometer/tachometer/fuel gauge pod, A-pillars, windshield header with dual sun visors & rearview mirror, center radio/vent console, gearstick, door cards, and live-rotating steering wheel mount. |
| **Harare Arcaded Verandah Shops** | `public/assets/models/buildings/bldg_harare_arcaded_shops.glb` | Authentic First Street / Samora Machel / Mbare two-story colonnade commercial block with ground-floor verandah pillars, recessed shopfronts, colourful signage fascia, upper timber-framed windows, and parapet roofline. |
| **Highveld Precast-Wall Compound** | `public/assets/models/buildings/bldg_highveld_compound.glb` | Iconic Zimbabwean suburban house + precast concrete durawall perimeter, steel driveway gate, corrugated IBR hipped roof, verandah pillars, solar geyser/water tank, and courtyard plinth. |
| **Upgraded Rigged Commuters** | `public/assets/models/characters/char_commuter_rigged.glb` | Refined human head/neck/shoulder/clothing silhouette, backpack/handbag detail, and cleaner limb proportions — also deployed at Driving Mode Central Rank & bus stops! |
| **Open-World Ground, Sky & Density** | `src/game/rendering/three/driving/harareDrivingScene.ts` | Replaced flat green ground with procedural tiled Highveld terrain PBR texture + merged urban concrete lot pads + perimeter durawalls + atmospheric Highveld sky dome synced to Dawn/Day/Sunset/Night/Rain + higher CBD/Mbare building density + roadside commuter crowds. |
| **Management Mode Atmosphere** | `src/game/rendering/three/lighting/harareLighting.ts`, `groundBuilder.ts` | Warmer Highveld daylight contrast, richer red-earth/grass/asphalt material fidelity, preserving `< 120` draw calls. |
| **UI / UX Polish (`KE-VD1`)** | `src/game/ui/hud.ts`, `src/game/ui/drivingHud.ts`, `src/style.css` | Fixed `1280×720` topbar cash-delta overlap, non-obstructing toast notifications, cleaner Act I–IV Story progression & Earned Ending checklist, and contextual Beta Quick Guide. |
