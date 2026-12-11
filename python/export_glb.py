"""GLB export + verification (pure-python GLB header parsing, no Three.js needed for the name check)."""
import json
import os
import re
import struct
import bpy
from geometry_helpers import set_active


def export_objects(objs, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    kw = dict(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=False,
              export_animations=True, export_skins=True, export_materials="EXPORT", export_cameras=False,
              export_lights=False, export_image_format="AUTO")
    try:
        bpy.ops.export_scene.gltf(**kw, export_animation_mode="NLA_TRACKS")      # Blender 3.6+/4.x
    except TypeError:
        bpy.ops.export_scene.gltf(**kw, export_nla_strips=True)                  # Blender 3.3-3.5


def read_glb_json(path):
    with open(path, "rb") as f:
        data = f.read()
    jl, _ = struct.unpack("<II", data[12:20])
    return json.loads(data[20:20 + jl])


def glb_clip_names(path):
    return [a.get("name") for a in read_glb_json(path).get("animations", [])]


def _fix_names(path, mapping):
    data = open(path, "rb").read()
    magic, ver, _ = struct.unpack("<4sII", data[:12])
    jl, jt = struct.unpack("<II", data[12:20])
    js = json.loads(data[20:20 + jl])
    for a in js.get("animations", []):
        a["name"] = mapping.get(a.get("name"), a.get("name"))
    nj = json.dumps(js, separators=(",", ":")).encode()
    nj += b" " * ((4 - len(nj) % 4) % 4)
    rest = data[20 + jl:]
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", magic, ver, 20 + len(nj) + len(rest)) + struct.pack("<II", len(nj), jt) + nj + rest)


def verify_clips(path, expected):
    """Return (ok, found). Auto-repairs 'PLAYER_Idle' / 'Idle.001' style names if the exporter used action names."""
    found = glb_clip_names(path)
    if set(expected) <= set(found):
        return True, found
    norm = lambda n: re.sub(r"\.\d{3}$", "", re.sub(r"^(PLAYER|ZOMBIE)_", "", n or ""))
    mapping = {n: norm(n) for n in found}
    _fix_names(path, mapping)
    found = glb_clip_names(path)
    return set(expected) <= set(found), found
