"""
KE-BETA3 Visual Transformation Pipeline (Blender 4.5 LTS)
-------------------------------------------------------
Authors & exports high-craft, zero-placeholder Zimbabwean 3D assets and renders
Blender 4.5 EEVEE studio QA sheets for mandatory visual inspection:
  1. vehicles/kombi_cockpit_rhd.glb — Authentic RHD Toyota HiAce Cockpit Interior
     with curved dash, recessed instrument cluster + procedural PNG gauge dial texture,
     A-pillars, roof header, sun visors, rearview mirror, wipers, side mirrors, center
     radio/vent console, gearstick, and door cards.
  2. buildings/bldg_harare_arcaded_shops.glb — Authentic First Street / Mbare two-story
     colonnade verandah commercial block with shopfronts, striped awnings, recessed windows,
     parapet, AC units & concrete kerb plinth.
  3. buildings/bldg_highveld_compound.glb — Authentic Zimbabwean suburban/high-density
     compound enclosed by a precast concrete durawall, ribbed steel driveway gate, hipped
     corrugated-iron house, verandah stoep, solar geyser & 2500L water tank.
  4. Re-exports upgraded characters/char_commuter_rigged.glb.
  5. Renders 1600x900 studio QA sheets to docs/reports/screenshots/ke-beta3/blender/.
"""
import os
import sys
import math
import json
import bpy
import bmesh
from mathutils import Vector, Euler

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common_utils import (
    PROJECT_ROOT,
    MODEL_ROOT,
    TEX_ROOT,
    reset_scene,
    ensure_dirs,
    make_pbr_material,
    create_box,
    create_cylinder,
    create_tapered_cylinder,
    create_recessed_window,
    create_ac_unit,
    create_drainpipe,
    assign_material,
    box_uv_project,
    planar_face_uv,
    save_and_export,
)
from build_character import build_rigged_commuter


def generate_gauge_dial_texture():
    """Creates a crisp 512x256 PNG HiAce instrument cluster dial texture using Blender Image API."""
    out_dir = os.path.join(TEX_ROOT, "vehicles")
    ensure_dirs(out_dir)
    out_path = os.path.join(out_dir, "kombi_gauges_albedo.png")

    w, h = 512, 256
    img = bpy.data.images.new("KombiGaugesTmp", width=w, height=h, alpha=False)
    pixels = [0.0] * (w * h * 4)

    def set_px(x, y, r, g, b):
        if 0 <= x < w and 0 <= y < h:
            idx = (y * w + x) * 4
            pixels[idx] = r
            pixels[idx + 1] = g
            pixels[idx + 2] = b
            pixels[idx + 3] = 1.0

    # Deep matte instrument backing
    for y in range(h):
        for x in range(w):
            set_px(x, y, 0.04, 0.05, 0.07)

    # Helper to draw circular dial bezel, ticks & needle
    def draw_dial(cx, cy, rad, tick_count, needle_deg, ring_col, needle_col):
        for y in range(max(0, cy - rad - 6), min(h, cy + rad + 6)):
            for x in range(max(0, cx - rad - 6), min(w, cx + rad + 6)):
                d = math.hypot(x - cx, y - cy)
                if rad - 4 <= d <= rad + 3:
                    set_px(x, y, *ring_col)
                elif d < rad - 4:
                    set_px(x, y, 0.06, 0.08, 0.11)
        # Ticks from 215 deg to -35 deg
        for i in range(tick_count):
            t = i / max(1, tick_count - 1)
            ang = math.radians(220 - t * 260)
            is_red = t > 0.80
            tc = (0.95, 0.25, 0.18) if is_red else (0.96, 0.88, 0.72)
            r0 = rad - 16 if i % 2 == 0 else rad - 11
            r1 = rad - 5
            for r in range(r0, r1):
                px = int(cx + math.cos(ang) * r)
                py = int(cy + math.sin(ang) * r)
                for ox in (-1, 0, 1):
                    for oy in (-1, 0, 1):
                        set_px(px + ox, py + oy, *tc)
        # Needle
        n_ang = math.radians(needle_deg)
        for r in range(-8, rad - 16):
            px = int(cx + math.cos(n_ang) * r)
            py = int(cy + math.sin(n_ang) * r)
            for ox in (-1, 0, 1):
                for oy in (-1, 0, 1):
                    set_px(px + ox, py + oy, *needle_col)
        # Center cap
        for y in range(cy - 8, cy + 9):
            for x in range(cx - 8, cx + 9):
                if math.hypot(x - cx, y - cy) <= 7.5:
                    set_px(x, y, 0.78, 0.80, 0.84)

    # Left: Tachometer, Center: Large Speedometer, Right: Fuel/Temp twin sub-dials
    draw_dial(118, 128, 78, 13, 155, (0.55, 0.60, 0.68), (0.98, 0.42, 0.14))
    draw_dial(268, 130, 92, 17, 132, (0.88, 0.66, 0.26), (0.98, 0.35, 0.12))
    draw_dial(416, 168, 42, 7, 65, (0.52, 0.58, 0.66), (0.95, 0.78, 0.22))
    draw_dial(416, 82, 42, 7, 110, (0.52, 0.58, 0.66), (0.35, 0.85, 0.50))

    # Amber digital odometer strip below speedometer
    for y in range(62, 84):
        for x in range(236, 300):
            set_px(x, y, 0.94, 0.58, 0.12)

    img.pixels = pixels
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    return out_path


