import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig.js';

export const ZOMBIE_STATES = Object.freeze({
  WANDER: 'Wander',
  INVESTIGATE: 'Investigate',
  CHASE: 'Chase',
  ATTACK: 'Attack',
  DEAD: 'Dead',
});

/**
 * Zombie 4-state AI (Wander, Investigate, Chase, Attack, Dead) with FOV + LOS + sound.
 */
export class ZombieAI {
  constructor(zombie, physicsSystem, healthSystem) {
    this.zombie = zombie;
    this.physics = physicsSystem;
    this.healthSystem = healthSystem;

    this.state = ZOMBIE_STATES.WANDER;
    this.targetPoint = zombie.homePosition.clone();
    this.waitTimer = 1.0 + Math.random() * 2.0;
    this.investigateTimer = 0;
    this.attackCooldown = 0;
  }

  onNoise(noiseEvent) {
    if (this.zombie.isDead) return;
    if (this.state === ZOMBIE_STATES.CHASE || this.state === ZOMBIE_STATES.ATTACK) return;
    const dist = this.zombie.position.distanceTo(noiseEvent.position);
    const effectiveRange = Math.min(GAME_CONFIG.zombie.hearingRange, noiseEvent.radius || 18);
    if (dist <= effectiveRange) {
      this.targetPoint.copy(noiseEvent.position);
      this.investigateTimer = 4.0;
      this.state = ZOMBIE_STATES.INVESTIGATE;
    }
  }

  update(deltaTime, playerPosition) {
    if (this.zombie.isDead) {
      this.state = ZOMBIE_STATES.DEAD;
      this.zombie.updateVisual(deltaTime);
      return;
    }

    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - deltaTime);
    }

    const canSee = this.canSeePlayer(playerPosition);
    const distToPlayer = this.zombie.position.distanceTo(playerPosition);

    if (canSee) {
      this.targetPoint.copy(playerPosition);
      this.state = distToPlayer <= GAME_CONFIG.zombie.attackRange
        ? ZOMBIE_STATES.ATTACK
        : ZOMBIE_STATES.CHASE;
    } else if (this.state === ZOMBIE_STATES.CHASE || this.state === ZOMBIE_STATES.ATTACK) {
      this.investigateTimer = 3.5;
      this.state = ZOMBIE_STATES.INVESTIGATE;
    }

    switch (this.state) {
      case ZOMBIE_STATES.WANDER:
        this.updateWander(deltaTime);
        break;
      case ZOMBIE_STATES.INVESTIGATE:
        this.updateInvestigate(deltaTime);
        break;
      case ZOMBIE_STATES.CHASE:
        this.moveToward(playerPosition, GAME_CONFIG.zombie.moveSpeed * 1.15, deltaTime);
        this.zombie.playClip('Chase');
        break;
      case ZOMBIE_STATES.ATTACK:
        this.facePoint(playerPosition, deltaTime);
        if (this.attackCooldown <= 0 && distToPlayer <= GAME_CONFIG.zombie.attackRange + 0.2) {
          this.attackCooldown = GAME_CONFIG.zombie.attackCooldownSec;
          this.healthSystem.applyDamage(GAME_CONFIG.zombie.attackDamage, this.zombie.id);
          this.zombie.playClip('Attack');
        }
        break;
    }

    this.zombie.updateVisual(deltaTime);
  }

  canSeePlayer(playerPosition) {
    const toPlayer = new THREE.Vector3().subVectors(playerPosition, this.zombie.position);
    toPlayer.y = 0;
    const dist = toPlayer.length();
    if (dist > GAME_CONFIG.zombie.visualRange) return false;
    if (dist < 1.2) return this.hasEyeLOS(playerPosition);

    toPlayer.divideScalar(dist);
    const forward = new THREE.Vector3(Math.sin(this.zombie.yaw), 0, Math.cos(this.zombie.yaw));
    if (forward.dot(toPlayer) < 0.25) return false;

    return this.hasEyeLOS(playerPosition);
  }

  hasEyeLOS(playerPosition) {
    const from = this.zombie.position.clone().setY(1.45);
    const to = playerPosition.clone().setY(1.3);
    return this.physics.hasLineOfSight(from, to);
  }

  updateWander(deltaTime) {
    const dist = this.zombie.position.distanceTo(this.targetPoint);
    if (dist < 0.6) {
      this.zombie.playClip('Idle');
      this.waitTimer -= deltaTime;
      if (this.waitTimer <= 0) {
        const angle = Math.random() * Math.PI * 2;
        const r = 2 + Math.random() * 4;
        this.targetPoint.set(
          this.zombie.homePosition.x + Math.cos(angle) * r,
          0,
          this.zombie.homePosition.z + Math.sin(angle) * r
        );
        this.waitTimer = 1.5 + Math.random() * 2.5;
      }
      return;
    }
    this.moveToward(this.targetPoint, GAME_CONFIG.zombie.moveSpeed * 0.6, deltaTime);
    this.zombie.playClip('Wander');
  }

  updateInvestigate(deltaTime) {
    const dist = this.zombie.position.distanceTo(this.targetPoint);
    if (dist > 0.7) {
      this.moveToward(this.targetPoint, GAME_CONFIG.zombie.moveSpeed * 0.85, deltaTime);
      this.zombie.playClip('Wander');
      return;
    }
    this.zombie.playClip('Idle');
    this.investigateTimer -= deltaTime;
    if (this.investigateTimer <= 0) {
      this.targetPoint.copy(this.zombie.homePosition);
      this.state = ZOMBIE_STATES.WANDER;
    }
  }

  moveToward(point, speed, deltaTime) {
    const dir = new THREE.Vector3(point.x - this.zombie.position.x, 0, point.z - this.zombie.position.z);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.divideScalar(len);

    this.zombie.position.addScaledVector(dir, speed * deltaTime);
    this.physics.resolveCircleXZ(this.zombie.position, this.zombie.radius, this.zombie.height);
    this.facePoint(point, deltaTime);
  }

  facePoint(point, deltaTime) {
    const targetYaw = Math.atan2(point.x - this.zombie.position.x, point.z - this.zombie.position.z);
    let diff = ((targetYaw - this.zombie.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    this.zombie.yaw += diff * Math.min(1, deltaTime * 8);
  }
}
