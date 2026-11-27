"""
Animated 3D Character Asset (KE-BETA3 Refined): Rigged Stylized Harare Commuter
Modeled in Blender 4.5 (1.72m tall) with a full hierarchical Armature and TWO exported
glTF skeletal animation clips: 'Walk' and 'Idle'.
Upgraded proportions: tapered waist/shoulders, collar & belt trim, rounded facial silhouette,
tapered trousers, detailed satchel/backpack — preserving all exact bone names & PBR material
slots ('Char_Skin', 'Char_Shirt', 'Char_Pants', 'Char_Shoes', 'Char_Hair', 'Char_Bag').
"""
import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector, Euler

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common_utils import (
    reset_scene,
    make_pbr_material,
    assign_material,
    save_and_export,
)


def add_sculpted_part(
    name,
    size,
    location,
    mat,
    parent_armature,
    bone_name,
    shape="bevel_box",
    taper_top=1.0,
    taper_bottom=1.0,
):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    sx, sy, sz = size
    if shape == "sphere":
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=0.5)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    elif shape == "taper_cyl":
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=12,
            radius1=0.5 * taper_bottom,
            radius2=0.5 * taper_top,
            depth=1.0,
        )
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    else:
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            f = taper_top if v.co.z > 0 else taper_bottom
            v.co.x *= sx * f
            v.co.y *= sy * (0.5 + 0.5 * f)
            v.co.z *= sz
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=min(sx, sy, sz) * 0.22,
            segments=2,
            affect="EDGES",
            clamp_overlap=True,
        )
    bm.to_mesh(mesh)
    bm.free()

    for p in mesh.polygons:
        p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, mat)

    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(mesh.vertices))), 1.0, "REPLACE")

    obj.parent = parent_armature
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = parent_armature
    return obj


