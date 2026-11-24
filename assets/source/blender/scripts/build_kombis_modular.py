"""
KE-D1 Hero Vehicle Modeling Pipeline — Three Distinct Toyota HiAce Generations + 7 Modular Components.
Models real Southern African commuter silhouettes inspired by reference studies:
  1. Old HiAce (1998 H100 RZH125R High-Roof): Flat cab-over nose, dark matte bumper wrap,
     recessed square halogens + wrap-around amber indicators, domed bubble roof + twin amber brow lamps.
  2. Standard HiAce (2007 H200 Siyaya High-Roof): Longer/wider body, stepped front nose, bold twin-bar
     chrome trapezoidal grille, tall wrap-around clear headlights, iconic H200 stepped-down front door window,
     chrome mirrors, sculpted body-color bumper with fog pods.
  3. Newer HiAce Quantum (2018+ H200 Facelift Executive): Sweeping modern twin-bar grille flowing into
     angular LED DRL headlights, deep contoured lower air dam with fog bezels, subtle arch flares,
     integrated rear roof spoiler, plush bolstered executive seats inside.
Plus 7 separate modular 3D component GLBs mounted dynamically in Three.js:
  - wheel_steel.glb, wheel_alloy.glb (deep-dish whitewall), wheel_premium.glb (bi-tone 6-spoke)
  - roof_rack.glb, roof_expedition.glb
  - bumper_nudge.glb, bumper_guard.glb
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


def make_common_kombi_materials():
    return {
        "primary": make_pbr_material("Kombi_PrimaryPaint", "#F5F0E4", roughness=0.26, metallic=0.14),
        "stripe": make_pbr_material("Kombi_StripePaint", "#D98A2B", roughness=0.28, metallic=0.12),
        "accent": make_pbr_material("Kombi_AccentTrim", "#2D6A4F", roughness=0.32, metallic=0.10),
        "bumper": make_pbr_material("Kombi_BumperDark", "#20252E", roughness=0.62, metallic=0.06),
        "grille": make_pbr_material("Kombi_GrilleDark", "#161A22", roughness=0.72, metallic=0.12),
        "chrome": make_pbr_material("Kombi_Chrome", "#E2E8F0", roughness=0.14, metallic=0.92),
        "glass": make_pbr_material("Kombi_Glass", "#1B2E45", roughness=0.06, metallic=0.12, alpha=0.46),
        "interior": make_pbr_material("Kombi_InteriorDark", "#252B36", roughness=0.84, metallic=0.0),
        "seat": make_pbr_material("Kombi_SeatFabric", "#5C3D2E", roughness=0.85, metallic=0.0),
        "seat_accent": make_pbr_material("Kombi_SeatAccent", "#C88A4B", roughness=0.72, metallic=0.0),
        "headlight": make_pbr_material(
            "Kombi_Headlight", "#FFF5D6", roughness=0.10, metallic=0.12,
            emissive_hex="#FFE8A3", emissive_strength=0.95,
        ),
        "drl": make_pbr_material(
            "Kombi_DRL", "#EEF8FF", roughness=0.08, metallic=0.08,
            emissive_hex="#DFF4FF", emissive_strength=1.5,
        ),
        "indicator": make_pbr_material(
            "Kombi_Indicator", "#E88B1A", roughness=0.18, metallic=0.05,
            emissive_hex="#F59E0B", emissive_strength=0.45,
        ),
        "taillight": make_pbr_material(
            "Kombi_Taillight", "#C92A2A", roughness=0.18, metallic=0.05,
            emissive_hex="#EF4444", emissive_strength=0.90,
        ),
        "plate": make_pbr_material(
            "Kombi_LicensePlate", "#F2C14E", roughness=0.40, metallic=0.1,
            albedo_tex=os.path.join(TEX_ROOT, "vehicles", "kombi_plate_aek.png"),
        ),
        "dest": make_pbr_material(
            "Kombi_DestBoard", "#132036", roughness=0.40, metallic=0.05,
            albedo_tex=os.path.join(TEX_ROOT, "vehicles", "kombi_dest_mbare.png"),
        ),
    }


def create_lofted_shell(name, cross_sections, mat, smooth=True):
    """
    Lofts a clean sculpted 3D body shell from a list of longitudinal (Y) cross-section profiles.
    Each profile is (y_pos, [(x, z), ...]) forming a closed loop in XZ around the vehicle centerline.
    Produces authentic automotive curves, rounded high-roof domes, and tapered front noses!
    """
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    rings = []
    for y_pos, pts in cross_sections:
        ring = [bm.verts.new((x, y_pos, z)) for (x, z) in pts]
        rings.append(ring)

    n_pts = len(rings[0])
    # Cap front & rear profiles
    bm.faces.new(tuple(reversed(rings[0])))
    bm.faces.new(tuple(rings[-1]))

    for r_i in range(len(rings) - 1):
        r0 = rings[r_i]
        r1 = rings[r_i + 1]
        for p_i in range(n_pts):
            pn = (p_i + 1) % n_pts
            bm.faces.new((r0[p_i], r0[pn], r1[pn], r1[p_i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, mat)
    box_uv_project(obj, scale=0.4)
    return obj


def build_shared_cabin_interior(mats, length_scale=1.0, executive=False):
    """Builds detailed interior visible through windshield & commuter windows: dashboard, RHD steering wheel, headrests & rows of seats."""
    # Floor pan & inner side sill trim
    create_box("Int_Floor", (1.58, 4.15 * length_scale, 0.12), (0, 0.05, 0.44), mat=mats["interior"])
    # Dashboard + instrument cluster hood
    dash_y = -1.78 * length_scale
    create_box("Int_Dashboard", (1.56, 0.46, 0.34), (0, dash_y, 1.06), mat=mats["interior"], bevel_width=0.03)
    create_box("Int_InstrumentPod", (0.48, 0.28, 0.14), (0.40, dash_y + 0.06, 1.24), mat=mats["bumper"], bevel_width=0.02)
    # Right-Hand-Drive Zimbabwe steering column & rim
    create_cylinder("Int_SteerCol", 0.032, 0.36, 10, (0.40, dash_y + 0.26, 1.18), (0.98, 0, 0), mat=mats["bumper"])
    create_cylinder("Int_SteerWheel", 0.175, 0.035, 16, (0.40, dash_y + 0.38, 1.29), (0.98, 0, 0), mat=mats["bumper"])

    # Front Cab Driver & Co-Driver Seats with sculpted headrests
    for sx in (-0.42, 0.42):
        fy = -1.22 * length_scale
        create_box(f"Seat_CabBase_{sx}", (0.48, 0.48, 0.15), (sx, fy, 0.80), mat=mats["seat"], bevel_width=0.03)
        create_box(f"Seat_CabBack_{sx}", (0.46, 0.14, 0.56), (sx, fy + 0.20, 1.12), (0.14, 0, 0), mat=mats["seat"], bevel_width=0.03)
        create_box(f"Seat_CabHead_{sx}", (0.24, 0.11, 0.18), (sx, fy + 0.24, 1.49), mat=mats["seat_accent" if executive else "seat"], bevel_width=0.03)

    # Rear Commuter Rows (4 rows of sculpted seats or executive captain chairs!)
    row_ys = [-0.42, 0.36, 1.14, 1.82] if length_scale >= 1.04 else [-0.36, 0.48, 1.32]
    for r_i, ry in enumerate(row_ys):
        if executive:
            # Individual bolstered executive seats with headrests & tan bolsters (Reference Photo 4!)
            for sx in (-0.44, 0.12, 0.54):
                create_box(f"ExecSeat_B_{r_i}_{sx}", (0.42, 0.46, 0.16), (sx, ry, 0.82), mat=mats["seat"], bevel_width=0.03)
                create_box(f"ExecSeat_Bk_{r_i}_{sx}", (0.40, 0.14, 0.58), (sx, ry + 0.20, 1.14), (0.14, 0, 0), mat=mats["seat"], bevel_width=0.03)
                create_box(f"ExecSeat_Bol_{r_i}_{sx}", (0.42, 0.08, 0.36), (sx, ry + 0.16, 1.12), mat=mats["seat_accent"], bevel_width=0.02)
                create_box(f"ExecSeat_H_{r_i}_{sx}", (0.22, 0.10, 0.18), (sx, ry + 0.24, 1.52), mat=mats["seat"], bevel_width=0.03)
        else:
            create_box(f"Bench_B_{r_i}", (1.36, 0.44, 0.15), (0.06, ry, 0.80), mat=mats["seat"], bevel_width=0.03)
            create_box(f"Bench_Bk_{r_i}", (1.34, 0.13, 0.52), (0.06, ry + 0.18, 1.10), (0.12, 0, 0), mat=mats["seat"], bevel_width=0.03)
            for hx in (-0.42, 0.06, 0.52):
                create_box(f"Bench_H_{r_i}_{hx}", (0.22, 0.09, 0.15), (hx, ry + 0.21, 1.44), mat=mats["seat"], bevel_width=0.025)


# =============================================================================
# VARIANT 1: OLD HIACE (1998 H100 RZH125R High-Roof) — Reference Photo 1
# =============================================================================
def build_hiace_old_h100():
    reset_scene()
    mats = make_common_kombi_materials()

    # Sculpted H100 Lower Cab-Over Body (Z = 0.40 .. 1.24, flat-front with slight nose tumblehome)
    def lower_ring(w_bot, w_mid, w_top, z_bot=0.40, z_mid=0.82, z_top=1.24):
        return [
            (-w_bot, z_bot), (w_bot, z_bot),
            (w_mid, z_mid), (w_top, z_top),
            (-w_top, z_top), (-w_mid, z_mid),
        ]

    lower_sections = [
        (-2.36, lower_ring(0.76, 0.83, 0.81, 0.44, 0.82, 1.22)),  # Flat upright H100 nose
        (-2.14, lower_ring(0.84, 0.87, 0.85, 0.40, 0.82, 1.24)),  # Front corners
        (-1.40, lower_ring(0.85, 0.87, 0.85)),                     # Front axle
        (1.40,  lower_ring(0.85, 0.87, 0.85)),                     # Rear axle
        (2.26,  lower_ring(0.84, 0.86, 0.84)),                     # Rear corners
        (2.34,  lower_ring(0.78, 0.82, 0.80, 0.44, 0.82, 1.24)),  # Tailgate face
    ]
    create_lofted_shell("H100_LowerBody", lower_sections, mats["primary"], smooth=True)

    # Iconic H100 Domed Bubble High-Roof Crown rising above the rain gutter (Z = 1.90 .. 2.26!)
    def roof_ring(w_base, w_sh, w_top, z_base=1.88, z_sh=2.12, z_top=2.26):
        return [
            (-w_base, z_base), (w_base, z_base),
            (w_sh, z_sh), (w_top, z_top),
            (-w_top, z_top), (-w_sh, z_sh),
        ]

    roof_sections = [
        (-1.82, roof_ring(0.78, 0.72, 0.56, 1.88, 1.96, 2.02)),   # Front brow above windshield
        (-1.42, roof_ring(0.82, 0.76, 0.62, 1.88, 2.12, 2.24)),   # Rising H100 bubble dome
        (1.88,  roof_ring(0.82, 0.76, 0.62, 1.88, 2.14, 2.26)),   # Full high-roof length
        (2.24,  roof_ring(0.78, 0.70, 0.52, 1.88, 2.06, 2.16)),   # Tapered rear roof crown
    ]
    create_lofted_shell("H100_HighRoofDome", roof_sections, mats["primary"], smooth=True)

    # Rain Gutter Drip Rail running along both sides of H100 roofline
    for sx in (-0.84, 0.84):
        create_box(f"H100_Gutter_{sx}", (0.04, 4.10, 0.035), (sx, 0.22, 1.89), mat=mats["bumper"])

    # Twin Iconic Orange H100 High-Roof Clearance Brow Lamps (Photo 1!)
    for sx in (-0.48, 0.48):
        create_cylinder(f"H100_BrowLamp_{sx}", 0.058, 0.055, 12, (sx, -1.66, 2.08), (-0.35, 0, 0), mat=mats["indicator"])

    # Matte Charcoal Wrap-Around Front Bumper & Headlight Mask (Signature H100 Front Fascia!)
    create_box("H100_FrontBumper", (1.76, 0.26, 0.30), (0, -2.36, 0.52), mat=mats["bumper"], bevel_width=0.045, bevel_segments=2)
    create_box("H100_LowerAirSlot", (1.10, 0.06, 0.11), (0, -2.47, 0.46), mat=mats["grille"])
    create_box("H100_HeadlightMask", (1.72, 0.14, 0.28), (0, -2.33, 0.82), mat=mats["bumper"], bevel_width=0.02)

    # Centered Rectangular Black Slatted H100 Grille + Chrome Emblem
    create_box("H100_GrilleBack", (0.76, 0.06, 0.24), (0, -2.38, 0.83), mat=mats["grille"])
    for gz in (0.75, 0.80, 0.85, 0.90):
        create_box(f"H100_GrilleBar_{gz:.2f}", (0.72, 0.025, 0.018), (0, -2.405, gz), mat=mats["bumper"])
    create_cylinder("H100_Emblem", 0.055, 0.025, 14, (0, -2.415, 0.83), (math.pi / 2, 0, 0), mat=mats["chrome"])

    # Recessed Square Halogen Headlights + Wrap-Around Amber Corner Indicators (Photo 1!)
    for sx in (-0.54, 0.54):
        create_box(f"H100_Headlight_{sx}", (0.26, 0.05, 0.19), (sx, -2.39, 0.83), mat=mats["headlight"], bevel_width=0.015)
    for sx in (-0.79, 0.79):
        create_box(f"H100_AmberCorner_{sx}", (0.15, 0.18, 0.21), (sx, -2.29, 0.83), mat=mats["indicator"], bevel_width=0.02)

    # Rear Bumper & Vertical Rectangular H100 Taillights
    create_box("H100_RearBumper", (1.74, 0.22, 0.24), (0, 2.34, 0.50), mat=mats["bumper"], bevel_width=0.035)
    for sx in (-0.74, 0.74):
        create_box(f"H100_Tail_{sx}", (0.14, 0.06, 0.36), (sx, 2.34, 0.86), mat=mats["taillight"], bevel_width=0.015)
        create_box(f"H100_TailAmber_{sx}", (0.14, 0.06, 0.11), (sx, 2.345, 0.99), mat=mats["indicator"])

    # Greenhouse Pillars, Slanted Windshield & Flush Side Commuter Windows
    for sx in (-0.82, 0.82):
        create_box(f"H100_APillar_{sx}", (0.085, 0.11, 0.82), (sx, -2.06, 1.56), (-0.52, 0, 0), mat=mats["primary"])
        for lbl, py, th in [("B", -0.92, 0.12), ("C", 0.58, 0.10), ("D", 2.18, 0.16)]:
            create_box(f"H100_Pil_{lbl}_{sx}", (0.085, th, 0.68), (sx, py, 1.56), mat=mats["primary"])

    # Windshield + Black Rubber Surround + Twin Wipers
    create_box("H100_WindshieldFrame", (1.60, 0.04, 0.82), (0, -2.07, 1.56), (-0.52, 0, 0), mat=mats["bumper"])
    create_box("H100_Windshield", (1.50, 0.05, 0.74), (0, -2.075, 1.56), (-0.52, 0, 0), mat=mats["glass"])
    for wx in (-0.32, 0.34):
        create_box(f"H100_Wiper_{wx}", (0.48, 0.025, 0.025), (wx, -2.26, 1.29), (0, 0.16, 0.08), mat=mats["bumper"])

    # Side Windows (Curved-front cab window + 2 large flush commuter windows per side)
    for sx in (-0.83, 0.83):
        create_box(f"H100_GlassCab_{sx}", (0.03, 0.96, 0.58), (sx, -1.44, 1.56), mat=mats["glass"])
        create_box(f"H100_GlassMid_{sx}", (0.03, 1.38, 0.58), (sx, -0.17, 1.56), mat=mats["glass"])
        create_box(f"H100_GlassRear_{sx}", (0.03, 1.44, 0.58), (sx, 1.38, 1.56), mat=mats["glass"])
        # Sliding door track crease, side vent behind cab, black door handles
        create_box(f"H100_Vent_{sx}", (0.02, 0.12, 0.22), (sx + (0.035 if sx > 0 else -0.035), -0.92, 0.98), mat=mats["grille"])
        create_box(f"H100_Handle_{sx}", (0.035, 0.14, 0.045), (sx + (0.04 if sx > 0 else -0.04), -1.04, 1.12), mat=mats["bumper"], bevel_width=0.008)
    create_box("H100_SlideTrack", (0.02, 1.55, 0.035), (-0.875, 0.72, 1.18), mat=mats["grille"])
    create_box("H100_GlassRearTail", (1.42, 0.035, 0.58), (0, 2.26, 1.58), mat=mats["glass"])

    # Matte-Black Rounded Wing Mirrors (Photo 1!)
    for sx in (-1, 1):
        create_box(f"H100_MirStalk_{sx}", (0.16, 0.04, 0.04), (sx * 0.92, -1.80, 1.34), mat=mats["bumper"])
        create_box(f"H100_MirHead_{sx}", (0.08, 0.15, 0.24), (sx * 1.00, -1.78, 1.40), mat=mats["bumper"], bevel_width=0.03)

    # Material-Driven Harare Commuter Stripes along sides & front
    for sx in (-0.878, 0.878):
        create_box(f"H100_StripeMain_{sx}", (0.015, 4.30, 0.16), (sx, -0.02, 0.98), mat=mats["stripe"])
        create_box(f"H100_StripeAcc_{sx}", (0.015, 4.30, 0.065), (sx, -0.02, 0.85), mat=mats["accent"])

    # Plates & Destination Board
    pf = create_box("H100_PlateFront", (0.48, 0.02, 0.12), (0, -2.50, 0.53), mat=mats["plate"])
    planar_face_uv(pf)
    pr = create_box("H100_PlateRear", (0.48, 0.02, 0.12), (0, 2.36, 0.72), mat=mats["plate"])
    planar_face_uv(pr)
    db = create_box("H100_DestBoard", (0.66, 0.022, 0.14), (0, -2.11, 1.30), (-0.48, 0, 0), mat=mats["dest"])
    planar_face_uv(db)

    # Recessed Wheel Well Cutout Backing (so swapped 3D wheels sit inside realistic dark wheel arches!)
    for wx in (-0.75, 0.75):
        for wy in (-1.36, 1.34):
            create_cylinder(f"H100_WheelWell_{wx}_{wy}", 0.40, 0.24, 16, (wx, wy, 0.36), (0, math.pi / 2, 0), mat=mats["grille"])

    build_shared_cabin_interior(mats, length_scale=1.0, executive=False)

    return save_and_export("vehicles/hiace_old_h100.blend", "vehicles/hiace_old_h100.glb")


# =============================================================================
# VARIANT 2: STANDARD HIACE (2007 H200 Siyaya High-Roof) — Reference Photo 2
# =============================================================================
def build_hiace_standard_h200():
    reset_scene()
    mats = make_common_kombi_materials()
    # Default Siyaya-inspired paint slot (recolored live by Three.js per vehicle!)
    mats["primary"].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.19, 0.74, 0.02, 1.0)

    # Longer, wider H200 Lower Body with stepped semi-bonnet nose (5.16m L x 1.84m W x 2.34m H)
    def body_ring(w_bot, w_mid, w_top, z_bot=0.38, z_mid=0.84, z_top=1.26):
        return [
            (-w_bot, z_bot), (w_bot, z_bot),
            (w_mid, z_mid), (w_top, z_top),
            (-w_top, z_top), (-w_mid, z_mid),
        ]

    lower_sections = [
        (-2.54, body_ring(0.80, 0.87, 0.84, 0.42, 0.84, 1.24)),  # Protruding H200 front nose
        (-2.22, body_ring(0.88, 0.92, 0.89, 0.38, 0.84, 1.26)),  # Stepped hood cheeks
        (-1.46, body_ring(0.90, 0.92, 0.89)),
        (1.52,  body_ring(0.90, 0.92, 0.89)),
        (2.44,  body_ring(0.88, 0.91, 0.88)),
        (2.54,  body_ring(0.82, 0.86, 0.84, 0.42, 0.84, 1.26)),
    ]
    create_lofted_shell("H200_LowerBody", lower_sections, mats["primary"], smooth=True)

    # Swept Aerodynamic H200 High-Roof Crown (Photo 2!)
    def h200_roof(w_base, w_sh, w_top, z_base=1.92, z_sh=2.20, z_top=2.34):
        return [
            (-w_base, z_base), (w_base, z_base),
            (w_sh, z_sh), (w_top, z_top),
            (-w_top, z_top), (-w_sh, z_sh),
        ]

    roof_sections = [
        (-1.90, h200_roof(0.82, 0.74, 0.56, 1.92, 1.99, 2.04)),  # Sleek windshield header
        (-1.25, h200_roof(0.87, 0.80, 0.65, 1.92, 2.22, 2.34)),  # Swept high-roof rise
        (2.10,  h200_roof(0.87, 0.80, 0.65, 1.92, 2.22, 2.34)),  # Long high-roof span
        (2.48,  h200_roof(0.82, 0.74, 0.56, 1.92, 2.14, 2.24)),  # Crisp rear roof fall
    ]
    create_lofted_shell("H200_HighRoofCrown", roof_sections, mats["primary"], smooth=True)

    # Sculpted Body-Colored H200 Front Bumper with Central Lower Intake & Vertical Fog Pods (Photo 2!)
    create_box("H200_FrontBumper", (1.84, 0.28, 0.36), (0, -2.52, 0.52), mat=mats["primary"], bevel_width=0.055, bevel_segments=2)
    create_box("H200_LowerIntake", (0.86, 0.08, 0.16), (0, -2.63, 0.48), mat=mats["grille"])
    for sx in (-0.68, 0.68):
        create_box(f"H200_FogPod_{sx}", (0.16, 0.07, 0.18), (sx, -2.63, 0.48), mat=mats["grille"], bevel_width=0.015)
        create_cylinder(f"H200_FogBulb_{sx}", 0.048, 0.03, 10, (sx, -2.66, 0.48), (math.pi / 2, 0, 0), mat=mats["drl"])

    # BOLD TWIN-BAR CHROME TRAPEZOIDAL H200 GRILLE (Iconic Photo 2 Front!)
    create_box("H200_GrilleBacking", (0.94, 0.08, 0.34), (0, -2.55, 0.86), mat=mats["grille"])
    create_box("H200_ChromeBarTop", (0.96, 0.07, 0.09), (0, -2.59, 0.96), mat=mats["chrome"], bevel_width=0.018)
    create_box("H200_ChromeBarBot", (0.88, 0.07, 0.11), (0, -2.59, 0.78), mat=mats["chrome"], bevel_width=0.018)
    create_box("H200_ChromeSideL", (0.09, 0.07, 0.30), (-0.44, -2.58, 0.87), mat=mats["chrome"], bevel_width=0.015)
    create_box("H200_ChromeSideR", (0.09, 0.07, 0.30), (0.44, -2.58, 0.87), mat=mats["chrome"], bevel_width=0.015)
    create_cylinder("H200_Emblem", 0.068, 0.03, 14, (0, -2.61, 1.03), (math.pi / 2, 0, 0), mat=mats["chrome"])

    # Tall Crisp Wrap-Around H200 Clear Headlights (Photo 2!)
    for sx in (-0.70, 0.70):
        create_box(f"H200_Headlight_{sx}", (0.38, 0.22, 0.28), (sx, -2.47, 0.89), mat=mats["headlight"], bevel_width=0.03)
        create_box(f"H200_HeadlightTrim_{sx}", (0.40, 0.04, 0.03), (sx, -2.57, 1.03), mat=mats["chrome"])

    # Rear Bumper & Tall Vertical H200 Taillights + High-Mount Brake Light
    create_box("H200_RearBumper", (1.84, 0.24, 0.28), (0, 2.52, 0.50), mat=mats["primary"], bevel_width=0.045)
    for sx in (-0.79, 0.79):
        create_box(f"H200_Tail_{sx}", (0.16, 0.08, 0.48), (sx, 2.52, 0.96), mat=mats["taillight"], bevel_width=0.02)
    create_box("H200_ThirdBrake", (0.34, 0.05, 0.06), (0, 2.48, 2.16), mat=mats["taillight"])

    # Side Chrome Step Bars along lower rocker sill (Photo 2!)
    for sx in (-0.93, 0.93):
        create_cylinder(f"H200_SideStep_{sx}", 0.035, 2.35, 10, (sx, 0.05, 0.34), (math.pi / 2, 0, 0), mat=mats["chrome"])

    # Greenhouse Pillars + SIGNATURE H200 STEPPED-DOWN FRONT DOOR WINDOW + Panoramic Rear Glass Band
    for sx in (-0.87, 0.87):
        # Sloped A-pillar
        create_box(f"H200_APillar_{sx}", (0.09, 0.12, 0.86), (sx, -2.18, 1.60), (-0.54, 0, 0), mat=mats["primary"])
        # Bold B-pillar behind cab door
        create_box(f"H200_BPillar_{sx}", (0.09, 0.18, 0.72), (sx, -0.94, 1.58), mat=mats["primary"])
        # Rear corner D-pillar
        create_box(f"H200_DPillar_{sx}", (0.09, 0.18, 0.70), (sx, 2.38, 1.60), mat=mats["primary"])
        # Black-out C-pillar mullions inside continuous panoramic side glass
        for py in (0.18, 1.32):
            create_box(f"H200_BlackMul_{py}_{sx}", (0.05, 0.09, 0.60), (sx, py, 1.60), mat=mats["grille"])
        # Stepped-down lower cab window glass extension toward A-pillar (unmistakable H200 side profile!)
        create_box(f"H200_CabWinMain_{sx}", (0.035, 1.02, 0.62), (sx, -1.52, 1.58), mat=mats["glass"])
        create_box(f"H200_CabWinDip_{sx}", (0.035, 0.46, 0.16), (sx, -1.80, 1.24), mat=mats["glass"])
        # Continuous Panoramic Commuter Side Glass Band
        create_box(f"H200_SideBand_{sx}", (0.035, 3.16, 0.60), (sx, 0.72, 1.60), mat=mats["glass"])
        # Chrome Door Handles & Sliding Door Track
        create_box(f"H200_DoorHandle_{sx}", (0.04, 0.16, 0.08), (sx + (0.04 if sx > 0 else -0.04), -1.10, 1.16), mat=mats["chrome"], bevel_width=0.012)
        create_box(f"H200_SlideHandle_{sx}", (0.04, 0.14, 0.10), (sx + (0.04 if sx > 0 else -0.04), -0.68, 1.16), mat=mats["bumper"], bevel_width=0.012)
    create_box("H200_SlideTrack", (0.02, 1.85, 0.035), (-0.915, 0.85, 1.24), mat=mats["grille"])

    # Windshield + Wipers + Rear Tailgate Glass
    create_box("H200_WindshieldFrame", (1.68, 0.04, 0.86), (0, -2.19, 1.60), (-0.54, 0, 0), mat=mats["bumper"])
    create_box("H200_Windshield", (1.58, 0.05, 0.78), (0, -2.195, 1.60), (-0.54, 0, 0), mat=mats["glass"])
    for wx in (-0.34, 0.36):
        create_box(f"H200_Wiper_{wx}", (0.50, 0.025, 0.025), (wx, -2.38, 1.32), (0, 0.16, 0.08), mat=mats["bumper"])
    create_box("H200_GlassRear", (1.50, 0.035, 0.60), (0, 2.46, 1.60), mat=mats["glass"])

    # Iconic Chrome H200 Wing Mirrors (Photo 2!)
    for sx in (-1, 1):
        create_box(f"H200_MirStalk_{sx}", (0.16, 0.05, 0.05), (sx * 0.96, -1.88, 1.36), mat=mats["bumper"])
        create_box(f"H200_MirHead_{sx}", (0.09, 0.16, 0.25), (sx * 1.04, -1.86, 1.44), mat=mats["chrome"], bevel_width=0.035)

    # Signature Horizontal Taxi Reflective Stripe + Accent Pin-Stripe
    for sx in (-0.922, 0.922):
        create_box(f"H200_StripeMain_{sx}", (0.016, 4.66, 0.14), (sx, 0.0, 1.06), mat=mats["stripe"])
        create_box(f"H200_StripeAcc_{sx}", (0.016, 4.66, 0.05), (sx, 0.0, 0.95), mat=mats["accent"])

    pf = create_box("H200_PlateFront", (0.50, 0.02, 0.12), (0, -2.67, 0.48), mat=mats["plate"])
    planar_face_uv(pf)
    pr = create_box("H200_PlateRear", (0.50, 0.02, 0.12), (0, 2.55, 0.74), mat=mats["plate"])
    planar_face_uv(pr)
    db = create_box("H200_DestBoard", (0.70, 0.022, 0.14), (0, -2.23, 1.32), (-0.50, 0, 0), mat=mats["dest"])
    planar_face_uv(db)

    for wx in (-0.80, 0.80):
        for wy in (-1.42, 1.46):
            create_cylinder(f"H200_WheelWell_{wx}_{wy}", 0.41, 0.24, 16, (wx, wy, 0.36), (0, math.pi / 2, 0), mat=mats["grille"])

    build_shared_cabin_interior(mats, length_scale=1.08, executive=False)

    return save_and_export("vehicles/hiace_standard_h200.blend", "vehicles/hiace_standard_h200.glb")


# =============================================================================
# VARIANT 3: NEWER HIACE QUANTUM (2018+ Facelift Executive) — Reference Photos 3 & 4
# =============================================================================
def build_hiace_newer_quantum():
    reset_scene()
    mats = make_common_kombi_materials()
    # Sleek metallic silver default (recolored dynamically by Three.js!)
    mats["primary"].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.70, 0.75, 0.80, 1.0)
    mats["primary"].node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.28
    mats["primary"].node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.22

    def q_ring(w_bot, w_mid, w_top, z_bot=0.38, z_mid=0.86, z_top=1.28):
        return [
            (-w_bot, z_bot), (w_bot, z_bot),
            (w_mid, z_mid), (w_top, z_top),
            (-w_top, z_top), (-w_mid, z_mid),
        ]

    lower_sections = [
        (-2.58, q_ring(0.84, 0.90, 0.87, 0.40, 0.86, 1.26)),
        (-2.22, q_ring(0.92, 0.94, 0.91, 0.38, 0.86, 1.28)),
        (-1.46, q_ring(0.92, 0.94, 0.91)),
        (1.54,  q_ring(0.92, 0.94, 0.91)),
        (2.46,  q_ring(0.90, 0.93, 0.90)),
        (2.58,  q_ring(0.84, 0.88, 0.85, 0.42, 0.86, 1.28)),
    ]
    create_lofted_shell("Quantum_LowerBody", lower_sections, mats["primary"], smooth=True)

    # Sculpted Executive High-Roof Profile with integrated rear aero spoiler lip (Photo 4!)
    def q_roof(w_base, w_sh, w_top, z_base=1.94, z_sh=2.22, z_top=2.34):
        return [
            (-w_base, z_base), (w_base, z_base),
            (w_sh, z_sh), (w_top, z_top),
            (-w_top, z_top), (-w_sh, z_sh),
        ]

    roof_sections = [
        (-1.92, q_roof(0.84, 0.76, 0.58, 1.94, 2.00, 2.05)),
        (-1.20, q_roof(0.89, 0.82, 0.68, 1.94, 2.22, 2.34)),
        (2.18,  q_roof(0.89, 0.82, 0.68, 1.94, 2.22, 2.34)),
        (2.56,  q_roof(0.84, 0.78, 0.62, 1.94, 2.18, 2.28)),
    ]
    create_lofted_shell("Quantum_RoofCrown", roof_sections, mats["primary"], smooth=True)
    create_box("Quantum_RearSpoiler", (1.58, 0.24, 0.08), (0, 2.54, 2.26), (0.12, 0, 0), mat=mats["primary"], bevel_width=0.02)

    # Modern Facelift Sculpted Front Bumper with Gloss-Black Trapezoidal Lower Dam & Round Fog Lamps (Photo 4!)
    create_box("Quantum_BumperBody", (1.88, 0.30, 0.40), (0, -2.56, 0.52), mat=mats["primary"], bevel_width=0.06, bevel_segments=2)
    create_box("Quantum_BlackDam", (1.02, 0.08, 0.32), (0, -2.69, 0.54), mat=mats["grille"], bevel_width=0.02)
    for lz in (0.44, 0.52, 0.60):
        create_box(f"Quantum_DamSlat_{lz:.2f}", (0.94, 0.03, 0.022), (0, -2.725, lz), mat=mats["bumper"])
    for sx in (-0.72, 0.72):
        create_box(f"Quantum_FogBezel_{sx}", (0.20, 0.07, 0.22), (sx, -2.69, 0.50), mat=mats["grille"], bevel_width=0.02)
        create_cylinder(f"Quantum_FogRound_{sx}", 0.055, 0.03, 12, (sx, -2.72, 0.50), (math.pi / 2, 0, 0), mat=mats["drl"])

    # Sleek Facelift Twin-Bar Chrome/Black Upper Grille Flowing into Angular DRL Headlights (Photos 3 & 4!)
    create_box("Quantum_UpperGrilleBack", (1.04, 0.08, 0.24), (0, -2.58, 0.92), mat=mats["grille"])
    create_box("Quantum_ChromeWingTop", (1.10, 0.06, 0.055), (0, -2.62, 0.99), mat=mats["chrome"], bevel_width=0.012)
    create_box("Quantum_ChromeWingMid", (0.98, 0.06, 0.055), (0, -2.62, 0.87), mat=mats["chrome"], bevel_width=0.012)
    create_cylinder("Quantum_Emblem", 0.068, 0.03, 14, (0, -2.63, 1.07), (math.pi / 2, 0, 0), mat=mats["chrome"])

    # Angular Projector Headlights with Signature White C-Shaped LED DRL Bars!
    for sx in (-0.72, 0.72):
        create_box(f"Quantum_HLHousing_{sx}", (0.40, 0.20, 0.24), (sx, -2.50, 0.92), mat=mats["grille"], bevel_width=0.025)
        create_box(f"Quantum_HLLens_{sx}", (0.34, 0.05, 0.18), (sx, -2.60, 0.92), mat=mats["headlight"], bevel_width=0.015)
        # Signature bright LED DRL strip along bottom & outer edge (Photo 3!)
        create_box(f"Quantum_DRLBot_{sx}", (0.34, 0.04, 0.035), (sx, -2.615, 0.835), mat=mats["drl"])
        create_box(f"Quantum_DRLSide_{sx}", (0.04, 0.06, 0.18), (sx + (0.16 if sx > 0 else -0.16), -2.60, 0.92), mat=mats["drl"])

    # Subtle Sculpted Arch Flares & Lower Rocker Skirts (Photo 3!)
    for sx in (-0.93, 0.93):
        create_box(f"Quantum_Rocker_{sx}", (0.05, 2.35, 0.12), (sx, 0.02, 0.40), mat=mats["primary"], bevel_width=0.02)
        for wy in (-1.42, 1.46):
            create_box(f"Quantum_ArchFlare_{sx}_{wy}", (0.07, 0.84, 0.09), (sx + (0.02 if sx > 0 else -0.02), wy, 0.77), mat=mats["bumper"], bevel_width=0.02)

    # Rear Bumper & Crisp Modern LED-Bar Taillights
    create_box("Quantum_RearBumper", (1.88, 0.24, 0.30), (0, 2.55, 0.50), mat=mats["primary"], bevel_width=0.05)
    for sx in (-0.81, 0.81):
        create_box(f"Quantum_Tail_{sx}", (0.16, 0.08, 0.54), (sx, 2.56, 1.00), mat=mats["taillight"], bevel_width=0.02)

    # Greenhouse with Stepped Front Window + Sleek Panoramic Dark-Framed Glass
    for sx in (-0.89, 0.89):
        create_box(f"Quantum_APillar_{sx}", (0.09, 0.12, 0.88), (sx, -2.20, 1.62), (-0.55, 0, 0), mat=mats["primary"])
        create_box(f"Quantum_BPillar_{sx}", (0.09, 0.16, 0.72), (sx, -0.94, 1.60), mat=mats["primary"])
        create_box(f"Quantum_DPillar_{sx}", (0.09, 0.18, 0.70), (sx, 2.42, 1.62), mat=mats["primary"])
        for py in (0.20, 1.36):
            create_box(f"Quantum_Mul_{py}_{sx}", (0.05, 0.09, 0.62), (sx, py, 1.62), mat=mats["grille"])
        create_box(f"Quantum_CabWin_{sx}", (0.035, 1.04, 0.64), (sx, -1.52, 1.60), mat=mats["glass"])
        create_box(f"Quantum_CabDip_{sx}", (0.035, 0.48, 0.16), (sx, -1.82, 1.25), mat=mats["glass"])
        create_box(f"Quantum_SideBand_{sx}", (0.035, 3.20, 0.62), (sx, 0.74, 1.62), mat=mats["glass"])
        create_box(f"Quantum_Handle_{sx}", (0.035, 0.16, 0.07), (sx + (0.045 if sx > 0 else -0.045), -1.10, 1.18), mat=mats["chrome"], bevel_width=0.012)
    create_box("Quantum_SlideTrack", (0.02, 1.85, 0.03), (-0.935, 0.88, 1.26), mat=mats["grille"])

    create_box("Quantum_WindshieldFrame", (1.72, 0.04, 0.88), (0, -2.21, 1.62), (-0.55, 0, 0), mat=mats["bumper"])
    create_box("Quantum_Windshield", (1.62, 0.05, 0.80), (0, -2.215, 1.62), (-0.55, 0, 0), mat=mats["glass"])
    for wx in (-0.36, 0.38):
        create_box(f"Quantum_Wiper_{wx}", (0.52, 0.025, 0.025), (wx, -2.41, 1.34), (0, 0.16, 0.08), mat=mats["bumper"])
    create_box("Quantum_GlassRear", (1.54, 0.035, 0.62), (0, 2.50, 1.62), mat=mats["glass"])

    # Sleek Two-Tone Wing Mirrors with Turn Signal Strips
    for sx in (-1, 1):
        create_box(f"Quantum_MirStalk_{sx}", (0.16, 0.05, 0.05), (sx * 0.98, -1.90, 1.38), mat=mats["bumper"])
        create_box(f"Quantum_MirHead_{sx}", (0.09, 0.17, 0.24), (sx * 1.07, -1.88, 1.44), mat=mats["primary"], bevel_width=0.035)
        create_box(f"Quantum_MirLED_{sx}", (0.02, 0.14, 0.03), (sx * 1.115, -1.89, 1.44), mat=mats["drl"])

    # Executive Side Accent Stripes
    for sx in (-0.942, 0.942):
        create_box(f"Quantum_StripeMain_{sx}", (0.016, 4.72, 0.13), (sx, 0.0, 1.04), mat=mats["stripe"])
        create_box(f"Quantum_StripeAcc_{sx}", (0.016, 4.72, 0.05), (sx, 0.0, 0.94), mat=mats["accent"])

    pf = create_box("Quantum_PlateFront", (0.50, 0.02, 0.12), (0, -2.73, 0.47), mat=mats["plate"])
    planar_face_uv(pf)
    pr = create_box("Quantum_PlateRear", (0.50, 0.02, 0.12), (0, 2.58, 0.74), mat=mats["plate"])
    planar_face_uv(pr)
    db = create_box("Quantum_DestBoard", (0.72, 0.022, 0.14), (0, -2.25, 1.34), (-0.50, 0, 0), mat=mats["dest"])
    planar_face_uv(db)

    for wx in (-0.82, 0.82):
        for wy in (-1.42, 1.46):
            create_cylinder(f"Quantum_WheelWell_{wx}_{wy}", 0.42, 0.24, 16, (wx, wy, 0.36), (0, math.pi / 2, 0), mat=mats["grille"])

    build_shared_cabin_interior(mats, length_scale=1.10, executive=True)

    return save_and_export("vehicles/hiace_newer_quantum.blend", "vehicles/hiace_newer_quantum.glb")


# =============================================================================
# 7 MODULAR 3D COMPONENT ASSETS (Swapped / Attached Dynamically in Three.js!)
# =============================================================================
def build_wheel_component(kind):
    reset_scene()
    mat_rubber = make_pbr_material("Wheel_Rubber", "#181B20", roughness=0.88)
    mat_steel = make_pbr_material("Wheel_SteelSilver", "#A5B0BD", roughness=0.38, metallic=0.72)
    mat_chrome = make_pbr_material("Wheel_Chrome", "#E8EEF5", roughness=0.14, metallic=0.94)
    mat_dark = make_pbr_material("Wheel_Gunmetal", "#232A36", roughness=0.28, metallic=0.78)
    mat_whitewall = make_pbr_material("Wheel_Whitewall", "#F4F1E8", roughness=0.58)
    mat_gold = make_pbr_material("Wheel_BeadGold", "#D9A02B", roughness=0.25, metallic=0.85)

    # Outer rubber tyre centered at (0, 0, 0), axle along X
    tire = create_cylinder("Tire", 0.34, 0.23, 24, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_rubber, smooth=True)
    bm = bmesh.new()
    bm.from_mesh(tire.data)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.048, segments=2, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(tire.data)
    bm.free()

    if kind == "steel":
        # Classic H100 pressed steel rim with center hub & 5 lug nuts (Photo 1!)
        create_cylinder("RimBarrel", 0.21, 0.24, 18, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_steel)
        create_cylinder("HubCap", 0.08, 0.255, 14, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_dark)
        for i in range(6):
            a = i * (2 * math.pi / 6)
            create_cylinder(f"VentHole_{i}", 0.025, 0.246, 8, (0, math.cos(a) * 0.145, math.sin(a) * 0.145), (0, math.pi / 2, 0), mat=mat_dark)
        return save_and_export("components/wheel_steel.blend", "components/wheel_steel.glb")

    elif kind == "alloy":
        # Iconic Southern African deep-dish chrome alloy with WHITEWALL ring (Photo 2!)
        create_cylinder("WhitewallRing", 0.275, 0.236, 24, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_whitewall)
        create_cylinder("InnerRubber", 0.245, 0.240, 24, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_rubber)
        create_cylinder("ChromeDish", 0.215, 0.246, 20, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_chrome)
        create_cylinder("ChromeDome", 0.075, 0.275, 14, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_chrome)
        for i in range(8):
            a = i * (2 * math.pi / 8)
            create_cylinder(f"Slot_{i}", 0.026, 0.252, 8, (0, math.cos(a) * 0.14, math.sin(a) * 0.14), (0, math.pi / 2, 0), mat=mat_dark)
        return save_and_export("components/wheel_alloy.blend", "components/wheel_alloy.glb")

    else:
        # Premium Bi-Tone Machined 6-Twin-Spoke Executive Alloy with gold bead bolts (Photos 3 & 4!)
        create_cylinder("DarkBarrel", 0.225, 0.242, 22, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_dark)
        create_cylinder("MachinedLip", 0.225, 0.246, 22, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_chrome)
        create_cylinder("InnerRecess", 0.20, 0.248, 22, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_dark)
        for i in range(6):
            a = i * (2 * math.pi / 6)
            create_box(f"Spoke_{i}", (0.254, 0.042, 0.20), (0, math.cos(a) * 0.10, math.sin(a) * 0.10), (a + math.pi / 2, 0, 0), mat=mat_chrome)
        for i in range(12):
            a = i * (2 * math.pi / 12)
            create_cylinder(f"Bead_{i}", 0.011, 0.255, 6, (0, math.cos(a) * 0.205, math.sin(a) * 0.205), (0, math.pi / 2, 0), mat=mat_gold)
        create_cylinder("CenterCap", 0.062, 0.262, 14, (0, 0, 0), (0, math.pi / 2, 0), mat=mat_chrome)
        return save_and_export("components/wheel_premium.blend", "components/wheel_premium.glb")


def build_roof_rack(kind):
    reset_scene()
    mat_rack = make_pbr_material("Rack_MatteBlack", "#1D232E", roughness=0.45, metallic=0.68)
    mat_bag = make_pbr_material("Rack_CanvasBag", "#9B5232", roughness=0.84)
    mat_strap = make_pbr_material("Rack_Strap", "#D98A2B", roughness=0.72)
    mat_rubber = make_pbr_material("Rack_SpareTire", "#181B20", roughness=0.88)
    mat_rim = make_pbr_material("Rack_SpareRim", "#A5B0BD", roughness=0.35, metallic=0.72)
    mat_led = make_pbr_material("Rack_LED", "#F0F9FF", roughness=0.1, emissive_hex="#E0F4FF", emissive_strength=1.8)

    if kind == "utility":
        # Harare Utility Roof Rack + Spare Tyre + Strapped Market Cargo
        for sx in (-0.62, 0.62):
            create_cylinder(f"Rail_{sx}", 0.022, 2.75, 10, (sx, 0.20, 0.12), (math.pi / 2, 0, 0), mat=mat_rack)
            for fy in (-0.95, 0.20, 1.35):
                create_box(f"Foot_{sx}_{fy}", (0.04, 0.06, 0.12), (sx, fy, 0.06), mat=mat_rack)
        for fy in (-1.05, -0.42, 0.20, 0.82, 1.45):
            create_cylinder(f"Cross_{fy}", 0.018, 1.24, 8, (0, fy, 0.11), (0, math.pi / 2, 0), mat=mat_rack)
        create_box("CargoDuffel", (0.86, 0.68, 0.28), (-0.08, 0.85, 0.25), mat=mat_bag, bevel_width=0.08, bevel_segments=2)
        create_box("CargoStrap", (0.89, 0.08, 0.30), (-0.08, 0.85, 0.25), mat=mat_strap)
        create_cylinder("SpareTire", 0.29, 0.18, 16, (0.12, -0.22, 0.20), mat=mat_rubber)
        create_cylinder("SpareRim", 0.15, 0.19, 12, (0.12, -0.22, 0.20), mat=mat_rim)
        return save_and_export("components/roof_rack.blend", "components/roof_rack.glb")
    else:
        # Heavy-Duty Matte-Black Expedition Basket Rack with Forward LED Bar (Photo 3!)
        for sx in (-0.68, 0.68):
            create_cylinder(f"BotRail_{sx}", 0.024, 3.15, 10, (sx, 0.18, 0.11), (math.pi / 2, 0, 0), mat=mat_rack)
            create_cylinder(f"TopRail_{sx}", 0.022, 3.05, 10, (sx, 0.18, 0.29), (math.pi / 2, 0, 0), mat=mat_rack)
            for fy in (-1.25, -0.35, 0.55, 1.45):
                create_box(f"Post_{sx}_{fy}", (0.045, 0.055, 0.28), (sx, fy, 0.14), mat=mat_rack)
        for fy in (-1.35, -0.65, 0.10, 0.85, 1.65):
            create_cylinder(f"FloorCross_{fy}", 0.018, 1.36, 8, (0, fy, 0.11), (0, math.pi / 2, 0), mat=mat_rack)
        create_cylinder("FrontGuard", 0.024, 1.36, 10, (0, -1.36, 0.29), (0, math.pi / 2, 0), mat=mat_rack)
        create_cylinder("RearGuard", 0.024, 1.36, 10, (0, 1.70, 0.29), (0, math.pi / 2, 0), mat=mat_rack)
        # Forward LED Lightbar
        create_box("LEDBar_House", (1.02, 0.10, 0.08), (0, -1.42, 0.22), mat=mat_rack, bevel_width=0.015)
        create_box("LEDBar_Lens", (0.94, 0.03, 0.05), (0, -1.47, 0.22), mat=mat_led)
        # Twin Rugged Travel Cases
        create_box("Case1", (0.58, 0.82, 0.22), (-0.30, 0.72, 0.22), mat=mat_rack, bevel_width=0.03)
        create_box("Case2", (0.54, 0.64, 0.22), (0.30, 0.82, 0.22), mat=mat_bag, bevel_width=0.03)
        return save_and_export("components/roof_expedition.blend", "components/roof_expedition.glb")


def build_bumper_attachment(kind):
    reset_scene()
    mat_chrome = make_pbr_material("BumperAtt_Chrome", "#E8EEF5", roughness=0.14, metallic=0.92)
    mat_matte = make_pbr_material("BumperAtt_MatteBlack", "#1A1E26", roughness=0.58, metallic=0.25)
    mat_skid = make_pbr_material("BumperAtt_SkidSilver", "#BCC6D2", roughness=0.32, metallic=0.78)
    mat_led = make_pbr_material("BumperAtt_LED", "#F2FAFF", roughness=0.10, emissive_hex="#E5F6FF", emissive_strength=1.8)

    if kind == "nudge":
        # Polished Chrome Tubular Front Nudge Bar
        create_cylinder("Nudge_Top", 0.032, 0.92, 12, (0, -0.10, 0.30), (0, math.pi / 2, 0), mat=mat_chrome)
        create_cylinder("Nudge_Bot", 0.032, 1.06, 12, (0, -0.12, 0.02), (0, math.pi / 2, 0), mat=mat_chrome)
        for sx in (-0.46, 0.46):
            create_cylinder(f"Nudge_Side_{sx}", 0.032, 0.34, 12, (sx, -0.10, 0.16), (0.08, 0, 0), mat=mat_chrome)
        create_box("Nudge_Skid", (0.76, 0.06, 0.14), (0, -0.09, -0.04), (0.35, 0, 0), mat=mat_skid)
        return save_and_export("components/bumper_nudge.blend", "components/bumper_nudge.glb")
    else:
        # Heavy-Duty Matte-Black HiAce OE Off-Road Bumper Guard + Twin Auxiliary LED Pods (Photo 3!)
        create_box("Guard_Center", (1.28, 0.16, 0.24), (0, -0.10, 0.06), mat=mat_matte, bevel_width=0.035)
        create_box("Guard_UpperArch", (0.96, 0.12, 0.26), (0, -0.07, 0.28), mat=mat_matte, bevel_width=0.03)
        create_box("Guard_Skid", (0.92, 0.10, 0.10), (0, -0.12, -0.07), (0.28, 0, 0), mat=mat_skid, bevel_width=0.015)
        for sx in (-0.36, 0.36):
            create_box(f"Guard_LEDPod_{sx}", (0.18, 0.05, 0.08), (sx, -0.185, 0.08), mat=mat_led, bevel_width=0.01)
        return save_and_export("components/bumper_guard.blend", "components/bumper_guard.glb")


def build_all_kombis_and_components():
    stats = {}
    stats["hiace_old_h100"] = build_hiace_old_h100()
    stats["hiace_standard_h200"] = build_hiace_standard_h200()
    stats["hiace_newer_quantum"] = build_hiace_newer_quantum()
    stats["wheel_steel"] = build_wheel_component("steel")
    stats["wheel_alloy"] = build_wheel_component("alloy")
    stats["wheel_premium"] = build_wheel_component("premium")
    stats["roof_rack"] = build_roof_rack("utility")
    stats["roof_expedition"] = build_roof_rack("expedition")
    stats["bumper_nudge"] = build_bumper_attachment("nudge")
    stats["bumper_guard"] = build_bumper_attachment("guard")
    return stats


if __name__ == "__main__":
    build_all_kombis_and_components()
