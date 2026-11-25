"""
KE-D1-VR Blender Source Preview & Side-by-Side Comparison Sheet Renderer.
Opens the authored `.blend` files directly in Blender 4.2.16 LTS (mounting each generation's
matching `.blend` wheels at the exact sockets), renders clean studio EEVEE/Cycles previews:
  - Per-generation Front Ortho, Front 3/4, Side Ortho, Rear 3/4, Rear Ortho, and Interior views
  - Side-by-side 3-generation Comparison Sheets (Front Ortho, Side Ortho, Front 3/4)
Output: docs/reports/screenshots/ke-d1-vr/blender/
"""
import os
import sys
import math
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common_utils import PROJECT_ROOT, BLEND_ROOT, ensure_dirs, reset_scene, make_pbr_material, create_box

OUT_DIR = os.path.join(PROJECT_ROOT, "docs", "reports", "screenshots", "ke-d1-vr", "blender")
ensure_dirs(OUT_DIR)

VEHICLES = [
    {
        "id": "h100",
        "label": "1998 H100",
        "blend": os.path.join(BLEND_ROOT, "vehicles", "hiace_old_h100.blend"),
        "wheel_blend": os.path.join(BLEND_ROOT, "components", "wheel_steel.blend"),
        "primary": "#F2EDE1",
        "stripe": "#D98A2B",
        "accent": "#245C43",
        "wheel_x": 0.78,
        "wheel_z": 0.34,
        "front_y": -1.36,
        "rear_y": 1.34,
    },
    {
        "id": "h200",
        "label": "2007 H200 Siyaya",
        "blend": os.path.join(BLEND_ROOT, "vehicles", "hiace_standard_h200.blend"),
        "wheel_blend": os.path.join(BLEND_ROOT, "components", "wheel_alloy.blend"),
        "primary": "#F5F2EA",
        "stripe": "#E6A822",
        "accent": "#1E3A5F",
        "wheel_x": 0.83,
        "wheel_z": 0.34,
        "front_y": -1.44,
        "rear_y": 1.48,
    },
    {
        "id": "quantum",
        "label": "2018+ Quantum H300",
        "blend": os.path.join(BLEND_ROOT, "vehicles", "hiace_newer_quantum.blend"),
        "wheel_blend": os.path.join(BLEND_ROOT, "components", "wheel_premium.blend"),
        "primary": "#E2E7EE",
        "stripe": "#1D3557",
        "accent": "#D98A2B",
        "wheel_x": 0.86,
        "wheel_z": 0.35,
        "front_y": -1.56,
        "rear_y": 1.46,
    },
]


