"""
Kombi Empire KE-VD2 — Blender 4.5 Harare District Architecture & Streetscape Wave 2
------------------------------------------------------------------------------------
Substantially expands district visual diversity across all 16 Greater Harare districts
with 6 distinct Zimbabwean building families + 2 road infrastructure props:

  Buildings:
    1. buildings/bldg_harare_flats.glb        — 3-story Avenues / Mbare / Highfield walk-up flats
    2. buildings/bldg_shopping_centre.glb     — Avondale / Westgate / Borrowdale suburban retail plaza
    3. buildings/bldg_mbare_market_hall.glb   — Mbare Musika / Machipisa covered open-air market hall
    4. buildings/bldg_harare_school.glb       — Zimbabwean red-brick school classroom block + veranda
    5. buildings/bldg_harare_church.glb       — Harare neighbourhood brick church with spire tower
    6. buildings/bldg_corner_tuckshop.glb     — High-density bottle-store, tuckshop & barber corner block

  Road Infrastructure:
    7. props/prop_roadworks_barrier.glb       — Harare municipal roadworks cones, barrier & repair patch
    8. props/prop_utility_pole.glb            — ZESA timber/concrete utility pole with ceramic insulators
"""
import os
import sys
import math
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common_utils import (
    TEX_ROOT,
    reset_scene,
    make_pbr_material,
    create_box,
    create_cylinder,
    create_recessed_window,
    create_drainpipe,
    save_and_export,
)
from build_open_world_harare_assets import move_col


def build_harare_flats():
    """3-story Harare Avenues / Mbare / Highfield walk-up apartment block with concrete balconies."""
    reset_scene()
    plaster = make_pbr_material(
        "Flats_WarmPlaster", "#E4D3B6", roughness=0.84,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_plaster_albedo.png"),
        uv_scale=(0.32, 0.32),
    )
    brick = make_pbr_material(
        "Flats_FaceBrick", "#A94F35", roughness=0.86,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_albedo.png"),
        uv_scale=(0.35, 0.35),
    )
    concrete = make_pbr_material("Flats_ConcreteSlab", "#8A8D90", roughness=0.86)
    steel = make_pbr_material("Flats_BalconySteel", "#28323D", roughness=0.45, metallic=0.62)
    glass = make_pbr_material("Flats_Glass", "#1C344D", roughness=0.08, metallic=0.18)
    roof = make_pbr_material("Flats_IBRRoof", "#5D6670", roughness=0.68, metallic=0.35)

    w, d = 14.4, 8.4
    move_col(create_box("Flats_Plinth", (w + 0.3, d + 0.3, 0.32), (0, 0, 0.16), mat=concrete), "Building_Structure")
    move_col(create_box("Flats_MainMass", (w, d, 9.6), (0, 0, 5.12), mat=plaster, bevel_width=0.03), "Building_Structure")
    # Brick central stairwell core projecting forward
    move_col(create_box("Flats_StairCore", (2.8, 1.4, 10.2), (0, -d / 2 - 0.45, 5.42), mat=brick, bevel_width=0.025), "Building_Structure")
    move_col(create_recessed_window("Flats_StairWin1", 1.1, 2.2, (0, -d / 2 - 1.16, 4.6), (0, 0, 0), steel, glass, concrete, mullions=1), "Building_Windows")
    move_col(create_recessed_window("Flats_StairWin2", 1.1, 2.2, (0, -d / 2 - 1.16, 7.8), (0, 0, 0), steel, glass, concrete, mullions=1), "Building_Windows")

    # 3 stories of recessed windows + twin front balconies on floors 2 & 3
    for floor in range(3):
        fz = 1.9 + floor * 3.1
        for wx in (-4.8, -2.4, 2.4, 4.8):
            move_col(create_recessed_window(f"Flats_WinF_{floor}_{wx}", 1.55, 1.25, (wx, -d / 2 - 0.02, fz), (0, 0, 0), steel, glass, concrete, mullions=1), "Building_Windows")
            move_col(create_recessed_window(f"Flats_WinB_{floor}_{wx}", 1.55, 1.25, (wx, d / 2 + 0.02, fz), (0, 0, math.pi), steel, glass, concrete, mullions=1), "Building_Windows")
        if floor >= 1:
            for bx in (-4.4, 4.4):
                bz = fz - 1.15
                move_col(create_box(f"Flats_BalcSlab_{floor}_{bx}", (4.2, 1.25, 0.18), (bx, -d / 2 - 0.62, bz), mat=concrete), "Building_Details")
                move_col(create_box(f"Flats_BalcWall_{floor}_{bx}", (4.2, 0.14, 0.92), (bx, -d / 2 - 1.18, bz + 0.52), mat=brick), "Building_Details")
                move_col(create_box(f"Flats_BalcRail_{floor}_{bx}", (4.24, 0.18, 0.07), (bx, -d / 2 - 1.18, bz + 1.02), mat=steel), "Building_Details")

    # Sloped single-pitch corrugated roof with generous eave overhangs
    move_col(create_box("Flats_RoofSlab", (w + 0.8, d + 1.2, 0.18), (0, 0, 10.35), rotation=(math.radians(6), 0, 0), mat=roof), "Building_Roof")
    move_col(create_drainpipe("Flats_PipeL", -w / 2 - 0.07, -d / 2 + 0.3, 0.25, 9.9, steel), "Building_Details")
    move_col(create_drainpipe("Flats_PipeR", w / 2 + 0.07, -d / 2 + 0.3, 0.25, 9.9, steel), "Building_Details")

    return save_and_export("buildings/bldg_harare_flats.blend", "buildings/bldg_harare_flats.glb")


