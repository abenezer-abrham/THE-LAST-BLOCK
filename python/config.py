"""THE LAST BLOCK - shared config for the character pipeline.

Blender-side character convention (exports to glTF +Y up / +Z forward):
  Z up, character FACES -Y, character LEFT = +X, RIGHT = -X.
"""
import math
import os
from collections import namedtuple


def _default_root():
    try:
        return os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
    except NameError:  # Blender text editor
        return os.getcwd()


PROJECT_ROOT = os.environ.get("TLB_ROOT", _default_root())   # configurable output root
MODELS_DIR = os.path.join(PROJECT_ROOT, "public", "models")
DOCS_DIR = os.path.join(PROJECT_ROOT, "documentation")
FPS = 30

L1, L2 = 0.45, 0.42            # thigh / shin (hip z .95 -> knee .50 -> ankle .08)

D_ARM = (0.5, 0.0, -math.sqrt(0.75))   # A-pose arm direction (left side), 30 deg off vertical


def _along(p, d, k):
    return tuple(p[i] + d[i] * k for i in range(3))


SHOULDER = (0.20, 0.0, 1.46)
ELBOW = _along(SHOULDER, D_ARM, 0.29)
WRIST = _along(ELBOW, D_ARM, 0.26)
FINGERTIP = _along(WRIST, D_ARM, 0.19)
ATTACH_H = _along(WRIST, D_ARM, 0.06)   # pistol attachment point (hand_attach.R)
ATTACH_T = _along(WRIST, D_ARM, 0.10)

Bone = namedtuple("Bone", "name head tail parent deform")


def _sided(name, head, tail, parent, parent_sided=False, deform=True):
    out = []
    for side, m in (("L", 1.0), ("R", -1.0)):
        out.append(Bone(f"{name}.{side}",
                        (head[0] * m, head[1], head[2]), (tail[0] * m, tail[1], tail[2]),
                        f"{parent}.{side}" if parent_sided else parent, deform))
    return out


BONES = [
    Bone("root", (0, 0, 0), (0, 0, 0.15), None, False),
    Bone("hips", (0, 0, 0.95), (0, 0, 1.05), "root", True),
    Bone("spine", (0, 0, 1.05), (0, 0, 1.25), "hips", True),
    Bone("chest", (0, 0, 1.25), (0, 0, 1.50), "spine", True),
    Bone("neck", (0, 0, 1.50), (0, 0, 1.62), "chest", True),
    Bone("head", (0, 0, 1.62), (0, 0, 1.82), "neck", True),
]
BONES += _sided("clavicle", (0.04, 0, 1.46), SHOULDER, "chest")
BONES += _sided("upper_arm", SHOULDER, ELBOW, "clavicle", True)
BONES += _sided("forearm", ELBOW, WRIST, "upper_arm", True)
BONES += _sided("hand", WRIST, FINGERTIP, "forearm", True)
BONES += _sided("hand_attach", ATTACH_H, ATTACH_T, "hand", True, deform=False)
BONES += _sided("upper_leg", (0.10, 0, 0.95), (0.10, 0, 0.50), "hips")
BONES += _sided("lower_leg", (0.10, 0, 0.50), (0.10, 0, 0.08), "upper_leg", True)
BONES += _sided("foot", (0.10, 0, 0.08), (0.10, -0.17, 0.04), "lower_leg", True)
DEFORM = [b.name for b in BONES if b.deform]

# (base colour linear RGB, roughness, metallic)
PALETTE = {
    "player": {
        "skin": ((0.80, 0.55, 0.42), 0.8, 0.0), "shirt": ((0.20, 0.26, 0.16), 0.9, 0.0),
        "pants": ((0.14, 0.18, 0.26), 0.9, 0.0), "boots": ((0.10, 0.07, 0.05), 0.7, 0.0),
        "gear": ((0.42, 0.30, 0.13), 0.9, 0.0), "eye": ((0.02, 0.02, 0.03), 0.3, 0.0),
        "hair": ((0.50, 0.08, 0.06), 0.95, 0.0),
    },
    "zombie": {
        "skin": ((0.50, 0.58, 0.47), 0.85, 0.0), "shirt": ((0.28, 0.25, 0.22), 0.95, 0.0),
        "pants": ((0.12, 0.11, 0.10), 0.95, 0.0), "boots": ((0.08, 0.06, 0.05), 0.8, 0.0),
        "gear": ((0.28, 0.02, 0.02), 0.6, 0.0), "eye": ((0.85, 0.75, 0.15), 0.3, 0.0),
        "hair": ((0.06, 0.05, 0.04), 0.95, 0.0),
    },
}

CHARACTER_CLIPS = {
    "player": ["Idle", "Walk", "Run", "Aim", "Shoot", "Reload", "Hit", "Death"],
    "zombie": ["Idle", "Wander", "Chase", "Attack", "Hit", "Death"],
}
