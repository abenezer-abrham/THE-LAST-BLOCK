"""Build and export the 4 district shell GLBs (shelter, warehouse, medstation, street)."""
import os
import traceback
import bpy
import export_glb
from config import MODELS_DIR
from geometry_helpers import PartBuilder, ensure_collection, clear_collection


def _mat(name, rgba, roughness=0.9):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


def _make_obj(name, pb, mats, coll):
    mesh = pb.to_mesh(name)
    for m in mats:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    return obj


def _build_shelter(coll):
    wall = _mat("Bldg_ShelterWall", (0.32, 0.35, 0.40, 1.0))
    floor = _mat("Bldg_ConcreteFloor", (0.22, 0.24, 0.27, 1.0))
    pb = PartBuilder()
    pb.box((0, 0, -0.05), (10.5, 10.5, 0.10), ("root",), mat=1)
    pb.box((-5.0, 0, 1.6), (0.5, 10.0, 3.2), ("root",), mat=0)
    pb.box((5.0, 0, 1.6), (0.5, 10.0, 3.2), ("root",), mat=0)
    pb.box((0, 5.0, 1.6), (10.5, 0.5, 3.2), ("root",), mat=0)
    pb.box((-3.0, -5.0, 1.6), (4.0, 0.5, 3.2), ("root",), mat=0)
    pb.box((3.0, -5.0, 1.6), (4.0, 0.5, 3.2), ("root",), mat=0)
    return [_make_obj("ShelterShell", pb, [wall, floor], coll)]


def _build_warehouse(coll):
    wall = _mat("Bldg_WarehouseWall", (0.25, 0.28, 0.33, 1.0))
    floor = _mat("Bldg_WarehouseFloor", (0.18, 0.20, 0.23, 1.0))
    pb = PartBuilder()
    pb.box((0, 0, -0.05), (18.5, 14.5, 0.10), ("root",), mat=1)
    pb.box((-9.0, 0, 2.1), (0.5, 14.0, 4.2), ("root",), mat=0)
    pb.box((9.0, 0, 2.1), (0.5, 14.0, 4.2), ("root",), mat=0)
    pb.box((0, -7.0, 2.1), (18.5, 0.5, 4.2), ("root",), mat=0)
    pb.box((-5.0, 7.0, 2.1), (8.0, 0.5, 4.2), ("root",), mat=0)
    pb.box((5.25, 7.0, 2.1), (7.5, 0.5, 4.2), ("root",), mat=0)
    return [_make_obj("WarehouseShell", pb, [wall, floor], coll)]


def _build_medstation(coll):
    wall = _mat("Bldg_MedWall", (0.62, 0.66, 0.70, 1.0))
    floor = _mat("Bldg_MedFloor", (0.45, 0.48, 0.52, 1.0))
    pb = PartBuilder()
    pb.box((0, 0, -0.05), (16.5, 14.5, 0.10), ("root",), mat=1)
    pb.box((-8.0, 0, 1.7), (0.5, 14.0, 3.4), ("root",), mat=0)
    pb.box((8.0, 0, 1.7), (0.5, 14.0, 3.4), ("root",), mat=0)
    pb.box((0, -7.0, 1.7), (16.5, 0.5, 3.4), ("root",), mat=0)
    pb.box((-4.75, 7.0, 1.7), (6.5, 0.5, 3.4), ("root",), mat=0)
    pb.box((4.5, 7.0, 1.7), (7.0, 0.5, 3.4), ("root",), mat=0)
    pb.box((0, -0.5, 1.5), (0.4, 6.5, 3.0), ("root",), mat=0)
    return [_make_obj("MedStationShell", pb, [wall, floor], coll)]


def _build_street(coll):
    asphalt = _mat("Bldg_Asphalt", (0.12, 0.13, 0.16, 1.0))
    curb = _mat("Bldg_Curb", (0.30, 0.32, 0.36, 1.0))
    pb = PartBuilder()
    pb.box((0, 0, -0.05), (48.0, 12.0, 0.10), ("root",), mat=0)
    pb.box((0, -6.2, 0.08), (48.0, 0.4, 0.16), ("root",), mat=1)
    pb.box((0, 6.2, 0.08), (48.0, 0.4, 0.16), ("root",), mat=1)
    return [_make_obj("StreetGround", pb, [asphalt, curb], coll)]


BUILDINGS = {
    "shelter": _build_shelter,
    "warehouse": _build_warehouse,
    "medstation": _build_medstation,
    "street": _build_street,
}


def main():
    results = []
    for name, fn in BUILDINGS.items():
        coll = ensure_collection("THE_LAST_BLOCK", "BUILDINGS", name.upper())
        clear_collection(coll)
        try:
            objs = fn(coll)
            path = os.path.join(MODELS_DIR, f"{name}.glb")
            export_glb.export_objects(objs, path)
            results.append((name, True, round(os.path.getsize(path) / 1024, 1)))
        except Exception:
            traceback.print_exc()
            results.append((name, False, 0))
    print("\n===== BUILDINGS REPORT =====")
    for name, ok, kb in results:
        print(f"{'OK  ' if ok else 'FAIL'} {name}.glb ({kb} KB)")
    return results


if __name__ == "__main__":
    main()