def build_shopping_centre():
    """Avondale / Westgate / Borrowdale suburban shopping plaza with shaded colonnade & twin pavilions."""
    reset_scene()
    stucco = make_pbr_material("Plaza_WarmIvory", "#EFE6D5", roughness=0.78)
    terracotta = make_pbr_material("Plaza_TerracottaRoof", "#9D482E", roughness=0.70)
    amber = make_pbr_material("Plaza_AmberFascia", "#E49B2A", roughness=0.40)
    green = make_pbr_material("Plaza_CanopyGreen", "#266341", roughness=0.46)
    stone = make_pbr_material("Plaza_StonePillar", "#5B6066", roughness=0.80)
    frame = make_pbr_material("Plaza_ShopFrame", "#222E3B", roughness=0.38, metallic=0.62)
    glass = make_pbr_material("Plaza_ShopGlass", "#214364", roughness=0.06, metallic=0.22)

    # Raised plaza promenade deck (18m W x 10m D)
    move_col(create_box("Plaza_Promenade", (18.6, 11.4, 0.28), (0, -0.5, 0.14), mat=stone), "Building_Structure")
    move_col(create_box("Plaza_MainRetailBody", (17.4, 7.6, 4.4), (0, 1.0, 2.48), mat=stucco, bevel_width=0.03), "Building_Structure")
    # Central raised entrance gable pavilion
    move_col(create_box("Plaza_CenterPavilion", (6.2, 8.6, 5.8), (0, 0.6, 3.18), mat=stucco, bevel_width=0.03), "Building_Structure")
    move_col(create_box("Plaza_CenterArchBand", (6.4, 0.28, 0.65), (0, -3.76, 5.35), mat=amber), "Building_Details")

    # Hipped terracotta roofs over wings & central pavilion
    move_col(create_box("Plaza_WingRoofF", (18.4, 4.8, 0.16), (0, -1.0, 5.25), rotation=(math.radians(18), 0, 0), mat=terracotta), "Building_Roof")
    move_col(create_box("Plaza_WingRoofB", (18.4, 4.8, 0.16), (0, 3.0, 5.25), rotation=(math.radians(-18), 0, 0), mat=terracotta), "Building_Roof")
    move_col(create_box("Plaza_PavRoofL", (3.8, 9.2, 0.16), (-1.55, 0.6, 6.70), rotation=(0, math.radians(-22), 0), mat=terracotta), "Building_Roof")
    move_col(create_box("Plaza_PavRoofR", (3.8, 9.2, 0.16), (1.55, 0.6, 6.70), rotation=(0, math.radians(22), 0), mat=terracotta), "Building_Roof")

    # Shaded front shopping veranda + stone pillars + broad shopfront windows
    move_col(create_box("Plaza_VerandaCanopy", (18.2, 2.5, 0.20), (0, -4.05, 3.55), mat=green), "Building_Details")
    for px in (-8.4, -4.8, -2.4, 2.4, 4.8, 8.4):
        move_col(create_box(f"Plaza_Col_{px}", (0.38, 0.38, 3.35), (px, -5.1, 1.92), mat=stone, bevel_width=0.02), "Building_Structure")
    for sx in (-6.6, 0.0, 6.6):
        move_col(create_recessed_window(f"Plaza_ShopWin_{sx}", 3.6, 2.45, (sx, -2.82, 1.65), (0, 0, 0), frame, glass, stone, mullions=2), "Building_Windows")

    return save_and_export("buildings/bldg_shopping_centre.blend", "buildings/bldg_shopping_centre.glb")


