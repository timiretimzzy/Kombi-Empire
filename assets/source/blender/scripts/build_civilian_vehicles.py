"""
Kombi Empire — Blender 4.5 Civilian Traffic Vehicle Production Pipeline
------------------------------------------------------------------------
Replaces all primitive box traffic with four sculpted, automotive-proportioned
Zimbabwean civilian vehicles built in organized Blender collections:

  1. civ_honda_fit      (3.92m L x 1.70m W x 1.52m H — Harare compact hatchback)
  2. civ_corolla_sedan  (4.54m L x 1.76m W x 1.46m H — Harare 3-box sedan)
  3. civ_hilux_bakkie   (5.26m L x 1.86m W x 1.78m H — Zimbabwean double-cab bakkie)
  4. civ_isuzu_truck    (6.20m L x 2.16m W x 2.72m H — Harare NPR commercial delivery truck)

Coordinate convention matches build_kombis_modular.py:
  - Blender -Y = Forward nose  -> Three.js +Z forward after glTF export
  - Blender +Z = Up            -> Three.js +Y up, ground pivot Z = 0.0m
  - Named paint slot `Civ_BodyPaint` allows per-instance colour variation in Three.js.
"""
import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common_utils import (
    reset_scene,
    make_pbr_material,
    create_box,
    create_cylinder,
    assign_material,
    box_uv_project,
    save_and_export,
)


def get_or_create_collection(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def move_to_collection(obj, col_name):
    col = get_or_create_collection(col_name)
    for existing in list(obj.users_collection):
        existing.objects.unlink(obj)
    col.objects.link(obj)


def smooth_sharp(obj, angle_deg=36.0):
    for p in obj.data.polygons:
        p.use_smooth = True
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mod = obj.modifiers.new(name="SmoothAngle", type="EDGE_SPLIT")
    mod.split_angle = math.radians(angle_deg)
    mod.use_edge_angle = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)


def make_civilian_materials(paint_hex="#D6DCE3"):
    return {
        "body": make_pbr_material("Civ_BodyPaint", paint_hex, roughness=0.22, metallic=0.20),
        "trim": make_pbr_material("Civ_BlackTrim", "#1B1F26", roughness=0.68, metallic=0.04),
        "chrome": make_pbr_material("Civ_Chrome", "#E4ECF4", roughness=0.12, metallic=0.95),
        "glass": make_pbr_material("Civ_Glass", "#1A2B3D", roughness=0.05, metallic=0.14),
        "interior": make_pbr_material("Civ_Interior", "#242932", roughness=0.86, metallic=0.0),
        "rubber": make_pbr_material("Civ_TyreRubber", "#15181E", roughness=0.84, metallic=0.0),
        "rim": make_pbr_material("Civ_AlloyRim", "#C9D3DE", roughness=0.24, metallic=0.88),
        "headlight": make_pbr_material(
            "Civ_Headlight", "#FFF8E4", roughness=0.08, metallic=0.12,
            emissive_hex="#FFECC0", emissive_strength=0.95,
        ),
        "taillight": make_pbr_material(
            "Civ_Taillight", "#C62222", roughness=0.14, metallic=0.06,
            emissive_hex="#EF4444", emissive_strength=0.90,
        ),
        "indicator": make_pbr_material(
            "Civ_Indicator", "#E07B12", roughness=0.16, metallic=0.05,
            emissive_hex="#F59E0B", emissive_strength=0.55,
        ),
        "plate": make_pbr_material("Civ_PlateYellow", "#EAB949", roughness=0.40, metallic=0.10),
        "cargo": make_pbr_material("Civ_CargoWhite", "#E9E5DB", roughness=0.48, metallic=0.08),
        "chevron": make_pbr_material("Civ_HazardRed", "#B91C1C", roughness=0.42, metallic=0.05),
    }


