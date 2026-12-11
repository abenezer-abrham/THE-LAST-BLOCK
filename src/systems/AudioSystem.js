/**
 * Procedural Web Audio synthesizer for immediate SFX feedback (no external audio required yet).
 */
export class AudioSystem {
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.masterVolume = 0.7;
    this.ctx = null;

    this.eventBus.on('weapon.shot', () => this.playTone(160, 55, 0.14, 'sawtooth', 0.35));
    this.eventBus.on('weapon.dryFire', () => this.playTone(420, 380, 0.05, 'square', 0.12));
    this.eventBus.on('weapon.reloadStart', () => this.playTone(300, 480, 0.1, 'triangle', 0.15));
    this.eventBus.on('player.damaged', () => this.playTone(120, 65, 0.2, 'sawtooth', 0.3));
    this.eventBus.on('container.searched', () => this.playTone(520, 740, 0.12, 'sine', 0.2));
    this.eventBus.on('door.toggled', () => this.playTone(210, 140, 0.15, 'triangle', 0.2));
  }

  ensureContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
  }

  playTone(startFreq, endFreq, durationSec, type = 'sine', gainPeak = 0.2) {
    if (this.masterVolume <= 0.001) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);

    gain.gain.setValueAtTime(gainPeak * this.masterVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }
}