def build_mbare_market_hall():
    """Mbare Musika / Machipisa iconic covered open-air produce & commuter market hall."""
    reset_scene()
    concrete = make_pbr_material("Market_ConcretePad", "#828587", roughness=0.90)
    brick = make_pbr_material("Market_BrickPillars", "#A64B32", roughness=0.88)
    steel = make_pbr_material("Market_RoofTruss", "#2C3540", roughness=0.46, metallic=0.68)
    zinc = make_pbr_material("Market_CorrugatedZinc", "#7E8790", roughness=0.52, metallic=0.52)
    amber = make_pbr_material("Market_SignAmber", "#E59A28", roughness=0.42)
    green = make_pbr_material("Market_StallGreen", "#2C7346", roughness=0.62)
    produce = make_pbr_material("Market_CrateWarm", "#C76B2C", roughness=0.78)

    # Concrete trading deck (16m W x 10m D)
    move_col(create_box("Market_Slab", (16.4, 10.4, 0.24), (0, 0, 0.12), mat=concrete), "Building_Structure")
    # 10 Brick-and-steel market hall support piers
    for px in (-7.4, -3.7, 0.0, 3.7, 7.4):
        for py in (-4.4, 4.4):
            move_col(create_box(f"Market_PierBase_{px}_{py}", (0.55, 0.55, 1.5), (px, py, 0.96), mat=brick), "Building_Structure")
            move_col(create_cylinder(f"Market_SteelCol_{px}_{py}", 0.11, 3.3, 10, (px, py, 3.32), mat=steel), "Building_Structure")

    # Raised clerestory corrugated steel roof + amber market gable banner
    move_col(create_box("Market_RoofF", (17.4, 5.8, 0.14), (0, -2.75, 5.45), rotation=(math.radians(14), 0, 0), mat=zinc), "Building_Roof")
    move_col(create_box("Market_RoofB", (17.4, 5.8, 0.14), (0, 2.75, 5.45), rotation=(math.radians(-14), 0, 0), mat=zinc), "Building_Roof")
    move_col(create_box("Market_RidgeVent", (16.8, 1.4, 0.42), (0, 0, 6.26), mat=steel), "Building_Roof")
    move_col(create_box("Market_BannerFront", (10.5, 0.16, 0.72), (0, -4.65, 4.55), mat=amber, bevel_width=0.02), "Building_Details")

    # Internal rows of concrete/timber vendor counters & produce crates
    for vx in (-5.2, -1.7, 1.7, 5.2):
        for vy in (-2.0, 2.0):
            move_col(create_box(f"Market_Counter_{vx}_{vy}", (2.6, 1.25, 0.92), (vx, vy, 0.70), mat=green, bevel_width=0.02), "Building_Details")
            move_col(create_box(f"Market_Crates_{vx}_{vy}", (1.8, 0.72, 0.36), (vx, vy, 1.32), mat=produce), "Building_Details")

    return save_and_export("buildings/bldg_mbare_market_hall.blend", "buildings/bldg_mbare_market_hall.glb")


