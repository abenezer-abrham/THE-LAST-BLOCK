import { GAME_CONFIG } from '../config/gameConfig.js';
import { ITEM_DEFINITIONS } from './InventorySystem.js';

/**
 * Tracks Mission 1 ("The Scavenger Run") objectives directly from InventorySystem.
 */
export class MissionSystem {
  constructor(eventBus, inventorySystem) {
    this.eventBus = eventBus;
    this.inventory = inventorySystem;
    this.requirements = GAME_CONFIG.mission1.requirements;
    this.completed = false;
    this.elapsedSec = 0;
    this.zombiesDefeated = 0;
    this.damageReceived = 0;

    this.eventBus.on('inventory.changed', () => this.emitObjectives());
    this.eventBus.on('zombie.died', () => { this.zombiesDefeated += 1; });
    this.eventBus.on('player.damaged', ({ amount }) => { this.damageReceived += amount; });
  }

  reset() {
    this.completed = false;
    this.elapsedSec = 0;
    this.zombiesDefeated = 0;
    this.damageReceived = 0;
    this.emitObjectives();
  }

  update(deltaTime) {
    if (!this.completed) {
      this.elapsedSec += deltaTime;
    }
  }

  getObjectives() {
    return Object.entries(this.requirements).map(([itemId, required]) => {
      const current = Math.min(this.inventory.getQuantity(itemId), required);
      return {
        itemId,
        name: ITEM_DEFINITIONS[itemId]?.name || itemId,
        current,
        required,
        met: current >= required,
      };
    });
  }

  getMissingObjectives() {
    return this.getObjectives().filter((o) => !o.met);
  }

  canExtract() {
    return this.getMissingObjectives().length === 0;
  }

  completeMission() {
    if (this.completed || !this.canExtract()) return false;
    this.completed = true;
    this.eventBus.emit('mission.completed', {
      missionId: 'mission_1',
      results: {
        objectives: this.getObjectives(),
        zombiesDefeated: this.zombiesDefeated,
        damageReceived: Math.round(this.damageReceived),
        timeTakenSec: this.elapsedSec,
      },
    });
    return true;
  }

  emitObjectives() {
    this.eventBus.emit('mission.objectivesChanged', {
      objectives: this.getObjectives(),
      readyToExtract: this.canExtract(),
    });
  }
}
