# 06 — Asset & Dependency Register (`KE-D0-VR`)

Every runtime dependency, dev dependency, 3D model, Blender source file, and authored PNG texture in **Kombi Empire** is tracked below with verified provenance and license.

## 1. Runtime Dependencies
| Package | Version (Pinned) | License | Justification |
| --- | --- | --- | --- |
| `three` | `0.187.0` | MIT | Approved WebGL 3D renderer, OrthographicCamera, GLTFLoader, AnimationMixer, Raycaster, PCFSoftShadowMap (ADR-005) |

## 2. Development & Testing Dependencies
| Package | Version | License | Justification |
| --- | --- | --- | --- |
| `@types/three` | `0.187.0` (pinned) | MIT | Strict TypeScript definitions for Three.js `0.187.0` |
| `typescript` | `^5.8.3` | Apache-2.0 | Static type checking |
| `vite` | `^6.3.5` | MIT | Fast dev server, HMR, and vendor-chunked production build |
| `vitest` | `^3.1.4` | MIT | Headless Node unit & integration testing (enforces simulation independence) |
| `@playwright/test` | `^1.52.0` | Apache-2.0 | Real browser WebGL smoke tests, regression checks, FPS telemetry, visual review screenshots |

## 3. Art Production Tooling
| Tool | Version | License | Role |
| --- | --- | --- | --- |
| **Blender** | 4.2.16 LTS | GNU GPL v3 (authoring tool; exported artwork is 100% project-owned) | Primary 3D modeling, UV projection, PBR material authoring, skeletal rigging, animation, `.blend` source storage, and `.glb` export |

## 4. Authored 3D Models (Original Blender Source + glTF 2.0 `.glb` Exports)
*All 13 Gate A 3D models are originally authored in Blender for Kombi Empire with zero copyrighted third-party meshes and zero AI-generated assets.*

| Asset ID | Category | Editable Source (`.blend`) | Runtime Asset (`.glb`) | Author / License |
| --- | --- | --- | --- | --- |
| `kombi_hiace` | Hero Vehicle | `assets/source/blender/vehicles/kombi_hiace.blend` | `public/assets/models/vehicles/kombi_hiace.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `harare_central_rank` | Landmark Rank | `assets/source/blender/rank/harare_central_rank.blend` | `public/assets/models/rank/harare_central_rank.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `bldg_zambezi_house` | Commercial Building | `assets/source/blender/buildings/bldg_zambezi_house.blend` | `public/assets/models/buildings/bldg_zambezi_house.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `bldg_chinhoyi_hardware` | Retail Building | `assets/source/blender/buildings/bldg_chinhoyi_hardware.blend` | `public/assets/models/buildings/bldg_chinhoyi_hardware.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `bldg_sunrise_bakery` | Corner Shop & Kiosk | `assets/source/blender/buildings/bldg_sunrise_bakery.blend` | `public/assets/models/buildings/bldg_sunrise_bakery.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `char_commuter_rigged` | Animated 3D Character | `assets/source/blender/characters/char_commuter_rigged.blend` | `public/assets/models/characters/char_commuter_rigged.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `prop_jacaranda_tree` | Vegetation | `assets/source/blender/props/prop_jacaranda_tree.blend` | `public/assets/models/props/prop_jacaranda_tree.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `prop_acacia_tree` | Vegetation | `assets/source/blender/props/prop_acacia_tree.blend` | `public/assets/models/props/prop_acacia_tree.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `prop_market_stall` | Market Prop | `assets/source/blender/props/prop_market_stall.blend` | `public/assets/models/props/prop_market_stall.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `prop_vendor_umbrella` | Market Prop | `assets/source/blender/props/prop_vendor_umbrella.blend` | `public/assets/models/props/prop_vendor_umbrella.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `prop_street_lamp` | Street Furniture | `assets/source/blender/props/prop_street_lamp.blend` | `public/assets/models/props/prop_street_lamp.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `prop_billboard_harare` | Street Signage | `assets/source/blender/props/prop_billboard_harare.blend` | `public/assets/models/props/prop_billboard_harare.glb` | Original Kombi Empire Asset (Project Proprietary) |
| `prop_road_sign` | Street Signage | `assets/source/blender/props/prop_road_sign.blend` | `public/assets/models/props/prop_road_sign.glb` | Original Kombi Empire Asset (Project Proprietary) |

## 5. Authored PNG Textures & Harare Signage (`public/assets/textures/`)
*All 20 PNG maps are deterministically authored via `assets/source/blender/scripts/generate_textures.py` (zero AI image generation, zero copyrighted imagery).*
- **Buildings (`7` PNGs):** `harare_brick_albedo.png`, `harare_brick_bump.png`, `harare_plaster_albedo.png`, `harare_ochre_plaster_albedo.png`, `corrugated_terracotta_albedo.png`, `corrugated_bump.png`, `corrugated_zinc_albedo.png`, `corrugated_green_albedo.png`, `awning_striped_albedo.png`.
- **Environment (`4` PNGs):** `harare_asphalt_albedo.png`, `sidewalk_pavers_albedo.png`, `rank_plaza_albedo.png`, `market_earth_albedo.png`.
- **Signage (`8` PNGs):** `sign_zambezi_house.png`, `sign_chinhoyi_hardware.png`, `sign_sunrise_bakery.png`, `sign_airtime_kiosk.png`, `sign_rank_bays.png`, `sign_rank_office.png`, `billboard_harare.png`, `road_sign_mbare.png`.
- **Vehicles (`2` PNGs):** `kombi_plate_aek.png`, `kombi_dest_mbare.png`.

## 6. Third-Party Asset Packs Evaluated (Not Bundled in Gate A)
- **Quaternius (`https://quaternius.com/`, CC0):** Evaluated as optional future starter pack for extra pedestrian/vehicle variety in Gate B / `KE-D8`. Gate A hero assets (HiAce Kombi, Central Rank, 3 Harare buildings, rigged commuter, Jacaranda/Acacia/Mbare stalls) were custom-modeled in Blender per Product Owner directive.
- **Kenney (`https://kenney.nl/assets`, CC0):** Evaluated; custom Harare architecture prioritized over generic suburban blocks.
