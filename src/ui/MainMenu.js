/**
 * Main Menu + Settings + Controls screens (Section 8.2, 8.3).
 */
export class MainMenu {
  constructor({ onNewGame, onContinue, hasSave, onOpenSettings, onOpenControls }) {
    this.root = document.getElementById('main-menu');
    this.btnNew = document.getElementById('btn-new-game');
    this.btnContinue = document.getElementById('btn-continue');
    this.btnSettings = document.getElementById('btn-menu-settings');
    this.btnControls = document.getElementById('btn-menu-controls');
    this.hasSave = hasSave;

    this.btnNew.addEventListener('click', () => onNewGame());
    this.btnContinue.addEventListener('click', () => onContinue());
    this.btnSettings.addEventListener('click', () => onOpenSettings());
    this.btnControls.addEventListener('click', () => onOpenControls());
    this.refreshContinue();
  }

  refreshContinue() {
    this.btnContinue.classList.toggle('hidden', !this.hasSave());
  }

  setVisible(visible) {
    this.root.classList.toggle('hidden', !visible);
    if (visible) this.refreshContinue();
  }
}