def build_harare_school():
    """Zimbabwean brick school classroom wing with covered walkway, green IBR roof & flagpole."""
    reset_scene()
    brick = make_pbr_material(
        "School_RedBrick", "#A84E35", roughness=0.86,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_albedo.png"),
        uv_scale=(0.35, 0.35),
    )
    plaster = make_pbr_material("School_CreamUpper", "#EAE0CC", roughness=0.84)
    roof_green = make_pbr_material("School_GreenIBR", "#255B3D", roughness=0.58, metallic=0.30)
    concrete = make_pbr_material("School_Walkway", "#8B8E90", roughness=0.88)
    steel = make_pbr_material("School_Steel", "#28323B", roughness=0.45, metallic=0.62)
    glass = make_pbr_material("School_Glass", "#1C354E", roughness=0.08, metallic=0.18)

    # Long single-story classroom block (18m W x 7.5m D)
    move_col(create_box("School_Slab", (18.6, 9.6, 0.28), (0, -0.8, 0.14), mat=concrete), "Building_Structure")
    move_col(create_box("School_LowerBrick", (18.0, 7.2, 1.65), (0, 0.2, 1.10), mat=brick), "Building_Structure")
    move_col(create_box("School_UpperPlaster", (18.0, 7.2, 2.05), (0, 0.2, 2.95), mat=plaster), "Building_Structure")

    # Pitched green corrugated roof overhanging front veranda corridor
    move_col(create_box("School_RoofF", (19.0, 5.4, 0.14), (0, -1.95, 4.45), rotation=(math.radians(16), 0, 0), mat=roof_green), "Building_Roof")
    move_col(create_box("School_RoofB", (19.0, 4.6, 0.14), (0, 2.25, 4.55), rotation=(math.radians(-16), 0, 0), mat=roof_green), "Building_Roof")
    move_col(create_box("School_Ridge", (19.06, 0.28, 0.16), (0, 0.22, 5.18), mat=roof_green), "Building_Roof")

    # Veranda walkway posts + 3 classroom bays of wide windows
    for px in (-8.4, -4.2, 0.0, 4.2, 8.4):
        move_col(create_cylinder(f"School_Post_{px}", 0.075, 3.6, 10, (px, -4.9, 2.04), mat=steel), "Building_Details")
    for wx in (-6.0, 0.0, 6.0):
        move_col(create_recessed_window(f"School_ClassWinF_{wx}", 3.4, 1.35, (wx, -3.42, 2.55), (0, 0, 0), steel, glass, concrete, mullions=3), "Building_Windows")
        move_col(create_recessed_window(f"School_ClassWinB_{wx}", 3.4, 1.35, (wx, 3.82, 2.55), (0, 0, math.pi), steel, glass, concrete, mullions=3), "Building_Windows")

    # Courtyard flagstaff
    move_col(create_cylinder("School_Flagpole", 0.045, 6.2, 10, (-7.8, -6.4, 3.1), mat=plaster), "Building_Details")

    return save_and_export("buildings/bldg_harare_school.blend", "buildings/bldg_harare_school.glb")


