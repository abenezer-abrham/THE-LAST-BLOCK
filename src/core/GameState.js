export const STATES = Object.freeze({
  MAIN_MENU: 'MainMenu',
  LOADING: 'Loading',
  PLAYING: 'Playing',
  PAUSED: 'Paused',
  GAME_OVER: 'GameOver',
  VICTORY: 'Victory',
});

const VALID_TRANSITIONS = {
  [STATES.MAIN_MENU]: new Set([STATES.LOADING, STATES.PLAYING]),
  [STATES.LOADING]: new Set([STATES.PLAYING, STATES.MAIN_MENU]),
  [STATES.PLAYING]: new Set([STATES.PAUSED, STATES.GAME_OVER, STATES.VICTORY]),
  [STATES.PAUSED]: new Set([STATES.PLAYING, STATES.LOADING, STATES.MAIN_MENU]),
  [STATES.GAME_OVER]: new Set([STATES.LOADING, STATES.MAIN_MENU]),
  [STATES.VICTORY]: new Set([STATES.LOADING, STATES.MAIN_MENU]),
};

/**
 * Authoritative game state machine enforcing Section 9 invariants.
 */
export class GameState {
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.current = STATES.MAIN_MENU;
  }

  getState() {
    return this.current;
  }

  isPlaying() {
    return this.current === STATES.PLAYING;
  }

  transitionTo(nextState) {
    if (nextState === this.current) return true;
    const allowed = VALID_TRANSITIONS[this.current];
    if (!allowed || !allowed.has(nextState)) {
      console.warn(`Invalid state transition: ${this.current} -> ${nextState}`);
      return false;
    }
    const previous = this.current;
    this.current = nextState;
    this.eventBus.emit('game.stateChanged', { previous, current: nextState });
    return true;
  }
}
