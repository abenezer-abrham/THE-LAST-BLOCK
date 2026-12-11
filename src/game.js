import * as THREE from 'three';
import { EventBus } from './core/EventBus.js';
import { GameState, STATES } from './core/GameState.js';
import { GameLoop } from './core/GameLoop.js';
import { AssetManager } from './core/AssetManager.js';
import { World } from './world/World.js';
import { District } from './world/District.js';
import { PhysicsSystem } from './systems/PhysicsSystem.js';
import { InputSystem } from './systems/InputSystem.js';
import { InventorySystem } from './systems/InventorySystem.js';
import { MissionSystem } from './systems/MissionSystem.js';
import { HealthSystem } from './systems/HealthSystem.js';
import { WeaponSystem } from './systems/WeaponSystem.js';
import { InteractionSystem } from './systems/InteractionSystem.js';
import { AudioSystem } from './systems/AudioSystem.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { Player } from './player/Player.js';
import { PlayerController } from './player/PlayerController.js';
import { ThirdPersonCamera } from './player/ThirdPersonCamera.js';
import { ZombieSpawner } from './zombies/ZombieSpawner.js';
import { HUD } from './ui/HUD.js';
import { MainMenu } from './ui/MainMenu.js';
import { PauseMenu } from './ui/PauseMenu.js';
import { InventoryUI } from './ui/InventoryUI.js';
import { MissionResults } from './ui/MissionResults.js';
import { TouchControls } from './ui/TouchControls.js';

const OPTIONAL_GLB_MANIFEST = {
  player: './public/models/player.glb',
  zombie: './public/models/zombie.glb',
  crate: './public/models/crate.glb',
  cabinet: './public/models/cabinet.glb',
  door: './public/models/door.glb',
  extraction: './public/models/extraction.glb',
};

/**
 * Top-level coordinator implementing the Section 10.7 frame pipeline.
 */
export class Game {
  constructor(container) {
    this.eventBus = new EventBus();
    this.gameState = new GameState(this.eventBus);
    this.assetManager = new AssetManager();
    this.world = new World(container);
    this.physics = new PhysicsSystem();
    this.inventory = new InventorySystem(this.eventBus);
    this.mission = new MissionSystem(this.eventBus, this.inventory);
    this.health = new HealthSystem(this.eventBus, this.inventory);
    this.weapon = new WeaponSystem(this.eventBus, this.physics, this.inventory);
    this.interaction = new InteractionSystem(this.eventBus, this.physics);
    this.audio = new AudioSystem(this.eventBus);
    this.saveSystem = new SaveSystem();

    this.input = new InputSystem(
      this.eventBus,
      this.world.renderer.domElement,
      () => this.gameState.isPlaying() && !this.inventoryUI.isOpen()
    );

    this.district = new District({
      scene: this.world.scene,
      assetManager: this.assetManager,
      physics: this.physics,
      eventBus: this.eventBus,
      inventory: this.inventory,
      mission: this.mission,
    });

    this.player = null;
    this.playerController = null;
    this.thirdPersonCamera = null;
    this.zombieSpawner = null;
    this.districtData = null;
    this.tracers = [];
    this.autoSaveTimer = 0;

    this.settingsModal = document.getElementById('settings-modal');
    this.controlsModal = document.getElementById('controls-modal');

    this.hud = new HUD(this.eventBus);
    this.touchControls = new TouchControls(this.input, this.eventBus);
    this.inventoryUI = new InventoryUI(this.eventBus, this.inventory, () => this.toggleInventory(false));
    this.resultsUI = new MissionResults({
      onRetry: () => this.startNewMission(),
      onMainMenu: () => this.returnToMainMenu(),
    });
    this.mainMenu = new MainMenu({
      onNewGame: () => this.startNewMission(),
      onContinue: () => this.continueMission(),
      hasSave: () => this.saveSystem.hasSave(),
      onOpenSettings: () => this.settingsModal.classList.remove('hidden'),
      onOpenControls: () => this.controlsModal.classList.remove('hidden'),
    });
    this.pauseMenu = new PauseMenu({
      onResume: () => this.resume(),
      onRestart: () => this.startNewMission(),
      onMainMenu: () => this.returnToMainMenu(),
      onOpenSettings: () => this.settingsModal.classList.remove('hidden'),
      onOpenControls: () => this.controlsModal.classList.remove('hidden'),
    });

    this.loop = new GameLoop((dt) => this.update(dt));
  }

