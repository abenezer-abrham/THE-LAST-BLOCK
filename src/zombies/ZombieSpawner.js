import * as THREE from 'three';
import { Zombie } from './Zombie.js';
import { ZombieAI } from './ZombieAI.js';

const ZOMBIE_SPAWN_POINTS = [
  // West street & shelter outskirts
  { id: 'z_01', pos: new THREE.Vector3(-38, 0, 8) },
  { id: 'z_02', pos: new THREE.Vector3(-30, 0, -2) },
  { id: 'z_03', pos: new THREE.Vector3(-22, 0, 4) },
  { id: 'z_04', pos: new THREE.Vector3(-16, 0, -6) },
  // Central avenue & crossroad horde
  { id: 'z_05', pos: new THREE.Vector3(-6, 0, 8) },
  { id: 'z_06', pos: new THREE.Vector3(-2, 0, -3) },
  { id: 'z_07', pos: new THREE.Vector3(4, 0, 4) },
  { id: 'z_08', pos: new THREE.Vector3(9, 0, -8) },
  { id: 'z_09', pos: new THREE.Vector3(0, 0, -18) },
  { id: 'z_10', pos: new THREE.Vector3(0, 0, 22) },
  { id: 'z_11', pos: new THREE.Vector3(-8, 0, 32) },
  { id: 'z_12', pos: new THREE.Vector3(10, 0, 28) },
  // Warehouse yard & interior
  { id: 'z_13', pos: new THREE.Vector3(-28, 0, -15) },
  { id: 'z_14', pos: new THREE.Vector3(-20, 0, -16) },
  { id: 'z_15', pos: new THREE.Vector3(-30, 0, -26) },
  { id: 'z_16', pos: new THREE.Vector3(-22, 0, -28) },
  // Medical station yard & interior
  { id: 'z_17', pos: new THREE.Vector3(24, 0, -15) },
  { id: 'z_18', pos: new THREE.Vector3(34, 0, -14) },
  { id: 'z_19', pos: new THREE.Vector3(22, 0, -28) },
  { id: 'z_20', pos: new THREE.Vector3(33, 0, -28) },
  // East avenue & extraction perimeter
  { id: 'z_21', pos: new THREE.Vector3(24, 0, 4) },
  { id: 'z_22', pos: new THREE.Vector3(34, 0, -2) },
  { id: 'z_23', pos: new THREE.Vector3(22, 0, 20) },
  { id: 'z_24', pos: new THREE.Vector3(38, 0, 18) },
];

/**
 * Spawns and manages all 24 Mission 1 zombies across the expanded district.
 */
export class ZombieSpawner {
  constructor(assetManager, scene, physicsSystem, healthSystem, eventBus) {
    this.assetManager = assetManager;
    this.scene = scene;
    this.physics = physicsSystem;
    this.healthSystem = healthSystem;
    this.eventBus = eventBus;

    this.zombies = [];
    this.controllers = [];

    this.eventBus.on('player.noise', (noise) => {
      for (const ai of this.controllers) ai.onNoise(noise);
    });
  }

  spawnAll() {
    this.clear();
    for (const def of ZOMBIE_SPAWN_POINTS) {
      const zombie = new Zombie(def.id, def.pos, this.assetManager, this.scene, this.eventBus);
      const ai = new ZombieAI(zombie, this.physics, this.healthSystem);
      this.zombies.push(zombie);
      this.controllers.push(ai);
    }
  }

  update(deltaTime, playerPosition) {
    for (const ai of this.controllers) {
      ai.update(deltaTime, playerPosition);
    }
  }

  clear() {
    for (const z of this.zombies) z.dispose(this.scene);
    this.zombies = [];
    this.controllers = [];
  }
}
