import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Dual-weapon system (Pistol + Machine Gun) with shared reserve ammo from InventorySystem.
 */
export class WeaponSystem {
  constructor(eventBus, physicsSystem, inventorySystem) {
    this.eventBus = eventBus;
    this.physics = physicsSystem;
    this.inventory = inventorySystem;

    this.weapons = {
      pistol: { ...GAME_CONFIG.weapon.pistol, magazine: GAME_CONFIG.weapon.pistol.magCapacity },
      machine_gun: { ...GAME_CONFIG.weapon.machineGun, magazine: GAME_CONFIG.weapon.machineGun.magCapacity },
    };
    this.activeId = 'machine_gun';
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;

    this.eventBus.on('inventory.changed', () => this.emitState());
  }

  get active() {
    return this.weapons[this.activeId];
  }

  get magazine() {
    return this.active.magazine;
  }

  get reserve() {
    return this.inventory.getQuantity('ammo_pistol');
  }

  reset() {
    this.weapons.pistol.magazine = this.weapons.pistol.magCapacity;
    this.weapons.machine_gun.magazine = this.weapons.machine_gun.magCapacity;
    this.activeId = 'machine_gun';
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.emitState();
  }

  switchWeapon(id) {
    if (!this.weapons[id] || this.activeId === id || this.reloading) return;
    this.activeId = id;
    this.fireCooldown = 0.1;
    this.emitState();
  }

  toggleWeapon() {
    this.switchWeapon(this.activeId === 'machine_gun' ? 'pistol' : 'machine_gun');
  }

  update(deltaTime) {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - deltaTime);
    if (this.reloading) {
      this.reloadTimer -= deltaTime;
      if (this.reloadTimer <= 0) this.completeReload();
    }
  }

  shoot(camera, playerPosition, zombies) {
    const w = this.active;
    if (this.reloading || this.fireCooldown > 0) return false;
    if (w.magazine <= 0) {
      this.eventBus.emit('weapon.dryFire');
      this.eventBus.emit('ui.notify', { text: 'Empty mag — press R to reload.', tone: 'warn' });
      return false;
    }

    w.magazine -= 1;
    this.fireCooldown = w.fireIntervalSec;

    const origin = camera.position.clone();
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);

    const aliveZombieMeshes = zombies.filter((z) => !z.isDead).map((z) => z.hitMesh);
    const hits = this.physics.raycast(origin, direction, 95, aliveZombieMeshes);
    let hitZombie = null;
    let hitPoint = origin.clone().addScaledVector(direction, 95);

    if (hits.length > 0) {
      hitPoint = hits[0].point;
      const zombieId = hits[0].object.userData?.zombieId;
      if (zombieId) {
        hitZombie = zombies.find((z) => z.id === zombieId && !z.isDead) || null;
      }
    }

    if (hitZombie) hitZombie.takeDamage(w.damage);

    this.eventBus.emit('weapon.shot', {
      position: playerPosition.clone(),
      direction,
      hitPoint,
      hitZombie: Boolean(hitZombie),
      weaponId: w.id,
    });
    this.eventBus.emit('player.noise', {
      position: playerPosition.clone(),
      radius: GAME_CONFIG.zombie.hearingRange,
      strength: 1.0,
      sourceType: 'gunshot',
    });

    this.emitState();
    return true;
  }

  startReload() {
    const w = this.active;
    if (this.reloading || w.magazine >= w.magCapacity) return false;
    if (this.reserve <= 0) {
      this.eventBus.emit('ui.notify', { text: 'No reserve ammo left.', tone: 'warn' });
      return false;
    }
    this.reloading = true;
    this.reloadTimer = w.reloadSec;
    this.eventBus.emit('weapon.reloadStart');
    this.emitState();
    return true;
  }

  completeReload() {
    const w = this.active;
    const needed = w.magCapacity - w.magazine;
    const transfer = Math.min(needed, this.reserve);
    if (transfer > 0 && this.inventory.removeItem('ammo_pistol', transfer)) {
      w.magazine += transfer;
    }
    this.reloading = false;
    this.reloadTimer = 0;
    this.eventBus.emit('weapon.reloadEnd');
    this.emitState();
  }

  getAmmoState() {
    const w = this.active;
    return {
      weaponName: w.name,
      weaponId: w.id,
      auto: w.auto,
      magazine: w.magazine,
      capacity: w.magCapacity,
      reserve: this.reserve,
      reloading: this.reloading,
    };
  }

  setAmmoState(mag) {
    this.active.magazine = Math.max(0, Math.min(this.active.magCapacity, mag));
    this.reloading = false;
    this.reloadTimer = 0;
    this.emitState();
  }

  emitState() {
    this.eventBus.emit('weapon.ammoChanged', this.getAmmoState());
  }
}
