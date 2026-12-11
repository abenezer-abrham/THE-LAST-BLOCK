import * as THREE from 'three';

/**
 * Base contract for interactive world objects (crates, cabinets, doors, extraction).
 */
export class Interactable {
  constructor(id, position, mesh) {
    this.id = id;
    this.position = position.clone();
    this.mesh = mesh;
  }

  getAnchorPosition() {
    return new THREE.Vector3(this.position.x, this.position.y + 0.9, this.position.z);
  }

  canInteract() {
    return true;
  }

  getPromptText() {
    return 'E — Interact';
  }

  interact() {}
}
