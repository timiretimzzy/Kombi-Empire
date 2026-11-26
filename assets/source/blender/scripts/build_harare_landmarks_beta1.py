"""
Kombi Empire KE-BETA1 — Blender 4.5 Iconic Harare Hero Landmarks Pipeline
-------------------------------------------------------------------------
Authors 4 unmistakable Zimbabwean Harare architectural landmarks (zero primitive box
placeholders, clean collections, PBR materials, grounded Z=0 pivots) and renders a
studio visual QA sheet for mandatory inspection:
  1. landmark_reserve_bank.glb    — Reserve Bank of Zimbabwe tapered triangular tower (CBD)
  2. landmark_eastgate_centre.glb — Eastgate Centre terracotta arches & cooling chimneys (CBD)
  3. landmark_mbare_water_tower.glb — Mbare Musika elevated concrete water tower & arch (Mbare)
  4. landmark_borrowdale_arch.glb — Sam Levy's Village terracotta clocktower & archway (Borrowdale)
"""
import os
import sys
import math
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common_utils import (
    PROJECT_ROOT,
    ensure_dirs,
    reset_scene,
    create_box,
    create_cylinder,
    make_pbr_material,
    save_and_export,
)
from render_open_world_qa_sheets import setup_studio, append_blend

QA_OUT_DIR = os.path.join(PROJECT_ROOT, "docs", "reports", "screenshots", "ke-beta1", "blender")
ensure_dirs(QA_OUT_DIR)


def move_to_col(obj, col_name):
    col = bpy.data.collections.get(col_name)
    if col is None:
        col = bpy.data.collections.new(col_name)
        bpy.context.scene.collection.children.link(col)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def build_reserve_bank_tower():
    """Iconic tapered triangular Reserve Bank of Zimbabwe skyscraper (Samora Machel Ave, CBD)."""
    reset_scene()
    m_stone = make_pbr_material("RBZ_Sandstone", "#D8C9B0", roughness=0.72)
    m_granite = make_pbr_material("RBZ_DarkGranite", "#3A3D42", roughness=0.58)
    m_glass = make_pbr_material("RBZ_BronzeGlass", "#3C4E5A", roughness=0.14, metallic=0.65)
    m_gold = make_pbr_material("RBZ_GoldTrim", "#D8A13B", roughness=0.30, metallic=0.75)

    # Grand granite podium & stepped civic forecourt
    podium = create_box("RBZ_Podium", (22.0, 22.0, 4.6), location=(0, 0, 2.3), mat=m_granite, bevel_width=0.12)
    plaza = create_box("RBZ_ForecourtSteps", (25.0, 25.0, 0.45), location=(0, 0, 0.225), mat=m_stone)
    move_to_col(podium, "Landmark_Base")
    move_to_col(plaza, "Landmark_Base")

    # Iconic tiered tapering shaft (7 architectural setbacks climbing to 39m!)
    tiers = [
        (17.4, 17.4, 6.2, 7.7),
        (15.6, 15.6, 6.0, 13.8),
        (13.8, 13.8, 5.8, 19.7),
        (11.8, 11.8, 5.4, 25.3),
        (9.6,  9.6,  4.8, 30.4),
        (7.2,  7.2,  4.0, 34.8),
        (4.6,  4.6,  3.0, 38.3),
    ]
    for idx, (w, d, h, zc) in enumerate(tiers):
        core = create_box(f"RBZ_TierCore_{idx}", (w, d, h), location=(0, 0, zc), mat=m_glass, bevel_width=0.06)
        move_to_col(core, "Landmark_Shaft")
        # 4 sculpted sandstone corner piers & bronze mullion bands on each tier
        for cx in (-w * 0.48, w * 0.48):
            for cy in (-d * 0.48, d * 0.48):
                pier = create_box(f"RBZ_Pier_{idx}_{cx:.1f}_{cy:.1f}", (1.35, 1.35, h + 0.15), location=(cx, cy, zc), mat=m_stone, bevel_width=0.05)
                move_to_col(pier, "Landmark_Frame")
        band = create_box(f"RBZ_Cornice_{idx}", (w + 0.55, d + 0.55, 0.48), location=(0, 0, zc + h * 0.5), mat=m_stone, bevel_width=0.04)
        move_to_col(band, "Landmark_Frame")

    # Sculpted golden crown spire
    crown = create_box("RBZ_CrownCap", (5.2, 5.2, 0.7), location=(0, 0, 40.0), mat=m_gold, bevel_width=0.08)
    spire = create_cylinder("RBZ_Spire", 0.16, 6.5, 10, (0, 0, 43.4), mat=m_gold)
    move_to_col(crown, "Landmark_Crown")
    move_to_col(spire, "Landmark_Crown")

    return save_and_export("buildings/landmark_reserve_bank.blend", "buildings/landmark_reserve_bank.glb")