def build_kombi_cockpit_rhd():
    """
    Authors an authentic Right-Hand-Drive (Zimbabwe) Toyota HiAce Cockpit Interior.
    Coordinate space matches heroPivot in harareDrivingScene.ts:
      Blender (X, Y, Z) -> Three.js (X, Z, -Y)
      Driver eye sits at Three.js (-0.42, 1.62, 1.05) = Blender (-0.42, -1.05, 1.62),
      looking forward along Three.js +Z = Blender -Y!
    """
    gauge_tex = generate_gauge_dial_texture()
    reset_scene()

    m_dash = make_pbr_material("Cockpit_DashVinyl", "#1E2229", roughness=0.72, metallic=0.04)
    m_dash_top = make_pbr_material("Cockpit_DashUpper", "#171A20", roughness=0.80, metallic=0.02)
    m_trim = make_pbr_material("Cockpit_TrimGrey", "#39414E", roughness=0.58, metallic=0.14)
    m_silver = make_pbr_material("Cockpit_BrushedSilver", "#B5BDC8", roughness=0.28, metallic=0.75)
    m_pillar = make_pbr_material("Cockpit_PillarCream", "#CFC8BC", roughness=0.86, metallic=0.0)
    m_rubber = make_pbr_material("Cockpit_GasketBlack", "#101216", roughness=0.88, metallic=0.0)
    m_paint = make_pbr_material("Cockpit_BodyNose", "#F2EEE5", roughness=0.24, metallic=0.15)
    m_amber_lcd = make_pbr_material(
        "Cockpit_RadioGlow", "#141A22", roughness=0.35, metallic=0.08,
        emissive_hex="#F59E0B", emissive_strength=0.95,
    )
    m_gauges = make_pbr_material(
        "Cockpit_GaugeCluster", "#151920", roughness=0.25, metallic=0.08,
        albedo_tex=gauge_tex, emissive_hex="#FFE2A8", emissive_strength=0.45,
    )
    m_mirror = make_pbr_material("Cockpit_MirrorGlass", "#C5D7E8", roughness=0.05, metallic=0.92)
    m_visor = make_pbr_material("Cockpit_SunVisor", "#BDB6AA", roughness=0.88, metallic=0.0)
    m_seat = make_pbr_material("Cockpit_DoorFabric", "#4B3F38", roughness=0.84, metallic=0.0)

    # 1. Main Wraparound Dashboard Body & Top Pad (spanning x = -0.82..+0.82, y = -1.94..-1.56)
    create_box("Dash_LowerBody", (1.64, 0.38, 0.28), (0.0, -1.75, 0.98), mat=m_dash, bevel_width=0.035, bevel_segments=2)
    create_box("Dash_TopCowl", (1.66, 0.44, 0.08), (0.0, -1.78, 1.15), mat=m_dash_top, bevel_width=0.024, bevel_segments=2)
    create_box("Dash_LowerTray", (0.72, 0.24, 0.05), (0.40, -1.62, 0.86), mat=m_trim, bevel_width=0.012)
    # Passenger grab handle on left (+X)
    create_cylinder("Dash_GrabHandle", 0.018, 0.34, 12, (0.46, -1.55, 1.10), (0, math.pi / 2, 0), mat=m_trim)
    for gx in (0.31, 0.61):
        create_box(f"Dash_GrabMount_{gx}", (0.03, 0.06, 0.04), (gx, -1.57, 1.10), mat=m_rubber)

    # 2. RHD Instrument Cluster Binnacle & Recessed Gauge Face (Driver Right = -X = -0.42!)
    create_box("Cluster_Hood", (0.48, 0.30, 0.16), (-0.42, -1.73, 1.24), mat=m_dash_top, bevel_width=0.032, bevel_segments=2)
    create_box("Cluster_Bezel", (0.42, 0.04, 0.125), (-0.42, -1.60, 1.235), (0.18, 0, 0), mat=m_trim, bevel_width=0.01)
    gauge_face = create_box("Cluster_Dials", (0.38, 0.014, 0.105), (-0.42, -1.585, 1.235), (0.18, 0, 0), mat=m_gauges)
    planar_face_uv(gauge_face)

    # Steering column shroud + turn-signal & wiper stalks
    create_tapered_cylinder("Steering_ColumnShroud", 0.058, 0.046, 0.26, 14, (-0.42, -1.56, 1.16), (math.pi / 2 - 0.38, 0, 0), mat=m_trim)
    create_cylinder("Stalk_Indicator", 0.008, 0.14, 8, (-0.51, -1.50, 1.20), (0, math.pi / 2 - 0.15, 0), mat=m_rubber)
    create_cylinder("Stalk_Wiper", 0.008, 0.13, 8, (-0.33, -1.50, 1.20), (0, math.pi / 2 + 0.15, 0), mat=m_rubber)

    # 3. Center Console: Air Vents, Radio Head-Unit, HVAC Knobs, Tall HiAce Gearstick
    create_box("Center_StackBezel", (0.36, 0.08, 0.32), (0.02, -1.59, 1.04), (0.12, 0, 0), mat=m_trim, bevel_width=0.016)
    for vx in (-0.07, 0.11):
        create_box(f"Vent_Frame_{vx}", (0.13, 0.03, 0.07), (vx, -1.555, 1.13), mat=m_rubber, bevel_width=0.006)
        create_box(f"Vent_Trim_{vx}", (0.11, 0.015, 0.012), (vx, -1.54, 1.13), mat=m_silver)
    create_box("Radio_Face", (0.24, 0.025, 0.08), (0.02, -1.55, 1.03), mat=m_rubber, bevel_width=0.006)
    create_box("Radio_LCD", (0.13, 0.015, 0.036), (0.02, -1.535, 1.035), mat=m_amber_lcd)
    for kx in (-0.07, 0.02, 0.11):
        create_cylinder(f"HVAC_Knob_{kx}", 0.018, 0.025, 12, (kx, -1.545, 0.94), (math.pi / 2, 0, 0), mat=m_silver)
    # Iconic floor-mounted HiAce gear lever with rubber boot & knob
    create_tapered_cylinder("Gear_Boot", 0.075, 0.025, 0.11, 12, (-0.08, -1.42, 0.78), mat=m_rubber)
    create_cylinder("Gear_Shaft", 0.011, 0.30, 10, (-0.08, -1.39, 0.95), (-0.18, 0.08, 0), mat=m_silver)
    create_tapered_cylinder("Gear_Knob", 0.020, 0.026, 0.065, 12, (-0.09, -1.36, 1.10), (-0.18, 0.08, 0), mat=m_dash_top)

    # 4. Sculpted Windshield Frame: Left/Right A-Pillars, Roof Header, Sun Visors & Rearview Mirror
    for side, sx in (("R", -0.80), ("L", 0.80)):
        # A-pillar sweeps back from front dash corner (-1.94, 1.14) to roof header (-1.62, 1.96)
        create_box(f"APillar_Inner_{side}", (0.085, 0.095, 0.88), (sx, -1.78, 1.56), (-0.36, 0, 0), mat=m_pillar, bevel_width=0.018)
        create_box(f"APillar_Seal_{side}", (0.03, 0.04, 0.86), (sx * 0.96, -1.82, 1.56), (-0.36, 0, 0), mat=m_rubber)
        # Side door top cards & armrests visible in peripheral vision
        create_box(f"Door_Card_{side}", (0.09, 0.82, 0.42), (sx * 1.02, -1.36, 0.96), mat=m_dash, bevel_width=0.02)
        create_box(f"Door_Fabric_{side}", (0.03, 0.64, 0.18), (sx * 0.98, -1.36, 0.98), mat=m_seat, bevel_width=0.01)
        create_box(f"Door_Sill_{side}", (0.08, 0.84, 0.055), (sx * 1.01, -1.36, 1.18), mat=m_rubber, bevel_width=0.012)
        # Exterior side-view mirrors mounted just outside the lower A-pillars!
        create_cylinder(f"ExtMirror_Arm_{side}", 0.014, 0.18, 10, (sx * 1.12, -1.86, 1.32), (0, math.pi / 2, 0), mat=m_rubber)
        create_box(f"ExtMirror_Housing_{side}", (0.075, 0.11, 0.24), (sx * 1.22, -1.88, 1.38), mat=m_dash_top, bevel_width=0.018)
        create_box(f"ExtMirror_Glass_{side}", (0.015, 0.09, 0.21), (sx * 1.21, -1.825, 1.38), mat=m_mirror)

    # Roof header + headliner eyebrow + dual sun visors + central rearview mirror
    create_box("Roof_Header", (1.68, 0.36, 0.11), (0.0, -1.50, 1.98), mat=m_pillar, bevel_width=0.022)
    create_box("Windshield_TopGasket", (1.62, 0.05, 0.055), (0.0, -1.66, 1.93), mat=m_rubber)
    create_box("SunVisor_R", (0.50, 0.16, 0.026), (-0.42, -1.56, 1.91), (0.28, 0, 0), mat=m_visor, bevel_width=0.008)
    create_box("SunVisor_L", (0.50, 0.16, 0.026), (0.42, -1.56, 1.91), (0.28, 0, 0), mat=m_visor, bevel_width=0.008)
    create_cylinder("Rearview_Stalk", 0.010, 0.12, 8, (0.0, -1.66, 1.88), (0.4, 0, 0), mat=m_rubber)
    create_box("Rearview_Frame", (0.23, 0.036, 0.072), (0.0, -1.63, 1.82), mat=m_dash_top, bevel_width=0.012)
    create_box("Rearview_Mirror", (0.21, 0.012, 0.058), (0.0, -1.61, 1.82), mat=m_mirror)

    # 5. Lower Cowl Nose & Twin Windshield Wiper Blades visible just outside the glass!
    create_box("Exterior_LowerNose", (1.66, 0.24, 0.12), (0.0, -2.04, 1.11), (0.16, 0, 0), mat=m_paint, bevel_width=0.028)
    create_box("Exterior_WiperCowl", (1.60, 0.14, 0.045), (0.0, -1.96, 1.18), mat=m_rubber, bevel_width=0.01)
    # Twin wiper arms resting cleanly along lower windshield
    create_box("Wiper_Arm_R", (0.52, 0.018, 0.022), (-0.36, -1.95, 1.23), (0, 0.09, 0.06), mat=m_rubber)
    create_box("Wiper_Arm_L", (0.50, 0.018, 0.022), (0.26, -1.95, 1.22), (0, 0.08, 0.05), mat=m_rubber)

    return save_and_export(
        "vehicles/kombi_cockpit_rhd.blend",
        "vehicles/kombi_cockpit_rhd.glb",
    )


