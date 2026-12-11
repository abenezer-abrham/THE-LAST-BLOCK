"""bmesh helpers shared by all asset builders."""
import math
import bmesh
import bpy
from mathutils import Vector, Matrix


class PartBuilder:
    """Accumulates tubes/boxes into ONE bmesh and records which bones each block
    of vertices may be weighted to (used by rig_characters.bind)."""

    def __init__(self):
        self.bm = bmesh.new()
        self.parts = []  # (first_vertex, last_vertex_exclusive, allowed_bones)

    def _done(self, start, bones):
        self.parts.append((start, len(self.bm.verts), tuple(bones)))

    def tube(self, rings, bones, mat=0, segments=8, caps=(True, True), ref=(0, 1, 0)):
        """Loft through rings [(centre, r_u, r_v), ...].
        Ring frame: u = ref x tangent (~X for vertical tubes), v = tangent x u (~Y).
        For tubes along -Y pass ref=(0,0,1): u = X (width), v = Z (height).
        Winding is outward by construction (no normal recalculation needed)."""
        bm, start = self.bm, len(self.bm.verts)
        ref = Vector(ref)
        centres = [Vector(r[0]) for r in rings]
        loops = []
        for i, (_, ru, rv) in enumerate(rings):
            t = (centres[min(i + 1, len(rings) - 1)] - centres[max(i - 1, 0)]).normalized()
            r = ref if abs(t.dot(ref)) < 0.95 else Vector((1, 0, 0))
            u = r.cross(t).normalized()
            v = t.cross(u).normalized()
            loops.append([bm.verts.new(centres[i] + u * (ru * math.cos(2 * math.pi * k / segments))
                                       + v * (rv * math.sin(2 * math.pi * k / segments)))
                          for k in range(segments)])
        for a, b in zip(loops, loops[1:]):
            for k in range(segments):
                f = bm.faces.new((a[k], a[(k + 1) % segments], b[(k + 1) % segments], b[k]))
                f.material_index = mat
        if caps[0]:
            bm.faces.new(loops[0][::-1]).material_index = mat
        if caps[1]:
            bm.faces.new(loops[-1]).material_index = mat
        self._done(start, bones)

    def box(self, centre, size, bones, mat=0):
        bm, start = self.bm, len(self.bm.verts)
        verts = bmesh.ops.create_cube(bm, size=1.0)["verts"]
        m = Matrix.Translation(Vector(centre)) @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        bmesh.ops.transform(bm, matrix=m, verts=verts)
        for f in {f for v in verts for f in v.link_faces}:
            f.material_index = mat
        self._done(start, bones)

    def to_mesh(self, name):
        mesh = bpy.data.meshes.new(name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        return mesh


def ensure_collection(*names):
    """Create/link nested collections under the scene, e.g. ensure_collection('THE_LAST_BLOCK','CHARACTERS','PLAYER')."""
    parent = bpy.context.scene.collection
    for n in names:
        c = bpy.data.collections.get(n) or bpy.data.collections.new(n)
        if c.name not in parent.children:
            parent.children.link(c)
        parent = c
    return parent


def clear_collection(coll):
    """Remove only the objects (and orphaned data) inside this generated collection."""
    for o in list(coll.objects):
        data = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if data is not None and data.users == 0:
            (bpy.data.meshes if isinstance(data, bpy.types.Mesh) else bpy.data.armatures).remove(data)


def set_active(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
