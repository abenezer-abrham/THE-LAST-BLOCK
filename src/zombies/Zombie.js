import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig.js';

function createZombiePlaceholder() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4b7f52, roughness: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x6f9e75, roughness: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.24, 1.22, 8), bodyMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), headMat);
  head.position.y = 1.54;
  head.castShadow = true;
  group.add(head);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.04), eyeMat);
  eyeL.position.set(-0.08, 1.58, 0.17);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  group.add(eyeL, eyeR);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.55), bodyMat);
  armL.position.set(-0.34, 1.15, 0.25);
  const armR = armL.clone();
  armR.position.x = 0.34;
  group.add(armL, armR);

  return group;
}

/**
 * Zombie entity separating gameplay health/bounds from GLB/placeholder visuals.
 */
export class Zombie {
  constructor(id, spawnPosition, assetManager, scene, eventBus) {
    this.id = id;
    this.homePosition = spawnPosition.clone();
    this.position = spawnPosition.clone();
    this.yaw = Math.random() * Math.PI * 2;
    this.radius = 0.42;
    this.height = 1.8;

    this.maxHealth = GAME_CONFIG.zombie.maxHealth;
    this.health = this.maxHealth;
    this.isDead = false;
    this.eventBus = eventBus;

    const visual = assetManager.instantiate('zombie', createZombiePlaceholder);
    this.mesh = visual.root;
    this.mixer = visual.mixer;
    this.actions = visual.actions;
    this.currentClip = null;

    // Consistent raycast hitbox for both GLBs and placeholders
    this.hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 1.75, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitMesh.position.y = 0.88;
    this.hitMesh.userData.zombieId = this.id;
    this.mesh.add(this.hitMesh);

    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.yaw;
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

  takeDamage(amount) {
    if (this.isDead || amount <= 0) return;
    this.health = Math.max(0, this.health - amount);
    this.eventBus.emit('zombie.damaged', { zombieId: this.id, health: this.health });
    if (this.health === 0) {
      this.die();
    } else {
      this.playClip('Hit');
    }
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    this.hitMesh.visible = false;
    if (this.actions.has('Death')) {
      const death = this.actions.get('Death');
      death.setLoop(THREE.LoopOnce);
      death.clampWhenFinished = true;
      this.playClip('Death');
    } else {
      this.mesh.rotation.x = -Math.PI / 2;
      this.mesh.position.y = 0.25;
    }
    this.eventBus.emit('zombie.died', { zombieId: this.id });
  }

  updateVisual(deltaTime) {
    if (!this.isDead) {
      this.mesh.position.copy(this.position);
      this.mesh.rotation.y = this.yaw;
    }
    if (this.mixer) this.mixer.update(deltaTime);
  }

  dispose(scene) {
    scene.remove(this.mesh);
  }
}
