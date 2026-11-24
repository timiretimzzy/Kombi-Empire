"""
Landmark Asset: Harare Central Commuter Rank (Mbare–CBD Central Rank)
Modeled individually in Blender 4.5 with:
- Raised concrete passenger platform & safety-yellow bevel curb
- 8 steel H-beam columns on concrete plinth bases + overhead roof trusses
- Pitched corrugated terracotta canopy roof with rainwater gutters & downpipes
- Overhead navy/ochre fascia gantry & Harare bay signboards (BAY 1, BAY 2, BAY 3)
- Tubular steel passenger queue barriers
- Standalone terracotta brick & glass Rank Marshal Administration Office + AC unit
- Commuter slat benches, municipal waste bins, and adjoining vendor shelter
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


def build_harare_central_rank():
    reset_scene()

    mat_plaza = make_pbr_material(
        "Rank_ConcretePlaza", "#E2D5BC", roughness=0.88,
        albedo_tex=os.path.join(TEX_ROOT, "environment", "rank_plaza_albedo.png"),
        uv_scale=(0.5, 0.5),
    )
    mat_curb_yellow = make_pbr_material("Rank_SafetyYellow", "#EAB308", roughness=0.62)
    mat_steel = make_pbr_material("Rank_SteelNavy", "#1D2C44", roughness=0.42, metallic=0.68)
    mat_steel_light = make_pbr_material("Rank_Galvanized", "#8E9BA8", roughness=0.38, metallic=0.72)
    mat_roof = make_pbr_material(
        "Rank_CorrugatedTerracotta", "#B44931", roughness=0.58, metallic=0.22,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_terracotta_albedo.png"),
        bump_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_bump.png"),
        bump_strength=0.35,
        uv_scale=(0.45, 0.45),
    )
    mat_ochre = make_pbr_material("Rank_OchreAccent", "#D98A2B", roughness=0.48, metallic=0.15)
    mat_brick = make_pbr_material(
        "Rank_OfficeBrick", "#B85035", roughness=0.86,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_albedo.png"),
        bump_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_bump.png"),
        bump_strength=0.3,
        uv_scale=(0.45, 0.45),
    )
    mat_plaster = make_pbr_material(
        "Rank_OfficeConcrete", "#D9CBB0", roughness=0.85,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_plaster_albedo.png"),
    )
    mat_glass = make_pbr_material("Rank_WindowGlass", "#1C3552", roughness=0.1, metallic=0.15)
    mat_wood = make_pbr_material("Rank_BenchWood", "#7A4B2B", roughness=0.78)
    mat_bin = make_pbr_material("Rank_WasteBinGreen", "#2D6A4F", roughness=0.55, metallic=0.18)
    mat_led = make_pbr_material(
        "Rank_CanopyLED", "#FFF5D6", roughness=0.2,
        emissive_hex="#FFE7A3", emissive_strength=1.4,
    )
    mat_gantry_sign = make_pbr_material(
        "Rank_GantrySign", "#132036", roughness=0.42,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_rank_bays.png"),
    )
    mat_office_sign = make_pbr_material(
        "Rank_OfficeSign", "#132036", roughness=0.42,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_rank_office.png"),
    )

    # --- 1. Raised Concrete Passenger Platform Island (21.5m x 6.4m) ---
    # Note: In Blender, -Y is South (facing the kombi apron at +Z in Three.js!)
    create_box("Rank_PlatformDeck", (21.5, 6.2, 0.22), location=(0.0, 0.0, 0.11), mat=mat_plaza, bevel_width=0.03)
    # Painted safety-yellow loading kerb along the apron edge (-Y)
    create_box("Rank_SafetyCurb_South", (21.54, 0.28, 0.24), location=(0.0, -3.02, 0.12), mat=mat_curb_yellow, bevel_width=0.02)

    # --- 2. Steel H-Beam Canopy Columns on Chamfered Concrete Plinths ---
    # Main canopy covers X = -7.6 .. +10.2 (leaving X = -10.5 .. -7.8 for Rank Marshal Office)
    col_xs = [-6.8, -1.4, 4.0, 9.4]
    col_ys = [-2.15, 2.05]
    canopy_h = 4.35

    for cx in col_xs:
        for cy in col_ys:
            # Concrete plinth
            create_box(f"Plinth_{cx}_{cy}", (0.56, 0.56, 0.42), location=(cx, cy, 0.32), mat=mat_plaster, bevel_width=0.03)
            # H-beam steel column (flanges + web)
            create_box(f"Col_Web_{cx}_{cy}", (0.16, 0.06, canopy_h), location=(cx, cy, 0.52 + canopy_h / 2), mat=mat_steel)
            create_box(f"Col_FlangeA_{cx}_{cy}", (0.20, 0.04, canopy_h), location=(cx, cy - 0.08, 0.52 + canopy_h / 2), mat=mat_steel)
            create_box(f"Col_FlangeB_{cx}_{cy}", (0.20, 0.04, canopy_h), location=(cx, cy + 0.08, 0.52 + canopy_h / 2), mat=mat_steel)

        # Cross steel roof truss spanning north-south between paired columns
        create_box(f"Truss_Bot_{cx}", (0.14, 5.6, 0.16), location=(cx, -0.05, 4.68), mat=mat_steel)
        create_box(f"Truss_TopS_{cx}", (0.12, 3.0, 0.12), location=(cx, -1.45, 5.08), rotation=(-0.24, 0, 0), mat=mat_steel)
        create_box(f"Truss_TopN_{cx}", (0.12, 3.0, 0.12), location=(cx, 1.35, 5.08), rotation=(0.24, 0, 0), mat=mat_steel)
        # Central king post
        create_box(f"Truss_King_{cx}", (0.10, 0.10, 0.72), location=(cx, -0.05, 5.04), mat=mat_steel)

    # Longitudinal steel purlins running East-West across trusses
    for py, pz in [(-2.4, 4.78), (-1.2, 5.08), (0.0, 5.38), (1.2, 5.08), (2.4, 4.78)]:
        create_box(f"Purlin_{py}", (18.4, 0.10, 0.12), location=(1.3, py, pz), mat=mat_steel)

    # --- 3. Pitched Corrugated Terracotta Roof Planes + Ridge Cap + Gutters ---
    create_box(
        "Canopy_Roof_South",
        (19.0, 3.45, 0.10),
        location=(1.3, -1.62, 5.14),
        rotation=(-0.22, 0, 0),
        mat=mat_roof,
        uv_scale=0.35,
    )
    create_box(
        "Canopy_Roof_North",
        (19.0, 3.45, 0.10),
        location=(1.3, 1.52, 5.14),
        rotation=(0.22, 0, 0),
        mat=mat_roof,
        uv_scale=0.35,
    )
    create_box("Canopy_RidgeCap", (19.1, 0.34, 0.14), location=(1.3, -0.05, 5.52), mat=mat_steel, bevel_width=0.02)

    # Gutters & Corner Downpipes
    create_box("Gutter_South", (19.0, 0.16, 0.14), location=(1.3, -3.32, 4.72), mat=mat_steel_light)
    create_box("Gutter_North", (19.0, 0.16, 0.14), location=(1.3, 3.22, 4.72), mat=mat_steel_light)
    create_drainpipe("Rank_Pipe_W", -6.95, 2.22, 0.22, 4.72, mat_steel_light)
    create_drainpipe("Rank_Pipe_E", 9.55, 2.22, 0.22, 4.72, mat_steel_light)

    # --- 4. Overhead Fascia Beam + Crisp Harare Central Rank Gantry Signboard ---
    create_box("Canopy_Fascia_South", (19.0, 0.18, 0.62), location=(1.3, -3.20, 4.52), mat=mat_steel, bevel_width=0.02)
    create_box("Canopy_Fascia_Trim", (19.04, 0.20, 0.10), location=(1.3, -3.21, 4.24), mat=mat_ochre)

    create_sign_board(
        "Rank_MainGantrySign",
        width=11.6,
        height=1.18,
        thickness=0.14,
        location=(1.3, -3.32, 4.65),
        rotation=(0, 0, 0),
        sign_mat=mat_gantry_sign,
        frame_mat=mat_steel,
    )

    # Under-canopy warm LED lighting strips
    for lx in (-4.1, 1.3, 6.7):
        create_box(f"Canopy_LED_{lx}", (2.6, 0.18, 0.08), location=(lx, -0.05, 4.56), mat=mat_led)

    # --- 5. Tubular Steel Queue-Control Barriers (dividing Bay 1, Bay 2, Bay 3) ---
    bay_centers = [-4.2, 1.3, 6.8]
    for idx, bx in enumerate(bay_centers):
        # Overhead bay hanging marker bar
        create_box(f"BayMarker_{idx+1}", (1.6, 0.10, 0.36), location=(bx, -2.55, 3.92), mat=mat_ochre, bevel_width=0.02)
        # Steel crowd queue railings along each bay
        for side in (-1.65, 1.65):
            rx = bx + side
            for ry in (-2.4, -1.2, 0.0):
                create_cylinder(f"RailPost_{idx}_{side}_{ry}", 0.035, 1.02, 8, location=(rx, ry, 0.72), mat=mat_steel_light)
            create_cylinder(f"RailTop_{idx}_{side}", 0.035, 2.5, 8, location=(rx, -1.2, 1.20), rotation=(math.pi / 2, 0, 0), mat=mat_ochre)
            create_cylinder(f"RailMid_{idx}_{side}", 0.028, 2.5, 8, location=(rx, -1.2, 0.78), rotation=(math.pi / 2, 0, 0), mat=mat_steel_light)

    # --- 6. Commuter Benches & Municipal Waste Bins along Platform ---
    for bx in (-4.2, 1.3, 6.8):
        # Wooden-slat bench
        create_box(f"Bench_Seat_{bx}", (2.1, 0.52, 0.07), location=(bx, 1.25, 0.68), mat=mat_wood, bevel_width=0.015)
        create_box(f"Bench_Back_{bx}", (2.1, 0.07, 0.44), location=(bx, 1.48, 0.96), rotation=(0.15, 0, 0), mat=mat_wood, bevel_width=0.015)
        for leg_x in (bx - 0.85, bx + 0.85):
            create_box(f"Bench_Leg_{bx}_{leg_x}", (0.08, 0.46, 0.46), location=(leg_x, 1.25, 0.45), mat=mat_steel)

    for wx in (-6.0, -0.5, 4.9, 9.8):
        create_cylinder(f"WasteBin_{wx}", 0.24, 0.78, 12, location=(wx, -2.55, 0.61), mat=mat_bin)
        create_cylinder(f"WasteBinLid_{wx}", 0.27, 0.12, 12, location=(wx, -2.55, 1.04), mat=mat_steel)

    # --- 7. Standalone Brick & Glass Rank Marshal Administration Office (West End X = -9.1) ---
    ox, oy = -9.1, 0.4
    # Main brick walls
    create_box("RankOffice_Body", (3.2, 3.6, 3.05), location=(ox, oy, 0.22 + 1.525), mat=mat_brick, bevel_width=0.02, uv_scale=0.45)
    # Concrete plinth base band
    create_box("RankOffice_Base", (3.32, 3.72, 0.35), location=(ox, oy, 0.39), mat=mat_plaster)
    # Cantilevered modernist concrete roof slab with parapet
    create_box("RankOffice_RoofSlab", (3.85, 4.35, 0.28), location=(ox, oy - 0.15, 3.38), mat=mat_plaster, bevel_width=0.03)
    create_box("RankOffice_RoofTrim", (3.88, 4.38, 0.09), location=(ox, oy - 0.15, 3.53), mat=mat_ochre)

    # Recessed Dispatch Window (facing South -Y) + Ticket/Fee Counter Shelf
    create_recessed_window(
        "RankOffice_DispatchWin",
        width=1.85,
        height=1.15,
        location=(ox, oy - 1.80, 1.85),
        rotation=(0, 0, 0),
        frame_mat=mat_steel,
        glass_mat=mat_glass,
        sill_mat=mat_plaster,
        mullions=2,
    )
    create_box("RankOffice_Counter", (2.05, 0.44, 0.09), location=(ox, oy - 2.0, 1.24), mat=mat_plaster, bevel_width=0.015)

    # Side Steel Security Door (facing East +X toward platforms)
    create_box("RankOffice_DoorFrame", (0.14, 1.06, 2.18), location=(ox + 1.60, oy - 0.4, 1.32), mat=mat_steel)
    create_box("RankOffice_DoorLeaf", (0.08, 0.92, 2.08), location=(ox + 1.61, oy - 0.4, 1.28), mat=mat_ochre, bevel_width=0.015)

    # Rank Office Signboard & Exterior AC Unit
    create_sign_board(
        "RankOffice_Sign",
        width=2.6,
        height=0.62,
        thickness=0.10,
        location=(ox - 0.32, oy - 2.34, 3.16),
        rotation=(0, 0, 0),
        sign_mat=mat_office_sign,
        frame_mat=mat_steel,
    )
    create_ac_unit("RankOffice_AC", location=(ox - 1.75, oy + 0.3, 2.45), rotation=(0, 0, -math.pi / 2), body_mat=mat_plaster, dark_mat=mat_steel)

    return save_and_export(
        "rank/harare_central_rank.blend",
        "rank/harare_central_rank.glb",
        export_animations=False,
    )


if __name__ == "__main__":
    build_harare_central_rank()
