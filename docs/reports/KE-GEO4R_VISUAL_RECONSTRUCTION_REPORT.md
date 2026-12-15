# `KE-GEO4R` — Visual Defect Assessment & Real-World Reference Sheets

> **Milestone:** `KE-GEO4R: Major Flyover and Interchange Visual Reconstruction`  
> **Baseline:** `KE-GEO4` (`854ac56`, live beta `0.9.0-rc.10-ke-geo4`)  
> **Scope:** Complete architectural & 3D civil-engineering reconstruction of Harare's flagship interchanges, flyovers, and bridges — preserving the authoritative `KE-GEO1` 1:1 OSM road graph (`59,486` segments, `153` bridges, `324` `*_link` ramps, `4` mapped tunnels / `6` negative-layer segments).

---

## 1. Visual Defect Assessment of `KE-GEO4` (Full-Resolution Audit)

Full-resolution inspection of all six `KE-GEO4` captures (`docs/reports/screenshots/ke-geo4/01..06_*.png`) alongside `harareElevatedStructures.ts` and `harareDrivingScene.ts` identified **seven root architectural defects**:

| # | Defect | Observed In | Root Cause in `KE-GEO4` | `KE-GEO4R` Structural Fix |
| :-: | --- | --- | --- | --- |
| **D1** | **Flat untextured plastic grey walls** | `01..06` | Single flat `#aeb5bc` `MeshLambertMaterial` used for parapets, fascia, piers, and retaining walls; `#2f333a` flat underside | Five dedicated procedural Canvas 2D PBR materials (`MeshStandardMaterial`, `0` SVG): precast architectural concrete, weathered 1970s viaduct concrete, interlocking MSE retaining-wall blocks, shaded girder-web concrete, and galvanized steel |
| **D2** | **Claustrophobic solid "concrete trench" parapets** | `01`, `04`, `06` | Solid `1.02 m` thick vertical concrete walls on both edges of every elevated carriageway regardless of archetype | Archetype-specific barriers: sculpted sloped **New Jersey barriers + galvanized top rail** on Trabablas/Highways; **low `0.34 m` kerb + open twin-rail steel tubular balustrades** on Mbare Viaduct & river bridges |
| **D3** | **Flat uniform dark underside — no real 3D beams** | `02`, `03` | Underside rendered as one flat `uPos` quad ribbon | Modelled **cantilevered deck overhang**, **3–5 longitudinal prestressed concrete I-girder ribs**, and **transverse cross-diaphragms** every ~15 m |
| **D4** | **Abrupt vertical step seams & floating grey triangle fins** | `01`, `02` | Approach retaining walls dropped vertically to terrain with no bridge abutments or wingwalls, colliding awkwardly at ramp joints | Proper **concrete bridge abutments with wingwall headwalls** at every bridge/ramp joint + tapered MSE/concrete retaining walls with cantilevered coping and W-beam guardrails |
| **D5** | **Generic cylinder-and-box piers everywhere** | `02`, `03`, `05` | Single `CylinderGeometry` + `BoxGeometry` template repeated identically across all 153 bridges | Archetype-specific piers: **flared V/Y-shaped sculpted piers** with stepped plinths & **elastomeric bearing pads** at Trabablas; **chamfered twin-column portal bents** at Mbare; heavy highway crosshead bents & river piers |
| **D6** | **Zero architectural differentiation for Mbudzi / Trabablas** | `05` | All flyovers forced to identical `+5.8 m` height, identical walls, and driving camera trapped inside a ramp | Dedicated **Trabablas Interchange** civil archetype: `+6.4 m` Simon Mazorodze main viaducts + `+6.0 m` High Glen / directional ramp bridges, continuous elevated viaduct spans between twin bridge pairs (`s_57021`–`s_57026`), MSE block approach walls, sculpted piers, and `22 m` high-mast LED floodlight towers |
| **D7** | **No aerial/isometric architectural visibility verification** | `05` | Only street-level chase camera captures existed; no continuous driving traversal over & under flyovers | Added full **8-angle visual QA suite** (wide aerial, isometric, ramp close-up, side multi-level, driving approach, driving underneath, driving over, multi-level live traffic) + **continuous traversal physics tests** |

---

## 2. Real-World Engineering Reference Sheets

### Reference Sheet A — Mbudzi / Trabablas Interchange (Flagship)
- **Location:** Junction of **Simon Mazorodze Rd (R1)**, **Chitungwiza Rd**, and **High Glen Rd** (`(-6449, 9984)` in Rezende 1:1 metric frame, Highfield / Glen Norah / Waterfalls gateway).
- **Real-World Engineering Reference (TEFOMA Consortium, 2022–2025):**
  - Free-flowing multi-level grade-separated interchange replacing the former Mbudzi Roundabout, featuring 15 bridges across the complex (13 core + 2 nearby connectors), precast prestressed concrete beams (Mount Hampden precast plant), deep piled reinforced-concrete piers with elastomeric bearings, interlocking **MSE (Mechanically Stabilized Earth) segmental-block retaining walls** on elevated ramp embankments, New Jersey safety barriers with galvanized guardrails, and high-mast LED floodlight towers.
