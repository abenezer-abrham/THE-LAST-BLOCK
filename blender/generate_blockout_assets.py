"""
Blender Python script to generate stylized low-poly blockout GLB assets
for THE LAST BLOCK (1 Blender unit = 1 meter, +Y up on glTF export).

Run headless from project root:
  blender --background --python blender/generate_blockout_assets.py
"""
import os
import bpy

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, rgba):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = 0.85
    return mat


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_animations=True,
        export_nla_strips=False,
    )


def build_supply_crate():
    clear_scene()
    mat_box = make_material("CrateWood", (0.42, 0.30, 0.18, 1.0))
    mat_lid = make_material("CrateTrim", (0.28, 0.22, 0.16, 1.0))

    # Base: 0.9m x 0.9m x 0.65m, origin at ground center
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.325))
    base = bpy.context.active_object
    base.name = "CrateBase"
    base.scale = (0.9, 0.9, 0.65)
    base.data.materials.append(mat_box)
    bpy.ops.object.transform_apply(scale=True)

    # Lid pivoted at back edge so opening rotates around X
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.45, 0.05))
    lid = bpy.context.active_object
    lid.name = "CrateLid"
    lid.scale = (0.94, 0.94, 0.10)
    lid.data.materials.append(mat_lid)
    bpy.ops.object.transform_apply(location=True, scale=True)
    lid.location = (0.0, -0.45, 0.65)

    # "Open" animation clip (frames 1 -> 20)
    lid.rotation_euler = (0.0, 0.0, 0.0)
    lid.keyframe_insert(data_path="rotation_euler", frame=1)
    lid.rotation_euler = (-1.35, 0.0, 0.0)
    lid.keyframe_insert(data_path="rotation_euler", frame=20)
    if lid.animation_data and lid.animation_data.action:
        lid.animation_data.action.name = "Open"

    export_glb(os.path.join(OUT_DIR, "crate.glb"))


def build_character_proxy(filename, color_rgba):
    clear_scene()
    mat = make_material(filename + "_Mat", color_rgba)

    # Simple 1.8m tall rigged proxy (Root -> Body mesh)
    bpy.ops.object.armature_add(enter_editmode=True, location=(0.0, 0.0, 0.0))
    arm = bpy.context.active_object
    arm.name = "Rig"
    bone = arm.data.edit_bones[0]
    bone.name = "Root"
    bone.head = (0.0, 0.0, 0.0)
    bone.tail = (0.0, 0.0, 1.0)
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.3, depth=1.8, location=(0.0, 0.0, 0.9))
    body = bpy.context.active_object
    body.name = "BodyMesh"
    body.data.materials.append(mat)
    bpy.ops.object.transform_apply(scale=True)

    body.parent = arm
    mod = body.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm
    vg = body.vertex_groups.new(name="Root")
    vg.add([v.index for v in body.data.vertices], 1.0, "REPLACE")

    # Idle clip: subtle breathing bob
    arm.pose.bones["Root"].location = (0.0, 0.0, 0.0)
    arm.pose.bones["Root"].keyframe_insert(data_path="location", frame=1)
    arm.pose.bones["Root"].location = (0.0, 0.03, 0.0)
    arm.pose.bones["Root"].keyframe_insert(data_path="location", frame=25)
    arm.pose.bones["Root"].location = (0.0, 0.0, 0.0)
    arm.pose.bones["Root"].keyframe_insert(data_path="location", frame=50)
    arm.animation_data.action.name = "Idle"

    export_glb(os.path.join(OUT_DIR, filename))


if __name__ == "__main__":
    build_supply_crate()
    build_character_proxy("player.glb", (0.20, 0.55, 0.85, 1.0))
    build_character_proxy("zombie.glb", (0.35, 0.58, 0.30, 1.0))
    print("Exported blockout GLBs to:", OUT_DIR)
