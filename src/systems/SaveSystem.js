const SAVE_KEY = 'the_last_block_save_v1';
const SAVE_VERSION = 1;

/**
 * Plain-data save/continue persistence (Section 9.3). Never stores Three.js refs.
 */
export class SaveSystem {
  hasSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return parsed && parsed.version === SAVE_VERSION && parsed.missionId === 'mission_1';
    } catch {
      return false;
    }
  }

  save(data) {
    const payload = {
      version: SAVE_VERSION,
      missionId: 'mission_1',
      savedAt: Date.now(),
      ...data,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  }

  load() {
    if (!this.hasSave()) return null;
    try {
      return JSON.parse(localStorage.getItem(SAVE_KEY));
    } catch {
      return null;
    }
  }

  clear() {
    localStorage.removeItem(SAVE_KEY);
  }
}
