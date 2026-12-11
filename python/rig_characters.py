"""Armature creation + procedural skin weights (distance-to-bone, region-restricted)."""
import math
import bpy
from mathutils import Vector
from config import BONES, DEFORM
from geometry_helpers import set_active


def create_armature(kind, collection):
    data = bpy.data.armatures.new(f"{kind.upper()}_Armature_Data")
    arm = bpy.data.objects.new(f"{kind.upper()}_Armature", data)
    collection.objects.link(arm)
    set_active(arm)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = {}
    for b in BONES:
        e = data.edit_bones.new(b.name)
        e.head, e.tail, e.use_deform = b.head, b.tail, b.deform
        eb[b.name] = e
    for b in BONES:
        if b.parent:
            eb[b.name].parent = eb[b.parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def _dist_to_segment(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


def bind(obj, arm, parts, falloff=0.05, max_influences=4):
    """Parent mesh to armature and write vertex groups. Each vertex only competes between the
    bones its part allows; weights = exp(-(d - d_min)/falloff), pruned and normalised (glTF: max 4)."""
    obj.parent = arm
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    seg = {b.name: (Vector(b.head), Vector(b.tail)) for b in BONES}
    groups = {n: obj.vertex_groups.new(name=n) for n in DEFORM}
    verts = obj.data.vertices
    for start, end, allowed in parts:
        for vi in range(start, end):
            p = verts[vi].co
            ds = sorted((_dist_to_segment(p, *seg[n]), n) for n in allowed)
            dmin = ds[0][0]
            ws = [(n, math.exp(-(d - dmin) / falloff)) for d, n in ds]
            ws = sorted([w for w in ws if w[1] > 0.04], key=lambda w: -w[1])[:max_influences]
            tot = sum(w for _, w in ws)
            for n, w in ws:
                groups[n].add([vi], w / tot, "REPLACE")
