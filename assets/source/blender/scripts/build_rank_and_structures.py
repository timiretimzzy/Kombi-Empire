"""
KE-D1 Rank Level 1/2/3 Modular Assets, Construction Site, Buildable Structures,
and Visual-Polish Upgrades (Natural Multi-Cluster Jacaranda + Single-Draw-Call Vertex-Colored Rigged Commuter).
"""
import os
import math
import random
import bpy
import bmesh
from mathutils import Vector, Euler
from common_utils import (
    TEX_ROOT,
    reset_scene,
    make_pbr_material,
    create_box,
    create_cylinder,
    create_tapered_cylinder,
    create_sign_board,
    create_recessed_window,
    create_ac_unit,
    create_drainpipe,
    assign_material,
    save_and_export,
)


# =============================================================================
# 1. CENTRAL KOMBI RANK — 3-LEVEL MODULAR PROGRESSION (L1 -> L2 -> L3!)
# =============================================================================
def build_rank_level1_basic():
    """Level 1: Starter Informal Harare Loading Rank — open concrete loading strip, basic timber shade & modest marshal hut."""
    reset_scene()
    mat_plaza = make_pbr_material(
        "RankL1_Concrete", "#DED0B6", roughness=0.90,
        albedo_tex=os.path.join(TEX_ROOT, "environment", "rank_plaza_albedo.png"),
        uv_scale=(0.5, 0.5),
    )
    mat_curb = make_pbr_material("RankL1_YellowCurb", "#EAB308", roughness=0.65)
    mat_brick = make_pbr_material(
        "RankL1_Brick", "#B85035", roughness=0.88,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_albedo.png"),
    )
    mat_zinc = make_pbr_material(
        "RankL1_Zinc", "#9BA4AE", roughness=0.52, metallic=0.45,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_zinc_albedo.png"),
    )
    mat_wood = make_pbr_material("RankL1_Wood", "#7A4B2B", roughness=0.85)
    mat_steel = make_pbr_material("RankL1_Steel", "#223044", roughness=0.48, metallic=0.62)
    mat_glass = make_pbr_material("RankL1_Glass", "#1D3552", roughness=0.10, metallic=0.15)
    mat_sign = make_pbr_material(
        "RankL1_OfficeSign", "#132036", roughness=0.42,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_rank_office.png"),
    )

    # Raised concrete loading strip & yellow edge curb
    create_box("L1_Platform", (21.6, 6.2, 0.22), (0, 0, 0.11), mat=mat_plaza, bevel_width=0.03)
    create_box("L1_Curb", (21.64, 0.26, 0.24), (0, -3.02, 0.12), mat=mat_curb, bevel_width=0.02)

    # Modest starter wooden shade shelter covering ONLY Bay 1 (so upgrading to L2/L3 looks dramatic!)
    for px in (-5.6, -2.6):
        create_box(f"L1_PostF_{px}", (0.12, 0.12, 2.75), (px, -1.6, 1.58), mat=mat_wood)
        create_box(f"L1_PostB_{px}", (0.12, 0.12, 2.45), (px, 0.6, 1.43), mat=mat_wood)
    create_box("L1_SmallRoof", (3.6, 2.7, 0.08), (-4.1, -0.5, 2.86), (-0.14, 0, 0), mat=mat_zinc)
    create_box("L1_Bench", (2.2, 0.48, 0.08), (-4.1, 0.35, 0.66), mat=mat_wood)

    # Simple painted bay marker poles for Bays 1, 2, 3
    for idx, bx in enumerate([-4.2, 1.3, 6.8]):
        create_cylinder(f"L1_BayPole_{idx}", 0.04, 2.2, 8, (bx, -2.55, 1.32), mat=mat_steel)
        create_box(f"L1_BayTag_{idx}", (0.85, 0.08, 0.34), (bx, -2.55, 2.35), mat=mat_curb, bevel_width=0.015)

    # Compact Starter Brick Marshal Hut (placed cleanly West at X = -9.6 so L2/L3 canopies never clip its sign!)
    ox, oy = -9.55, 0.35
    create_box("L1_HutBody", (2.8, 3.2, 2.85), (ox, oy, 1.64), mat=mat_brick, bevel_width=0.02)
    create_box("L1_HutRoof", (3.3, 3.7, 0.18), (ox, oy - 0.1, 3.16), (-0.08, 0, 0), mat=mat_zinc)
    create_recessed_window("L1_HutWin", 1.55, 1.05, (ox, oy - 1.60, 1.75), (0, 0, 0), mat_steel, mat_glass, mat_plaza, mullions=1)
    create_sign_board("L1_HutSign", 2.3, 0.56, 0.09, (ox, oy - 1.98, 3.12), (0, 0, 0), mat_sign, mat_steel)

    return save_and_export("rank/rank_lvl1_basic.blend", "rank/rank_lvl1_basic.glb")


