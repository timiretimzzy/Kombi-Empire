"""Reproducibly author the KE-ART1 loading kombi in Blender 4.5.

Metric scale, ground-centered pivot, and forward toward Blender -Y (glTF/Three.js +Z).
All visible vehicle geometry is authored here; no external assets or textures are used.
"""

import math
import os

import bmesh
import bpy
from mathutils import Vector


ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
BLEND_PATH = os.path.join(ROOT, "assets", "source", "blender", "vehicles", "ke-art1-loading-kombi.blend")
GLB_PATH = os.path.join(ROOT, "public", "assets", "models", "vehicles", "ke-art1-loading-kombi.glb")
RENDER_PATH = os.path.join(ROOT, "docs", "reports", "screenshots", "ke-art1", "blender", "ke-art1-loading-kombi-studio.png")


def ensure_parent(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)


def material(name, color, roughness=0.5, metallic=0.0, alpha=1.0, emission=None):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, alpha)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, alpha)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Alpha"].default_value = alpha
    if emission:
        shader.inputs["Emission Color"].default_value = (*emission, 1.0)
        shader.inputs["Emission Strength"].default_value = 0.65
    if alpha < 1:
        mat.surface_render_method = "DITHERED"
    return mat


def mesh_object(name, verts, faces, mat, collection):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def rounded_box(name, dims, loc, mat, collection, bevel=0.025, segments=3, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(dims), verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            segments=segments,
            affect="EDGES",
            clamp_overlap=True,
        )
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = len(poly.vertices) <= 4
    return obj


def make_body_shell(collection, paint):
    # Eight-sided rounded cross-sections create the distinctive tall cab-over body.
    stations = [
        (-2.30, 0.73, 0.39, 1.48, 1.55),
        (-2.16, 0.82, 0.37, 1.49, 2.04),
        (-1.78, 0.88, 0.36, 1.49, 2.15),
        (-0.85, 0.90, 0.36, 1.49, 2.15),
        (0.95, 0.90, 0.36, 1.49, 2.15),
        (1.90, 0.87, 0.36, 1.49, 2.13),
        (2.24, 0.78, 0.40, 1.48, 2.02),
    ]
    ring_points = []
    for y, width, bottom, belt, roof in stations:
        corner = 0.10
        ring_points.append([
            (-width + corner, bottom),
            (width - corner, bottom),
            (width, bottom + corner),
            (width, roof - corner),
            (width - corner, roof),
            (-width + corner, roof),
            (-width, roof - corner),
            (-width, bottom + corner),
        ])
    verts = [(x, stations[ri][0], z) for ri, ring in enumerate(ring_points) for x, z in ring]
    faces = []
    count = len(ring_points[0])
    faces.append(tuple(reversed(range(count))))
    for ri in range(len(stations) - 1):
        a = ri * count
        b = (ri + 1) * count
        for i in range(count):
            j = (i + 1) % count
            faces.append((a + i, a + j, b + j, b + i))
    last = (len(stations) - 1) * count
    faces.append(tuple(last + i for i in range(count)))
    body = mesh_object("Body_Handformed_HiAceShell", verts, faces, paint, collection)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(body.data)
    bm.free()
    return body


def cylinder_x(name, radius, depth, loc, mat, collection, vertices=24):
    verts = []
    faces = []
    for x in (-depth / 2, depth / 2):
        for i in range(vertices):
            angle = 2 * math.pi * i / vertices
            verts.append((x, radius * math.cos(angle), radius * math.sin(angle)))
    faces.append(tuple(reversed(range(vertices))))
    faces.append(tuple(vertices + i for i in range(vertices)))
    for i in range(vertices):
        j = (i + 1) % vertices
        faces.append((i, j, vertices + j, vertices + i))
    obj = mesh_object(name, verts, faces, mat, collection)
    obj.location = loc
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    return obj


