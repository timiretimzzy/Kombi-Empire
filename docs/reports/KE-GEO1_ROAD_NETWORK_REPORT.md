# KE-GEO1 — Harare Road Network Report

## 1. Network Summary (`2026-12-13` Geofabrik OSM Extract)
- **Total Connected Road Segments:** `59,486` (`99.44%` main connected component across `102` components found)
- **Total Intersections / Graph Nodes:** `45,138` (`6,684` arterial junctions)
- **Total Road Length:** `7,552.4 km`
- **Arterial Backbone (`manifest`):** `7,822` segments (`trunk`, `primary`, `secondary`, `tertiary` + links)
- **Local & Residential Streets (`328` sectors):** `51,664` segments
- **Oneway Segments:** `2,972` | **Roundabout Segments:** `261` | **Bridge Segments:** `153` | **Tunnel Segments:** `4`
- **Mapped OSM Turn Restrictions:** `374` (from `382` Harare OSM `type=restriction` relations)
- **OSM Crossings / Signals:** `201` crossings / `13` tagged signals (`1,012` / `493` in `harare-infrastructure.json`)

## 2. Road Classification Breakdown
| OSM Highway Class | Segments |
| --- | ---: |
| `trunk` / `trunk_link` | `1,018` / `154` |
| `primary` / `primary_link` | `875` / `73` |
| `secondary` / `secondary_link` | `1,454` / `69` |
| `tertiary` / `tertiary_link` | `4,151` / `28` |
| `residential` | `39,422` |
| `unclassified` | `2,746` |
| `service` (non-private public access) | `9,817` |
| `living_street` | `13` |

## 3. District Segment Coverage (All 18 Districts)
| District | Segments | District | Segments |
| --- | ---: | --- | ---: |
| `chitungwiza` | `13,846` | `glen_view` | `3,066` |
| `borrowdale` | `5,527` | `highfield` | `2,993` |
| `mabvuku` | `3,964` | `dzivarasekwa` | `2,600` |
| `westgate` | `3,704` | `mbare` | `2,582` |
| `tafara` | `3,289` | `warren_park` | `2,542` |
| `cbd` (Rezende) | `3,246` | `budiriro` | `2,461` |
| `kuwadzana` | `1,951` | `avondale` | `1,943` |
| **`mufakose` *(new)*** | **`1,891`** | `southerton` | `1,845` |
| `mount_pleasant` | `1,809` | **`vainona` *(new)*** | **`561`** |
