"""
Master Blender 4.5 Asset Pipeline Runner for Kombi Empire (KE-D0-VR Gate A).
Runs texture authoring + all editable .blend and runtime .glb exports cleanly
and writes a machine-readable JSON manifest of exact polygon counts, material counts,
and GLB file sizes for docs/11_VISUAL_ASSET_SPECIFICATION.md & KE-D0-VR_SESSION_REPORT.md.
"""
import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import generate_textures
import build_kombi
import build_rank
import build_buildings
import build_props
import build_character
from common_utils import PROJECT_ROOT


def main():
    print("=== [1/6] Generating authored PNG textures & Harare signage ===")
    generate_textures.main()

    manifest = {}
    print("=== [2/6] Building Hero Asset: Toyota HiAce Kombi ===")
    manifest["kombi_hiace"] = build_kombi.build_hiace_kombi()

    print("=== [3/6] Building Landmark Asset: Harare Central Commuter Rank ===")
    manifest["harare_central_rank"] = build_rank.build_harare_central_rank()

    print("=== [4/6] Building 3 Distinct Harare Commercial Buildings ===")
    manifest.update(build_buildings.build_all_buildings())

    print("=== [5/6] Building 7 Environmental Props ===")
    manifest.update(build_props.build_all_props())

    print("=== [6/6] Building Rigged & Animated 3D Commuter Character ===")
    manifest["char_commuter_rigged"] = build_character.build_rigged_commuter()

    manifest_path = os.path.join(PROJECT_ROOT, "public", "assets", "asset_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"=== PIPELINE COMPLETE! Manifest written to {manifest_path} ===")


if __name__ == "__main__":
    main()
