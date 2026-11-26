"""
Kombi Empire KE-VD2 — Blender 4.5 Wave 2 Multi-Angle Asset Visual QA Studio Renderer
-------------------------------------------------------------------------------------
Opens all 11 newly authored Wave-2 .blend assets directly in Blender 4.5 and renders
clean studio inspection sheets for mandatory Visual QA:
  1. docs/reports/screenshots/ke-vd2/blender/qa_vehicles_wave2.png
  2. docs/reports/screenshots/ke-vd2/blender/qa_buildings_wave2.png
  3. docs/reports/screenshots/ke-vd2/blender/qa_road_props_wave2.png
"""
import os
import sys
import math
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common_utils import PROJECT_ROOT, ensure_dirs, reset_scene
from render_open_world_qa_sheets import setup_studio, append_blend

OUT_DIR = os.path.join(PROJECT_ROOT, "docs", "reports", "screenshots", "ke-vd2", "blender")
ensure_dirs(OUT_DIR)


def render_to(filename):
    out = os.path.join(OUT_DIR, filename)
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print(f"[KE_VD2_QA_RENDER] {out}")


def main():
    # 1. Wave 2 Civilian Vehicles (Toyota Vitz, Toyota Wish MPV, Full-Size ZUPCO Bus)
    reset_scene()
    setup_studio(cam_loc=(13.5, -22.0, 7.6), cam_target=(0.6, 0.0, 1.4))
    append_blend("vehicles/civ_toyota_vitz.blend", (-5.4, 0.0, 0.0), rot_z=math.radians(26))
    append_blend("vehicles/civ_toyota_wish.blend", (-1.1, 0.0, 0.0), rot_z=math.radians(26))
    append_blend("vehicles/civ_zupco_bus.blend", (5.2, 0.0, 0.0), rot_z=math.radians(26))
    render_to("qa_vehicles_wave2.png")

    # 2. Wave 2 Harare Architectural Families (Flats, Shopping Centre, Mbare Market, School, Church, Corner Tuckshop)
    reset_scene()
    setup_studio(cam_loc=(0.0, -112.0, 38.0), cam_target=(2.0, 0.0, 5.0), floor_size=360.0)
    append_blend("buildings/bldg_harare_flats.blend", (-44.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/bldg_shopping_centre.blend", (-23.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/bldg_mbare_market_hall.blend", (-2.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/bldg_harare_school.blend", (18.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/bldg_harare_church.blend", (36.0, 0.0, 0.0), rot_z=math.radians(14))
    append_blend("buildings/bldg_corner_tuckshop.blend", (51.0, 0.0, 0.0), rot_z=math.radians(14))
    render_to("qa_buildings_wave2.png")

    # 3. Wave 2 Road Props (Roadworks Barrier & ZESA Utility Pole)
    reset_scene()
    setup_studio(cam_loc=(9.5, -18.0, 7.2), cam_target=(0.0, 0.0, 3.9))
    append_blend("props/prop_roadworks_barrier.blend", (-3.2, 0.0, 0.0))
    append_blend("props/prop_utility_pole.blend", (3.0, 0.0, 0.0))
    render_to("qa_road_props_wave2.png")


if __name__ == "__main__":
    main()
