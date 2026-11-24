"""
Hand-authored deterministic PBR material & Zimbabwean signage PNG generator.
Uses Blender's built-in Python + numpy + bpy.data.images (zero external AI generators,
zero external dependencies) to author crisp brick, plaster, corrugated iron, asphalt,
paver, red earth, awning, shopfront sign, rank gantry, billboard, and number plate textures.
"""
import os
import math
import numpy as np
import bpy

PROJECT_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "..", "..")
)
TEX_ROOT = os.path.join(PROJECT_ROOT, "public", "assets", "textures")


def save_rgba_png(rel_path, arr_uint8):
    """Saves an (H, W, 4) uint8 numpy array (top-to-bottom) as an sRGB PNG via Blender."""
    out_path = os.path.join(TEX_ROOT, rel_path)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    h, w, _ = arr_uint8.shape
    # Blender image buffers are bottom-to-top float32 RGBA
    flipped = np.flipud(arr_uint8).astype(np.float32) / 255.0
    img = bpy.data.images.new(name=os.path.basename(rel_path), width=w, height=h, alpha=True)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(flipped.ravel())
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    print(f"[TEXTURE] {rel_path} ({w}x{h})")


def parse_hex(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.float32)


def make_noise(h, w, seed=1):
    rng = np.random.default_rng(seed)
    return rng.random((h, w), dtype=np.float32)


