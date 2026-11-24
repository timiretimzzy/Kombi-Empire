# 11 — Visual Asset Specification & Harare Reference Board (`KE-D0-VR`)

## 1. Visual Identity & Architectural Reference Board
**Target Aesthetic:** Premium stylized 3D management simulation (visual-quality benchmark: *Two Point Hospital*, *Cities: Skylines*, *Rescue HQ*) grounded strictly in **contemporary Harare, Zimbabwe**.

### Harare Architectural & Streetscape Study
1. **Harare CBD Modernist Commercial Blocks (*Zambezi House*):**
   - Cream/sand rendered concrete facades paired with deep terracotta sun-breaker ledges (brise-soleil), recessed bronze/navy aluminum window frames with visible sill depth, ground-floor colonnade/recessed glass shopfronts, exterior wall-mounted AC condenser units, rainwater downpipes, rooftop parapet wall, elevated cylindrical/box water storage tank, and telecom antenna mast.
2. **Harare High-Street Retail & Spares (*Chinhoyi Hardware & Spares*):**
   - Two-story warm Zimbabwean red-terracotta face brick lower & upper facade, cantilevered corrugated-iron veranda awning supported by steel brackets, recessed steel roll-up security shutters & glass doorway, upper-floor recessed balconies with railings, exterior fascia signboard (`CHINHOYI HARDWARE & SPARES`), mounted AC unit, external drainpipe.
3. **Corner Bakery & Mobile-Money Kiosk (*Sunrise Bakery & Eco-Airtime Corner*):**
   - Warm ochre-plaster corner retail building with pitched corrugated roof, deep shopfront window framing interior counter hints, striped canvas veranda awning, stepped concrete entry, side green/ochre mobile-money/airtime walk-up kiosk window with security grille, roof extractor vent, and bold painted Zimbabwean shop signage.
4. **Harare Central Commuter Rank (*Mbare–CBD Central Rank*):**
   - Landmark transport hub inspired by contemporary Southern African taxi/kombi ranks (e.g. Copacabana / Fourth Street / West Rand architectural upgrades):
   - Wide steel-truss pitched corrugated canopy supported by bolted H-beam steel columns on concrete plinths.
   - Raised concrete passenger islands with painted safety-yellow bevel curbs and steel queue-control barriers.
   - Numbered overhead bay signboards (`BAY 1 · MBARE`, `BAY 2 · GLEN VIEW`, `BAY 3 · AVONDALE`).
   - Standalone brick-and-glass **Rank Marshal Administration Office** with flat overhang roof, security window, and `RANK OFFICE` signage.
   - Wooden-slat commuter benches, municipal waste bins, and adjoining vendor shelter bay.
5. **Hero Vehicle — Toyota HiAce Commuter Omnibus (`Kombi`):**
   - Classic box-nose Zimbabwean HiAce proportions (`4.72 m L × 1.78 m W × 2.12 m H`).
   - Sculpted angled nose & front bumper with recessed radiator grille, wrap-around headlight housings + amber turn indicators, rear bumper & vertical red/amber taillights, side wing mirrors, recessed wheel arches with 4 modeled 3D tires + alloy/steel hubs + lug centers.
   - Recessed slanted front windshield and side sliding-door commuter windows revealing **modeled interior dashboard, steering wheel, and rows of passenger bench seats** inside!
   - Tubular roof luggage rack, rear tailgate seam, front/rear Zimbabwean registration plates (`AEK 4821`), front windshield destination board (`MBARE ↔ CBD`), and dedicated material slots for primary paint + secondary racing stripe + accent trim.
6. **Street Life & Vegetation:**
   - **Blooming Harare Jacaranda Trees:** Sculpted crooked brown trunks branching into layered violet-purple blossom clusters.
   - **Southern African Acacia / Msasa Trees:** Spreading trunks with signature flat-tiered lush African green foliage canopies.
   - **Mbare Market Stalls & Striped Vendor Umbrellas:** Timber posts, corrugated/tarpaulin roof, display table, wooden produce crates filled with tomatoes, leafy greens, and maize, plus molded plastic vendor stools.
   - **Animated 3D Commuters, Vendors & Drivers:** Properly proportioned stylized 3D human figures rigged with a hierarchical armature (pelvis, spine, head, upper/lower arms, upper/lower legs) with exported `Walk` and `Idle` animation clips, varied Zimbabwean everyday attire (ochre, African green, terracotta, navy, ivory shirts/dresses/jackets, backpacks/tote bags).

---

## 2. Gate A Vertical Slice Asset Budget & Inventory Specification

