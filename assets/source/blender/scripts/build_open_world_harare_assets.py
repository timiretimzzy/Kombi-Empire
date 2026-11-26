"""
Kombi Empire — Blender 4.5 Open-World Greater Harare Architecture & Road Infrastructure
---------------------------------------------------------------------------------------
Authors distinct Zimbabwean district architectural families and road props in organized
Blender collections (zero Cube.001 clutter, proper architectural proportions, roofs,
windows, overhangs, verandas, durawalls, fuel canopies, traffic robots, ZRP checkpoints):

  Buildings:
    1. buildings/bldg_cbd_tower.glb          — 6-story Harare CBD commercial office block
    2. buildings/bldg_high_density_house.glb — Mbare/Highfield/Glen View/Budiriro/Mabvuku house + durawall
    3. buildings/bldg_suburban_villa.glb     — Avondale/Borrowdale/Mount Pleasant hipped-roof villa
    4. buildings/bldg_southerton_warehouse.glb — Southerton industrial warehouse & loading dock
    5. buildings/bldg_fuel_station.glb       — Harare petrol/diesel forecourt canopy + pumps + mart

  Road Infrastructure Props:
    6. props/prop_traffic_light.glb          — Zimbabwean black-and-white striped traffic "robot"
    7. props/prop_zrp_checkpoint.glb         — ZRP/VID roadside drum barrier, cones & warning sign
    8. props/prop_bus_stop_shelter.glb       — Suburban Harare commuter lay-by shelter & route pole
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
    create_ac_unit,
    create_drainpipe,
    save_and_export,
)


def move_col(objs, col_name):
    if col_name not in bpy.data.collections:
        col = bpy.data.collections.new(col_name)
        bpy.context.scene.collection.children.link(col)
    else:
        col = bpy.data.collections[col_name]
    if not isinstance(objs, (list, tuple)):
        objs = [objs]
    for obj in objs:
        for existing in list(obj.users_collection):
            existing.objects.unlink(obj)
        col.objects.link(obj)


def build_cbd_tower():
    """6-story Harare CBD commercial tower (Samora Machel / Jason Moyo modernist skyline)."""
    reset_scene()
    plaster = make_pbr_material(
        "CBDTower_CreamConcrete", "#DFD4BE", roughness=0.80,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_plaster_albedo.png"),
        uv_scale=(0.28, 0.28),
    )
    granite = make_pbr_material("CBDTower_GranitePlinth", "#3D444E", roughness=0.72)
    terracotta = make_pbr_material("CBDTower_TerracottaFin", "#A84C32", roughness=0.70)
    amber = make_pbr_material("CBDTower_AmberBand", "#D9912B", roughness=0.48)
    frame = make_pbr_material("CBDTower_BronzeFrame", "#25303F", roughness=0.38, metallic=0.62)
    glass = make_pbr_material("CBDTower_CurtainGlass", "#1F3C5A", roughness=0.07, metallic=0.24)
    roof = make_pbr_material("CBDTower_RoofDeck", "#2E3642", roughness=0.88)
    steel = make_pbr_material("CBDTower_Steel", "#9BA5B2", roughness=0.36, metallic=0.78)

    w, d = 13.0, 10.0
    # Ground colonnade + shopfront arcade (0 .. 3.8m)
    move_col(create_box("CBDTower_Plinth", (w + 0.4, d + 0.4, 0.32), (0, 0, 0.16), mat=granite), "Building_Structure")
    move_col(create_box("CBDTower_GroundCore", (w - 1.2, d - 1.2, 3.6), (0, 0, 2.0), mat=granite), "Building_Structure")
    for px in (-6.0, -2.0, 2.0, 6.0):
        for py in (-d / 2 + 0.3, d / 2 - 0.3):
            move_col(create_box(f"CBDTower_Col_{px}_{py}", (0.52, 0.52, 3.75), (px, py, 2.04), mat=plaster, bevel_width=0.02), "Building_Structure")
    move_col(create_box("CBDTower_ArcadeCanopy", (w + 0.8, 1.3, 0.24), (0, -d / 2 - 0.45, 3.65), mat=amber, bevel_width=0.02), "Building_Details")
    move_col(create_recessed_window("CBDTower_LobbyDoor", 3.2, 2.8, (0, -d / 2 + 0.58, 1.75), (0, 0, 0), frame, glass, granite, mullions=2), "Building_Windows")
    move_col(create_recessed_window("CBDTower_ShopL", 3.2, 2.6, (-3.8, -d / 2 + 0.58, 1.80), (0, 0, 0), frame, glass, granite, mullions=2), "Building_Windows")
    move_col(create_recessed_window("CBDTower_ShopR", 3.2, 2.6, (3.8, -d / 2 + 0.58, 1.80), (0, 0, 0), frame, glass, granite, mullions=2), "Building_Windows")

    # 5 Upper office stories (3.8 .. 20.3m)
    move_col(create_box("CBDTower_MainShaft", (w, d, 16.5), (0, 0, 12.05), mat=plaster, bevel_width=0.04, uv_scale=0.22), "Building_Structure")
    # Vertical Harare modernist terracotta sun-fins along front & back
    for fx in (-5.6, -2.8, 0.0, 2.8, 5.6):
        move_col(create_box(f"CBDTower_FinS_{fx}", (0.28, 0.52, 16.4), (fx, -d / 2 - 0.22, 12.05), mat=terracotta, bevel_width=0.02), "Building_Details")
        move_col(create_box(f"CBDTower_FinN_{fx}", (0.28, 0.52, 16.4), (fx, d / 2 + 0.22, 12.05), mat=terracotta, bevel_width=0.02), "Building_Details")
    # Horizontal spandrel ledges + recessed office window bays
    for floor in range(5):
        fz = 5.4 + floor * 3.2
        move_col(create_box(f"CBDTower_Ledge_{floor}", (w + 0.42, d + 0.42, 0.20), (0, 0, fz - 1.45), mat=granite), "Building_Details")
        for wx in (-4.2, -1.4, 1.4, 4.2):
            move_col(create_recessed_window(f"CBDTower_WinS_{floor}_{wx}", 2.1, 1.8, (wx, -d / 2 - 0.02, fz), (0, 0, 0), frame, glass, None, mullions=1), "Building_Windows")
            move_col(create_recessed_window(f"CBDTower_WinN_{floor}_{wx}", 2.1, 1.8, (wx, d / 2 + 0.02, fz), (0, 0, math.pi), frame, glass, None, mullions=1), "Building_Windows")
        for wy in (-2.6, 0.0, 2.6):
            move_col(create_recessed_window(f"CBDTower_WinE_{floor}_{wy}", 1.9, 1.8, (w / 2 + 0.02, wy, fz), (0, 0, math.pi / 2), frame, glass, None, mullions=1), "Building_Windows")
            move_col(create_recessed_window(f"CBDTower_WinW_{floor}_{wy}", 1.9, 1.8, (-w / 2 - 0.02, wy, fz), (0, 0, -math.pi / 2), frame, glass, None, mullions=1), "Building_Windows")

    # Roof parapet + elevator core + telecom mast
    move_col(create_box("CBDTower_RoofDeck", (w - 0.5, d - 0.5, 0.26), (0, 0, 20.38), mat=roof), "Building_Roof")
    move_col(create_box("CBDTower_ParapetS", (w + 0.1, 0.34, 1.1), (0, -d / 2 + 0.17, 20.85), mat=plaster), "Building_Roof")
    move_col(create_box("CBDTower_ParapetN", (w + 0.1, 0.34, 1.1), (0, d / 2 - 0.17, 20.85), mat=plaster), "Building_Roof")
    move_col(create_box("CBDTower_ParapetW", (0.34, d, 1.1), (-w / 2 + 0.17, 0, 20.85), mat=plaster), "Building_Roof")
    move_col(create_box("CBDTower_ParapetE", (0.34, d, 1.1), (w / 2 - 0.17, 0, 20.85), mat=plaster), "Building_Roof")
    move_col(create_box("CBDTower_CrownBand", (w + 0.25, d + 0.25, 0.24), (0, 0, 21.36), mat=amber), "Building_Roof")
    move_col(create_box("CBDTower_Penthouse", (4.6, 3.6, 2.6), (-1.8, 1.0, 21.7), mat=plaster, bevel_width=0.03), "Building_Roof")
    move_col(create_box("CBDTower_Chiller", (2.6, 1.8, 1.25), (3.0, 1.2, 21.05), mat=steel, bevel_width=0.03), "Building_Roof")
    move_col(create_cylinder("CBDTower_Mast", 0.08, 4.5, 10, (-3.4, 1.8, 25.0), mat=steel), "Building_Roof")

    return save_and_export("buildings/bldg_cbd_tower.blend", "buildings/bldg_cbd_tower.glb")


def build_high_density_house():
    """Authentic Harare high-density house (Mbare / Highfield / Glen View / Budiriro / Kuwadzana / Mabvuku)."""
    reset_scene()
    wall = make_pbr_material(
        "HDHouse_OchrePlaster", "#DFC6A1", roughness=0.86,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_plaster_albedo.png"),
        uv_scale=(0.45, 0.45),
    )
    brick = make_pbr_material(
        "HDHouse_RedBrick", "#A95036", roughness=0.88,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_albedo.png"),
        uv_scale=(0.45, 0.45),
    )
    roof_mat = make_pbr_material("HDHouse_AsbestosRoof", "#697178", roughness=0.78, metallic=0.18)
    durawall = make_pbr_material("HDHouse_Durawall", "#B5AFA4", roughness=0.90)
    steel = make_pbr_material("HDHouse_GateSteel", "#25313E", roughness=0.45, metallic=0.68)
    door_mat = make_pbr_material("HDHouse_TimberDoor", "#6E4427", roughness=0.68)
    glass = make_pbr_material("HDHouse_Glass", "#1C324A", roughness=0.08, metallic=0.16)
    tank_green = make_pbr_material("HDHouse_JoJoTank", "#2A6B46", roughness=0.42)

    # Plinth & main house body (8.2m x 6.6m)
    move_col(create_box("HDHouse_Plinth", (8.5, 6.9, 0.34), (0, 0.4, 0.17), mat=brick), "Building_Structure")
    move_col(create_box("HDHouse_Walls", (8.2, 6.6, 2.85), (0, 0.4, 1.76), mat=wall, bevel_width=0.025, uv_scale=0.35), "Building_Structure")
    # Front brick stoep veranda + steel roof posts
    move_col(create_box("HDHouse_StoepFloor", (4.4, 1.55, 0.30), (-1.4, -3.55, 0.15), mat=brick), "Building_Details")
    for px in (-3.3, -1.4, 0.5):
        move_col(create_cylinder(f"HDHouse_VerandaPost_{px}", 0.055, 2.7, 8, (px, -4.18, 1.62), mat=steel), "Building_Details")

    # Pitched dual-slope corrugated roof meeting cleanly at ridge cap (zero gable poke-through)
    move_col(create_box("HDHouse_RoofSlopeF", (8.9, 4.9, 0.14), (0, -1.92, 3.60), rotation=(math.radians(16), 0, 0), mat=roof_mat), "Building_Roof")
    move_col(create_box("HDHouse_RoofSlopeB", (8.9, 4.6, 0.14), (0, 2.12, 3.64), rotation=(math.radians(-16), 0, 0), mat=roof_mat), "Building_Roof")
    move_col(create_box("HDHouse_RidgeCap", (8.98, 0.34, 0.18), (0, 0.16, 4.28), mat=roof_mat), "Building_Roof")
    # Lowered gable infill sits strictly beneath roof deck
    move_col(create_box("HDHouse_GableFill", (8.16, 4.2, 0.42), (0, 0.2, 3.24), mat=wall), "Building_Structure")

    # Recessed front timber door & burglar-barred windows
    move_col(create_box("HDHouse_FrontDoor", (0.96, 0.10, 2.10), (-1.4, -2.92, 1.38), mat=door_mat, bevel_width=0.015), "Building_Windows")
    move_col(create_recessed_window("HDHouse_WinF_R", 1.75, 1.15, (2.0, -2.92, 1.85), (0, 0, 0), steel, glass, brick, mullions=2), "Building_Windows")
    move_col(create_recessed_window("HDHouse_WinF_L", 1.35, 1.15, (-2.9, -2.92, 1.85), (0, 0, 0), steel, glass, brick, mullions=1), "Building_Windows")
    move_col(create_recessed_window("HDHouse_WinE", 1.45, 1.10, (4.12, 0.3, 1.85), (0, 0, math.pi / 2), steel, glass, brick, mullions=1), "Building_Windows")
    move_col(create_recessed_window("HDHouse_WinW", 1.45, 1.10, (-4.12, 0.3, 1.85), (0, 0, -math.pi / 2), steel, glass, brick, mullions=1), "Building_Windows")

    # Signature Zimbabwean green water tank on stand at side yard
    move_col(create_box("HDHouse_TankStand", (1.2, 1.2, 0.85), (4.95, 2.4, 0.42), mat=brick), "Building_Details")
    move_col(create_cylinder("HDHouse_WaterTank", 0.58, 1.35, 14, (4.95, 2.4, 1.52), mat=tank_green), "Building_Details")

    # Precast concrete durawall yard perimeter & sliding steel gate (12m x 11m stand)
    move_col(create_box("HDHouse_Durawall_L", (0.16, 10.6, 1.65), (-5.8, -0.1, 0.82), mat=durawall), "Site_Perimeter")
    move_col(create_box("HDHouse_Durawall_R", (0.16, 10.6, 1.65), (5.8, -0.1, 0.82), mat=durawall), "Site_Perimeter")
    move_col(create_box("HDHouse_Durawall_B", (11.76, 0.16, 1.65), (0, 5.15, 0.82), mat=durawall), "Site_Perimeter")
    move_col(create_box("HDHouse_Durawall_FL", (3.8, 0.18, 1.65), (-3.9, -5.35, 0.82), mat=durawall), "Site_Perimeter")
    move_col(create_box("HDHouse_Durawall_FR", (4.6, 0.18, 1.65), (3.5, -5.35, 0.82), mat=durawall), "Site_Perimeter")
    move_col(create_box("HDHouse_SteelGate", (3.1, 0.08, 1.55), (-0.4, -5.35, 0.80), mat=steel), "Site_Perimeter")

    return save_and_export("buildings/bldg_high_density_house.blend", "buildings/bldg_high_density_house.glb")


def build_suburban_villa():
    """Authentic Harare low-density suburban home (Avondale / Mount Pleasant / Borrowdale)."""
    reset_scene()
    stucco = make_pbr_material(
        "Villa_WarmIvory", "#EFE6D5", roughness=0.80,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_plaster_albedo.png"),
        uv_scale=(0.35, 0.35),
    )
    stone = make_pbr_material("Villa_GraniteStone", "#6B675E", roughness=0.86)
    tile_roof = make_pbr_material("Villa_TerracottaTile", "#9C462E", roughness=0.72)
    timber = make_pbr_material("Villa_TeakTimber", "#5C3A21", roughness=0.62)
    frame = make_pbr_material("Villa_WhiteFrame", "#F4F1EA", roughness=0.44)
    glass = make_pbr_material("Villa_Glass", "#1C3552", roughness=0.06, metallic=0.18)
    hedge = make_pbr_material("Villa_GardenHedge", "#366134", roughness=0.88)

    # L-shaped suburban residence with stone base
    move_col(create_box("Villa_BasePlinth", (12.4, 8.8, 0.42), (0, 0.5, 0.21), mat=stone), "Building_Structure")
    move_col(create_box("Villa_MainWing", (12.0, 8.4, 3.35), (0, 0.5, 2.08), mat=stucco, bevel_width=0.03), "Building_Structure")
    move_col(create_box("Villa_FrontWing", (5.2, 3.4, 3.35), (3.4, -4.6, 2.08), mat=stucco, bevel_width=0.03), "Building_Structure")

    # Hipped terracotta roof planes (main wing + front wing)
    move_col(create_box("Villa_RoofMainF", (13.0, 5.0, 0.16), (0, -1.5, 4.35), rotation=(math.radians(22), 0, 0), mat=tile_roof), "Building_Roof")
    move_col(create_box("Villa_RoofMainB", (13.0, 5.0, 0.16), (0, 2.5, 4.35), rotation=(math.radians(-22), 0, 0), mat=tile_roof), "Building_Roof")
    move_col(create_box("Villa_RoofWingL", (3.2, 4.2, 0.16), (2.1, -4.6, 4.18), rotation=(0, math.radians(-22), 0), mat=tile_roof), "Building_Roof")
    move_col(create_box("Villa_RoofWingR", (3.2, 4.2, 0.16), (4.7, -4.6, 4.18), rotation=(0, math.radians(22), 0), mat=tile_roof), "Building_Roof")
    move_col(create_box("Villa_RoofRidge", (12.6, 0.28, 0.18), (0, 0.5, 5.26), mat=tile_roof), "Building_Roof")
    move_col(create_box("Villa_Chimney", (0.75, 0.75, 2.2), (-3.8, 1.4, 5.15), mat=stone), "Building_Roof")

    # Shaded timber pergola veranda & bay windows
    for px in (-5.4, -2.6, 0.2):
        move_col(create_box(f"Villa_PergolaCol_{px}", (0.24, 0.24, 3.1), (px, -5.6, 1.92), mat=stucco), "Building_Details")
    move_col(create_box("Villa_PergolaBeam", (6.2, 0.22, 0.24), (-2.6, -5.6, 3.50), mat=timber), "Building_Details")
    for rx in (-5.2, -4.4, -3.6, -2.8, -2.0, -1.2, -0.4):
        move_col(create_box(f"Villa_PergolaRafter_{rx}", (0.10, 2.3, 0.14), (rx, -4.55, 3.64), mat=timber), "Building_Details")

    move_col(create_recessed_window("Villa_BayWinFront", 2.8, 1.65, (3.4, -6.32, 2.05), (0, 0, 0), frame, glass, stone, mullions=2), "Building_Windows")
    move_col(create_recessed_window("Villa_PatioDoors", 2.8, 2.35, (-2.6, -3.72, 1.65), (0, 0, 0), frame, glass, stone, mullions=2), "Building_Windows")
    move_col(create_recessed_window("Villa_SideWinE", 2.2, 1.55, (6.02, 0.6, 2.05), (0, 0, math.pi / 2), frame, glass, stone, mullions=2), "Building_Windows")
    move_col(create_recessed_window("Villa_SideWinW", 2.2, 1.55, (-6.02, 0.6, 2.05), (0, 0, -math.pi / 2), frame, glass, stone, mullions=2), "Building_Windows")

    # Front manicured garden hedge & stone wall
    move_col(create_box("Villa_FrontWallL", (5.4, 0.26, 1.4), (-4.2, -7.8, 0.70), mat=stone), "Site_Perimeter")
    move_col(create_box("Villa_FrontWallR", (4.4, 0.26, 1.4), (4.7, -7.8, 0.70), mat=stone), "Site_Perimeter")
    move_col(create_box("Villa_HedgeL", (5.0, 0.75, 1.55), (-4.2, -7.25, 0.78), mat=hedge, bevel_width=0.14), "Site_Perimeter")
    move_col(create_box("Villa_HedgeR", (4.0, 0.75, 1.55), (4.7, -7.25, 0.78), mat=hedge, bevel_width=0.14), "Site_Perimeter")

    return save_and_export("buildings/bldg_suburban_villa.blend", "buildings/bldg_suburban_villa.glb")


def build_southerton_warehouse():
    """Authentic Southerton Industrial factory / fleet depot warehouse with roller loading bays."""
    reset_scene()
    cladding = make_pbr_material("Warehouse_RibbedSteel", "#8D96A0", roughness=0.52, metallic=0.55)
    brick = make_pbr_material(
        "Warehouse_IndustrialBrick", "#9D4B34", roughness=0.86,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_albedo.png"),
        uv_scale=(0.35, 0.35),
    )
    roof = make_pbr_material("Warehouse_ZincRoof", "#5F6872", roughness=0.56, metallic=0.48)
    shutter = make_pbr_material("Warehouse_RollerShutter", "#3A4450", roughness=0.48, metallic=0.62)
    amber = make_pbr_material("Warehouse_SafetyAmber", "#D98A2B", roughness=0.45)
    concrete = make_pbr_material("Warehouse_ConcreteDock", "#787B7D", roughness=0.88)
    glass = make_pbr_material("Warehouse_Glass", "#21384F", roughness=0.08, metallic=0.20)

    # Main warehouse bay (15m W x 11m D x 6.4m H)
    move_col(create_box("Warehouse_ConcreteSlab", (15.6, 12.6, 0.35), (0, -0.5, 0.17), mat=concrete), "Building_Structure")
    move_col(create_box("Warehouse_BrickDado", (15.0, 11.0, 2.2), (0, 0, 1.45), mat=brick, uv_scale=0.30), "Building_Structure")
    move_col(create_box("Warehouse_SteelUpper", (15.1, 11.1, 4.2), (0, 0, 4.65), mat=cladding, bevel_width=0.02), "Building_Structure")
    move_col(create_box("Warehouse_SafetyBand", (15.22, 11.22, 0.28), (0, 0, 2.60), mat=amber), "Building_Details")

    # Pitched industrial roof + translucent ridge monitor
    move_col(create_box("Warehouse_RoofF", (15.8, 6.2, 0.14), (0, -2.9, 7.35), rotation=(math.radians(13), 0, 0), mat=roof), "Building_Roof")
    move_col(create_box("Warehouse_RoofB", (15.8, 6.2, 0.14), (0, 2.9, 7.35), rotation=(math.radians(-13), 0, 0), mat=roof), "Building_Roof")
    move_col(create_box("Warehouse_Monitor", (12.0, 1.4, 0.65), (0, 0, 8.22), mat=glass), "Building_Roof")
    move_col(create_box("Warehouse_MonitorCap", (12.4, 1.75, 0.12), (0, 0, 8.58), mat=roof), "Building_Roof")

    # Twin tall industrial roller-shutter loading bays + steel canopy
    for bx in (-3.8, 1.6):
        move_col(create_box(f"Warehouse_BayFrame_{bx}", (4.0, 0.24, 4.25), (bx, -5.56, 2.48), mat=amber), "Building_Details")
        move_col(create_box(f"Warehouse_Shutter_{bx}", (3.65, 0.12, 3.95), (bx, -5.54, 2.42), mat=shutter), "Building_Details")
        # Bollards protecting shutter doors
        for s in (-2.05, 2.05):
            move_col(create_cylinder(f"Warehouse_Bollard_{bx}_{s}", 0.09, 0.92, 10, (bx + s, -6.15, 0.78), mat=amber), "Building_Details")
    move_col(create_box("Warehouse_LoadingCanopy", (10.8, 2.2, 0.18), (-1.1, -6.65, 4.92), mat=roof), "Building_Roof")

    # Attached 1-story brick dispatch office wing on East side
    move_col(create_box("Warehouse_OfficeWing", (3.8, 4.8, 3.3), (5.6, -4.0, 1.98), mat=brick), "Building_Structure")
    move_col(create_box("Warehouse_OfficeRoof", (4.1, 5.2, 0.18), (5.6, -4.0, 3.70), mat=roof), "Building_Roof")
    move_col(create_recessed_window("Warehouse_OfficeWin", 2.2, 1.25, (5.6, -6.42, 2.15), (0, 0, 0), shutter, glass, concrete, mullions=2), "Building_Windows")
    move_col(create_ac_unit("Warehouse_AC", (7.68, -4.0, 2.2), (0, 0, math.pi / 2), cladding, shutter), "Building_Details")
    move_col(create_drainpipe("Warehouse_Pipe", -7.56, -5.4, 0.3, 6.7, shutter), "Building_Details")

    return save_and_export("buildings/bldg_southerton_warehouse.blend", "buildings/bldg_southerton_warehouse.glb")


def build_fuel_station():
    """Authentic Harare Petrol & Diesel Forecourt (canopy, twin pump islands, convenience mart & price pylon)."""
    reset_scene()
    canopy_white = make_pbr_material("Fuel_CanopyIvory", "#F1ECE0", roughness=0.38)
    canopy_amber = make_pbr_material("Fuel_TransportAmber", "#E59A28", roughness=0.34, emissive_hex="#E59A28", emissive_strength=0.18)
    canopy_green = make_pbr_material("Fuel_KombiGreen", "#266842", roughness=0.36)
    concrete = make_pbr_material("Fuel_ForecourtConcrete", "#7A7E82", roughness=0.86)
    steel = make_pbr_material("Fuel_ColumnSteel", "#2C3540", roughness=0.38, metallic=0.68)
    pump_body = make_pbr_material("Fuel_PumpRed", "#B83A28", roughness=0.32, metallic=0.18)
    pump_screen = make_pbr_material("Fuel_PumpLCD", "#13222F", roughness=0.12, emissive_hex="#7AD8A8", emissive_strength=0.55)
    light_panel = make_pbr_material("Fuel_CanopyLED", "#FFF8E6", roughness=0.15, emissive_hex="#FFF2CC", emissive_strength=1.40)
    glass = make_pbr_material("Fuel_MartGlass", "#1F3B57", roughness=0.06, metallic=0.18)

    # Raised forecourt apron slab
    move_col(create_box("Fuel_ForecourtPad", (18.0, 14.0, 0.14), (0, 0, 0.07), mat=concrete), "Building_Structure")

    # Tall cantilevered forecourt canopy (13.6m x 7.4m at Z = 4.9m — plenty of clearance for HiAce & trucks!)
    move_col(create_box("Fuel_CanopyRoof", (13.6, 7.4, 0.62), (0, -1.6, 5.15), mat=canopy_white, bevel_width=0.04), "Building_Roof")
    move_col(create_box("Fuel_CanopyFasciaAmber", (13.72, 7.52, 0.34), (0, -1.6, 5.26), mat=canopy_amber), "Building_Roof")
    move_col(create_box("Fuel_CanopyFasciaGreen", (13.74, 7.54, 0.16), (0, -1.6, 4.96), mat=canopy_green), "Building_Roof")
    # Under-canopy bright LED soffit panels
    for lx in (-4.0, 0.0, 4.0):
        move_col(create_box(f"Fuel_CanopyLED_{lx}", (2.2, 1.4, 0.06), (lx, -1.6, 4.82), mat=light_panel), "Building_Roof")

    # 4 Steel columns + twin pump islands with 4 detailed fuel dispensers
    for ix in (-3.4, 3.4):
        move_col(create_box(f"Fuel_Island_{ix}", (1.35, 5.2, 0.24), (ix, -1.6, 0.22), mat=concrete, bevel_width=0.03), "Building_Structure")
        for cy in (-3.6, 0.4):
            move_col(create_box(f"Fuel_Column_{ix}_{cy}", (0.42, 0.42, 4.65), (ix, cy, 2.55), mat=steel, bevel_width=0.02), "Building_Structure")
        for py in (-2.5, -0.7):
            move_col(create_box(f"Fuel_PumpBase_{ix}_{py}", (0.78, 0.56, 1.55), (ix, py, 1.10), mat=canopy_white, bevel_width=0.025), "Building_Details")
            move_col(create_box(f"Fuel_PumpTop_{ix}_{py}", (0.82, 0.60, 0.32), (ix, py, 1.98), mat=pump_body, bevel_width=0.02), "Building_Details")
            move_col(create_box(f"Fuel_PumpDisplay_{ix}_{py}", (0.64, 0.59, 0.34), (ix, py, 1.50), mat=pump_screen), "Building_Details")

    # Convenience Mart & Cashier building behind canopy
    move_col(create_box("Fuel_MartBody", (11.5, 4.6, 3.5), (0, 4.6, 1.88), mat=canopy_white, bevel_width=0.03), "Building_Structure")
    move_col(create_box("Fuel_MartFascia", (11.7, 4.8, 0.42), (0, 4.6, 3.72), mat=canopy_green), "Building_Roof")
    move_col(create_recessed_window("Fuel_MartWindowL", 3.2, 2.1, (-3.2, 2.28, 1.55), (0, 0, 0), steel, glass, concrete, mullions=2), "Building_Windows")
    move_col(create_recessed_window("Fuel_MartDoor", 2.0, 2.2, (0.0, 2.28, 1.48), (0, 0, 0), canopy_amber, glass, concrete, mullions=1), "Building_Windows")
    move_col(create_recessed_window("Fuel_MartWindowR", 3.2, 2.1, (3.2, 2.28, 1.55), (0, 0, 0), steel, glass, concrete, mullions=2), "Building_Windows")

    # Roadside Illuminated Price Totem Pylon
    move_col(create_box("Fuel_TotemBase", (1.45, 0.58, 5.4), (-7.8, -5.8, 2.75), mat=canopy_green, bevel_width=0.03), "Building_Details")
    move_col(create_box("Fuel_TotemHeader", (1.52, 0.62, 1.15), (-7.8, -5.8, 4.85), mat=canopy_amber, bevel_width=0.02), "Building_Details")
    move_col(create_box("Fuel_TotemPrices", (1.22, 0.62, 2.0), (-7.8, -5.8, 3.10), mat=pump_screen), "Building_Details")

    return save_and_export("buildings/bldg_fuel_station.blend", "buildings/bldg_fuel_station.glb")


def build_traffic_light():
    """Authentic Zimbabwean black-and-white striped traffic signal 'robot' with cantilevered mast arm."""
    reset_scene()
    black = make_pbr_material("Robot_BlackPole", "#191E24", roughness=0.45, metallic=0.50)
    white = make_pbr_material("Robot_WhiteStripe", "#F1EFE9", roughness=0.42)
    housing = make_pbr_material("Robot_HeadHousing", "#1F262E", roughness=0.48, metallic=0.35)
    red_l = make_pbr_material("Robot_RedLens", "#DC2626", roughness=0.14, emissive_hex="#EF4444", emissive_strength=1.5)
    amber_l = make_pbr_material("Robot_AmberLens", "#D97706", roughness=0.14, emissive_hex="#F59E0B", emissive_strength=0.45)
    green_l = make_pbr_material("Robot_GreenLens", "#16A34A", roughness=0.14, emissive_hex="#22C55E", emissive_strength=1.5)

    # Signature Southern African alternating black/white striped pole
    for i in range(8):
        m = black if i % 2 == 0 else white
        move_col(create_cylinder(f"Robot_PoleSeg_{i}", 0.085, 0.68, 12, (0, 0, 0.34 + i * 0.68), mat=m), "Prop_Structure")
    move_col(create_cylinder("Robot_BaseFlange", 0.18, 0.16, 12, (0, 0, 0.08), mat=black), "Prop_Structure")
    # Overhanging mast arm extending into carriageway (+X)
    move_col(create_cylinder("Robot_MastArm", 0.068, 3.2, 10, (1.55, 0, 5.25), rotation=(0, math.pi / 2, 0), mat=black), "Prop_Structure")

    # Primary vertical signal head on pole + overhead head on mast arm
    for tag, hx, hz in (("Side", 0.0, 3.45), ("Overhead", 2.75, 4.95)):
        move_col(create_box(f"Robot_Box_{tag}", (0.36, 0.30, 1.04), (hx, -0.14, hz), mat=housing, bevel_width=0.025), "Prop_Head")
        move_col(create_box(f"Robot_Backplate_{tag}", (0.50, 0.04, 1.18), (hx, -0.02, hz), mat=white), "Prop_Head")
        for lname, dz, lmat in (("Red", 0.30, red_l), ("Amber", 0.0, amber_l), ("Green", -0.30, green_l)):
            move_col(create_cylinder(f"Robot_Lens_{tag}_{lname}", 0.105, 0.06, 14, (hx, -0.29, hz + dz), rotation=(math.pi / 2, 0, 0), mat=lmat), "Prop_Lights")
            move_col(create_box(f"Robot_Visor_{tag}_{lname}", (0.24, 0.14, 0.04), (hx, -0.35, hz + dz + 0.10), mat=housing), "Prop_Head")

    return save_and_export("props/prop_traffic_light.blend", "props/prop_traffic_light.glb")


def build_zrp_checkpoint():
    """Authentic Harare ZRP / VID roadside compliance checkpoint (striped drums, cones, warning sign, tent)."""
    reset_scene()
    orange = make_pbr_material("ZRP_SafetyOrange", "#E05A1E", roughness=0.42)
    white = make_pbr_material("ZRP_ReflectWhite", "#F4F4F0", roughness=0.32, emissive_hex="#FFFFFF", emissive_strength=0.15)
    navy = make_pbr_material("ZRP_PoliceNavy", "#1A3254", roughness=0.62)
    steel = make_pbr_material("ZRP_Steel", "#4A525C", roughness=0.45, metallic=0.65)
    amber = make_pbr_material("ZRP_SignAmber", "#E9A13B", roughness=0.38)

    # 3 striped steel drums + 4 reflective traffic cones
    for i, dx in enumerate((-2.2, 0.0, 2.2)):
        move_col(create_cylinder(f"ZRP_DrumBot_{i}", 0.28, 0.30, 14, (dx, 0, 0.15), mat=orange), "Prop_Barrier")
        move_col(create_cylinder(f"ZRP_DrumMid_{i}", 0.285, 0.28, 14, (dx, 0, 0.44), mat=white), "Prop_Barrier")
        move_col(create_cylinder(f"ZRP_DrumTop_{i}", 0.28, 0.30, 14, (dx, 0, 0.73), mat=orange), "Prop_Barrier")
    # Cross bar between center drums
    move_col(create_box("ZRP_CrossPole", (4.5, 0.07, 0.09), (0, 0, 0.78), mat=white), "Prop_Barrier")
    # Roadside warning board ("POLICE CHECKPOINT")
    move_col(create_box("ZRP_SignFrame", (1.25, 0.08, 0.85), (-3.2, -0.4, 1.05), mat=navy, bevel_width=0.015), "Prop_Sign")
    move_col(create_box("ZRP_SignBorder", (1.12, 0.10, 0.72), (-3.2, -0.4, 1.05), mat=amber), "Prop_Sign")
    move_col(create_cylinder("ZRP_SignLegL", 0.028, 1.2, 8, (-3.6, -0.4, 0.58), mat=steel), "Prop_Sign")
    move_col(create_cylinder("ZRP_SignLegR", 0.028, 1.2, 8, (-2.8, -0.4, 0.58), mat=steel), "Prop_Sign")
    # Officer shade gazebo off to the shoulder
    for gx in (3.3, 5.5):
        for gy in (0.4, 2.4):
            move_col(create_cylinder(f"ZRP_TentPole_{gx}_{gy}", 0.032, 2.2, 8, (gx, gy, 1.1), mat=steel), "Prop_Shelter")
    move_col(create_box("ZRP_TentRoof", (2.5, 2.3, 0.18), (4.4, 1.4, 2.26), mat=navy, bevel_width=0.04), "Prop_Shelter")
    move_col(create_box("ZRP_TentValance", (2.54, 2.34, 0.16), (4.4, 1.4, 2.08), mat=amber), "Prop_Shelter")

    return save_and_export("props/prop_zrp_checkpoint.blend", "props/prop_zrp_checkpoint.glb")


def build_bus_stop_shelter():
    """Harare suburban kombi/bus pickup lay-by shelter with bench and amber route sign pole."""
    reset_scene()
    steel = make_pbr_material("BusStop_SteelCharcoal", "#2A323B", roughness=0.44, metallic=0.62)
    roof = make_pbr_material("BusStop_RoofGreen", "#276B45", roughness=0.50, metallic=0.32)
    amber = make_pbr_material("BusStop_SignAmber", "#E9A13B", roughness=0.38)
    wood = make_pbr_material("BusStop_BenchTimber", "#7D5230", roughness=0.72)
    concrete = make_pbr_material("BusStop_Pad", "#84878A", roughness=0.88)

    move_col(create_box("BusStop_ConcretePad", (4.6, 2.2, 0.12), (0, 0, 0.06), mat=concrete), "Prop_Structure")
    for px in (-1.9, 0.0, 1.9):
        move_col(create_cylinder(f"BusStop_Post_{px}", 0.055, 2.55, 10, (px, 0.72, 1.36), mat=steel), "Prop_Structure")
    move_col(create_box("BusStop_BackWall", (3.85, 0.08, 1.85), (0, 0.76, 1.28), mat=steel), "Prop_Structure")
    move_col(create_box("BusStop_BackBanner", (3.65, 0.10, 0.42), (0, 0.75, 2.05), mat=amber), "Prop_Details")
    move_col(create_box("BusStop_CanopyRoof", (4.4, 2.05, 0.12), (0, 0.0, 2.66), rotation=(math.radians(8), 0, 0), mat=roof), "Prop_Structure")
    # Slatted timber commuter bench
    move_col(create_box("BusStop_BenchSeat", (3.4, 0.46, 0.08), (0, 0.36, 0.52), mat=wood, bevel_width=0.015), "Prop_Details")
    for lx in (-1.4, 0.0, 1.4):
        move_col(create_box(f"BusStop_BenchLeg_{lx}", (0.08, 0.40, 0.46), (lx, 0.36, 0.28), mat=steel), "Prop_Details")
    # Route pickup sign pole on approach side
    move_col(create_cylinder("BusStop_SignPole", 0.04, 2.95, 10, (-2.65, -0.55, 1.48), mat=steel), "Prop_Details")
    move_col(create_box("BusStop_SignFlag", (0.58, 0.07, 0.62), (-2.65, -0.55, 2.62), mat=amber, bevel_width=0.015), "Prop_Details")

    return save_and_export("props/prop_bus_stop_shelter.blend", "props/prop_bus_stop_shelter.glb")


def main():
    build_cbd_tower()
    build_high_density_house()
    build_suburban_villa()
    build_southerton_warehouse()
    build_fuel_station()
    build_traffic_light()
    build_zrp_checkpoint()
    build_bus_stop_shelter()
    print("[OPEN_WORLD_HARARE_ASSETS_DONE] All 8 Blender 4.5 architectural & road assets exported cleanly.")


if __name__ == "__main__":
    main()