def smooth_noise(h, w, cell=16, seed=1):
    rng = np.random.default_rng(seed)
    gh = max(2, h // cell + 2)
    gw = max(2, w // cell + 2)
    grid = rng.random((gh, gw), dtype=np.float32)
    ys = np.linspace(0, gh - 2, h, dtype=np.float32)
    xs = np.linspace(0, gw - 2, w, dtype=np.float32)
    yi = ys.astype(np.int32)
    xi = xs.astype(np.int32)
    yf = (ys - yi)[:, None]
    xf = (xs - xi)[None, :]
    # Smoothstep
    yf = yf * yf * (3 - 2 * yf)
    xf = xf * xf * (3 - 2 * xf)
    c00 = grid[yi[:, None], xi[None, :]]
    c10 = grid[yi[:, None], xi[None, :] + 1]
    c01 = grid[yi[:, None] + 1, xi[None, :]]
    c11 = grid[yi[:, None] + 1, xi[None, :] + 1]
    top = c00 * (1 - xf) + c10 * xf
    bot = c01 * (1 - xf) + c11 * xf
    return top * (1 - yf) + bot * yf


# Crisp 5x7 uppercase bitmap font for authentic painted Harare shopfronts & road signs
FONT_5X7 = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
    "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def draw_text(img, text, cx, cy, scale, color_rgb):
    text = text.upper()
    char_w = 6 * scale
    total_w = len(text) * char_w - scale
    start_x = int(cx - total_w // 2)
    start_y = int(cy - (7 * scale) // 2)
    h, w, _ = img.shape

    for idx, ch in enumerate(text):
        glyph = FONT_5X7.get(ch, FONT_5X7[" "])
        gx = start_x + idx * char_w
        for row_i, row in enumerate(glyph):
            for col_i, bit in enumerate(row):
                if bit == "1":
                    y0 = max(0, start_y + row_i * scale)
                    y1 = min(h, y0 + scale)
                    x0 = max(0, gx + col_i * scale)
                    x1 = min(w, x0 + scale)
                    img[y0:y1, x0:x1, :3] = color_rgb


def generate_harare_brick():
    h, w = 512, 512
    img = np.zeros((h, w, 4), dtype=np.uint8)
    bump = np.zeros((h, w, 4), dtype=np.uint8)
    brick_h = 32
    brick_w = 64
    mortar = 3

    fine = make_noise(h, w, seed=11) * 18.0 - 9.0
    macro = smooth_noise(h, w, cell=32, seed=12) * 24.0 - 12.0
    rng = np.random.default_rng(13)

    mortar_col = parse_hex("#C9B99F")
    base_brick = parse_hex("#B85035")

    img[:, :, :3] = np.clip(mortar_col + fine[:, :, None] * 0.5, 0, 255).astype(np.uint8)
    img[:, :, 3] = 255
    bump[:, :, :3] = 70
    bump[:, :, 3] = 255

    rows = h // brick_h
    cols = w // brick_w + 1
    for r in range(rows):
        y0 = r * brick_h + mortar
        y1 = (r + 1) * brick_h - mortar // 2
        x_shift = (brick_w // 2) if (r % 2 == 1) else 0
        for c in range(-1, cols + 1):
            x0 = c * brick_w + x_shift + mortar
            x1 = (c + 1) * brick_w + x_shift - mortar // 2
            cx0, cx1 = max(0, x0), min(w, x1)
            if cx1 <= cx0:
                continue
            tone = rng.uniform(-22, 20)
            warmth = rng.uniform(-10, 12)
            col = base_brick + np.array([tone + warmth, tone * 0.7, tone * 0.5])
            patch = col[None, None, :] + fine[y0:y1, cx0:cx1, None] + macro[y0:y1, cx0:cx1, None] * 0.6
            img[y0:y1, cx0:cx1, :3] = np.clip(patch, 0, 255).astype(np.uint8)
            bump[y0:y1, cx0:cx1, :3] = np.clip(215 + fine[y0:y1, cx0:cx1, None] * 2, 160, 255).astype(np.uint8)

    save_rgba_png("buildings/harare_brick_albedo.png", img)
    save_rgba_png("buildings/harare_brick_bump.png", bump)


def generate_plaster(rel_path, hex_col, seed):
    h, w = 512, 512
    base = parse_hex(hex_col)
    n1 = smooth_noise(h, w, cell=32, seed=seed) * 22.0 - 11.0
    n2 = smooth_noise(h, w, cell=8, seed=seed + 1) * 12.0 - 6.0
    fine = make_noise(h, w, seed=seed + 2) * 8.0 - 4.0
    # Subtle warm weathering gradient towards base
    grad = np.linspace(6.0, -14.0, h, dtype=np.float32)[:, None]
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rgb = base[None, None, :] + (n1 + n2 + fine + grad)[:, :, None]
    arr[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    arr[:, :, 3] = 255
    save_rgba_png(rel_path, arr)


def generate_corrugated(rel_path, bump_rel_path, hex_col, seed):
    h, w = 512, 512
    base = parse_hex(hex_col)
    xs = np.linspace(0, 28 * math.pi, w, dtype=np.float32)
    wave = np.sin(xs)[None, :]
    noise = smooth_noise(h, w, cell=24, seed=seed) * 18.0 - 9.0
    fine = make_noise(h, w, seed=seed + 1) * 8.0 - 4.0
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    rgb = base[None, None, :] + (wave * 24.0 + noise + fine)[:, :, None]
    # Horizontal sheet overlap seams
    for seam_y in [128, 256, 384]:
        rgb[seam_y - 2 : seam_y + 2, :, :] -= 28.0
    arr[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    arr[:, :, 3] = 255
    save_rgba_png(rel_path, arr)

    if bump_rel_path:
        bump = np.zeros((h, w, 4), dtype=np.uint8)
        bval = np.clip(128.0 + wave * 105.0 + fine * 2.0, 0, 255).astype(np.uint8)
        bump[:, :, 0] = bval
        bump[:, :, 1] = bval
        bump[:, :, 2] = bval
        bump[:, :, 3] = 255
        save_rgba_png(bump_rel_path, bump)


def generate_striped_awning():
    h, w = 512, 512
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    green = parse_hex("#2D6A4F")
    ivory = parse_hex("#F4ECDA")
    fine = make_noise(h, w, seed=41) * 8.0 - 4.0
    stripe_w = 64
    for x in range(w):
        col = green if ((x // stripe_w) % 2 == 0) else ivory
        arr[:, x, :3] = np.clip(col[None, :] + fine[:, x : x + 1], 0, 255).astype(np.uint8)
    arr[:, :, 3] = 255
    save_rgba_png("buildings/awning_striped_albedo.png", arr)


def generate_asphalt():
    h, w = 512, 512
    base = parse_hex("#353B46")
    n1 = smooth_noise(h, w, cell=32, seed=51) * 14.0 - 7.0
    n2 = smooth_noise(h, w, cell=6, seed=52) * 12.0 - 6.0
    speck = make_noise(h, w, seed=53) * 26.0 - 13.0
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[:, :, :3] = np.clip(base[None, None, :] + (n1 + n2 + speck)[:, :, None], 0, 255).astype(np.uint8)
    arr[:, :, 3] = 255
    save_rgba_png("environment/harare_asphalt_albedo.png", arr)


def generate_pavers(rel_path, base_hex, grout_hex, tile_px, seed):
    h, w = 512, 512
    base = parse_hex(base_hex)
    grout = parse_hex(grout_hex)
    fine = make_noise(h, w, seed=seed) * 10.0 - 5.0
    macro = smooth_noise(h, w, cell=28, seed=seed + 1) * 14.0 - 7.0
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[:, :, :3] = np.clip(base[None, None, :] + (fine + macro)[:, :, None], 0, 255).astype(np.uint8)
    for y in range(0, h, tile_px):
        arr[y : min(h, y + 3), :, :3] = grout.astype(np.uint8)
    for x in range(0, w, tile_px):
        arr[:, x : min(w, x + 3), :3] = grout.astype(np.uint8)
    arr[:, :, 3] = 255
    save_rgba_png(rel_path, arr)


def generate_red_earth():
    h, w = 512, 512
    base = parse_hex("#A55B3E")
    n1 = smooth_noise(h, w, cell=24, seed=61) * 26.0 - 13.0
    n2 = smooth_noise(h, w, cell=6, seed=62) * 16.0 - 8.0
    speck = make_noise(h, w, seed=63) * 18.0 - 9.0
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[:, :, :3] = np.clip(base[None, None, :] + (n1 + n2 + speck)[:, :, None], 0, 255).astype(np.uint8)
    arr[:, :, 3] = 255
    save_rgba_png("environment/market_earth_albedo.png", arr)


def generate_sign(rel_path, w, h, bg_hex, border_hex, title, title_hex, subtitle=None, sub_hex="#E8D8B9"):
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    bg = parse_hex(bg_hex)
    border = parse_hex(border_hex)
    arr[:, :, :3] = bg.astype(np.uint8)
    arr[:, :, 3] = 255
    # Crisp painted border frame
    bw = max(6, h // 16)
    arr[:bw, :, :3] = border.astype(np.uint8)
    arr[-bw:, :, :3] = border.astype(np.uint8)
    arr[:, :bw, :3] = border.astype(np.uint8)
    arr[:, -bw:, :3] = border.astype(np.uint8)

    # Subtle weathered paint grain
    grain = (make_noise(h, w, seed=abs(hash(rel_path)) % 1000) * 8.0 - 4.0)[:, :, None]
    arr[:, :, :3] = np.clip(arr[:, :, :3].astype(np.float32) + grain, 0, 255).astype(np.uint8)

    if subtitle:
        t_scale = max(2, min(7, int((w - bw * 4) / max(1, len(title) * 6))))
        s_scale = max(2, min(4, int((w - bw * 4) / max(1, len(subtitle) * 6))))
        draw_text(arr, title, w // 2, int(h * 0.37), t_scale, parse_hex(title_hex).astype(np.uint8))
        draw_text(arr, subtitle, w // 2, int(h * 0.72), s_scale, parse_hex(sub_hex).astype(np.uint8))
    else:
        t_scale = max(2, min(9, int((w - bw * 4) / max(1, len(title) * 6))))
        draw_text(arr, title, w // 2, h // 2, t_scale, parse_hex(title_hex).astype(np.uint8))

    save_rgba_png(rel_path, arr)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    generate_harare_brick()
    generate_plaster("buildings/harare_plaster_albedo.png", "#E4D3B5", seed=21)
    generate_plaster("buildings/harare_ochre_plaster_albedo.png", "#DFB87A", seed=25)
    generate_corrugated(
        "buildings/corrugated_terracotta_albedo.png",
        "buildings/corrugated_bump.png",
        "#B44931",
        seed=31,
    )
    generate_corrugated("buildings/corrugated_zinc_albedo.png", None, "#9BA4AE", seed=35)
    generate_corrugated("buildings/corrugated_green_albedo.png", None, "#2A634A", seed=38)
    generate_striped_awning()

    generate_asphalt()
    generate_pavers("environment/sidewalk_pavers_albedo.png", "#DDD0B6", "#9D917A", 64, seed=55)
    generate_pavers("environment/rank_plaza_albedo.png", "#E6D9C0", "#A8987D", 48, seed=58)
    generate_red_earth()

    # Authentic Harare Signage & Vehicle Boards
    generate_sign(
        "signage/sign_zambezi_house.png",
        512, 128, "#132036", "#D98A2B",
        "ZAMBEZI HOUSE", "#F9F5EB", "HARARE CBD", "#D98A2B",
    )
    generate_sign(
        "signage/sign_chinhoyi_hardware.png",
        512, 128, "#8F3420", "#E8D8B9",
        "CHINHOYI HARDWARE", "#F9F5EB", "SPARES & TYRES", "#F2C14E",
    )
    generate_sign(
        "signage/sign_sunrise_bakery.png",
        512, 128, "#24573F", "#D98A2B",
        "SUNRISE BAKERY", "#F9F5EB", "FRESH BREAD & TEA", "#F2C14E",
    )
    generate_sign(
        "signage/sign_airtime_kiosk.png",
        512, 128, "#163B6B", "#48A87B",
        "MOBILE MONEY", "#F9F5EB", "AIRTIME & CASH", "#F2C14E",
    )
    generate_sign(
        "signage/sign_rank_bays.png",
        1024, 192, "#132036", "#D98A2B",
        "HARARE CENTRAL KOMBI RANK", "#F9F5EB",
        "BAY 1: MBARE  |  BAY 2: GLEN VIEW  |  BAY 3: AVONDALE", "#F2C14E",
    )
    generate_sign(
        "signage/sign_rank_office.png",
        512, 128, "#132036", "#D98A2B",
        "RANK OFFICE", "#F9F5EB", "DISPATCH & FEES", "#D98A2B",
    )
    generate_sign(
        "signage/billboard_harare.png",
        1024, 512, "#132036", "#D98A2B",
        "KOMBI EMPIRE", "#F2B84B",
        "HARARE COMMUTER EXPRESS", "#F9F5EB",
    )
    generate_sign(
        "signage/road_sign_mbare.png",
        512, 192, "#24573F", "#F9F5EB",
        "MBARE - CBD", "#F9F5EB", "KOMBI RANK AHEAD", "#F2C14E",
    )
    generate_sign(
        "vehicles/kombi_plate_aek.png",
        512, 128, "#F2C14E", "#132036",
        "AEK 4821", "#111622",
    )
    generate_sign(
        "vehicles/kombi_dest_mbare.png",
        512, 128, "#132036", "#D98A2B",
        "MBARE - CBD", "#F9F5EB",
    )
    print("[TEXTURE_PIPELINE] Complete.")


if __name__ == "__main__":
    main()
