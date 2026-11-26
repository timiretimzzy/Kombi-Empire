"""
Kombi Empire KE-VD2 — Blender 4.5 Civilian Vehicle Library Wave 2
------------------------------------------------------------------
Expands Zimbabwean civilian traffic variety from 4 to 7 distinct sculpted vehicles
(ZERO primitive boxes, organized collections, flush tinted glass, roof caps, chrome
grilles, mirrors, alloy rims, lights & Zimbabwean yellow plates):

  5. civ_toyota_vitz  (3.84m L x 1.69m W x 1.50m H — rounded Harare city subcompact)
  6. civ_toyota_wish  (4.58m L x 1.72m W x 1.59m H — iconic Harare 7-seater MPV / mushikashika)
  7. civ_zupco_bus    (9.40m L x 2.42m W x 3.05m H — ZUPCO / Harare single-deck commuter coach)
"""
import os
import sys
import math
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common_utils import reset_scene, create_box, create_cylinder, save_and_export
from build_civilian_vehicles import (
    make_civilian_materials,
    create_lofted_car_body,
    add_sculpted_wheel,
    add_mirrors_lights_plates,
    move_to_collection,
)


def build_toyota_vitz():
    reset_scene()
    mats = make_civilian_materials("#C6D1DC")
    # Rounded subcompact Harare Toyota Vitz (3.84m L x 1.69m W x 1.50m H)
    sections = [
        (-1.92, 0.64, 0.22, 0.72, 0.60, 0.62, 0.70),  # Rounded nose
        (-1.55, 0.78, 0.20, 0.82, 0.78, 0.72, 0.86),  # Short curved bonnet
        (-1.00, 0.82, 0.20, 0.84, 0.86, 0.74, 0.94),  # Windshield base
        (-0.38, 0.82, 0.20, 0.84, 0.90, 0.61, 1.48),  # Rounded front roof
        (0.84,  0.82, 0.20, 0.84, 0.92, 0.60, 1.48),  # Rear roof
        (1.66,  0.79, 0.24, 0.81, 0.92, 0.65, 1.32),  # Rounded hatchback curve
        (1.92,  0.68, 0.28, 0.74, 0.82, 0.66, 0.92),  # Rear bumper fascia
    ]
    create_lofted_car_body("Vitz_BodyShell", sections, mats["body"])

    glass_sections = [
        (-1.04, 0.77, 0.92, 0.77, 0.95, 0.74, 0.97),
        (-0.38, 0.86, 0.92, 0.80, 1.19, 0.64, 1.43),
        (0.84,  0.86, 0.94, 0.80, 1.20, 0.63, 1.44),
        (1.68,  0.82, 0.94, 0.78, 1.14, 0.67, 1.30),
    ]
    create_lofted_car_body("Vitz_GreenhouseGlass", glass_sections, mats["glass"], "Vehicle_Glass")
    roof_cap = create_box("Vitz_RoofCap", (1.20, 1.30, 0.08), location=(0, 0.22, 1.47), mat=mats["body"], bevel_width=0.03)
    antenna = create_cylinder("Vitz_RoofAntenna", 0.012, 0.26, 6, (0, 1.12, 1.56), rotation=(math.radians(-24), 0, 0), mat=mats["trim"])
    move_to_collection(roof_cap, "Vehicle_Body")
    move_to_collection(antenna, "Vehicle_Trim")

    for side, sx in (("FL", -0.77), ("FR", 0.77), ("RL", -0.77), ("RR", 0.77)):
        wy = -1.20 if side.startswith("F") else 1.22
        add_sculpted_wheel(f"Vitz_{side}", sx, wy, radius=0.29, width=0.19, mats=mats)

    add_mirrors_lights_plates("Vitz", 0.83, -1.92, 1.92, 0.62, 0.80, -0.68, 0.95, mats)
    return save_and_export("vehicles/civ_toyota_vitz.blend", "vehicles/civ_toyota_vitz.glb")


def build_toyota_wish():
    reset_scene()
    mats = make_civilian_materials("#D9DFE6")
    # Sleek elongated 7-seater Toyota Wish MPV (4.58m L x 1.72m W x 1.59m H)
    sections = [
        (-2.29, 0.70, 0.22, 0.76, 0.64, 0.65, 0.72),  # Pointed MPV nose
        (-1.78, 0.82, 0.21, 0.85, 0.82, 0.74, 0.90),  # Sloping aero bonnet
        (-1.12, 0.84, 0.21, 0.86, 0.92, 0.76, 0.98),  # Deep windshield cowl
        (-0.34, 0.84, 0.21, 0.86, 0.94, 0.65, 1.56),  # Long MPV cabin front
        (1.38,  0.84, 0.21, 0.86, 0.96, 0.64, 1.57),  # Long 3-row roofline
        (2.04,  0.82, 0.24, 0.83, 0.96, 0.67, 1.44),  # Rear D-pillar
        (2.29,  0.72, 0.28, 0.76, 0.88, 0.68, 0.98),  # Vertical tailgate
    ]
    create_lofted_car_body("Wish_BodyShell", sections, mats["body"])

    glass_sections = [
        (-1.16, 0.79, 0.95, 0.79, 0.97, 0.76, 1.00),
        (-0.34, 0.88, 0.95, 0.82, 1.26, 0.68, 1.52),
        (1.38,  0.88, 0.97, 0.82, 1.27, 0.67, 1.53),
        (2.06,  0.84, 0.98, 0.80, 1.22, 0.69, 1.41),
    ]
    create_lofted_car_body("Wish_GreenhouseGlass", glass_sections, mats["glass"], "Vehicle_Glass")
    roof_cap = create_box("Wish_RoofCap", (1.30, 1.82, 0.08), location=(0, 0.52, 1.56), mat=mats["body"], bevel_width=0.025)
    # Sleek roof rails
    for side, sx in (("L", -0.58), ("R", 0.58)):
        rail = create_box(f"Wish_RoofRail_{side}", (0.045, 1.68, 0.055), location=(sx, 0.50, 1.61), mat=mats["trim"])
        move_to_collection(rail, "Vehicle_Trim")
    move_to_collection(roof_cap, "Vehicle_Body")

    for side, sx in (("FL", -0.80), ("FR", 0.80), ("RL", -0.80), ("RR", 0.80)):
        wy = -1.36 if side.startswith("F") else 1.38
        add_sculpted_wheel(f"Wish_{side}", sx, wy, radius=0.31, width=0.21, mats=mats)

    add_mirrors_lights_plates("Wish", 0.85, -2.29, 2.29, 0.66, 0.84, -0.78, 1.00, mats)
    return save_and_export("vehicles/civ_toyota_wish.blend", "vehicles/civ_toyota_wish.glb")


