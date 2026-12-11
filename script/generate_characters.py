"""Build, rig, animate, export and verify the player + zombie.
Run:  blender -b THE_LAST_BLOCK_MASTER.blend --python generate_characters.py [-- player|zombie]
(entry point to be called later from generate_all.py). Each character is isolated in try/except."""
import importlib
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import config, materials, geometry_helpers, build_characters, rig_characters, animate_characters, export_glb
for _m in (config, materials, geometry_helpers, build_characters, rig_characters, animate_characters, export_glb):
    importlib.reload(_m)
from config import MODELS_DIR, DOCS_DIR, CHARACTER_CLIPS
from geometry_helpers import ensure_collection, clear_collection


def build_character(kind):
    coll = ensure_collection("THE_LAST_BLOCK", "CHARACTERS", kind.upper())
    clear_collection(coll)
    body, parts = build_characters.build_character_mesh(kind, coll)
    arm = rig_characters.create_armature(kind, coll)
    rig_characters.bind(body, arm, parts)
    clips = animate_characters.animate(kind, arm)
    zs = [v.co.z for v in body.data.vertices]
    height = max(zs) - min(zs)
    path = os.path.join(MODELS_DIR, f"{kind}.glb")
    export_glb.export_objects([arm, body], path)
    ok, found = export_glb.verify_clips(path, CHARACTER_CLIPS[kind])
    return dict(kind=kind, ok=ok and abs(height - 1.8) < 0.1, height=round(height, 3),
                verts=len(body.data.vertices), size_kb=round(os.path.getsize(path) / 1024, 1), clips=found, baked=clips)


def main(only=None):
    results = []
    for kind in ("player", "zombie"):
        if only and kind != only:
            continue
        print(f"[generate] {kind} ...")
        try:
            results.append(build_character(kind))
        except Exception:
            traceback.print_exc()
            results.append(dict(kind=kind, ok=False, error=traceback.format_exc().splitlines()[-1]))
    animate_characters.write_animation_reference(os.path.join(DOCS_DIR, "ANIMATION_REFERENCE.md"))
    print("\n===== CHARACTER REPORT =====")
    for r in results:
        print(("OK   " if r["ok"] else "FAIL ") + str(r))
    return results


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    main(argv[0] if argv else None)
