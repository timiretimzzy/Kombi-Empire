# 06 — Asset & Dependency Register (`KE-D1` / `KE-D1-VR`)

Every runtime dependency, dev dependency, 3D model (31 `.glb` assets + editable `.blend` sources), and authored PNG texture in **Kombi Empire** is tracked below with verified provenance and license.

## 1. Runtime Dependencies
| Package | Version (Pinned) | License | Justification |
| --- | --- | --- | --- |
| `three` | `0.187.0` | MIT | Approved WebGL 3D renderer, OrthographicCamera, GLTFLoader, RoomEnvironment/PMREMGenerator, AnimationMixer, Raycaster, PCFSoftShadowMap, BufferGeometryUtils (ADR-005) |
| `pg` | `^8.16.0` | MIT | Official self-hosted PostgreSQL client driver for KE-D21 accounts, sessions, cloud saves, and beta feedback (`server/`) |
| `nodemailer` | `^7.0.0` | MIT-0 | Configurable self-hosted SMTP email delivery for account verification & password reset (`server/src/email.ts`) |
| `@node-rs/argon2` | `^2.0.2` | MIT | Native Argon2id password hashing (OWASP baseline) for self-hosted player authentication (`server/src/crypto.ts`) |

## 2. Development & Testing Dependencies
| Package | Version | License | Justification |
| --- | --- | --- | --- |
| `@types/three` | `0.187.0` (pinned) | MIT | Strict TypeScript definitions for Three.js `0.187.0` |
| `typescript` | `^5.8.3` | Apache-2.0 | Static type checking |
| `vite` | `^6.3.5` | MIT | Fast dev server, HMR, and vendor-chunked production build |
| `vitest` | `^3.1.4` | MIT | Headless Node unit & integration testing (enforces simulation independence) |
| `@playwright/test` | `^1.52.0` | Apache-2.0 | Real browser WebGL tests, FPS & draw-call telemetry, visual review screenshots |

## 3. Art Production Tooling
| Tool | Version | License | Role |
| --- | --- | --- | --- |
| **Blender** | 4.2.16 LTS | GNU GPL v3 (authoring tool; exported artwork is 100% project-owned) | Primary 3D modeling, UV projection, PBR material authoring, skeletal rigging, animation, `.blend` source storage, and WebP-compressed `.glb` export |

## 4. Authored 3D Models (31 Original Blender `.blend` + glTF 2.0 `.glb` Exports)
*All 31 3D models are originally authored in Blender 4.2.16 LTS for Kombi Empire with zero copyrighted third-party meshes and zero AI-generated assets.*

### 4.1 Hero Modular Toyota HiAce Fleet (`assets/source/blender/scripts/build_kombis_modular.py` — Refined in `KE-D1-VR`)
*Preview Cycles verification harness: `assets/source/blender/scripts/render_ke_d1_vr_previews.py`.*
| Asset ID | Category | Editable Source (`.blend`) | Runtime Asset (`.glb`) | Tris / Mats / Size | Author / License |
| --- | --- | --- | --- | --- | --- |
| `hiace_old_h100` | Hero Vehicle (1998 H100 High-Roof) | `assets/source/blender/vehicles/hiace_old_h100.blend` | `public/assets/models/vehicles/hiace_old_h100.glb` | 10,362 / 19 / 593.6 KB | Original Kombi Empire Asset |
| `hiace_standard_h200` | Hero Vehicle (2007 H200 Siyaya / Commuter) | `assets/source/blender/vehicles/hiace_standard_h200.blend` | `public/assets/models/vehicles/hiace_standard_h200.glb` | 10,943 / 19 / 622.5 KB | Original Kombi Empire Asset |
| `hiace_newer_quantum` | Hero Vehicle (2018+ Quantum Semi-Bonnet) | `assets/source/blender/vehicles/hiace_newer_quantum.blend` | `public/assets/models/vehicles/hiace_newer_quantum.glb` | 12,070 / 20 / 710.5 KB | Original Kombi Empire Asset |

