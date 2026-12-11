"""Procedural low-poly humanoid meshes (player + zombie) built from lofted limbs
with edge loops at every joint. One connected mesh per character, 7 material slots."""
import bpy
from mathutils import Vector
from config import D_ARM, SHOULDER, ELBOW, WRIST
from geometry_helpers import PartBuilder
from materials import get_material

SLOTS = ["skin", "shirt", "pants", "boots", "gear", "eye", "hair"]
SKIN, SHIRT, PANTS, BOOTS, GEAR, EYE, HAIR = range(7)


def _smooth(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def build_body(kind):
    zom = kind == "zombie"
    hunch = (lambda z: -0.07 * _smooth((z - 0.95) / 0.85)) if zom else (lambda z: 0.0)  # zombie stoops forward (-Y)

    def P(x, y, z):
        return (x, y + hunch(z), z)

    def ring(z, rx, ry):
        return (P(0.0, 0.0, z), rx, ry)

    pb = PartBuilder()
    torso = ("hips", "spine", "chest")
    # ---- torso (pelvis / midriff / chest) -------------------------------------------------
    pb.tube([ring(.86, .15, .10), ring(.95, .18, .115), ring(1.02, .165, .105)], ("hips", "spine"), PANTS, 10, (True, False))
    pb.tube([ring(1.02, .165, .105), ring(1.12, .16, .10)], torso, SKIN if zom else SHIRT, 10, (False, False))
    pb.tube([ring(1.12, .16, .10), ring(1.22, .17, .105), ring(1.32, .20, .12), ring(1.44, .21, .115), ring(1.50, .10, .08)],
            torso, SHIRT, 10, (False, True))
    # ---- neck + head -----------------------------------------------------------------------
    pb.tube([ring(1.46, .058, .058), ring(1.62, .05, .05)], ("chest", "neck", "head"), SKIN, 8, (False, False))
    pb.tube([ring(1.59, .06, .075), ring(1.64, .085, .10), ring(1.70, .098, .115), ring(1.77, .09, .105), ring(1.81, .05, .06)],
            ("neck", "head"), SKIN, 10, (True, True))
    pb.box(P(0, -.118, 1.70), (.022, .036, .045), ("head",), SKIN)                       # nose
    for s in (1, -1):
        pb.box(P(.036 * s, -.106, 1.727), (.024, .014, .016), ("head",), EYE)            # eyes
        pb.box(P(.097 * s, 0.0, 1.70), (.016, .03, .045), ("head",), SKIN)               # ears
    if zom:   # scruffy hair patch
        hair = [ring(1.745, .100, .115), ring(1.785, .085, .098), ring(1.812, .05, .06)]
    else:     # beanie
        hair = [ring(1.715, .107, .122), ring(1.765, .101, .115), ring(1.805, .058, .068)]
    pb.tube(hair, ("neck", "head"), HAIR, 10, (False, True))
    # ---- legs, boots ---------------------------------------------------------------------------
    for s in (1, -1):
        S = "L" if s > 0 else "R"
        x = .10 * s
        up = [((x, 0, .96), .095, .10), ((x, 0, .80), .088, .092), ((x, 0, .62), .075, .078), ((x, 0, .50), .066, .07)]
        lo = [((x, 0, .50), .066, .07), ((x, 0, .42), .062, .066), ((x, 0, .30), .055, .058), ((x, 0, .14), .048, .05)]
        pb.tube(up, ("hips", f"upper_leg.{S}", f"lower_leg.{S}"), PANTS, 8, (True, False))
        pb.tube(lo, (f"upper_leg.{S}", f"lower_leg.{S}", f"foot.{S}"), SKIN if (zom and s > 0) else PANTS, 8, (False, False))
        pb.tube([((x, 0, .31), .066, .068), ((x, 0, .08), .066, .068)], (f"lower_leg.{S}", f"foot.{S}"), BOOTS, 8, (True, False))
        pb.tube([((x, .075, .05), .052, .05), ((x, 0, .05), .058, .05), ((x, -.12, .04), .06, .04), ((x, -.215, .03), .04, .03)],
                (f"foot.{S}",), BOOTS, 8, (True, True), ref=(0, 0, 1))
    # ---- arms + hands -------------------------------------------------------------------------
    for s in (1, -1):
        S = "L" if s > 0 else "R"
        d = Vector((D_ARM[0] * s, 0.0, D_ARM[2]))
        sh = Vector((SHOULDER[0] * s, 0.0, SHOULDER[2]))
        el, wr = Vector((ELBOW[0] * s, 0.0, ELBOW[2])), Vector((WRIST[0] * s, 0.0, WRIST[2]))
        pb.tube([(sh, .06, .06), (sh + d * .15, .052, .052), (el, .046, .046)],
                ("chest", f"clavicle.{S}", f"upper_arm.{S}", f"forearm.{S}"), SHIRT, 8, (True, False))
        pb.tube([(el, .046, .046), (el + d * .13, .040, .040), (wr, .032, .032)],
                (f"upper_arm.{S}", f"forearm.{S}", f"hand.{S}"), SKIN if zom else SHIRT, 8, (False, True))
        hb = (f"forearm.{S}", f"hand.{S}")
        p1 = wr + d * .09
        pb.tube([(wr, .016, .036), (p1, .014, .040)], hb, SKIN, 6, (True, True))               # palm
        for yy, ln in ((-.030, .068), (-.010, .076), (.010, .072), (.030, .060)):            # 4 fingers
            a = p1 + Vector((0, yy, 0))
            pb.tube([(a, .0085, .0085), (a + d * ln * .55 + Vector((-s * .004, 0, 0)), .0075, .0075),
                     (a + d * ln * .95 + Vector((-s * .016, 0, 0)), .006, .006)], hb, SKIN, 4, (False, True))
        a = wr + d * .025 + Vector((0, -.04, 0))                                               # thumb
        pb.tube([(a, .012, .012), (a + Vector((0, -.03, 0)) + d * .02, .010, .010),
                 (a + Vector((0, -.05, 0)) + d * .05, .008, .008)], hb, SKIN, 4, (False, True))
    # ---- kind-specific gear / damage -----------------------------------------------------------
    if zom:
        pb.box(P(.07, -.115, 1.30), (.09, .02, .07), ("chest",), GEAR)       # chest wound
        pb.box(P(.045, -.045, 1.55), (.04, .03, .05), ("chest", "neck"), GEAR)  # neck wound
        pb.box(P(.06, -.09, 1.68), (.04, .03, .04), ("neck", "head"), GEAR)  # cheek wound
    else:
        pb.box(P(0, .17, 1.28), (.30, .15, .40), ("chest",), GEAR)           # backpack
        pb.box(P(0, .17, 1.50), (.26, .16, .07), ("chest",), GEAR)           # pack flap
        for s in (1, -1):
            pb.box(P(.10 * s, -.115, 1.33), (.035, .02, .25), ("chest",), GEAR)  # chest straps
    return pb


def build_character_mesh(kind, collection):
    pb = build_body(kind)
    mesh = pb.to_mesh(f"{kind.upper()}_Mesh")
    for slot in SLOTS:
        mesh.materials.append(get_material(kind, slot))
    obj = bpy.data.objects.new(f"{kind.upper()}_Body", mesh)
    collection.objects.link(obj)
    return obj, pb.parts