def build_harare_church():
    """Harare suburban brick community church with steeply pitched gable roof & bell spire."""
    reset_scene()
    brick = make_pbr_material(
        "Church_WarmBrick", "#AE5539", roughness=0.86,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_albedo.png"),
        uv_scale=(0.35, 0.35),
    )
    plaster = make_pbr_material("Church_CreamTrim", "#F0E8D7", roughness=0.80)
    roof = make_pbr_material("Church_SlateTile", "#3E4752", roughness=0.72)
    wood = make_pbr_material("Church_TimberDoor", "#5C381F", roughness=0.66)
    glass = make_pbr_material("Church_AmberGlass", "#C98D32", roughness=0.12, emissive_hex="#E5A23C", emissive_strength=0.22)
    steel = make_pbr_material("Church_CrossMetal", "#D9A441", roughness=0.28, metallic=0.85)

    # Nave body (10m W x 15m D)
    move_col(create_box("Church_Plinth", (10.6, 15.6, 0.40), (0, 0, 0.20), mat=plaster), "Building_Structure")
    move_col(create_box("Church_Nave", (10.0, 14.8, 5.2), (0, 0, 3.0), mat=brick, bevel_width=0.03), "Building_Structure")
    # Steeply pitched roof slopes
    move_col(create_box("Church_RoofL", (6.4, 15.6, 0.16), (-2.65, 0, 7.15), rotation=(0, math.radians(-34), 0), mat=roof), "Building_Roof")
    move_col(create_box("Church_RoofR", (6.4, 15.6, 0.16), (2.65, 0, 7.15), rotation=(0, math.radians(34), 0), mat=roof), "Building_Roof")
    move_col(create_box("Church_RoofRidge", (0.34, 15.66, 0.22), (0, 0, 8.95), mat=plaster), "Building_Roof")

    # Bell tower on front-left corner + cross
    move_col(create_box("Church_Tower", (3.2, 3.2, 10.6), (-3.8, -5.8, 5.6), mat=brick, bevel_width=0.03), "Building_Structure")
    move_col(create_box("Church_TowerBelfry", (3.45, 3.45, 0.28), (-3.8, -5.8, 10.95), mat=plaster), "Building_Roof")
    move_col(create_cylinder("Church_Spire", 0.08, 3.2, 8, (-3.8, -5.8, 12.6), mat=steel), "Building_Roof")
    move_col(create_box("Church_CrossBar", (0.95, 0.10, 0.12), (-3.8, -5.8, 13.55), mat=steel), "Building_Roof")

    # Entry double doors & tall side windows
    move_col(create_box("Church_EntryDoors", (2.2, 0.14, 2.85), (0.8, -7.44, 1.82), mat=wood), "Building_Windows")
    for wy in (-4.2, -1.2, 1.8, 4.8):
        move_col(create_recessed_window(f"Church_WinE_{wy}", 1.15, 2.35, (5.02, wy, 3.2), (0, 0, math.pi / 2), plaster, glass, plaster, mullions=1), "Building_Windows")
        move_col(create_recessed_window(f"Church_WinW_{wy}", 1.15, 2.35, (-5.02, wy, 3.2), (0, 0, -math.pi / 2), plaster, glass, plaster, mullions=1), "Building_Windows")

    return save_and_export("buildings/bldg_harare_church.blend", "buildings/bldg_harare_church.glb")


def build_corner_tuckshop():
    """High-density Glen View / Budiriro / Kuwadzana / Mabvuku bottle-store, tuckshop & barber block."""
    reset_scene()
    wall = make_pbr_material("Tuck_CreamWall", "#E8DCC5", roughness=0.84)
    accent_green = make_pbr_material("Tuck_GreenShop", "#246B43", roughness=0.48)
    accent_amber = make_pbr_material("Tuck_AmberShop", "#E39627", roughness=0.45)
    accent_red = make_pbr_material("Tuck_RedBarber", "#B53928", roughness=0.48)
    roof = make_pbr_material("Tuck_ZincRoof", "#69727B", roughness=0.58, metallic=0.42)
    steel = make_pbr_material("Tuck_Shutter", "#2B343E", roughness=0.48, metallic=0.62)
    concrete = make_pbr_material("Tuck_Veranda", "#83878A", roughness=0.88)

    # 3-unit high-density strip shop (11.2m W x 6.0m D)
    move_col(create_box("Tuck_Pad", (11.6, 8.2, 0.24), (0, -0.8, 0.12), mat=concrete), "Building_Structure")
    move_col(create_box("Tuck_Body", (11.2, 5.8, 3.35), (0, 0.3, 1.90), mat=wall, bevel_width=0.025), "Building_Structure")
    # Colorful painted Zimbabwean shop parapet fascias (Tuckshop / Bottle Store / Barber)
    move_col(create_box("Tuck_Fascia1", (3.65, 0.18, 0.88), (-3.72, -2.64, 3.45), mat=accent_green), "Building_Details")
    move_col(create_box("Tuck_Fascia2", (3.65, 0.18, 0.88), (0.0, -2.64, 3.45), mat=accent_amber), "Building_Details")
    move_col(create_box("Tuck_Fascia3", (3.65, 0.18, 0.88), (3.72, -2.64, 3.45), mat=accent_red), "Building_Details")
    # Sloped corrugated veranda canopy + tubular posts
    move_col(create_box("Tuck_Roof", (11.8, 8.2, 0.12), (0, -0.65, 3.72), rotation=(math.radians(7), 0, 0), mat=roof), "Building_Roof")
    for px in (-5.3, -1.8, 1.8, 5.3):
        move_col(create_cylinder(f"Tuck_Post_{px}", 0.05, 3.25, 8, (px, -4.45, 1.85), mat=steel), "Building_Details")
    # 3 Shop security grille doorways
    for dx in (-3.72, 0.0, 3.72):
        move_col(create_box(f"Tuck_Door_{dx}", (1.85, 0.12, 2.25), (dx, -2.62, 1.38), mat=steel), "Building_Windows")

    return save_and_export("buildings/bldg_corner_tuckshop.blend", "buildings/bldg_corner_tuckshop.glb")


