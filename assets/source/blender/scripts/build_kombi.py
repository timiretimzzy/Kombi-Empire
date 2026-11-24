"""
Hero Asset: Toyota HiAce Commuter Omnibus (Harare Kombi)
Modeled in Blender 4.5 in real-world meters (4.72m L x 1.78m W x 2.18m H),
oriented facing +Z (forward in glTF Y-up space, which corresponds to -Y in Blender Z-up?
Wait: Blender glTF exporter with export_yup=True maps:
  Blender X -> glTF +X
  Blender Y -> glTF -Z
  Blender Z -> glTF +Y
So facing -Y in Blender exports facing +Z in Three.js! Let's orient the nose toward -Y in Blender
so in Three.js the Kombi cleanly faces +Z (matching Object3D.lookAt / Math.atan2(dx, dz)).)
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
    assign_material,
    box_uv_project,
    planar_face_uv,
    save_and_export,
)


def create_wheel(name, x, y, z, tire_mat, rim_mat, hub_mat):
    """Models a detailed 3D tire with beveled sidewall, recessed alloy rim, 5 spokes, and hubcap."""
    objs = []
    # Outer rubber tire
    tire = create_cylinder(
        f"{name}_tire",
        radius=0.33,
        depth=0.22,
        segments=24,
        location=(x, y, z),
        rotation=(0, math.pi / 2, 0),
        mat=tire_mat,
        smooth=True,
    )
    # Bevel tire edges for realistic rounded sidewall
    bm = bmesh.new()
    bm.from_mesh(tire.data)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.045, segments=2, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(tire.data)
    bm.free()
    objs.append(tire)

    # Alloy wheel rim barrel
    side_sign = 1 if x >= 0 else -1
    rim = create_cylinder(
        f"{name}_rim",
        radius=0.21,
        depth=0.235,
        segments=18,
        location=(x + side_sign * 0.005, y, z),
        rotation=(0, math.pi / 2, 0),
        mat=rim_mat,
        smooth=True,
    )
    objs.append(rim)

    # 5 radial spokes on outer face
    for i in range(5):
        ang = i * (2 * math.pi / 5)
        sy = math.cos(ang) * 0.095
        sz = math.sin(ang) * 0.095
        objs.append(
            create_box(
                f"{name}_spoke_{i}",
                (0.03, 0.045, 0.16),
                location=(x + side_sign * 0.112, y + sy, z + sz),
                rotation=(ang + math.pi / 2, 0, 0),
                mat=hub_mat,
            )
        )

    # Center lug cap
    objs.append(
        create_cylinder(
            f"{name}_hub",
            radius=0.055,
            depth=0.04,
            segments=12,
            location=(x + side_sign * 0.115, y, z),
            rotation=(0, math.pi / 2, 0),
            mat=hub_mat,
            smooth=True,
        )
    )
    return objs


def build_hiace_kombi():
    reset_scene()

    # Material-driven customization slots (Three.js can recolor these dynamically per vehicle!)
    mat_primary = make_pbr_material("Kombi_PrimaryPaint", "#F5F0E4", roughness=0.30, metallic=0.10)
    mat_stripe = make_pbr_material("Kombi_StripePaint", "#D98A2B", roughness=0.32, metallic=0.12)
    mat_accent = make_pbr_material("Kombi_AccentTrim", "#2D6A4F", roughness=0.35, metallic=0.10)
    mat_bumper = make_pbr_material("Kombi_BumperDark", "#252B34", roughness=0.68, metallic=0.08)
    mat_chrome = make_pbr_material("Kombi_Chrome", "#D8DFE8", roughness=0.18, metallic=0.88)
    mat_glass = make_pbr_material("Kombi_Glass", "#1B2E45", roughness=0.08, metallic=0.12, alpha=0.58)
    mat_rubber = make_pbr_material("Kombi_Rubber", "#1A1D22", roughness=0.86, metallic=0.0)
    mat_rim = make_pbr_material("Kombi_Rim", "#B8C2CE", roughness=0.26, metallic=0.78)
    mat_interior = make_pbr_material("Kombi_InteriorDark", "#2E3540", roughness=0.82, metallic=0.0)
    mat_seat = make_pbr_material("Kombi_SeatFabric", "#5C3D2E", roughness=0.88, metallic=0.0)
    mat_headlight = make_pbr_material(
        "Kombi_Headlight", "#FFF3CC", roughness=0.12, metallic=0.1,
        emissive_hex="#FFE8A3", emissive_strength=0.9,
    )
    mat_indicator = make_pbr_material(
        "Kombi_Indicator", "#E88B1A", roughness=0.22, metallic=0.05,
        emissive_hex="#F59E0B", emissive_strength=0.3,
    )
    mat_taillight = make_pbr_material(
        "Kombi_Taillight", "#C92A2A", roughness=0.2, metallic=0.05,
        emissive_hex="#EF4444", emissive_strength=0.85,
    )
    mat_rack = make_pbr_material("Kombi_RoofRack", "#26303E", roughness=0.45, metallic=0.65)
    mat_luggage = make_pbr_material("Kombi_CargoBag", "#8E4B32", roughness=0.84, metallic=0.0)
    mat_plate = make_pbr_material(
        "Kombi_LicensePlate", "#F2C14E", roughness=0.42, metallic=0.1,
        albedo_tex=os.path.join(TEX_ROOT, "vehicles", "kombi_plate_aek.png"),
    )
    mat_dest = make_pbr_material(
        "Kombi_DestBoard", "#132036", roughness=0.40, metallic=0.05,
        albedo_tex=os.path.join(TEX_ROOT, "vehicles", "kombi_dest_mbare.png"),
    )

    # --- 1. Chassis Floor & Underbody ---
    create_box("Chassis_Floor", (1.66, 4.30, 0.14), location=(0, 0.0, 0.42), mat=mat_bumper)

    # --- 2. Lower Body Shell (below beltline Z = 0.46 .. 1.24) ---
    # Split around wheel wells subtly by keeping clean sculpted lower sill & main body
    create_box(
        "Body_Lower_Main",
        (1.78, 4.46, 0.78),
        location=(0, 0.0, 0.85),
        mat=mat_primary,
        bevel_width=0.055,
        bevel_segments=2,
    )

    # Sloped Iconic HiAce Front Nose (facing -Y)
    nose_mesh = bpy.data.meshes.new("Body_FrontNose_mesh")
    bm = bmesh.new()
    # Lower nose block tapering gently upward to windshield base
    v_fl_b = bm.verts.new((-0.86, -2.35, 0.48))
    v_fr_b = bm.verts.new((0.86, -2.35, 0.48))
    v_bl_b = bm.verts.new((-0.88, -1.90, 0.48))
    v_br_b = bm.verts.new((0.88, -1.90, 0.48))

    v_fl_t = bm.verts.new((-0.83, -2.26, 1.24))
    v_fr_t = bm.verts.new((0.83, -2.26, 1.24))
    v_bl_t = bm.verts.new((-0.88, -1.90, 1.24))
    v_br_t = bm.verts.new((0.88, -1.90, 1.24))

    bm.faces.new((v_fl_b, v_fr_b, v_fr_t, v_fl_t))
    bm.faces.new((v_bl_b, v_fl_b, v_fl_t, v_bl_t))
    bm.faces.new((v_fr_b, v_br_b, v_br_t, v_fr_t))
    bm.faces.new((v_fl_t, v_fr_t, v_br_t, v_bl_t))
    bm.faces.new((v_bl_b, v_br_b, v_fr_b, v_fl_b))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.035, segments=2, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(nose_mesh)
    bm.free()
    nose_obj = bpy.data.objects.new("Body_FrontNose", nose_mesh)
    bpy.context.collection.objects.link(nose_obj)
    assign_material(nose_obj, mat_primary)
    box_uv_project(nose_obj)

    # --- 3. Signature Material-Driven Racing Stripes along Both Sides & Front ---
    for sx in (-0.896, 0.896):
        create_box(f"Livery_MainStripe_{'R' if sx > 0 else 'L'}", (0.018, 4.38, 0.22), location=(sx, -0.02, 0.96), mat=mat_stripe)
        create_box(f"Livery_AccentStripe_{'R' if sx > 0 else 'L'}", (0.018, 4.38, 0.08), location=(sx, -0.02, 0.79), mat=mat_accent)
        # Sliding door recessed rail groove on passenger side (+X in right-hand drive Zimbabwe)
        create_box(f"Door_Seam_{'R' if sx > 0 else 'L'}", (0.016, 0.02, 0.72), location=(sx, -0.85, 0.86), mat=mat_bumper)
        create_box(f"Door_Handle_Front_{'R' if sx > 0 else 'L'}", (0.035, 0.14, 0.045), location=(sx + (0.015 if sx > 0 else -0.015), -1.02, 1.08), mat=mat_bumper, bevel_width=0.008)
    # Sliding door handle & runner rail on left/kerb side (-X)
    create_box("SlidingDoor_Rail", (0.025, 1.45, 0.04), location=(-0.90, 0.65, 1.18), mat=mat_bumper)
    create_box("SlidingDoor_Handle", (0.035, 0.14, 0.045), location=(-0.91, -0.45, 1.08), mat=mat_bumper, bevel_width=0.008)

    # Front nose stripe band
    create_box("Livery_FrontBand", (1.66, 0.025, 0.12), location=(0, -2.31, 1.04), mat=mat_stripe)

    # --- 4. Greenhouse Pillars & Sculpted Roof Crown (Z = 1.24 .. 2.04) ---
    # Roof crown slightly tapered inward from beltline for authentic van curvature
    roof_mesh = bpy.data.meshes.new("Body_RoofCrown_mesh")
    bm = bmesh.new()
    # Bottom perimeter at Z=1.90, top crown at Z=2.05
    b_pts = [
        bm.verts.new((-0.84, -1.78, 1.90)),
        bm.verts.new((0.84, -1.78, 1.90)),
        bm.verts.new((0.84, 2.18, 1.90)),
        bm.verts.new((-0.84, 2.18, 1.90)),
    ]
    t_pts = [
        bm.verts.new((-0.76, -1.68, 2.05)),
        bm.verts.new((0.76, -1.68, 2.05)),
        bm.verts.new((0.76, 2.08, 2.05)),
        bm.verts.new((-0.76, 2.08, 2.05)),
    ]
    bm.faces.new(tuple(t_pts))
    bm.faces.new(tuple(reversed(b_pts)))
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((b_pts[i], b_pts[ni], t_pts[ni], t_pts[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.04, segments=2, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(roof_mesh)
    bm.free()
    roof_obj = bpy.data.objects.new("Body_RoofCrown", roof_mesh)
    bpy.context.collection.objects.link(roof_obj)
    assign_material(roof_obj, mat_primary)
    box_uv_project(roof_obj)

    # Structural Window Pillars (A-pillars sloped, B/C/D/E vertical)
    for sx in (-0.83, 0.83):
        # Sloped A-pillar
        create_box(
            f"Pillar_A_{'R' if sx > 0 else 'L'}",
            (0.09, 0.11, 0.80),
            location=(sx, -2.01, 1.56),
            rotation=(-0.54, 0, 0),
            mat=mat_primary,
        )
        # B, C, D, Rear-E pillars
        for label, py, thick in [("B", -0.88, 0.12), ("C", 0.12, 0.10), ("D", 1.12, 0.10), ("E", 2.14, 0.14)]:
            create_box(
                f"Pillar_{label}_{'R' if sx > 0 else 'L'}",
                (0.09, thick, 0.68),
                location=(sx, py, 1.57),
                mat=mat_primary,
            )

    # --- 5. Recessed Glass Windows & Slanted Front Windshield (semi-transparent so interior shows!) ---
    # Front Windshield
    create_box(
        "Glass_Windshield",
        (1.56, 0.03, 0.78),
        location=(0, -2.02, 1.56),
        rotation=(-0.54, 0, 0),
        mat=mat_glass,
    )
    # Windshield wiper blades
    for wx in (-0.32, 0.34):
        create_box(
            f"Wiper_{'R' if wx > 0 else 'L'}",
            (0.46, 0.025, 0.025),
            location=(wx, -2.20, 1.29),
            rotation=(0, 0.18, 0.12),
            mat=mat_bumper,
        )

    # Side Commuter Windows (3 bays + cab door window per side)
    for sx in (-0.84, 0.84):
        create_box(f"Glass_Cab_{'R' if sx > 0 else 'L'}", (0.025, 0.92, 0.60), location=(sx, -1.40, 1.57), mat=mat_glass)
        create_box(f"Glass_Side1_{'R' if sx > 0 else 'L'}", (0.025, 0.88, 0.60), location=(sx, -0.38, 1.57), mat=mat_glass)
        create_box(f"Glass_Side2_{'R' if sx > 0 else 'L'}", (0.025, 0.88, 0.60), location=(sx, 0.62, 1.57), mat=mat_glass)
        create_box(f"Glass_Side3_{'R' if sx > 0 else 'L'}", (0.025, 0.88, 0.60), location=(sx, 1.62, 1.57), mat=mat_glass)

    # Rear Tailgate Window
    create_box("Glass_Rear", (1.46, 0.03, 0.58), location=(0, 2.20, 1.58), mat=mat_glass)

    # --- 6. Modeled Interior Cabin (Dashboard, Steering Wheel, Driver + 4 Rows of Passenger Seats) ---
    create_box("Interior_Dashboard", (1.56, 0.46, 0.36), location=(0, -1.78, 1.05), mat=mat_interior, bevel_width=0.03)
    # Right-hand-drive Zimbabwean steering column & wheel (+X side!)
    create_cylinder("Steering_Column", radius=0.035, depth=0.38, segments=10, location=(0.42, -1.52, 1.18), rotation=(0.95, 0, 0), mat=mat_bumper)
    create_cylinder("Steering_Wheel", radius=0.17, depth=0.035, segments=16, location=(0.42, -1.38, 1.28), rotation=(0.95, 0, 0), mat=mat_bumper)

    # Front Cab Seats (Driver + Co-driver)
    for sx in (-0.42, 0.42):
        create_box(f"Seat_FrontBase_{'R' if sx > 0 else 'L'}", (0.48, 0.46, 0.14), location=(sx, -1.24, 0.82), mat=mat_seat, bevel_width=0.025)
        create_box(f"Seat_FrontBack_{'R' if sx > 0 else 'L'}", (0.46, 0.12, 0.56), location=(sx, -1.03, 1.12), rotation=(0.14, 0, 0), mat=mat_seat, bevel_width=0.025)

    # 3 Rear Commuter Bench Rows visible through tinted windows!
    for idx, sy in enumerate([-0.32, 0.54, 1.42]):
        create_box(f"Bench_Base_{idx}", (1.38, 0.44, 0.14), location=(0.06, sy, 0.82), mat=mat_seat, bevel_width=0.025)
        create_box(f"Bench_Back_{idx}", (1.36, 0.12, 0.54), location=(0.06, sy + 0.18, 1.12), rotation=(0.12, 0, 0), mat=mat_seat, bevel_width=0.025)

    # --- 7. Bumpers, Radiator Grille, Headlights, Taillights, Mirrors, Plates & Destination Board ---
    # Front & Rear Bumpers
    create_box("Bumper_Front", (1.84, 0.24, 0.26), location=(0, -2.35, 0.48), mat=mat_bumper, bevel_width=0.04, bevel_segments=2)
    create_box("Bumper_Rear", (1.84, 0.22, 0.24), location=(0, 2.26, 0.48), mat=mat_bumper, bevel_width=0.04, bevel_segments=2)

    # Recessed Front Grille + 3 Chrome Slats
    create_box("Grille_Back", (0.94, 0.06, 0.24), location=(0, -2.33, 0.82), mat=mat_bumper)
    for gz in (0.76, 0.82, 0.88):
        create_box(f"Grille_Slat_{gz:.2f}", (0.88, 0.03, 0.025), location=(0, -2.365, gz), mat=mat_chrome)

    # Headlights & Corner Amber Indicators
    for sx in (-0.64, 0.64):
        create_box(f"Headlight_{'R' if sx > 0 else 'L'}", (0.28, 0.06, 0.18), location=(sx, -2.34, 0.83), mat=mat_headlight, bevel_width=0.015)
        create_box(
            f"Indicator_{'R' if sx > 0 else 'L'}",
            (0.11, 0.10, 0.18),
            location=(sx + (0.19 if sx > 0 else -0.19), -2.29, 0.83),
            mat=mat_indicator,
            bevel_width=0.012,
        )

    # Vertical Rear Taillights
    for sx in (-0.74, 0.74):
        create_box(f"Taillight_{'R' if sx > 0 else 'L'}", (0.14, 0.06, 0.36), location=(sx, 2.24, 0.90), mat=mat_taillight, bevel_width=0.015)

    # Wing Mirrors on Stalks
    for sx in (-1, 1):
        create_box(f"Mirror_Stalk_{sx}", (0.18, 0.03, 0.03), location=(sx * 0.94, -1.82, 1.32), mat=mat_bumper)
        create_box(f"Mirror_Head_{sx}", (0.06, 0.12, 0.20), location=(sx * 1.03, -1.80, 1.38), mat=mat_bumper, bevel_width=0.015)

    # Front & Rear Zimbabwean Yellow PSV Registration Plates
    plate_front = create_box("Plate_Front", (0.48, 0.02, 0.12), location=(0, -2.47, 0.49), mat=mat_plate)
    planar_face_uv(plate_front)
    plate_rear = create_box("Plate_Rear", (0.48, 0.02, 0.12), location=(0, 2.26, 0.74), mat=mat_plate)
    planar_face_uv(plate_rear)

    # Windshield Destination Board (`MBARE - CBD`)
    dest = create_box("Dest_Board", (0.68, 0.025, 0.15), location=(0, -2.06, 1.30), rotation=(-0.45, 0, 0), mat=mat_dest)
    planar_face_uv(dest)

    # --- 8. Tubular Roof Luggage Rack + Strapped Cargo Bag & Spare Tyre ---
    # Side rails
    for sx in (-0.64, 0.64):
        create_cylinder(f"Rack_Rail_{sx}", radius=0.022, depth=2.65, segments=10, location=(sx, 0.32, 2.13), rotation=(math.pi / 2, 0, 0), mat=mat_rack)
        # Mounting feet
        for fy in (-0.82, 0.32, 1.48):
            create_box(f"Rack_Foot_{sx}_{fy:.1f}", (0.04, 0.05, 0.10), location=(sx, fy, 2.07), mat=mat_rack)
    # Crossbars
    for fy in (-0.95, -0.35, 0.32, 0.98, 1.60):
        create_cylinder(f"Rack_Cross_{fy:.1f}", radius=0.018, depth=1.28, segments=8, location=(0, fy, 2.12), rotation=(0, math.pi / 2, 0), mat=mat_rack)

    # Strapped Cargo Duffel & Roof Spare Tire
    create_box("Roof_CargoBag", (0.88, 0.66, 0.28), location=(-0.10, 0.86, 2.26), mat=mat_luggage, bevel_width=0.09, bevel_segments=2)
    create_cylinder("Roof_SpareTire", radius=0.28, depth=0.18, segments=18, location=(0.14, -0.18, 2.21), mat=mat_rubber)
    create_cylinder("Roof_SpareRim", radius=0.15, depth=0.19, segments=12, location=(0.14, -0.18, 2.21), mat=mat_rim)

    # --- 9. 4 Modeled Wheels & Arch Flares ---
    wheel_coords = [
        ("Wheel_FL", -0.82, -1.38, 0.33),
        ("Wheel_FR", 0.82, -1.38, 0.33),
        ("Wheel_RL", -0.82, 1.32, 0.33),
        ("Wheel_RR", 0.82, 1.32, 0.33),
    ]
    for wname, wx, wy, wz in wheel_coords:
        create_wheel(wname, wx, wy, wz, mat_rubber, mat_rim, mat_chrome)
        # Subtle dark fender arch lip above each wheel
        create_box(
            f"{wname}_Arch",
            (0.08, 0.78, 0.07),
            location=(wx + (0.09 if wx > 0 else -0.09), wy, 0.72),
            mat=mat_bumper,
            bevel_width=0.015,
        )

    return save_and_export(
        "vehicles/kombi_hiace.blend",
        "vehicles/kombi_hiace.glb",
        export_animations=False,
    )


if __name__ == "__main__":
    build_hiace_kombi()