### 4.2 Swappable 3D Modular Vehicle Components (`KE-D1-VR` Revolved Automotive Wheels & Accessories)
| Asset ID | Category | Editable Source (`.blend`) | Runtime Asset (`.glb`) | Tris / Mats / Size | Author / License |
| --- | --- | --- | --- | --- | --- |
| `wheel_steel` | Stamped Commercial Steel Wheel (32-seg revolved) | `assets/source/blender/components/wheel_steel.blend` | `public/assets/models/components/wheel_steel.glb` | 2,084 / 4 / 80.7 KB | Original Kombi Empire Asset |
| `wheel_alloy` | Deep-Dish Chrome Whitewall Alloy (32-seg revolved) | `assets/source/blender/components/wheel_alloy.blend` | `public/assets/models/components/wheel_alloy.glb` | 2,484 / 4 / 93.4 KB | Original Kombi Empire Asset |
| `wheel_premium` | 10-Spoke Bi-Tone Machined Executive Alloy + Brake Disc | `assets/source/blender/components/wheel_premium.blend` | `public/assets/models/components/wheel_premium.glb` | 2,412 / 4 / 106.9 KB | Original Kombi Empire Asset |
| `roof_rack` | Utility Roof Rack & Spare Tyre | `assets/source/blender/components/roof_rack.blend` | `public/assets/models/components/roof_rack.glb` | 536 / 5 / 32.4 KB | Original Kombi Empire Asset |
| `roof_expedition` | Expedition Basket & LED Bar | `assets/source/blender/components/roof_expedition.blend` | `public/assets/models/components/roof_expedition.glb` | 668 / 4 / 41.2 KB | Original Kombi Empire Asset |
| `bumper_nudge` | Chrome Tubular Nudge Bar | `assets/source/blender/components/bumper_nudge.blend` | `public/assets/models/components/bumper_nudge.glb` | 276 / 2 / 15.2 KB | Original Kombi Empire Asset |
| `bumper_guard` | Matte-Black Bullbar & Twin LED Pods | `assets/source/blender/components/bumper_guard.blend` | `public/assets/models/components/bumper_guard.glb` | 356 / 3 / 26.9 KB | Original Kombi Empire Asset |

### 4.3 Central Rank Visual Progression (Level 1 → Level 2 → Level 3) & Buildable Structures
| Asset ID | Category | Editable Source (`.blend`) | Runtime Asset (`.glb`) | Tris / Size | Author / License |
| --- | --- | --- | --- | --- | --- |
| `rank_lvl1_basic` | Central Rank (Level 1) | `assets/source/blender/rank/rank_lvl1_basic.blend` | `public/assets/models/rank/rank_lvl1_basic.glb` | 604 / 131.3 KB | Original Kombi Empire Asset |
| `harare_central_rank` | Central Rank (Level 2) | `assets/source/blender/rank/harare_central_rank.blend` | `public/assets/models/rank/harare_central_rank.glb` | 3,572 / 438.6 KB | Original Kombi Empire Asset |
| `rank_lvl3_terminal` | Major Terminal (Level 3) | `assets/source/blender/rank/rank_lvl3_terminal.blend` | `public/assets/models/rank/rank_lvl3_terminal.glb` | 3,240 / 239.4 KB | Original Kombi Empire Asset |
| `construction_site` | Active Construction Site | `assets/source/blender/structures/construction_site.blend` | `public/assets/models/structures/construction_site.glb` | 620 / 38.4 KB | Original Kombi Empire Asset |
| `struct_workshop` | Maintenance Workshop | `assets/source/blender/structures/struct_workshop.blend` | `public/assets/models/structures/struct_workshop.glb` | 528 / 103.0 KB | Original Kombi Empire Asset |
| `struct_shelter` | Commuter Shelter | `assets/source/blender/structures/struct_shelter.blend` | `public/assets/models/structures/struct_shelter.glb` | 232 / 32.2 KB | Original Kombi Empire Asset |
| `struct_kiosk` | Airtime & Snack Kiosk | `assets/source/blender/structures/struct_kiosk.blend` | `public/assets/models/structures/struct_kiosk.glb` | 308 / 38.3 KB | Original Kombi Empire Asset |
| `struct_office` | Transport Company Office | `assets/source/blender/structures/struct_office.blend` | `public/assets/models/structures/struct_office.glb` | 532 / 55.7 KB | Original Kombi Empire Asset |
| `struct_security_gate` | Security Gate & Booth | `assets/source/blender/structures/struct_security_gate.blend` | `public/assets/models/structures/struct_security_gate.glb` | 320 / 25.5 KB | Original Kombi Empire Asset |
| `struct_parking_bay` | Fleet Staging & Parking Bay | `assets/source/blender/structures/struct_parking_bay.blend` | `public/assets/models/structures/struct_parking_bay.glb` | 280 / 74.6 KB | Original Kombi Empire Asset |

