# KE-GEO1 — Route Accuracy Report

All 10 required Rezende corridors (plus all 7 additional outer Harare districts) were validated bidirectionally against the `2026-12-13` Geofabrik OSM road graph in `tests/unit/keGeo1HarareGeography.test.ts` (PASS).

## 1. Bidirectional Rezende Corridor Comparison Table
| # | Corridor | Outbound OSM (km) | Return OSM (km) | Out / Ret Segments | Key Traversed Harare Roads | Reachable (Out / Ret) |
| --- | --- | ---: | ---: | :---: | --- | :---: |
| 1 | **Rezende ↔ Mbare** | `4.46` | `4.28` | `49 / 39` | Nelson Mandela Ave → Julius Nyerere Way → Fidel Castro Rd → Leopold Takawira St → Remembrance Dr → Ardbennie Rd | **YES / YES** |
| 2 | **Rezende ↔ Mufakose** | `16.22` | `16.24` | `115 / 125` | Nelson Mandela Ave → Jason Moyo Ave → Samora Machel Ave West → Harare–Bulawayo Hwy → Crowborough Way | **YES / YES** |
| 3 | **Rezende ↔ Mount Pleasant** | `7.74` | `8.24` | `85 / 81` | Nelson Mandela Ave → Julius Nyerere Way → Samora Machel Ave → Sam Nujoma St (2nd St Ext) → The Chase | **YES / YES** |
| 4 | **Rezende ↔ Vainona** | `11.78` | `12.35` | `92 / 82` | Nelson Mandela Ave → Julius Nyerere Way → Samora Machel Ave → Liberation Legacy Way → Borrowdale Rd → Dornie Rd → Edinburgh Rd → Glenelg Ave | **YES / YES** |
| 5 | **Rezende ↔ Avondale** | `4.78` | `4.76` | `54 / 49` | Nelson Mandela Ave → Julius Nyerere Way → Samora Machel Ave → Leopold Takawira Ave → King George Rd | **YES / YES** |
| 6 | **Rezende ↔ Warren Park** | `9.87` | `9.67` | `67 / 59` | Nelson Mandela Ave → Julius Nyerere Way → Samora Machel Ave West → Harare–Bulawayo Hwy | **YES / YES** |
| 7 | **Rezende ↔ Glen View** | `15.75` | `18.42` | `143 / 140` | Nelson Mandela Ave → Julius Nyerere Way → Fidel Castro Rd → Simon Mazorodze Rd → Willowvale Rd → Glen View Way → Patrenda St | **YES / YES** |
| 8 | **Rezende ↔ Budiriro** | `16.25` | `18.66` | `135 / 156` | Nelson Mandela Ave → Julius Nyerere Way → Fidel Castro Rd → Simon Mazorodze Rd → Willowvale Rd → 2nd Rd | **YES / YES** |
| 9 | **Rezende ↔ Chitungwiza** | `22.92` | `23.59` | `120 / 124` | Nelson Mandela Ave → Julius Nyerere Way → Seke Road | **YES / YES** |
| 10 | **Rezende ↔ Mabvuku** | `17.72` | `19.73` | `113 / 125` | Nelson Mandela Ave → Julius Nyerere Way → Samora Machel Ave → Harare–Mutare Hwy (Msasa) → Marirangwe St → Mabvuku Dr | **YES / YES** |

*Additional validated corridors:* Southerton (`6.26 / 6.41 km`), Highfield Machipisa (`10.88 / 11.32 km`), Kuwadzana (`15.54 / 15.45 km`), Dzivarasekwa (`14.30 / 13.83 km`), Westgate (`13.32 / 12.82 km`), Borrowdale (`12.76 / 13.25 km`), Tafara (`19.37 / 21.38 km`).

## 2. Routing Integrity Assertions Verified
- **No Straight-Line Shortcuts:** Every outbound and return route satisfies `distanceMeters >= straightLineMeters * 0.98` and traverses `>= 15` real OSM segments with `>= 3` distinct street names.
- **One-Way & Turn-Restriction Compliance:** Offline manifest `realRouteDistances` (`scripts/extract_harare_osm.mjs`) computes oneway-aware bidirectional baselines; live runtime `computeHarareNavRoute` (`src/game/world/harareOpenWorldMap.ts`) enforces BOTH OSM `oneway` edges and `374` mapped Harare `type=restriction` (`no_*` / `only_*`) rules via `isHarareTurnAllowed`.
- **Borrowdale POI Fix:** Fixed `borrowdale-express` → `poi_borrowdale_stop` mapping (previously fell back to `poi_mbare_stop`).
- **Physical Distance Integrity:** Routing weights favor faster arterials while reported `distanceMeters` accumulates pure unmodified physical segment lengths.
