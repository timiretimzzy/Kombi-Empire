"""
KE-D1-VR Hero Vehicle Visual Refinement Pipeline
------------------------------------------------
Authors three genuinely distinct, automotive-grade Southern African Toyota HiAce generations
plus 3 revolved 3D wheel assemblies & 4 modular exterior accessories in Blender 4.2.16 LTS:

  1. hiace_old_h100 (1998 Toyota HiAce H100 High-Roof):
     Smooth bulbous high-roof dome with twin upper roof skylight windows, classic flat cab-over nose,
     full-width chrome slatted grille, wrap-around rectangular halogen headlights + large amber corners,
     deep black wrap-around bumper with intake & fog lamps, 2 large flush rounded side windows,
     vertical B-pillar vent, sliding door track, semicircular cut wheel arches, twin roof brow lamps.

  2. hiace_standard_h200 (2007 Toyota HiAce H200 Siyaya / Commuter):
     Long-wheelbase high-roof commuter (5.32 m) with signature H200 stepped front nose, 2-bar chrome
     trapezoidal grille, tall crystal clear wrap-around headlights, body-colored bumper with lower
     intake & fog pockets, stepped-down front cab door window, swept-down leading passenger glass
     across 4 sliding commuter bays, crisp black sliding-door rail channel, sculpted circular wheel arches,
     chrome mirrors, stainless side step bars, and tall vertical corner taillights.

  3. hiace_newer_quantum (2018+ Toyota HiAce Quantum / H300 Facelift):
     True modern semi-bonnet front hood (5.26 m L x 1.92 m W x 2.02 m H) with forward front axle,
     swept-back angular LED DRL headlights, bold two-tier chrome wing bar + wide gloss-black slatted
     trapezoid grille, tall vertical black fog-lamp & 5-LED DRL cheek bezels, steeply dipped front
     quarter door glass, flush darkened rear glasshouse with curved upswept front corner, clean modern
     body-colored mirrors & handles, rear roof spoiler, and modern C-shaped LED taillights.

All three share compatible modular PBR material slots & sockets for Three.js `modularKombiAssembler.ts`.
"""
import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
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


def make_automotive_materials():
    """Creates automotive PBR materials with clear separation of paint, chrome, matte trim, glass & lights."""
    return {
        "primary": make_pbr_material("Kombi_PrimaryPaint", "#F2EEE5", roughness=0.20, metallic=0.18),
        "stripe": make_pbr_material("Kombi_StripePaint", "#D98A2B", roughness=0.22, metallic=0.14),
        "accent": make_pbr_material("Kombi_AccentTrim", "#245C43", roughness=0.26, metallic=0.12),
        "bumper": make_pbr_material("Kombi_BumperDark", "#1C2028", roughness=0.66, metallic=0.04),
        "rubber": make_pbr_material("Kombi_RubberSeal", "#13161C", roughness=0.82, metallic=0.0),
        "grille": make_pbr_material("Kombi_GrilleDark", "#12151B", roughness=0.58, metallic=0.12),
        "chrome": make_pbr_material("Kombi_Chrome", "#E8EEF5", roughness=0.10, metallic=0.96),
        "glass": make_pbr_material("Kombi_Glass", "#1C2F42", roughness=0.04, metallic=0.10, alpha=0.36),
        "lens_clear": make_pbr_material("Kombi_LensClear", "#EDF6FF", roughness=0.05, metallic=0.08, alpha=0.30),
        "interior": make_pbr_material("Kombi_InteriorDark", "#252A33", roughness=0.84, metallic=0.0),
        "interior_trim": make_pbr_material("Kombi_InteriorTrim", "#3A404B", roughness=0.78, metallic=0.02),
        "headliner": make_pbr_material("Kombi_Headliner", "#C8C3B8", roughness=0.90, metallic=0.0),
        "seat": make_pbr_material("Kombi_SeatFabric", "#55443A", roughness=0.82, metallic=0.0),
        "seat_accent": make_pbr_material("Kombi_SeatAccent", "#C48A47", roughness=0.72, metallic=0.0),
        "headlight": make_pbr_material(
            "Kombi_Headlight", "#FFF8E4", roughness=0.08, metallic=0.15,
            emissive_hex="#FFECC0", emissive_strength=0.90,
        ),
        "drl": make_pbr_material(
            "Kombi_DRL", "#F2FAFF", roughness=0.06, metallic=0.10,
            emissive_hex="#DDF4FF", emissive_strength=1.55,
        ),
        "indicator": make_pbr_material(
            "Kombi_Indicator", "#E07B12", roughness=0.16, metallic=0.06,
            emissive_hex="#F59E0B", emissive_strength=0.55,
        ),
        "taillight": make_pbr_material(
            "Kombi_Taillight", "#C42222", roughness=0.14, metallic=0.06,
            emissive_hex="#EF4444", emissive_strength=0.85,
        ),
        "reverse": make_pbr_material(
            "Kombi_ReverseLight", "#ECEFF4", roughness=0.12, metallic=0.08,
            emissive_hex="#FFFFFF", emissive_strength=0.25,
        ),
        "plate": make_pbr_material(
            "Kombi_LicensePlate", "#F2C14E", roughness=0.38, metallic=0.12,
            albedo_tex=os.path.join(TEX_ROOT, "vehicles", "kombi_plate_aek.png"),
        ),
        "dest": make_pbr_material(
            "Kombi_DestBoard", "#132036", roughness=0.38, metallic=0.05,
            albedo_tex=os.path.join(TEX_ROOT, "vehicles", "kombi_dest_mbare.png"),
        ),
    }


def set_smooth_with_sharp_edges(obj, angle_deg=38.0):
    """Smooths curved automotive panels while preserving crisp character lines & hard bevel edges."""
    mesh = obj.data
    for p in mesh.polygons:
        p.use_smooth = True
    # Blender 4.2 smooth-by-angle via edge split or weighted normal (glTF respects custom split normals!)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mod = obj.modifiers.new(name="EdgeSplitSmooth", type="EDGE_SPLIT")
    mod.split_angle = math.radians(angle_deg)
    mod.use_edge_angle = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)


def apply_subsurf(obj, levels=1):
    """Applies Catmull-Clark subdivision cleanly for organic curved automotive sheet metal."""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mod = obj.modifiers.new(name="AutoSubsurf", type="SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    mod.subdivision_type = "CATMULL_CLARK"
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)


def apply_boolean_difference(target_obj, cutter_obj, solver="FAST"):
    """Cuts a clean 3D recess/opening (wheel arch or window cutout) and deletes the temporary cutter."""
    bpy.context.view_layer.objects.active = target_obj
    target_obj.select_set(True)
    mod = target_obj.modifiers.new(name="Cut_" + cutter_obj.name, type="BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cutter_obj
    mod.solver = solver
    bpy.ops.object.modifier_apply(modifier=mod.name)
    target_obj.select_set(False)
    bpy.data.objects.remove(cutter_obj, do_unlink=True)


def create_rounded_rect_cutter(name, size_x, size_y, size_z, radius, location, rotation=(0, 0, 0), bevel_segs=3):
    """Creates a rounded-corner 3D prism cutter for authentic rounded automotive window cutouts."""
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(size_x, size_y, size_z), verts=bm.verts)
    # Bevel edges parallel to the shortest / cutting axis for smooth rounded window corners
    if radius > 0.002:
        # Select edges along the cutting axis (X if cutting sides, Y if cutting front/rear)
        edges_to_bevel = []
        if size_x >= size_y and size_x >= size_z:
            # Cutting along X (side windows): bevel edges aligned with X!
            for e in bm.edges:
                d = e.verts[0].co - e.verts[1].co
                if abs(d.x) > abs(d.y) and abs(d.x) > abs(d.z):
                    edges_to_bevel.append(e)
        else:
            # Cutting along Y (windshield / rear glass): bevel edges aligned with Y!
            for e in bm.edges:
                d = e.verts[0].co - e.verts[1].co
                if abs(d.y) > abs(d.x) and abs(d.y) > abs(d.z):
                    edges_to_bevel.append(e)
        if edges_to_bevel:
            bmesh.ops.bevel(
                bm,
                geom=edges_to_bevel,
                offset=radius,
                segments=bevel_segs,
                affect="EDGES",
                clamp_overlap=True,
            )
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    bpy.context.collection.objects.link(obj)
    return obj


