# `KE-GEO4` — Harare Elevated Structure Inventory (OSM Ground Truth)

> **Source Dataset:** `public/data/harare-roads/harare-manifest.json` + `328` streaming sectors (`59,486` total segments, `2026-12-13` Geofabrik Zimbabwe OSM extract, ODbL 1.0)

## 1. Network-Wide Elevated Totals

| Feature Category | Count | Provenance |
| --- | ---: | --- |
| **Total Drivable Segments** | `59,486` | `osm_mapped` |
| **OSM Bridges / Positive-Layer Segments (`br=1` or `ly>0`)** | **`153`** | `osm_mapped` |
| **Road-Over-Road Grade-Separated Flyover Spans** | **`15`** | `osm_mapped` (`flyover_interchange`, `+5.8 m` deck / `4.95 m` headroom) |
| **River / Stream / Railway Bridges** | **`138`** | `osm_mapped` (`bridge`, `+3.6 m` deck / `2.85 m` clearance) |
| **Tunnels / Negative-Layer Segments (`tn=1` or `ly<0`)** | **`6`** | `osm_mapped` |
| **Interchange Ramps (`*_link`)** | **`324`** | `osm_mapped` |
| **Approach Ramps Attached to Elevated Abutments** | Derived dynamically per abutment node | `derived_approach_ramp` (smooth $C^1$ cubic Hermite transition `0.0 m -> deckLift`) |

## 2. Primary Harare Flyovers & Interchanges Audited

| # | Structure / Corridor | District | World Coords `(x, z)` | Elevated Spans | Lower Crossing Road(s) |
| --- | --- | --- | :---: | :---: | --- |
| 1 | **Abdel Gamal Nasser / Fidel Castro Flyover Complex** | `mbare` | `(-813, 1772)` | `6` spans (`50–59 m`, `s_4151`, `s_4153`, `s_4156`, `s_4249`, `s_4372`, `s_5849`) | Simon Mazorodze Road, Lytton Road |
| 2 | **Mbudzi / Trabablas Interchange (`Simon Mazorodze` + `High Glen` + `trunk_link`)** | `highfield` / `glen_view` | `(-6449, 9984)` | `6` spans (`50–73 m`, `s_57021..s_57031`) + cloverleaf/directional ramps | Simon Mazorodze lower lanes & interchange rings |
| 3 | **Harare–Bulawayo Highway Flyover** | `warren_park` | `(-10302, -1072)` | `2` twin `trunk` spans (`38 m`, `s_9294`, `s_9298`) | Local arterial crossing (`s_30824`) |
| 4 | **Lytton Road / Charing Cross Flyover** | `southerton` | `(-3541, 2639)` | `1` span (`41 m`, `s_16073`) | Charing Cross |
| 5 | **Major River & Railway Bridges** | City-wide | Multiple | `138` spans (Seke Road `170 m`, Simon Mazorodze Highfield `236 m` & Chitungwiza `166 m`, Chitungwiza Rd `97 m`, Harare Dr `81 m`, etc.) | Mukuvisi River, Manyame River, NRZ rail |