def build_rank_level3_terminal():
    """
    Level 3: Major Harare Transport Terminal (inspired by Reference Photo 5!):
    Architectural white curved-bay terminal wings, steel tension struts, modern two-story dark-cladding
    & glass Terminal Administration Building, security entry gatehouse, LED floodlight masts,
    commercial commuter kiosks, and landscaped waiting plaza!
    """
    reset_scene()
    mat_plaza = make_pbr_material(
        "Term_Plaza", "#EAE0CC", roughness=0.82,
        albedo_tex=os.path.join(TEX_ROOT, "environment", "rank_plaza_albedo.png"),
        uv_scale=(0.5, 0.5),
    )
    mat_white_canopy = make_pbr_material("Term_WhiteCanopy", "#F4F6F9", roughness=0.36, metallic=0.14)
    mat_navy = make_pbr_material("Term_DarkCladding", "#182436", roughness=0.45, metallic=0.42)
    mat_steel = make_pbr_material("Term_Steel", "#8896A6", roughness=0.32, metallic=0.78)
    mat_ochre = make_pbr_material("Term_OchreGold", "#D98A2B", roughness=0.42, metallic=0.22)
    mat_green = make_pbr_material("Term_PlanterGreen", "#2D6A4F", roughness=0.80)
    mat_glass = make_pbr_material("Term_Glass", "#224468", roughness=0.06, metallic=0.22)
    mat_led = make_pbr_material("Term_LED", "#FFF8DF", roughness=0.15, emissive_hex="#FFE8A6", emissive_strength=1.8)
    mat_wood = make_pbr_material("Term_BenchWood", "#8C5835", roughness=0.76)
    mat_gantry = make_pbr_material(
        "Term_GantrySign", "#132036", roughness=0.38,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_rank_bays.png"),
    )
    mat_kiosk_sign = make_pbr_material(
        "Term_KioskSign", "#163B6B", roughness=0.38,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_airtime_kiosk.png"),
    )

    # Expanded Terminal Concourse Deck (23.6m x 7.2m)
    create_box("Term_Deck", (23.6, 7.2, 0.26), (0.0, 0.1, 0.13), mat=mat_plaza, bevel_width=0.03)
    create_box("Term_YellowSafety", (23.64, 0.28, 0.28), (0.0, -3.40, 0.14), mat=mat_ochre, bevel_width=0.02)

    # Sculpted Modern Architectural White Tensile Canopy Bays (5 vaulted bay segments like Photo 5!)
    bay_xs = [-6.0, -2.5, 1.0, 4.5, 8.0]
    for idx, bx in enumerate(bay_xs):
        # Twin V-shaped angled steel support columns per bay
        create_cylinder(f"Term_ColA_{idx}", 0.14, 4.9, 12, (bx, -1.3, 2.55), (-0.12, 0, 0), mat=mat_steel)
        create_cylinder(f"Term_ColB_{idx}", 0.14, 4.9, 12, (bx, 1.5, 2.55), (0.12, 0, 0), mat=mat_steel)
        # Diagonal overhead tension struts rising above canopy (Photo 5 signature!)
        create_cylinder(f"Term_Mast_{idx}", 0.08, 1.45, 10, (bx, 0.1, 5.75), mat=mat_steel)
        create_cylinder(f"Term_StayF_{idx}", 0.035, 3.1, 8, (bx, -1.4, 5.75), (1.18, 0, 0), mat=mat_steel)
        create_cylinder(f"Term_StayB_{idx}", 0.035, 3.1, 8, (bx, 1.6, 5.75), (-1.18, 0, 0), mat=mat_steel)
        # Vaulted white canopy wing shell
        create_box(f"Term_WingS_{idx}", (3.42, 3.4, 0.14), (bx, -1.65, 5.05), (-0.12, 0, 0), mat=mat_white_canopy, bevel_width=0.03)
        create_box(f"Term_WingN_{idx}", (3.42, 3.4, 0.14), (bx, 1.75, 5.05), (0.12, 0, 0), mat=mat_white_canopy, bevel_width=0.03)
        create_box(f"Term_LED_{idx}", (2.4, 0.18, 0.08), (bx, 0.05, 4.85), mat=mat_led)

    # Sleek Continuous Midnight-Navy & Gold Terminal Fascia + Illuminated Gantry Board
    create_box("Term_Fascia", (18.2, 0.22, 0.62), (1.0, -3.32, 4.86), mat=mat_navy, bevel_width=0.02)
    create_box("Term_FasciaGold", (18.24, 0.24, 0.10), (1.0, -3.33, 4.54), mat=mat_ochre)
    create_sign_board("Term_MainBoard", 12.2, 1.24, 0.15, (1.0, -3.45, 5.02), (0, 0, 0), mat_gantry, mat_navy)

    # Queue Barriers, Executive Benches & Planters
    for bx in (-4.2, 1.3, 6.8):
        create_box(f"Term_Bench_{bx}", (2.3, 0.56, 0.10), (bx, 1.55, 0.72), mat=mat_wood, bevel_width=0.02)
        create_box(f"Term_BenchBack_{bx}", (2.3, 0.08, 0.44), (bx, 1.80, 0.98), (0.14, 0, 0), mat=mat_wood)
        for side in (-1.6, 1.6):
            create_cylinder(f"Term_Rail_{bx}_{side}", 0.035, 2.6, 8, (bx + side, -1.3, 1.15), (math.pi / 2, 0, 0), mat=mat_ochre)
            for ry in (-2.5, -1.3, -0.1):
                create_cylinder(f"Term_Post_{bx}_{side}_{ry}", 0.035, 1.0, 8, (bx + side, ry, 0.72), mat=mat_steel)

    # Modern Two-Story Dark-Cladding Terminal Administration Building (West Wing X = -9.8, Photo 5!)
    ox, oy = -9.7, 0.45
    create_box("Term_AdminBody", (4.2, 5.2, 5.6), (ox, oy, 3.06), mat=mat_navy, bevel_width=0.04)
    create_box("Term_AdminCrown", (4.45, 5.45, 0.24), (ox, oy, 5.92), mat=mat_white_canopy, bevel_width=0.03)
    create_box("Term_AdminBand", (4.35, 5.35, 0.16), (ox, oy, 3.25), mat=mat_ochre)
    create_recessed_window("Term_AdminGlass1", 2.8, 1.9, (ox, oy - 2.60, 1.65), (0, 0, 0), mat_steel, mat_glass, mat_white_canopy, mullions=2)
    create_recessed_window("Term_AdminGlass2", 2.8, 1.6, (ox, oy - 2.60, 4.45), (0, 0, 0), mat_steel, mat_glass, mat_white_canopy, mullions=2)
    create_ac_unit("Term_AdminAC", (ox - 2.22, oy, 3.6), (0, 0, -math.pi / 2), mat_white_canopy, mat_navy)

    # Commercial Commuter Kiosk (East End X = +10.4) + Landscaped Planter Box
    kx, ky = 10.35, 0.55
    create_box("Term_Kiosk", (2.4, 3.2, 2.85), (kx, ky, 1.68), mat=mat_white_canopy, bevel_width=0.03)
    create_box("Term_KioskRoof", (2.75, 3.55, 0.22), (kx, ky, 3.20), mat=mat_navy)
    create_recessed_window("Term_KioskWin", 1.7, 1.15, (kx, ky - 1.60, 1.85), (0, 0, 0), mat_navy, mat_glass, mat_ochre, mullions=1)
    create_sign_board("Term_KioskSign", 2.1, 0.52, 0.08, (kx, ky - 1.82, 3.16), (0, 0, 0), mat_kiosk_sign, mat_navy)

    # Terminal Floodlight Tower Mast + Landscaped Planter
    create_box("Term_Planter", (2.4, 1.1, 0.52), (10.35, -2.35, 0.50), mat=mat_navy, bevel_width=0.02)
    create_box("Term_Shrubs", (2.1, 0.85, 0.35), (10.35, -2.35, 0.88), mat=mat_green, bevel_width=0.10)
    create_tapered_cylinder("Term_FloodMast", 0.14, 0.07, 8.2, 10, (11.1, -2.8, 4.25), mat=mat_steel)
    create_box("Term_FloodHead", (0.85, 0.22, 0.26), (11.1, -2.8, 8.38), mat=mat_led)

    return save_and_export("rank/rank_lvl3_terminal.blend", "rank/rank_lvl3_terminal.glb")


