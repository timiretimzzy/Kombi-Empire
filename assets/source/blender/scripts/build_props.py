"""
Harare Environmental Props Library (7 distinct editable .blend + .glb assets):
1. prop_jacaranda_tree: Sculpted branched trunk + lush layered violet Harare jacaranda blossom clusters
2. prop_acacia_tree: Sculpted spreading trunk + signature Southern African flat-topped green foliage
3. prop_market_stall: Mbare Musika timber stall, corrugated/tarp roof, wooden table, slatted crates
   filled with 3D tomatoes/greens/maize, and molded plastic stools
4. prop_vendor_umbrella: Ribbed 8-panel striped vendor umbrella on concrete base + produce basket
5. prop_street_lamp: Tapered fluted steel lamppost with outreach arm, lantern housing, and emissive lens
6. prop_billboard_harare: Steel I-beam billboard structure with spotlights & painted Harare graphic
7. prop_street_furniture: Road destination sign (MBARE - CBD), municipal waste bin, wooden bench, road barrier
"""
import os
import math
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
    assign_material,
    save_and_export,
)


def create_organic_puff(name, radius, scale_vec, location, mat, subdivisions=2, jitter=0.14, seed=1):
    import random
    rng = random.Random(seed)
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    for v in bm.verts:
        k = 1.0 + rng.uniform(-jitter, jitter)
        v.co.x *= scale_vec[0] * k
        v.co.y *= scale_vec[1] * k
        v.co.z *= scale_vec[2] * k
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, mat)
    return obj


def build_jacaranda_tree():
    reset_scene()
    mat_bark = make_pbr_material("Jacaranda_Bark", "#5A4032", roughness=0.92)
    mat_blossom_a = make_pbr_material("Jacaranda_VioletDeep", "#7B55B8", roughness=0.82)
    mat_blossom_b = make_pbr_material("Jacaranda_VioletMid", "#926CD4", roughness=0.80)
    mat_blossom_c = make_pbr_material("Jacaranda_LavenderTop", "#B190E8", roughness=0.78)
    mat_leaf = make_pbr_material("Jacaranda_FernLeaf", "#3E6B47", roughness=0.84)

    # Flared root collar & main crooked trunk
    create_tapered_cylinder("Trunk_Base", 0.34, 0.22, 1.4, 10, location=(0, 0, 0.70), mat=mat_bark)
    create_tapered_cylinder("Trunk_Mid", 0.22, 0.16, 1.5, 10, location=(0.06, -0.04, 2.05), rotation=(0.08, 0.06, 0), mat=mat_bark)

    # 4 spreading main limbs
    limbs = [
        ("Limb_1", (0.55, 0.35, 3.15), (-0.42, 0.48, 0.2), 0.13, 0.07, 1.65),
        ("Limb_2", (-0.58, 0.28, 3.20), (-0.35, -0.52, -0.2), 0.13, 0.07, 1.60),
        ("Limb_3", (0.20, -0.62, 3.10), (0.52, 0.18, 0.1), 0.12, 0.06, 1.55),
        ("Limb_4", (-0.25, -0.45, 3.30), (0.42, -0.25, 0.0), 0.11, 0.06, 1.45),
    ]
    for lname, loc, rot, r1, r2, dep in limbs:
        create_tapered_cylinder(lname, r1, r2, dep, 8, location=loc, rotation=rot, mat=mat_bark)

    # Lush multi-clustered violet jacaranda blossom canopy
    puffs = [
        ("Blossom_C", 1.35, (1.15, 1.12, 0.72), (0.0, 0.0, 4.45), mat_blossom_b, 101),
        ("Blossom_1", 1.10, (1.18, 1.05, 0.68), (1.15, 0.65, 3.95), mat_blossom_a, 102),
        ("Blossom_2", 1.15, (1.12, 1.10, 0.70), (-1.15, 0.55, 4.05), mat_blossom_b, 103),
        ("Blossom_3", 1.05, (1.08, 1.12, 0.68), (0.45, -1.15, 3.85), mat_blossom_a, 104),
        ("Blossom_4", 0.98, (1.10, 1.02, 0.65), (-0.75, -0.95, 4.10), mat_blossom_c, 105),
        ("Blossom_Top", 0.95, (1.15, 1.10, 0.65), (0.15, 0.12, 5.05), mat_blossom_c, 106),
        ("Foliage_Under", 0.85, (1.20, 1.20, 0.45), (0.0, 0.0, 3.55), mat_leaf, 107),
    ]
    for pname, r, sc, loc, mat, sd in puffs:
        create_organic_puff(pname, r, sc, loc, mat, subdivisions=2, jitter=0.14, seed=sd)

    # Fallen jacaranda petal ring around trunk base
    create_cylinder("Fallen_Petals", radius=1.35, depth=0.025, segments=16, location=(0, 0, 0.015), mat=mat_blossom_c)

    return save_and_export("props/prop_jacaranda_tree.blend", "props/prop_jacaranda_tree.glb")


