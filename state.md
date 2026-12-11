# THE LAST BLOCK — `state.md` (AI Working Memory & Project State)

> **Purpose:** Single source of truth for AI reasoning, architecture, current progress, and next steps. Read this first when resuming in any session or AI tool.
> **Spec Reference:** `The_Last_Block_Master_Development_Document_v1.docx` (v1.0).

---

## 1. End Goal
Build **THE LAST BLOCK** v1.0: a browser-based, single-player, third-person, stylized low-poly 3D zombie survival game using **JavaScript + Three.js + HTML/CSS + Vite + Blender (GLB)**.
- **Mission 1 (The Scavenger Run):** Connected abandoned urban district (`Shelter` → `Street` ↔ `Warehouse` / `Medical Station` → `Extraction Zone`).
- **Objectives:** Collect `3x food_canned`, `2x water_bottle`, `2x medical_supplies`, `1x battery_pack`, and interact with `ExtractionPoint`. Combat is optional; stealth/evasion is viable.
- **Core Rule (Appendix D):** Separate **visual GLB model** from **gameplay entity**. JS owns IDs, positions, collision, state machines, inventory, AI, and health; Three.js only renders the GLB/meshes and plays `AnimationMixer` clips.

---

## 2. Blender ↔ HTML/JS/Three.js Integration Contract
1. **Blender never runs in the browser.** Author models, rigs, materials, and NLA/Action clips in `.blend`, then **Export → glTF 2.0 (`.glb`)** into `public/models/`.
2. **Scale & Axes:** `1 Blender unit = 1 meter = 1 Three.js unit`, `+Y Up` (glTF exporter default), `-Z` or `+Z` consistent forward, transforms applied (`Ctrl+A`), origins at ground/pivot.
3. **Animations:** Store named Blender Actions (Player: `Idle`, `Walk`, `Run`, `Aim`, `Shoot`, `Reload`, `Hit`, `Death`; Zombie: `Idle`, `Wander`, `Chase`, `Attack`, `Hit`, `Death`; Crate/Door: `Closed`, `Open`). On export, check *Include Animations* so clips embed inside the `.glb`.
4. **GLB Packaging Rule (1 GLB per reusable asset):**
   - **Characters (1 GLB each):** `player.glb`, `zombie.glb` (mesh + skeleton + all animation clips inside one file).
   - **Interactive / Repeated Props (1 GLB each):** `crate.glb`, `door.glb`, `can.glb`, `bottle.glb`, `medkit.glb`, `battery.glb`, `pistol.glb`, `car.glb`, `extraction.glb`. Export once at origin `(0,0,0)`; Three.js clones/places many copies in code.
   - **Static District Shell (1 GLB or per-building GLBs):** `district_shell.glb` (or `shelter.glb`, `warehouse.glb`, `medstation.glb`) containing non-moving walls/floors/streets placed in Blender.
5. **Three.js Loading & Playback:**
   - `AssetManager.js` uses `GLTFLoader` to load `public/models/<asset>.glb` once and caches `{ scene, animations }`.
   - Each entity clones the visual scene (`SkeletonUtils.clone` for rigged characters, `.scene.clone()` for static props) and creates a `THREE.AnimationMixer(modelRoot)`.
   - `GameLoop` passes `deltaTime` to `entity.update(dt)`, which calls `mixer.update(dt)` and crossfades clips (`action.reset().fadeIn(0.15).play()`) based on JS state (`ZombieAI`, `PlayerController`).
5. **HTML/CSS Layer:** Sits above the `<canvas>` (`#ui-root`), reads authoritative JS system state via `EventBus`/getters; never owns game logic.

---

## 2.5 Exact 18-GLB Asset Manifest (`public/models/*.glb`)
*All assets: `1 Blender unit = 1m`, `+Y Up`, `+Z Forward`, `Ctrl+A` applied transforms, origin at bottom/ground center (unless noted).*

| # | File | Priority | Size / Origin | Clips (if animated) |
|---|---|---|---|---|
| 1 | `player.glb` | Critical | ~1.8m tall, origin at feet | `Idle`, `Walk`, `Run`, `Aim`, `Shoot`, `Reload`, `Hit`, `Death` |
| 2 | `zombie.glb` | Critical | ~1.8m tall, origin at feet | `Idle`, `Wander`, `Chase`, `Attack`, `Hit`, `Death` |
| 3 | `shelter.glb` | Critical | Safe start room + door opening | — |
| 4 | `warehouse.glb` | Critical | Main loot building + door openings | — |
| 5 | `medstation.glb` | Critical | Clinic building + door openings | — |
| 6 | `street.glb` | Critical | Road/ground/outer boundary walls | — |
| 7 | `extraction.glb` | Critical | Extraction vehicle/beacon (~3-4m) | — |
| 8 | `crate.glb` | Critical | ~0.9×0.9×0.7m | `Open` |
| 9 | `cabinet.glb` | High | ~1.0×0.5×1.8m | `Open` |
| 10 | `door.glb` | High | ~1.1×2.2m, origin at bottom hinge | `Open` |
| 11 | `shelf.glb` | High | ~2.0×0.6×2.0m | — |
| 12 | `pistol.glb` | Critical | ~0.25m, origin at grip | — |
| 13 | `food_can.glb` | Critical | ~0.12m | — |
| 14 | `water_bottle.glb` | Critical | ~0.22m | — |
| 15 | `medical_supplies.glb` | Critical | ~0.30m | — |
| 16 | `battery_pack.glb` | Critical | ~0.35m | — |
| 17 | `car.glb` | High | ~4.2×1.8×1.5m | — |
| 18 | `barricade.glb` | High | ~2.0×0.8×1.1m (street cover/rubble) | — |