### 4.4 Harare Commercial Buildings, Street Props & Animated Character
| Asset ID | Category | Editable Source (`.blend`) | Runtime Asset (`.glb`) | Tris / Size | Author / License |
| --- | --- | --- | --- | --- | --- |
| `bldg_zambezi_house` | Commercial Building | `assets/source/blender/buildings/bldg_zambezi_house.blend` | `public/assets/models/buildings/bldg_zambezi_house.glb` | 7,076 / 510.9 KB | Original Kombi Empire Asset |
| `bldg_chinhoyi_hardware` | Retail Building | `assets/source/blender/buildings/bldg_chinhoyi_hardware.blend` | `public/assets/models/buildings/bldg_chinhoyi_hardware.glb` | 2,064 / 312.6 KB | Original Kombi Empire Asset |
| `bldg_sunrise_bakery` | Corner Shop & Kiosk | `assets/source/blender/buildings/bldg_sunrise_bakery.blend` | `public/assets/models/buildings/bldg_sunrise_bakery.glb` | 1,164 / 165.8 KB | Original Kombi Empire Asset |
| `char_commuter_rigged` | Animated 3D Character | `assets/source/blender/characters/char_commuter_rigged.blend` | `public/assets/models/characters/char_commuter_rigged.glb` | 1,344 / 69.9 KB | Original Kombi Empire Asset |
| `prop_jacaranda_tree` | Refined Jacaranda Tree | `assets/source/blender/props/prop_jacaranda_tree.blend` | `public/assets/models/props/prop_jacaranda_tree.glb` | 568 / 24.0 KB | Original Kombi Empire Asset |
| `prop_acacia_tree` | Vegetation | `assets/source/blender/props/prop_acacia_tree.blend` | `public/assets/models/props/prop_acacia_tree.glb` | 520 / 17.4 KB | Original Kombi Empire Asset |
| `prop_market_stall` | Market Prop | `assets/source/blender/props/prop_market_stall.blend` | `public/assets/models/props/prop_market_stall.glb` | 964 / 62.1 KB | Original Kombi Empire Asset |
| `prop_vendor_umbrella` | Market Prop | `assets/source/blender/props/prop_vendor_umbrella.blend` | `public/assets/models/props/prop_vendor_umbrella.glb` | 232 / 18.0 KB | Original Kombi Empire Asset |
| `prop_street_lamp` | Street Furniture | `assets/source/blender/props/prop_street_lamp.blend` | `public/assets/models/props/prop_street_lamp.glb` | 156 / 13.1 KB | Original Kombi Empire Asset |
| `prop_billboard_harare` | Street Signage | `assets/source/blender/props/prop_billboard_harare.blend` | `public/assets/models/props/prop_billboard_harare.glb` | 188 / 28.2 KB | Original Kombi Empire Asset |
| `prop_road_sign` | Street Signage | `assets/source/blender/props/prop_road_sign.blend` | `public/assets/models/props/prop_road_sign.glb` | 112 / 15.1 KB | Original Kombi Empire Asset |

## 5. Authored PNG Textures & Harare Signage (`public/assets/textures/`)
*All 21 PNG maps are deterministically authored via `assets/source/blender/scripts/generate_textures.py` (zero AI image generation, zero copyrighted imagery).*
- **Buildings:** `harare_brick_albedo.png`, `harare_brick_bump.png`, `harare_plaster_albedo.png`, `harare_ochre_plaster_albedo.png`, `corrugated_terracotta_albedo.png`, `corrugated_bump.png`, `corrugated_zinc_albedo.png`, `corrugated_green_albedo.png`, `awning_striped_albedo.png`.
- **Environment:** `harare_asphalt_albedo.png`, `sidewalk_pavers_albedo.png`, `rank_plaza_albedo.png`, `market_earth_albedo.png`.
- **Signage:** `sign_zambezi_house.png`, `sign_chinhoyi_hardware.png`, `sign_sunrise_bakery.png`, `sign_airtime_kiosk.png`, `sign_rank_bays.png`, `sign_rank_office.png`, `billboard_harare.png`, `road_sign_mbare.png`.
- **Vehicles:** `kombi_plate_aek.png`, `kombi_dest_mbare.png`.

