"""Master Blender pipeline entry point: generates all 18 GLBs into public/models/.

Run headless:
  blender -b --python script/generate_all.py
Or open this file in Blender's Scripting tab and click Run Script.
"""
import importlib
import os
import sys

def _script_dir():
    try:
        p = os.path.abspath(__file__)
        if os.path.isfile(p):
            return os.path.dirname(p)
    except NameError:
        pass
    try:
        import bpy
        txt = getattr(getattr(bpy.context, "space_data", None), "text", None)
        if txt and txt.filepath:
            return os.path.dirname(bpy.path.abspath(txt.filepath))
        for t in bpy.data.texts:
            if t.filepath and os.path.basename(t.filepath) == "generate_all.py":
                return os.path.dirname(bpy.path.abspath(t.filepath))
    except Exception:
        pass
    return os.getcwd()

_DIR = _script_dir()
if _DIR not in sys.path:
    sys.path.insert(0, _DIR)

import config
import materials
import geometry_helpers
import build_characters
import rig_characters
import animate_characters
import export_glb
import generate_characters
import build_props
import build_buildings

for _m in (
    config, materials, geometry_helpers, build_characters, rig_characters,
    animate_characters, export_glb, generate_characters, build_props, build_buildings,
):
    importlib.reload(_m)


def main():
    generate_characters.main()
    build_buildings.main()
    build_props.main()
    print(f"\n[DONE] All 18 GLBs exported to: {config.MODELS_DIR}")


if __name__ == "__main__":
    main()
