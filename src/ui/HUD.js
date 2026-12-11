/**
 * Gameplay HUD view reading authoritative system events (never owns state).
 */
export class HUD {
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.el = {
      root: document.getElementById('hud'),
      clock: document.getElementById('hud-clock'),
      objective: document.getElementById('hud-objective'),
      health: document.getElementById('hud-health'),
      staminaFill: document.getElementById('hud-stamina-fill'),
      ammo: document.getElementById('hud-ammo'),
      crosshair: document.getElementById('hud-crosshair'),
      prompt: document.getElementById('hud-prompt'),
      notifications: document.getElementById('hud-notifications'),
      damageFlash: document.getElementById('damage-flash'),
    };
    this.lastHealth = null;
    this.lastStaminaPct = -1;
    this.bindEvents();
  }

  bindEvents() {
    this.eventBus.on('player.healthChanged', ({ health }) => {
      const rounded = Math.ceil(health);
      if (rounded !== this.lastHealth) {
        this.lastHealth = rounded;
        this.el.health.textContent = String(rounded);
      }
    });

    this.eventBus.on('player.damaged', () => {
      this.el.damageFlash.classList.remove('active');
      void this.el.damageFlash.offsetWidth;
      this.el.damageFlash.classList.add('active');
    });

    this.eventBus.on('player.staminaChanged', ({ stamina, max }) => {
      const pct = Math.round((stamina / max) * 100);
      if (pct !== this.lastStaminaPct) {
        this.lastStaminaPct = pct;
        this.el.staminaFill.style.width = `${pct}%`;
        this.el.staminaFill.style.background = pct < 20 ? '#ef4444' : '#3fb950';
      }
    });

    this.eventBus.on('weapon.ammoChanged', ({ weaponName, magazine, reserve, reloading }) => {
      this.el.ammo.textContent = reloading
        ? `${weaponName} · RELOADING... (${reserve})`
        : `${weaponName} · ${magazine} / ${reserve}`;
    });

    this.eventBus.on('mission.objectivesChanged', ({ objectives, readyToExtract }) => {
      if (readyToExtract) {
        this.el.objective.textContent = 'All supplies collected — reach Extraction Zone!';
        this.el.objective.classList.add('ready');
        return;
      }
      this.el.objective.classList.remove('ready');
      this.el.objective.textContent = objectives
        .map((o) => `${o.name}: ${o.current}/${o.required}`)
        .join(' · ');
    });

    this.eventBus.on('interaction.targetChanged', ({ promptText }) => {
      if (!promptText) {
        this.el.prompt.classList.add('hidden');
        this.el.prompt.textContent = '';
      } else {
        this.el.prompt.classList.remove('hidden');
        this.el.prompt.textContent = promptText;
      }
    });

    this.eventBus.on('ui.notify', ({ text, tone = 'info' }) => {
      this.pushNotification(text, tone);
    });
  }

  setAiming(aiming) {
    this.el.crosshair.classList.toggle('aiming', aiming);
  }

  setVisible(visible) {
    this.el.root.classList.toggle('hidden', !visible);
  }

  pushNotification(text, tone) {
    const item = document.createElement('div');
    item.className = `toast toast-${tone}`;
    item.textContent = text;
    this.el.notifications.appendChild(item);
    setTimeout(() => item.remove(), 3200);
  }
}