def hex_to_linear_rgba(hex_str):
    h = hex_str.lstrip("#")
    def conv(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (conv(int(h[0:2], 16)), conv(int(h[2:4], 16)), conv(int(h[4:6], 16)), 1.0)


def append_blend_objects(blend_path, offset_x=0.0, tint_spec=None):
    """Appends all MESH objects from an authored .blend file and parents them under an empty."""
    parent = bpy.data.objects.new("Root_" + os.path.basename(blend_path), None)
    parent.location = (offset_x, 0.0, 0.0)
    bpy.context.collection.objects.link(parent)

    with bpy.data.libraries.load(blend_path, link=False) as (data_from, data_to):
        data_to.objects = [name for name in data_from.objects]

    objs = []
    for obj in data_to.objects:
        if obj is None or obj.type != "MESH":
            continue
        bpy.context.collection.objects.link(obj)
        obj.parent = parent
        objs.append(obj)
        if tint_spec:
            for slot in obj.material_slots:
                m = slot.material
                if not m or not m.use_nodes:
                    continue
                bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                if not bsdf:
                    continue
                if m.name.startswith("Kombi_PrimaryPaint"):
                    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(tint_spec["primary"])
                    if "Coat Weight" in bsdf.inputs:
                        bsdf.inputs["Coat Weight"].default_value = 0.85
                elif m.name.startswith("Kombi_StripePaint"):
                    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(tint_spec["stripe"])
                elif m.name.startswith("Kombi_AccentTrim"):
                    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(tint_spec["accent"])
    return parent, objs


def mount_wheels_from_blend(parent, spec):
    """Mounts all 4 wheels from the wheel .blend at the exact axle coordinates."""
    placements = [
        (-spec["wheel_x"], spec["front_y"], spec["wheel_z"], 0.0),
        (spec["wheel_x"],  spec["front_y"], spec["wheel_z"], math.pi),
        (-spec["wheel_x"], spec["rear_y"],  spec["wheel_z"], 0.0),
        (spec["wheel_x"],  spec["rear_y"],  spec["wheel_z"], math.pi),
    ]
    for i, (wx, wy, wz, rot_z) in enumerate(placements):
        w_root, _ = append_blend_objects(spec["wheel_blend"], offset_x=0.0)
        w_root.parent = parent
        w_root.location = (wx, wy, wz)
        w_root.rotation_euler = (0.0, 0.0, rot_z)


def setup_studio_scene(width=960, height=600):
    scene = bpy.context.scene
    # Use Cycles CPU with fast denoising (16 samples) OR EEVEE Next - Cycles CPU works reliably headless!
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"

    # Soft bright architectural studio world background
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.36, 0.40, 0.46, 1.0)
        bg.inputs["Strength"].default_value = 0.95

    # Studio seamless matte ground plane
    floor_mat = make_pbr_material("StudioFloor", "#B8BFC9", roughness=0.68, metallic=0.04)
    create_box("Studio_Floor", (40.0, 40.0, 0.2), (0, 0, -0.10), mat=floor_mat)

    # Three-point studio area lighting
    def add_area_light(name, loc, rot_deg, energy, size, color=(1.0, 0.98, 0.94)):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        bpy.context.collection.objects.link(lo)

    add_area_light("KeyLight", (-6.0, -7.0, 8.0), (50, 0, -40), 1600, 6.0, (1.0, 0.97, 0.92))
    add_area_light("FillLight", (7.5, -4.5, 5.5), (60, 0, 55), 850, 7.0, (0.88, 0.94, 1.0))
    add_area_light("RimLight", (2.0, 8.5, 6.0), (55, 0, 165), 1100, 6.5, (1.0, 0.95, 0.88))

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def point_camera(cam_obj, location, target, ortho=False, ortho_scale=6.4, lens=52.0):
    cam_obj.location = Vector(location)
    direction = Vector(target) - Vector(location)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    if ortho:
        cam_obj.data.type = "ORTHO"
        cam_obj.data.ortho_scale = ortho_scale
    else:
        cam_obj.data.type = "PERSP"
        cam_obj.data.lens = lens


def render_comparison_sheets():
    """Renders all 3 generations side-by-side at identical scale & lighting."""
    reset_scene()
    cam = setup_studio_scene(width=1440, height=580)

    offsets = [-3.1, 0.0, 3.1]
    for spec, ox in zip(VEHICLES, offsets):
        root, _ = append_blend_objects(spec["blend"], offset_x=ox, tint_spec=spec)
        mount_wheels_from_blend(root, spec)

    # 1. Side-by-side Front Orthographic Comparison
    point_camera(cam, (0.0, -14.0, 1.15), (0.0, 0.0, 1.15), ortho=True, ortho_scale=9.8)
    bpy.context.scene.render.filepath = os.path.join(OUT_DIR, "comparison_front_ortho.png")
    bpy.ops.render.render(write_still=True)

    # 2. Side-by-side Front 3/4 Perspective Comparison
    point_camera(cam, (-5.8, -11.2, 2.95), (0.0, -0.1, 1.05), ortho=False, lens=50.0)
    bpy.context.scene.render.filepath = os.path.join(OUT_DIR, "comparison_front34.png")
    bpy.ops.render.render(write_still=True)

    # 3. Side-by-side Rear 3/4 Perspective Comparison
    point_camera(cam, (5.8, 11.2, 2.95), (0.0, 0.1, 1.05), ortho=False, lens=50.0)
    bpy.context.scene.render.filepath = os.path.join(OUT_DIR, "comparison_rear34.png")
    bpy.ops.render.render(write_still=True)

    # 4. Side Orthographic Stacked Lineup (spaced along Y so all 3 exact side profiles show cleanly!)
    reset_scene()
    cam = setup_studio_scene(width=1440, height=620)
    y_offsets = [-6.2, 0.0, 6.2]
    for spec, oy in zip(VEHICLES, y_offsets):
        root, _ = append_blend_objects(spec["blend"], offset_x=0.0, tint_spec=spec)
        root.location = (0.0, oy, 0.0)
        mount_wheels_from_blend(root, spec)
    point_camera(cam, (-18.0, 0.0, 1.25), (0.0, 0.0, 1.25), ortho=True, ortho_scale=18.5)
    bpy.context.scene.render.filepath = os.path.join(OUT_DIR, "comparison_side_ortho.png")
    bpy.ops.render.render(write_still=True)

    print("[KE-D1-VR] Rendered all Blender source comparison sheets!")


if __name__ == "__main__":
    render_comparison_sheets()