def create_lofted_car_body(name, sections, mat, col_name="Vehicle_Body"):
    """
    Creates a smooth sculpted automotive body shell from cross-section slices along Y.
    Each section is (y, half_w_bottom, z_bottom, half_w_belt, z_belt, half_w_roof, z_roof).
    """
    bm = bmesh.new()
    rings = []
    for y, hwb, zb, hwm, zm, hwr, zr in sections:
        # 8-point symmetric automotive profile ring (clockwise looking from -Y)
        pts = [
            (-hwb * 0.90, y, zb),
            (-hwb, y, zb + (zm - zb) * 0.25),
            (-hwm, y, zm),
            (-hwr, y, zr),
            (hwr, y, zr),
            (hwm, y, zm),
            (hwb, y, zb + (zm - zb) * 0.25),
            (hwb * 0.90, y, zb),
        ]
        rings.append([bm.verts.new(Vector(p)) for p in pts])

    n = len(rings[0])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    # Cap front & rear faces
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, mat)
    box_uv_project(obj, scale=0.6)
    smooth_sharp(obj, angle_deg=38.0)
    move_to_collection(obj, col_name)
    return obj


def add_sculpted_wheel(prefix, x, y, radius, width, mats):
    """Creates a realistic tyre + recessed alloy wheel rim + hubcap + wheel arch liner."""
    sign = 1.0 if x > 0 else -1.0
    # Outer tyre with slight bevel feel
    tyre = create_cylinder(
        f"{prefix}_Tyre",
        radius=radius,
        depth=width,
        segments=20,
        location=(x, y, radius),
        rotation=(0, math.pi / 2, 0),
        mat=mats["rubber"],
    )
    smooth_sharp(tyre, 42.0)
    move_to_collection(tyre, "Vehicle_Wheels")

    # Recessed alloy rim barrel
    rim = create_cylinder(
        f"{prefix}_Rim",
        radius=radius * 0.64,
        depth=width + 0.015,
        segments=16,
        location=(x + sign * 0.006, y, radius),
        rotation=(0, math.pi / 2, 0),
        mat=mats["rim"],
    )
    smooth_sharp(rim, 36.0)
    move_to_collection(rim, "Vehicle_Wheels")

    # 5-spoke sculpted hub center
    hub = create_cylinder(
        f"{prefix}_Hub",
        radius=radius * 0.22,
        depth=width + 0.032,
        segments=12,
        location=(x + sign * 0.012, y, radius),
        rotation=(0, math.pi / 2, 0),
        mat=mats["trim"],
    )
    move_to_collection(hub, "Vehicle_Wheels")

    # Dark wheel arch liner recessed behind wheel
    arch = create_cylinder(
        f"{prefix}_ArchLiner",
        radius=radius + 0.055,
        depth=width * 0.92,
        segments=14,
        location=(x - sign * 0.06, y, radius + 0.03),
        rotation=(0, math.pi / 2, 0),
        mat=mats["trim"],
    )
    move_to_collection(arch, "Vehicle_Wheels")