def torus_tire(name, center, mat, collection):
    cx, cy, cz = center
    major, minor = 0.305, 0.082
    around, tube = 32, 12
    verts, faces = [], []
    for i in range(around):
        u = 2 * math.pi * i / around
        for j in range(tube):
            v = 2 * math.pi * j / tube
            verts.append((
                cx + minor * math.sin(v),
                cy + (major + minor * math.cos(v)) * math.cos(u),
                cz + (major + minor * math.cos(v)) * math.sin(u),
            ))
    for i in range(around):
        ni = (i + 1) % around
        for j in range(tube):
            nj = (j + 1) % tube
            faces.append((i * tube + j, ni * tube + j, ni * tube + nj, i * tube + nj))
    tire = mesh_object(name, verts, faces, mat, collection)
    for face in tire.data.polygons:
        face.use_smooth = True
    return tire


def wheel_spokes(name, x, y, z, sign, mat, collection):
    verts, faces = [], []
    outer_x = x + sign * 0.155
    for spoke in range(5):
        angle = spoke * 2 * math.pi / 5
        a1, a2 = angle - 0.105, angle + 0.105
        start = 0.045
        end = 0.205
        points = [
            (y + start * math.cos(a1), z + start * math.sin(a1)),
            (y + end * math.cos(a1 + 0.10), z + end * math.sin(a1 + 0.10)),
            (y + end * math.cos(a2 - 0.10), z + end * math.sin(a2 - 0.10)),
            (y + start * math.cos(a2), z + start * math.sin(a2)),
        ]
        offset = len(verts)
        for side in (-1, 1):
            verts.extend((x + sign * (0.13 + side * 0.018), py, pz) for py, pz in points)
        faces.extend([
            tuple(offset + i for i in range(4)),
            tuple(offset + 4 + i for i in reversed(range(4))),
        ])
        for i in range(4):
            j = (i + 1) % 4
            faces.append((offset + i, offset + j, offset + 4 + j, offset + 4 + i))
    mesh_object(name, verts, faces, mat, collection)


def add_wheel(label, x, y, rubber, steel, hub, collection):
    z = 0.385
    torus_tire(label + "_AllTerrainTyre", (x, y, z), rubber, collection)
    for side in (-1, 1):
        face_x = x + side * 0.113
        cylinder_x(label + "_PressedSteelRim_" + ("Outer" if side > 0 else "Inner"), 0.225, 0.035,
                   (face_x, y, z), steel, collection, vertices=24)
        wheel_spokes(label + "_FiveSpokeFace_" + ("Outer" if side > 0 else "Inner"),
                     x, y, z, side, steel, collection)
        cylinder_x(label + "_HubCap_" + ("Outer" if side > 0 else "Inner"), 0.067, 0.045,
                   (x + side * 0.158, y, z), hub, collection, vertices=16)
        for lug in range(5):
            angle = lug * 2 * math.pi / 5
            cylinder_x(
                label + "_Lug_" + ("Outer" if side > 0 else "Inner") + "_" + str(lug + 1),
                0.012, 0.025,
                (x + side * 0.16, y + 0.092 * math.cos(angle), z + 0.092 * math.sin(angle)),
                hub, collection, vertices=8,
            )


def make_text(name, body, size, loc, rot, mat, collection, align="CENTER"):
    curve = bpy.data.curves.new(name + "_Curve", "FONT")
    curve.body = body
    curve.size = size
    curve.align_x = align
    curve.align_y = "CENTER"
    curve.extrude = 0.001
    obj = bpy.data.objects.new(name, curve)
    collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj.select_set(False)
    return obj