  async initialize() {
    await this.assetManager.preloadManifest(OPTIONAL_GLB_MANIFEST);

    this.player = new Player(this.assetManager, this.world.scene);
    this.playerController = new PlayerController(this.player, this.input, this.physics, this.eventBus);
    this.thirdPersonCamera = new ThirdPersonCamera(this.world.camera, this.input, this.physics);
    this.zombieSpawner = new ZombieSpawner(
      this.assetManager,
      this.world.scene,
      this.physics,
      this.health,
      this.eventBus
    );

    this.bindSystemEvents();
    this.bindSettingsControls();
    this.syncUIState(this.gameState.getState());
    this.loop.start();
  }

  bindSystemEvents() {
    this.eventBus.on('game.stateChanged', ({ current }) => {
      if (current !== STATES.PLAYING) {
        this.input.clearHeld();
        this.input.releasePointerLock();
        this.toggleInventory(false);
      }
      this.syncUIState(current);
    });

    this.eventBus.on('input.escape', () => {
      if (!this.settingsModal.classList.contains('hidden')) {
        this.settingsModal.classList.add('hidden');
        return;
      }
      if (!this.controlsModal.classList.contains('hidden')) {
        this.controlsModal.classList.add('hidden');
        return;
      }
      if (this.inventoryUI.isOpen()) {
        this.toggleInventory(false);
        return;
      }
      if (this.gameState.isPlaying()) this.pause();
      else if (this.gameState.getState() === STATES.PAUSED) this.resume();
    });

    this.eventBus.on('input.toggleInventory', () => {
      if (!this.gameState.isPlaying()) return;
      this.toggleInventory(!this.inventoryUI.isOpen());
    });

    this.eventBus.on('input.interact', () => this.interaction.triggerInteraction());
    this.eventBus.on('input.useMedkit', () => this.health.useMedkit());
    this.eventBus.on('input.reload', () => this.weapon.startReload());
    this.eventBus.on('input.switchWeapon', (id) => this.weapon.switchWeapon(id));
    this.eventBus.on('input.toggleWeapon', () => this.weapon.toggleWeapon());
    this.eventBus.on('input.shoot', () => {
      if (!this.zombieSpawner) return;
      this.weapon.shoot(this.world.camera, this.player.position, this.zombieSpawner.zombies);
    });

    this.eventBus.on('weapon.shot', ({ position, hitPoint }) => {
      this.spawnTracer(position.clone().setY(1.35), hitPoint);
    });

    this.eventBus.on('player.died', () => {
      this.saveSystem.clear();
      this.gameState.transitionTo(STATES.GAME_OVER);
      this.resultsUI.showGameOver();
    });

    this.eventBus.on('mission.completed', ({ results }) => {
      this.saveSystem.clear();
      this.gameState.transitionTo(STATES.VICTORY);
      this.resultsUI.showVictory(results);
    });

    this.eventBus.on('container.searched', () => this.persistProgress());
    document.getElementById('btn-pause').addEventListener('click', () => this.pause());
  }

