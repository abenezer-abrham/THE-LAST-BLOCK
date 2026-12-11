"""Build and export all 12 prop GLBs (crate, cabinet, door, shelf, pistol, loot, street, extraction)."""
import math
import os
import traceback
import bpy
import export_glb
from config import MODELS_DIR, FPS
from geometry_helpers import PartBuilder, ensure_collection, clear_collection


def _mat(name, rgba, roughness=0.85, metallic=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def _make_obj(name, pb, materials, coll):
    mesh = pb.to_mesh(name)
    for m in materials:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    return obj


def _push_nla(obj, action_name):
    if not obj.animation_data or not obj.animation_data.action:
        return
    act = obj.animation_data.action
    act.name = action_name
    track = obj.animation_data.nla_tracks.new()
    track.name = action_name
    track.strips.new(action_name, int(act.frame_range[0]), act)
    obj.animation_data.action = None


def _build_crate(coll):
    wood = _mat("Prop_CrateWood", (0.42, 0.28, 0.16, 1.0))
    trim = _mat("Prop_CrateTrim", (0.22, 0.16, 0.12, 1.0))

    pb_base = PartBuilder()
    pb_base.box((0, 0, 0.30), (0.90, 0.90, 0.60), ("root",), mat=0)
    pb_base.box((0, 0.44, 0.30), (0.92, 0.04, 0.10), ("root",), mat=1)
    base = _make_obj("CrateBase", pb_base, [wood, trim], coll)

    pb_lid = PartBuilder()
    pb_lid.box((0, -0.45, 0.05), (0.92, 0.92, 0.10), ("root",), mat=1)
    lid = _make_obj("CrateLid", pb_lid, [wood, trim], coll)
    lid.location = (0, 0.45, 0.60)
    lid.parent = base

    lid.rotation_euler = (0.0, 0.0, 0.0)
    lid.keyframe_insert(data_path="rotation_euler", frame=1)
    lid.rotation_euler = (1.25, 0.0, 0.0)
    lid.keyframe_insert(data_path="rotation_euler", frame=int(FPS * 0.6))
    _push_nla(lid, "Open")
    return [base, lid]


def _build_cabinet(coll):
    steel = _mat("Prop_MedWhite", (0.85, 0.88, 0.92, 1.0), 0.5)
    red = _mat("Prop_MedRed", (0.78, 0.14, 0.14, 1.0), 0.6)

    pb_body = PartBuilder()
    pb_body.box((0, 0, 0.90), (1.00, 0.50, 1.80), ("root",), mat=0)
    body = _make_obj("CabinetBody", pb_body, [steel, red], coll)

    pb_door = PartBuilder()
    pb_door.box((0.48, 0, 0.90), (0.96, 0.05, 1.72), ("root",), mat=0)
    pb_door.box((0.48, -0.03, 1.25), (0.28, 0.02, 0.08), ("root",), mat=1)
    pb_door.box((0.48, -0.03, 1.25), (0.08, 0.02, 0.28), ("root",), mat=1)
    door = _make_obj("CabinetDoor", pb_door, [steel, red], coll)
    door.location = (-0.48, -0.25, 0.0)
    door.parent = body

    door.rotation_euler = (0.0, 0.0, 0.0)
    door.keyframe_insert(data_path="rotation_euler", frame=1)
    door.rotation_euler = (0.0, 0.0, -1.6)
    door.keyframe_insert(data_path="rotation_euler", frame=int(FPS * 0.6))
    _push_nla(door, "Open")
    return [body, door]


def _build_door(coll):
    wood = _mat("Prop_DoorWood", (0.45, 0.27, 0.12, 1.0))
    metal = _mat("Prop_DoorMetal", (0.25, 0.27, 0.30, 1.0), 0.4, 0.8)
    pb = PartBuilder()
    pb.box((0.55, 0, 1.10), (1.10, 0.12, 2.20), ("root",), mat=0)
    pb.box((0.95, -0.07, 1.05), (0.14, 0.05, 0.04), ("root",), mat=1)
    pb.box((0.95, 0.07, 1.05), (0.14, 0.05, 0.04), ("root",), mat=1)
    door = _make_obj("DoorLeaf", pb, [wood, metal], coll)
    door.rotation_euler = (0.0, 0.0, 0.0)
    door.keyframe_insert(data_path="rotation_euler", frame=1)
    door.rotation_euler = (0.0, 0.0, 1.45)
    door.keyframe_insert(data_path="rotation_euler", frame=int(FPS * 0.5))
    _push_nla(door, "Open")
    return [door]


def _build_shelf(coll):
    metal = _mat("Prop_ShelfMetal", (0.30, 0.33, 0.38, 1.0), 0.7, 0.6)
    pb = PartBuilder()
    for sx in (-0.95, 0.95):
        for sy in (-0.25, 0.25):
            pb.box((sx, sy, 1.0), (0.06, 0.06, 2.0), ("root",))
    for sz in (0.15, 0.75, 1.35, 1.95):
        pb.box((0, 0, sz), (2.0, 0.58, 0.05), ("root",))
    return [_make_obj("Shelf", pb, [metal], coll)]


def _build_pistol(coll):
    gun = _mat("Prop_Pistol", (0.15, 0.17, 0.20, 1.0), 0.45, 0.85)
    grip = _mat("Prop_Grip", (0.08, 0.08, 0.09, 1.0), 0.85)
    pb = PartBuilder()
    pb.box((0, -0.05, 0.11), (0.035, 0.22, 0.045), ("root",), mat=0)
    pb.box((0, 0.01, 0.05), (0.032, 0.055, 0.11), ("root",), mat=1)
    return [_make_obj("Pistol", pb, [gun, grip], coll)]


def _build_food_can(coll):
    tin = _mat("Prop_CanTin", (0.72, 0.74, 0.76, 1.0), 0.4, 0.8)
    label = _mat("Prop_CanLabel", (0.75, 0.22, 0.18, 1.0), 0.7)
    pb = PartBuilder()
    pb.tube([((0, 0, 0), 0.045, 0.045), ((0, 0, 0.12), 0.045, 0.045)], ("root",), mat=1, segments=12)
    pb.tube([((0, 0, 0.115), 0.046, 0.046), ((0, 0, 0.125), 0.046, 0.046)], ("root",), mat=0, segments=12)
    return [_make_obj("FoodCan", pb, [tin, label], coll)]


def _build_water_bottle(coll):
    plastic = _mat("Prop_Water", (0.35, 0.72, 0.92, 1.0), 0.25)
    cap = _mat("Prop_Cap", (0.12, 0.35, 0.75, 1.0), 0.5)
    pb = PartBuilder()
    pb.tube([((0, 0, 0), 0.04, 0.04), ((0, 0, 0.15), 0.04, 0.04), ((0, 0, 0.19), 0.018, 0.018)], ("root",), mat=0, segments=10)
    pb.tube([((0, 0, 0.19), 0.02, 0.02), ((0, 0, 0.22), 0.02, 0.02)], ("root",), mat=1, segments=10)
    return [_make_obj("WaterBottle", pb, [plastic, cap], coll)]


def _build_medical_supplies(coll):
    white = _mat("Prop_MedCase", (0.90, 0.92, 0.95, 1.0), 0.6)
    red = _mat("Prop_MedCross", (0.85, 0.12, 0.12, 1.0), 0.6)
    pb = PartBuilder()
    pb.box((0, 0, 0.08), (0.30, 0.22, 0.16), ("root",), mat=0)
    pb.box((0, 0, 0.165), (0.12, 0.04, 0.01), ("root",), mat=1)
    pb.box((0, 0, 0.165), (0.04, 0.12, 0.01), ("root",), mat=1)
    return [_make_obj("MedicalSupplies", pb, [white, red], coll)]


def _build_battery_pack(coll):
    body = _mat("Prop_Battery", (0.14, 0.16, 0.18, 1.0), 0.7)
    accent = _mat("Prop_BattAccent", (0.92, 0.65, 0.10, 1.0), 0.4, 0.5)
    pb = PartBuilder()
    pb.box((0, 0, 0.14), (0.32, 0.22, 0.28), ("root",), mat=0)
    pb.box((-0.09, 0, 0.30), (0.04, 0.04, 0.04), ("root",), mat=1)
    pb.box((0.09, 0, 0.30), (0.04, 0.04, 0.04), ("root",), mat=1)
    return [_make_obj("BatteryPack", pb, [body, accent], coll)]


def _build_car(coll):
    paint = _mat("Prop_CarPaint", (0.28, 0.35, 0.42, 1.0), 0.65, 0.3)
    tire = _mat("Prop_Tire", (0.07, 0.07, 0.08, 1.0), 0.9)
    glass = _mat("Prop_Glass", (0.15, 0.22, 0.28, 1.0), 0.2)
    pb = PartBuilder()
    pb.box((0, 0, 0.58), (1.80, 4.20, 0.68), ("root",), mat=0)
    pb.box((0, 0.20, 1.16), (1.55, 2.00, 0.52), ("root",), mat=2)
    for wx in (-0.88, 0.88):
        for wy in (-1.30, 1.30):
            pb.box((wx, wy, 0.34), (0.22, 0.68, 0.68), ("root",), mat=1)
    return [_make_obj("Car", pb, [paint, tire, glass], coll)]


def _build_barricade(coll):
    concrete = _mat("Prop_Concrete", (0.48, 0.49, 0.50, 1.0), 0.95)
    stripe = _mat("Prop_WarnOrange", (0.85, 0.42, 0.08, 1.0), 0.8)
    pb = PartBuilder()
    pb.box((0, 0, 0.15), (2.00, 0.78, 0.30), ("root",), mat=0)
    pb.box((0, 0, 0.65), (1.92, 0.32, 0.70), ("root",), mat=0)
    pb.box((0, 0, 0.98), (1.94, 0.34, 0.10), ("root",), mat=1)
    return [_make_obj("Barricade", pb, [concrete, stripe], coll)]


def _build_extraction(coll):
    hull = _mat("Prop_ExtractOlive", (0.22, 0.32, 0.16, 1.0), 0.75)
    beacon = _mat("Prop_ExtractBeacon", (0.15, 0.90, 0.35, 1.0), 0.3)
    tire = _mat("Prop_ExtractTire", (0.08, 0.08, 0.09, 1.0), 0.9)
    pb = PartBuilder()
    pb.box((0, 0, 0.95), (2.20, 3.80, 1.50), ("root",), mat=0)
    pb.box((0, -1.25, 1.85), (1.95, 1.20, 0.45), ("root",), mat=0)
    pb.box((0, 0.80, 1.90), (0.35, 0.35, 0.45), ("root",), mat=1)
    for wx in (-1.05, 1.05):
        for wy in (-1.20, 1.20):
            pb.box((wx, wy, 0.40), (0.28, 0.80, 0.80), ("root",), mat=2)
    return [_make_obj("ExtractionVehicle", pb, [hull, beacon, tire], coll)]


PROPS = {
    "crate": _build_crate,
    "cabinet": _build_cabinet,
    "door": _build_door,
    "shelf": _build_shelf,
    "pistol": _build_pistol,
    "food_can": _build_food_can,
    "water_bottle": _build_water_bottle,
    "medical_supplies": _build_medical_supplies,
    "battery_pack": _build_battery_pack,
    "car": _build_car,
    "barricade": _build_barricade,
    "extraction": _build_extraction,
}


def main():
    results = []
    for name, fn in PROPS.items():
        coll = ensure_collection("THE_LAST_BLOCK", "PROPS", name.upper())
        clear_collection(coll)
        try:
            objs = fn(coll)
            path = os.path.join(MODELS_DIR, f"{name}.glb")
            export_glb.export_objects(objs, path)
            results.append((name, True, round(os.path.getsize(path) / 1024, 1)))
        except Exception:
            traceback.print_exc()
            results.append((name, False, 0))
    print("\n===== PROPS REPORT =====")
    for name, ok, kb in results:
        print(f"{'OK  ' if ok else 'FAIL'} {name}.glb ({kb} KB)")
    return results


if __name__ == "__main__":
    main()
