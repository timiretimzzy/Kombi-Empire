"""
Three Distinct Contemporary Harare Commercial Buildings (Gate A Architectural Library):
1. Zambezi House (4-story Harare CBD modernist block: colonnade, recessed glass shopfronts,
   terracotta sun-breakers, framed recessed windows, balconies, rooftop water tank, HVAC, telecom mast, drainpipes)
2. Chinhoyi Hardware & Spares (2-story red-terracotta Zimbabwean brick retail building:
   corrugated-zinc cantilevered veranda awning with steel struts, roll-up shutter doors, upper balcony railings,
   stacked tyres/spares display, AC condensers, drainpipe, painted signboard)
3. Sunrise Bakery & Mobile-Money Corner (Ochre-plaster corner shop with African-green pitched corrugated roof,
   recessed bakery display window showing interior shelves, striped canvas veranda awning, stepped entry,
   side EcoCash/Airtime kiosk window with protective counter & grille, chimney vent, painted signboards)
"""
import os
import math
import bpy
from common_utils import (
    TEX_ROOT,
    reset_scene,
    make_pbr_material,
    create_box,
    create_cylinder,
    create_sign_board,
    create_recessed_window,
    create_ac_unit,
    create_drainpipe,
    save_and_export,
)


def build_zambezi_house():
    reset_scene()

    mat_plaster = make_pbr_material(
        "Zambezi_SandConcrete", "#E3D2B4", roughness=0.84,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_plaster_albedo.png"),
        uv_scale=(0.35, 0.35),
    )
    mat_terracotta = make_pbr_material("Zambezi_TerracottaTrim", "#B84A32", roughness=0.72)
    mat_plinth = make_pbr_material("Zambezi_GranitePlinth", "#4A4F5A", roughness=0.76)
    mat_frame = make_pbr_material("Zambezi_BronzeFrame", "#223044", roughness=0.40, metallic=0.62)
    mat_glass = make_pbr_material("Zambezi_Glass", "#1C3554", roughness=0.08, metallic=0.22)
    mat_shop_glass = make_pbr_material("Zambezi_ShopGlass", "#26476B", roughness=0.08, metallic=0.18)
    mat_roof = make_pbr_material("Zambezi_RoofBitumen", "#2C384A", roughness=0.90)
    mat_metal = make_pbr_material("Zambezi_GalvSteel", "#9AA5B2", roughness=0.38, metallic=0.75)
    mat_ochre = make_pbr_material("Zambezi_OchreAccent", "#D98A2B", roughness=0.52)
    mat_sign = make_pbr_material(
        "Zambezi_Sign", "#132036", roughness=0.40,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_zambezi_house.png"),
    )

    w, d, h = 11.2, 8.2, 13.6

    # Ground-floor colonnade recess & core (Z = 0 .. 3.4m)
    create_box("Zambezi_Plinth", (w + 0.3, d + 0.3, 0.28), location=(0, 0, 0.14), mat=mat_plinth)
    create_box("Zambezi_GroundCore", (w - 0.9, d - 0.9, 3.3), location=(0, 0, 1.85), mat=mat_plaster)

    # Colonnade concrete pillars along South (-Y) and East (+X) street frontages
    for px in (-5.2, -1.8, 1.8, 5.2):
        create_box(f"Col_S_{px}", (0.48, 0.48, 3.35), location=(px, -d / 2 + 0.24, 1.88), mat=mat_plinth, bevel_width=0.02)
        create_box(f"Col_N_{px}", (0.48, 0.48, 3.35), location=(px, d / 2 - 0.24, 1.88), mat=mat_plinth, bevel_width=0.02)

    # Ground-floor recessed glass shopfronts & double entry door (South -Y)
    create_recessed_window("Shop_S_L", 2.8, 2.35, (-3.4, -d / 2 + 0.46, 1.65), (0, 0, 0), mat_frame, mat_shop_glass, mat_plinth, mullions=2)
    create_recessed_window("Shop_S_R", 2.8, 2.35, (3.4, -d / 2 + 0.46, 1.65), (0, 0, 0), mat_frame, mat_shop_glass, mat_plinth, mullions=2)
    # Recessed double glazed entry doors in center
    create_recessed_window("Entry_Doors", 2.2, 2.45, (0.0, -d / 2 + 0.46, 1.55), (0, 0, 0), mat_ochre, mat_shop_glass, None, mullions=1)
    # Entry canopy overhang
    create_box("Entry_Canopy", (3.2, 1.15, 0.18), location=(0, -d / 2 - 0.35, 3.12), mat=mat_terracotta, bevel_width=0.02)

    # Upper 3-Story Tower Mass (Z = 3.4 .. 13.4m)
    create_box("Zambezi_UpperBody", (w, d, 10.0), location=(0, 0, 8.4), mat=mat_plaster, bevel_width=0.03, uv_scale=0.25)

    # Signature Harare Modernist Terracotta Horizontal Sun-Breakers (Brise-Soleil)
    for fz in (3.55, 6.75, 9.95, 13.15):
        create_box(f"SunBreaker_{fz:.1f}", (w + 0.65, d + 0.65, 0.22), location=(0, 0, fz), mat=mat_terracotta, bevel_width=0.02)

    # Recessed Framed Windows on 3 upper stories across all 4 facades
    story_zs = [5.15, 8.35, 11.55]
    for sz in story_zs:
        # South (-Y) & North (+Y) facades
        for wx in (-3.6, -1.2, 1.2, 3.6):
            create_recessed_window(
                f"Win_S_{sz:.0f}_{wx:.1f}", 1.75, 1.65,
                (wx, -d / 2 - 0.02, sz), (0, 0, 0),
                mat_frame, mat_glass, mat_plaster, mullions=1,
            )
            create_recessed_window(
                f"Win_N_{sz:.0f}_{wx:.1f}", 1.75, 1.65,
                (wx, d / 2 + 0.02, sz), (0, 0, math.pi),
                mat_frame, mat_glass, mat_plaster, mullions=1,
            )
        # East (+X) & West (-X) facades
        for wy in (-2.2, 0.0, 2.2):
            create_recessed_window(
                f"Win_E_{sz:.0f}_{wy:.1f}", 1.65, 1.65,
                (w / 2 + 0.02, wy, sz), (0, 0, math.pi / 2),
                mat_frame, mat_glass, mat_plaster, mullions=1,
            )
            create_recessed_window(
                f"Win_W_{sz:.0f}_{wy:.1f}", 1.65, 1.65,
                (-w / 2 - 0.02, wy, sz), (0, 0, -math.pi / 2),
                mat_frame, mat_glass, mat_plaster, mullions=1,
            )

    # Projecting Corner Balconies on 2nd & 3rd floors (South-East corner)
    for bz in (6.75, 9.95):
        create_box(f"Balc_Slab_{bz:.0f}", (3.2, 1.15, 0.18), location=(3.6, -d / 2 - 0.55, bz), mat=mat_plaster, bevel_width=0.02)
        create_box(f"Balc_RailFront_{bz:.0f}", (3.15, 0.06, 0.95), location=(3.6, -d / 2 - 1.08, bz + 0.52), mat=mat_frame)
        create_box(f"Balc_RailTop_{bz:.0f}", (3.22, 0.10, 0.06), location=(3.6, -d / 2 - 1.08, bz + 1.02), mat=mat_ochre)
        for rx in (2.05, 5.15):
            create_box(f"Balc_RailSide_{bz:.0f}_{rx:.1f}", (0.06, 1.10, 0.95), location=(rx, -d / 2 - 0.55, bz + 0.52), mat=mat_frame)

    # Exterior AC Condenser Units & Vertical Rainwater Drainpipes
    create_ac_unit("Zambezi_AC_1", (w / 2 + 0.18, -1.1, 4.7), (0, 0, math.pi / 2), mat_plaster, mat_frame)
    create_ac_unit("Zambezi_AC_2", (w / 2 + 0.18, 1.1, 7.9), (0, 0, math.pi / 2), mat_plaster, mat_frame)
    create_ac_unit("Zambezi_AC_3", (-w / 2 - 0.18, -1.1, 4.7), (0, 0, -math.pi / 2), mat_plaster, mat_frame)
    create_drainpipe("Zambezi_Pipe_SE", w / 2 + 0.07, -d / 2 + 0.2, 0.25, 13.4, mat_metal)
    create_drainpipe("Zambezi_Pipe_SW", -w / 2 - 0.07, -d / 2 + 0.2, 0.25, 13.4, mat_metal)

    # Rooftop Parapet, Bitumen Deck, Stairwell Penthouse, Elevated Water Tank & Telecom Mast
    create_box("Roof_Deck", (w - 0.4, d - 0.4, 0.25), location=(0, 0, 13.45), mat=mat_roof)
    # 4 Parapet walls
    create_box("Parapet_S", (w, 0.30, 0.92), location=(0, -d / 2 + 0.15, 13.86), mat=mat_plaster)
    create_box("Parapet_N", (w, 0.30, 0.92), location=(0, d / 2 - 0.15, 13.86), mat=mat_plaster)
    create_box("Parapet_W", (0.30, d, 0.92), location=(-w / 2 + 0.15, 0, 13.86), mat=mat_plaster)
    create_box("Parapet_E", (0.30, d, 0.92), location=(w / 2 - 0.15, 0, 13.86), mat=mat_plaster)

    # Rooftop Elevator Penthouse & HVAC Chiller
    create_box("Roof_Penthouse", (3.6, 3.0, 2.2), location=(-2.2, 1.2, 14.65), mat=mat_plaster, bevel_width=0.03)
    create_box("Roof_PenthouseCap", (3.85, 3.25, 0.18), location=(-2.2, 1.2, 15.80), mat=mat_terracotta)
    create_box("Roof_HVAC", (2.2, 1.4, 1.05), location=(2.4, 1.4, 14.1), mat=mat_metal, bevel_width=0.03)

    # Elevated Zimbabwean Rooftop Water Tank on Steel Frame
    for lx in (1.6, 2.8):
        for ly in (-2.0, -0.8):
            create_box(f"TankLeg_{lx}_{ly}", (0.10, 0.10, 1.2), location=(lx, ly, 14.1), mat=mat_frame)
    create_cylinder("Roof_WaterTank", radius=0.78, depth=1.55, segments=18, location=(2.2, -1.4, 15.45), mat=mat_metal)
    # Telecom Mast
    create_cylinder("Roof_Mast", radius=0.06, depth=3.6, segments=10, location=(-3.4, 1.8, 17.4), mat=mat_metal)
    create_box("Roof_MastDish", (0.38, 0.14, 0.52), location=(-3.4, 1.65, 18.6), mat=mat_ochre)

    # Bold Painted Harare Signboard above entrance
    create_sign_board(
        "Zambezi_MainSign",
        width=5.6,
        height=1.12,
        thickness=0.14,
        location=(0, -d / 2 - 0.14, 3.65),
        rotation=(0, 0, 0),
        sign_mat=mat_sign,
        frame_mat=mat_frame,
    )

    return save_and_export("buildings/bldg_zambezi_house.blend", "buildings/bldg_zambezi_house.glb")