def add_mirrors_lights_plates(prefix, half_w, front_y, rear_y, nose_z, tail_z, mirror_y, mirror_z, mats):
    """Adds wing mirrors, recessed headlights/taillights, grille, bumpers & license plates."""
    # Wing mirrors
    for side, sx in (("L", -1.0), ("R", 1.0)):
        stalk = create_box(
            f"{prefix}_MirrorStalk_{side}", (0.12, 0.05, 0.04),
            location=(sx * (half_w - 0.02), mirror_y, mirror_z),
            mat=mats["trim"],
        )
        housing = create_box(
            f"{prefix}_MirrorCap_{side}", (0.14, 0.09, 0.10),
            location=(sx * (half_w + 0.07), mirror_y + 0.02, mirror_z + 0.02),
            mat=mats["body"], bevel_width=0.02,
        )
        move_to_collection(stalk, "Vehicle_Trim")
        move_to_collection(housing, "Vehicle_Trim")

        # Headlights + amber corner indicators
        hl = create_box(
            f"{prefix}_Headlight_{side}", (0.34, 0.08, 0.16),
            location=(sx * (half_w * 0.64), front_y + 0.02, nose_z),
            mat=mats["headlight"], bevel_width=0.015,
        )
        ind = create_box(
            f"{prefix}_FrontIndicator_{side}", (0.10, 0.07, 0.14),
            location=(sx * (half_w * 0.86), front_y + 0.05, nose_z),
            mat=mats["indicator"], bevel_width=0.01,
        )
        # Taillights
        tl = create_box(
            f"{prefix}_Taillight_{side}", (0.34, 0.08, 0.18),
            location=(sx * (half_w * 0.68), rear_y - 0.02, tail_z),
            mat=mats["taillight"], bevel_width=0.015,
        )
        move_to_collection(hl, "Vehicle_Lights")
        move_to_collection(ind, "Vehicle_Lights")
        move_to_collection(tl, "Vehicle_Lights")

    # Front chrome/dark radiator grille
    grille = create_box(
        f"{prefix}_FrontGrille", (half_w * 0.86, 0.07, 0.19),
        location=(0, front_y + 0.01, nose_z - 0.02),
        mat=mats["trim"], bevel_width=0.012,
    )
    bar = create_box(
        f"{prefix}_GrilleChromeBar", (half_w * 0.80, 0.08, 0.035),
        location=(0, front_y, nose_z + 0.01),
        mat=mats["chrome"],
    )
    # Front & rear bumpers
    f_bump = create_box(
        f"{prefix}_FrontBumper", (half_w * 1.98, 0.22, 0.24),
        location=(0, front_y + 0.05, nose_z - 0.24),
        mat=mats["trim"], bevel_width=0.035,
    )
    r_bump = create_box(
        f"{prefix}_RearBumper", (half_w * 1.98, 0.22, 0.25),
        location=(0, rear_y - 0.05, tail_z - 0.26),
        mat=mats["trim"], bevel_width=0.035,
    )
    # Zimbabwean rear yellow & front white/yellow plates
    f_plate = create_box(
        f"{prefix}_FrontPlate", (0.44, 0.025, 0.11),
        location=(0, front_y - 0.055, nose_z - 0.22),
        mat=mats["plate"],
    )
    r_plate = create_box(
        f"{prefix}_RearPlate", (0.44, 0.025, 0.11),
        location=(0, rear_y + 0.045, tail_z - 0.16),
        mat=mats["plate"],
    )
    for o in (grille, bar, f_bump, r_bump, f_plate, r_plate):
        move_to_collection(o, "Vehicle_Trim")


def build_honda_fit():
    reset_scene()
    mats = make_civilian_materials("#D2D8E0")
    # Compact Harare hatchback (3.92m L x 1.70m W x 1.52m H)
    sections = [
        (-1.96, 0.68, 0.24, 0.72, 0.64, 0.62, 0.72),  # Front nose
        (-1.68, 0.80, 0.22, 0.82, 0.78, 0.72, 0.86),  # Bonnet front
        (-1.12, 0.84, 0.22, 0.85, 0.88, 0.74, 0.96),  # Base of windshield
        (-0.52, 0.84, 0.22, 0.85, 0.90, 0.64, 1.48),  # Front roofline
        (0.86,  0.84, 0.22, 0.85, 0.92, 0.63, 1.50),  # Rear roofline
        (1.62,  0.82, 0.24, 0.83, 0.94, 0.66, 1.40),  # Hatch upper
        (1.94,  0.72, 0.28, 0.76, 0.86, 0.68, 0.96),  # Rear tailgate
    ]
    create_lofted_car_body("HondaFit_BodyShell", sections, mats["body"])

    # Sculpted exterior greenhouse glass sitting cleanly flush/proud of the cabin pillars
    glass_sections = [
        (-1.14, 0.78, 0.94, 0.78, 0.96, 0.75, 0.98),
        (-0.52, 0.87, 0.93, 0.82, 1.18, 0.665, 1.44),
        (0.86,  0.87, 0.95, 0.82, 1.20, 0.655, 1.46),
        (1.64,  0.84, 0.96, 0.80, 1.18, 0.68, 1.38),
    ]
    create_lofted_car_body("HondaFit_GreenhouseGlass", glass_sections, mats["glass"], "Vehicle_Glass")
    # Crisp painted roof cap sitting cleanly over the greenhouse
    roof_cap = create_box("HondaFit_RoofCap", (1.26, 1.42, 0.08), location=(0, 0.18, 1.48), mat=mats["body"], bevel_width=0.025)
    move_to_collection(roof_cap, "Vehicle_Body")

    # Roof hatch spoiler
    spoiler = create_box(
        "HondaFit_RearSpoiler", (1.18, 0.24, 0.06),
        location=(0, 1.66, 1.45), rotation=(math.radians(12), 0, 0),
        mat=mats["body"], bevel_width=0.015,
    )
    move_to_collection(spoiler, "Vehicle_Trim")

    for side, sx in (("FL", -0.78), ("FR", 0.78), ("RL", -0.78), ("RR", 0.78)):
        wy = -1.24 if side.startswith("F") else 1.22
        add_sculpted_wheel(f"HondaFit_{side}", sx, wy, radius=0.30, width=0.20, mats=mats)

    add_mirrors_lights_plates("HondaFit", 0.84, -1.96, 1.94, 0.66, 0.82, -0.78, 0.96, mats)
    return save_and_export("vehicles/civ_honda_fit.blend", "vehicles/civ_honda_fit.glb")


