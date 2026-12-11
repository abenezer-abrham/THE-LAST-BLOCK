/**
 * Inventory overlay reading directly from InventorySystem (Section 8.5).
 */
export class InventoryUI {
  constructor(eventBus, inventorySystem, onClose) {
    this.inventory = inventorySystem;
    this.root = document.getElementById('inventory-modal');
    this.grid = document.getElementById('inventory-grid');
    this.capacityLabel = document.getElementById('inventory-capacity');
    document.getElementById('btn-close-inventory').addEventListener('click', () => onClose());

    eventBus.on('inventory.changed', () => {
      if (!this.root.classList.contains('hidden')) this.render();
    });
  }

  setVisible(visible) {
    this.root.classList.toggle('hidden', !visible);
    if (visible) this.render();
  }

  isOpen() {
    return !this.root.classList.contains('hidden');
  }

  render() {
    const snap = this.inventory.getSnapshot();
    this.capacityLabel.textContent = `${snap.usedSlots} / ${snap.maxSlots} slots`;
    this.grid.innerHTML = '';

    for (let i = 0; i < snap.maxSlots; i++) {
      const slotEl = document.createElement('div');
      const slot = snap.slots[i];
      if (!slot) {
        slotEl.className = 'inv-slot empty';
        slotEl.textContent = 'Empty';
      } else {
        slotEl.className = `inv-slot ${slot.def.missionRequired ? 'mission' : 'optional'}`;
        slotEl.innerHTML = `
          <div class="inv-name">${slot.def.name}</div>
          <div class="inv-meta">x${slot.quantity} · ${slot.def.missionRequired ? 'Mission' : 'Supply'}</div>
        `;
      }
      this.grid.appendChild(slotEl);
    }
  }
}