# =============================================================================
# 2. CONSTRUCTION SITE & 6 BUILDABLE 3D STRUCTURES (World Construction System!)
# =============================================================================
def build_construction_site():
    """Visible 3D Under-Construction Site: concrete pad, steel scaffolding, orange safety barriers, cones, stacked bricks."""
    reset_scene()
    mat_pad = make_pbr_material("CS_Concrete", "#BFB49F", roughness=0.92)
    mat_scaff = make_pbr_material("CS_Steel", "#6E7B8B", roughness=0.45, metallic=0.72)
    mat_orange = make_pbr_material("CS_SafetyOrange", "#E8641C", roughness=0.52)
    mat_white = make_pbr_material("CS_White", "#F5F2EB", roughness=0.65)
    mat_wood = make_pbr_material("CS_Planks", "#A87846", roughness=0.86)
    mat_brick = make_pbr_material("CS_Bricks", "#B84A32", roughness=0.88)

    # Concrete foundation pad (3.6m x 3.6m normalized unit scaled cleanly per structure footprint in Three.js!)
    create_box("CS_Slab", (3.6, 3.6, 0.16), (0, 0, 0.08), mat=mat_pad, bevel_width=0.02)

    # Tubular Steel Scaffolding Frame
    for sx in (-1.2, 1.2):
        for sy in (-1.2, 1.2):
            create_cylinder(f"CS_Post_{sx}_{sy}", 0.04, 2.8, 8, (sx, sy, 1.50), mat=mat_scaff)
    for sz in (1.2, 2.4):
        create_cylinder(f"CS_BarF_{sz}", 0.032, 2.4, 8, (0, -1.2, sz), (0, math.pi / 2, 0), mat=mat_scaff)
        create_cylinder(f"CS_BarB_{sz}", 0.032, 2.4, 8, (0, 1.2, sz), (0, math.pi / 2, 0), mat=mat_scaff)
        create_cylinder(f"CS_BarL_{sz}", 0.032, 2.4, 8, (-1.2, 0, sz), (math.pi / 2, 0, 0), mat=mat_scaff)
        create_cylinder(f"CS_BarR_{sz}", 0.032, 2.4, 8, (1.2, 0, sz), (math.pi / 2, 0, 0), mat=mat_scaff)
    # Scaffolding wooden work planks
    create_box("CS_Plank1", (2.5, 0.65, 0.06), (0, -0.75, 1.25), mat=mat_wood)
    create_box("CS_Plank2", (2.5, 0.65, 0.06), (0, 0.75, 2.45), mat=mat_wood)

    # Stacked Harare bricks & timber materials pallet
    create_box("CS_BrickStack", (0.95, 0.75, 0.65), (-0.55, 0.15, 0.48), mat=mat_brick, bevel_width=0.02)
    create_box("CS_TimberStack", (1.15, 0.55, 0.40), (0.65, 0.25, 0.36), mat=mat_wood)

    # Orange-and-White Safety Barricades & Traffic Cones at corners
    for sy in (-1.75, 1.75):
        create_box(f"CS_Barrier_{sy}", (2.4, 0.10, 0.22), (0, sy, 0.85), mat=mat_orange)
        create_box(f"CS_BarStripe_{sy}", (0.8, 0.11, 0.22), (0, sy, 0.85), mat=mat_white)
    for cx, cy in [(-1.65, -1.65), (1.65, -1.65), (-1.65, 1.65), (1.65, 1.65)]:
        create_tapered_cylinder(f"CS_Cone_{cx}_{cy}", 0.16, 0.04, 0.52, 8, (cx, cy, 0.42), mat=mat_orange)

    return save_and_export("structures/construction_site.blend", "structures/construction_site.glb")


