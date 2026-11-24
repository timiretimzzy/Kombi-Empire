"""
Master Blender 4.2 LTS Asset Pipeline Runner for Kombi Empire (KE-D0-VR + KE-D1).
Runs texture authoring + all editable .blend and runtime .glb exports cleanly
and writes public/assets/asset_manifest.json with exact polygon, material, and size metrics.
"""
import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import generate_textures
import build_kombis_modular
import build_rank
import build_buildings
import build_props
import build_rank_and_structures
import build_character
from common_utils import PROJECT_ROOT


def main():
    print("=== [1/6] Generating authored PNG textures & Harare signage ===")
    generate_textures.main()

    manifest = {}
    print("=== [2/6] Building 3 Distinct HiAce Generations + 7 Modular 3D Components ===")
    manifest.update(build_kombis_modular.build_all_kombis_and_components())

    print("=== [3/6] Building Harare Central Rank (Levels 1, 2, 3) & Buildable Structures ===")
    manifest["harare_central_rank_lvl2"] = build_rank.build_harare_central_rank()
    manifest.update(build_rank_and_structures.build_all_ke_d1_structures())

    print("=== [4/6] Building 3 Distinct Harare Commercial Buildings ===")
    manifest.update(build_buildings.build_all_buildings())

    print("=== [5/6] Building Supporting Environmental Props ===")
    prop_stats = build_props.build_all_props()
    # Keep refined natural Jacaranda built in step 3 instead of overwriting it!
    prop_stats.pop("prop_jacaranda_tree", None)
    manifest.update(prop_stats)
    # Re-export refined Jacaranda cleanly last so it stays authoritative
    manifest["prop_jacaranda_tree"] = build_rank_and_structures.build_refined_jacaranda_tree()

    print("=== [6/6] Building Rigged & Animated 3D Commuter Character ===")
    manifest["char_commuter_rigged"] = build_character.build_rigged_commuter()

    manifest_path = os.path.join(PROJECT_ROOT, "public", "assets", "asset_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"=== PIPELINE COMPLETE! {len(manifest)} GLB assets written to {manifest_path} ===")


if __name__ == "__main__":
    main()
