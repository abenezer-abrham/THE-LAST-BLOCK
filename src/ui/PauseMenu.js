/**
 * Pause Menu overlay (Section 8.4).
 */
export class PauseMenu {
  constructor({ onResume, onRestart, onMainMenu, onOpenSettings, onOpenControls }) {
    this.root = document.getElementById('pause-menu');
    document.getElementById('btn-resume').addEventListener('click', () => onResume());
    document.getElementById('btn-restart').addEventListener('click', () => onRestart());
    document.getElementById('btn-to-menu').addEventListener('click', () => onMainMenu());
    document.getElementById('btn-pause-settings').addEventListener('click', () => onOpenSettings());
    document.getElementById('btn-pause-controls').addEventListener('click', () => onOpenControls());
  }

  setVisible(visible) {
    this.root.classList.toggle('hidden', !visible);
  }
}
