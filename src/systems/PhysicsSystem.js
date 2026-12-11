import * as THREE from 'three';

/**
 * Lightweight 3D collision & raycast system (AABB solid colliders + map bounds).
 * Separates gameplay collision shapes from visual GLB meshes.
 */
export class PhysicsSystem {
  constructor() {
    this.colliders = new Map();
    this.solidMeshes = [];
    this.bounds = { minX: -24, maxX: 26, minZ: -30, maxZ: 22 };
    this.raycaster = new THREE.Raycaster();
  }

  setBounds(bounds) {
    this.bounds = { ...bounds };
  }

  /**
   * Register a solid axis-aligned box collider and optional raycast mesh.
   */
  addBoxCollider(id, box3, mesh = null, enabled = true) {
    this.colliders.set(id, { id, box: box3.clone(), mesh, enabled });
    if (mesh && enabled && !this.solidMeshes.includes(mesh)) {
      this.solidMeshes.push(mesh);
    }
  }

  setColliderEnabled(id, enabled) {
    const entry = this.colliders.get(id);
    if (!entry) return;
    entry.enabled = enabled;
    if (entry.mesh) {
      const idx = this.solidMeshes.indexOf(entry.mesh);
      if (enabled && idx === -1) this.solidMeshes.push(entry.mesh);
      if (!enabled && idx !== -1) this.solidMeshes.splice(idx, 1);
    }
  }

  /**
   * Resolve circle-vs-AABB collisions on the XZ plane for character movement.
   */
  resolveCircleXZ(position, radius, height = 1.8) {
    const minX = this.bounds.minX + radius;
    const maxX = this.bounds.maxX - radius;
    const minZ = this.bounds.minZ + radius;
    const maxZ = this.bounds.maxZ - radius;

    position.x = Math.max(minX, Math.min(maxX, position.x));
    position.z = Math.max(minZ, Math.min(maxZ, position.z));

    for (const col of this.colliders.values()) {
      if (!col.enabled) continue;
      if (col.box.max.y <= position.y + 0.05 || col.box.min.y >= position.y + height) {
        continue;
      }
      const closestX = Math.max(col.box.min.x, Math.min(position.x, col.box.max.x));
      const closestZ = Math.max(col.box.min.z, Math.min(position.z, col.box.max.z));
      const dx = position.x - closestX;
      const dz = position.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          position.x += (dx / dist) * push;
          position.z += (dz / dist) * push;
        } else {
          // Center inside AABB: push along shallowest axis
          const penLeft = Math.abs(position.x - col.box.min.x);
          const penRight = Math.abs(col.box.max.x - position.x);
          const penBack = Math.abs(position.z - col.box.min.z);
          const penFront = Math.abs(col.box.max.z - position.z);
          const minPen = Math.min(penLeft, penRight, penBack, penFront);
          if (minPen === penLeft) position.x = col.box.min.x - radius;
          else if (minPen === penRight) position.x = col.box.max.x + radius;
          else if (minPen === penBack) position.z = col.box.min.z - radius;
          else position.z = col.box.max.z + radius;
        }
      }
    }
  }

  /**
   * Raycast against solid world meshes (and optional extra target meshes).
   */
  raycast(origin, direction, maxDistance, extraMeshes = []) {
    this.raycaster.set(origin, direction);
    this.raycaster.near = 0.05;
    this.raycaster.far = maxDistance;
    const targets = extraMeshes.length ? [...this.solidMeshes, ...extraMeshes] : this.solidMeshes;
    return this.raycaster.intersectObjects(targets, true);
  }

  /**
   * True if no solid obstacle blocks line-of-sight between two points.
   */
  hasLineOfSight(from, to, ignoreMeshes = []) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const dist = dir.length();
    if (dist < 0.05) return true;
    dir.divideScalar(dist);
    this.raycaster.set(from, dir);
    this.raycaster.near = 0.05;
    this.raycaster.far = dist - 0.05;
    const hits = this.raycaster.intersectObjects(this.solidMeshes, true);
    for (const hit of hits) {
      if (!ignoreMeshes.some((m) => m === hit.object || m.getObjectById(hit.object.id))) {
        return false;
      }
    }
    return true;
  }

  clear() {
    this.colliders.clear();
    this.solidMeshes = [];
  }
}
