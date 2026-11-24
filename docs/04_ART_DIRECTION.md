# 04 — Art Direction: Stylized 3D Contemporary African Urbanism (`KE-D0-VR`)

## 1. Visual Mandate (Updated for KE-D0-VR)
**Kombi Empire** is a **premium stylized 3D management simulation** set in **contemporary Harare, Zimbabwe**—targeting the craft, warmth, readability, and environmental charm of commercial indie tycoon games (*Two Point Hospital*, *Cities: Skylines*, *Rescue HQ*).

### Non-Negotiable Production Rules
- **Actual 3D Assets Only:** Every building, kombi, commuter rank structure, tree, stall, prop, and character is an authored 3D model exported in `.glb` format from editable Blender `.blend` source files and rendered in Three.js with real materials, authored PNG textures, directional sunlight, hemisphere sky fill, and real-time shadows.
- **No Procedural Geometric Substitutes:** Canvas-drawn boxes, flat icons, inline SVG game objects, and AI-generated images/textures are strictly prohibited as game artwork.
- **Authentic Contemporary Harare:** Grounded architectural detail—brise-soleil concrete sun-breakers, terracotta Zimbabwean brick, corrugated iron rank canopies, recessed framed windows, AC units, drainpipes, striped shopfront awnings, blooming purple jacarandas, flat-topped acacias, bustling market stalls with produce crates, and unmistakably recognizable Toyota HiAce commuter omnibuses.
- **No Clichés:** Never apply random tribal patterns to unrelated architecture, never make Harare generic sci-fi "Afrofuturism", and never build a generic American city with African labels.

## 2. Core Palette (Material & Lighting Anchors)
| Swatch | Hex | Role in 3D World & HUD |
| --- | --- | --- |
| **Midnight Navy** | `#132036` | Steel fascia, aluminum window mullions, asphalt shadows, dusk sky, HUD surfaces |
| **Warm Ochre** | `#D98A2B` | Harare highveld sunlight accent, kombi livery stripes, safety bay curbs, active HUD highlights |
| **Terracotta** | `#B84A32` | Harare face brick, corrugated rank canopy roof, red-earth verges, sun-breaker trim |
| **African Green** | `#2D6A4F` | Acacia/msasa foliage, bakery/kiosk awnings, positive revenue telemetry, kombi stripes |
| **Sand** | `#E8D8B9` | Sunlit plaster walls, concrete sidewalks, CBD precast facades |
| **Ivory** | `#F9F5EB` | Kombi base white paint, road markings, zebra crossings, crisp signage text |
| **Jacaranda Violet** | `#8E6AC8` | Signature Harare avenue jacaranda blossom canopies |

## 3. Lighting & Atmospheric Mood
- **Orthographic Isometric 3D Camera:** True orthographic projection at classic isometric elevation (`~35.264°` pitch, `45°` azimuth) with smooth pan, zoom (close enough to inspect kombi mirrors, interior seats, building balconies, and animated pedestrians!), and optional rotation/reset.
- **Daytime Harare Highveld Lighting:** Warm golden-white directional sunlight casting crisp soft PCF shadows across avenues and rank bays, balanced by warm sky-to-terracotta hemisphere ambient fill so shadows never turn muddy black.
- **Evening / Dusk Lighting:** Dynamic time-of-day shift into amber sunset and deep midnight navy twilight, automatically igniting emissive kombi headlights, red brake lights, glowing warm building windows, and golden street-lamp pools!