def build_chinhoyi_hardware():
    reset_scene()

    mat_brick = make_pbr_material(
        "Chinhoyi_HarareBrick", "#B85035", roughness=0.86,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_albedo.png"),
        bump_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_bump.png"),
        bump_strength=0.35,
        uv_scale=(0.35, 0.35),
    )
    mat_plaster = make_pbr_material(
        "Chinhoyi_PlasterTrim", "#E1D0B2", roughness=0.84,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_plaster_albedo.png"),
    )
    mat_zinc = make_pbr_material(
        "Chinhoyi_CorrugatedZinc", "#9BA4AE", roughness=0.45, metallic=0.55,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_zinc_albedo.png"),
        bump_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_bump.png"),
        bump_strength=0.32,
        uv_scale=(0.5, 0.5),
    )
    mat_steel = make_pbr_material("Chinhoyi_SteelNavy", "#1F2E46", roughness=0.45, metallic=0.65)
    mat_shutter = make_pbr_material(
        "Chinhoyi_RollShutter", "#636E7B", roughness=0.48, metallic=0.60,
        bump_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_bump.png"),
        bump_strength=0.4,
    )
    mat_glass = make_pbr_material("Chinhoyi_Glass", "#1C3554", roughness=0.08, metallic=0.18)
    mat_rubber = make_pbr_material("Chinhoyi_DisplayTire", "#1A1D22", roughness=0.88)
    mat_ochre = make_pbr_material("Chinhoyi_Ochre", "#D98A2B", roughness=0.5)
    mat_sign = make_pbr_material(
        "Chinhoyi_Sign", "#8F3420", roughness=0.42,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_chinhoyi_hardware.png"),
    )

    w, d, h = 9.4, 7.2, 7.4

    # Plinth & Two-Story Terracotta Brick Body
    create_box("Chinhoyi_Plinth", (w + 0.28, d + 0.28, 0.30), location=(0, 0, 0.15), mat=mat_plaster)
    create_box("Chinhoyi_Body", (w, d, h), location=(0, 0, 0.30 + h / 2), mat=mat_brick, bevel_width=0.03, uv_scale=0.35)
    # Horizontal plaster stringcourse between ground & upper floor + top cornice
    create_box("Chinhoyi_BandMid", (w + 0.18, d + 0.18, 0.24), location=(0, 0, 3.85), mat=mat_plaster, bevel_width=0.02)
    create_box("Chinhoyi_Cornice", (w + 0.26, d + 0.26, 0.30), location=(0, 0, 7.75), mat=mat_plaster, bevel_width=0.02)

    # Pitched Corrugated Zinc Roof Behind Front Parapet Gable
    create_box("Chinhoyi_FrontGable", (w, 0.32, 1.05), location=(0, -d / 2 + 0.16, 8.35), mat=mat_brick)
    create_box("Chinhoyi_GableCap", (w + 0.18, 0.42, 0.14), location=(0, -d / 2 + 0.16, 8.92), mat=mat_plaster)
    create_box("Chinhoyi_RoofPitch", (w - 0.1, d - 0.3, 0.14), location=(0, 0.1, 8.15), rotation=(0.14, 0, 0), mat=mat_zinc)

    # Ground-Floor Industrial Roll-Up Security Shutters + Glazed Entry Door (South -Y)
    create_box("Shutter_Frame_L", (2.5, 0.18, 2.7), location=(-2.8, -d / 2 - 0.02, 1.65), mat=mat_steel)
    create_box("Shutter_Door_L", (2.3, 0.10, 2.55), location=(-2.8, -d / 2 + 0.02, 1.60), mat=mat_shutter)

    create_box("Shutter_Frame_R", (2.5, 0.18, 2.7), location=(2.8, -d / 2 - 0.02, 1.65), mat=mat_steel)
    create_box("Shutter_Door_R", (2.3, 0.10, 2.55), location=(2.8, -d / 2 + 0.02, 1.60), mat=mat_shutter)

    create_recessed_window("Chinhoyi_Entry", 1.85, 2.55, (0.0, -d / 2 - 0.01, 1.60), (0, 0, 0), mat_steel, mat_glass, None, mullions=1)

    # Deep Cantilevered Corrugated-Zinc Veranda Awning with Diagonal Steel Struts
    create_box("Veranda_Awning", (w + 0.4, 2.15, 0.10), location=(0, -d / 2 - 1.02, 3.35), rotation=(-0.18, 0, 0), mat=mat_zinc)
    create_box("Veranda_Fascia", (w + 0.44, 0.12, 0.28), location=(0, -d / 2 - 2.08, 3.16), mat=mat_steel)
    for sx in (-4.0, -1.35, 1.35, 4.0):
        create_cylinder(f"Awning_Post_{sx}", 0.055, 3.16, 10, location=(sx, -d / 2 - 1.96, 1.58), mat=mat_steel)

    # Stacked Kombi Spare Tyres displayed outside entrance (authentic Harare spares shop detail!)
    for i in range(4):
        create_cylinder(f"Display_TireA_{i}", 0.33, 0.22, 16, location=(-3.65, -d / 2 - 1.05, 0.12 + i * 0.22), mat=mat_rubber)
    for i in range(3):
        create_cylinder(f"Display_TireB_{i}", 0.30, 0.20, 16, location=(-2.95, -d / 2 - 1.15, 0.11 + i * 0.20), mat=mat_rubber)

    # Upper-Floor Recessed Balcony + Framed Windows + Steel Railing
    for wx in (-2.8, 0.0, 2.8):
        create_recessed_window(f"Chin_UpWin_{wx:.0f}", 1.75, 1.65, (wx, -d / 2 - 0.01, 5.75), (0, 0, 0), mat_steel, mat_glass, mat_plaster, mullions=1)
    # Side windows (East & West)
    for wy in (-1.4, 1.4):
        create_recessed_window(f"Chin_EWin_{wy:.0f}", 1.55, 1.55, (w / 2 + 0.01, wy, 5.75), (0, 0, math.pi / 2), mat_steel, mat_glass, mat_plaster, mullions=1)
        create_recessed_window(f"Chin_WWin_{wy:.0f}", 1.55, 1.55, (-w / 2 - 0.01, wy, 5.75), (0, 0, -math.pi / 2), mat_steel, mat_glass, mat_plaster, mullions=1)

    # Upper balcony ledge + railing across center
    create_box("Chin_Balc_Floor", (4.2, 0.95, 0.16), location=(0, -d / 2 - 0.48, 4.78), mat=mat_plaster)
    create_box("Chin_Balc_RailTop", (4.2, 0.08, 0.07), location=(0, -d / 2 - 0.92, 5.72), mat=mat_ochre)
    for rx in (-2.0, -1.0, 0.0, 1.0, 2.0):
        create_box(f"Chin_Balc_Post_{rx}", (0.05, 0.05, 0.90), location=(rx, -d / 2 - 0.92, 5.26), mat=mat_steel)

    # Exterior AC Condenser + Drainpipe + Bold Hardware Fascia Signboard
    create_ac_unit("Chin_AC", (w / 2 + 0.18, 0.0, 4.9), (0, 0, math.pi / 2), mat_plaster, mat_steel)
    create_drainpipe("Chin_Pipe", -w / 2 - 0.07, -d / 2 + 0.25, 0.25, 7.8, mat_zinc)

    create_sign_board(
        "Chinhoyi_MainSign",
        width=6.8,
        height=1.18,
        thickness=0.14,
        location=(0, -d / 2 - 2.15, 3.68),
        rotation=(0, 0, 0),
        sign_mat=mat_sign,
        frame_mat=mat_steel,
    )

    return save_and_export("buildings/bldg_chinhoyi_hardware.blend", "buildings/bldg_chinhoyi_hardware.glb")


