"""
Shared Blender 4.5 helper utilities for Kombi Empire 3D asset production.
Ensures consistent PBR Principled BSDF materials, UV unwrapping, smooth shading,
clean normals, editable .blend saving, and game-ready .glb export.
"""
import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler

PROJECT_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "..", "..")
)
TEX_ROOT = os.path.join(PROJECT_ROOT, "public", "assets", "textures")
MODEL_ROOT = os.path.join(PROJECT_ROOT, "public", "assets", "models")
BLEND_ROOT = os.path.join(PROJECT_ROOT, "assets", "source", "blender")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0


def ensure_dirs(*paths):
    for p in paths:
        os.makedirs(p, exist_ok=True)


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def make_pbr_material(
    name,
    color_hex="#CCCCCC",
    roughness=0.75,
    metallic=0.0,
    alpha=1.0,
    emissive_hex=None,
    emissive_strength=0.0,
    albedo_tex=None,
    bump_tex=None,
    bump_strength=0.25,
    uv_scale=(1.0, 1.0),
):
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (500, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (180, 0)
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(color_hex, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "OPAQUE"

    if emissive_hex and emissive_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emissive_hex, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emissive_strength

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_coord = None
    mapping = None
    if albedo_tex or bump_tex:
        tex_coord = nodes.new("ShaderNodeTexCoord")
        tex_coord.location = (-680, 0)
        mapping = nodes.new("ShaderNodeMapping")
        mapping.location = (-480, 0)
        mapping.inputs["Scale"].default_value = (uv_scale[0], uv_scale[1], 1.0)
        links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

    if albedo_tex and os.path.exists(albedo_tex):
        img = bpy.data.images.load(albedo_tex, check_existing=True)
        img.pack()
        tex_node = nodes.new("ShaderNodeTexImage")
        tex_node.location = (-220, 140)
        tex_node.image = img
        links.new(mapping.outputs["Vector"], tex_node.inputs["Vector"])
        links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    if bump_tex and os.path.exists(bump_tex):
        bimg = bpy.data.images.load(bump_tex, check_existing=True)
        bimg.colorspace_settings.name = "Non-Color"
        bimg.pack()
        bnode = nodes.new("ShaderNodeTexImage")
        bnode.location = (-220, -160)
        bnode.image = bimg
        bump = nodes.new("ShaderNodeBump")
        bump.location = (0, -160)
        bump.inputs["Strength"].default_value = bump_strength
        links.new(mapping.outputs["Vector"], bnode.inputs["Vector"])
        links.new(bnode.outputs["Color"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def assign_material(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def box_uv_project(obj, scale=0.35):
    """Applies clean tri-planar / box UV projection in local meters so brick/plaster tiles crisply."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def planar_face_uv(obj):
    """Maps a single-quad signboard mesh cleanly to full [0..1] UV space."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    dx = max(xs) - min(xs)
    dy = max(ys) - min(ys)
    dz = max(zs) - min(zs)
    min_x, min_y, min_z = min(xs), min(ys), min(zs)

    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            if dx >= dy and dz > 1e-4:
                u = (co.x - min_x) / max(dx, 1e-5)
                v = (co.z - min_z) / max(dz, 1e-5)
            elif dy > dx and dz > 1e-4:
                u = (co.y - min_y) / max(dy, 1e-5)
                v = (co.z - min_z) / max(dz, 1e-5)
            else:
                u = (co.x - min_x) / max(dx, 1e-5)
                v = (co.y - min_y) / max(dy, 1e-5)
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def create_box(
    name,
    size,
    location=(0, 0, 0),
    rotation=(0, 0, 0),
    mat=None,
    bevel_width=0.0,
    bevel_segments=1,
    uv_scale=0.35,
):
    """Creates a box centered in XY and resting at Z=location[2] if bottom_align not overridden (center at location)."""
    sx, sy, sz = size
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel_width > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel_width,
            segments=bevel_segments,
            affect="EDGES",
            clamp_overlap=True,
        )
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    bpy.context.collection.objects.link(obj)
    if mat:
        assign_material(obj, mat)
    box_uv_project(obj, scale=uv_scale)
    return obj


def create_cylinder(
    name,
    radius,
    depth,
    segments=16,
    location=(0, 0, 0),
    rotation=(0, 0, 0),
    mat=None,
    smooth=True,
):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    bpy.context.collection.objects.link(obj)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    if mat:
        assign_material(obj, mat)
    box_uv_project(obj, scale=0.5)
    return obj


def create_tapered_cylinder(
    name,
    radius1,
    radius2,
    depth,
    segments=12,
    location=(0, 0, 0),
    rotation=(0, 0, 0),
    mat=None,
    smooth=True,
):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius1,
        radius2=radius2,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    bpy.context.collection.objects.link(obj)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    if mat:
        assign_material(obj, mat)
    box_uv_project(obj, scale=0.5)
    return obj


def create_sign_board(name, width, height, thickness, location, rotation, sign_mat, frame_mat):
    """Creates a framed 3D signboard with a crisp textured front face."""
    frame = create_box(
        name + "_frame",
        (width + 0.08, thickness, height + 0.08),
        location=location,
        rotation=rotation,
        mat=frame_mat,
        bevel_width=0.015,
    )
    # Front face panel slightly proud of frame along -Y in local space
    rot_mat = Euler(rotation, "XYZ").to_matrix()
    offset = rot_mat @ Vector((0.0, -(thickness * 0.5 + 0.012), 0.0))
    panel = create_box(
        name + "_face",
        (width, 0.016, height),
        location=Vector(location) + offset,
        rotation=rotation,
        mat=sign_mat,
    )
    planar_face_uv(panel)
    return [frame, panel]


def create_recessed_window(
    name,
    width,
    height,
    location,
    rotation,
    frame_mat,
    glass_mat,
    sill_mat=None,
    mullions=1,
):
    """Creates an architectural window with outer frame, recessed glass, mullions, and protruding sill."""
    objs = []
    rot_m = Euler(rotation, "XYZ").to_matrix()
    base = Vector(location)

    def place(sub, size, local_off, mat, bev=0.0):
        world_pos = base + (rot_m @ Vector(local_off))
        o = create_box(sub, size, location=world_pos, rotation=rotation, mat=mat, bevel_width=bev)
        objs.append(o)

    frame_t = 0.075
    frame_d = 0.14
    # Outer 4 frame bars
    place(f"{name}_top", (width, frame_d, frame_t), (0, 0, height / 2 - frame_t / 2), frame_mat)
    place(f"{name}_bot", (width, frame_d, frame_t), (0, 0, -height / 2 + frame_t / 2), frame_mat)
    place(f"{name}_l", (frame_t, frame_d, height), (-width / 2 + frame_t / 2, 0, 0), frame_mat)
    place(f"{name}_r", (frame_t, frame_d, height), (width / 2 - frame_t / 2, 0, 0), frame_mat)

    # Mullion divider(s)
    for i in range(1, mullions + 1):
        u = -width / 2 + (width * i) / (mullions + 1)
        place(f"{name}_m{i}", (0.045, frame_d * 0.85, height - frame_t), (u, 0.01, 0), frame_mat)

    # Recessed glass pane
    place(f"{name}_glass", (width - frame_t * 1.4, 0.025, height - frame_t * 1.4), (0, 0.035, 0), glass_mat)

    # Protruding concrete/terracotta sill below window
    if sill_mat:
        place(
            f"{name}_sill",
            (width + 0.14, 0.24, 0.08),
            (0, -0.05, -height / 2 - 0.03),
            sill_mat,
            bev=0.012,
        )
    return objs


def create_ac_unit(name, location, rotation, body_mat, dark_mat):
    """Creates a realistic wall-mounted exterior AC condenser box with fan grille and brackets."""
    rot_m = Euler(rotation, "XYZ").to_matrix()
    base = Vector(location)
    objs = []

    def add(sub, size, local_off, mat, bev=0.0):
        o = create_box(sub, size, location=base + (rot_m @ Vector(local_off)), rotation=rotation, mat=mat, bevel_width=bev)
        objs.append(o)

    add(f"{name}_box", (0.78, 0.34, 0.54), (0, 0, 0), body_mat, bev=0.02)
    add(f"{name}_grille", (0.42, 0.04, 0.40), (-0.11, -0.17, 0), dark_mat)
    add(f"{name}_br1", (0.05, 0.36, 0.05), (-0.28, 0.02, -0.29), dark_mat)
    add(f"{name}_br2", (0.05, 0.36, 0.05), (0.28, 0.02, -0.29), dark_mat)
    return objs


def create_drainpipe(name, x, y, z_bottom, z_top, mat):
    """Creates a vertical exterior rainwater downpipe with wall straps and bottom spout."""
    h = z_top - z_bottom
    objs = []
    objs.append(
        create_cylinder(
            f"{name}_pipe",
            radius=0.055,
            depth=h,
            segments=10,
            location=(x, y, z_bottom + h * 0.5),
            mat=mat,
        )
    )
    # Wall mounting collars
    steps = max(2, int(h / 2.4))
    for i in range(steps):
        cz = z_bottom + 0.6 + i * (h - 1.0) / max(1, steps - 1)
        objs.append(
            create_cylinder(
                f"{name}_clamp_{i}",
                radius=0.075,
                depth=0.06,
                segments=10,
                location=(x, y, cz),
                mat=mat,
            )
        )
    return objs


def join_meshes_for_drawcall_batching():
    """
    Joins all static MESH objects in the scene into a single multi-material mesh
    (preserving every named PBR material slot, UV map, and smooth normal) while
    guaranteeing the final object's pivot origin stays strictly at world (0, 0, 0)
    so Z=0 always aligns to true ground level in Three.js!
    """
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if len(meshes) <= 1:
        return
    # Skip origin reset for skinned meshes bound to an armature
    has_armature = any(
        any(mod.type == "ARMATURE" for mod in m.modifiers) for m in meshes
    )
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    if not has_armature:
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def save_and_export(blend_rel_path, glb_rel_path, export_animations=False):
    blend_path = os.path.join(BLEND_ROOT, blend_rel_path)
    glb_path = os.path.join(MODEL_ROOT, glb_rel_path)
    ensure_dirs(os.path.dirname(blend_path), os.path.dirname(glb_path))

    # Save fully editable multi-object .blend source BEFORE batching static draw calls for runtime GLB!
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    # Batch meshes into single multi-material mesh (or single skinned mesh for rigged characters) for GLB runtime efficiency
    join_meshes_for_drawcall_batching()

    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_yup=True,
        export_apply=not export_animations,
        export_animations=export_animations,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=82,
        export_texcoords=True,
        export_normals=True,
    )

    # Compute exact triangle & material stats for Asset Specification inventory
    tri_count = 0
    mat_names = set()
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            deps = bpy.context.evaluated_depsgraph_get()
            eval_obj = obj.evaluated_get(deps)
            me = eval_obj.to_mesh()
            me.calc_loop_triangles()
            tri_count += len(me.loop_triangles)
            eval_obj.to_mesh_clear()
            for slot in obj.material_slots:
                if slot.material:
                    mat_names.add(slot.material.name)

    size_kb = os.path.getsize(glb_path) / 1024.0
    print(
        f"[ASSET_EXPORT] {glb_rel_path} | tris={tri_count} | mats={len(mat_names)} | size={size_kb:.1f}KB | blend={blend_rel_path}"
    )
    return {"tris": tri_count, "materials": len(mat_names), "size_kb": round(size_kb, 1)}