def build_corolla_sedan():
    reset_scene()
    mats = make_civilian_materials("#C7CFD9")
    # Classic Harare 3-box sedan (4.54m L x 1.76m W x 1.46m H)
    sections = [
        (-2.27, 0.72, 0.22, 0.78, 0.64, 0.66, 0.72),  # Front nose
        (-1.82, 0.84, 0.20, 0.86, 0.78, 0.76, 0.84),  # Mid bonnet
        (-1.12, 0.86, 0.20, 0.88, 0.86, 0.78, 0.90),  # Cowl / windshield base
        (-0.42, 0.86, 0.20, 0.88, 0.88, 0.64, 1.44),  # Front roof
        (0.68,  0.86, 0.20, 0.88, 0.90, 0.63, 1.45),  # Rear roof
        (1.42,  0.85, 0.22, 0.86, 0.92, 0.74, 0.96),  # Boot deck front
        (2.14,  0.80, 0.24, 0.82, 0.88, 0.72, 0.94),  # Boot lip
        (2.27,  0.72, 0.26, 0.76, 0.80, 0.68, 0.88),  # Rear fascia
    ]
    create_lofted_car_body("Corolla_BodyShell", sections, mats["body"])

    glass_sections = [
        (-1.14, 0.81, 0.89, 0.81, 0.91, 0.78, 0.93),
        (-0.42, 0.89, 0.90, 0.82, 1.18, 0.665, 1.40),
        (0.68,  0.89, 0.91, 0.82, 1.18, 0.655, 1.41),
        (1.44,  0.86, 0.93, 0.82, 0.98, 0.75, 1.00),
    ]
    create_lofted_car_body("Corolla_GreenhouseGlass", glass_sections, mats["glass"], "Vehicle_Glass")
    roof_cap = create_box("Corolla_RoofCap", (1.28, 1.14, 0.08), location=(0, 0.13, 1.43), mat=mats["body"], bevel_width=0.025)
    move_to_collection(roof_cap, "Vehicle_Body")

    # Side beltline chrome strip
    for side, sx in (("L", -1.0), ("R", 1.0)):
        trim = create_box(
            f"Corolla_SideTrim_{side}", (0.03, 2.35, 0.045),
            location=(sx * 0.885, 0.02, 0.62),
            mat=mats["chrome"],
        )
        move_to_collection(trim, "Vehicle_Trim")

    for side, sx in (("FL", -0.82), ("FR", 0.82), ("RL", -0.82), ("RR", 0.82)):
        wy = -1.38 if side.startswith("F") else 1.32
        add_sculpted_wheel(f"Corolla_{side}", sx, wy, radius=0.31, width=0.21, mats=mats)

    add_mirrors_lights_plates("Corolla", 0.87, -2.27, 2.27, 0.64, 0.78, -0.70, 0.94, mats)
    return save_and_export("vehicles/civ_corolla_sedan.blend", "vehicles/civ_corolla_sedan.glb")