def build_struct_workshop():
    """Kombi Maintenance Workshop (2x2 tiles = 7.4m x 7.2m): Service bay with hydraulic lift posts, open roller shutter, tyres & oil drums."""
    reset_scene()
    mat_brick = make_pbr_material(
        "WS_Brick", "#B44E34", roughness=0.86,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_brick_albedo.png"),
    )
    mat_zinc = make_pbr_material(
        "WS_ZincRoof", "#94A0AD", roughness=0.45, metallic=0.55,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_zinc_albedo.png"),
    )
    mat_steel = make_pbr_material("WS_Steel", "#1E2D44", roughness=0.44, metallic=0.68)
    mat_ochre = make_pbr_material("WS_Ochre", "#D98A2B", roughness=0.48)
    mat_red = make_pbr_material("WS_ToolRed", "#C8372D", roughness=0.42, metallic=0.35)
    mat_rubber = make_pbr_material("WS_Tire", "#181B20", roughness=0.88)
    mat_concrete = make_pbr_material("WS_Floor", "#C8BEA8", roughness=0.88)
    mat_sign = make_pbr_material(
        "WS_Sign", "#8F3420", roughness=0.40,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_chinhoyi_hardware.png"),
    )

    create_box("WS_Slab", (7.4, 7.2, 0.22), (0, 0, 0.11), mat=mat_concrete)
    # 3 enclosing brick walls (Back + Left + Right) leaving open front service bay!
    create_box("WS_WallBack", (7.2, 0.35, 4.4), (0, 3.3, 2.40), mat=mat_brick)
    create_box("WS_WallL", (0.35, 6.8, 4.4), (-3.45, 0.0, 2.40), mat=mat_brick)
    create_box("WS_WallR", (0.35, 6.8, 4.4), (3.45, 0.0, 2.40), mat=mat_brick)
    # Front fascia header & partially raised corrugated shutter
    create_box("WS_FrontHeader", (7.2, 0.35, 1.15), (0, -3.25, 4.02), mat=mat_steel)
    create_box("WS_ShutterTop", (5.8, 0.12, 0.65), (0, -3.22, 3.35), mat=mat_zinc)
    # Pitched industrial corrugated roof
    create_box("WS_Roof", (7.8, 7.8, 0.14), (0, 0.0, 4.78), (0.10, 0, 0), mat=mat_zinc)

    # Interior 2-Post Hydraulic Vehicle Lift + Red Mechanic Tool Cabinet + Oil Drums + Spare Tyres!
    for lx in (-1.45, 1.45):
        create_box(f"WS_LiftPost_{lx}", (0.24, 0.24, 3.3), (lx, 0.2, 1.85), mat=mat_ochre)
        create_box(f"WS_LiftArm_{lx}", (0.95, 0.14, 0.12), (lx + (-0.45 if lx > 0 else 0.45), 0.2, 0.72), mat=mat_steel)
    create_box("WS_ToolCab", (1.25, 0.55, 1.15), (-2.55, 2.4, 0.78), mat=mat_red, bevel_width=0.02)
    for dx in (2.3, 2.95):
        create_cylinder(f"WS_OilDrum_{dx}", 0.28, 0.88, 12, (dx, 2.35, 0.66), mat=mat_steel)
    for i in range(4):
        create_cylinder(f"WS_Tire_{i}", 0.34, 0.22, 14, (-2.6, -2.1, 0.32 + i * 0.22), mat=mat_rubber)

    create_sign_board("WS_MainSign", 5.2, 0.92, 0.12, (0, -3.48, 4.18), (0, 0, 0), mat_sign, mat_steel)

    return save_and_export("structures/struct_workshop.blend", "structures/struct_workshop.glb")


