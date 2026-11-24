"""
Animated 3D Character Asset: Rigged Stylized Harare Commuter (Pedestrian / Passenger / Vendor)
Modeled in Blender 4.5 (1.72m tall) with a full hierarchical Armature and TWO exported
glTF skeletal animation clips: 'Walk' and 'Idle'.
Exposes named PBR material slots ('Char_Skin', 'Char_Shirt', 'Char_Pants', 'Char_Shoes',
'Char_Hair', 'Char_Bag') so Three.js gives every character distinct clothing, skin tone,
and accessory variations at runtime!
"""
import math
import bpy
import bmesh
from mathutils import Vector, Euler
from common_utils import (
    reset_scene,
    make_pbr_material,
    assign_material,
    save_and_export,
)


def add_limb_mesh(name, size, location, mat, parent_armature, bone_name, is_sphere=False):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    if is_sphere:
        bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=0.5)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    else:
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=min(size) * 0.24,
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

    # Bind strictly to single bone using Armature modifier + vertex group (clean glTF skinning)
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(mesh.vertices))), 1.0, "REPLACE")

    obj.parent = parent_armature
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = parent_armature
    return obj


def build_rigged_commuter():
    reset_scene()

    mat_skin = make_pbr_material("Char_Skin", "#6B4226", roughness=0.72)
    mat_shirt = make_pbr_material("Char_Shirt", "#D98A2B", roughness=0.84)
    mat_pants = make_pbr_material("Char_Pants", "#1F2E46", roughness=0.86)
    mat_shoes = make_pbr_material("Char_Shoes", "#1B1E24", roughness=0.68)
    mat_hair = make_pbr_material("Char_Hair", "#181412", roughness=0.90)
    mat_bag = make_pbr_material("Char_Bag", "#B84A32", roughness=0.78)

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

    # --- 2. Sculpted Stylized Body Meshes Bound to Armature ---
    # Pelvis / Hips
    add_limb_mesh("Mesh_Hips", (0.34, 0.22, 0.18), (0, 0, 0.92), mat_pants, arm_obj, "Pelvis")
    # Torso / Shirt + Collar
    add_limb_mesh("Mesh_Torso", (0.38, 0.24, 0.45), (0, 0, 1.22), mat_shirt, arm_obj, "Spine")
    add_limb_mesh("Mesh_Neck", (0.11, 0.11, 0.09), (0, 0, 1.47), mat_skin, arm_obj, "Head")
    # Stylized Backpack on Back (+Y)
    add_limb_mesh("Mesh_Backpack", (0.28, 0.15, 0.34), (0, 0.17, 1.22), mat_bag, arm_obj, "Spine")

    # Head + Hair Cap
    add_limb_mesh("Mesh_Head", (0.24, 0.25, 0.27), (0, -0.01, 1.60), mat_skin, arm_obj, "Head", is_sphere=True)
    add_limb_mesh("Mesh_Hair", (0.25, 0.25, 0.16), (0, 0.01, 1.68), mat_hair, arm_obj, "Head", is_sphere=True)

    # Arms + Hands
    add_limb_mesh("Mesh_UpperArm_L", (0.11, 0.11, 0.28), (-0.24, 0, 1.26), mat_shirt, arm_obj, "UpperArm.L")
    add_limb_mesh("Mesh_LowerArm_L", (0.09, 0.09, 0.26), (-0.25, 0, 1.00), mat_skin, arm_obj, "LowerArm.L")
    add_limb_mesh("Mesh_UpperArm_R", (0.11, 0.11, 0.28), (0.24, 0, 1.26), mat_shirt, arm_obj, "UpperArm.R")
    add_limb_mesh("Mesh_LowerArm_R", (0.09, 0.09, 0.26), (0.25, 0, 1.00), mat_skin, arm_obj, "LowerArm.R")

    # Legs + Shoes
    add_limb_mesh("Mesh_UpperLeg_L", (0.14, 0.15, 0.42), (-0.11, 0, 0.68), mat_pants, arm_obj, "UpperLeg.L")
    add_limb_mesh("Mesh_LowerLeg_L", (0.11, 0.12, 0.40), (-0.11, 0, 0.28), mat_pants, arm_obj, "LowerLeg.L")
    add_limb_mesh("Mesh_Shoe_L", (0.12, 0.23, 0.10), (-0.11, -0.04, 0.05), mat_shoes, arm_obj, "LowerLeg.L")

    add_limb_mesh("Mesh_UpperLeg_R", (0.14, 0.15, 0.42), (0.11, 0, 0.68), mat_pants, arm_obj, "UpperLeg.R")
    add_limb_mesh("Mesh_LowerLeg_R", (0.11, 0.12, 0.40), (0.11, 0, 0.28), mat_pants, arm_obj, "LowerLeg.R")
    add_limb_mesh("Mesh_Shoe_R", (0.12, 0.23, 0.10), (0.11, -0.04, 0.05), mat_shoes, arm_obj, "LowerLeg.R")

    # --- 3. Author 'Walk' and 'Idle' Skeletal Animation Clips (Exported via NLA Tracks) ---
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    # Clip 1: Walk (24 frames @ 24fps = 1.0s smooth looping stride)
    walk_action = bpy.data.actions.new(name="Walk")
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = walk_action

    walk_frames = [
        # (frame, legL_x, shinL_x, legR_x, shinR_x, armL_x, foreL_x, armR_x, foreR_x, pelvis_z, spine_z)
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

    # Push Walk action to NLA track
    track_walk = arm_obj.animation_data.nla_tracks.new()
    track_walk.name = "Walk"
    track_walk.strips.new("Walk", 1, walk_action)

    # Clip 2: Idle (48 frames @ 24fps = 2.0s subtle waiting/breathing cycle)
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
