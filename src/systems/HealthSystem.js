import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Authoritative player health, medkit healing, and single-fire death handling.
 */
export class HealthSystem {
  constructor(eventBus, inventorySystem) {
    this.eventBus = eventBus;
    this.inventory = inventorySystem;
    this.maxHealth = GAME_CONFIG.player.maxHealth;
    this.health = this.maxHealth;
    this.isDead = false;
  }

  reset() {
    this.health = this.maxHealth;
    this.isDead = false;
    this.eventBus.emit('player.healthChanged', { health: this.health, max: this.maxHealth });
  }

  getHealth() {
    return this.health;
  }

  applyDamage(amount, sourceId = 'zombie') {
    if (this.isDead || amount <= 0) return;
    this.health = Math.max(0, this.health - amount);
    this.eventBus.emit('player.damaged', {
      amount,
      healthRemaining: this.health,
      sourceId,
    });
    this.eventBus.emit('player.healthChanged', { health: this.health, max: this.maxHealth });

    if (this.health === 0) {
      this.isDead = true;
      this.eventBus.emit('player.died', { cause: sourceId });
    }
  }

  useMedkit() {
    if (this.isDead) return false;
    if (this.health >= this.maxHealth) {
      this.eventBus.emit('ui.notify', { text: 'Health is already full.', tone: 'warn' });
      return false;
    }
    if (this.inventory.getQuantity('medkit') <= 0) {
      this.eventBus.emit('ui.notify', { text: 'No medkits available.', tone: 'warn' });
      return false;
    }
    if (!this.inventory.removeItem('medkit', 1)) return false;

    this.health = Math.min(this.maxHealth, this.health + GAME_CONFIG.player.medkitHealAmount);
    this.eventBus.emit('player.healed', { health: this.health });
    this.eventBus.emit('player.healthChanged', { health: this.health, max: this.maxHealth });
    this.eventBus.emit('ui.notify', { text: `Used Medkit (+${GAME_CONFIG.player.medkitHealAmount} HP)`, tone: 'good' });
    return true;
  }

  setHealth(value) {
    this.health = Math.max(0, Math.min(this.maxHealth, value));
    this.isDead = this.health === 0;
    this.eventBus.emit('player.healthChanged', { health: this.health, max: this.maxHealth });
  }
}