def build_struct_shelter():
    """Commuter Shelter & Seating (2x1 tiles = 7.0m x 3.2m)."""
    reset_scene()
    mat_steel = make_pbr_material("Sh_Steel", "#1F2E46", roughness=0.42, metallic=0.70)
    mat_roof = make_pbr_material(
        "Sh_Roof", "#B84A32", roughness=0.55, metallic=0.22,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_terracotta_albedo.png"),
    )
    mat_wood = make_pbr_material("Sh_Wood", "#875332", roughness=0.80)
    mat_ochre = make_pbr_material("Sh_Ochre", "#D98A2B", roughness=0.50)
    mat_glass = make_pbr_material("Sh_Glass", "#26476A", roughness=0.10, alpha=0.55)
    mat_pad = make_pbr_material("Sh_Pad", "#DDD0B6", roughness=0.88)

    create_box("Sh_Base", (6.8, 3.0, 0.16), (0, 0, 0.08), mat=mat_pad)
    for px in (-2.9, 0.0, 2.9):
        create_box(f"Sh_ColB_{px}", (0.12, 0.12, 2.8), (px, 1.1, 1.54), mat=mat_steel)
        create_box(f"Sh_ColF_{px}", (0.12, 0.12, 3.1), (px, -1.0, 1.70), mat=mat_steel)
    create_box("Sh_RoofDeck", (7.1, 3.1, 0.10), (0, 0.05, 3.08), (-0.12, 0, 0), mat=mat_roof)
    create_box("Sh_Trim", (7.14, 0.14, 0.22), (0, -1.48, 3.18), mat=mat_ochre)
    create_box("Sh_BackGlass", (5.6, 0.06, 2.1), (0, 1.1, 1.45), mat=mat_glass)
    for bx in (-1.45, 1.45):
        create_box(f"Sh_Bench_{bx}", (2.2, 0.50, 0.08), (bx, 0.45, 0.62), mat=mat_wood, bevel_width=0.015)
        create_box(f"Sh_BenchLeg_{bx}", (1.8, 0.36, 0.44), (bx, 0.45, 0.36), mat=mat_steel)

    return save_and_export("structures/struct_shelter.blend", "structures/struct_shelter.glb")