| Asset ID | Category | Source `.blend` | Runtime `.glb` | Target Tris | Texture Maps (PNG) | Material Slots |
| --- | --- | --- | --- | --- | --- | --- |
| `kombi_hiace` | Vehicle (Hero) | `assets/source/blender/vehicles/kombi_hiace.blend` | `public/assets/models/vehicles/kombi_hiace.glb` | 1,800–4,000 | Plate & destination board (`512×256`), livery roughness | `Kombi_PrimaryPaint`, `Kombi_StripePaint`, `Kombi_AccentTrim`, `Kombi_Glass`, `Kombi_Rubber`, `Kombi_Rim`, `Kombi_Interior`, `Kombi_Headlight`, `Kombi_Taillight`, `Kombi_Signage` |
| `harare_central_rank` | Rank Landmark | `assets/source/blender/rank/harare_central_rank.blend` | `public/assets/models/rank/harare_central_rank.glb` | 2,000–4,500 | Corrugated roof (`512×512`), concrete (`512×512`), bay signs (`1024×256`) | Steel truss, corrugated roof, brick office, yellow curb, signage, benches, barriers |
| `bldg_zambezi_house` | Building (CBD) | `assets/source/blender/buildings/bldg_zambezi_house.blend` | `public/assets/models/buildings/bldg_zambezi_house.glb` | 1,400–3,500 | Sand concrete (`512×512`), terracotta trim, sign (`512×128`) | Plaster wall, terracotta sun-breakers, window frame, glass, roof tar, HVAC metal |
| `bldg_chinhoyi_hardware` | Building (Retail) | `assets/source/blender/buildings/bldg_chinhoyi_hardware.blend` | `public/assets/models/buildings/bldg_chinhoyi_hardware.glb` | 1,200–3,000 | Harare brick (`512×512`), shutter metal, sign (`512×128`) | Brick wall, corrugated awning, roll shutter, balcony rail, sign, pipe |
| `bldg_sunrise_bakery` | Building (Corner) | `assets/source/blender/buildings/bldg_sunrise_bakery.blend` | `public/assets/models/buildings/bldg_sunrise_bakery.glb` | 1,000–2,500 | Ochre plaster (`512×512`), striped awning, signs (`512×128`) | Plaster, green roof, awning stripes, shop glass, kiosk trim, sign |
| `prop_jacaranda_tree` | Vegetation | `assets/source/blender/props/prop_jacaranda_tree.blend` | `public/assets/models/props/prop_jacaranda_tree.glb` | 400–1,200 | Bark & blossom variation | Bark, violet blossom clusters |
| `prop_acacia_tree` | Vegetation | `assets/source/blender/props/prop_acacia_tree.blend` | `public/assets/models/props/prop_acacia_tree.glb` | 350–1,000 | Bark & foliage variation | Bark, layered African green canopy |
| `prop_market_stall` | Market Prop | `assets/source/blender/props/prop_market_stall.blend` | `public/assets/models/props/prop_market_stall.glb` | 400–1,200 | Wood grain, tarpaulin | Timber, tarp roof, crates, produce (tomato/greens/maize), stools |
| `prop_vendor_umbrella` | Market Prop | `assets/source/blender/props/prop_vendor_umbrella.blend` | `public/assets/models/props/prop_vendor_umbrella.glb` | 200–600 | Striped canopy | Steel pole, striped canopy, produce basket |
| `prop_street_lamp` | Street Prop | `assets/source/blender/props/prop_street_lamp.blend` | `public/assets/models/props/prop_street_lamp.glb` | 180–500 | Metal pole | Galvanized steel, emissive lantern |
| `prop_billboard_harare` | Signage Prop | `assets/source/blender/props/prop_billboard_harare.blend` | `public/assets/models/props/prop_billboard_harare.glb` | 150–400 | Harare billboard (`1024×512`) | Steel frame, painted Harare billboard graphic |
| `prop_street_furniture` | Street Props | `assets/source/blender/props/prop_street_furniture.blend` | `public/assets/models/props/prop_street_furniture.glb` | 250–700 | Painted metal/wood | Road sign (`MBARE / CBD`), waste bin, bench, traffic barrier |
| `char_commuter_rigged` | Character (Animated) | `assets/source/blender/characters/char_commuter_rigged.blend` | `public/assets/models/characters/char_commuter_rigged.glb` | 600–1,600 | Clothing/skin PBR slots | Armature + `Walk` & `Idle` animation clips; runtime outfit tinting per pedestrian |