def build_hilux_bakkie():
    reset_scene()
    mats = make_civilian_materials("#D8D4C9")
    # Zimbabwean Toyota Hilux Double-Cab Bakkie (5.26m L x 1.86m W x 1.78m H)
    # Cab + front bonnet
    cab_sections = [
        (-2.62, 0.78, 0.36, 0.86, 0.92, 0.78, 1.02),  # High bluff front nose
        (-2.05, 0.90, 0.34, 0.92, 1.04, 0.82, 1.12),  # Long muscular hood
        (-1.26, 0.91, 0.34, 0.93, 1.10, 0.82, 1.16),  # Windshield base
        (-0.62, 0.91, 0.34, 0.93, 1.12, 0.72, 1.76),  # Front roof
        (0.66,  0.91, 0.34, 0.93, 1.12, 0.72, 1.76),  # Rear double-cab roof
        (0.84,  0.90, 0.34, 0.92, 1.10, 0.76, 1.72),  # Rear cab wall
    ]
    create_lofted_car_body("Hilux_CabBody", cab_sections, mats["body"])

    # Open cargo load bed (separate body walls + dark ribbed bed floor)
    bed_floor = create_box("Hilux_BedFloor", (1.68, 1.66, 0.18), location=(0, 1.74, 0.70), mat=mats["trim"])
    bed_l = create_box("Hilux_BedSide_L", (0.14, 1.76, 0.66), location=(-0.84, 1.74, 0.86), mat=mats["body"], bevel_width=0.025)
    bed_r = create_box("Hilux_BedSide_R", (0.14, 1.76, 0.66), location=(0.84, 1.74, 0.86), mat=mats["body"], bevel_width=0.025)
    tailgate = create_box("Hilux_Tailgate", (1.82, 0.12, 0.64), location=(0, 2.58, 0.86), mat=mats["body"], bevel_width=0.025)
    for o in (bed_floor, bed_l, bed_r, tailgate):
        move_to_collection(o, "Vehicle_Body")

    # Cab glasshouse sitting cleanly flush/proud of the double-cab pillars
    glass_sections = [
        (-1.28, 0.84, 1.14, 0.84, 1.16, 0.82, 1.19),
        (-0.62, 0.94, 1.14, 0.87, 1.44, 0.745, 1.71),
        (0.66,  0.94, 1.14, 0.87, 1.44, 0.745, 1.71),
        (0.86,  0.88, 1.14, 0.84, 1.42, 0.77, 1.66),
    ]
    create_lofted_car_body("Hilux_CabGlass", glass_sections, mats["glass"], "Vehicle_Glass")
    roof_cap = create_box("Hilux_RoofCap", (1.44, 1.32, 0.08), location=(0, 0.02, 1.74), mat=mats["body"], bevel_width=0.025)
    move_to_collection(roof_cap, "Vehicle_Body")

    # Chrome sports roll-bar + side running boards + tubular front nudge bar
    for side, sx in (("L", -1.0), ("R", 1.0)):
        upright = create_cylinder(f"Hilux_RollBarUpright_{side}", 0.042, 0.62, 10, (sx * 0.72, 1.04, 1.48), mat=mats["chrome"])
        brace = create_cylinder(f"Hilux_RollBarBrace_{side}", 0.036, 0.78, 10, (sx * 0.72, 1.38, 1.46), rotation=(math.radians(48), 0, 0), mat=mats["chrome"])
        step = create_box(f"Hilux_SideStep_{side}", (0.14, 1.72, 0.07), location=(sx * 0.96, -0.22, 0.36), mat=mats["trim"], bevel_width=0.015)
        nudge_post = create_cylinder(f"Hilux_NudgePost_{side}", 0.032, 0.34, 10, (sx * 0.38, -2.72, 0.74), mat=mats["chrome"])
        move_to_collection(upright, "Vehicle_Trim")
        move_to_collection(brace, "Vehicle_Trim")
        move_to_collection(step, "Vehicle_Trim")
        move_to_collection(nudge_post, "Vehicle_Trim")

    roll_top = create_cylinder("Hilux_RollBarTop", 0.044, 1.48, 10, (0, 1.04, 1.78), rotation=(0, math.pi / 2, 0), mat=mats["chrome"])
    bullbar = create_cylinder("Hilux_FrontNudgeTop", 0.034, 0.84, 10, (0, -2.72, 0.90), rotation=(0, math.pi / 2, 0), mat=mats["chrome"])
    move_to_collection(roll_top, "Vehicle_Trim")
    move_to_collection(bullbar, "Vehicle_Trim")

    for side, sx in (("FL", -0.88), ("FR", 0.88), ("RL", -0.88), ("RR", 0.88)):
        wy = -1.64 if side.startswith("F") else 1.56
        add_sculpted_wheel(f"Hilux_{side}", sx, wy, radius=0.38, width=0.26, mats=mats)

    add_mirrors_lights_plates("Hilux", 0.92, -2.62, 2.62, 0.90, 0.88, -0.82, 1.24, mats)
    return save_and_export("vehicles/civ_hilux_bakkie.blend", "vehicles/civ_hilux_bakkie.glb")