def build_struct_kiosk():
    """Commercial Airtime & Refreshment Kiosk (1x1 tile = 3.2m x 3.2m)."""
    reset_scene()
    mat_wall = make_pbr_material("Kiosk_Wall", "#F2E9D6", roughness=0.82)
    mat_blue = make_pbr_material("Kiosk_Blue", "#184275", roughness=0.48)
    mat_awning = make_pbr_material(
        "Kiosk_Awning", "#2D6A4F", roughness=0.78,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "awning_striped_albedo.png"),
    )
    mat_steel = make_pbr_material("Kiosk_Steel", "#1F2E46", roughness=0.45, metallic=0.65)
    mat_glass = make_pbr_material("Kiosk_Glass", "#224060", roughness=0.10)
    mat_sign = make_pbr_material(
        "Kiosk_Sign", "#163B6B", roughness=0.40,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_airtime_kiosk.png"),
    )

    create_box("K_Plinth", (3.2, 3.2, 0.18), (0, 0, 0.09), mat=mat_steel)
    create_box("K_Body", (2.8, 2.8, 2.85), (0, 0, 1.60), mat=mat_wall, bevel_width=0.03)
    create_box("K_Lower", (2.86, 2.86, 0.95), (0, 0, 0.66), mat=mat_blue)
    create_box("K_Roof", (3.25, 3.25, 0.22), (0, 0, 3.12), mat=mat_blue, bevel_width=0.03)
    create_recessed_window("K_Hatch", 1.75, 1.15, (0, -1.40, 1.85), (0, 0, 0), mat_steel, mat_glass, mat_wall, mullions=1)
    create_box("K_Shelf", (1.95, 0.42, 0.08), (0, -1.58, 1.24), mat=mat_wall)
    create_box("K_Awning", (2.9, 0.95, 0.08), (0, -1.82, 2.66), (-0.28, 0, 0), mat=mat_awning)
    create_sign_board("K_Sign", 2.4, 0.56, 0.08, (0, -1.66, 3.18), (0, 0, 0), mat_sign, mat_steel)

    return save_and_export("structures/struct_kiosk.blend", "structures/struct_kiosk.glb")


def build_struct_office():
    """Transport Company Dispatch Office (2x2 tiles = 7.2m x 6.8m, 2 stories)."""
    reset_scene()
    mat_plaster = make_pbr_material(
        "Off_Plaster", "#E4D3B5", roughness=0.84,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "harare_plaster_albedo.png"),
    )
    mat_terra = make_pbr_material("Off_Terracotta", "#B84A32", roughness=0.72)
    mat_navy = make_pbr_material("Off_Navy", "#1A2940", roughness=0.45, metallic=0.52)
    mat_ochre = make_pbr_material("Off_Ochre", "#D98A2B", roughness=0.45)
    mat_glass = make_pbr_material("Off_Glass", "#214366", roughness=0.08, metallic=0.20)
    mat_sign = make_pbr_material(
        "Off_Sign", "#132036", roughness=0.40,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "sign_zambezi_house.png"),
    )

    create_box("Off_Base", (7.2, 6.8, 0.24), (0, 0, 0.12), mat=mat_navy)
    create_box("Off_Body", (6.8, 6.4, 6.6), (0, 0, 3.54), mat=mat_plaster, bevel_width=0.03)
    create_box("Off_BandMid", (7.15, 6.75, 0.22), (0, 0, 3.55), mat=mat_terra)
    create_box("Off_RoofParapet", (7.0, 6.6, 0.55), (0, 0, 7.05), mat=mat_navy)
    create_box("Off_Canopy", (3.2, 1.15, 0.16), (0, -3.72, 2.95), mat=mat_ochre)

    create_recessed_window("Off_Entry", 2.4, 2.3, (0, -3.20, 1.50), (0, 0, 0), mat_navy, mat_glass, None, mullions=1)
    for wx in (-1.9, 1.9):
        create_recessed_window(f"Off_UpWin_{wx}", 1.8, 1.65, (wx, -3.20, 5.15), (0, 0, 0), mat_navy, mat_glass, mat_plaster, mullions=1)
    create_ac_unit("Off_AC", (3.55, 0.4, 4.6), (0, 0, math.pi / 2), mat_plaster, mat_navy)
    create_sign_board("Off_Sign", 4.6, 0.88, 0.12, (0, -3.38, 3.65), (0, 0, 0), mat_sign, mat_navy)

    return save_and_export("structures/struct_office.blend", "structures/struct_office.glb")