  bindSettingsControls() {
    document.getElementById('btn-close-settings').addEventListener('click', () => {
      this.settingsModal.classList.add('hidden');
    });
    document.getElementById('btn-close-controls').addEventListener('click', () => {
      this.controlsModal.classList.add('hidden');
    });
    document.getElementById('opt-volume').addEventListener('input', (e) => {
      this.audio.setMasterVolume(parseFloat(e.target.value));
    });
    document.getElementById('opt-sens').addEventListener('input', (e) => {
      this.input.setSensitivity(parseFloat(e.target.value));
    });
    document.getElementById('opt-quality').addEventListener('change', (e) => {
      this.world.setQuality(e.target.value);
    });
    document.getElementById('btn-fullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  toggleInventory(open) {
    this.inventoryUI.setVisible(open);
    if (open) {
      this.input.clearHeld();
      this.input.releasePointerLock();
    }
  }

  syncUIState(state) {
    this.mainMenu.setVisible(state === STATES.MAIN_MENU);
    this.hud.setVisible(state === STATES.PLAYING);
    this.touchControls.setVisible(state === STATES.PLAYING);
    this.pauseMenu.setVisible(state === STATES.PAUSED);
    if (state !== STATES.GAME_OVER && state !== STATES.VICTORY) {
      this.resultsUI.hide();
    }
  }

  resetMissionWorld() {
    this.resultsUI.hide();
    this.inventory.reset();
    this.health.reset();
    this.weapon.reset();
    this.mission.reset();

    this.districtData = this.district.build();
    this.interaction.setInteractables(this.districtData.interactables);
    this.playerController.reset(this.districtData.spawnPoint);
    this.thirdPersonCamera.reset(this.districtData.spawnPoint);
    this.zombieSpawner.spawnAll();
  }

  startNewMission() {
    this.saveSystem.clear();
    this.gameState.transitionTo(STATES.LOADING);
    this.resetMissionWorld();
    this.gameState.transitionTo(STATES.PLAYING);
    this.eventBus.emit('ui.notify', {
      text: 'Briefing: Search Warehouse & Clinic for supplies, then reach Extraction.',
      tone: 'info',
    });
  }

  continueMission() {
    const save = this.saveSystem.load();
    if (!save) {
      this.startNewMission();
      return;
    }
    this.gameState.transitionTo(STATES.LOADING);
    this.resetMissionWorld();

    if (save.playerPos) {
      this.player.position.set(save.playerPos.x, save.playerPos.y, save.playerPos.z);
    }
    if (typeof save.health === 'number') this.health.setHealth(save.health);
    if (Array.isArray(save.inventory)) this.inventory.deserialize(save.inventory);
    if (typeof save.magazine === 'number') this.weapon.setAmmoState(save.magazine);
    if (Array.isArray(save.containers)) {
      for (const cState of save.containers) {
        const container = this.districtData.containers.find((c) => c.id === cState.id);
        if (container) container.deserialize(cState);
      }
    }
    if (Array.isArray(save.doors)) {
      for (const dState of save.doors) {
        const door = this.districtData.doors.find((d) => d.id === dState.id);
        if (door) door.deserialize(dState);
      }
    }
    this.mission.emitObjectives();
    this.thirdPersonCamera.reset(this.player.position);
    this.gameState.transitionTo(STATES.PLAYING);
  }

  persistProgress() {
    if (!this.gameState.isPlaying() || !this.districtData) return;
    this.saveSystem.save({
      playerPos: { x: this.player.position.x, y: this.player.position.y, z: this.player.position.z },
      health: this.health.getHealth(),
      magazine: this.weapon.magazine,
      inventory: this.inventory.serialize(),
      containers: this.districtData.containers.map((c) => c.serialize()),
      doors: this.districtData.doors.map((d) => d.serialize()),
    });
  }

  pause() {
    this.persistProgress();
    this.gameState.transitionTo(STATES.PAUSED);
  }

  resume() {
    this.gameState.transitionTo(STATES.PLAYING);
  }

  returnToMainMenu() {
    this.persistProgress();
    this.gameState.transitionTo(STATES.MAIN_MENU);
  }

  spawnTracer(start, end) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color: 0xfef08a });
    const line = new THREE.Line(geo, mat);
    this.world.scene.add(line);
    this.tracers.push({ line, ttl: 0.06 });
  }

  updateTracers(deltaTime) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].ttl -= deltaTime;
      if (this.tracers[i].ttl <= 0) {
        const { line } = this.tracers[i];
        this.world.scene.remove(line);
        line.geometry.dispose();
        line.material.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  update(deltaTime) {
    if (this.gameState.isPlaying() && !this.inventoryUI.isOpen() && this.player) {
      const isAiming = this.input.isAiming();
      this.hud.setAiming(isAiming);
      this.playerController.update(deltaTime, this.thirdPersonCamera.yaw, isAiming);
      this.thirdPersonCamera.update(deltaTime, this.player.position, isAiming);
      this.zombieSpawner.update(deltaTime, this.player.position);
      this.weapon.update(deltaTime);
      if (this.weapon.active.auto && this.input.isFiring()) {
        this.weapon.shoot(this.world.camera, this.player.position, this.zombieSpawner.zombies);
      }
      this.interaction.update(this.player.position);
      this.mission.update(deltaTime);

      if (this.districtData) {
        for (const mixer of this.districtData.mixers) mixer.update(deltaTime);
      }

      this.autoSaveTimer += deltaTime;
      if (this.autoSaveTimer >= 10) {
        this.autoSaveTimer = 0;
        this.persistProgress();
      }
    }
    this.updateTracers(deltaTime);
    this.world.render();
  }

  dispose() {
    this.loop.stop();
    this.input.dispose();
    this.assetManager.dispose();
    this.world.dispose();
    this.eventBus.clear();
  }
}