def build_roadworks_barrier():
    """Harare municipal roadworks barrier, traffic cones & asphalt patch."""
    reset_scene()
    orange = make_pbr_material("RW_SafetyOrange", "#E55A1C", roughness=0.40)
    white = make_pbr_material("RW_ReflectWhite", "#F4F4EE", roughness=0.30)
    dark = make_pbr_material("RW_AsphaltPatch", "#22262A", roughness=0.95)
    steel = make_pbr_material("RW_FrameSteel", "#37404A", roughness=0.45, metallic=0.65)

    move_col(create_box("RW_RepairPatch", (3.6, 2.2, 0.05), (0, 0.8, 0.025), mat=dark), "Prop_Ground")
    # Striped chevron barricade
    move_col(create_box("RW_Board", (2.6, 0.08, 0.42), (0, -0.45, 0.92), mat=orange), "Prop_Barrier")
    for sx in (-0.85, 0.0, 0.85):
        move_col(create_box(f"RW_Stripe_{sx}", (0.34, 0.10, 0.42), (sx, -0.45, 0.92), mat=white), "Prop_Barrier")
    for lx in (-1.1, 1.1):
        move_col(create_box(f"RW_Leg_{lx}", (0.08, 0.55, 1.05), (lx, -0.45, 0.52), mat=steel), "Prop_Barrier")
    # 4 roadside cones
    for i, cx in enumerate((-2.0, -0.7, 0.7, 2.0)):
        move_col(create_cylinder(f"RW_ConeBase_{i}", 0.20, 0.06, 10, (cx, -0.95, 0.03), mat=orange), "Prop_Cones")
        move_col(create_cylinder(f"RW_ConeBody_{i}", 0.14, 0.55, 10, (cx, -0.95, 0.32), mat=orange), "Prop_Cones")
        move_col(create_cylinder(f"RW_ConeCollar_{i}", 0.12, 0.12, 10, (cx, -0.95, 0.40), mat=white), "Prop_Cones")

    return save_and_export("props/prop_roadworks_barrier.blend", "props/prop_roadworks_barrier.glb")


def build_utility_pole():
    """Zimbabwean ZESA timber/concrete power distribution pole with ceramic insulators."""
    reset_scene()
    timber = make_pbr_material("ZESA_CreosoteTimber", "#4E3A2B", roughness=0.88)
    steel = make_pbr_material("ZESA_CrossArm", "#48515B", roughness=0.45, metallic=0.68)
    ceramic = make_pbr_material("ZESA_Insulator", "#D8D6CE", roughness=0.22)

    move_col(create_cylinder("ZESA_MainPole", 0.12, 8.2, 10, (0, 0, 4.1), mat=timber), "Prop_Structure")
    move_col(create_box("ZESA_CrossArmTop", (2.1, 0.12, 0.12), (0, 0, 7.65), mat=steel), "Prop_Structure")
    move_col(create_box("ZESA_CrossArmLow", (1.6, 0.10, 0.10), (0, 0, 6.85), mat=steel), "Prop_Structure")
    for ix in (-0.85, 0.0, 0.85):
        move_col(create_cylinder(f"ZESA_InsulatorTop_{ix}", 0.055, 0.18, 10, (ix, 0, 7.80), mat=ceramic), "Prop_Details")

    return save_and_export("props/prop_utility_pole.blend", "props/prop_utility_pole.glb")


def main():
    build_harare_flats()
    build_shopping_centre()
    build_mbare_market_hall()
    build_harare_school()
    build_harare_church()
    build_corner_tuckshop()
    build_roadworks_barrier()
    build_utility_pole()
    print("[HARARE_DISTRICTS_WAVE2_DONE] Exported all 8 new Blender 4.5 architectural & streetscape assets.")


if __name__ == "__main__":
    main()