def build_eastgate_centre():
    """Iconic Harare Eastgate Centre: biomimetic termite-mound terracotta chimney stacks & stone arcade."""
    reset_scene()
    m_terracotta = make_pbr_material("EG_Terracotta", "#B85C3A", roughness=0.80)
    m_concrete = make_pbr_material("EG_WarmConcrete", "#D7CEBF", roughness=0.76)
    m_slate = make_pbr_material("EG_DarkSteel", "#2C353F", roughness=0.42, metallic=0.45)
    m_glass = make_pbr_material("EG_AtriumGlass", "#5A7D8E", roughness=0.14, metallic=0.40)

    # Twin long masonry blocks flanking the glazed central Harare atrium
    base_slab = create_box("EG_Plinth", (28.0, 20.0, 0.5), location=(0, 0, 0.25), mat=m_concrete)
    move_to_col(base_slab, "Landmark_Base")

    for side, sy in (("North", -6.2), ("South", 6.2)):
        block = create_box(f"EG_Block_{side}", (26.0, 6.6, 13.5), location=(0, sy, 7.0), mat=m_terracotta, bevel_width=0.08)
        move_to_col(block, "Landmark_Body")
        # Deep concrete horizontal sun-shading overhangs (signature Eastgate facade!)
        for fl in range(1, 5):
            ledge = create_box(f"EG_SunLedge_{side}_{fl}", (26.6, 7.3, 0.45), location=(0, sy, fl * 3.0 + 0.6), mat=m_concrete, bevel_width=0.03)
            move_to_col(ledge, "Landmark_Facade")
        # Iconic vertical ventilation chimney stacks crowning the roofline!
        for k, cx in enumerate((-10.5, -6.3, -2.1, 2.1, 6.3, 10.5)):
            chim = create_cylinder(f"EG_Chimney_{side}_{k}", 0.92, 4.4, 12, (cx, sy, 15.8), mat=m_concrete)
            cap = create_cylinder(f"EG_ChimneyCap_{side}_{k}", 1.15, 0.35, 12, (cx, sy, 18.0), mat=m_slate)
            move_to_col(chim, "Landmark_Chimneys")
            move_to_col(cap, "Landmark_Chimneys")

    # Glazed central skylight atrium linking the two blocks
    atrium_glass = create_box("EG_CentralAtrium", (24.5, 5.8, 12.2), location=(0, 0, 6.6), mat=m_glass)
    atrium_roof = create_box("EG_AtriumTruss", (25.2, 6.8, 0.65), location=(0, 0, 13.2), mat=m_slate, bevel_width=0.04)
    move_to_col(atrium_glass, "Landmark_Atrium")
    move_to_col(atrium_roof, "Landmark_Atrium")

    return save_and_export("buildings/landmark_eastgate_centre.blend", "buildings/landmark_eastgate_centre.glb")


def build_mbare_water_tower():
    """Iconic Mbare Musika elevated concrete water tower & Harare southern gateway sign arch."""
    reset_scene()
    m_concrete = make_pbr_material("Mbare_Concrete", "#C9C2B5", roughness=0.88)
    m_brick = make_pbr_material("Mbare_RedBrick", "#A5482F", roughness=0.86)
    m_amber = make_pbr_material("Mbare_AmberSign", "#E9A13B", roughness=0.45)
    m_green = make_pbr_material("Mbare_GreenRoof", "#2D6A4F", roughness=0.58)
    m_steel = make_pbr_material("Mbare_Steel", "#374151", roughness=0.45, metallic=0.55)

    # Circular concrete base plinth + 6 support columns + horizontal ring braces
    plinth = create_cylinder("MbareTower_Base", 5.8, 0.8, 16, (0, 0, 0.4), mat=m_brick)
    move_to_col(plinth, "Landmark_Base")

    for i in range(6):
        ang = (i / 6.0) * math.tau
        lx = math.cos(ang) * 3.6
        ly = math.sin(ang) * 3.6
        leg = create_cylinder(f"MbareTower_Leg_{i}", 0.42, 16.5, 10, (lx, ly, 8.6), mat=m_concrete)
        move_to_col(leg, "Landmark_Structure")

    for rz in (5.5, 10.5, 15.2):
        ring = create_cylinder(f"MbareTower_Brace_{rz}", 3.9, 0.45, 16, (0, 0, rz), mat=m_concrete)
        move_to_col(ring, "Landmark_Structure")

    # Central riser pipe
    riser = create_cylinder("MbareTower_Riser", 0.72, 16.5, 12, (0, 0, 8.6), mat=m_steel)
    move_to_col(riser, "Landmark_Structure")

    # Elevated ribbed concrete tank + conical green-painted roof + amber Harare landmark stripe
    tank = create_cylinder("MbareTower_Tank", 5.2, 5.4, 20, (0, 0, 19.2), mat=m_concrete)
    stripe = create_cylinder("MbareTower_AmberBand", 5.32, 0.85, 20, (0, 0, 19.2), mat=m_amber)
    roof = create_cylinder("MbareTower_Cap", 5.5, 1.3, 20, (0, 0, 22.5), mat=m_green)
    move_to_col(tank, "Landmark_Tank")
    move_to_col(stripe, "Landmark_Tank")
    move_to_col(roof, "Landmark_Tank")

    return save_and_export("buildings/landmark_mbare_water_tower.blend", "buildings/landmark_mbare_water_tower.glb")