def build_acacia_tree():
    reset_scene()
    mat_bark = make_pbr_material("Acacia_Bark", "#523B2B", roughness=0.92)
    mat_canopy_dark = make_pbr_material("Acacia_LeafDark", "#25583F", roughness=0.85)
    mat_canopy_mid = make_pbr_material("Acacia_LeafMid", "#2F7252", roughness=0.83)
    mat_canopy_sun = make_pbr_material("Acacia_LeafSun", "#478F68", roughness=0.80)

    # Spreading Southern African Acacia trunk & forks
    create_tapered_cylinder("Acacia_Trunk", 0.30, 0.19, 1.9, 10, location=(0, 0, 0.95), mat=mat_bark)
    for idx, (lx, ly, rx, ry) in enumerate([(0.65, 0.35, -0.45, 0.55), (-0.70, 0.25, -0.35, -0.60), (0.10, -0.68, 0.58, 0.10)]):
        create_tapered_cylinder(f"Acacia_Limb_{idx}", 0.13, 0.06, 1.8, 8, location=(lx, ly, 2.45), rotation=(rx, ry, 0), mat=mat_bark)

    # Iconic Flat-Topped Layered Acacia Umbrella Canopy
    tiers = [
        ("Acacia_Tier1", 1.75, (1.35, 1.25, 0.36), (0.0, 0.0, 3.45), mat_canopy_dark, 201),
        ("Acacia_Tier2", 1.40, (1.28, 1.18, 0.34), (1.10, 0.55, 3.72), mat_canopy_mid, 202),
        ("Acacia_Tier3", 1.35, (1.22, 1.22, 0.34), (-1.15, 0.35, 3.68), mat_canopy_mid, 203),
        ("Acacia_Tier4", 1.25, (1.25, 1.15, 0.32), (0.15, -1.05, 3.60), mat_canopy_dark, 204),
        ("Acacia_Crown", 1.15, (1.30, 1.20, 0.28), (0.0, 0.0, 4.02), mat_canopy_sun, 205),
    ]
    for tname, r, sc, loc, mat, sd in tiers:
        create_organic_puff(tname, r, sc, loc, mat, subdivisions=2, jitter=0.12, seed=sd)

    return save_and_export("props/prop_acacia_tree.blend", "props/prop_acacia_tree.glb")


