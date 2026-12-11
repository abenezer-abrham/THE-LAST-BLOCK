import * as THREE from 'three';

/**
 * Third-person follow & over-the-shoulder aim camera with wall collision avoidance.
 */
export class ThirdPersonCamera {
  constructor(camera, inputSystem, physicsSystem) {
    this.camera = camera;
    this.input = inputSystem;
    this.physics = physicsSystem;

    this.yaw = 0;
    this.pitch = 0.25;
    this.currentLookAt = new THREE.Vector3();
    this.currentPos = new THREE.Vector3();
    this.currentDist = 4.4;
    this.currentShoulder = 0.45;
    this.currentFov = 60;
    this.initialized = false;
  }

  reset(playerPosition) {
    this.yaw = 0;
    this.pitch = 0.25;
    this.initialized = false;
    this.update(0.016, playerPosition, false);
  }

  update(deltaTime, playerPosition, isAiming) {
    const { dx, dy } = this.input.consumeLookDelta();
    this.yaw -= dx;
    this.pitch = Math.max(-0.45, Math.min(0.95, this.pitch + dy));

    const targetDist = isAiming ? 2.25 : 4.4;
    const targetShoulder = isAiming ? 0.7 : 0.42;
    const targetFov = isAiming ? 50 : 60;

    const blend = Math.min(1, deltaTime * 14);
    this.currentDist = THREE.MathUtils.lerp(this.currentDist, targetDist, blend);
    this.currentShoulder = THREE.MathUtils.lerp(this.currentShoulder, targetShoulder, blend);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, blend);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const pivot = new THREE.Vector3(
      playerPosition.x,
      playerPosition.y + 1.48,
      playerPosition.z
    );

    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const back = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    );

    const desiredPos = pivot
      .clone()
      .addScaledVector(right, this.currentShoulder)
      .addScaledVector(back, this.currentDist);

    // Prevent camera from clipping through solid walls/geometry
    const toCam = new THREE.Vector3().subVectors(desiredPos, pivot);
    const maxDist = toCam.length();
    if (maxDist > 0.1) {
      const dir = toCam.clone().divideScalar(maxDist);
      const hits = this.physics.raycast(pivot, dir, maxDist);
      if (hits.length > 0) {
        const safeDist = Math.max(0.45, hits[0].distance - 0.25);
        desiredPos.copy(pivot).addScaledVector(dir, safeDist);
      }
    }

    const lookTarget = pivot
      .clone()
      .addScaledVector(right, this.currentShoulder * 0.85)
      .addScaledVector(back, -4);

    if (!this.initialized) {
      this.currentPos.copy(desiredPos);
      this.currentLookAt.copy(lookTarget);
      this.initialized = true;
    } else {
      const camFollow = Math.min(1, deltaTime * 18);
      this.currentPos.lerp(desiredPos, camFollow);
      this.currentLookAt.lerp(lookTarget, camFollow);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }
}
