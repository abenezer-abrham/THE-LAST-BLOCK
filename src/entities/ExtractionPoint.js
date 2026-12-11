import * as THREE from 'three';
import { Interactable } from './Interactable.js';

/**
 * Mission 1 extraction vehicle/beacon interaction endpoint.
 */
export class ExtractionPoint extends Interactable {
  constructor({ id, position, mesh, missionSystem, eventBus }) {
    super(id, position, mesh);
    this.mission = missionSystem;
    this.eventBus = eventBus;
  }

  getAnchorPosition() {
    return new THREE.Vector3(this.position.x, this.position.y + 1.2, this.position.z);
  }

  getPromptText() {
    return this.mission.canExtract()
      ? 'E — Extract from District'
      : 'E — Extraction (Supplies Missing)';
  }

  interact() {
    if (this.mission.canExtract()) {
      this.mission.completeMission();
      return;
    }
    const missing = this.mission.getMissingObjectives()
      .map((o) => `${o.name}: ${o.current}/${o.required}`)
      .join(' · ');
    this.eventBus.emit('ui.notify', {
      text: `Cannot extract yet — missing: ${missing}`,
      tone: 'warn',
    });
  }
}