def build_rigged_commuter():
    reset_scene()

    mat_skin = make_pbr_material("Char_Skin", "#6E4427", roughness=0.68)
    mat_shirt = make_pbr_material("Char_Shirt", "#D98A2B", roughness=0.80)
    mat_pants = make_pbr_material("Char_Pants", "#22314A", roughness=0.84)
    mat_shoes = make_pbr_material("Char_Shoes", "#1B1E24", roughness=0.58)
    mat_hair = make_pbr_material("Char_Hair", "#181412", roughness=0.88)
    mat_bag = make_pbr_material("Char_Bag", "#B84A32", roughness=0.72)

    # --- 1. Build Hierarchical Human Armature ---
    arm_data = bpy.data.armatures.new("CommuterArmature")
    arm_obj = bpy.data.objects.new("CommuterRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def make_bone(name, head, tail, parent=None):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = parent
        return b

    pelvis = make_bone("Pelvis", (0, 0, 0.90), (0, 0, 1.02))
    spine = make_bone("Spine", (0, 0, 1.02), (0, 0, 1.44), pelvis)
    head = make_bone("Head", (0, 0, 1.44), (0, 0, 1.72), spine)

    # Arms (facing -Y forward in Blender -> +Z in Three.js)
    arm_l = make_bone("UpperArm.L", (-0.23, 0, 1.39), (-0.25, 0, 1.12), spine)
    fore_l = make_bone("LowerArm.L", (-0.25, 0, 1.12), (-0.25, 0, 0.86), arm_l)
    arm_r = make_bone("UpperArm.R", (0.23, 0, 1.39), (0.25, 0, 1.12), spine)
    fore_r = make_bone("LowerArm.R", (0.25, 0, 1.12), (0.25, 0, 0.86), arm_r)

    # Legs
    leg_l = make_bone("UpperLeg.L", (-0.11, 0, 0.89), (-0.11, 0, 0.48), pelvis)
    shin_l = make_bone("LowerLeg.L", (-0.11, 0, 0.48), (-0.11, 0, 0.08), leg_l)
    leg_r = make_bone("UpperLeg.R", (0.11, 0, 0.89), (0.11, 0, 0.48), pelvis)
    shin_r = make_bone("LowerLeg.R", (0.11, 0, 0.48), (0.11, 0, 0.08), leg_r)

    bpy.ops.object.mode_set(mode="OBJECT")

    # --- 2. Refined Stylized Human Silhouette Bound to Armature ---
    # Hips & Belt
    add_sculpted_part(
        "Mesh_Hips", (0.33, 0.21, 0.17), (0, 0, 0.92), mat_pants, arm_obj, "Pelvis",
        shape="bevel_box", taper_top=0.95, taper_bottom=1.02,
    )
    add_sculpted_part(
        "Mesh_Belt", (0.335, 0.215, 0.045), (0, 0, 1.005), mat_shoes, arm_obj, "Pelvis",
        shape="bevel_box",
    )

    # Tapered Shirt Torso + Collar + Shoulder Cap
    add_sculpted_part(
        "Mesh_Torso", (0.37, 0.22, 0.43), (0, 0, 1.22), mat_shirt, arm_obj, "Spine",
        shape="bevel_box", taper_top=1.10, taper_bottom=0.88,
    )
    add_sculpted_part(
        "Mesh_Collar", (0.17, 0.16, 0.055), (0, 0, 1.43), mat_shirt, arm_obj, "Spine",
        shape="taper_cyl", taper_top=0.92, taper_bottom=1.08,
    )
    add_sculpted_part(
        "Mesh_Neck", (0.105, 0.105, 0.095), (0, 0, 1.475), mat_skin, arm_obj, "Head",
        shape="taper_cyl", taper_top=0.95, taper_bottom=1.05,
    )

    # Styled Commuter Backpack + Strap Detail
    add_sculpted_part(
        "Mesh_Backpack", (0.27, 0.14, 0.34), (0, 0.165, 1.22), mat_bag, arm_obj, "Spine",
        shape="bevel_box", taper_top=0.90, taper_bottom=1.04,
    )
    add_sculpted_part(
        "Mesh_BagPocket", (0.21, 0.05, 0.14), (0, 0.235, 1.13), mat_bag, arm_obj, "Spine",
        shape="bevel_box",
    )

    # Rounded Head + Jaw Taper + Hair Cap
    add_sculpted_part(
        "Mesh_Head", (0.225, 0.24, 0.265), (0, -0.01, 1.60), mat_skin, arm_obj, "Head",
        shape="sphere",
    )
    add_sculpted_part(
        "Mesh_Hair", (0.238, 0.245, 0.165), (0, 0.012, 1.675), mat_hair, arm_obj, "Head",
        shape="sphere",
    )

    # Tapered Sleeves, Forearms & Hands
    for side, sx in (("L", -1.0), ("R", 1.0)):
        add_sculpted_part(
            f"Mesh_Shoulder_{side}", (0.115, 0.115, 0.11), (sx * 0.215, 0, 1.37), mat_shirt,
            arm_obj, f"UpperArm.{side}", shape="sphere",
        )
        add_sculpted_part(
            f"Mesh_UpperArm_{side}", (0.105, 0.105, 0.25), (sx * 0.235, 0, 1.245), mat_shirt,
            arm_obj, f"UpperArm.{side}", shape="taper_cyl", taper_top=1.04, taper_bottom=0.88,
        )
        add_sculpted_part(
            f"Mesh_LowerArm_{side}", (0.085, 0.085, 0.24), (sx * 0.245, 0, 1.005), mat_skin,
            arm_obj, f"LowerArm.{side}", shape="taper_cyl", taper_top=1.00, taper_bottom=0.82,
        )
        add_sculpted_part(
            f"Mesh_Hand_{side}", (0.075, 0.085, 0.095), (sx * 0.248, -0.01, 0.865), mat_skin,
            arm_obj, f"LowerArm.{side}", shape="sphere",
        )

    # Tapered Trousers & Sculpted Shoes
    for side, sx in (("L", -1.0), ("R", 1.0)):
        add_sculpted_part(
            f"Mesh_UpperLeg_{side}", (0.145, 0.155, 0.42), (sx * 0.105, 0, 0.68), mat_pants,
            arm_obj, f"UpperLeg.{side}", shape="taper_cyl", taper_top=1.08, taper_bottom=0.86,
        )
        add_sculpted_part(
            f"Mesh_LowerLeg_{side}", (0.115, 0.12, 0.40), (sx * 0.105, 0, 0.28), mat_pants,
            arm_obj, f"LowerLeg.{side}", shape="taper_cyl", taper_top=1.02, taper_bottom=0.80,
        )
        add_sculpted_part(
            f"Mesh_Shoe_{side}", (0.115, 0.24, 0.095), (sx * 0.105, -0.045, 0.048), mat_shoes,
            arm_obj, f"LowerLeg.{side}", shape="bevel_box", taper_top=0.88, taper_bottom=1.04,
        )

    # --- 3. Author 'Walk' and 'Idle' Skeletal Animation Clips (Exported via NLA Tracks) ---
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    walk_action = bpy.data.actions.new(name="Walk")
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = walk_action

    walk_frames = [
        (1,   0.52, -0.10, -0.48, -0.45, -0.45, 0.25,  0.48, 0.32,  0.00,  0.06),
        (7,   0.00, -0.05,  0.05, -0.62,  0.00, 0.18,  0.00, 0.18,  0.04,  0.00),
        (13, -0.48, -0.45,  0.52, -0.10,  0.48, 0.32, -0.45, 0.25,  0.00, -0.06),
        (19,  0.05, -0.62,  0.00, -0.05,  0.00, 0.18,  0.00, 0.18,  0.04,  0.00),
        (25,  0.52, -0.10, -0.48, -0.45, -0.45, 0.25,  0.48, 0.32,  0.00,  0.06),
    ]

    for (f, ll, sl, lr, sr, al, fl, ar, fr, pz, sz) in walk_frames:
        pb = arm_obj.pose.bones
        pb["Pelvis"].location = (0, 0, pz)
        pb["Pelvis"].keyframe_insert(data_path="location", frame=f)

        rotations = {
            "Spine": (0.06, 0, sz),
            "UpperLeg.L": (ll, 0, 0),
            "LowerLeg.L": (sl, 0, 0),
            "UpperLeg.R": (lr, 0, 0),
            "LowerLeg.R": (sr, 0, 0),
            "UpperArm.L": (al, 0, 0),
            "LowerArm.L": (fl, 0, 0),
            "UpperArm.R": (ar, 0, 0),
            "LowerArm.R": (fr, 0, 0),
        }
        for bname, rot in rotations.items():
            pb[bname].rotation_euler = Euler(rot, "XYZ")
            pb[bname].keyframe_insert(data_path="rotation_euler", frame=f)

    track_walk = arm_obj.animation_data.nla_tracks.new()
    track_walk.name = "Walk"
    track_walk.strips.new("Walk", 1, walk_action)

    idle_action = bpy.data.actions.new(name="Idle")
    arm_obj.animation_data.action = idle_action
    for pb in arm_obj.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_euler = Euler((0, 0, 0), "XYZ")

    idle_frames = [
        (1,  0.00,  0.00,  0.02),
        (25, 0.015, 0.05, -0.03),
        (49, 0.00,  0.00,  0.02),
    ]
    for (f, pz, head_y, arm_x) in idle_frames:
        pb = arm_obj.pose.bones
        pb["Pelvis"].location = (0, 0, pz)
        pb["Pelvis"].keyframe_insert(data_path="location", frame=f)
        pb["Head"].rotation_euler = Euler((0, 0, head_y), "XYZ")
        pb["Head"].keyframe_insert(data_path="rotation_euler", frame=f)
        pb["UpperArm.L"].rotation_euler = Euler((arm_x, 0, 0), "XYZ")
        pb["UpperArm.L"].keyframe_insert(data_path="rotation_euler", frame=f)
        pb["UpperArm.R"].rotation_euler = Euler((-arm_x, 0, 0), "XYZ")
        pb["UpperArm.R"].keyframe_insert(data_path="rotation_euler", frame=f)

    track_idle = arm_obj.animation_data.nla_tracks.new()
    track_idle.name = "Idle"
    track_idle.strips.new("Idle", 1, idle_action)
    arm_obj.animation_data.action = None

    bpy.ops.object.mode_set(mode="OBJECT")

    return save_and_export(
        "characters/char_commuter_rigged.blend",
        "characters/char_commuter_rigged.glb",
        export_animations=True,
    )


if __name__ == "__main__":
    build_rigged_commuter()
