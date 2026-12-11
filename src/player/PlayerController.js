import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Camera-relative WASD movement, normalized diagonals, sprint/stamina, and noise events.
 */
export class PlayerController {
  constructor(player, inputSystem, physicsSystem, eventBus) {
    this.player = player;
    this.input = inputSystem;
    this.physics = physicsSystem;
    this.eventBus = eventBus;

    this.maxStamina = GAME_CONFIG.player.maxStamina;
    this.stamina = this.maxStamina;
    this.exhausted = false;
    this.sprintNoiseTimer = 0;
  }

  reset(spawnPosition) {
    this.player.position.copy(spawnPosition);
    this.player.yaw = Math.PI;
    this.stamina = this.maxStamina;
    this.exhausted = false;
    this.sprintNoiseTimer = 0;
    this.emitStamina();
  }

  update(deltaTime, cameraYaw, isAiming) {
    const axes = this.input.getMoveAxes();
    const isMoving = axes.x !== 0 || axes.z !== 0;

    if (this.stamina <= 0) {
      this.exhausted = true;
    } else if (this.exhausted && this.stamina >= GAME_CONFIG.player.staminaRecoveryThreshold) {
      this.exhausted = false;
    }

    const wantsSprint = this.input.isSprinting() && isMoving && !isAiming && !this.exhausted;

    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - GAME_CONFIG.player.staminaDrainPerSec * deltaTime);
      this.sprintNoiseTimer -= deltaTime;
      if (this.sprintNoiseTimer <= 0) {
        this.sprintNoiseTimer = 0.4;
        this.eventBus.emit('player.noise', {
          position: this.player.position.clone(),
          radius: 10,
          strength: 0.65,
          sourceType: 'sprint',
        });
      }
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + GAME_CONFIG.player.staminaRegenPerSec * deltaTime);
      this.sprintNoiseTimer = 0;
    }

    this.emitStamina();

    const speed = wantsSprint
      ? GAME_CONFIG.player.sprintSpeed
      : isAiming
        ? GAME_CONFIG.player.walkSpeed * 0.75
        : GAME_CONFIG.player.walkSpeed;

    if (isMoving) {
      const forward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
      const right = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
      const moveDir = new THREE.Vector3()
        .addScaledVector(forward, axes.z)
        .addScaledVector(right, axes.x);
      if (moveDir.lengthSq() > 1e-6) moveDir.normalize();

      this.player.position.addScaledVector(moveDir, speed * deltaTime);
      this.physics.resolveCircleXZ(this.player.position, this.player.radius, this.player.height);

      if (!isAiming) {
        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
        this.player.yaw = lerpAngle(this.player.yaw, targetYaw, Math.min(1, deltaTime * 12));
      }
    }

    if (isAiming) {
      this.player.yaw = lerpAngle(this.player.yaw, cameraYaw + Math.PI, Math.min(1, deltaTime * 16));
    }

    if (isAiming) this.player.playClip('Aim');
    else if (wantsSprint) this.player.playClip('Run');
    else if (isMoving) this.player.playClip('Walk');
    else this.player.playClip('Idle');

    this.player.updateVisual(deltaTime);
  }

  emitStamina() {
    this.eventBus.emit('player.staminaChanged', {
      stamina: this.stamina,
      max: this.maxStamina,
    });
  }
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
