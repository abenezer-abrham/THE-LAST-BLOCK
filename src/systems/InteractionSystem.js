import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Selects closest valid interactable within range & clear line-of-sight (Section 6.3).
 */
export class InteractionSystem {
  constructor(eventBus, physicsSystem) {
    this.eventBus = eventBus;
    this.physics = physicsSystem;
    this.interactables = [];
    this.currentTarget = null;
    this.lastPrompt = null;
    this.radius = GAME_CONFIG.player.interactionRadius;
  }

  setInteractables(list) {
    this.interactables = list;
    this.currentTarget = null;
    this.lastPrompt = null;
  }

  update(playerPosition) {
    const eye = playerPosition.clone();
    eye.y += 1.2;

    let best = null;
    let bestDistSq = this.radius * this.radius;

    for (const item of this.interactables) {
      if (!item.canInteract()) continue;
      const anchor = item.getAnchorPosition();
      const dx = anchor.x - playerPosition.x;
      const dz = anchor.z - playerPosition.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > bestDistSq) continue;

      if (!this.physics.hasLineOfSight(eye, anchor, [item.mesh])) continue;
      bestDistSq = distSq;
      best = item;
    }

    const promptText = best ? best.getPromptText() : null;
    if (best !== this.currentTarget || promptText !== this.lastPrompt) {
      this.currentTarget = best;
      this.lastPrompt = promptText;
      this.eventBus.emit('interaction.targetChanged', {
        targetId: best ? best.id : null,
        promptText,
      });
    }
  }

  triggerInteraction() {
    if (!this.currentTarget) return false;
    this.currentTarget.interact();
    const updatedPrompt = this.currentTarget.getPromptText();
    if (updatedPrompt !== this.lastPrompt) {
      this.lastPrompt = updatedPrompt;
      this.eventBus.emit('interaction.targetChanged', {
        targetId: this.currentTarget.id,
        promptText: updatedPrompt,
      });
    }
    return true;
  }
}