def build_isuzu_truck():
    reset_scene()
    mats = make_civilian_materials("#EAECEB")
    # Harare commercial Isuzu NPR cab-over delivery truck (6.20m L x 2.16m W x 2.74m H)
    cab_sections = [
        (-3.08, 0.94, 0.42, 0.98, 1.22, 0.86, 1.38),  # Flat cab-over nose
        (-2.82, 1.00, 0.42, 1.02, 1.32, 0.88, 2.18),  # Steep windshield
        (-1.42, 1.00, 0.42, 1.02, 1.34, 0.90, 2.24),  # Rear of cab
        (-1.26, 0.98, 0.42, 1.00, 1.32, 0.90, 2.20),  # Cab backplate
    ]
    create_lofted_car_body("Isuzu_CabShell", cab_sections, mats["body"])

    cab_glass = [
        (-2.96, 1.01, 1.36, 0.99, 1.76, 0.89, 2.12),
        (-1.46, 1.03, 1.38, 1.01, 1.78, 0.91, 2.14),
    ]
    create_lofted_car_body("Isuzu_CabGlass", cab_glass, mats["glass"], "Vehicle_Glass")
    cab_roof = create_box("Isuzu_CabRoof", (1.82, 1.45, 0.12), location=(0, -2.12, 2.22), mat=mats["body"], bevel_width=0.03)
    move_to_collection(cab_roof, "Vehicle_Body")

    # Steel chassis rails + corrugated aluminum cargo box
    chassis = create_box("Isuzu_ChassisFrame", (1.15, 4.45, 0.24), location=(0, 0.65, 0.56), mat=mats["trim"])
    cargo = create_box("Isuzu_CargoBox", (2.14, 4.18, 1.92), location=(0, 0.98, 1.78), mat=mats["cargo"], bevel_width=0.04)
    roof_deflector = create_box("Isuzu_AeroDeflector", (1.64, 0.68, 0.42), location=(0, -2.08, 2.40), rotation=(math.radians(-18), 0, 0), mat=mats["body"], bevel_width=0.04)
    # Side ribs on cargo box for genuine silhouette detail
    for i, ry in enumerate((-0.7, 0.0, 0.7, 1.4, 2.1, 2.7)):
        for side, sx in (("L", -1.0), ("R", 1.0)):
            rib = create_box(f"Isuzu_CargoRib_{side}_{i}", (0.04, 0.06, 1.84), location=(sx * 1.08, ry, 1.78), mat=mats["rim"])
            move_to_collection(rib, "Vehicle_Trim")
    # Reflective rear hazard chevron strip
    chevron = create_box("Isuzu_RearHazardBar", (1.96, 0.05, 0.16), location=(0, 3.09, 0.96), mat=mats["chevron"])
    for o in (chassis, cargo, roof_deflector, chevron):
        move_to_collection(o, "Vehicle_Body")

    for side, sx in (("FL", -0.96), ("FR", 0.96), ("RL", -0.96), ("RR", 0.96)):
        wy = -2.18 if side.startswith("F") else 1.62
        add_sculpted_wheel(f"Isuzu_{side}", sx, wy, radius=0.42, width=0.28, mats=mats)

    add_mirrors_lights_plates("Isuzu", 1.02, -3.08, 3.08, 0.88, 0.84, -2.55, 1.68, mats)
    return save_and_export("vehicles/civ_isuzu_truck.blend", "vehicles/civ_isuzu_truck.glb")


def main():
    build_honda_fit()
    build_corolla_sedan()
    build_hilux_bakkie()
    build_isuzu_truck()
    print("[CIVILIAN_VEHICLES_DONE] All 4 sculpted Blender 4.5 Zimbabwean civilian vehicles exported cleanly.")


if __name__ == "__main__":
    main()
