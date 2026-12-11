/**
 * Lightweight typed-by-convention publish/subscribe bus for decoupled systems.
 */
export class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  /** Subscribe to an event; returns an unsubscribe function. */
  on(eventName, handler) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }
    this.listeners.get(eventName).add(handler);
    return () => this.off(eventName, handler);
  }

  /** Remove a specific event handler. */
  off(eventName, handler) {
    const set = this.listeners.get(eventName);
    if (set) set.delete(handler);
  }

  /** Emit an event payload to all subscribers. */
  emit(eventName, payload) {
    const set = this.listeners.get(eventName);
    if (!set) return;
    for (const handler of set) {
      handler(payload);
    }
  }

  /** Clear all listeners on disposal. */
  clear() {
    this.listeners.clear();
  }
}
