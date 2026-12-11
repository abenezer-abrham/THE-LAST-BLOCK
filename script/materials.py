"""Shared stylised PBR materials (flat colour, no external textures)."""
import bpy
from config import PALETTE


def get_material(kind, slot):
    name = f"MAT_{kind.upper()}_{slot}"
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    col, rough, metal = PALETTE[kind][slot]
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    mat.diffuse_color = (*col, 1.0)
    return mat
