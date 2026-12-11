import * as THREE from 'three';

function createPlayerPlaceholder() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.7 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xe2b89b, roughness: 0.75 });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 1.2, 10), bodyMat);
  torso.position.y = 0.75;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), headMat);
  head.position.y = 1.56;
  head.castShadow = true;
  group.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.08), gunMat);
  visor.position.set(0, 1.6, 0.16);
  group.add(visor);

  const pistol = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.28), gunMat);
  pistol.position.set(0.26, 1.15, 0.24);
  group.add(pistol);

  return group;
}

/**
 * Player entity holding position, stamina, and GLB/placeholder visual + AnimationMixer.
 */
export class Player {
  constructor(assetManager, scene) {
    this.position = new THREE.Vector3(-14, 0, 14);
    this.radius = 0.4;
    this.height = 1.8;
    this.yaw = 0;

    const visual = assetManager.instantiate('player', createPlayerPlaceholder);
    this.mesh = visual.root;
    this.mixer = visual.mixer;
    this.actions = visual.actions;
    this.currentClip = null;

    this.mesh.position.copy(this.position);
    scene.add(this.mesh);
    this.playClip('Idle');
  }

  playClip(name) {
    if (!this.mixer || this.currentClip === name) return;
    const next = this.actions.get(name) || this.actions.get('Idle');
    if (!next) return;
    const prev = this.actions.get(this.currentClip);
    next.reset().fadeIn(0.15).play();
    if (prev && prev !== next) prev.fadeOut(0.15);
    this.currentClip = name;
  }

  updateVisual(deltaTime) {
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.yaw;
    if (this.mixer) this.mixer.update(deltaTime);
  }
}
