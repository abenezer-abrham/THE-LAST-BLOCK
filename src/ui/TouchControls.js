/**
 * Mobile Chrome touch controls: virtual left thumbstick, right-half camera drag,
 * and dedicated action buttons (Fire, Aim, Sprint, Reload, Interact, Medkit, Weapon, Bag).
 */
export class TouchControls {
  constructor(inputSystem, eventBus) {
    this.input = inputSystem;
    this.eventBus = eventBus;
    this.root = document.getElementById('touch-controls');
    this.stickZone = document.getElementById('touch-stick-zone');
    this.stickKnob = document.getElementById('touch-stick-knob');
    this.lookZone = document.getElementById('touch-look-zone');

    this.isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    this.stickTouchId = null;
    this.lookTouchId = null;
    this.lastLook = { x: 0, y: 0 };

    this.bindControls();
  }

  setVisible(playing) {
    this.root.classList.toggle('hidden', !playing || !this.isTouchDevice);
  }

  bindControls() {
    // Left virtual joystick
    this.stickZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.stickTouchId !== null) return;
      const t = e.changedTouches[0];
      this.stickTouchId = t.identifier;
      this.updateStick(t);
    }, { passive: false });

    this.stickZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.stickTouchId) this.updateStick(t);
      }
    }, { passive: false });

    const resetStick = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.stickTouchId) {
          this.stickTouchId = null;
          this.input.setVirtualMove(0, 0);
          this.stickKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    this.stickZone.addEventListener('touchend', resetStick);
    this.stickZone.addEventListener('touchcancel', resetStick);

    // Right-side camera look drag
    this.lookZone.addEventListener('touchstart', (e) => {
      if (this.lookTouchId !== null) return;
      const t = e.changedTouches[0];
      this.lookTouchId = t.identifier;
      this.lastLook = { x: t.clientX, y: t.clientY };
    }, { passive: true });

    this.lookZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          const dx = t.clientX - this.lastLook.x;
          const dy = t.clientY - this.lastLook.y;
          this.lastLook = { x: t.clientX, y: t.clientY };
          this.input.addTouchLookDelta(dx * 1.4, dy * 1.4);
        }
      }
    }, { passive: false });

    const resetLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) this.lookTouchId = null;
      }
    };
    this.lookZone.addEventListener('touchend', resetLook);
    this.lookZone.addEventListener('touchcancel', resetLook);

    // Hold buttons: Fire, Aim, Sprint
    const bindHold = (id, onChange) => {
      const el = document.getElementById(id);
      el.addEventListener('touchstart', (e) => { e.preventDefault(); el.classList.add('active'); onChange(true); }, { passive: false });
      const end = (e) => { e.preventDefault(); el.classList.remove('active'); onChange(false); };
      el.addEventListener('touchend', end, { passive: false });
      el.addEventListener('touchcancel', end, { passive: false });
    };

    bindHold('tbtn-fire', (down) => {
      this.input.virtualFire = down;
      if (down) this.eventBus.emit('input.shoot');
    });
    bindHold('tbtn-aim', (down) => { this.input.virtualAim = down; });
    bindHold('tbtn-sprint', (down) => { this.input.virtualSprint = down; });

    // Tap buttons
    const bindTap = (id, eventName) => {
      const el = document.getElementById(id);
      el.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.eventBus.emit(eventName);
      }, { passive: false });
    };
    bindTap('tbtn-interact', 'input.interact');
    bindTap('tbtn-reload', 'input.reload');
    bindTap('tbtn-medkit', 'input.useMedkit');
    bindTap('tbtn-weapon', 'input.toggleWeapon');
    bindTap('tbtn-bag', 'input.toggleInventory');
  }

  updateStick(touch) {
    const rect = this.stickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;

    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.input.setVirtualMove(dx / maxR, -dy / maxR);
  }
}