---

## 3. Environment & Tooling Reality Check (2026-12-11)
- **Found:** `Python 3.12.10`, existing `html/` folder (old DiscoverThreejs starter; kept untouched).
- **Not in PATH / Not installed yet:** `node`, `npm`, `blender`.
- **Dual-mode setup:** Root project includes `package.json` + `vite.config.js` (for Vite once Node.js is installed) **AND** an ES Module `<script type="importmap">` in `index.html` pointing to Three.js CDN so the game runs immediately via `python -m http.server 8080` in any browser without Node. *(Note: when switching to Vite `npm run dev`, remove or ignore the CDN importmap if Vite resolves `three` from `node_modules`—Vite config can also handle or strip it cleanly).*

---

## 4. Build Plan & Status (Appendix B)
- [x] **Build 0:** Project structure (`package.json`, `vite.config.js`, `index.html`, `style.css`, `src/`), `state.md`, `blender/generate_blockout_assets.py`.
- [x] **Build 1:** Core foundation (`gameConfig.js`, `EventBus.js`, `GameState.js`, `GameLoop.js`, `AssetManager.js`, `World.js`, `game.js`, `main.js`).
- [x] **Build 2:** District blockout & GLB auto-swap (`District.js`: Shelter, Street, Warehouse, Med Station, Extraction Zone, doors, shelves, cars, barricades).
- [x] **Build 3:** `InputSystem.js` & `PlayerController.js` (WASD camera-relative, normalized diagonals, delta-time, sprint/stamina, pointer lock, focus-loss clear).
- [x] **Build 4:** `ThirdPersonCamera.js` (smooth follow, vertical pitch clamp, over-shoulder aim framing, raycast wall collision avoidance).
- [x] **Build 5:** `PhysicsSystem.js` (circle-vs-AABB resolution, map boundaries, raycast & LOS queries, dynamic door collider toggle).
- [x] **Build 6:** `InteractionSystem.js` & entities (`Interactable.js`, `SearchableContainer.js`, `Door.js`, `ExtractionPoint.js` — 2.0m radius, LOS check, locked/open/closed, no duplicate loot).
- [x] **Build 7:** `InventorySystem.js` (12 slots, stackable items, capacity overflow leaves loot in container, Tab UI pauses gameplay).
- [x] **Build 8:** `MissionSystem.js` (tracks `3 food_canned`, `2 water_bottle`, `2 medical_supplies`, `1 battery_pack` from InventorySystem; gates Extraction).
- [x] **Build 9:** `Zombie.js`, `ZombieAI.js`, `ZombieSpawner.js` (Wander, Investigate, Chase, Attack, Dead; 12m FOV+LOS vision, 1.5m/15dmg/1.5s attack).
- [x] **Build 10:** Sound propagation (`player.noise` on sprint & gunshot feeding `ZombieAI.onNoise` within 18m).
- [x] **Build 11:** `HealthSystem.js` & `WeaponSystem.js` (0–100 HP, `H` medkit +40, 30/60 pistol, 35 dmg, 2s reload, wall-checked raycast, bullet tracers).
- [x] **Build 12:** Full UI (`MainMenu.js`, `PauseMenu.js`, `HUD.js`, `InventoryUI.js`, `MissionResults.js`, Settings & Controls modals) + `SaveSystem.js` (`localStorage` Continue).
- [x] **Build 13 (Code):** `AudioSystem.js` (Web Audio synth SFX with master volume).
- [x] **Assets (18/18 GLBs):** All 18 `.glb` files exported via `script/generate_all.py` into `public/models/`.
- [x] **Scope Expansion (Mobile + Action):**
  - Expanded district to `100×90m` (`District.js`) with **8 Red Cross Supply Chests** (ammo + medkits) scattered across streets, yards, and buildings.
  - Added **Machine Gun** (`45` mag, hold-to-fire `0.09s`, `22` dmg, `150` starting reserve, switch `1`/`2`/`Q` or mobile `GUN`).
  - Increased horde to **24 Zombies** (`ZombieSpawner.js`).
  - Added **Mobile Chrome Touch Controls** (`TouchControls.js`: virtual left thumbstick, right-half camera drag, `FIRE`, `AIM`, `RUN`, `USE`, `RELOAD`, `HEAL`, `GUN`, `BAG`).

---

## 5. Last Increment of Thought
- Expanded map (`100×90m`), added Machine Gun + Red Cross Supply Chests + 24 zombies + Mobile Chrome touch controls.
- Verified all relative JS imports pass with zero missing paths.
- Ready for GitHub Pages (enable Pages on `main` `/ (root)`—works directly on phone Chrome via ES Modules + importmap without a build step) or local `python -m http.server 8080`.
