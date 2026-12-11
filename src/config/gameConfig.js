/**
 * Centralized gameplay and technical configuration values (Sections 5, 6, 7).
 */
export const GAME_CONFIG = {
  world: {
    unitScaleMeters: 1,
    skyColor: 0x161d26,
    fogColor: 0x161d26,
    fogNear: 24,
    fogFar: 90,
  },
  player: {
    maxHealth: 100,
    maxStamina: 100,
    walkSpeed: 3.5,
    sprintSpeed: 5.5,
    staminaRegenPerSec: 15,
    staminaDrainPerSec: 25,
    staminaRecoveryThreshold: 15,
    startingMedkits: 1,
    medkitHealAmount: 40,
    interactionRadius: 2.0,
    inventorySlots: 12,
  },
  weapon: {
    magazineCapacity: 30,
    startingReserve: 150,
    damagePerHit: 35,
    reloadDurationSec: 2.0,
    pistol: {
      id: 'pistol',
      name: 'Pistol',
      magCapacity: 30,
      damage: 35,
      fireIntervalSec: 0.22,
      reloadSec: 2.0,
      auto: false,
    },
    machineGun: {
      id: 'machine_gun',
      name: 'Machine Gun',
      magCapacity: 45,
      damage: 22,
      fireIntervalSec: 0.09,
      reloadSec: 2.4,
      auto: true,
    },
  },
  zombie: {
    maxHealth: 100,
    moveSpeed: 2.0,
    visualRange: 12,
    hearingRange: 18,
    attackRange: 1.5,
    attackDamage: 15,
    attackCooldownSec: 1.5,
  },
  mission1: {
    requirements: {
      food_canned: 3,
      water_bottle: 2,
      medical_supplies: 2,
      battery_pack: 1,
    },
  },
  loop: {
    maxDeltaSec: 0.1,
  },
};