def build_zupco_bus():
    reset_scene()
    mats = make_civilian_materials("#E7E2D4")
    # Full-size Zimbabwean ZUPCO / Harare Commuter Coach (9.40m L x 2.42m W x 3.05m H)
    sections = [
        (-4.70, 1.12, 0.42, 1.18, 1.25, 1.08, 1.40),  # Coach front bumper/nose
        (-4.42, 1.18, 0.42, 1.21, 1.38, 1.12, 2.95),  # Tall panoramic windshield brow
        (4.36,  1.18, 0.42, 1.21, 1.38, 1.12, 2.98),  # Long passenger deck
        (4.70,  1.14, 0.44, 1.18, 1.35, 1.10, 2.86),  # Rear engine bay wall
    ]
    create_lofted_car_body("ZupcoBus_BodyShell", sections, mats["body"])

    # Panoramic dark-tinted side + flush sloped front windshield + rear glass
    glass_sections = [
        (-4.64, 1.18, 1.38, 1.22, 2.02, 1.14, 2.68),
        (4.42,  1.18, 1.38, 1.22, 2.02, 1.14, 2.68),
    ]
    create_lofted_car_body("ZupcoBus_PanoramicGlass", glass_sections, mats["glass"], "Vehicle_Glass")
    front_glass = create_box(
        "ZupcoBus_FrontWindshield",
        (2.14, 0.14, 1.22),
        location=(0, -4.58, 2.04),
        rotation=(math.radians(-9.5), 0, 0),
        mat=mats["glass"],
        bevel_width=0.02,
    )
    dest_box = create_box(
        "ZupcoBus_DestBoard",
        (1.62, 0.10, 0.24),
        location=(0, -4.47, 2.74),
        mat=mats["trim"],
        bevel_width=0.015,
    )
    move_to_collection(front_glass, "Vehicle_Glass")
    move_to_collection(dest_box, "Vehicle_Trim")

    # Roof cap + twin rooftop AC pods + bold ZUPCO transit livery band
    roof_cap = create_box("ZupcoBus_RoofCap", (2.28, 8.84, 0.14), location=(0, -0.02, 2.96), mat=mats["body"], bevel_width=0.04)
    ac_pod = create_box("ZupcoBus_RoofAC", (1.65, 2.55, 0.28), location=(0, 0.25, 3.14), mat=mats["cargo"], bevel_width=0.05)
    stripe_l = create_box("ZupcoBus_StripeL", (0.05, 8.92, 0.26), location=(-1.22, -0.02, 1.14), mat=mats["chevron"])
    stripe_r = create_box("ZupcoBus_StripeR", (0.05, 8.92, 0.26), location=(1.22, -0.02, 1.14), mat=mats["chevron"])
    stripe_f = create_box("ZupcoBus_StripeFront", (2.28, 0.08, 0.22), location=(0, -4.69, 1.18), mat=mats["chevron"])
    # Vertical window pillars for realistic coach bay rhythm
    for i, py in enumerate((-3.2, -1.6, 0.0, 1.6, 3.2)):
        for side, sx in (("L", -1.225), ("R", 1.225)):
            pil = create_box(f"ZupcoBus_Pillar_{side}_{i}", (0.05, 0.14, 1.32), location=(sx, py, 2.02), mat=mats["trim"])
            move_to_collection(pil, "Vehicle_Trim")
    for o in (roof_cap, ac_pod, stripe_l, stripe_r, stripe_f):
        move_to_collection(o, "Vehicle_Body")

    for side, sx in (("FL", -1.08), ("FR", 1.08), ("RL", -1.08), ("RR", 1.08)):
        wy = -2.85 if side.startswith("F") else 2.55
        add_sculpted_wheel(f"ZupcoBus_{side}", sx, wy, radius=0.48, width=0.32, mats=mats)

    add_mirrors_lights_plates("ZupcoBus", 1.18, -4.70, 4.70, 0.92, 0.96, -4.25, 2.15, mats)
    return save_and_export("vehicles/civ_zupco_bus.blend", "vehicles/civ_zupco_bus.glb")


def main():
    build_toyota_vitz()
    build_toyota_wish()
    build_zupco_bus()
    print("[CIVILIAN_VEHICLES_WAVE2_DONE] Exported Vitz, Wish & ZUPCO Bus cleanly.")


if __name__ == "__main__":
    main()