def build_harare_arcaded_shops():
    """
    Authentic Harare First Street / Samora Machel / Mbare two-story colonnade verandah
    commercial block (14.5m W x 10.5m D x 8.2m H) resting on a raised concrete pavement plinth.
    """
    reset_scene()
    m_plinth = make_pbr_material("Arcade_SidewalkConcrete", "#9A968D", roughness=0.90)
    m_wall_cream = make_pbr_material("Arcade_StuccoCream", "#E4D3B6", roughness=0.84)
    m_wall_ochre = make_pbr_material("Arcade_StuccoOchre", "#C67D49", roughness=0.82)
    m_col = make_pbr_material("Arcade_PillarStone", "#C9BFA9", roughness=0.86)
    m_trim = make_pbr_material("Arcade_TerracottaTrim", "#9E462C", roughness=0.78)
    m_roof = make_pbr_material("Arcade_RoofIron", "#5B6066", roughness=0.62, metallic=0.45)
    m_frame = make_pbr_material("Arcade_WindowFrame", "#26313E", roughness=0.52, metallic=0.25)
    m_glass = make_pbr_material("Arcade_ShopGlass", "#26465C", roughness=0.08, metallic=0.22)
    m_awning_g = make_pbr_material("Arcade_AwningGreen", "#1F6E4A", roughness=0.76)
    m_awning_a = make_pbr_material("Arcade_AwningAmber", "#D88924", roughness=0.76)
    m_awning_r = make_pbr_material("Arcade_AwningRed", "#B5382B", roughness=0.76)
    m_sign_bg = make_pbr_material("Arcade_SignNavy", "#1A2B44", roughness=0.48)
    m_sign_gold = make_pbr_material("Arcade_SignGold", "#EBB038", roughness=0.36, metallic=0.25)
    m_ac = make_pbr_material("Arcade_ACWhite", "#DCDAD2", roughness=0.68)
    m_dark = make_pbr_material("Arcade_DarkSteel", "#1E2229", roughness=0.58, metallic=0.4)

    # Raised urban pavement plinth
    create_box("Arcade_Plinth", (15.2, 11.4, 0.22), (0, 0, 0.11), mat=m_plinth, bevel_width=0.04)

    # Ground-floor shop volume set back 2.2m from front edge to create true colonnade verandah
    create_box("Arcade_GroundCore", (14.2, 8.2, 3.6), (0, 1.1, 2.02), mat=m_wall_cream, bevel_width=0.04)
    # Upper floor projects out over the verandah!
    create_box("Arcade_UpperFloor", (14.4, 10.4, 3.8), (0, 0.0, 5.72), mat=m_wall_ochre, bevel_width=0.05)
    # Verandah underside ceiling slab & decorative cornice band
    create_box("Arcade_VerandahSlab", (14.6, 10.6, 0.26), (0, 0.0, 3.82), mat=m_col, bevel_width=0.03)
    create_box("Arcade_CorniceBand", (14.7, 10.7, 0.24), (0, 0.0, 7.66), mat=m_trim, bevel_width=0.03)
    # Parapet wall & recessed corrugated roof
    create_box("Arcade_Parapet_F", (14.5, 0.34, 0.72), (0, -5.08, 8.12), mat=m_wall_cream, bevel_width=0.03)
    create_box("Arcade_Parapet_B", (14.5, 0.34, 0.56), (0, 5.08, 8.04), mat=m_wall_cream, bevel_width=0.03)
    create_box("Arcade_Parapet_L", (0.34, 10.4, 0.62), (-7.08, 0, 8.07), mat=m_wall_cream, bevel_width=0.03)
    create_box("Arcade_Parapet_R", (0.34, 10.4, 0.62), (7.08, 0, 8.07), mat=m_wall_cream, bevel_width=0.03)
    create_box("Arcade_RoofSheet", (13.8, 9.7, 0.18), (0, 0.0, 7.78), (0.04, 0, 0), mat=m_roof)

    # 5 Front Colonnade Verandah Pillars with stone bases & capitals
    for px in (-6.6, -3.3, 0.0, 3.3, 6.6):
        create_box(f"Col_Base_{px}", (0.58, 0.58, 0.42), (px, -4.85, 0.43), mat=m_trim, bevel_width=0.03)
        create_box(f"Col_Shaft_{px}", (0.42, 0.42, 3.05), (px, -4.85, 2.16), mat=m_col, bevel_width=0.025)
        create_box(f"Col_Cap_{px}", (0.56, 0.56, 0.22), (px, -4.85, 3.64), mat=m_trim, bevel_width=0.02)

    # 3 Distinct Ground-Floor Harare Shopfronts (protruding glass frames so stucco never z-fights!)
    shops = [
        (-4.5, m_awning_g, m_sign_bg),
        (0.0, m_awning_a, m_trim),
        (4.5, m_awning_r, m_sign_bg),
    ]
    for idx, (sx, awn_mat, fascia_mat) in enumerate(shops):
        # Shop display window proudly mounted on front wall face (-3.06) + glass slightly forward
        create_recessed_window(
            f"ShopWin_{idx}", 2.3, 1.95, (sx - 0.55, -3.08, 1.68), (0, 0, 0),
            m_frame, m_glass, sill_mat=m_col, mullions=2,
        )
        create_box(f"ShopDoorFrame_{idx}", (1.05, 0.16, 2.25), (sx + 1.15, -3.06, 1.34), mat=m_frame)
        create_box(f"ShopDoorGlass_{idx}", (0.86, 0.05, 1.95), (sx + 1.15, -3.12, 1.40), mat=m_glass)
        # Fascia signboard above verandah columns + gold accent strip
        create_box(f"ShopSign_{idx}", (3.7, 0.18, 0.62), (sx, -5.24, 4.10), mat=fascia_mat, bevel_width=0.02)
        create_box(f"ShopSignBar_{idx}", (3.3, 0.04, 0.14), (sx, -5.34, 4.12), mat=m_sign_gold)
        # Sloped corrugated verandah canopy awning
        create_box(f"ShopAwning_{idx}", (3.1, 1.05, 0.08), (sx, -5.62, 3.46), (0.34, 0, 0), mat=awn_mat, bevel_width=0.015)

    # Upper Floor Recessed Windows (proud of wall face so dark tinted glass reads cleanly!) + AC Units + Downpipes
    for wx in (-5.0, -1.7, 1.7, 5.0):
        create_recessed_window(
            f"UpperWin_F_{wx}", 1.85, 1.65, (wx, -5.26, 5.88), (0, 0, 0),
            m_frame, m_glass, sill_mat=m_col, mullions=1,
        )
    for wy in (-2.2, 2.2):
        create_recessed_window(
            f"UpperWin_L_{wy}", 1.65, 1.50, (-7.26, wy, 5.88), (0, 0, math.pi / 2),
            m_frame, m_glass, sill_mat=m_col, mullions=1,
        )
        create_recessed_window(
            f"UpperWin_R_{wy}", 1.65, 1.50, (7.26, wy, 5.88), (0, 0, -math.pi / 2),
            m_frame, m_glass, sill_mat=m_col, mullions=1,
        )
    create_ac_unit("Arcade_AC_1", (-3.35, -5.36, 5.10), (0, 0, 0), m_ac, m_dark)
    create_ac_unit("Arcade_AC_2", (3.35, -5.36, 5.10), (0, 0, 0), m_ac, m_dark)
    create_drainpipe("Arcade_Pipe_L", -7.24, -4.95, 0.22, 7.60, m_dark)
    create_drainpipe("Arcade_Pipe_R", 7.24, -4.95, 0.22, 7.60, m_dark)

    return save_and_export(
        "buildings/bldg_harare_arcaded_shops.blend",
        "buildings/bldg_harare_arcaded_shops.glb",
    )


