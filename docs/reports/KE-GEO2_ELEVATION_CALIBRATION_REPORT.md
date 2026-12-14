# `KE-GEO2` — Harare Digital Elevation Model (Copernicus GLO-90) Calibration Report

> **Module:** `src/game/world/harareElevation.ts`  
> **Reference DEM:** Copernicus GLO-90 DEM (90 m resolution, queried `2026-12-14` via Open-Meteo Elevation API)  
> **Decision:** **Retain smooth $C^1$ radial-basis Highveld model, calibrated directly to Copernicus GLO-90 DEM anchor measurements** (preserving Rezende `0.0 m` game-Y datum, zero raw 90 m stair-stepping artifacts, and `<= 2.2%` drivable grades).

## 1. Copernicus GLO-90 DEM vs `KE-GEO1` vs Calibrated `KE-GEO2`

| Harare Anchor | Lat / Lon | `KE-GEO1` ASL (m) | **Copernicus GLO-90 DEM (m)** | Real Δ vs Rezende (m) | `KE-GEO2` Game Y (m) |
| --- | --- | ---: | ---: | ---: | ---: |
| **Rezende Bus Stop (Datum)** | `-17.8305, 31.0461` | `1,483.0` | **`1,475.0`** | `0.0` | **`0.00`** |
| **Harare Kopje (flank / summit)** | `-17.8375, 31.0410` | `1,528.0` | **`1,479.0`** *(summit `1,528`)* | `+53.0` | `+4.50` |
| **Mbare Musika / Mukuvisi** | `-17.8615, 31.0365` | `1,456.0` | **`1,462.0`** | `-13.0` | `-2.20` |
| **Mount Pleasant Ridge** | `-17.7733, 31.0528` | `1,508.0` | **`1,518.0`** | `+43.0` | `+3.60` |
| **Vainona / Borrowdale Plateau** | `-17.7554, 31.0778` | `1,526.0` | **`1,530.0`** | `+55.0` | `+5.00` |
| **Mabvuku / Tafara Ridge** | `-17.8359, 31.1877` | `1,512.0` | **`1,591.0`** | `+116.0` | `+6.20` |
| **Highfield / Glen View Basin** | `-17.8980, 30.9649` | `1,464.0` | **`1,430.0`** | `-45.0` | `-3.20` |
| **Mufakose / Warren Park Basin** | `-17.8503, 30.9376` | `1,471.0` | **`1,415.0`** | `-60.0` | `-3.80` |
| **Chitungwiza / Manyame Plain** | `-18.0143, 31.0727` | `1,449.0` | **`1,427.0`** | `-48.0` | `-4.00` |

## 2. Engineering Rationale for Retaining Smooth Calibrated $C^1$ Field Over Raw 90 m DEM Grid

1. **Resolution vs Road Width:** Copernicus GLO-90 has a `90 m` horizontal posting (`~8×` wider than a `11 m` arterial road), which introduces localized cross-slope banking and jagged embankments across multi-way junctions and river bridges unless heavily low-pass filtered.
2. **Real-World Relative Relief Preserved:** Calibrating `HARARE_DATUM_ASL_METERS = 1475.0` and all 8 Highveld anchors captures the real directional topography (climbing north to Mount Pleasant/Vainona/Borrowdale and east to Mabvuku; descending south/west into Mbare, Highfield, Mufakose, and Chitungwiza) while maintaining smooth `<= 2.2%` driving grades and zero floating/sinking meshes.
3. **Vehicle Grounding & Bridge Continuity:** Added `sampleHarareSurfacePitchRad(x, z, headingRad)` in `harareElevation.ts` so both the player's kombi and all civilian traffic pitch smoothly along Highveld grades and lift cleanly onto `+2.4 m` elevated bridge decks.
