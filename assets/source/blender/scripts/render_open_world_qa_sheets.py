"""
Kombi Empire — Blender 4.5 Multi-Angle Asset Visual QA Studio Renderer
----------------------------------------------------------------------
Opens all 12 newly authored open-world .blend files directly in Blender 4.5 and renders
clean 3/4 studio inspection contact sheets for mandatory Art Director Visual QA:
  1. docs/reports/screenshots/open-world/blender/qa_civilian_vehicles.png
  2. docs/reports/screenshots/open-world/blender/qa_harare_buildings.png
  3. docs/reports/screenshots/open-world/blender/qa_road_infrastructure.png
"""
import os
import sys
import math
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common_utils import PROJECT_ROOT, BLEND_ROOT, ensure_dirs, reset_scene, make_pbr_material, create_box

OUT_DIR = os.path.join(PROJECT_ROOT, "docs", "reports", "screenshots", "open-world", "blender")
ensure_dirs(OUT_DIR)


def setup_studio(cam_loc, cam_target, ortho_scale=None, floor_size=120.0):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [
        i.identifier for i in scene.render.bl_rna.properties["engine"].enum_items
    ] else "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 640
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("QAStudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.76, 0.81, 0.88, 1.0)
        bg.inputs[1].default_value = 0.85

    floor_mat = make_pbr_material("StudioFloor", "#C9C3B7", roughness=0.88)
    create_box("Studio_Floor", (floor_size, floor_size, 0.2), (0, 0, -0.1), mat=floor_mat)

    sun_data = bpy.data.lights.new("SunKey", type="SUN")
    sun_data.energy = 3.2
    sun = bpy.data.objects.new("SunKey", sun_data)
    sun.rotation_euler = (math.radians(52), math.radians(14), math.radians(-38))
    scene.collection.objects.link(sun)

    fill_data = bpy.data.lights.new("FillSun", type="SUN")
    fill_data.energy = 1.1
    fill = bpy.data.objects.new("FillSun", fill_data)
    fill.rotation_euler = (math.radians(65), 0, math.radians(140))
    scene.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new("QACam")
    if ortho_scale:
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = ortho_scale
    else:
        cam_data.lens = 42.0
    cam = bpy.data.objects.new("QACam", cam_data)
    cam.location = Vector(cam_loc)
    direction = Vector(cam_target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam


def append_blend(rel_path, loc, rot_z=0.0):
    full_path = os.path.join(BLEND_ROOT, rel_path)
    parent = bpy.data.objects.new("Root_" + os.path.basename(rel_path), None)
    parent.location = loc
    parent.rotation_euler = (0, 0, rot_z)
    bpy.context.scene.collection.objects.link(parent)
    with bpy.data.libraries.load(full_path, link=False) as (df, dt):
        dt.objects = list(df.objects)
    for o in dt.objects:
        if o is None or o.type != "MESH":
            continue
        bpy.context.scene.collection.objects.link(o)
        o.parent = parent
    return parent


def render_sheet(filename):
    out_path = os.path.join(OUT_DIR, filename)
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[QA_RENDER] {out_path}")


def main():
    # 1. Civilian Vehicle Lineup (all 4 sculpted cars cleanly framed)
    reset_scene()
    setup_studio(cam_loc=(9.5, -16.5, 6.2), cam_target=(0.5, 0.0, 1.0))
    append_blend("vehicles/civ_honda_fit.blend", (-6.2, 0.0, 0.0), rot_z=math.radians(22))
    append_blend("vehicles/civ_corolla_sedan.blend", (-2.2, 0.0, 0.0), rot_z=math.radians(22))
    append_blend("vehicles/civ_hilux_bakkie.blend", (2.1, 0.0, 0.0), rot_z=math.radians(22))
    append_blend("vehicles/civ_isuzu_truck.blend", (6.8, 0.0, 0.0), rot_z=math.radians(22))
    render_sheet("qa_civilian_vehicles.png")

    # 2. Harare District Architectural Families (all 5 including CBD Tower & Fuel Station!)
    reset_scene()
    setup_studio(cam_loc=(0.0, -78.0, 30.0), cam_target=(2.0, 0.0, 5.5), floor_size=260.0)
    append_blend("buildings/bldg_cbd_tower.blend", (-38.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/bldg_high_density_house.blend", (-19.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/bldg_suburban_villa.blend", (0.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/bldg_southerton_warehouse.blend", (19.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/bldg_fuel_station.blend", (40.0, 0.0, 0.0), rot_z=math.radians(14))
    render_sheet("qa_harare_buildings.png")

    # 3. Harare Road Infrastructure Props
    reset_scene()
    setup_studio(cam_loc=(8.5, -11.5, 4.8), cam_target=(0.0, 0.4, 1.8))
    append_blend("props/prop_traffic_light.blend", (-5.0, 0.0, 0.0))
    append_blend("props/prop_bus_stop_shelter.blend", (-0.2, 0.0, 0.0))
    append_blend("props/prop_zrp_checkpoint.blend", (5.8, 0.0, 0.0))
    render_sheet("qa_road_infrastructure.png")


if __name__ == "__main__":
    main()