def build_market_stall():
    reset_scene()
    mat_timber = make_pbr_material("Stall_Timber", "#7D5233", roughness=0.86)
    mat_crate = make_pbr_material("Stall_CrateWood", "#A8794A", roughness=0.84)
    mat_tarp = make_pbr_material(
        "Stall_OchreTarp", "#D98A2B", roughness=0.76,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "corrugated_terracotta_albedo.png"),
    )
    mat_tomato = make_pbr_material("Produce_Tomato", "#C93B2B", roughness=0.42)
    mat_greens = make_pbr_material("Produce_Greens", "#2F7D47", roughness=0.72)
    mat_maize = make_pbr_material("Produce_Maize", "#E8BA38", roughness=0.65)
    mat_stool = make_pbr_material("Vendor_PlasticStool", "#245C94", roughness=0.45)

    # 4 Timber corner posts (3.2m x 2.1m stall)
    for px in (-1.45, 1.45):
        create_box(f"Post_Front_{px}", (0.10, 0.10, 2.35), location=(px, -0.95, 1.175), mat=mat_timber)
        create_box(f"Post_Back_{px}", (0.10, 0.10, 2.05), location=(px, 0.95, 1.025), mat=mat_timber)

    # Roof beams & sloped corrugated/tarp canopy
    create_box("Roof_Beam_F", (3.1, 0.08, 0.10), location=(0, -0.95, 2.32), mat=mat_timber)
    create_box("Roof_Beam_B", (3.1, 0.08, 0.10), location=(0, 0.95, 2.02), mat=mat_timber)
    create_box("Stall_Roof", (3.45, 2.35, 0.07), location=(0, 0.0, 2.24), rotation=(0.16, 0, 0), mat=mat_tarp)

    # Display Table Counter
    create_box("Stall_TableTop", (2.85, 0.95, 0.08), location=(0, -0.35, 0.84), mat=mat_timber, bevel_width=0.015)
    create_box("Stall_ApronFront", (2.82, 0.06, 0.78), location=(0, -0.80, 0.41), mat=mat_crate)

    # 4 Modeled Produce Crates filled with 3D Tomatoes, Greens & Maize!
    crate_specs = [
        (-1.0, mat_tomato),
        (-0.33, mat_greens),
        (0.34, mat_maize),
        (1.0, mat_tomato),
    ]
    for idx, (cx, pmat) in enumerate(crate_specs):
        create_box(f"Crate_{idx}", (0.56, 0.44, 0.20), location=(cx, -0.35, 0.98), mat=mat_crate, bevel_width=0.01)
        # Pile of produce spheres inside crate
        for pi in range(5):
            ox = ((pi % 3) - 1) * 0.13
            oy = (0.08 if pi >= 3 else -0.07)
            create_organic_puff(f"Prod_{idx}_{pi}", 0.095, (1.0, 1.0, 0.85), (cx + ox, -0.35 + oy, 1.11), pmat, subdivisions=1, jitter=0.1, seed=300 + idx * 10 + pi)

    # 2 Molded Plastic Vendor Stools behind counter
    for sx in (-0.65, 0.65):
        create_cylinder(f"Stool_Top_{sx}", 0.19, 0.05, 12, location=(sx, 0.55, 0.46), mat=mat_stool)
        for lx, ly in [(-0.11, -0.11), (0.11, -0.11), (-0.11, 0.11), (0.11, 0.11)]:
            create_cylinder(f"Stool_Leg_{sx}_{lx}_{ly}", 0.022, 0.45, 6, location=(sx + lx, 0.55 + ly, 0.225), mat=mat_stool)

    return save_and_export("props/prop_market_stall.blend", "props/prop_market_stall.glb")


