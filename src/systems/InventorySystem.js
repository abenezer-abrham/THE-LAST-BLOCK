import { GAME_CONFIG } from '../config/gameConfig.js';

export const ITEM_DEFINITIONS = {
  food_canned: { id: 'food_canned', name: 'Canned Food', stackable: true, maxStack: 3, missionRequired: true },
  water_bottle: { id: 'water_bottle', name: 'Bottled Water', stackable: true, maxStack: 2, missionRequired: true },
  medical_supplies: { id: 'medical_supplies', name: 'Medical Supplies', stackable: true, maxStack: 2, missionRequired: true },
  battery_pack: { id: 'battery_pack', name: 'Battery Pack', stackable: true, maxStack: 1, missionRequired: true },
  ammo_pistol: { id: 'ammo_pistol', name: 'Ammo', stackable: true, maxStack: 300, missionRequired: false },
  medkit: { id: 'medkit', name: 'Medkit', stackable: true, maxStack: 6, missionRequired: false },
};

/**
 * Authoritative 12-slot inventory system (Section 6.1, 6.2).
 */
export class InventorySystem {
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.maxSlots = GAME_CONFIG.player.inventorySlots;
    this.slots = [];
  }

  reset() {
    this.slots = [];
    this.addItem('medkit', GAME_CONFIG.player.startingMedkits, true);
    this.addItem('ammo_pistol', GAME_CONFIG.weapon.startingReserve, true);
    this.emitChanged();
  }

  /**
   * Attempt to add items. Returns { added, remainder, reason }.
   */
  addItem(itemId, quantity = 1, silent = false) {
    const def = ITEM_DEFINITIONS[itemId];
    if (!def || quantity <= 0) {
      return { added: 0, remainder: quantity, reason: 'invalid_item' };
    }

    let remaining = quantity;

    if (def.stackable) {
      for (const slot of this.slots) {
        if (slot.itemId === itemId && slot.quantity < def.maxStack) {
          const room = def.maxStack - slot.quantity;
          const transfer = Math.min(room, remaining);
          slot.quantity += transfer;
          remaining -= transfer;
          if (remaining === 0) break;
        }
      }
    }

    while (remaining > 0 && this.slots.length < this.maxSlots) {
      const stackCap = def.stackable ? def.maxStack : 1;
      const transfer = Math.min(stackCap, remaining);
      this.slots.push({ itemId, quantity: transfer });
      remaining -= transfer;
    }

    const added = quantity - remaining;
    if (added > 0 && !silent) {
      this.emitChanged();
    }
    return {
      added,
      remainder: remaining,
      reason: remaining > 0 ? 'inventory_full' : null,
    };
  }

  removeItem(itemId, quantity = 1) {
    const def = ITEM_DEFINITIONS[itemId];
    if (!def || def.missionRequired || quantity <= 0) return false;
    if (this.getQuantity(itemId) < quantity) return false;

    let remaining = quantity;
    for (let i = this.slots.length - 1; i >= 0 && remaining > 0; i--) {
      const slot = this.slots[i];
      if (slot.itemId !== itemId) continue;
      const take = Math.min(slot.quantity, remaining);
      slot.quantity -= take;
      remaining -= take;
      if (slot.quantity <= 0) this.slots.splice(i, 1);
    }

    this.emitChanged();
    return true;
  }

  getQuantity(itemId) {
    let total = 0;
    for (const slot of this.slots) {
      if (slot.itemId === itemId) total += slot.quantity;
    }
    return total;
  }

  getSnapshot() {
    return {
      maxSlots: this.maxSlots,
      usedSlots: this.slots.length,
      slots: this.slots.map((s) => ({
        ...s,
        def: ITEM_DEFINITIONS[s.itemId],
      })),
    };
  }

  serialize() {
    return this.slots.map((s) => ({ itemId: s.itemId, quantity: s.quantity }));
  }

  deserialize(savedSlots) {
    if (!Array.isArray(savedSlots)) return;
    this.slots = savedSlots
      .filter((s) => ITEM_DEFINITIONS[s.itemId] && s.quantity > 0)
      .slice(0, this.maxSlots)
      .map((s) => ({ itemId: s.itemId, quantity: s.quantity }));
    this.emitChanged();
  }

  emitChanged() {
    this.eventBus.emit('inventory.changed', this.getSnapshot());
  }
}
