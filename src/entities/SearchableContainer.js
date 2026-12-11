import * as THREE from 'three';
import { Interactable } from './Interactable.js';
import { ITEM_DEFINITIONS } from '../systems/InventorySystem.js';

/**
 * Searchable crate/cabinet with deterministic loot and full-inventory safety.
 */
export class SearchableContainer extends Interactable {
  constructor({ id, label, position, mesh, mixer, actions, loot, eventBus, inventory }) {
    super(id, position, mesh);
    this.label = label;
    this.mixer = mixer || null;
    this.actions = actions || new Map();
    this.remainingLoot = loot.map((entry) => ({ ...entry }));
    this.searched = false;
    this.openedVisual = false;
    this.eventBus = eventBus;
    this.inventory = inventory;
  }

  canInteract() {
    return true;
  }

  getPromptText() {
    if (this.searched) return `${this.label} (Searched)`;
    if (this.openedVisual && this.remainingLoot.length > 0) return `E — Take remaining loot (${this.label})`;
    return `E — Search ${this.label}`;
  }

  interact() {
    if (this.searched) {
      this.eventBus.emit('ui.notify', { text: `${this.label} is already empty.`, tone: 'info' });
      return;
    }

    this.triggerOpenVisual();

    if (this.remainingLoot.length === 0) {
      this.searched = true;
      this.eventBus.emit('container.searched', { containerId: this.id, lootGranted: [] });
      this.eventBus.emit('ui.notify', { text: `${this.label} was empty.`, tone: 'info' });
      return;
    }

    const granted = [];
    const leftover = [];

    for (const entry of this.remainingLoot) {
      const res = this.inventory.addItem(entry.itemId, entry.quantity);
      if (res.added > 0) {
        granted.push(`${res.added}x ${ITEM_DEFINITIONS[entry.itemId]?.name || entry.itemId}`);
      }
      if (res.remainder > 0) {
        leftover.push({ itemId: entry.itemId, quantity: res.remainder });
      }
    }

    this.remainingLoot = leftover;
    if (leftover.length === 0) {
      this.searched = true;
      this.eventBus.emit('container.searched', { containerId: this.id, lootGranted: granted });
      this.eventBus.emit('ui.notify', { text: `Collected: ${granted.join(', ')}`, tone: 'good' });
    } else if (granted.length > 0) {
      this.eventBus.emit('container.searched', { containerId: this.id, lootGranted: granted });
      this.eventBus.emit('ui.notify', {
        text: `Inventory full! Collected ${granted.join(', ')}; some items remain.`,
        tone: 'warn',
      });
    } else {
      this.eventBus.emit('ui.notify', { text: 'Inventory full! Cannot collect items.', tone: 'warn' });
    }
  }

  triggerOpenVisual() {
    if (this.openedVisual) return;
    this.openedVisual = true;
    const openClip = this.actions.get('Open');
    if (openClip) {
      openClip.setLoop(THREE.LoopOnce);
      openClip.clampWhenFinished = true;
      openClip.reset().play();
      return;
    }
    const lid = this.mesh.getObjectByName('placeholder-lid');
    if (lid) {
      lid.rotation.x = -1.1;
      lid.position.y += 0.1;
    }
  }

  serialize() {
    return {
      id: this.id,
      searched: this.searched,
      openedVisual: this.openedVisual,
      remainingLoot: this.remainingLoot,
    };
  }

  deserialize(state) {
    if (!state) return;
    this.searched = Boolean(state.searched);
    this.remainingLoot = Array.isArray(state.remainingLoot) ? state.remainingLoot : [];
    if (state.openedVisual) this.triggerOpenVisual();
  }
}