def add_curve(name, points, radius, mat, collection):
    curve = bpy.data.curves.new(name + "_Curve", "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 1
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, co in zip(spline.points, points):
        point.co = (*co, 1.0)
    obj = bpy.data.objects.new(name, curve)
    collection.objects.link(obj)
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj.select_set(False)
    return obj


def make_stage(collection, materials):
    floor = rounded_box("Studio_Ground", (200, 200, 0.08), (0, 0, -0.04), materials["stage"], collection, bevel=0)
    floor.name = "Studio_Ground"
    bpy.ops.object.camera_add(location=(6.3, -7.7, 4.0))
    camera = bpy.context.object
    camera.name = "Studio_Camera"
    camera.data.lens = 55
    camera.rotation_euler = (Vector((0, -0.02, 1.05)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.dof.use_dof = False
    for coll in list(camera.users_collection):
        coll.objects.unlink(camera)
    collection.objects.link(camera)
    bpy.context.scene.camera = camera
    for name, location, energy, size, color in [
        ("Studio_Key", (1.5, -4.5, 6.3), 950, 5.2, (1.0, 0.80, 0.62)),
        ("Studio_Fill", (-4.2, -1.0, 3.8), 720, 4.2, (0.60, 0.76, 1.0)),
        ("Studio_Rim", (2.0, 4.0, 5.2), 1100, 3.5, (1.0, 0.86, 0.69)),
    ]:
        bpy.ops.object.light_add(type="AREA", location=location)
        light = bpy.context.object
        light.name = name
        light.data.energy = energy
        light.data.shape = "DISK"
        light.data.size = size
        light.data.color = color
        light.rotation_euler = (Vector((0, 0, 1.0)) - light.location).to_track_quat("-Z", "Y").to_euler()
        for coll in list(light.users_collection):
            coll.objects.unlink(light)
        collection.objects.link(light)
    return floor


def build():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for datablocks in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for datablock in list(datablocks):
            if datablock.users == 0:
                datablocks.remove(datablock)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 825
    scene.render.resolution_percentage = 100
    scene.eevee.taa_render_samples = 32
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    scene.world.color = (0.22, 0.22, 0.22)
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.filepath = RENDER_PATH

    vehicle = bpy.data.collections.new("KE_ART1_LoadingKombi")
    scene.collection.children.link(vehicle)
    stage = bpy.data.collections.new("Studio_Render_Only")
    scene.collection.children.link(stage)
    mats = {
        "paint": material("Kombi_Ivory_Enamel", (0.82, 0.78, 0.66), 0.28, 0.16),
        "amber": material("Kombi_Transport_Amber", (0.89, 0.31, 0.045), 0.28, 0.12),
        "green": material("Kombi_Deep_Green", (0.035, 0.22, 0.13), 0.30, 0.12),
        "rubber": material("Kombi_Tyre_Rubber", (0.026, 0.031, 0.038), 0.86),
        "steel": material("Kombi_Pressed_Steel", (0.39, 0.43, 0.47), 0.36, 0.72),
        "chrome": material("Kombi_Bright_Trim", (0.73, 0.79, 0.82), 0.22, 0.84),
        "dark": material("Kombi_Bumper_And_Grille", (0.035, 0.045, 0.055), 0.55, 0.18),
        "glass": material("Kombi_Tinted_Safety_Glass", (0.025, 0.095, 0.15), 0.12, 0.24),
        "seat": material("Kombi_Seat_Fabric", (0.31, 0.115, 0.055), 0.84),
        "dashboard": material("Kombi_Dashboard", (0.055, 0.067, 0.075), 0.78),
        "headlight": material("Kombi_Warm_Headlamp", (0.95, 0.78, 0.38), 0.16, 0.05, emission=(1.0, 0.65, 0.25)),
        "taillight": material("Kombi_Red_Taillamp", (0.63, 0.035, 0.025), 0.2, 0.05, emission=(0.8, 0.015, 0.01)),
        "board": material("Kombi_Destination_Board", (0.015, 0.06, 0.10), 0.4, 0.12),
        "letter": material("Kombi_Destination_Lettering", (1.0, 0.75, 0.24), 0.34, 0.08),
        "stage": material("Studio_Matte_Grey", (0.17, 0.19, 0.21), 0.88),
    }

    root = bpy.data.objects.new("KE_ART1_LoadingKombi_Root", None)
    vehicle.objects.link(root)
    root.empty_display_type = "PLAIN_AXES"
    root["asset_id"] = "ke-art1-loading-kombi"
    root["forward_axis_blender"] = "-Y"
    root["forward_axis_gltf_threejs"] = "+Z"
    root["pivot"] = "ground center at (0, 0, 0)"
    root["scale"] = "1 Blender unit = 1 meter"
    make_body_shell(vehicle, mats["paint"])

    # Front windscreen follows the cab-over slant; side panels sit just inside their pillars.
    rounded_box("Glass_Front_Windscreen", (1.31, 0.024, 0.47), (0, -2.23, 1.77), mats["glass"], vehicle,
                bevel=0.045, rot=(-0.29, 0, 0))
    rounded_box("Glass_Rear_Window", (1.34, 0.024, 0.48), (0, 2.245, 1.75), mats["glass"], vehicle, bevel=0.045)
    for side, label in [(-1, "Left"), (1, "Right")]:
        for index, y in enumerate((-1.34, -0.39, 0.57, 1.53), start=1):
            rounded_box(f"Window_Seal_{label}_{index}", (0.024, 0.83, 0.52),
                        (side * 0.892, y, 1.79), mats["dark"], vehicle, bevel=0.055)
            rounded_box(f"Glass_Side_{label}_{index}", (0.018, 0.765, 0.455),
                        (side * 0.907, y, 1.80), mats["glass"], vehicle, bevel=0.045)

        # Formed pillars, sliding-door runner and body-colour sill are distinct modeled panels.
        for idx, y in enumerate((-0.86, 0.10, 1.05), start=1):
            rounded_box(f"Window_Pillar_{label}_{idx}", (0.052, 0.075, 0.56),
                        (side * 0.902, y, 1.79), mats["paint"], vehicle, bevel=0.018)
        rounded_box(f"Window_Pillar_{label}_Cab", (0.052, 0.10, 0.58),
                    (side * 0.902, -1.84, 1.78), mats["paint"], vehicle, bevel=0.02)
        rounded_box(f"Window_Pillar_{label}_Rear", (0.052, 0.10, 0.57),
                    (side * 0.88, 2.03, 1.77), mats["paint"], vehicle, bevel=0.02)
        rounded_box(f"SlidingDoor_Runner_{label}", (0.026, 1.12, 0.035),
                    (side * 0.914, 0.26, 1.43), mats["chrome"], vehicle, bevel=0.012)
        rounded_box(f"SlidingDoor_Handle_{label}", (0.038, 0.16, 0.045),
                    (side * 0.919, -0.20, 1.14), mats["dark"], vehicle, bevel=0.016)
        rounded_box(f"FrontDoor_Handle_{label}", (0.038, 0.14, 0.043),
                    (side * 0.919, -1.48, 1.14), mats["chrome"], vehicle, bevel=0.014)
        rounded_box(f"Lower_Side_Amber_Stripe_{label}", (0.018, 4.18, 0.105),
                    (side * 0.904, -0.02, 0.93), mats["amber"], vehicle, bevel=0.018)
        rounded_box(f"Lower_Side_Green_Pinstripe_{label}", (0.018, 4.10, 0.035),
                    (side * 0.906, -0.02, 0.82), mats["green"], vehicle, bevel=0.01)
        # Side mirrors use curved stalks and rounded aerodynamic heads.
        add_curve(f"Mirror_Stalk_{label}", [
            (side * 0.87, -1.95, 1.48),
            (side * 0.99, -2.00, 1.48),
            (side * 1.08, -1.94, 1.58),
        ], 0.025, mats["dark"], vehicle)
        rounded_box(f"Mirror_Head_{label}", (0.10, 0.21, 0.27),
                    (side * 1.08, -1.93, 1.62), mats["dark"], vehicle, bevel=0.055)
        rounded_box(f"Mirror_Glass_{label}", (0.018, 0.15, 0.20),
                    (side * 1.135, -1.93, 1.62), mats["chrome"], vehicle, bevel=0.035)
        # Sculpted wheel-arch eyebrows visually connect the fenders to the panels.
        for wi, wy in enumerate((-1.38, 1.35), start=1):
            add_curve(f"Wheel_Arch_Lip_{label}_{wi}", [
                (side * 0.912, wy - 0.43, 0.45),
                (side * 0.914, wy - 0.34, 0.66),
                (side * 0.914, wy - 0.20, 0.76),
                (side * 0.914, wy + 0.20, 0.76),
                (side * 0.914, wy + 0.34, 0.66),
                (side * 0.912, wy + 0.43, 0.45),
            ], 0.025, mats["dark"], vehicle)

    # Cab-over nose, grille, lamps and route board are all formed as individual meshes.
    rounded_box("Front_Bumper_Sculpted", (1.86, 0.22, 0.24), (0, -2.35, 0.48), mats["dark"], vehicle, bevel=0.055)
    rounded_box("Rear_Bumper_Sculpted", (1.82, 0.19, 0.23), (0, 2.30, 0.48), mats["dark"], vehicle, bevel=0.05)
    rounded_box("Front_Grille_Recess", (0.75, 0.035, 0.27), (0, -2.315, 0.91), mats["dark"], vehicle, bevel=0.035)
    for i, z in enumerate((0.82, 0.89, 0.96, 1.03), start=1):
        rounded_box(f"Front_Grille_Chrome_Slat_{i}", (0.66, 0.027, 0.018), (0, -2.34, z), mats["chrome"], vehicle, bevel=0.008)
    for side, label in [(-1, "Left"), (1, "Right")]:
        rounded_box(f"Headlamp_Housing_{label}", (0.32, 0.045, 0.20), (side * 0.63, -2.326, 0.99), mats["dark"], vehicle, bevel=0.035)
        rounded_box(f"Headlamp_Lens_{label}", (0.25, 0.025, 0.145), (side * 0.63, -2.354, 0.99), mats["headlight"], vehicle, bevel=0.03)
        rounded_box(f"Front_Indicator_{label}", (0.10, 0.032, 0.19), (side * 0.81, -2.325, 0.96), mats["amber"], vehicle, bevel=0.025)
        rounded_box(f"Rear_TailLamp_{label}", (0.14, 0.04, 0.40), (side * 0.72, 2.275, 1.01), mats["taillight"], vehicle, bevel=0.025)
        rounded_box(f"Rear_Reverse_Lens_{label}", (0.08, 0.035, 0.10), (side * 0.72, 2.30, 0.88), mats["headlight"], vehicle, bevel=0.018)
    rounded_box("Destination_Board_Frame", (0.92, 0.034, 0.19), (0, -2.27, 1.88), mats["board"], vehicle, bevel=0.035)
    make_text("Destination_Board_Mbare_CBD", "MBARE  |  CBD", 0.095, (0, -2.295, 1.88),
              (math.pi / 2, 0, 0), mats["letter"], vehicle)
    rounded_box("Front_Number_Plate", (0.48, 0.025, 0.11), (0, -2.475, 0.48), mats["amber"], vehicle, bevel=0.016)
    make_text("Front_Plate_Harare", "HRE  18", 0.055, (0, -2.491, 0.48),
              (math.pi / 2, 0, 0), mats["dark"], vehicle)
    rounded_box("Rear_Number_Plate", (0.48, 0.025, 0.11), (0, 2.405, 0.75), mats["amber"], vehicle, bevel=0.016)
    make_text("Rear_Plate_Harare", "HRE  18", 0.055, (0, 2.421, 0.75),
              (math.pi / 2, 0, math.pi), mats["dark"], vehicle)

    # RHD cockpit and commuter seating remain visible through the glazed cab and side bays.
    rounded_box("Cab_Dashboard_RHD", (1.50, 0.38, 0.22), (0, -1.76, 1.13), mats["dashboard"], vehicle, bevel=0.06)
    rounded_box("Instrument_Cluster_Hood_RHD", (0.34, 0.25, 0.17), (0.43, -1.64, 1.27), mats["dark"], vehicle, bevel=0.045)
    rounded_box("Center_Console_RHD", (0.30, 0.24, 0.30), (-0.10, -1.60, 1.04), mats["dashboard"], vehicle, bevel=0.035)
    # Steering wheel rim oriented in the XZ plane.
    bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.018, major_segments=24, minor_segments=8,
                                    location=(0.45, -1.43, 1.30), rotation=(math.pi / 2, 0, 0))
    steering = bpy.context.object
    steering.name = "Steering_Wheel_RHD"
    for coll in list(steering.users_collection):
        coll.objects.unlink(steering)
    vehicle.objects.link(steering)
    steering.data.materials.append(mats["dark"])
    add_curve("Steering_Column_RHD", [(0.45, -1.51, 1.17), (0.45, -1.47, 1.25), (0.45, -1.43, 1.30)],
              0.025, mats["chrome"], vehicle)
    for index, y in enumerate((-0.88, 0.03, 0.94, 1.70), start=1):
        rounded_box(f"Commuter_Bench_Base_{index}", (1.30, 0.39, 0.14), (0, y, 0.83), mats["seat"], vehicle, bevel=0.055)
        rounded_box(f"Commuter_Bench_Back_{index}", (1.28, 0.13, 0.46), (0, y + 0.17, 1.11),
                    mats["seat"], vehicle, bevel=0.055, rot=(0.10, 0, 0))
    for side in (-1, 1):
        rounded_box(f"Cab_Seat_Base_{side}", (0.47, 0.44, 0.13), (side * 0.40, -1.25, 0.83), mats["seat"], vehicle, bevel=0.045)
        rounded_box(f"Cab_Seat_Back_{side}", (0.45, 0.13, 0.47), (side * 0.40, -1.04, 1.10),
                    mats["seat"], vehicle, bevel=0.045, rot=(0.10, 0, 0))

    # Wipers, roof drip rails and raised luggage rail emphasize the working PSV silhouette.
    for side in (-1, 1):
        add_curve(f"Windshield_Wiper_{side}", [
            (side * 0.08, -2.20, 1.53),
            (side * 0.31, -2.20, 1.57),
            (side * 0.56, -2.18, 1.62),
        ], 0.012, mats["dark"], vehicle)
        add_curve(f"Roof_Drip_Rail_{side}", [
            (side * 0.77, -1.70, 2.13),
            (side * 0.83, -0.30, 2.17),
            (side * 0.83, 1.25, 2.15),
            (side * 0.74, 2.05, 2.07),
        ], 0.018, mats["chrome"], vehicle)
    for y in (-1.18, -0.45, 0.34, 1.15, 1.72):
        rounded_box("Roof_Rack_Crossbar_" + str(y).replace(".", "_"), (1.38, 0.035, 0.028),
                    (0, y, 2.18), mats["steel"], vehicle, bevel=0.012)
    for side in (-1, 1):
        rounded_box(f"Roof_Rack_Side_Rail_{side}", (0.035, 2.95, 0.04),
                    (side * 0.66, 0.25, 2.18), mats["steel"], vehicle, bevel=0.016)

    # Four steel-wheel assemblies at true road-contact height.
    for label, x, y in [
        ("Wheel_Front_Left", -0.86, -1.38),
        ("Wheel_Front_Right", 0.86, -1.38),
        ("Wheel_Rear_Left", -0.86, 1.35),
        ("Wheel_Rear_Right", 0.86, 1.35),
    ]:
        add_wheel(label, x, y, mats["rubber"], mats["steel"], mats["chrome"], vehicle)

    # Apply transforms and merge by material to keep the runtime primitive/draw-call count low.
    for obj in list(vehicle.objects):
        if obj == root or obj.type != "MESH":
            continue
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        obj.select_set(False)
    for obj in list(vehicle.objects):
        if obj != root:
            obj.parent = root
    material_groups = {}
    for obj in list(vehicle.objects):
        if obj.type == "MESH" and obj.data.materials:
            material_groups.setdefault(obj.data.materials[0].name, []).append(obj)
    for mat_name, objects in material_groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            obj.select_set(True)
        active = objects[0]
        bpy.context.view_layer.objects.active = active
        if len(objects) > 1:
            bpy.ops.object.join()
        active.name = "KombiMesh_" + mat_name.replace("Kombi_", "")
        active.data.name = active.name + "_Geometry"
        active.select_set(False)
    make_stage(stage, mats)
    # Studio floor and rig are render-only, hidden from the viewport for a clean source scene.
    for obj in stage.objects:
        obj.hide_viewport = True
        obj.hide_render = False

    bpy.context.preferences.filepaths.save_version = 0
    ensure_parent(BLEND_PATH)
    ensure_parent(GLB_PATH)
    ensure_parent(RENDER_PATH)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in vehicle.objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=GLB_PATH,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    bpy.ops.object.select_all(action="DESELECT")
    scene.render.filepath = RENDER_PATH
    bpy.ops.render.render(write_still=True)
    print("KE-ART1 asset generated:")
    print("BLEND:", BLEND_PATH)
    print("GLB:", GLB_PATH)
    print("RENDER:", RENDER_PATH)
    print("MODEL AXIS: Blender -Y / glTF Three.js +Z; ground-centered at Z=0")


if __name__ == "__main__":
    build()