def build_struct_security_gate():
    """Rank Security Gatehouse, Striped Boom Barrier & Floodlight (2x1 tiles = 7.0m x 3.0m)."""
    reset_scene()
    mat_navy = make_pbr_material("Sec_Navy", "#1A2940", roughness=0.48, metallic=0.55)
    mat_white = make_pbr_material("Sec_White", "#F2EFE8", roughness=0.72)
    mat_yellow = make_pbr_material("Sec_Yellow", "#EAB308", roughness=0.48)
    mat_glass = make_pbr_material("Sec_Glass", "#1C3554", roughness=0.08)
    mat_led = make_pbr_material("Sec_LED", "#FFF6D4", roughness=0.15, emissive_hex="#FFE28A", emissive_strength=1.6)

    # Guard booth on West side
    create_box("Sec_Booth", (2.0, 2.0, 2.75), (-2.2, 0, 1.40), mat=mat_white, bevel_width=0.03)
    create_box("Sec_Roof", (2.4, 2.4, 0.22), (-2.2, 0, 2.86), mat=mat_navy)
    create_recessed_window("Sec_Win", 1.35, 1.05, (-2.2, -1.0, 1.65), (0, 0, 0), mat_navy, mat_glass, mat_yellow, mullions=1)

    # Mechanical Boom Pedestal & Raised Yellow/Black Barrier Arm
    create_box("Sec_Pedestal", (0.45, 0.45, 1.15), (-0.75, 0, 0.58), mat=mat_yellow, bevel_width=0.02)
    create_cylinder("Sec_BoomArm", 0.045, 3.6, 10, (1.05, 0, 1.02), (0, math.pi / 2, 0), mat=mat_yellow)
    create_cylinder("Sec_BoomRest", 0.06, 1.02, 8, (2.85, 0, 0.51), mat=mat_navy)

    # Floodlight Pole
    create_tapered_cylinder("Sec_LampPole", 0.09, 0.05, 4.8, 8, (-3.1, 0.8, 2.4), mat=mat_navy)
    create_box("Sec_Flood", (0.55, 0.20, 0.22), (-3.1, 0.7, 4.85), mat=mat_led)

    return save_and_export("structures/struct_security_gate.blend", "structures/struct_security_gate.glb")


def build_struct_parking_bay():
    """Twin Kombi Fleet Staging Pad (2x1 tiles = 7.2m x 3.6m)."""
    reset_scene()
    mat_asph = make_pbr_material(
        "Park_Asphalt", "#353B46", roughness=0.88,
        albedo_tex=os.path.join(TEX_ROOT, "environment", "harare_asphalt_albedo.png"),
    )
    mat_yellow = make_pbr_material("Park_Yellow", "#EAB308", roughness=0.60)
    mat_conc = make_pbr_material("Park_Stop", "#CFC4AE", roughness=0.88)
    mat_steel = make_pbr_material("Park_Steel", "#223044", roughness=0.45, metallic=0.65)
    mat_led = make_pbr_material("Park_Lamp", "#FFEAA0", roughness=0.2, emissive_hex="#FFE080", emissive_strength=1.4)

    create_box("Park_Pad", (7.2, 3.6, 0.14), (0, 0, 0.07), mat=mat_asph)
    for lx in (-3.3, 0.0, 3.3):
        create_box(f"Park_Line_{lx}", (0.14, 3.2, 0.02), (lx, 0, 0.15), mat=mat_yellow)
    for sx in (-1.65, 1.65):
        create_box(f"Park_WheelStop_{sx}", (1.9, 0.22, 0.16), (sx, 1.25, 0.22), mat=mat_conc, bevel_width=0.03)
    for bx in (-3.35, 3.35):
        create_cylinder(f"Park_Bollard_{bx}", 0.08, 1.05, 10, (bx, 1.55, 0.65), mat=mat_steel)
        create_cylinder(f"Park_BollardTop_{bx}", 0.085, 0.18, 10, (bx, 1.55, 1.15), mat=mat_led)

    return save_and_export("structures/struct_parking_bay.blend", "structures/struct_parking_bay.glb")