def build_highveld_compound():
    """
    Authentic Zimbabwean suburban / high-density residential compound (15.5m x 13.5m):
    Precast sectional concrete durawall perimeter, steel sliding driveway gate, paved apron,
    stoep verandah house with hipped corrugated IBR roof, solar geyser & 2500L water tank.
    """
    reset_scene()
    m_yard = make_pbr_material("Comp_CourtyardEarth", "#A78B6A", roughness=0.94)
    m_drive = make_pbr_material("Comp_ConcreteDrive", "#8D8B84", roughness=0.88)
    m_durawall = make_pbr_material("Comp_PrecastDurawall", "#ABA69B", roughness=0.90)
    m_pier = make_pbr_material("Comp_BrickPier", "#9E4E34", roughness=0.84)
    m_gate = make_pbr_material("Comp_SteelGate", "#1F4B38", roughness=0.48, metallic=0.52)
    m_house = make_pbr_material("Comp_StuccoWarm", "#E5D6BD", roughness=0.84)
    m_plinth = make_pbr_material("Comp_StoepRed", "#8D3E29", roughness=0.74)
    m_roof = make_pbr_material("Comp_IBRGreen", "#2E5E49", roughness=0.52, metallic=0.38)
    m_fascia = make_pbr_material("Comp_FasciaWhite", "#EDEAE2", roughness=0.72)
    m_frame = make_pbr_material("Comp_SteelFrame", "#2B323A", roughness=0.50, metallic=0.30)
    m_glass = make_pbr_material("Comp_Glass", "#29485C", roughness=0.08, metallic=0.20)
    m_tank = make_pbr_material("Comp_WaterTankBlue", "#1D5E9A", roughness=0.42)
    m_solar = make_pbr_material("Comp_SolarPanel", "#15253D", roughness=0.18, metallic=0.55)
    m_steel = make_pbr_material("Comp_StandSteel", "#282C33", roughness=0.52, metallic=0.65)

    # 1. Ground Courtyard Pad & Concrete Driveway Strip
    create_box("Comp_LotPad", (15.4, 13.4, 0.14), (0, 0, 0.07), mat=m_yard)
    create_box("Comp_Driveway", (3.6, 5.4, 0.06), (3.8, -3.7, 0.16), mat=m_drive)

    # 2. Iconic Zimbabwean Precast Concrete Durawall Perimeter (height 2.05m with posts & panels)
    wall_h = 2.05
    # Back, Left, Right walls
    create_box("Wall_Back", (15.2, 0.18, wall_h), (0, 6.55, 0.14 + wall_h * 0.5), mat=m_durawall)
    create_box("Wall_Left", (0.18, 13.1, wall_h), (-7.55, 0, 0.14 + wall_h * 0.5), mat=m_durawall)
    create_box("Wall_Right", (0.18, 13.1, wall_h), (7.55, 0, 0.14 + wall_h * 0.5), mat=m_durawall)
    # Front wall split around the 3.4m sliding driveway gate on the right side (x = +3.8)
    create_box("Wall_FrontL", (9.4, 0.22, wall_h), (-2.85, -6.55, 0.14 + wall_h * 0.5), mat=m_durawall)
    create_box("Wall_FrontR", (1.9, 0.22, wall_h), (6.65, -6.55, 0.14 + wall_h * 0.5), mat=m_durawall)
    # Concrete precast vertical posts every ~2.5m along front & sides
    for px in (-7.55, -5.0, -2.5, 0.0):
        create_box(f"Post_F_{px}", (0.28, 0.30, wall_h + 0.12), (px, -6.55, 0.14 + (wall_h + 0.12) * 0.5), mat=m_pier)
    for py in (-4.0, -1.0, 2.0, 5.0):
        create_box(f"Post_L_{py}", (0.26, 0.26, wall_h + 0.08), (-7.55, py, 0.14 + (wall_h + 0.08) * 0.5), mat=m_durawall)
        create_box(f"Post_R_{py}", (0.26, 0.26, wall_h + 0.08), (7.55, py, 0.14 + (wall_h + 0.08) * 0.5), mat=m_durawall)

    # Brick Gate Piers + Ribbed Green Steel Sliding Gate
    for gx in (1.95, 5.65):
        create_box(f"GatePier_{gx}", (0.48, 0.48, 2.38), (gx, -6.55, 0.14 + 1.19), mat=m_pier, bevel_width=0.03)
        create_box(f"GateCap_{gx}", (0.58, 0.58, 0.12), (gx, -6.55, 0.14 + 2.42), mat=m_fascia, bevel_width=0.02)
    create_box("Driveway_Gate", (3.35, 0.09, 1.92), (3.8, -6.50, 0.14 + 0.98), mat=m_gate, bevel_width=0.015)
    create_box("Gate_TopBar", (3.40, 0.12, 0.08), (3.8, -6.50, 0.14 + 1.94), mat=m_steel)

    # 3. Main Harare House with Red-Polish Stoep Verandah & Hipped Corrugated Roof
    create_box("House_Plinth", (10.4, 7.6, 0.34), (-1.1, 1.4, 0.31), mat=m_plinth, bevel_width=0.03)
    create_box("House_Body", (10.0, 6.2, 3.05), (-1.1, 2.0, 1.98), mat=m_house, bevel_width=0.04)
    # Front shaded verandah columns (x = -5.6, -2.6, 0.4, 3.4)
    for vx in (-5.7, -2.7, 0.3, 3.5):
        create_box(f"Stoep_Col_{vx}", (0.24, 0.24, 2.95), (vx, -2.15, 1.92), mat=m_fascia, bevel_width=0.02)

    # Pitched/Hipped IBR Roof built cleanly via tapered bevelled pyramid prism
    roof_mesh = bpy.data.meshes.new("House_HipRoof_mesh")
    bm = bmesh.new()
    rx, ry = 5.65, 4.35
    rx_t, ry_t = 3.20, 0.65
    z0, z1 = 3.50, 5.15
    cx, cy = -1.1, 1.35
    b0 = bm.verts.new((cx - rx, cy - ry, z0))
    b1 = bm.verts.new((cx + rx, cy - ry, z0))
    b2 = bm.verts.new((cx + rx, cy + ry, z0))
    b3 = bm.verts.new((cx - rx, cy + ry, z0))
    t0 = bm.verts.new((cx - rx_t, cy - ry_t, z1))
    t1 = bm.verts.new((cx + rx_t, cy - ry_t, z1))
    t2 = bm.verts.new((cx + rx_t, cy + ry_t, z1))
    t3 = bm.verts.new((cx - rx_t, cy + ry_t, z1))
    bm.faces.new((b3, b2, b1, b0))
    bm.faces.new((t0, t1, t2, t3))
    bm.faces.new((b0, b1, t1, t0))
    bm.faces.new((b1, b2, t2, t1))
    bm.faces.new((b2, b3, t3, t2))
    bm.faces.new((b3, b0, t0, t3))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(roof_mesh)
    bm.free()
    roof_obj = bpy.data.objects.new("House_HipRoof", roof_mesh)
    bpy.context.collection.objects.link(roof_obj)
    assign_material(roof_obj, m_roof)
    box_uv_project(roof_obj, scale=0.35)
    create_box("House_Fascia", (11.2, 8.6, 0.22), (-1.1, 1.35, 3.46), mat=m_fascia, bevel_width=0.02)

    # Recessed steel-framed windows proudly mounted on wall face (-1.18) + front door
    create_recessed_window("House_Win1", 1.75, 1.30, (-4.1, -1.18, 2.05), (0, 0, 0), m_frame, m_glass, sill_mat=m_plinth, mullions=2)
    create_recessed_window("House_Win2", 1.75, 1.30, (1.8, -1.18, 2.05), (0, 0, 0), m_frame, m_glass, sill_mat=m_plinth, mullions=2)
    create_recessed_window("House_WinSide", 1.55, 1.25, (3.98, 2.1, 2.05), (0, 0, -math.pi / 2), m_frame, m_glass, sill_mat=m_plinth, mullions=1)
    create_box("House_Door", (1.02, 0.14, 2.15), (-1.1, -1.14, 1.55), mat=m_pier, bevel_width=0.02)

    # Roof Solar Geyser Panel & Cylinder + 2500L Blue JoJo Water Tank on Steel Stand!
    create_box("Solar_Panel", (1.65, 1.10, 0.08), (1.1, -0.35, 4.72), (0.36, 0, 0), mat=m_solar, bevel_width=0.015)
    create_cylinder("Solar_Tank", 0.22, 1.55, 14, (1.1, 0.30, 5.08), (0, math.pi / 2, 0), mat=m_fascia)
    # Backyard elevated 2500L water tank
    for lx in (5.0, 6.2):
        for ly in (3.8, 5.0):
            create_box(f"TankLeg_{lx}_{ly}", (0.09, 0.09, 2.35), (lx, ly, 0.14 + 1.175), mat=m_steel)
    create_box("Tank_Platform", (1.45, 1.45, 0.10), (5.6, 4.4, 2.54), mat=m_steel)
    create_cylinder("Water_Tank_Body", 0.68, 1.65, 18, (5.6, 4.4, 3.42), mat=m_tank)

    return save_and_export(
        "buildings/bldg_highveld_compound.blend",
        "buildings/bldg_highveld_compound.glb",
    )