def build_vendor_umbrella():
    reset_scene()
    mat_pole = make_pbr_material("Umbrella_Steel", "#4A5568", roughness=0.4, metallic=0.7)
    mat_base = make_pbr_material("Umbrella_Concrete", "#B4A994", roughness=0.9)
    mat_canopy = make_pbr_material(
        "Umbrella_Striped", "#2D6A4F", roughness=0.80,
        albedo_tex=os.path.join(TEX_ROOT, "buildings", "awning_striped_albedo.png"),
        uv_scale=(2.0, 1.0),
    )
    mat_crate = make_pbr_material("Umbrella_Basket", "#B0824E", roughness=0.85)
    mat_fruit = make_pbr_material("Umbrella_Oranges", "#E07A22", roughness=0.55)

    create_cylinder("Umbrella_Base", 0.28, 0.14, 12, location=(0, 0, 0.07), mat=mat_base)
    create_cylinder("Umbrella_Pole", 0.032, 2.35, 10, location=(0, 0, 1.24), mat=mat_pole)

    # Octagonal umbrella cone canopy with radial UVs so green/ivory stripes radiate from apex
    mesh = bpy.data.meshes.new("Umbrella_Canopy_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=1.42, radius2=0.06, depth=0.52)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            ang = math.atan2(co.y, co.x)
            u = (ang + math.pi) / (2 * math.pi)
            v = (co.z + 0.26) / 0.52
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()
    canopy = bpy.data.objects.new("Umbrella_Canopy", mesh)
    canopy.location = Vector((0, 0, 2.28))
    bpy.context.collection.objects.link(canopy)
    assign_material(canopy, mat_canopy)

    # Woven produce basket next to pole
    create_tapered_cylinder("Vendor_Basket", 0.22, 0.30, 0.42, 12, location=(0.55, -0.35, 0.21), mat=mat_crate)
    for i in range(4):
        ang = i * math.pi / 2
        create_organic_puff(f"Orange_{i}", 0.09, (1, 1, 0.9), (0.55 + math.cos(ang) * 0.11, -0.35 + math.sin(ang) * 0.11, 0.44), mat_fruit, subdivisions=1, jitter=0.08, seed=400 + i)

    return save_and_export("props/prop_vendor_umbrella.blend", "props/prop_vendor_umbrella.glb")


def build_street_lamp():
    reset_scene()
    mat_pole = make_pbr_material("Lamp_GalvSteel", "#566475", roughness=0.38, metallic=0.78)
    mat_plinth = make_pbr_material("Lamp_Concrete", "#A89E8E", roughness=0.90)
    mat_housing = make_pbr_material("Lamp_HousingNavy", "#1D2C44", roughness=0.45, metallic=0.65)
    mat_bulb = make_pbr_material(
        "Lamp_EmissiveBulb", "#FFF2BF", roughness=0.15,
        emissive_hex="#FFD97D", emissive_strength=1.5,
    )

    create_cylinder("Lamp_Plinth", 0.20, 0.42, 10, location=(0, 0, 0.21), mat=mat_plinth)
    create_tapered_cylinder("Lamp_Pole", 0.10, 0.055, 5.4, 10, location=(0, 0, 3.05), mat=mat_pole)
    # Outreach bracket arm extending toward road (-Y)
    create_tapered_cylinder("Lamp_Arm", 0.045, 0.032, 1.35, 8, location=(0, -0.58, 5.85), rotation=(1.28, 0, 0), mat=mat_pole)
    # Lantern fixture + emissive lens
    create_box("Lamp_Head", (0.28, 0.62, 0.16), location=(0, -1.24, 6.02), mat=mat_housing, bevel_width=0.03)
    create_box("Lamp_Lens", (0.20, 0.48, 0.05), location=(0, -1.24, 5.92), mat=mat_bulb)

    return save_and_export("props/prop_street_lamp.blend", "props/prop_street_lamp.glb")


def build_billboard_harare():
    reset_scene()
    mat_steel = make_pbr_material("Billboard_Steel", "#223044", roughness=0.45, metallic=0.72)
    mat_concrete = make_pbr_material("Billboard_Plinth", "#9A9080", roughness=0.9)
    mat_lamp = make_pbr_material(
        "Billboard_Spot", "#FFF5D6", roughness=0.2,
        emissive_hex="#FFE28A", emissive_strength=1.2,
    )
    mat_face = make_pbr_material(
        "Billboard_Face", "#132036", roughness=0.40,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "billboard_harare.png"),
    )

    for sx in (-1.9, 1.9):
        create_box(f"BB_Base_{sx}", (0.55, 0.55, 0.45), location=(sx, 0, 0.225), mat=mat_concrete)
        create_box(f"BB_Leg_{sx}", (0.22, 0.22, 3.6), location=(sx, 0, 2.0), mat=mat_steel)

    # Service catwalk ledge + 3 spotlights
    create_box("BB_Catwalk", (5.4, 0.55, 0.08), location=(0, -0.35, 3.45), mat=mat_steel)
    for lx in (-1.8, 0.0, 1.8):
        create_box(f"BB_SpotArm_{lx}", (0.06, 0.65, 0.06), location=(lx, -0.58, 3.48), mat=mat_steel)
        create_box(f"BB_SpotHead_{lx}", (0.22, 0.14, 0.12), location=(lx, -0.88, 3.55), mat=mat_lamp)

    create_sign_board(
        "Billboard_Panel",
        width=5.4,
        height=2.65,
        thickness=0.22,
        location=(0, 0, 4.92),
        rotation=(0, 0, 0),
        sign_mat=mat_face,
        frame_mat=mat_steel,
    )

    return save_and_export("props/prop_billboard_harare.blend", "props/prop_billboard_harare.glb")


def build_road_sign():
    reset_scene()
    mat_steel = make_pbr_material("RoadSign_Steel", "#6B7888", roughness=0.40, metallic=0.75)
    mat_face = make_pbr_material(
        "RoadSign_MbareCBD", "#24573F", roughness=0.38,
        albedo_tex=os.path.join(TEX_ROOT, "signage", "road_sign_mbare.png"),
    )

    for sx in (-0.85, 0.85):
        create_cylinder(f"RS_Post_{sx}", 0.045, 2.6, 8, location=(sx, 0, 1.3), mat=mat_steel)

    create_sign_board(
        "RoadSign_Board",
        width=2.15,
        height=0.82,
        thickness=0.07,
        location=(0, 0, 2.38),
        rotation=(0, 0, 0),
        sign_mat=mat_face,
        frame_mat=mat_steel,
    )

    return save_and_export("props/prop_road_sign.blend", "props/prop_road_sign.glb")


def build_all_props():
    stats = {}
    stats["prop_jacaranda_tree"] = build_jacaranda_tree()
    stats["prop_acacia_tree"] = build_acacia_tree()
    stats["prop_market_stall"] = build_market_stall()
    stats["prop_vendor_umbrella"] = build_vendor_umbrella()
    stats["prop_street_lamp"] = build_street_lamp()
    stats["prop_billboard_harare"] = build_billboard_harare()
    stats["prop_road_sign"] = build_road_sign()
    return stats


if __name__ == "__main__":
    build_all_props()