def build_sunrise_bakery():
    reset_scene()

    mat_ochre_wall = make_pbr_material(
        "Bakery_OchrePlaster", "#DFB87A", roughness=0.85,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_ochre_plaster_albedo.png"),
        uv_scale=(0.38, 0.38),
    )
    mat_plaster = make_pbr_material(
        "Bakery_CreamTrim", "#F0E4CA", roughness=0.82,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_plaster_albedo.png"),
    )
    mat_green_roof = make_pbr_material(
        "Bakery_GreenCorrugated", "#2A634A", roughness=0.56, metallic=0.22,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_green_albedo.png"),
        bump_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_bump.png"),
        bump_strength=0.35,
        uv_scale=(0.45, 0.45),
    )
    mat_awning = make_pbr_material(
        "Bakery_StripedAwning", "#2D6A4F", roughness=0.82,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "awning_striped_albedo.png"),
        uv_scale=(1.6, 1.0),
    )
    mat_frame = make_pbr_material("Bakery_FrameDark", "#1F2E46", roughness=0.42, metallic=0.6)
    mat_glass = make_pbr_material("Bakery_DisplayGlass", "#264768", roughness=0.08, metallic=0.12, alpha=0.65)
    mat_wood = make_pbr_material("Bakery_CounterWood", "#8C5835", roughness=0.75)
    mat_bread = make_pbr_material("Bakery_BreadLoaf", "#C9853B", roughness=0.82)
    mat_kiosk_blue = make_pbr_material("Bakery_KioskAccent", "#184275", roughness=0.55)
    mat_metal = make_pbr_material("Bakery_Steel", "#9AA5B2", roughness=0.36, metallic=0.75)
    mat_sign_bakery = make_pbr_material(
        "Bakery_Sign", "#24573F", roughness=0.42,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_sunrise_bakery.png"),
    )
    mat_sign_kiosk = make_pbr_material(
        "Kiosk_Sign", "#163B6B", roughness=0.42,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_airtime_kiosk.png"),
    )

    w, d, h = 7.4, 6.4, 4.15

    # Stepped Concrete Veranda Base
    create_box("Bakery_Base", (w + 0.5, d + 0.5, 0.32), location=(0, 0, 0.16), mat=mat_plaster, bevel_width=0.02)
    create_box("Bakery_Step", (2.4, 0.55, 0.16), location=(1.4, -d / 2 - 0.45, 0.08), mat=mat_plaster)

    # Main Ochre-Plaster Corner Shop Body
    create_box("Bakery_Body", (w, d, h), location=(0, 0, 0.32 + h / 2), mat=mat_ochre_wall, bevel_width=0.03, uv_scale=0.35)
    # Terracotta/Cream corner pilasters & lower wainscot trim
    create_box("Bakery_LowerBand", (w + 0.08, d + 0.08, 0.88), location=(0, 0, 0.76), mat=mat_plaster)

    # Pitched African-Green Corrugated Iron Roof + Ridge Cap + Oven Exhaust Chimney
    create_box("Bakery_Roof_S", (w + 0.7, d * 0.58, 0.12), location=(0, -d * 0.25, 4.92), rotation=(-0.28, 0, 0), mat=mat_green_roof)
    create_box("Bakery_Roof_N", (w + 0.7, d * 0.58, 0.12), location=(0, d * 0.25, 4.92), rotation=(0.28, 0, 0), mat=mat_green_roof)
    create_box("Bakery_Ridge", (w + 0.78, 0.28, 0.16), location=(0, 0, 5.42), mat=mat_frame, bevel_width=0.02)
    # Gable triangles filled cleanly beneath the pitched roof eaves
    create_box("Bakery_GableFill", (w - 0.15, d * 0.44, 0.52), location=(0, 0, 4.46), mat=mat_ochre_wall)
    # Bakery Oven Exhaust Chimney
    create_cylinder("Bakery_Chimney", 0.18, 1.35, 12, location=(-2.1, 1.2, 5.55), mat=mat_metal)
    create_cylinder("Bakery_ChimneyCap", 0.28, 0.10, 12, location=(-2.1, 1.2, 6.26), mat=mat_frame)

    # Recessed Large Bakery Display Window (South -Y) with Visible Interior Bread Counter!
    create_recessed_window("Bakery_DispWin", 3.1, 1.85, (-1.2, -d / 2 - 0.01, 2.05), (0, 0, 0), mat_frame, mat_glass, mat_plaster, mullions=2)
    # Interior bread counter & loaves behind glass
    create_box("Bakery_IntCounter", (2.8, 0.65, 0.85), location=(-1.2, -d / 2 + 0.45, 1.25), mat=mat_wood)
    for lx in (-2.0, -1.45, -0.90, -0.35):
        create_box(f"BreadLoaf_{lx}", (0.34, 0.18, 0.14), location=(lx, -d / 2 + 0.35, 1.74), mat=mat_bread, bevel_width=0.04)

    # Bakery Entrance Door (South-East)
    create_recessed_window("Bakery_Door", 1.35, 2.35, (1.65, -d / 2 - 0.01, 1.50), (0, 0, 0), mat_wood, mat_glass, None, mullions=0)

    # Striped Canvas Veranda Awning Over Bakery Front
    create_box("Bakery_Awning", (w + 0.35, 1.65, 0.09), location=(0, -d / 2 - 0.82, 3.40), rotation=(-0.28, 0, 0), mat=mat_awning)
    create_box("Bakery_AwningValance", (w + 0.35, 0.06, 0.28), location=(0, -d / 2 - 1.60, 3.06), mat=mat_awning)

    # Side EcoCash / Mobile-Money & Airtime Walk-up Kiosk Window (East +X face!)
    create_box("Kiosk_TrimWall", (0.14, 2.8, 2.7), location=(w / 2 + 0.02, -0.3, 1.85), mat=mat_kiosk_blue)
    create_recessed_window("Kiosk_Window", 1.8, 1.25, (w / 2 + 0.06, -0.3, 2.05), (0, 0, math.pi / 2), mat_frame, mat_glass, mat_plaster, mullions=2)
    create_box("Kiosk_CounterShelf", (0.48, 2.05, 0.10), location=(w / 2 + 0.26, -0.3, 1.38), mat=mat_plaster, bevel_width=0.015)

    # AC Unit & Rainwater Downpipe
    create_ac_unit("Bakery_AC", (-w / 2 - 0.18, 0.8, 3.1), (0, 0, -math.pi / 2), mat_plaster, mat_frame)
    create_drainpipe("Bakery_Pipe", -w / 2 - 0.07, -d / 2 + 0.15, 0.25, 4.5, mat_metal)

    # Two Distinct Painted Harare Shopfront Signboards
    create_sign_board(
        "Bakery_MainSign",
        width=5.4,
        height=0.96,
        thickness=0.12,
        location=(0, -d / 2 - 0.12, 4.18),
        rotation=(0, 0, 0),
        sign_mat=mat_sign_bakery,
        frame_mat=mat_frame,
    )
    create_sign_board(
        "Kiosk_SideSign",
        width=2.6,
        height=0.62,
        thickness=0.10,
        location=(w / 2 + 0.12, -0.3, 3.55),
        rotation=(0, 0, math.pi / 2),
        sign_mat=mat_sign_kiosk,
        frame_mat=mat_frame,
    )

    return save_and_export("buildings/bldg_sunrise_bakery.blend", "buildings/bldg_sunrise_bakery.glb")


def build_all_buildings():
    stats = {}
    stats["bldg_zambezi_house"] = build_zambezi_house()
    stats["bldg_chinhoyi_hardware"] = build_chinhoyi_hardware()
    stats["bldg_sunrise_bakery"] = build_sunrise_bakery()
    return stats


if __name__ == "__main__":
    build_all_buildings()