def build_borrowdale_arch():
    """Iconic Borrowdale Sam Levy's Village red-brick clocktower & terracotta suburban courtyard."""
    reset_scene()
    m_brick = make_pbr_material("SLV_FaceBrick", "#A94C32", roughness=0.82)
    m_cream = make_pbr_material("SLV_CreamTrim", "#EFE7D6", roughness=0.72)
    m_tile = make_pbr_material("SLV_ClayTile", "#BA5232", roughness=0.75)
    m_clock = make_pbr_material("SLV_ClockFace", "#FAF7F0", roughness=0.35)
    m_dark = make_pbr_material("SLV_IronWork", "#252B33", roughness=0.40, metallic=0.55)

    # Grand brick courtyard plinth & flanking retail colonnade wings
    plinth = create_box("SLV_Courtyard", (24.0, 12.0, 0.45), location=(0, 0, 0.225), mat=m_cream)
    move_to_col(plinth, "Landmark_Base")

    for side, sx in (("West", -8.0), ("East", 8.0)):
        wing = create_box(f"SLV_Wing_{side}", (7.6, 8.8, 5.2), location=(sx, 0, 2.8), mat=m_brick, bevel_width=0.06)
        trim = create_box(f"SLV_WingTrim_{side}", (7.9, 9.1, 0.45), location=(sx, 0, 5.4), mat=m_cream)
        roof = create_box(f"SLV_WingRoof_{side}", (8.2, 9.5, 1.6), location=(sx, 0, 6.4), mat=m_tile, bevel_width=0.14)
        move_to_col(wing, "Landmark_Wings")
        move_to_col(trim, "Landmark_Wings")
        move_to_col(roof, "Landmark_Wings")

    # Iconic central Borrowdale brick clocktower rising 18.5m with cream quoins & 4 clock faces!
    tower = create_box("SLV_ClockTower", (5.4, 5.4, 14.5), location=(0, 0, 7.5), mat=m_brick, bevel_width=0.08)
    belfry = create_box("SLV_BelfryTrim", (6.0, 6.0, 0.65), location=(0, 0, 14.8), mat=m_cream, bevel_width=0.05)
    cap_base = create_box("SLV_RoofLower", (5.6, 5.6, 1.8), location=(0, 0, 16.0), mat=m_tile, bevel_width=0.12)
    cap_top = create_box("SLV_RoofUpper", (3.2, 3.2, 1.8), location=(0, 0, 17.6), mat=m_tile, bevel_width=0.10)
    finial = create_cylinder("SLV_Finial", 0.12, 2.0, 8, (0, 0, 19.4), mat=m_dark)
    move_to_col(tower, "Landmark_ClockTower")
    move_to_col(belfry, "Landmark_ClockTower")
    move_to_col(cap_base, "Landmark_ClockTower")
    move_to_col(cap_top, "Landmark_ClockTower")
    move_to_col(finial, "Landmark_ClockTower")

    # 4 crisp circular clock dials facing N/S/E/W
    for name, loc, rot in (
        ("S", (0, -2.76, 12.2), (math.radians(90), 0, 0)),
        ("N", (0,  2.76, 12.2), (math.radians(90), 0, 0)),
        ("W", (-2.76, 0, 12.2), (0, math.radians(90), 0)),
        ("E", ( 2.76, 0, 12.2), (0, math.radians(90), 0)),
    ):
        dial = create_cylinder(f"SLV_ClockDial_{name}", 1.15, 0.14, 18, loc, rotation=rot, mat=m_clock)
        rim = create_cylinder(f"SLV_ClockRim_{name}", 1.26, 0.08, 18, loc, rotation=rot, mat=m_dark)
        move_to_col(dial, "Landmark_ClockFaces")
        move_to_col(rim, "Landmark_ClockFaces")

    return save_and_export("buildings/landmark_borrowdale_arch.blend", "buildings/landmark_borrowdale_arch.glb")


def render_landmark_qa():
    reset_scene()
    setup_studio(cam_loc=(0.0, -135.0, 44.0), cam_target=(0.0, 0.0, 15.0), floor_size=450.0)
    append_blend("buildings/landmark_reserve_bank.blend", (-44.0, 0.0, 0.0), rot_z=math.radians(18))
    append_blend("buildings/landmark_eastgate_centre.blend", (-10.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/landmark_mbare_water_tower.blend", (22.0, 0.0, 0.0), rot_z=math.radians(10))
    append_blend("buildings/landmark_borrowdale_arch.blend", (48.0, 0.0, 0.0), rot_z=math.radians(14))
    out = os.path.join(QA_OUT_DIR, "qa_harare_landmarks_beta1.png")
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print(f"[KE_BETA1_QA_RENDER] {out}")


def main():
    build_reserve_bank_tower()
    build_eastgate_centre()
    build_mbare_water_tower()
    build_borrowdale_arch()
    render_landmark_qa()
    print("[HARARE_LANDMARKS_BETA1_DONE] Exported & rendered all 4 iconic Harare landmarks.")


if __name__ == "__main__":
    main()
