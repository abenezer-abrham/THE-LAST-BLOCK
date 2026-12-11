import * as THREE from 'three';
import { Interactable } from './Interactable.js';

/**
 * Explicit open/closed/locked door toggling both visuals and collision.
 */
export class Door extends Interactable {
  constructor({ id, label, position, pivotGroup, colliderId, physics, eventBus, state = 'closed', openAngle = Math.PI * 0.48 }) {
    super(id, position, pivotGroup);
    this.label = label || 'Door';
    this.pivotGroup = pivotGroup;
    this.colliderId = colliderId;
    this.physics = physics;
    this.eventBus = eventBus;
    this.state = state; // 'closed' | 'open' | 'locked'
    this.openAngle = openAngle;
    this.closedAngle = pivotGroup.rotation.y;
    this.applyState();
  }

  getAnchorPosition() {
    return new THREE.Vector3(this.position.x, this.position.y + 1.1, this.position.z);
  }

  getPromptText() {
    if (this.state === 'locked') return `E — ${this.label} (Locked)`;
    if (this.state === 'open') return `E — Close ${this.label}`;
    return `E — Open ${this.label}`;
  }

  interact() {
    if (this.state === 'locked') {
      this.eventBus.emit('ui.notify', { text: `${this.label} is locked from the other side.`, tone: 'warn' });
      return;
    }
    this.state = this.state === 'open' ? 'closed' : 'open';
    this.applyState();
    this.eventBus.emit('door.toggled', { doorId: this.id, state: this.state });
  }

  applyState() {
    const isOpen = this.state === 'open';
    this.pivotGroup.rotation.y = isOpen ? this.closedAngle + this.openAngle : this.closedAngle;
    this.physics.setColliderEnabled(this.colliderId, !isOpen);
  }

  serialize() {
    return { id: this.id, state: this.state };
  }

  deserialize(saved) {
    if (saved && saved.state) {
      this.state = saved.state;
      this.applyState();
    }
  }
}