- **Authoritative OSM Mapping (`540 m` civil archetype radius; audited `520 m` core: `90` segments, `8` bridges, `2` underpasses, `21` `*_link` ramps):**
  - Simon Mazorodze Rd Twin Viaducts: `s_57021` (`60.1 m`), `s_57022` (`54.8 m`), `s_57026` (`51.0 m`), `s_57027` (`50.2 m`) (`trunk`, 2-lane one-way).
  - High Glen Rd Twin Flyovers: `s_56968` (`52.4 m`, 4-lane) & `s_56971` (`52.9 m`, 2-lane) (`primary`).
  - Eastern Directional Ramp Flyovers: `s_57029` (`73.1 m`, 2-lane `trunk_link`) & `s_57031` (`56.1 m`, 1-lane `trunk_link`).
  - Underpasses (`layer=-1`): `s_57020` (`60.5 m`) & `s_57015` (`74.2 m`).
- **Conservative Reconstruction Note:** Exact pier coordinates and beam cross-section drawings are not in OSM; span spacing (`18–22 m`), sculpted V/hammerhead pier profiles, MSE block wall texture, and high-mast lighting positions are conservatively reconstructed from published TEFOMA aerial/construction imagery while strictly obeying the OSM centerline geometry and lower-road clearances.

### Reference Sheet B — Mbare Flyover Complex (Abdel Gamal Nasser / Fidel Castro / Lytton Rd)
- **Location:** Southern CBD / Mbare gateway (`(-813, 1772)`), lifting **Abdel Gamal Nasser Rd (formerly Rotten Row)** and **Fidel Castro Rd** over **Lytton Road** and the NRZ railway corridor.
- **Real-World Engineering Reference (1970s Harare Civic Viaduct):**
  - Harare's original multi-lane 1970s grade-separated twin viaducts: weathered cast-in-situ concrete beam-and-slab decks with exposed longitudinal concrete girders, cantilevered fascia edge, open steel tubular balustrades over low concrete kerbs, chamfered rectangular concrete portal bents straddling lower lanes, and concrete abutment wingwalls.
- **Authoritative OSM Mapping (`340 m` civil archetype radius; audited `320 m` core: `65` segments, `6` bridges, `1` underpass, `16` `*_link` ramps):**
  - Abdel Gamal Nasser Rd (South pair): `s_4151` (`56.5 m`), `s_4153` (`59.1 m`).
  - Abdel Gamal Nasser Rd (North pair): `s_4156` (`49.5 m`), `s_5849` (`49.6 m`).
  - Fidel Castro Rd (East pair): `s_4249` (`53.6 m`), `s_4372` (`55.0 m`).
  - Underpass: `s_49572` (`Lytton Road`, `28.2 m`, `layer=-1`).

### Reference Sheet C — Harare–Bulawayo Highway Flyover
- **Location:** Western national highway corridor (`(-10302, -1072)`).
- **Authoritative OSM Mapping:** Twin divided `trunk` bridges `s_9294` (`37.8 m`) & `s_9298` (`37.7 m`), 2 lanes each.
- **Reconstruction Profile (`highway_overpass`):** National-highway prestressed girder deck (`+5.8 m`), sloped New Jersey barriers with galvanized W-beam highway guardrails, heavy twin-column concrete bent piers, and concrete abutment wingwalls.

### Reference Sheet D — Lytton Road / Charing Cross Flyover
- **Location:** Workington / Southerton industrial corridor (`(-3541, 2639)`).
- **Authoritative OSM Mapping:** Two-way `secondary` overpass `s_16073` (`41.1 m`) crossing over `Lobengula Road` underpass `s_4403` (`54.6 m`, `layer=-1`).
- **Reconstruction Profile (`highway_overpass`):** Industrial two-way concrete girder overpass (`+5.8 m`) with open steel balustrades, heavy concrete abutment headwalls, and clear underpass headroom.

### Reference Sheet E — Greater Harare River, Stream & Railway Bridges (`136` OSM bridges)
- **Authoritative OSM Mapping:** `136` remaining `bridge=yes` / `layer=1` segments across Mukuvisi, Marimba, Avondale, Borrowdale, and Chitungwiza crossings.
- **Reconstruction Profile (`river_rail_bridge`):** `+3.6 m` Zimbabwean Highveld concrete slab-and-beam decks with open concrete/steel bridge balustrades, underside ribs, and concrete abutment headwalls.