def setup_studio_eevee(out_path, cam_loc, cam_target, lens=42.0):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys() else "BLENDER_EEVEE"
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = out_path
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"

    # Warm Highveld studio sky world
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.72, 0.78, 0.86, 1.0)
        bg.inputs["Strength"].default_value = 0.75

    # Studio ground plane
    m_floor = make_pbr_material("Studio_Floor", "#4E535A", roughness=0.88)
    create_box("Studio_Ground", (90, 90, 0.2), (0, 0, -0.1), mat=m_floor)

    # Key Sun + Rim/Fill Area Lights
    sun_d = bpy.data.lights.new("KeySun", type="SUN")
    sun_d.energy = 3.8
    sun_d.color = (1.0, 0.94, 0.84)
    sun_o = bpy.data.objects.new("KeySun", sun_d)
    sun_o.rotation_euler = Euler((math.radians(48), math.radians(15), math.radians(-38)), "XYZ")
    bpy.context.collection.objects.link(sun_o)

    fill_d = bpy.data.lights.new("FillLight", type="AREA")
    fill_d.energy = 850.0
    fill_d.size = 8.0
    fill_d.color = (0.78, 0.88, 1.0)
    fill_o = bpy.data.objects.new("FillLight", fill_d)
    fill_o.location = (-10, -10, 8)
    fill_o.rotation_euler = Euler((math.radians(55), 0, math.radians(-45)), "XYZ")
    bpy.context.collection.objects.link(fill_o)

    # Camera pointed cleanly at target
    cam_d = bpy.data.cameras.new("StudioCam")
    cam_d.lens = lens
    cam_d.clip_end = 400.0
    cam_o = bpy.data.objects.new("StudioCam", cam_d)
    cam_o.location = Vector(cam_loc)
    direction = Vector(cam_target) - Vector(cam_loc)
    cam_o.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_o)
    scene.camera = cam_o