## 6. Self-Hosted Typography Assets (`public/fonts/` — Added in `KE-VD1`)
*Zero runtime external font CDN requests; all WOFF2 assets are locally bundled and verified SIL OFL 1.1.*
| Font Family | Files in `public/fonts/` | Weights | Author / Source | License |
| --- | --- | --- | --- | --- |
| **Barlow Condensed** | `barlow-condensed-600.woff2` (22.3 KB), `barlow-condensed-700.woff2` (22.4 KB), `barlow-condensed-800.woff2` (22.5 KB) | 600, 700, 800 | Jeremy Tribby ([github.com/jpt/barlow](https://github.com/jpt/barlow) via Google Fonts WOFF2) | SIL Open Font License 1.1 |
| **Inter** | `inter-variable.woff2` (48.3 KB) | Variable 400–700 | Rasmus Andersson ([github.com/rsms/inter](https://github.com/rsms/inter) via Google Fonts WOFF2) | SIL Open Font License 1.1 |
| **IBM Plex Mono** | `ibm-plex-mono-400.woff2` (14.6 KB), `ibm-plex-mono-500.woff2` (14.9 KB), `ibm-plex-mono-600.woff2` (15.6 KB), `ibm-plex-mono-700.woff2` (14.9 KB) | 400, 500, 600, 700 | Mike Abbink / IBM Corp. ([github.com/IBM/plex](https://github.com/IBM/plex) via Google Fonts WOFF2) | SIL Open Font License 1.1 |

## 5. Open-World Driving Transformation Assets & MIT Code Attribution (`ADR-013`)

### Original Blender 4.5 Authored 3D Models (Kombi Empire Proprietary / First-Party)
| Asset File | Source `.blend` | Triangles | Purpose |
| --- | --- | --- | --- |
| `public/assets/models/vehicles/civ_honda_fit.glb` | `assets/source/blender/vehicles/civ_honda_fit.blend` | 1,728 | Sculpted Harare compact hatchback civilian traffic |
| `public/assets/models/vehicles/civ_corolla_sedan.glb` | `assets/source/blender/vehicles/civ_corolla_sedan.blend` | 1,724 | Sculpted Harare 3-box sedan civilian traffic |
| `public/assets/models/vehicles/civ_hilux_bakkie.glb` | `assets/source/blender/vehicles/civ_hilux_bakkie.blend` | 2,188 | Sculpted Zimbabwean double-cab pickup civilian traffic |
| `public/assets/models/vehicles/civ_isuzu_truck.glb` | `assets/source/blender/vehicles/civ_isuzu_truck.blend` | 1,860 | Sculpted Harare NPR commercial delivery truck |
| `public/assets/models/buildings/bldg_cbd_tower.glb` | `assets/source/blender/buildings/bldg_cbd_tower.blend` | 6,584 | 6-story Harare CBD modernist commercial office tower |
| `public/assets/models/buildings/bldg_high_density_house.glb` | `assets/source/blender/buildings/bldg_high_density_house.blend` | 856 | Mbare/Highfield/Glen View brick house with durawall & JoJo tank |
| `public/assets/models/buildings/bldg_suburban_villa.glb` | `assets/source/blender/buildings/bldg_suburban_villa.blend` | 928 | Avondale/Borrowdale terracotta-tile villa & pergola |
| `public/assets/models/buildings/bldg_southerton_warehouse.glb` | `assets/source/blender/buildings/bldg_southerton_warehouse.blend` | 672 | Southerton industrial warehouse & roller loading bays |
| `public/assets/models/buildings/bldg_fuel_station.glb` | `assets/source/blender/buildings/bldg_fuel_station.blend` | 1,308 | Harare fuel forecourt canopy, pump islands & mart |
| `public/assets/models/props/prop_traffic_light.glb` | `assets/source/blender/props/prop_traffic_light.blend` | 928 | Zimbabwean black-and-white striped traffic signal robot |
| `public/assets/models/props/prop_zrp_checkpoint.glb` | `assets/source/blender/props/prop_zrp_checkpoint.blend` | 760 | ZRP/VID roadside drum barrier, warning sign & officer gazebo |
| `public/assets/models/props/prop_bus_stop_shelter.glb` | `assets/source/blender/props/prop_bus_stop_shelter.blend` | 316 | Suburban Harare commuter lay-by shelter & route pole |

### Third-Party Open-Source Code Concepts Adapted (Verified Permissive Licenses)
| Project | Source URL | Author | Verified License | Adapted Scope |
| --- | --- | --- | --- | --- |
| **overdrive-city** | [github.com/appleweiping/overdrive-city](https://github.com/appleweiping/overdrive-city) | `appleweiping` | MIT License (verified `LICENSE`) | Forward/lateral velocity slip decay (`exp(-grip * dt)`) and forward traffic collision-probe math in `src/game/driving/vehiclePhysics.ts` & `openWorldTraffic.ts` |
| **mini-driving-simulator-3d** | [github.com/lianeheidemann/mini-driving-simulator-3d](https://github.com/lianeheidemann/mini-driving-simulator-3d) | `lianeheidemann` | MIT License (verified `LICENSE`) | Standard Gamepad API axis deadzone, non-linear steering curve, and button edge detection in `src/game/driving/drivingInput.ts` |
| **OpenStreetMap Zimbabwe Extract (`zimbabwe-latest.osm.pbf`)** | [download.geofabrik.de/africa/zimbabwe-latest.osm.pbf](https://download.geofabrik.de/africa/zimbabwe-latest.osm.pbf) | Geofabrik GmbH / OpenStreetMap Contributors | ODbL 1.0 (`© OpenStreetMap contributors`) | Genuine 1:1 Greater Harare drivable road network (`59,600` connected segments, `45,242` nodes, `7,559.2 km`, MD5 `8b7d8f7177d77204f94e1ddb11330504`) extracted via `scripts/extract_harare_osm.mjs` into `public/data/harare-roads/` |

## KE-VD2 Blender 4.5 Wave-2 Original Assets (Internal Project Authored)

| Asset File | Source `.blend` | Category | Polycount (Tris) | Materials | Visual QA Status |
| --- | --- | --- | --- | --- | --- |
| `public/assets/models/vehicles/civ_toyota_vitz.glb` | `assets/source/blender/vehicles/civ_toyota_vitz.blend` | Civilian Vehicle | 1,704 | 10 | Passed (`qa_vehicles_wave2.png`) |
| `public/assets/models/vehicles/civ_toyota_wish.glb` | `assets/source/blender/vehicles/civ_toyota_wish.blend` | Civilian Vehicle | 1,708 | 10 | Passed (`qa_vehicles_wave2.png`) |
| `public/assets/models/vehicles/civ_zupco_bus.glb` | `assets/source/blender/vehicles/civ_zupco_bus.blend` | Civilian Coach | 1,892 | 12 | Passed after windshield refinement (`qa_vehicles_wave2.png`) |
| `public/assets/models/buildings/bldg_harare_flats.glb` | `assets/source/blender/buildings/bldg_harare_flats.blend` | District Architecture | 3,632 | 6 | Passed (`qa_buildings_wave2.png`) |
| `public/assets/models/buildings/bldg_shopping_centre.glb` | `assets/source/blender/buildings/bldg_shopping_centre.blend` | District Architecture | 820 | 7 | Passed (`qa_buildings_wave2.png`) |
| `public/assets/models/buildings/bldg_mbare_market_hall.glb` | `assets/source/blender/buildings/bldg_mbare_market_hall.blend` | District Architecture | 1,020 | 7 | Passed (`qa_buildings_wave2.png`) |
| `public/assets/models/buildings/bldg_harare_school.glb` | `assets/source/blender/buildings/bldg_harare_school.blend` | District Architecture | 1,128 | 6 | Passed (`qa_buildings_wave2.png`) |
| `public/assets/models/buildings/bldg_harare_church.glb` | `assets/source/blender/buildings/bldg_harare_church.blend` | District Architecture | 1,128 | 6 | Passed (`qa_buildings_wave2.png`) |
| `public/assets/models/buildings/bldg_corner_tuckshop.glb` | `assets/source/blender/buildings/bldg_corner_tuckshop.blend` | District Architecture | 252 | 7 | Passed (`qa_buildings_wave2.png`) |
| `public/assets/models/props/prop_roadworks_barrier.glb` | `assets/source/blender/props/prop_roadworks_barrier.blend` | Streetscape Prop | 516 | 4 | Passed (`qa_road_props_wave2.png`) |
| `public/assets/models/props/prop_utility_pole.glb` | `assets/source/blender/props/prop_utility_pole.blend` | Streetscape Prop | 168 | 3 | Passed (`qa_road_props_wave2.png`) |

## KE-BETA1 Blender 4.5 Iconic Harare Hero Landmarks (Internal Project Authored)

| Asset File | Source `.blend` | Category | GLB Size | Real 1:1 GPS Anchor | Visual QA Status |
| --- | --- | --- | --- | --- | --- |
| `public/assets/models/buildings/landmark_reserve_bank.glb` | `assets/source/blender/buildings/landmark_reserve_bank.blend` | Iconic Harare Landmark | 153.4 KB | Samora Machel Ave, CBD (`(-17.8266, 31.0496)`) | Passed (`qa_harare_landmarks_beta1.png`) |
| `public/assets/models/buildings/landmark_eastgate_centre.glb` | `assets/source/blender/buildings/landmark_eastgate_centre.blend` | Iconic Harare Landmark | 91.7 KB | Robert Mugabe Rd / 2nd St, CBD (`(-17.8318, 31.0537)`) | Passed (`qa_harare_landmarks_beta1.png`) |
| `public/assets/models/buildings/landmark_mbare_water_tower.glb` | `assets/source/blender/buildings/landmark_mbare_water_tower.blend` | Iconic Harare Landmark | 37.0 KB | Mbare Musika Hub (`(-17.8624, 31.0365)`) | Passed (`qa_harare_landmarks_beta1.png`) |
| `public/assets/models/buildings/landmark_borrowdale_arch.glb` | `assets/source/blender/buildings/landmark_borrowdale_arch.blend` | Iconic Harare Landmark | 59.2 KB | Borrowdale Village Gateway (`(-17.7615, 31.0846)`) | Passed (`qa_harare_landmarks_beta1.png`) |

### KE-BETA3 Blender 4.5 Visual Transformation Assets (Original Authored — Zero Third-Party Licenses)
| Game Runtime Asset | Blender Source File | Category | Size / Tris | Usage | Visual QA |
| --- | --- | --- | --- | --- | --- |
| `public/assets/models/vehicles/kombi_cockpit_rhd.glb` | `assets/source/blender/vehicles/kombi_cockpit_rhd.blend` | RHD Cockpit Interior | 139.3 KB / 1,824 tris | Driving Mode RHD Cockpit camera (dash, gauges, A-pillars, mirrors, wipers, gearstick) | Passed (`qa_cockpit_rhd_interior.png`, `05_driving_cockpit_rhd.png`) |
| `public/assets/textures/vehicles/kombi_gauges_albedo.png` | Generated via `build_ke_beta3_visual_overhaul.py` | Procedural Instrument Dial | 512×256 PNG | Embedded into `kombi_cockpit_rhd.glb` speedometer/tachometer/fuel/temp pod | Passed (`qa_cockpit_rhd_interior.png`) |
| `public/assets/models/buildings/bldg_harare_arcaded_shops.glb` | `assets/source/blender/buildings/bldg_harare_arcaded_shops.blend` | Harare Commercial Architecture | 235.9 KB / 3,200 tris | CBD, Mbare, Highfield, Chitungwiza colonnade verandah shopfronts | Passed (`qa_architecture_and_commuters.png`, `04_driving_cbd_day_chase.png`) |
| `public/assets/models/buildings/bldg_highveld_compound.glb` | `assets/source/blender/buildings/bldg_highveld_compound.blend` | Zimbabwean Residential Compound | 110.9 KB / 1,420 tris | Highfield, Glen View, Budiriro, Borrowdale, Chitungwiza precast durawall compounds | Passed (`qa_architecture_and_commuters.png`, `09_driving_high_density_glenview.png`) |
| `public/assets/models/characters/char_commuter_rigged.glb` | `assets/source/blender/characters/char_commuter_rigged.blend` | Upgraded Rigged Commuter | 112.3 KB / 2,972 tris | Management Mode animated pedestrians + Driving Mode rank/bus-stop commuter groups | Passed (`qa_architecture_and_commuters.png`) |

## KE-SOUND1 — Curated Game Audio (Licensed Source Subset, Locally Processed)

**No new runtime or dev dependency was added.** Audio uses browser-native Web Audio. The only approved source library is `C:\Users\TIMIRE\Downloads\Sonniss.com-GDC2026-GameAudioBundle`, which stays outside Git. Licence: `Sonniss GDC 2026 License PDF p.1–2`; `Readme.txt:25` — royalty-free commercial game use and modification without attribution. Restrictions: no standalone raw sale/redistribution, no AI training/style development, no sublicensing, no authorship claim over original recordings. Full 347-row source census: `docs/reports/KE-SOUND1_AUDIO_INVENTORY.csv`; exact source/output SHA-256 and processing record: `docs/reports/KE-SOUND1_PROCESSED_ASSET_PROVENANCE.csv`.

All `13` rows below are **technical candidates only**. Audition status is `PENDING — technical candidate only; no human audition performed`. They are optional enhancements; procedural Web Audio layers remain the fallback.

| Production ID | Runtime file | Inventory ID / contributor / library | Output format | Loop | Intended use | Audition |
| --- | --- | --- | --- | --- | --- | --- |
| `bed/cabin_city_drive` | `public/audio/beds/cabin_city_drive_loop.wav` | `SON-0218` / InMotionAudio / Car Interior Driving Ambience | 48 kHz / 16-bit / stereo / 12.000 s | yes | Generic in-cabin city bed; not an H100/H200/Quantum engine recording | PENDING |
| `bed/urban_courtyard` | `public/audio/beds/urban_courtyard_loop.wav` | `SON-0189` / Epic Stock Media / Public Spaces - Urban Life Exteriors | 48 kHz / 16-bit / stereo / 14.000 s | yes | Rank/CBD/residential distant activity bed, non-dialogue | PENDING |
| `bed/industrial_street` | `public/audio/beds/industrial_street_loop.wav` | `SON-0188` / Epic Stock Media / Public Spaces - Urban Life Exteriors | 48 kHz / 16-bit / stereo / 12.000 s | yes | Southerton industrial street bed | PENDING |
| `bed/rain_exterior` | `public/audio/beds/rain_exterior_loop.wav` | `SON-0326` / The Noisery / City Rain | 48 kHz / 16-bit / stereo / 16.000 s | yes | Exterior seasonal rain with distant traffic | PENDING |
| `bed/rain_interior` | `public/audio/beds/rain_interior_loop.wav` | `SON-0272` / Jake Fielding / Interior Wind Rain and Storms | 48 kHz / 16-bit / stereo / 12.000 s | yes | Interior rain-on-window bed | PENDING |
| `bed/wind_rattle` | `public/audio/beds/wind_rattle_loop.wav` | `SON-0328` / The Noisery / City Rain | 48 kHz / 16-bit / stereo / 10.000 s | yes | Wind/metal rattle for storms and industrial zones | PENDING |
| `cue/traffic_passby` | `public/audio/cues/traffic_passby.wav` | `SON-0314` / SoundBits / Pass-By - Trains, Trucks & Cars 2 | 48 kHz / 16-bit / stereo / 7.000 s | no | Civilian multi-car pass-by one-shot | PENDING |
| `cue/truck_passby` | `public/audio/cues/truck_passby.wav` | `SON-0317` / SoundBits / Pass-By - Trains, Trucks & Cars 2 | 48 kHz / 16-bit / stereo / 4.000 s | no | Heavy goods vehicle pass-by one-shot | PENDING |
| `cue/car_door` | `public/audio/cues/car_door.wav` | `SON-0303` / SoundBits / Cars - Mad Mustang Mercury | 48 kHz / 16-bit / mono / 2.800 s | no | Boarding/alighting door Foley | PENDING |
| `cue/pedal_brake` | `public/audio/cues/pedal_brake.wav` | `SON-0304` / SoundBits / Cars - Mad Mustang Mercury | 48 kHz / 16-bit / stereo / 2.100 s | no | Generic pedal/brake Foley, not model-specific | PENDING |
| `cue/thunder` | `public/audio/cues/thunder.wav` | `SON-0273` / Jake Fielding / Interior Wind Rain and Storms | 48 kHz / 16-bit / stereo / 6.000 s | no | Interior thunder rumble one-shot | PENDING |
| `cue/dial_click` | `public/audio/cues/dial_click.wav` | `SON-0044` / 344 Audio / Car Foley Vol. 1 | 48 kHz / 16-bit / stereo / 1.500 s | no | Cabin dial/climate interaction accent | PENDING |
| `cue/switch_click` | `public/audio/cues/switch_click.wav` | `SON-0046` / 344 Audio / Car Foley Vol. 1 | 48 kHz / 16-bit / stereo / 0.500 s | no | Lighting/headlight switch Foley | PENDING |

Additional KE-SOUND1 audio records:

- **First-party procedural layers and profiles:** `src/game/audio/{audioProfiles,harareAudio,audioDirector}.ts` — original presentation-layer synthesis; no third-party asset, no AI voice, no simulation mutation.
- **Excluded source material:** all `Nigerian Walla` and `South African Walla` rows and every unreviewed row in `KE-SOUND1_AUDIO_INVENTORY.csv` are not shipped.
- **Voice material:** none recorded or integrated. Draft Shona/English scripts and consent requirements are in `docs/reports/KE-SOUND1_RECORDING_SPECIFICATION.md`. Status: `PENDING`.

## KE-LIFE1 Lane C — Environment Decor Reuse Register

No GLB was added or modified by Lane C. `src/game/rendering/three/driving/keLife1EnvironmentDecor.ts` only references already-loaded, first-party Blender-authored models through `MODEL_PATHS`/`LoadedAssetBundle`. Provenance below reuses the verified entries above; no third-party licence or new asset claim is introduced.

| Runtime GLB | `ModelAssetKey` used by decor | Lane C role | Provenance / licence |
| --- | --- | --- | --- |
| `public/assets/models/buildings/bldg_harare_arcaded_shops.glb` | `bldgHarareArcadedShops` | CBD / high-street shopfronts | Original Kombi Empire Blender 4.5 asset (`assets/source/blender/buildings/bldg_harare_arcaded_shops.blend`); first-party, no third-party licence (`KE-BETA3` entry above). |
| `public/assets/models/buildings/bldg_corner_tuckshop.glb` | `bldgCornerTuckshop` | High-density corner tuckshop fronts | Original Kombi Empire Blender 4.5 asset (`bldg_corner_tuckshop.blend`); first-party (`KE-VD2` entry above). |
| `public/assets/models/buildings/bldg_shopping_centre.glb` | `bldgShoppingCentre` | Commercial-district retail frontage | Original Kombi Empire Blender 4.5 asset (`bldg_shopping_centre.blend`); first-party (`KE-VD2` entry above). |
| `public/assets/models/buildings/bldg_highveld_compound.glb` | `bldgHighveldCompound` | Precast durawall / walled-compound dressing | Original Kombi Empire Blender 4.5 asset (`bldg_highveld_compound.blend`); first-party (`KE-BETA3` entry above). |
| `public/assets/models/buildings/bldg_mbare_market_hall.glb` | `bldgMbareMarketHall` | Mbare market-hall dressing | Original Kombi Empire Blender 4.5 asset (`bldg_mbare_market_hall.blend`); first-party (`KE-VD2` entry above). |
| `public/assets/models/buildings/bldg_southerton_warehouse.glb` | `bldgSouthertonWarehouse` | Southerton industrial frontage | Original Kombi Empire Blender 4.5 asset (`bldg_southerton_warehouse.blend`); first-party (`Open-World` entry above). |
| `public/assets/models/buildings/landmark_reserve_bank.glb` | `landmarkReserveBank` | CBD civic landmark dressing | Original Kombi Empire Blender 4.5 asset (`landmark_reserve_bank.blend`); first-party (`KE-BETA1` entry above). |
| `public/assets/models/buildings/landmark_eastgate_centre.glb` | `landmarkEastgateCentre` | CBD civic landmark dressing | Original Kombi Empire Blender 4.5 asset (`landmark_eastgate_centre.blend`); first-party (`KE-BETA1` entry above). |
| `public/assets/models/buildings/landmark_mbare_water_tower.glb` | `landmarkMbareWaterTower` | Mbare Musika landmark dressing | Original Kombi Empire Blender 4.5 asset (`landmark_mbare_water_tower.blend`); first-party (`KE-BETA1` entry above). |
| `public/assets/models/buildings/landmark_borrowdale_arch.glb` | `landmarkBorrowdaleArch` | Borrowdale gateway dressing | Original Kombi Empire Blender 4.5 asset (`landmark_borrowdale_arch.blend`); first-party (`KE-BETA1` entry above). |
| `public/assets/models/props/prop_market_stall.glb` | `propMarketStall` | Market / vendor stall cluster | Original Kombi Empire Blender 4.5 asset (`prop_market_stall.blend`); first-party (`§4.4` entry above). |
| `public/assets/models/props/prop_vendor_umbrella.glb` | `propVendorUmbrella` | Roadside vendor shelter | Original Kombi Empire Blender 4.5 asset (`prop_vendor_umbrella.blend`); first-party (`§4.4` entry above). |
| `public/assets/models/props/prop_street_lamp.glb` | `propStreetLamp` | Street furniture | Original Kombi Empire Blender 4.5 asset (`prop_street_lamp.blend`); first-party (`§4.4` entry above). |
| `public/assets/models/props/prop_bus_stop_shelter.glb` | `propBusStopShelter` | Commuter street furniture | Original Kombi Empire Blender 4.5 asset (`prop_bus_stop_shelter.blend`); first-party (`Open-World` entry above). |
| `public/assets/models/props/prop_utility_pole.glb` | `propUtilityPole` | ZESA-style utility street furniture | Original Kombi Empire Blender 4.5 asset (`prop_utility_pole.blend`); first-party (`KE-VD2` entry above). |
| `public/assets/models/props/prop_jacaranda_tree.glb` | `propJacarandaTree` | Northern / CBD avenue trees | Original Kombi Empire Blender 4.5 asset (`prop_jacaranda_tree.blend`); first-party (`§4.4` entry above). |
| `public/assets/models/props/prop_acacia_tree.glb` | `propAcaciaTree` | High-density / dry verge trees | Original Kombi Empire Blender 4.5 asset (`prop_acacia_tree.blend`); first-party (`§4.4` entry above). |
| `public/assets/models/props/prop_roadworks_barrier.glb` | `propRoadworksBarrier` | Temporary council barrier / fence dressing | Original Kombi Empire Blender 4.5 asset (`prop_roadworks_barrier.blend`); first-party (`KE-VD2` entry above). |
| `public/assets/models/props/prop_road_sign.glb` | `propRoadSign` | Civic wayfinding / non-landmark districts | Original Kombi Empire Blender 4.5 asset (`prop_road_sign.blend`); first-party (`§4.4` entry above). |
- **LocalSettings:** `kombi_empire_audio_settings_v2` is device-level presentation state outside Save V12; RC5 keys `kombi_empire_audio_muted` and `kombi_empire_audio_mix` are kept coherent for rollback.

## KE-ART1 — Brand and Loading Vehicle

| Asset | Source / License | Size | SHA-256 | Use / Status |
| --- | --- | ---: | --- | --- |
| `public/fonts/bungee-regular.ttf` | Bungee Project Authors; Google Fonts upstream [`ofl/bungee`](https://github.com/google/fonts/tree/main/ofl/bungee); SIL Open Font License 1.1 | 118,996 bytes | `C4F5361CE120AF3E6B9156D0BF379FA19CDA2EA0CD18AC01FD99596C6BF66E3F` | Self-hosted Bungee display family; bundled with the exact upstream `OFL.txt`. |
| `public/fonts/Bungee-OFL.txt` | Official Google Fonts `ofl/bungee/OFL.txt`; SIL Open Font License 1.1 | 4,473 bytes | `D5787A50DDE5BE6C6DAECAB9ED459939B1BC37CFF0D0E00257EAF1EC2CF4C16C` | License text distributed alongside font. |
| `public/assets/models/vehicles/ke-art1-loading-kombi.glb` | First-party Blender 4.5 source: `assets/source/blender/vehicles/ke-art1-loading-kombi.blend`; creator source: `assets/source/blender/scripts/ke-art1-loading-kombi.py` | 641,296 bytes | `C8562DD03F9C5BC83EAB0CA96A7115879FE97E7E6D8727CFEADA2D70CE7EF70B` | Real 3D progress-preview vehicle rendered through the existing Three.js game renderer; Blender visual `docs/reports/screenshots/ke-art1/blender/ke-art1-loading-kombi-studio.png`. |

The original Kombi Empire canvas wordmark and PNG favicon are generated by first-party Canvas 2D code in `src/game/ui/brand.ts`; no third-party artwork or runtime dependency is used. Inter, IBM Plex Mono, and Barlow Condensed retain their existing self-hosted license entries. The runtime font file is mirrored to `src/styles/fonts/bungee-regular.ttf` for Vite's normal stylesheet asset hashing; it has the same SHA-256 as the public copy.
