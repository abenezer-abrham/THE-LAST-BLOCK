/**
 * Centralized keyboard, mouse, and touch-bridge input handler.
 */
export class InputSystem {
  constructor(eventBus, domElement, canAcceptGameplayInput) {
    this.eventBus = eventBus;
    this.domElement = domElement;
    this.canAcceptGameplayInput = canAcceptGameplayInput;

    this.keys = new Set();
    this.mouseButtons = new Set();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.sensitivity = 0.0022;
    this.pointerLocked = false;

    // Mobile / virtual touch state
    this.virtualMove = { x: 0, z: 0 };
    this.virtualSprint = false;
    this.virtualAim = false;
    this.virtualFire = false;

    this.bindEvents();
  }

  setSensitivity(value) {
    this.sensitivity = 0.0008 + value * 0.003;
  }

  setVirtualMove(x, z) {
    this.virtualMove.x = x;
    this.virtualMove.z = z;
  }

  addTouchLookDelta(dx, dy) {
    this.mouseDeltaX += dx;
    this.mouseDeltaY += dy;
  }

  bindEvents() {
    this._onKeyDown = (e) => {
      if (e.code === 'Tab') e.preventDefault();

      if (e.code === 'Escape' && !e.repeat) {
        this.eventBus.emit('input.escape');
        return;
      }

      if (e.code === 'Tab' && !e.repeat) {
        this.eventBus.emit('input.toggleInventory');
        return;
      }

      if (!this.canAcceptGameplayInput()) return;

      this.keys.add(e.code);
      if (e.repeat) return;

      if (e.code === 'KeyE') this.eventBus.emit('input.interact');
      else if (e.code === 'KeyR') this.eventBus.emit('input.reload');
      else if (e.code === 'KeyH') this.eventBus.emit('input.useMedkit');
      else if (e.code === 'Digit1') this.eventBus.emit('input.switchWeapon', 'pistol');
      else if (e.code === 'Digit2') this.eventBus.emit('input.switchWeapon', 'machine_gun');
      else if (e.code === 'KeyQ') this.eventBus.emit('input.toggleWeapon');
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onMouseDown = (e) => {
      if (!this.canAcceptGameplayInput()) return;
      if (!this.pointerLocked && this.domElement.requestPointerLock) {
        try {
          this.domElement.requestPointerLock();
        } catch {
          // Ignore outside gesture or mobile Chrome
        }
      }
      this.mouseButtons.add(e.button);
      if (e.button === 0) {
        this.eventBus.emit('input.shoot');
      }
    };

    this._onMouseUp = (e) => {
      this.mouseButtons.delete(e.button);
    };

    this._onMouseMove = (e) => {
      if (!this.canAcceptGameplayInput()) return;
      if (this.pointerLocked || this.mouseButtons.has(2) || this.mouseButtons.has(0)) {
        this.mouseDeltaX += e.movementX || 0;
        this.mouseDeltaY += e.movementY || 0;
      }
    };

    this._onContextMenu = (e) => {
      if (this.canAcceptGameplayInput()) e.preventDefault();
    };

    this._onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.domElement;
      if (!this.pointerLocked) this.clearHeld();
    };

    this._onBlur = () => this.clearHeld();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.domElement.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('mousemove', this._onMouseMove);
    this.domElement.addEventListener('contextmenu', this._onContextMenu);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    window.addEventListener('blur', this._onBlur);
  }

  getMoveAxes() {
    if (!this.canAcceptGameplayInput()) return { x: 0, z: 0 };
    let x = this.virtualMove.x;
    let z = this.virtualMove.z;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z -= 1;

    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  isSprinting() {
    return this.canAcceptGameplayInput() && (
      this.virtualSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    );
  }

  isAiming() {
    return this.canAcceptGameplayInput() && (this.virtualAim || this.mouseButtons.has(2));
  }

  isFiring() {
    return this.canAcceptGameplayInput() && (this.virtualFire || this.mouseButtons.has(0));
  }

  consumeLookDelta() {
    const dx = this.mouseDeltaX * this.sensitivity;
    const dy = this.mouseDeltaY * this.sensitivity;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    return { dx, dy };
  }

  releasePointerLock() {
    if (document.pointerLockElement === this.domElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  clearHeld() {
    this.keys.clear();
    this.mouseButtons.clear();
    this.virtualMove.x = 0;
    this.virtualMove.z = 0;
    this.virtualSprint = false;
    this.virtualAim = false;
    this.virtualFire = false;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.domElement.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    this.domElement.removeEventListener('contextmenu', this._onContextMenu);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    window.removeEventListener('blur', this._onBlur);
  }
}
