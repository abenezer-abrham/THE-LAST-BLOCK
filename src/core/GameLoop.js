import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * Fixed-cap delta-time animation loop controller.
 */
export class GameLoop {
  constructor(onTick) {
    this.onTick = onTick;
    this.rafId = null;
    this.lastTimeMs = 0;
    this.running = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTimeMs = performance.now();
    const frame = (nowMs) => {
      if (!this.running) return;
      const rawDelta = (nowMs - this.lastTimeMs) / 1000;
      this.lastTimeMs = nowMs;
      const deltaTime = Math.min(Math.max(rawDelta, 0), GAME_CONFIG.loop.maxDeltaSec);
      this.onTick(deltaTime);
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
