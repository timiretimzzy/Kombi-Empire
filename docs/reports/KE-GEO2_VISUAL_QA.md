# `KE-GEO2` — Visual QA Report

> **Browser Engines Verified:** Desktop Chromium (`1366×820`), Desktop Firefox (`1366×820`), Mobile Chromium (`390×844`)  
> **Suite:** `tests/browser/ke_geo2_driving_authenticity_qa.spec.ts` (`2/2` PASS — Chromium & Firefox), `tests/browser/ke_geo1_harare_geography_qa.spec.ts` (PASS), `tests/browser/ke_gameplay1_campaign_qa.spec.ts` (`2/2` PASS)  
> **Zero-SVG Audit:** `node scripts/check-no-svg-game-ui.mjs` — **PASS (`0/447` files)**

## 1. Inspected Screenshot Evidence (`docs/reports/screenshots/ke-geo2/`)

| Capture | Location & Scenario | Visual Inspection Result |
| --- | --- | --- |
| `01_rezende_cbd_traffic_inspector.png` | **Rezende CBD (`Julius Nyerere Way`)** with `F8` Inspector | Crisp cyan OSM centerline, green LHT lane guide, grounded HiAce kombi, `Lane: L2/3 (legal_lane, osm_mapped)`, `Signal: RED (derived_signal_candidate 15.9s)`, `Traffic: 29 (12 full / 17 red) \| 37.2 km/h`, `Queues: sig=7 turn=1` |
| `02_mbare_arterial_traffic.png` | **Mbare Musika (`Ardbennie Road`)** signalized intersection | Multi-arm arterial markings, zebra/stop lines, kerb-aligned compact `0.28 m` square signal heads (clear of roundabouts), flush bus shelter, oncoming traffic down Ardbennie Road & destination beam |
| `03_mufakose_corridor.png` | **Mufakose (`Mufakose Collector Road`)** | Copernicus-calibrated western basin (`-3.8 m` game Y), flush kombi, market stall, church, houses, and intersection markings with zero seams |
| `04_vainona_plateau.png` | **Vainona (`Glenelg Avenue`)** | Northern Highveld plateau (`+5.0 m` game Y), grounded kombi, oncoming civilian vehicle visible ahead, flush bus stop & pedestrian |
| `05_mount_pleasant_corridor.png` | **Mount Pleasant (`The Chase`)** | Northern ridge (`+3.6 m` game Y), jacarandas, streetlamps, buildings, and road surface seamlessly grounded |
| `06_mobile_390x844_driving.png` | **Mobile `390×844` (`Warren Park Collector Road`)** | `0 px` horizontal overflow (`mobileOverflow: 0`), tactile steering wheel & Brake/Gas pedals unobstructed, readable minimap & HUD |

## 2. Visual Fix Caught During Inspection

- **Signal Head Polish:** Initial capture of `02_mbare_arterial_traffic.png` showed oversized `0.36 m` signal spheres sitting beside Blender gantries; replaced in `harareDrivingScene.ts` with sleek `0.24 m` dark signal posts and compact `0.28 m` square signal lenses placed kerbside perpendicular to road tangent (`widthMeters * 0.5 + 1.9 m`, skipping roundabout junctions).