def import_glb_at(rel_path, location=(0, 0, 0), rot_z=0.0):
    full = os.path.join(MODEL_ROOT, rel_path)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=full)
    added = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in added if o.parent is None]
    for r in roots:
        r.location = Vector(location)
        r.rotation_euler = Euler((r.rotation_euler.x, r.rotation_euler.y, r.rotation_euler.z + rot_z), "XYZ")
    return roots


def render_studio_qa_sheets():
    qa_dir = os.path.join(PROJECT_ROOT, "docs", "reports", "screenshots", "ke-beta3", "blender")
    ensure_dirs(qa_dir)

    # Sheet 1: All 3 Hero Kombis (H100, H200, Quantum) + Open RHD Cockpit Showcase (well-framed!)
    reset_scene()
    import_glb_at("vehicles/hiace_old_h100.glb", (-4.6, 0.0, 0.0), rot_z=math.radians(26))
    import_glb_at("vehicles/hiace_standard_h200.glb", (-1.1, 0.0, 0.0), rot_z=math.radians(20))
    import_glb_at("vehicles/hiace_newer_quantum.glb", (2.4, 0.0, 0.0), rot_z=math.radians(14))
    import_glb_at("vehicles/kombi_cockpit_rhd.glb", (5.4, 0.0, 0.0), rot_z=math.radians(195))
    out1 = os.path.join(qa_dir, "qa_hero_kombis_and_cockpit.png")
    setup_studio_eevee(out1, cam_loc=(0.4, -15.5, 4.2), cam_target=(0.4, 0.0, 1.1), lens=42.0)
    bpy.context.scene.eevee.taa_render_samples = 24
    bpy.ops.render.render(write_still=True)

    # Sheet 2: Close-up Driver's-Eye View inside the new RHD Cockpit!
    reset_scene()
    import_glb_at("vehicles/kombi_cockpit_rhd.glb", (0.0, 0.0, 0.0), rot_z=0.0)
    out2 = os.path.join(qa_dir, "qa_cockpit_rhd_interior.png")
    setup_studio_eevee(out2, cam_loc=(-0.36, -0.78, 1.56), cam_target=(-0.18, -2.50, 1.24), lens=24.0)
    bpy.context.scene.eevee.taa_render_samples = 24
    bpy.ops.render.render(write_still=True)

    # Sheet 3: New Harare Arcaded Shops + Highveld Precast-Wall Compound + Upgraded Commuters
    reset_scene()
    import_glb_at("buildings/bldg_harare_arcaded_shops.glb", (-9.6, 1.5, 0.0), rot_z=math.radians(12))
    import_glb_at("buildings/bldg_highveld_compound.glb", (9.6, 1.5, 0.0), rot_z=math.radians(-12))
    import_glb_at("characters/char_commuter_rigged.glb", (-1.4, -7.2, 0.0), rot_z=math.radians(15))
    import_glb_at("characters/char_commuter_rigged.glb", (0.0, -7.4, 0.0), rot_z=math.radians(-18))
    import_glb_at("characters/char_commuter_rigged.glb", (1.4, -7.2, 0.0), rot_z=math.radians(170))
    out3 = os.path.join(qa_dir, "qa_architecture_and_commuters.png")
    setup_studio_eevee(out3, cam_loc=(0.0, -29.0, 10.5), cam_target=(0.0, 0.5, 3.2), lens=38.0)
    bpy.context.scene.eevee.taa_render_samples = 24
    bpy.ops.render.render(write_still=True)

    print(f"[KE-BETA3_QA] Rendered 3 studio sheets to {qa_dir}")


if __name__ == "__main__":
    stats = {}
    stats["kombi_cockpit_rhd"] = build_kombi_cockpit_rhd()
    stats["bldg_harare_arcaded_shops"] = build_harare_arcaded_shops()
    stats["bldg_highveld_compound"] = build_highveld_compound()
    stats["char_commuter_rigged"] = build_rigged_commuter()

    manifest_path = os.path.join(PROJECT_ROOT, "public", "assets", "asset_manifest.json")
    manifest = {}
    if os.path.exists(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as f:
            manifest = json.load(f)
    manifest.update(stats)
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    render_studio_qa_sheets()
    print("[KE-BETA3] All new Blender 4.5 assets & studio QA sheets generated cleanly!")