# =============================================================================
# 3. KE-D0-VR VISUAL POLISH: FINER NATURAL JACARANDA + SINGLE-DRAW-CALL PEDESTRIAN
# =============================================================================
def build_refined_jacaranda_tree():
    """Replaces oversized cartoon blobs with a sculpted natural Harare Jacaranda (18 finer multi-tone blossom sprays + fern leaves)."""
    reset_scene()
    mat_bark = make_pbr_material("Jac_Bark", "#543B2C", roughness=0.92)
    mat_b1 = make_pbr_material("Jac_VioletDeep", "#6F4CA8", roughness=0.84)
    mat_b2 = make_pbr_material("Jac_VioletMid", "#8B66CA", roughness=0.82)
    mat_b3 = make_pbr_material("Jac_LilacSun", "#A98AE0", roughness=0.80)
    mat_leaf = make_pbr_material("Jac_FernLeaf", "#366140", roughness=0.86)

    # Natural multi-segment curving trunk + 6 fine diverging limbs
    create_tapered_cylinder("Jac_Trunk1", 0.26, 0.18, 1.5, 10, (0, 0, 0.75), mat=mat_bark)
    create_tapered_cylinder("Jac_Trunk2", 0.18, 0.13, 1.4, 8, (0.08, -0.05, 2.05), (0.09, 0.08, 0), mat=mat_bark)
    branches = [
        ((0.68, 0.42, 3.10), (-0.48, 0.56, 0.1), 0.10, 0.04, 1.75),
        ((-0.72, 0.35, 3.18), (-0.40, -0.62, -0.1), 0.10, 0.04, 1.75),
        ((0.28, -0.74, 3.08), (0.62, 0.22, 0.0), 0.09, 0.04, 1.65),
        ((-0.45, -0.58, 3.22), (0.50, -0.38, 0.0), 0.09, 0.04, 1.60),
        ((0.12, 0.65, 3.35), (-0.55, 0.12, 0.0), 0.08, 0.035, 1.55),
        ((-0.10, 0.05, 3.55), (0.12, -0.08, 0.0), 0.08, 0.035, 1.40),
    ]
    for i, (loc, rot, r1, r2, d) in enumerate(branches):
        create_tapered_cylinder(f"Jac_Br_{i}", r1, r2, d, 7, loc, rot, mat=mat_bark)

    # 18 finer, airy, dappled blossom & fern-leaf sprays (no giant cartoon balls!)
    rng = random.Random(77)
    spray_coords = [
        (0.0, 0.0, 4.45, 0.72, mat_b2),
        (1.15, 0.65, 3.95, 0.62, mat_b1),
        (1.42, 0.10, 3.80, 0.54, mat_b3),
        (0.85, 1.15, 4.05, 0.56, mat_b2),
        (-1.18, 0.58, 4.02, 0.64, mat_b2),
        (-1.45, -0.10, 3.78, 0.52, mat_b1),
        (-0.88, 1.05, 4.10, 0.55, mat_b3),
        (0.42, -1.18, 3.86, 0.60, mat_b1),
        (-0.68, -1.05, 3.94, 0.58, mat_b2),
        (0.95, -0.78, 3.92, 0.52, mat_b3),
        (0.22, 1.12, 4.25, 0.58, mat_b3),
        (-0.25, -1.12, 4.12, 0.54, mat_b3),
        (0.45, 0.35, 4.65, 0.56, mat_b3),
        (-0.48, 0.25, 4.60, 0.54, mat_b2),
        (0.05, -0.45, 4.55, 0.52, mat_b3),
        # Fine fern-green under-foliage peeks through naturally
        (0.60, 0.20, 3.55, 0.55, mat_leaf),
        (-0.62, 0.15, 3.58, 0.55, mat_leaf),
        (0.0, -0.55, 3.52, 0.52, mat_leaf),
    ]
    for idx, (x, y, z, rad, mat) in enumerate(spray_coords):
        mesh = bpy.data.meshes.new(f"Jac_Spray_{idx}_m")
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rad)
        for v in bm.verts:
            k = 1.0 + rng.uniform(-0.22, 0.22)
            v.co.x *= 1.15 * k
            v.co.y *= 1.10 * k
            v.co.z *= 0.58 * k
        bm.to_mesh(mesh)
        bm.free()
        for p in mesh.polygons:
            p.use_smooth = True
        obj = bpy.data.objects.new(f"Jac_Spray_{idx}", mesh)
        obj.location = Vector((x, y, z))
        bpy.context.collection.objects.link(obj)
        assign_material(obj, mat)

    return save_and_export("props/prop_jacaranda_tree.blend", "props/prop_jacaranda_tree.glb")


def build_all_ke_d1_structures():
    stats = {}
    stats["rank_lvl1_basic"] = build_rank_level1_basic()
    stats["rank_lvl3_terminal"] = build_rank_level3_terminal()
    stats["construction_site"] = build_construction_site()
    stats["struct_workshop"] = build_struct_workshop()
    stats["struct_shelter"] = build_struct_shelter()
    stats["struct_kiosk"] = build_struct_kiosk()
    stats["struct_office"] = build_struct_office()
    stats["struct_security_gate"] = build_struct_security_gate()
    stats["struct_parking_bay"] = build_struct_parking_bay()
    stats["prop_jacaranda_tree"] = build_refined_jacaranda_tree()
    return stats


if __name__ == "__main__":
    build_all_ke_d1_structures()