def create_polygon_extrusion_cutter(name, yz_pts, width_x, center_x=0.0):
    """Extrudes a custom 2D side-profile polygon (e.g., stepped H200 / dipped Quantum cab window) along X."""
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    v_left = [bm.verts.new((center_x - width_x * 0.5, y, z)) for (y, z) in yz_pts]
    v_right = [bm.verts.new((center_x + width_x * 0.5, y, z)) for (y, z) in yz_pts]
    bm.faces.new(tuple(v_left))
    bm.faces.new(tuple(reversed(v_right)))
    n = len(yz_pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((v_left[i], v_left[j], v_right[j], v_right[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def create_polygon_glass_pane(name, yz_pts, x_pos, thickness, mat):
    """Creates a thin flush glass sheet matching a custom side window polygon (with subtle chamfer)."""
    obj = create_polygon_extrusion_cutter(name, yz_pts, thickness, center_x=x_pos)
    assign_material(obj, mat)
    box_uv_project(obj, scale=0.5)
    return obj


def create_polygon_gasket_ring(name, yz_pts, x_pos, depth_x, border_t, mat):
    """Creates a realistic recessed black rubber weatherstrip gasket hugging a custom polygon window."""
    # Compute centroid of yz_pts to shrink inward cleanly
    cy = sum(p[0] for p in yz_pts) / len(yz_pts)
    cz = sum(p[1] for p in yz_pts) / len(yz_pts)
    inner_pts = []
    for (y, z) in yz_pts:
        dy, dz = y - cy, z - cz
        dist = max(1e-4, math.hypot(dy, dz))
        shrink = min(border_t, dist * 0.35)
        inner_pts.append((y - dy / dist * shrink, z - dz / dist * shrink))

    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    n = len(yz_pts)
    x0 = x_pos - depth_x * 0.5
    x1 = x_pos + depth_x * 0.5
    o_l = [bm.verts.new((x0, y, z)) for (y, z) in yz_pts]
    o_r = [bm.verts.new((x1, y, z)) for (y, z) in yz_pts]
    i_l = [bm.verts.new((x0, y, z)) for (y, z) in inner_pts]
    i_r = [bm.verts.new((x1, y, z)) for (y, z) in inner_pts]

    for k in range(n):
        kn = (k + 1) % n
        bm.faces.new((o_l[k], o_l[kn], i_l[kn], i_l[k]))
        bm.faces.new((o_r[kn], o_r[k], i_r[k], i_r[kn]))
        bm.faces.new((o_l[k], o_r[k], o_r[kn], o_l[kn]))
        bm.faces.new((i_l[kn], i_r[kn], i_r[k], i_l[k]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, mat)
    box_uv_project(obj, scale=0.6)
    return obj


def create_lofted_shell(name, cross_sections, mat, subsurf_levels=1):
    """
    Lofts a closed automotive body shell from longitudinal (Y) cross-sections and applies
    Catmull-Clark Subdivision Surface for organic, smooth automotive curvature.
    """
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    rings = []
    for y_pos, pts in cross_sections:
        ring = [bm.verts.new((x, y_pos, z)) for (x, z) in pts]
        rings.append(ring)

    n_pts = len(rings[0])
    # Cap front & rear with inset quad fan via center pole for clean subsurf!
    def cap_ring(ring, reverse=False):
        cy = ring[0].co.y
        cz = sum(v.co.z for v in ring) / len(ring)
        center = bm.verts.new((0.0, cy, cz))
        for i in range(len(ring)):
            v0 = ring[i]
            v1 = ring[(i + 1) % len(ring)]
            if reverse:
                bm.faces.new((v1, v0, center))
            else:
                bm.faces.new((v0, v1, center))

    cap_ring(rings[0], reverse=True)
    cap_ring(rings[-1], reverse=False)

    for r_i in range(len(rings) - 1):
        r0 = rings[r_i]
        r1 = rings[r_i + 1]
        for p_i in range(n_pts):
            pn = (p_i + 1) % n_pts
            bm.faces.new((r0[p_i], r0[pn], r1[pn], r1[p_i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, mat)
    if subsurf_levels > 0:
        apply_subsurf(obj, levels=subsurf_levels)
    for p in obj.data.polygons:
        p.use_smooth = True
    box_uv_project(obj, scale=0.45)
    return obj


def carve_wheel_arches_and_liners(body_obj, axles, half_w, mats, flare_mat=None):
    """
    Carves TRUE semicircular 3D wheel wells out of the body shell, lines them with matte dark
    inner wheel-well tubs, and adds sculpted rounded wheel arch eyebrow flares!
    axles: list of (y_center, arch_radius, arch_center_z)
    """
    for idx, (ay, ar, az) in enumerate(axles):
        # 1. Cut through both left & right lower fenders using a smooth horizontal cylinder
        cutter = create_cylinder(
            f"ArchCut_{idx}",
            radius=ar,
            depth=half_w * 2.5,
            segments=24,
            location=(0.0, ay, az),
            rotation=(0.0, math.pi / 2.0, 0.0),
            smooth=False,
        )
        # Flatten bottom of arch cutter so it clears down to Z = 0
        bm = bmesh.new()
        bm.from_mesh(cutter.data)
        for v in bm.verts:
            if v.co.x > 0.05:  # Remember cylinder is rotated 90 deg around Y -> local +X is -Z!
                v.co.x = max(v.co.x, az + 0.20)
        bm.to_mesh(cutter.data)
        bm.free()
        apply_boolean_difference(body_obj, cutter, solver="FAST")

        # 2. Inner dark wheel-well liner arch (clipped above Z=0.22 so nothing ever pokes below the rocker!)
        for side_i, sx in enumerate((-1, 1)):
            liner_x = sx * (half_w - 0.24)
            liner_obj = create_cylinder(
                f"WheelLiner_{idx}_{side_i}",
                radius=ar - 0.025,
                depth=0.26,
                segments=20,
                location=(liner_x, ay, az),
                rotation=(0.0, math.pi / 2.0, 0.0),
                mat=mats["rubber"],
                smooth=True,
            )
            # Clip bottom half of liner mesh above ground/axle so it stays tucked strictly inside the wheel arch
            bm_l = bmesh.new()
            bm_l.from_mesh(liner_obj.data)
            for v in bm_l.verts:
                # Rotated +90 deg around Y: local +X corresponds to world -Z (downward)
                if v.co.x > 0.08:
                    v.co.x = 0.08
            bm_l.to_mesh(liner_obj.data)
            bm_l.free()

            # Sculpted semicircular arch eyebrow lip (upper 195 deg arc)
            flare_r = ar + 0.015
            lip_mesh = bpy.data.meshes.new(f"ArchLip_{idx}_{side_i}_m")
            bm = bmesh.new()
            segs = 18
            lip_rings = []
            for s in range(segs + 1):
                ang = math.radians(-8.0 + (196.0 * s / segs))
                cy = ay - math.cos(ang) * flare_r
                cz = az + math.sin(ang) * flare_r
                ny = -math.cos(ang)
                nz = math.sin(ang)
                # 4-point cross-section around the arch lip
                px_out = sx * (half_w + 0.018)
                px_in = sx * (half_w - 0.035)
                pts = [
                    (px_in, cy, cz),
                    (px_out, cy, cz),
                    (px_out, cy + ny * 0.048, cz + nz * 0.048),
                    (px_in, cy + ny * 0.052, cz + nz * 0.052),
                ]
                lip_rings.append([bm.verts.new(p) for p in pts])
            for s in range(segs):
                r0, r1 = lip_rings[s], lip_rings[s + 1]
                for k in range(4):
                    kn = (k + 1) % 4
                    if sx > 0:
                        bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
                    else:
                        bm.faces.new((r0[kn], r0[k], r1[k], r1[kn]))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(lip_mesh)
            bm.free()
            lip_obj = bpy.data.objects.new(f"ArchLip_{idx}_{side_i}", lip_mesh)
            bpy.context.collection.objects.link(lip_obj)
            assign_material(lip_obj, flare_mat or mats["primary"])
            for p in lip_mesh.polygons:
                p.use_smooth = True
            box_uv_project(lip_obj, scale=0.5)


def build_detailed_cabin_interior(mats, spec):
    """
    Builds a richly detailed visible cabin interior tailored to each HiAce generation:
    - Cabin floor, inner wheel-arch humps, side door trim cards, armrests & light interior headliner
    - Sculpted multi-tier RHD dashboard, instrument binnacle, center console, gear shifter & 3-spoke steering wheel
    - Driver & front passenger bucket seats with side bolsters, twin chrome headrest posts & headrests
    - 3 to 4 rows of sculpted commuter/executive passenger seats with center aisle & grab handles
    """
    half_w = spec["half_w"] - 0.11
    dash_y = spec["dash_y"]
    cab_y = spec["cab_seat_y"]
    rear_y = spec["rear_y"]
    floor_z = spec["floor_z"]
    roof_z = spec["interior_roof_z"]
    row_ys = spec["seat_rows_y"]
    executive = spec.get("executive", False)

    # 1. Cabin floor pan & interior ceiling headliner tucked cleanly inside the roof crown!
    floor_len = (rear_y - dash_y) + 0.55
    floor_cy = (rear_y + dash_y) * 0.5
    create_box("Int_Floor", (half_w * 2.0, floor_len, 0.08), (0, floor_cy, floor_z), mat=mats["interior"])
    # Tuck headliner strictly inside the flat rear roof section so it never pokes through the curved front/rear roof brows!
    hl_start_y = cab_y + 0.15
    hl_end_y = rear_y - 0.35
    hl_len = max(1.2, hl_end_y - hl_start_y)
    create_box("Int_Headliner", (half_w * 1.32, hl_len, 0.04), (0, (hl_start_y + hl_end_y) * 0.5, roof_z - 0.04), mat=mats["headliner"])
    create_box("Int_RearviewMirror", (0.22, 0.035, 0.065), (0.0, dash_y + 0.28, roof_z - 0.24), mat=mats["bumper"], bevel_width=0.008)

    # 2. Inner Side Door Trim Cards & Armrests (visible through side windows!)
    for sx in (-1, 1):
        create_box(
            f"Int_DoorCard_{sx}",
            (0.06, floor_len * 0.94, 0.62),
            (sx * (half_w - 0.03), floor_cy, floor_z + 0.34),
            mat=mats["interior_trim"],
            bevel_width=0.015,
        )
        create_box(
            f"Int_Armrest_{sx}",
            (0.09, 0.55, 0.06),
            (sx * (half_w - 0.06), cab_y - 0.10, floor_z + 0.42),
            mat=mats["interior"],
            bevel_width=0.012,
        )

    # 3. Sculpted Multi-Tier RHD Dashboard, Instrument Hood, Center Console & Gear Lever
    create_box("Int_DashMain", (half_w * 1.92, 0.42, 0.32), (0, dash_y, floor_z + 0.56), mat=mats["interior"], bevel_width=0.035)
    create_box("Int_DashUpperPad", (half_w * 1.86, 0.46, 0.09), (0, dash_y - 0.02, floor_z + 0.72), mat=mats["interior_trim"], bevel_width=0.025)
    # RHD Gauge Binnacle Hood (Right side = +X when facing -Y!)
    driver_x = 0.43 if half_w > 0.78 else 0.38
    create_box("Int_GaugeHood", (0.44, 0.28, 0.16), (driver_x, dash_y + 0.04, floor_z + 0.79), mat=mats["interior"], bevel_width=0.03)
    # Center audio/HVAC console & gear lever
    create_box("Int_CenterConsole", (0.30, 0.36, 0.44), (0.0, dash_y + 0.18, floor_z + 0.34), mat=mats["interior_trim"], bevel_width=0.02)
    create_cylinder("Int_GearStick", 0.016, 0.28, 8, (0.04, dash_y + 0.28, floor_z + 0.52), (0.28, 0, 0), mat=mats["chrome"])
    create_cylinder("Int_GearKnob", 0.028, 0.045, 10, (0.04, dash_y + 0.32, floor_z + 0.65), (0.28, 0, 0), mat=mats["bumper"])

    # 4. Realistic 3-Spoke RHD Steering Wheel & Column
    col_y = dash_y + 0.26
    col_z = floor_z + 0.68
    create_cylinder("Int_SteerCol", 0.032, 0.34, 10, (driver_x, col_y, col_z), (1.02, 0, 0), mat=mats["bumper"])
    # Torus steering wheel rim using revolved bmesh
    sw_center = Vector((driver_x, col_y + 0.15, col_z + 0.11))
    sw_rot = Euler((1.02, 0, 0), "XYZ").to_matrix()
    bm = bmesh.new()
    rim_r = 0.18
    tube_r = 0.018
    n_maj, n_min = 20, 8
    rings = []
    for i in range(n_maj):
        a = 2.0 * math.pi * i / n_maj
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(n_min):
            b = 2.0 * math.pi * j / n_min
            cb, sb = math.cos(b), math.sin(b)
            local = Vector(((rim_r + tube_r * cb) * ca, (rim_r + tube_r * cb) * sa, tube_r * sb))
            ring.append(bm.verts.new(sw_center + (sw_rot @ local)))
        rings.append(ring)
    for i in range(n_maj):
        r0, r1 = rings[i], rings[(i + 1) % n_maj]
        for j in range(n_min):
            jn = (j + 1) % n_min
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    sw_mesh = bpy.data.meshes.new("Int_SteerRim_m")
    bm.to_mesh(sw_mesh)
    bm.free()
    sw_obj = bpy.data.objects.new("Int_SteerRim", sw_mesh)
    bpy.context.collection.objects.link(sw_obj)
    assign_material(sw_obj, mats["bumper"])
    for p in sw_mesh.polygons:
        p.use_smooth = True
    # Horn center pad + 3 spokes
    create_cylinder("Int_SteerHub", 0.055, 0.04, 12, sw_center, (1.02, 0, 0), mat=mats["interior_trim"])
    for ang in (0.0, 2.25, -2.25):
        sp_dir = sw_rot @ Vector((math.cos(ang) * 0.09, math.sin(ang) * 0.09, 0))
        create_box(f"Int_Spoke_{ang:.1f}", (0.14, 0.024, 0.022), sw_center + sp_dir, (1.02, 0, ang), mat=mats["interior_trim"])

    # 5. Helper for Sculpted Bucket / Commuter Seat with Bolsters & Twin Chrome Headrest Posts
    def add_sculpted_seat(tag, sx, sy, sz, width=0.45, accent_head=False):
        # Pedestal base
        create_box(f"{tag}_ped", (width * 0.72, 0.36, 0.24), (sx, sy, sz + 0.12), mat=mats["bumper"])
        # Seat cushion + side thigh bolsters
        create_box(f"{tag}_pan", (width, 0.46, 0.13), (sx, sy, sz + 0.29), mat=mats["seat"], bevel_width=0.035, bevel_segments=2)
        for bx in (-1, 1):
            create_box(f"{tag}_bolB_{bx}", (0.08, 0.42, 0.09), (sx + bx * (width * 0.44), sy, sz + 0.34), mat=mats["seat_accent" if accent_head else "seat"], bevel_width=0.025)
        # Contoured backrest + shoulder bolsters
        create_box(f"{tag}_back", (width * 0.94, 0.13, 0.56), (sx, sy + 0.20, sz + 0.61), (0.15, 0, 0), mat=mats["seat"], bevel_width=0.035, bevel_segments=2)
        if executive:
            for bx in (-1, 1):
                create_box(f"{tag}_bolS_{bx}", (0.075, 0.14, 0.44), (sx + bx * (width * 0.42), sy + 0.18, sz + 0.60), (0.15, 0, 0), mat=mats["seat_accent"], bevel_width=0.02)
        # Twin chrome headrest posts + sculpted headrest
        for px in (-0.06, 0.06):
            create_cylinder(f"{tag}_hrp_{px}", 0.009, 0.12, 6, (sx + px, sy + 0.24, sz + 0.91), (0.12, 0, 0), mat=mats["chrome"])
        create_box(
            f"{tag}_head",
            (0.24, 0.10, 0.18),
            (sx, sy + 0.25, sz + 1.02),
            (0.10, 0, 0),
            mat=mats["seat_accent" if accent_head else "seat"],
            bevel_width=0.035,
            bevel_segments=2,
        )

    # Front Cab Driver & Co-Driver Seats
    add_sculpted_seat("CabSeat_Drv", driver_x, cab_y, floor_z + 0.04, width=0.47, accent_head=executive)
    add_sculpted_seat("CabSeat_Co", -driver_x, cab_y, floor_z + 0.04, width=0.47, accent_head=executive)

    # Rear Commuter Passenger Rows (2-seat bank on left + 1-seat aisle side on right, plus full rear bench!)
    for r_i, ry in enumerate(row_ys):
        is_last = r_i == len(row_ys) - 1
        if is_last:
            xs = (-0.48, 0.0, 0.48)
            w = 0.44
        elif executive:
            xs = (-0.46, 0.02, 0.52)
            w = 0.42
        else:
            xs = (-0.48, -0.02, 0.50)
            w = 0.43
        for s_i, sx in enumerate(xs):
            add_sculpted_seat(f"Pax_{r_i}_{s_i}", sx, ry, floor_z + 0.04, width=w, accent_head=executive)


def add_wipers(prefix, cowl_y, cowl_z, slant_rad, mats):
    """Adds twin sculpted black windshield wiper arms resting cleanly on the lower windshield cowl."""
    for i, wx in enumerate((-0.44, 0.14)):
        create_cylinder(f"{prefix}_WiperPivot_{i}", 0.018, 0.04, 8, (wx, cowl_y, cowl_z), (slant_rad, 0, 0), mat=mats["bumper"])
        create_box(f"{prefix}_WiperArm_{i}", (0.48, 0.018, 0.024), (wx + 0.22, cowl_y - 0.015, cowl_z + 0.03), (slant_rad, 0, 0.08), mat=mats["bumper"])


def add_side_livery_stripe(prefix, y_start, y_end, z_stripe, x_surface, stripe_h, mats, include_accent=True):
    """Applies a flush automotive side livery stripe band hugging the beltline cleanly."""
    seg_len = y_end - y_start
    cy = (y_start + y_end) * 0.5
    for sx in (-1, 1):
        create_box(
            f"{prefix}_Stripe_{sx}",
            (0.014, seg_len, stripe_h),
            (sx * (x_surface + 0.004), cy, z_stripe),
            mat=mats["stripe"],
            bevel_width=0.002,
        )
        if include_accent:
            create_box(
                f"{prefix}_Accent_{sx}",
                (0.013, seg_len, stripe_h * 0.36),
                (sx * (x_surface + 0.003), cy, z_stripe - stripe_h * 0.68),
                mat=mats["accent"],
            )


def add_door_seams_and_track(prefix, x_surface, y_b_pillar, y_c_pillar, y_rear_tail, z_sill, z_belt, z_track, mats):
    """Adds crisp recessed black sliding door track groove, B/C-pillar shut lines, door handles & fuel flap."""
    for sx in (-1, 1):
        # Sliding door track groove on left (passenger curbside in RHD Zimbabwe) and subtle belt trim
        if sx == -1:
            t_len = (y_rear_tail - y_c_pillar) - 0.06
            create_box(
                f"{prefix}_SlideTrack",
                (0.022, t_len, 0.042),
                (sx * (x_surface + 0.002), (y_c_pillar + y_rear_tail) * 0.5, z_track),
                mat=mats["rubber"],
                bevel_width=0.004,
            )
            # Sliding door vertical handle
            create_box(
                f"{prefix}_SlideHandle",
                (0.036, 0.055, 0.14),
                (sx * (x_surface + 0.016), y_b_pillar + 0.16, z_belt - 0.12),
                mat=mats["bumper"],
                bevel_width=0.008,
            )
        # Front cab door handle
        create_box(
            f"{prefix}_CabHandle_{sx}",
            (0.036, 0.14, 0.042),
            (sx * (x_surface + 0.016), y_b_pillar - 0.18, z_belt - 0.08),
            mat=mats["bumper"],
            bevel_width=0.008,
        )
        # Subtle vertical door shut seams
        for tag, py in (("B", y_b_pillar), ("C", y_c_pillar)):
            create_box(
                f"{prefix}_Seam_{tag}_{sx}",
                (0.010, 0.012, z_belt - z_sill),
                (sx * (x_surface + 0.002), py, (z_sill + z_belt) * 0.5),
                mat=mats["rubber"],
            )


def add_mirror_assembly(prefix, x_attach, y_attach, z_attach, mirror_mat, mats, size=(0.15, 0.10, 0.22), stalk_style="bracket"):
    """Models realistic left & right wing mirrors on black stalks."""
    for sx in (-1, 1):
        if stalk_style == "bracket":
            # Classic H100 vertical black tubular mirror bracket
            create_cylinder(f"{prefix}_MStalk_{sx}", 0.014, 0.14, 8, (sx * (x_attach + 0.07), y_attach, z_attach - 0.04), (0, math.pi / 2, 0), mat=mats["bumper"])
            create_box(f"{prefix}_MHousing_{sx}", size, (sx * (x_attach + 0.14), y_attach, z_attach), mat=mirror_mat, bevel_width=0.025, bevel_segments=2)
            # Reflective mirror face on rear (+Y) side
            create_box(f"{prefix}_MGlass_{sx}", (size[0] * 0.80, 0.015, size[2] * 0.82), (sx * (x_attach + 0.14), y_attach + size[1] * 0.48, z_attach), mat=mats["chrome"])
        else:
            # Modern sculpted stalk + aerodynamic mirror cap (H200 / Quantum)
            create_box(f"{prefix}_MBase_{sx}", (0.04, 0.14, 0.12), (sx * x_attach, y_attach, z_attach - 0.04), mat=mats["bumper"], bevel_width=0.01)
            create_box(f"{prefix}_MNeck_{sx}", (0.12, 0.055, 0.045), (sx * (x_attach + 0.07), y_attach, z_attach - 0.04), mat=mats["bumper"], bevel_width=0.01)
            create_box(f"{prefix}_MHousing_{sx}", size, (sx * (x_attach + 0.15), y_attach + 0.01, z_attach + 0.02), mat=mirror_mat, bevel_width=0.032, bevel_segments=2)
            create_box(f"{prefix}_MGlass_{sx}", (size[0] * 0.78, 0.015, size[2] * 0.76), (sx * (x_attach + 0.15), y_attach + size[1] * 0.48, z_attach + 0.02), mat=mats["chrome"])


# =============================================================================
# GENERATION 1: 1998 TOYOTA HIACE H100 HIGH-ROOF ("OLD HIACE" — Reference Photo 1)
# =============================================================================
def build_hiace_old_h100():
    reset_scene()
    mats = make_automotive_materials()

    half_w = 0.84
    # Build smooth organic 1998 H100 High-Roof body profile (14 pts per ring, 11 longitudinal stations)
    def h100_ring(w_sill, w_belt, w_upper, w_roof, z_sill, z_belt, z_upper, z_dome):
        return [
            (-w_sill * 0.78, z_sill),
            (w_sill * 0.78, z_sill),
            (w_sill, z_sill + 0.09),
            (w_belt, z_belt - 0.18),
            (w_belt, z_belt),
            (w_upper, z_upper - 0.08),
            (w_upper * 0.94, z_upper + 0.09),
            (w_roof, z_dome - 0.07),
            (w_roof * 0.48, z_dome),
            (-w_roof * 0.48, z_dome),
            (-w_roof, z_dome - 0.07),
            (-w_upper * 0.94, z_upper + 0.09),
            (-w_upper, z_upper - 0.08),
            (-w_belt, z_belt),
            (-w_belt, z_belt - 0.18),
            (-w_sill, z_sill + 0.09),
        ]

    sections = [
        # Flat cab-over nose curving smoothly into rounded high-roof brow
        (-2.36, h100_ring(0.68, 0.72, 0.66, 0.56, 0.36, 0.88, 1.06, 1.14)),
        (-2.32, h100_ring(0.76, 0.82, 0.78, 0.68, 0.30, 1.06, 1.24, 1.32)),
        (-2.22, h100_ring(0.80, 0.84, 0.80, 0.70, 0.28, 1.14, 1.48, 1.56)),
        (-1.88, h100_ring(0.81, 0.84, 0.77, 0.62, 0.28, 1.15, 1.94, 2.16)),
        (-1.45, h100_ring(0.81, 0.84, 0.77, 0.58, 0.28, 1.15, 2.02, 2.26)),
        (-0.60, h100_ring(0.81, 0.84, 0.77, 0.58, 0.28, 1.15, 2.04, 2.27)),
        (0.50,  h100_ring(0.81, 0.84, 0.77, 0.58, 0.28, 1.15, 2.04, 2.27)),
        (1.60,  h100_ring(0.81, 0.84, 0.77, 0.58, 0.28, 1.15, 2.02, 2.25)),
        (2.16,  h100_ring(0.79, 0.83, 0.76, 0.58, 0.28, 1.15, 1.98, 2.20)),
        (2.33,  h100_ring(0.72, 0.78, 0.71, 0.54, 0.32, 1.14, 1.90, 2.08)),
        (2.38,  h100_ring(0.62, 0.68, 0.62, 0.46, 0.38, 1.12, 1.82, 1.96)),
    ]

    body = create_lofted_shell("H100_BodyShell", sections, mats["primary"], subsurf_levels=1)

    # 1. Carve TRUE semicircular wheel arch wells & add inner dark wheel liners + smooth arch lips
    carve_wheel_arches_and_liners(
        body,
        axles=[(-1.36, 0.395, 0.34), (1.34, 0.395, 0.34)],
        half_w=half_w,
        mats=mats,
        flare_mat=mats["primary"],
    )

    # 2. Carve TRUE recessed front windshield opening (flush with H100 sloped nose, zero brow overhang!)
    ws_angle = math.atan2(0.38, 0.68)
    ws_center = (0.0, -2.02, 1.56)
    ws_cut = create_rounded_rect_cutter(
        "H100_WSCut", 1.44, 0.56, 0.66, 0.08, ws_center, rotation=(-ws_angle, 0, 0)
    )
    apply_boolean_difference(body, ws_cut)
    create_box("H100_WSGasketTop", (1.42, 0.04, 0.036), (0, -1.87, 1.88), (-ws_angle, 0, 0), mat=mats["rubber"])
    create_box("H100_WSGasketBot", (1.46, 0.05, 0.042), (0, -2.21, 1.24), (-ws_angle, 0, 0), mat=mats["rubber"])
    create_box("H100_Windshield", (1.42, 0.022, 0.64), (0, -2.02, 1.56), (-ws_angle, 0, 0), mat=mats["glass"])
    # Windshield destination board inside lower glass
    dest = create_box("H100_DestBoard", (0.56, 0.018, 0.13), (-0.28, -2.11, 1.34), (-ws_angle, 0, 0), mat=mats["dest"])
    planar_face_uv(dest)
    add_wipers("H100", -2.23, 1.24, -ws_angle, mats)

    # 3. Carve TRUE recessed side windows (Front Cab Door + 2 Large Rounded Passenger Windows + 2 Roof Skylights!)
    # Front cab door window polygon (authentic H100 rounded trapezoidal cab glass)
    cab_pts = [
        (-1.82, 1.80),
        (-1.02, 1.82),
        (-1.00, 1.22),
        (-1.98, 1.22),
        (-2.08, 1.32),
    ]
    apply_boolean_difference(body, create_polygon_extrusion_cutter("H100_CabWinCut", cab_pts, 2.2))
    for sx in (-1, 1):
        create_polygon_gasket_ring(f"H100_CabGasket_{sx}", cab_pts, sx * 0.79, 0.05, 0.032, mats["rubber"])
        create_polygon_glass_pane(f"H100_CabGlass_{sx}", cab_pts, sx * 0.77, 0.02, mats["glass"])
        # Black smoked rain visor on top of cab window (Reference Photo 1!)
        create_box(f"H100_Visor_{sx}", (0.045, 0.80, 0.075), (sx * 0.825, -1.42, 1.80), (0, 0, 0), mat=mats["bumper"], bevel_width=0.01)

    # 2 Large Flush Rounded Passenger Windows (Mid sliding door + Rear quarter) — Reference Photo 1!
    for w_i, (wy, wlen) in enumerate(((-0.08, 1.48), (1.44, 1.28))):
        cut = create_rounded_rect_cutter(
            f"H100_PaxCut_{w_i}", 2.2, wlen, 0.58, 0.09, (0, wy, 1.54), bevel_segs=3
        )
        apply_boolean_difference(body, cut)
        for sx in (-1, 1):
            # Flush recessed glass + crisp rubber surround + vertical sliding pane divider
            g_pts = [
                (wy - wlen * 0.49, 1.26),
                (wy + wlen * 0.49, 1.26),
                (wy + wlen * 0.49, 1.82),
                (wy - wlen * 0.49, 1.82),
            ]
            create_polygon_gasket_ring(f"H100_PaxGasket_{w_i}_{sx}", g_pts, sx * 0.795, 0.045, 0.030, mats["rubber"])
            create_box(f"H100_PaxGlass_{w_i}_{sx}", (0.02, wlen - 0.03, 0.56), (sx * 0.78, wy, 1.54), mat=mats["glass"])
            create_box(f"H100_PaxMullion_{w_i}_{sx}", (0.032, 0.028, 0.56), (sx * 0.79, wy + 0.02, 1.54), mat=mats["rubber"])

    # Signature 1998 H100 High-Roof Upper Side Skylight Windows seated flush in roof shoulder (Reference Photo 1!)
    for sk_i, (sky, sklen) in enumerate(((0.10, 0.84), (1.34, 0.74))):
        for sx in (-1, 1):
            tilt = sx * 0.56
            create_box(f"H100_SkyFrame_{sk_i}_{sx}", (0.032, sklen, 0.18), (sx * 0.655, sky, 2.09), (0, tilt, 0), mat=mats["rubber"], bevel_width=0.012)
            create_box(f"H100_SkyGlass_{sk_i}_{sx}", (0.036, sklen - 0.05, 0.12), (sx * 0.660, sky, 2.09), (0, tilt, 0), mat=mats["glass"], bevel_width=0.008)

    # Rear Tailgate Recessed Window
    rear_cut = create_rounded_rect_cutter("H100_RearCut", 1.32, 0.45, 0.62, 0.08, (0, 2.28, 1.58))
    apply_boolean_difference(body, rear_cut)
    create_box("H100_RearGlass", (1.30, 0.022, 0.60), (0, 2.28, 1.58), mat=mats["glass"])
    create_box("H100_RearWiper", (0.34, 0.02, 0.022), (0.08, 2.34, 1.30), (0, 0, 0.06), mat=mats["bumper"])

    set_smooth_with_sharp_edges(body, angle_deg=38.0)

    # 4. SIGNATURE 1998 H100 FRONT FASCIA (Chrome Slatted Grille + Rectangular Halogens + Large Amber Corners + Deep Black Bumper!)
    # Recessed dark grille cavity
    create_box("H100_GrilleBacking", (0.94, 0.08, 0.24), (0, -2.32, 0.84), mat=mats["grille"])
    # Bright Chrome Outer Grille Surround Frame (Reference Photo 1!)
    create_box("H100_GrilleTopChrome", (0.98, 0.06, 0.036), (0, -2.355, 0.955), mat=mats["chrome"], bevel_width=0.008)
    create_box("H100_GrilleBotChrome", (0.98, 0.06, 0.032), (0, -2.355, 0.725), mat=mats["chrome"], bevel_width=0.008)
    for gx in (-0.475, 0.475):
        create_box(f"H100_GrilleSideC_{gx}", (0.032, 0.06, 0.25), (gx, -2.355, 0.84), mat=mats["chrome"], bevel_width=0.006)
    # Horizontal chrome-edged slats inside grille + central chrome Toyota oval badge
    for gz in (0.78, 0.84, 0.90):
        create_box(f"H100_GrilleSlat_{gz:.2f}", (0.90, 0.035, 0.016), (0, -2.35, gz), mat=mats["chrome"])
    create_cylinder("H100_BadgeRing", 0.052, 0.025, 16, (0, -2.37, 0.845), (math.pi / 2, 0, 0), mat=mats["chrome"])

    # Multi-layered 3D Headlight & Wrap-Around Amber Corner Indicator Assemblies
    for sx in (-1, 1):
        # Recessed headlight bucket + chrome reflector + glowing halogen lens
        create_box(f"H100_HLBucket_{sx}", (0.28, 0.10, 0.22), (sx * 0.61, -2.32, 0.84), mat=mats["grille"], bevel_width=0.012)
        create_box(f"H100_HLReflector_{sx}", (0.24, 0.04, 0.18), (sx * 0.61, -2.35, 0.84), mat=mats["chrome"], bevel_width=0.01)
        create_box(f"H100_HLLens_{sx}", (0.23, 0.03, 0.17), (sx * 0.61, -2.375, 0.84), mat=mats["headlight"], bevel_width=0.012)
        # Wrap-around Amber Corner Turn Indicator + slim lower amber marker strip (Reference Photo 1!)
        create_box(f"H100_CornerInd_{sx}", (0.12, 0.16, 0.21), (sx * 0.78, -2.29, 0.84), mat=mats["indicator"], bevel_width=0.025, bevel_segments=2)
        create_box(f"H100_LowerInd_{sx}", (0.34, 0.06, 0.042), (sx * 0.65, -2.355, 0.71), mat=mats["indicator"], bevel_width=0.008)

    # Deep Matte-Black Molded Wrap-Around Front Bumper with Intake Slot & Fog Lamps
    create_box("H100_FrontBumper", (1.72, 0.26, 0.34), (0, -2.33, 0.49), mat=mats["bumper"], bevel_width=0.045, bevel_segments=3)
    create_box("H100_BumperIntake", (0.94, 0.08, 0.11), (0, -2.44, 0.45), mat=mats["grille"], bevel_width=0.015)
    for sx in (-1, 1):
        create_cylinder(f"H100_Fog_{sx}", 0.038, 0.04, 12, (sx * 0.56, -2.455, 0.46), (math.pi / 2, 0, 0), mat=mats["drl"])

    # Iconic Twin Amber Roof Clearance Brow Lamps (First H100 photo!)
    for sx in (-1, 1):
        create_tapered_cylinder(f"H100_BrowLamp_{sx}", 0.042, 0.024, 0.048, 12, (sx * 0.42, -1.66, 2.21), (0.22, 0, 0), mat=mats["indicator"])

    # Front & Rear Plates + Rear Vertical Tailgate Lamps + Deep Black Rear Bumper
    fp = create_box("H100_FrontPlate", (0.44, 0.02, 0.11), (0, -2.465, 0.52), mat=mats["plate"])
    planar_face_uv(fp)
    create_box("H100_RearBumper", (1.72, 0.22, 0.28), (0, 2.34, 0.46), mat=mats["bumper"], bevel_width=0.04, bevel_segments=3)
    rp = create_box("H100_RearPlate", (0.44, 0.02, 0.11), (0, 2.39, 0.88), (0, 0, math.pi), mat=mats["plate"])
    planar_face_uv(rp)
    create_box("H100_RearGarnish", (0.56, 0.035, 0.06), (0, 2.38, 0.99), mat=mats["chrome"], bevel_width=0.01)

    for sx in (-1, 1):
        # 3-chamber vertical taillights (Red Brake + Amber Signal + White Reverse)
        create_box(f"H100_TLHousing_{sx}", (0.14, 0.10, 0.46), (sx * 0.76, 2.31, 0.86), mat=mats["bumper"], bevel_width=0.018)
        create_box(f"H100_TLRed_{sx}", (0.11, 0.04, 0.22), (sx * 0.76, 2.355, 0.96), mat=mats["taillight"], bevel_width=0.01)
        create_box(f"H100_TLAmb_{sx}", (0.11, 0.04, 0.10), (sx * 0.76, 2.355, 0.79), mat=mats["indicator"], bevel_width=0.008)
        create_box(f"H100_TLRev_{sx}", (0.11, 0.04, 0.08), (sx * 0.76, 2.355, 0.69), mat=mats["reverse"], bevel_width=0.008)
        # Signature H100 vertical B-pillar air vent behind front cab door (Reference Photo 1!)
        create_box(f"H100_SideVent_{sx}", (0.024, 0.075, 0.18), (sx * 0.842, -0.94, 0.94), mat=mats["bumper"], bevel_width=0.006)

    # 5. Side Mirrors, Door Seams, Sliding Track, Side Livery Stripe & Detailed Interior
    add_mirror_assembly("H100", 0.82, -1.94, 1.50, mats["bumper"], mats, size=(0.14, 0.07, 0.24), stalk_style="bracket")
    add_door_seams_and_track("H100", half_w, -0.98, 0.68, 2.22, 0.34, 1.18, 1.14, mats)
    add_side_livery_stripe("H100", -1.95, 2.18, 0.96, half_w, 0.11, mats, include_accent=True)

    build_detailed_cabin_interior(
        mats,
        {
            "half_w": half_w,
            "dash_y": -1.86,
            "cab_seat_y": -1.26,
            "rear_y": 2.02,
            "floor_z": 0.44,
            "interior_roof_z": 2.14,
            "seat_rows_y": [-0.36, 0.48, 1.34],
            "executive": False,
        },
    )

    return save_and_export("vehicles/hiace_old_h100.blend", "vehicles/hiace_old_h100.glb")


# =============================================================================
# GENERATION 2: 2007 TOYOTA HIACE H200 SIYAYA / COMMUTER (Reference Photo 4 + H200 Stepped Front)
# =============================================================================
def build_hiace_standard_h200():
    reset_scene()
    mats = make_automotive_materials()

    half_w = 0.91
    def h200_ring(w_sill, w_belt, w_upper, w_roof, z_sill, z_belt, z_upper, z_roof):
        return [
            (-w_sill * 0.80, z_sill),
            (w_sill * 0.80, z_sill),
            (w_sill, z_sill + 0.08),
            (w_belt, z_belt - 0.16),
            (w_belt, z_belt),
            (w_upper, z_upper - 0.06),
            (w_upper * 0.95, z_upper + 0.08),
            (w_roof, z_roof - 0.06),
            (w_roof * 0.52, z_roof),
            (-w_roof * 0.52, z_roof),
            (-w_roof, z_roof - 0.06),
            (-w_upper * 0.95, z_upper + 0.08),
            (-w_upper, z_upper - 0.06),
            (-w_belt, z_belt),
            (-w_belt, z_belt - 0.16),
            (-w_sill, z_sill + 0.08),
        ]

    # Iconic H200 High-Roof Long-Wheelbase Commuter with STEPPED FRONT PROFILE (5.32 m long!)
    sections = [
        # Vertical lower nose stepping cleanly back to curved short hood & sloped panoramic windshield!
        (-2.65, h200_ring(0.74, 0.78, 0.72, 0.62, 0.34, 0.92, 1.06, 1.12)),
        (-2.58, h200_ring(0.84, 0.88, 0.84, 0.74, 0.28, 1.12, 1.24, 1.29)),
        (-2.34, h200_ring(0.88, 0.91, 0.87, 0.76, 0.27, 1.20, 1.32, 1.37)),  # Hood step / cowl base!
        (-1.82, h200_ring(0.88, 0.91, 0.84, 0.70, 0.27, 1.20, 2.00, 2.18)),  # Windshield top / A-pillar!
        (-1.35, h200_ring(0.88, 0.91, 0.84, 0.68, 0.27, 1.20, 2.06, 2.28)),  # High-roof crown!
        (-0.30, h200_ring(0.88, 0.91, 0.84, 0.68, 0.27, 1.20, 2.07, 2.29)),
        (0.90,  h200_ring(0.88, 0.91, 0.84, 0.68, 0.27, 1.20, 2.07, 2.29)),
        (1.95,  h200_ring(0.88, 0.91, 0.84, 0.68, 0.27, 1.20, 2.06, 2.27)),
        (2.46,  h200_ring(0.86, 0.90, 0.83, 0.66, 0.27, 1.20, 2.02, 2.22)),
        (2.61,  h200_ring(0.78, 0.84, 0.77, 0.60, 0.31, 1.18, 1.94, 2.10)),
        (2.66,  h200_ring(0.68, 0.74, 0.68, 0.52, 0.37, 1.16, 1.86, 1.98)),
    ]

    body = create_lofted_shell("H200_BodyShell", sections, mats["primary"], subsurf_levels=1)

    # 1. Carve TRUE semicircular wheel arches & liners + crisp sculpted arch flares
    carve_wheel_arches_and_liners(
        body,
        axles=[(-1.44, 0.405, 0.34), (1.48, 0.405, 0.34)],
        half_w=half_w,
        mats=mats,
        flare_mat=mats["primary"],
    )

    # 2. Carve TRUE recessed sloped panoramic windshield (flush inside A-pillars, zero brow overhang!)
    ws_angle = math.atan2(0.46, 0.70)
    ws_cut = create_rounded_rect_cutter(
        "H200_WSCut", 1.54, 0.56, 0.70, 0.08, (0, -2.06, 1.64), rotation=(-ws_angle, 0, 0)
    )
    apply_boolean_difference(body, ws_cut)
    create_box("H200_WSGasketTop", (1.52, 0.04, 0.04), (0, -1.87, 1.98), (-ws_angle, 0, 0), mat=mats["rubber"])
    create_box("H200_WSGasketBot", (1.58, 0.05, 0.045), (0, -2.29, 1.32), (-ws_angle, 0, 0), mat=mats["rubber"])
    create_box("H200_Windshield", (1.52, 0.022, 0.68), (0, -2.06, 1.64), (-ws_angle, 0, 0), mat=mats["glass"])
    dest = create_box("H200_DestBoard", (0.62, 0.018, 0.13), (-0.30, -2.18, 1.42), (-ws_angle, 0, 0), mat=mats["dest"])
    planar_face_uv(dest)
    add_wipers("H200", -2.31, 1.32, -ws_angle, mats)

    # 3. ICONIC H200 SIDE WINDOW GLASSHOUSE (Exact Reference Photo 4 Silhouette!)
    # A. Stepped-down Front Cab Door Window (dips down toward the front mirror corner!)
    cab_pts = [
        (-1.74, 1.88),
        (-1.02, 1.90),
        (-1.00, 1.24),
        (-1.90, 1.22),
        (-2.14, 1.32),
        (-2.22, 1.40),
    ]
    apply_boolean_difference(body, create_polygon_extrusion_cutter("H200_CabWinCut", cab_pts, 2.4))
    for sx in (-1, 1):
        create_polygon_gasket_ring(f"H200_CabGasket_{sx}", cab_pts, sx * 0.86, 0.05, 0.032, mats["rubber"])
        create_polygon_glass_pane(f"H200_CabGlass_{sx}", cab_pts, sx * 0.84, 0.02, mats["glass"])

    # B. Continuous 4-Bay Commuter Passenger Glasshouse with Swept-Down Front Corner (Reference Photo 4!)
    pax_pts = [
        (-0.82, 1.90),  # Top-front corner
        (2.40,  1.88),  # Top-rear corner
        (2.42,  1.28),  # Bottom-rear corner
        (-0.56, 1.28),  # Bottom-front curve start
        (-0.74, 1.40),  # Swept curved lower corner!
        (-0.84, 1.66),
    ]
    apply_boolean_difference(body, create_polygon_extrusion_cutter("H200_PaxCut", pax_pts, 2.4))
    for sx in (-1, 1):
        create_polygon_gasket_ring(f"H200_PaxGasket_{sx}", pax_pts, sx * 0.865, 0.05, 0.034, mats["rubber"])
        create_polygon_glass_pane(f"H200_PaxGlass_{sx}", pax_pts, sx * 0.845, 0.02, mats["glass"])
        # 3 crisp vertical black sliding-window mullions dividing the 4 authentic commuter window bays!
        for m_i, my in enumerate((-0.02, 0.78, 1.60)):
            create_box(f"H200_Mullion_{m_i}_{sx}", (0.04, 0.045, 0.62), (sx * 0.86, my, 1.59), mat=mats["rubber"])
        # Sliding glass top rail trim
        create_box(f"H200_SlideRail_{sx}", (0.035, 3.16, 0.028), (sx * 0.86, 0.80, 1.88), mat=mats["rubber"])

    # Rear Tailgate Recessed Window
    rear_cut = create_rounded_rect_cutter("H200_RearCut", 1.44, 0.45, 0.64, 0.08, (0, 2.56, 1.60))
    apply_boolean_difference(body, rear_cut)
    create_box("H200_RearGlass", (1.42, 0.022, 0.62), (0, 2.56, 1.60), mat=mats["glass"])
    create_box("H200_RearWiper", (0.36, 0.02, 0.022), (0.08, 2.63, 1.30), (0, 0, 0.06), mat=mats["bumper"])

    set_smooth_with_sharp_edges(body, angle_deg=38.0)

    # 4. SIGNATURE 2007 H200 STEPPED FRONT FASCIA (Bold Dark-Backed 2-Bar Chrome Grille + Tall Crystal Headlights + Clean Bumper!)
    # Recessed dark radiator grille cavity sitting cleanly proud of the nose panel so zero body paint bleeds through!
    create_box("H200_GrilleBacking", (1.02, 0.10, 0.30), (0, -2.625, 0.89), mat=mats["grille"], bevel_width=0.015)
    # Bold twin-bar chrome horizontal grille + emblem!
    create_box("H200_ChromeBar1", (1.04, 0.065, 0.062), (0, -2.66, 0.985), mat=mats["chrome"], bevel_width=0.015, bevel_segments=2)
    create_box("H200_ChromeBar2", (0.96, 0.060, 0.048), (0, -2.66, 0.865), mat=mats["chrome"], bevel_width=0.012, bevel_segments=2)
    create_box("H200_ChromeBarBot", (0.90, 0.048, 0.030), (0, -2.66, 0.76), mat=mats["chrome"], bevel_width=0.008)
    create_cylinder("H200_Emblem", 0.058, 0.026, 16, (0, -2.695, 0.985), (math.pi / 2, 0, 0), mat=mats["chrome"])

    # Tall Clear Wrap-Around H200 Headlight Housings tucked cleanly into the front corners
    for sx in (-1, 1):
        create_box(f"H200_HLBox_{sx}", (0.31, 0.15, 0.27), (sx * 0.67, -2.56, 0.89), mat=mats["grille"], bevel_width=0.025, bevel_segments=2)
        create_cylinder(f"H200_HLRef1_{sx}", 0.074, 0.05, 16, (sx * 0.60, -2.625, 0.90), (math.pi / 2, 0, 0), mat=mats["chrome"])
        create_cylinder(f"H200_HLRef2_{sx}", 0.054, 0.05, 14, (sx * 0.74, -2.61, 0.87), (math.pi / 2, 0, 0), mat=mats["chrome"])
        create_box(f"H200_HLLens_{sx}", (0.29, 0.04, 0.24), (sx * 0.67, -2.645, 0.89), mat=mats["headlight"], bevel_width=0.02, bevel_segments=2)
        create_box(f"H200_HLInd_{sx}", (0.055, 0.11, 0.14), (sx * 0.825, -2.53, 0.86), mat=mats["indicator"], bevel_width=0.012)

    # Sculpted Body-Color Wrap-Around Front Bumper with Wide Lower Intake, Fog Pockets & Clear Front Plate!
    create_box("H200_FrontBumper", (1.84, 0.26, 0.36), (0, -2.58, 0.49), mat=mats["primary"], bevel_width=0.05, bevel_segments=3)
    create_box("H200_LowerIntake", (0.94, 0.08, 0.11), (0, -2.695, 0.40), mat=mats["grille"], bevel_width=0.015)
    for sx in (-1, 1):
        create_box(f"H200_FogPod_{sx}", (0.16, 0.07, 0.13), (sx * 0.68, -2.69, 0.45), mat=mats["bumper"], bevel_width=0.016)
        create_cylinder(f"H200_FogLens_{sx}", 0.042, 0.03, 12, (sx * 0.68, -2.725, 0.45), (math.pi / 2, 0, 0), mat=mats["drl"])

    fp = create_box("H200_FrontPlate", (0.46, 0.02, 0.115), (0, -2.72, 0.56), mat=mats["plate"])
    planar_face_uv(fp)

    # Rear Body-Color Bumper, Tall Vertical Corner Taillights & Tailgate Garnish
    create_box("H200_RearBumper", (1.84, 0.22, 0.30), (0, 2.61, 0.46), mat=mats["primary"], bevel_width=0.045, bevel_segments=3)
    create_box("H200_RearStepPad", (1.28, 0.14, 0.035), (0, 2.66, 0.60), mat=mats["bumper"], bevel_width=0.008)
    rp = create_box("H200_RearPlate", (0.46, 0.02, 0.115), (0, 2.67, 0.88), (0, 0, math.pi), mat=mats["plate"])
    planar_face_uv(rp)
    create_box("H200_RearGarnish", (0.64, 0.04, 0.07), (0, 2.66, 1.00), mat=mats["chrome"], bevel_width=0.012)

    for sx in (-1, 1):
        # Tall vertical corner taillights (exact Reference Photo 4 rear detail!)
        create_box(f"H200_TLHousing_{sx}", (0.14, 0.12, 0.54), (sx * 0.83, 2.58, 0.94), mat=mats["bumper"], bevel_width=0.022)
        create_box(f"H200_TLRed_{sx}", (0.11, 0.045, 0.28), (sx * 0.83, 2.635, 1.04), mat=mats["taillight"], bevel_width=0.012)
        create_box(f"H200_TLRev_{sx}", (0.11, 0.045, 0.10), (sx * 0.83, 2.635, 0.84), mat=mats["reverse"], bevel_width=0.008)
        create_box(f"H200_TLAmb_{sx}", (0.11, 0.045, 0.10), (sx * 0.83, 2.635, 0.72), mat=mats["indicator"], bevel_width=0.008)
        # Signature High-Roof Rain Gutter Drip Rail + Stainless Tubular Side Step Bar!
        create_box(f"H200_RoofGutter_{sx}", (0.028, 4.10, 0.022), (sx * 0.855, 0.35, 1.98), mat=mats["rubber"])
        create_cylinder(f"H200_SideStep_{sx}", 0.032, 2.16, 12, (sx * 0.92, 0.02, 0.26), (math.pi / 2, 0, 0), mat=mats["chrome"])

    # 5. Chrome Wing Mirrors, Door Seams, Sliding Track, Classic Yellow Commuter Belt Stripe & Interior
    add_mirror_assembly("H200", 0.88, -2.02, 1.48, mats["chrome"], mats, size=(0.16, 0.11, 0.22), stalk_style="sculpted")
    add_door_seams_and_track("H200", half_w, -0.92, 0.80, 2.48, 0.34, 1.22, 1.15, mats)
    add_side_livery_stripe("H200", -2.26, 2.44, 1.04, half_w, 0.115, mats, include_accent=True)

    build_detailed_cabin_interior(
        mats,
        {
            "half_w": half_w,
            "dash_y": -1.98,
            "cab_seat_y": -1.36,
            "rear_y": 2.30,
            "floor_z": 0.46,
            "interior_roof_z": 2.16,
            "seat_rows_y": [-0.46, 0.32, 1.10, 1.84],
            "executive": False,
        },
    )

    return save_and_export("vehicles/hiace_standard_h200.blend", "vehicles/hiace_standard_h200.glb")


# =============================================================================
# GENERATION 3: 2018+ TOYOTA HIACE QUANTUM / H300 SEMI-BONNET (Reference Photo 3!)
# =============================================================================
def build_hiace_newer_quantum():
    reset_scene()
    mats = make_automotive_materials()

    half_w = 0.95
    def quantum_ring(w_sill, w_belt, w_upper, w_roof, z_sill, z_belt, z_upper, z_roof):
        return [
            (-w_sill * 0.82, z_sill),
            (w_sill * 0.82, z_sill),
            (w_sill, z_sill + 0.08),
            (w_belt, z_belt - 0.16),
            (w_belt, z_belt),
            (w_upper, z_upper - 0.08),
            (w_upper * 0.94, z_upper + 0.08),
            (w_roof, z_roof - 0.05),
            (w_roof * 0.55, z_roof),
            (-w_roof * 0.55, z_roof),
            (-w_roof, z_roof - 0.05),
            (-w_upper * 0.94, z_upper + 0.08),
            (-w_upper, z_upper - 0.08),
            (-w_belt, z_belt),
            (-w_belt, z_belt - 0.16),
            (-w_sill, z_sill + 0.08),
        ]

    # TRUE MODERN SEMI-BONNET QUANTUM H300 SILHOUETTE (Exact Reference Photo 3 proportions!)
    # Notice the prominent sloping front hood sticking ~0.68 m forward of the raked windshield!
    sections = [
        (-2.63, quantum_ring(0.74, 0.80, 0.74, 0.64, 0.33, 0.94, 1.06, 1.10)),  # Bold vertical front grille face
        (-2.54, quantum_ring(0.86, 0.92, 0.86, 0.76, 0.28, 1.08, 1.18, 1.22)),  # Front hood leading edge
        (-2.22, quantum_ring(0.91, 0.95, 0.90, 0.80, 0.27, 1.16, 1.26, 1.31)),  # Mid sloping semi-bonnet hood!
        (-1.92, quantum_ring(0.92, 0.95, 0.91, 0.82, 0.27, 1.22, 1.32, 1.36)),  # Base of raked windshield (cowl)!
        (-1.26, quantum_ring(0.92, 0.95, 0.86, 0.74, 0.27, 1.22, 1.90, 2.01)),  # Top of raked windshield!
        (-0.50, quantum_ring(0.92, 0.95, 0.86, 0.73, 0.27, 1.22, 1.92, 2.02)),  # Sleek modern lower executive roof!
        (0.80,  quantum_ring(0.92, 0.95, 0.86, 0.73, 0.27, 1.22, 1.92, 2.02)),
        (1.90,  quantum_ring(0.92, 0.95, 0.86, 0.73, 0.27, 1.22, 1.91, 2.01)),
        (2.44,  quantum_ring(0.90, 0.94, 0.85, 0.72, 0.27, 1.22, 1.88, 1.98)),
        (2.59,  quantum_ring(0.82, 0.88, 0.79, 0.66, 0.31, 1.20, 1.82, 1.92)),
        (2.64,  quantum_ring(0.72, 0.78, 0.70, 0.56, 0.38, 1.18, 1.76, 1.84)),
    ]

    body = create_lofted_shell("Quantum_BodyShell", sections, mats["primary"], subsurf_levels=1)

    # 1. Carve TRUE semicircular wheel arches (front axle pushed forward under semi-bonnet!)
    carve_wheel_arches_and_liners(
        body,
        axles=[(-1.56, 0.415, 0.35), (1.46, 0.415, 0.35)],
        half_w=half_w,
        mats=mats,
        flare_mat=mats["primary"],
    )

    # 2. Carve TRUE recessed raked panoramic windshield (flush with semi-bonnet cowl & A-pillars, zero overhang!)
    ws_angle = math.atan2(0.60, 0.60)
    ws_cut = create_rounded_rect_cutter(
        "Quantum_WSCut", 1.56, 0.58, 0.76, 0.08, (0, -1.58, 1.63), rotation=(-ws_angle, 0, 0)
    )
    apply_boolean_difference(body, ws_cut)
    create_box("Quantum_WSGasketTop", (1.54, 0.04, 0.036), (0, -1.32, 1.90), (-ws_angle, 0, 0), mat=mats["rubber"])
    create_box("Quantum_WSGasketBot", (1.60, 0.05, 0.045), (0, -1.87, 1.35), (-ws_angle, 0, 0), mat=mats["rubber"])
    create_box("Quantum_Windshield", (1.54, 0.022, 0.74), (0, -1.58, 1.63), (-ws_angle, 0, 0), mat=mats["glass"])
    dest = create_box("Quantum_DestBoard", (0.60, 0.018, 0.12), (-0.30, -1.75, 1.45), (-ws_angle, 0, 0), mat=mats["dest"])
    planar_face_uv(dest)
    add_wipers("Quantum", -1.89, 1.35, -ws_angle, mats)

    # 3. SIGNATURE QUANTUM H300 SIDE GLASSHOUSE (Exact Reference Photo 3!)
    # A. Steeply dipped modern front cab door window + dark triangular front quarter corner!
    cab_pts = [
        (-1.14, 1.80),
        (-0.46, 1.82),
        (-0.44, 1.24),
        (-1.46, 1.18),  # Sweeping downward dip toward the mirror!
        (-1.82, 1.26),  # Forward triangular quarter tip!
    ]
    apply_boolean_difference(body, create_polygon_extrusion_cutter("Quantum_CabCut", cab_pts, 2.5))
    for sx in (-1, 1):
        create_polygon_gasket_ring(f"Quantum_CabGasket_{sx}", cab_pts, sx * 0.90, 0.05, 0.032, mats["rubber"])
        create_polygon_glass_pane(f"Quantum_CabGlass_{sx}", cab_pts, sx * 0.88, 0.02, mats["glass"])
        # Sleek gloss-black A-pillar triangle trim behind mirror
        create_box(f"Quantum_MirrorTri_{sx}", (0.04, 0.18, 0.18), (sx * 0.90, -1.56, 1.28), (0.35, 0, 0), mat=mats["bumper"])

    # B. Sleek Flush Modern Rear Passenger Glasshouse with Curved Upswept Front Bottom Corner (Photo 3!)
    pax_pts = [
        (-0.24, 1.82),  # Top-front leading edge
        (2.38,  1.80),  # Top-rear
        (2.40,  1.28),  # Bottom-rear
        (0.06,  1.28),  # Bottom curve start
        (-0.12, 1.40),  # Swept modern curve!
        (-0.26, 1.68),
    ]
    apply_boolean_difference(body, create_polygon_extrusion_cutter("Quantum_PaxCut", pax_pts, 2.5))
    for sx in (-1, 1):
        create_polygon_gasket_ring(f"Quantum_PaxGasket_{sx}", pax_pts, sx * 0.905, 0.048, 0.030, mats["rubber"])
        create_polygon_glass_pane(f"Quantum_PaxGlass_{sx}", pax_pts, sx * 0.885, 0.02, mats["glass"])
        # Flush hidden dark pillar dividers (2 clean dividers -> 3 wide panoramic executive windows like Photo 3!)
        for m_i, my in enumerate((0.62, 1.54)):
            create_box(f"Quantum_Mullion_{m_i}_{sx}", (0.035, 0.055, 0.56), (sx * 0.895, my, 1.54), mat=mats["bumper"])

    # Rear Tailgate Recessed Window
    rear_cut = create_rounded_rect_cutter("Quantum_RearCut", 1.50, 0.45, 0.60, 0.08, (0, 2.54, 1.54))
    apply_boolean_difference(body, rear_cut)
    create_box("Quantum_RearGlass", (1.48, 0.022, 0.58), (0, 2.54, 1.54), mat=mats["glass"])
    create_box("Quantum_RearWiper", (0.36, 0.02, 0.022), (0.06, 2.61, 1.26), (0, 0, 0.06), mat=mats["bumper"])

    set_smooth_with_sharp_edges(body, angle_deg=38.0)

    # 4. SIGNATURE 2018+ QUANTUM H300 FRONT FASCIA (Exact Reference Photo 3!)
    # Bold Two-Tier Chrome Wing Bar + Wide Black Slatted Trapezoid Grille + Lower Bumper Intake!
    create_box("Quantum_GrilleCavity", (1.06, 0.10, 0.36), (0, -2.59, 0.88), mat=mats["grille"], bevel_width=0.015)
    # Upper wide sculpted satin-chrome wing bar flowing cleanly into the headlights!
    create_box("Quantum_ChromeWing", (1.16, 0.08, 0.10), (0, -2.63, 1.03), mat=mats["chrome"], bevel_width=0.022, bevel_segments=2)
    create_box("Quantum_ChromeMidBar", (1.06, 0.065, 0.055), (0, -2.635, 0.90), mat=mats["chrome"], bevel_width=0.014, bevel_segments=2)
    # Fine horizontal gloss-black grille louvers in main trapezoid cavity
    for gz in (0.74, 0.785, 0.83):
        create_box(f"Quantum_GrilleBar_{gz:.3f}", (0.98, 0.04, 0.016), (0, -2.635, gz), mat=mats["bumper"])
    # Central Toyota emblem badge mounted proud on upper chrome wing
    create_cylinder("Quantum_Emblem", 0.064, 0.028, 18, (0, -2.675, 1.03), (math.pi / 2, 0, 0), mat=mats["chrome"])

    # Swept-Back Angular Modern Headlights flowing cleanly out of the upper chrome wing bar (Reference Photo 3!)
    for sx in (-1, 1):
        yaw = sx * -0.18
        create_box(f"Quantum_HLHouse_{sx}", (0.36, 0.16, 0.18), (sx * 0.66, -2.56, 1.03), (0, 0, yaw), mat=mats["grille"], bevel_width=0.022, bevel_segments=2)
        create_cylinder(f"Quantum_HLProj_{sx}", 0.052, 0.045, 16, (sx * 0.62, -2.635, 1.03), (math.pi / 2, 0, yaw), mat=mats["chrome"])
        create_box(f"Quantum_HLLens_{sx}", (0.34, 0.036, 0.16), (sx * 0.66, -2.645, 1.03), (0, 0, yaw), mat=mats["headlight"], bevel_width=0.016)
        create_box(f"Quantum_HLDRL_{sx}", (0.32, 0.042, 0.026), (sx * 0.66, -2.655, 0.96), (0, 0, yaw), mat=mats["drl"], bevel_width=0.006)

    # Sculpted Modern Wrap-Around Front Bumper + Lower Grille + Signature Tall Vertical LED Cheek Bezels (Photo 3!)
    create_box("Quantum_FrontBumper", (1.88, 0.26, 0.42), (0, -2.56, 0.52), mat=mats["primary"], bevel_width=0.055, bevel_segments=3)
    create_box("Quantum_LowerIntake", (0.94, 0.08, 0.13), (0, -2.675, 0.42), mat=mats["grille"], bevel_width=0.015)
    for sx in (-1, 1):
        create_box(f"Quantum_VertBezel_{sx}", (0.13, 0.065, 0.32), (sx * 0.71, -2.66, 0.58), (0, sx * 0.07, 0), mat=mats["bumper"], bevel_width=0.014)
        create_cylinder(f"Quantum_Fog_{sx}", 0.036, 0.03, 12, (sx * 0.71, -2.69, 0.46), (math.pi / 2, 0, 0), mat=mats["headlight"])
        create_box(f"Quantum_VertDRL_{sx}", (0.038, 0.028, 0.17), (sx * 0.71, -2.69, 0.62), mat=mats["drl"], bevel_width=0.008)

    fp = create_box("Quantum_FrontPlate", (0.46, 0.02, 0.115), (0, -2.70, 0.60), mat=mats["plate"])
    planar_face_uv(fp)

    # Modern Roof Rod Antenna + Integrated Rear Aero Spoiler + C-Shaped Vertical LED Taillights
    create_cylinder("Quantum_Antenna", 0.009, 0.34, 8, (0.28, -1.20, 2.13), (0.48, 0, 0), mat=mats["bumper"])
    create_box("Quantum_Spoiler", (1.56, 0.24, 0.07), (0, 2.52, 1.98), (0.12, 0, 0), mat=mats["primary"], bevel_width=0.022, bevel_segments=2)
    create_box("Quantum_HighBrake", (0.34, 0.03, 0.035), (0, 2.63, 1.96), mat=mats["taillight"])
    create_box("Quantum_RearBumper", (1.88, 0.22, 0.32), (0, 2.58, 0.47), mat=mats["primary"], bevel_width=0.05, bevel_segments=3)
    rp = create_box("Quantum_RearPlate", (0.46, 0.02, 0.115), (0, 2.65, 0.88), (0, 0, math.pi), mat=mats["plate"])
    planar_face_uv(rp)
    create_box("Quantum_RearChromeBar", (0.86, 0.04, 0.065), (0, 2.64, 1.02), mat=mats["chrome"], bevel_width=0.014)

    for sx in (-1, 1):
        create_box(f"Quantum_TLHouse_{sx}", (0.15, 0.12, 0.56), (sx * 0.87, 2.55, 0.94), mat=mats["bumper"], bevel_width=0.024)
        create_box(f"Quantum_TLRed_{sx}", (0.12, 0.045, 0.32), (sx * 0.87, 2.61, 1.04), mat=mats["taillight"], bevel_width=0.014)
        create_box(f"Quantum_TLRev_{sx}", (0.12, 0.045, 0.10), (sx * 0.87, 2.61, 0.82), mat=mats["reverse"], bevel_width=0.01)
        create_box(f"Quantum_TLAmb_{sx}", (0.12, 0.045, 0.09), (sx * 0.87, 2.61, 0.71), mat=mats["indicator"], bevel_width=0.008)

    # 5. Sleek Body-Colored Mirrors, Hidden Rail, Executive Side Stripe & Plush Executive Cabin Interior
    add_mirror_assembly("Quantum", 0.92, -1.52, 1.38, mats["primary"], mats, size=(0.17, 0.11, 0.21), stalk_style="sculpted")
    add_door_seams_and_track("Quantum", half_w, -0.38, 0.84, 2.46, 0.34, 1.24, 1.24, mats)
    add_side_livery_stripe("Quantum", -1.90, 2.42, 0.98, half_w, 0.105, mats, include_accent=True)

    build_detailed_cabin_interior(
        mats,
        {
            "half_w": half_w,
            "dash_y": -1.56,
            "cab_seat_y": -0.96,
            "rear_y": 2.24,
            "floor_z": 0.45,
            "interior_roof_z": 1.92,
            "seat_rows_y": [-0.14, 0.62, 1.36, 1.98],
            "executive": True,
        },
    )

    return save_and_export("vehicles/hiace_newer_quantum.blend", "vehicles/hiace_newer_quantum.glb")


# =============================================================================
# AUTOMOTIVE-GRADE REVOLVED 3D MODULAR WHEELS (Spin-Lathed Tires + Deep Dish + Brake Discs!)
# =============================================================================
def create_revolved_profile(name, rx_profile, segments, mat):
    """
    Revolves a 2D (x_along_axle, radius) cross-section around the X axis to produce
    authentic smooth tires, rounded bulging sidewalls, concave dish barrels & contoured hubs!
    Outward face of wheel points along -X (left-side convention matching modularKombiAssembler.ts).
    """
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    rings = []
    for s in range(segments):
        ang = 2.0 * math.pi * s / segments
        ca, sa = math.cos(ang), math.sin(ang)
        ring = [bm.verts.new((px, pr * ca, pr * sa)) for (px, pr) in rx_profile]
        rings.append(ring)

    n_p = len(rx_profile)
    for s in range(segments):
        r0 = rings[s]
        r1 = rings[(s + 1) % segments]
        for k in range(n_p):
            kn = (k + 1) % n_p
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, mat)
    for p in mesh.polygons:
        p.use_smooth = True
    box_uv_project(obj, scale=1.0)
    return obj


def build_revolved_tire(mats, radius=0.345, half_w=0.110, rim_r=0.205):
    """Creates a realistic contoured automotive tire with rounded bulging sidewalls & tread shoulder grooves."""
    w = half_w
    profile = [
        (-w * 0.88, rim_r),          # Outer bead
        (-w * 1.00, rim_r + 0.045),  # Lower sidewall bulge
        (-w * 1.03, rim_r + 0.095),  # Mid sidewall bulge
        (-w * 0.94, radius - 0.015), # Outer tread shoulder
        (-w * 0.72, radius),         # Outer tread block
        (-w * 0.34, radius),
        (-w * 0.28, radius - 0.008), # Circumferential tread groove 1
        (-w * 0.20, radius),
        (w * 0.20,  radius),
        (w * 0.28,  radius - 0.008), # Circumferential tread groove 2
        (w * 0.34,  radius),
        (w * 0.72,  radius),
        (w * 0.94,  radius - 0.015), # Inner tread shoulder
        (w * 1.03,  rim_r + 0.095),
        (w * 1.00,  rim_r + 0.045),
        (w * 0.88,  rim_r),          # Inner bead
    ]
    return create_revolved_profile("Tire_Contoured", profile, 32, mats["tire"])


def build_wheel_steel():
    """Pressed silver stamped steel HiAce wheel with concave dish, 12 vent cutouts, dust cap & 6 lug nuts (Photos 1 & 2!)."""
    reset_scene()
    mats = {
        "tire": make_pbr_material("Wheel_Tire", "#181B20", roughness=0.78, metallic=0.02),
        "steel": make_pbr_material("Wheel_Steel", "#C8D0DA", roughness=0.28, metallic=0.72),
        "dark": make_pbr_material("Wheel_HubDark", "#1D222A", roughness=0.52, metallic=0.35),
        "chrome": make_pbr_material("Wheel_LugChrome", "#E8EEF5", roughness=0.14, metallic=0.92),
    }

    build_revolved_tire(mats, radius=0.342, half_w=0.108, rim_r=0.200)

    # Concave revolved steel rim barrel & lip
    rim_profile = [
        (-0.098, 0.204),
        (-0.104, 0.194),
        (-0.072, 0.184),
        (-0.048, 0.155),
        (-0.068, 0.088),
        (-0.068, 0.042),
        (0.085,  0.042),
        (0.092,  0.196),
    ]
    create_revolved_profile("Steel_Dish", rim_profile, 28, mats["steel"])

    # 12 recessed dark circular ventilation holes stamped around steel wheel dish
    for i in range(12):
        ang = 2.0 * math.pi * i / 12.0
        create_cylinder(
            f"Steel_Vent_{i}", 0.017, 0.022, 10,
            (-0.060, math.cos(ang) * 0.140, math.sin(ang) * 0.140),
            (0, math.pi / 2, 0), mat=mats["dark"],
        )

    # Center raised hubcap + 6 lug nuts
    create_tapered_cylinder("Steel_CenterCap", 0.050, 0.038, 0.048, 16, (-0.080, 0, 0), (0, math.pi / 2, 0), mat=mats["dark"])
    for i in range(6):
        ang = 2.0 * math.pi * i / 6.0
        create_cylinder(
            f"Steel_Lug_{i}", 0.010, 0.025, 6,
            (-0.075, math.cos(ang) * 0.075, math.sin(ang) * 0.075),
            (0, math.pi / 2, 0), mat=mats["chrome"],
        )

    return save_and_export("components/wheel_steel.blend", "components/wheel_steel.glb")


def build_wheel_alloy():
    """Deep-dish chrome Southern African taxi alloy with crisp whitewall ring, 10 dish cutouts & chrome center cap."""
    reset_scene()
    mats = {
        "tire": make_pbr_material("Wheel_Tire", "#171A1F", roughness=0.76, metallic=0.02),
        "whitewall": make_pbr_material("Wheel_Whitewall", "#F2F4F7", roughness=0.38, metallic=0.02),
        "chrome": make_pbr_material("Wheel_ChromeDish", "#EFF4FA", roughness=0.09, metallic=0.96),
        "dark": make_pbr_material("Wheel_HoleDark", "#141820", roughness=0.48, metallic=0.30),
    }

    build_revolved_tire(mats, radius=0.345, half_w=0.112, rim_r=0.204)

    # Crisp revolved whitewall ring flush on outer sidewall
    ww_profile = [
        (-0.114, 0.228),
        (-0.117, 0.242),
        (-0.115, 0.262),
        (-0.108, 0.262),
        (-0.108, 0.228),
    ]
    create_revolved_profile("Alloy_Whitewall", ww_profile, 32, mats["whitewall"])

    # Deep-dish chrome outer barrel & concave stepped lip
    dish_profile = [
        (-0.106, 0.208),
        (-0.112, 0.194),
        (-0.052, 0.184),
        (-0.044, 0.155),
        (-0.068, 0.088),
        (-0.068, 0.038),
        (0.088,  0.038),
        (0.095,  0.200),
    ]
    create_revolved_profile("Alloy_DeepDish", dish_profile, 32, mats["chrome"])

    # 10 iconic circular dish cutouts + domed chrome spinner center cap + 6 chrome lugs
    for i in range(10):
        ang = 2.0 * math.pi * i / 10.0
        create_cylinder(
            f"Alloy_Hole_{i}", 0.021, 0.024, 12,
            (-0.055, math.cos(ang) * 0.136, math.sin(ang) * 0.136),
            (0, math.pi / 2, 0), mat=mats["dark"],
        )

    create_tapered_cylinder("Alloy_SpinnerCap", 0.054, 0.036, 0.062, 18, (-0.086, 0, 0), (0, math.pi / 2, 0), mat=mats["chrome"])
    for i in range(6):
        ang = 2.0 * math.pi * i / 6.0
        create_cylinder(
            f"Alloy_Lug_{i}", 0.011, 0.028, 6,
            (-0.074, math.cos(ang) * 0.074, math.sin(ang) * 0.074),
            (0, math.pi / 2, 0), mat=mats["chrome"],
        )

    return save_and_export("components/wheel_alloy.blend", "components/wheel_alloy.glb")


def build_wheel_premium():
    """Machined 10-spoke bi-tone executive Quantum alloy (Reference Photo 3!) with inner brake rotor & gloss pockets."""
    reset_scene()
    mats = {
        "tire": make_pbr_material("Wheel_Tire", "#16191E", roughness=0.75, metallic=0.02),
        "gloss_black": make_pbr_material("Wheel_BiToneBlack", "#161B24", roughness=0.18, metallic=0.45),
        "machined": make_pbr_material("Wheel_MachinedAlloy", "#E6EDF5", roughness=0.12, metallic=0.92),
        "rotor": make_pbr_material("Wheel_BrakeRotor", "#7B8490", roughness=0.35, metallic=0.80),
    }

    build_revolved_tire(mats, radius=0.352, half_w=0.116, rim_r=0.222)

    # Gloss-black inner barrel + machined outer rim lip
    barrel_profile = [
        (-0.104, 0.226),
        (-0.108, 0.214),
        (-0.082, 0.205),
        (0.090,  0.205),
        (0.096,  0.222),
    ]
    create_revolved_profile("Prem_Barrel", barrel_profile, 32, mats["gloss_black"])
    lip_profile = [
        (-0.110, 0.226),
        (-0.114, 0.218),
        (-0.104, 0.212),
        (-0.100, 0.224),
    ]
    create_revolved_profile("Prem_MachinedLip", lip_profile, 32, mats["machined"])

    # Visible ventilated disc brake rotor behind spokes!
    create_cylinder("Prem_BrakeRotor", 0.165, 0.022, 24, (-0.015, 0, 0), (0, math.pi / 2, 0), mat=mats["rotor"])
    create_box("Prem_Caliper", (0.045, 0.055, 0.095), (-0.018, 0.125, 0.05), mat=mats["gloss_black"], bevel_width=0.01)

    # 10 sculpted split-5-spoke machined silver spokes radiating cleanly to the barrel
    for i in range(10):
        ang = 2.0 * math.pi * i / 10.0 + (0.08 if i % 2 == 0 else -0.08)
        r_mid = 0.132
        create_box(
            f"Prem_Spoke_{i}",
            (0.026, 0.155, 0.024),
            (-0.092, math.cos(ang) * r_mid, math.sin(ang) * r_mid),
            (ang, 0, 0),
            mat=mats["machined"],
            bevel_width=0.006,
        )

    # Machined center hub + 5 lug bolts
    create_cylinder("Prem_CenterHub", 0.068, 0.036, 20, (-0.088, 0, 0), (0, math.pi / 2, 0), mat=mats["gloss_black"])
    create_cylinder("Prem_CenterBadge", 0.036, 0.042, 16, (-0.094, 0, 0), (0, math.pi / 2, 0), mat=mats["machined"])
    for i in range(5):
        ang = 2.0 * math.pi * i / 5.0
        create_cylinder(
            f"Prem_Lug_{i}", 0.009, 0.024, 6,
            (-0.096, math.cos(ang) * 0.048, math.sin(ang) * 0.048),
            (0, math.pi / 2, 0), mat=mats["machined"],
        )

    return save_and_export("components/wheel_premium.blend", "components/wheel_premium.glb")


# =============================================================================
# MODULAR ROOF RACKS & FRONT PROTECTION BUMPERS (Refined Detail, Same Sockets!)
# =============================================================================
def build_roof_rack_utility():
    reset_scene()
    mats = {
        "frame": make_pbr_material("Rack_BlackSteel", "#1C212A", roughness=0.45, metallic=0.65),
        "tire": make_pbr_material("Rack_SpareTire", "#1A1E24", roughness=0.80, metallic=0.02),
        "rim": make_pbr_material("Rack_SpareRim", "#C4CCD6", roughness=0.28, metallic=0.72),
        "cargo": make_pbr_material("Rack_Luggage", "#B05D32", roughness=0.78, metallic=0.0),
        "strap": make_pbr_material("Rack_Strap", "#E2A02E", roughness=0.60, metallic=0.0),
    }

    for sx in (-0.56, 0.56):
        create_cylinder(f"RR_SideRail_{sx}", 0.020, 2.38, 10, (sx, 0, 0.14), (math.pi / 2, 0, 0), mat=mats["frame"])
        for fy in (-0.98, 0.0, 0.98):
            create_box(f"RR_Foot_{sx}_{fy}", (0.04, 0.06, 0.14), (sx, fy, 0.07), mat=mats["frame"])
    for sy in (-1.18, -0.58, 0.0, 0.58, 1.18):
        create_cylinder(f"RR_Cross_{sy}", 0.016, 1.14, 10, (0, sy, 0.13), (0, math.pi / 2, 0), mat=mats["frame"])

    # Spare tyre + tied suitcase cargo
    create_cylinder("RR_SpareTire", 0.30, 0.18, 20, (-0.18, -0.35, 0.22), mat=mats["tire"])
    create_cylinder("RR_SpareRim", 0.16, 0.19, 14, (-0.18, -0.35, 0.22), mat=mats["rim"])
    create_box("RR_Bag1", (0.76, 0.62, 0.28), (0.06, 0.55, 0.27), mat=mats["cargo"], bevel_width=0.04, bevel_segments=2)
    create_box("RR_Strap1", (0.78, 0.06, 0.30), (0.06, 0.42, 0.27), mat=mats["strap"])
    create_box("RR_Strap2", (0.78, 0.06, 0.30), (0.06, 0.68, 0.27), mat=mats["strap"])

    return save_and_export("components/roof_rack.blend", "components/roof_rack.glb")


def build_roof_expedition():
    reset_scene()
    mats = {
        "frame": make_pbr_material("Exp_MatteBlack", "#171B22", roughness=0.42, metallic=0.68),
        "led": make_pbr_material("Exp_LEDLightbar", "#F0FAFF", roughness=0.08, metallic=0.1, emissive_hex="#D9F4FF", emissive_strength=2.2),
        "cargo": make_pbr_material("Exp_Crate", "#283342", roughness=0.72, metallic=0.10),
        "cargo2": make_pbr_material("Exp_Bag", "#A8562C", roughness=0.80, metallic=0.0),
    }

    # Lower & upper perimeter basket rails
    for rz in (0.11, 0.24):
        for sx in (-0.64, 0.64):
            create_cylinder(f"Exp_S_{rz}_{sx}", 0.018, 2.74, 10, (sx, 0, rz), (math.pi / 2, 0, 0), mat=mats["frame"])
        for sy in (-1.36, 1.36):
            create_cylinder(f"Exp_E_{rz}_{sy}", 0.018, 1.30, 10, (0, sy, rz), (0, math.pi / 2, 0), mat=mats["frame"])
    for sx in (-0.64, 0.64):
        for sy in (-1.15, -0.40, 0.40, 1.15):
            create_box(f"Exp_Post_{sx}_{sy}", (0.036, 0.05, 0.24), (sx, sy, 0.12), mat=mats["frame"])
    for sy in (-1.05, -0.52, 0.0, 0.52, 1.05):
        create_cylinder(f"Exp_Cross_{sy}", 0.014, 1.28, 8, (0, sy, 0.11), (0, math.pi / 2, 0), mat=mats["frame"])

    # Forward LED lightbar + expedition cargo boxes
    create_box("Exp_LightbarBody", (0.92, 0.08, 0.075), (0, -1.39, 0.17), mat=mats["frame"], bevel_width=0.012)
    create_box("Exp_LightbarLED", (0.84, 0.025, 0.045), (0, -1.43, 0.17), mat=mats["led"])
    create_box("Exp_Case1", (0.78, 0.58, 0.24), (0.0, 0.25, 0.24), mat=mats["cargo"], bevel_width=0.035)
    create_box("Exp_Case2", (0.64, 0.46, 0.22), (0.0, 0.86, 0.23), mat=mats["cargo2"], bevel_width=0.035)

    return save_and_export("components/roof_expedition.blend", "components/roof_expedition.glb")


def build_bumper_nudge():
    reset_scene()
    mats = {
        "chrome": make_pbr_material("Nudge_Chrome", "#EEF4FA", roughness=0.10, metallic=0.96),
        "mount": make_pbr_material("Nudge_Mount", "#1C212A", roughness=0.55, metallic=0.55),
    }

    for sx in (-0.42, 0.42):
        create_cylinder(f"NB_Vert_{sx}", 0.032, 0.44, 14, (sx, -0.06, 0.10), mat=mats["chrome"])
        create_box(f"NB_Mount_{sx}", (0.055, 0.18, 0.08), (sx, 0.02, -0.08), mat=mats["mount"])
    create_cylinder("NB_TopBar", 0.032, 0.88, 14, (0, -0.06, 0.30), (0, math.pi / 2, 0), mat=mats["chrome"])
    create_cylinder("NB_LowBar", 0.032, 1.06, 14, (0, -0.06, -0.08), (0, math.pi / 2, 0), mat=mats["chrome"])
    create_cylinder("NB_MidBar", 0.022, 0.84, 12, (0, -0.06, 0.12), (0, math.pi / 2, 0), mat=mats["chrome"])

    return save_and_export("components/bumper_nudge.blend", "components/bumper_nudge.glb")


def build_bumper_guard():
    reset_scene()
    mats = {
        "steel": make_pbr_material("Guard_MatteBlack", "#161A22", roughness=0.44, metallic=0.62),
        "skid": make_pbr_material("Guard_SkidSilver", "#BCC6D2", roughness=0.28, metallic=0.82),
        "led": make_pbr_material("Guard_AuxLED", "#F0FAFF", roughness=0.08, metallic=0.1, emissive_hex="#E0F6FF", emissive_strength=2.1),
    }

    # Heavy matte-black bullbar + silver bash skid plate + twin auxiliary LED spotlight pods
    create_box("BG_MainBeam", (1.28, 0.14, 0.22), (0, -0.08, -0.02), mat=mats["steel"], bevel_width=0.028, bevel_segments=2)
    create_box("BG_SkidPlate", (0.86, 0.10, 0.12), (0, -0.10, -0.15), (0.38, 0, 0), mat=mats["skid"], bevel_width=0.015)
    for sx in (-0.42, 0.42):
        create_box(f"BG_Upright_{sx}", (0.065, 0.12, 0.42), (sx, -0.08, 0.14), mat=mats["steel"], bevel_width=0.014)
        create_box(f"BG_Pod_{sx}", (0.14, 0.08, 0.09), (sx * 0.58, -0.15, 0.10), mat=mats["steel"], bevel_width=0.012)
        create_box(f"BG_PodLED_{sx}", (0.11, 0.025, 0.06), (sx * 0.58, -0.19, 0.10), mat=mats["led"])
    create_cylinder("BG_TopTube", 0.028, 0.90, 14, (0, -0.08, 0.34), (0, math.pi / 2, 0), mat=mats["steel"])

    return save_and_export("components/bumper_guard.blend", "components/bumper_guard.glb")


def build_all_kombis_and_components():
    stats = {}
    stats["hiace_old_h100"] = build_hiace_old_h100()
    stats["hiace_standard_h200"] = build_hiace_standard_h200()
    stats["hiace_newer_quantum"] = build_hiace_newer_quantum()
    stats["wheel_steel"] = build_wheel_steel()
    stats["wheel_alloy"] = build_wheel_alloy()
    stats["wheel_premium"] = build_wheel_premium()
    stats["roof_rack"] = build_roof_rack_utility()
    stats["roof_expedition"] = build_roof_expedition()
    stats["bumper_nudge"] = build_bumper_nudge()
    stats["bumper_guard"] = build_bumper_guard()
    return stats


if __name__ == "__main__":
    import json
    from common_utils import PROJECT_ROOT
    manifest_path = os.path.join(PROJECT_ROOT, "public", "assets", "asset_manifest.json")
    manifest = {}
    if os.path.exists(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as f:
            manifest = json.load(f)
    res = build_all_kombis_and_components()
    manifest.update(res)
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print("[KE-D1-VR] Rebuilt 3 automotive-grade HiAce models + 7 modular components successfully!")
