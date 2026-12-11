import * as THREE from 'three';
import { SearchableContainer } from '../entities/SearchableContainer.js';
import { Door } from '../entities/Door.js';
import { ExtractionPoint } from '../entities/ExtractionPoint.js';

/**
 * Expanded 100x90m Mission 1 urban district (Shelter, Wide Streets, Warehouse,
 * Medical Station, Extraction Zone, cars/barricades, and Red Cross Supply Chests everywhere).
 */
export class District {
  constructor({ scene, assetManager, physics, eventBus, inventory, mission }) {
    this.scene = scene;
    this.assets = assetManager;
    this.physics = physics;
    this.eventBus = eventBus;
    this.inventory = inventory;
    this.mission = mission;

    this.group = new THREE.Group();
    this.group.name = 'district-root';
    this.scene.add(this.group);

    this.interactables = [];
    this.containers = [];
    this.doors = [];
    this.mixers = [];
    this.spawnPoint = new THREE.Vector3(-28, 0, 28);
  }

  build() {
    this.clear();
    this.physics.setBounds({ minX: -48, maxX: 48, minZ: -44, maxZ: 44 });

    this.buildGroundAndMarkers();
    this.buildShelter();
    this.buildWarehouse();
    this.buildMedicalStation();
    this.buildStreetObstacles();
    this.buildExtractionZone();
    this.buildLootAndDoors();

    return {
      spawnPoint: this.spawnPoint.clone(),
      interactables: this.interactables,
      containers: this.containers,
      doors: this.doors,
      mixers: this.mixers,
    };
  }

  addSolidBox(id, x, y, z, w, h, d, color = 0x475569) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);

    const box = new THREE.Box3(
      new THREE.Vector3(x - w / 2, y, z - d / 2),
      new THREE.Vector3(x + w / 2, y + h, z + d / 2)
    );
    this.physics.addBoxCollider(id, box, mesh, true);
    return mesh;
  }

  addSignBeacon(x, y, z, colorHex) {
    const light = new THREE.PointLight(colorHex, 3.2, 16);
    light.position.set(x, y, z);
    this.group.add(light);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    bulb.position.set(x, y, z);
    this.group.add(bulb);
  }

  buildGroundAndMarkers() {
    // Main East-West avenue + North-South crossroad
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1b1f27, roughness: 0.95 });
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(96, 16), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.set(0, 0.02, 0);
    roadEW.receiveShadow = true;
    this.group.add(roadEW);

    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(16, 88), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(0, 0.025, 0);
    roadNS.receiveShadow = true;
    this.group.add(roadNS);

    // Outer perimeter walls (100x90m arena)
    this.addSolidBox('bound_n', 0, 0, -44.5, 98, 2.8, 0.6, 0x262b33);
    this.addSolidBox('bound_s', 0, 0, 44.5, 98, 2.8, 0.6, 0x262b33);
    this.addSolidBox('bound_w', -48.5, 0, 0, 0.6, 2.8, 90, 0x262b33);
    this.addSolidBox('bound_e', 48.5, 0, 0, 0.6, 2.8, 90, 0x262b33);
  }

  buildShelter() {
    // Shelter: x -34..-22, z 22..34. Doorway at x -29..-27, z=22
    const c = 0x525866;
    this.addSolidBox('sh_w', -34, 0, 28, 0.5, 3.2, 12, c);
    this.addSolidBox('sh_e', -22, 0, 28, 0.5, 3.2, 12, c);
    this.addSolidBox('sh_s', -28, 0, 34, 12.5, 3.2, 0.5, c);
    this.addSolidBox('sh_n_l', -31.5, 0, 22, 5.0, 3.2, 0.5, c);
    this.addSolidBox('sh_n_r', -24.5, 0, 22, 5.0, 3.2, 0.5, c);
    this.addSolidBox('sh_desk', -31.5, 0, 31.0, 2.0, 0.85, 0.9, 0x6b4f35);
    this.addSignBeacon(-28, 2.7, 22.6, 0x60a5fa);
  }

  buildWarehouse() {
    // Warehouse: x -38..-16, z -38..-20. Doorway at x -28..-25.5, z=-20
    const c = 0x3f4754;
    this.addSolidBox('wh_w', -38, 0, -29, 0.5, 4.2, 18, c);
    this.addSolidBox('wh_e', -16, 0, -29, 0.5, 4.2, 18, c);
    this.addSolidBox('wh_n', -27, 0, -38, 22.5, 4.2, 0.5, c);
    this.addSolidBox('wh_s_l', -33, 0, -20, 10.0, 4.2, 0.5, c);
    this.addSolidBox('wh_s_r', -20.75, 0, -20, 9.5, 4.2, 0.5, c);
    this.addSolidBox('wh_shelf_1', -33, 0, -28, 3.0, 2.2, 0.9, 0x5c4632);
    this.addSolidBox('wh_shelf_2', -22, 0, -30, 3.0, 2.2, 0.9, 0x5c4632);
    this.addSignBeacon(-26.75, 3.4, -19.2, 0xf59e0b);
  }

  buildMedicalStation() {
    // Medical Station: x 16..38, z -38..-20. Doorway at x 25.5..28, z=-20
    const c = 0x9ca3af;
    this.addSolidBox('med_w', 16, 0, -29, 0.5, 3.4, 18, c);
    this.addSolidBox('med_e', 38, 0, -29, 0.5, 3.4, 18, c);
    this.addSolidBox('med_n', 27, 0, -38, 22.5, 3.4, 0.5, c);
    this.addSolidBox('med_s_l', 20.75, 0, -20, 9.5, 3.4, 0.5, c);
    this.addSolidBox('med_s_r', 33.0, 0, -20, 10.0, 3.4, 0.5, c);
    this.addSolidBox('med_div', 27, 0, -29, 0.4, 3.0, 8.0, 0xcbd5e1);
    this.addSignBeacon(26.75, 2.9, -19.2, 0xf87171);
  }

  buildStreetObstacles() {
    // Wrecked cars, barricades, and street cover across the 100x90m district
    this.addSolidBox('car_1', -12, 0, 4, 4.2, 1.5, 1.8, 0x64748b);
    this.addSolidBox('car_2', 12, 0, -4, 1.8, 1.5, 4.2, 0x7f1d1d);
    this.addSolidBox('car_3', -4, 0, -14, 4.2, 1.5, 1.8, 0x475569);
    this.addSolidBox('car_4', 18, 0, 14, 4.2, 1.5, 1.8, 0x334155);
    this.addSolidBox('car_5', -28, 0, -6, 1.8, 1.5, 4.2, 0x57534e);
    this.addSolidBox('barricade_1', -18, 0, 10, 3.0, 1.1, 0.8, 0xb45309);
    this.addSolidBox('barricade_2', 4, 0, -10, 3.0, 1.1, 0.8, 0xb45309);
    this.addSolidBox('barricade_3', -4, 0, 16, 3.0, 1.1, 0.8, 0xb45309);
    this.addSolidBox('barricade_4', 28, 0, 4, 0.8, 1.1, 3.0, 0xb45309);
  }

  buildExtractionZone() {
    // Extraction landmark at (32, 0, 28)
    const visual = this.assets.instantiate('extraction', () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 1.8, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.75 })
      );
      body.position.y = 0.9;
      body.castShadow = true;
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.4, 8),
        new THREE.MeshBasicMaterial({ color: 0x22c55e })
      );
      beacon.position.set(0, 2.0, 0);
      g.add(body, beacon);
      return g;
    });
    visual.root.position.set(32, 0, 28);
    this.group.add(visual.root);

    const box = new THREE.Box3(
      new THREE.Vector3(30.1, 0, 26.9),
      new THREE.Vector3(33.9, 1.8, 29.1)
    );
    this.physics.addBoxCollider('extraction_veh', box, visual.root, true);
    this.addSignBeacon(32, 2.8, 28, 0x22c55e);

    this.interactables.push(new ExtractionPoint({
      id: 'extraction_point',
      position: new THREE.Vector3(32, 0, 28),
      mesh: visual.root,
      missionSystem: this.mission,
      eventBus: this.eventBus,
    }));
  }

  buildLootAndDoors() {
    this.createDoor('door_shelter', 'Shelter Exit', -29.0, 22.0, 2.0, 'closed', -Math.PI * 0.48);
    this.createDoor('door_warehouse', 'Warehouse Door', -28.0, -20.0, 2.5, 'closed', Math.PI * 0.48);
    this.createDoor('door_medstation', 'Clinic Door', 25.5, -20.0, 2.5, 'closed', Math.PI * 0.48);
    this.createDoor('door_locked_alley', 'Locked Storage Gate', 38.0, -10.0, 2.0, 'locked', 0, Math.PI / 2);

    // Mission 1 Required Supplies
    this.createContainer('crate_wh_1', 'Warehouse Crate A', 'crate', new THREE.Vector3(-34, 0, -34), [
      { itemId: 'food_canned', quantity: 2 },
      { itemId: 'water_bottle', quantity: 1 },
      { itemId: 'ammo_pistol', quantity: 45 },
    ]);
    this.createContainer('crate_wh_2', 'Warehouse Crate B', 'crate', new THREE.Vector3(-21, 0, -34), [
      { itemId: 'food_canned', quantity: 1 },
      { itemId: 'battery_pack', quantity: 1 },
      { itemId: 'ammo_pistol', quantity: 45 },
    ]);
    this.createContainer('cabinet_med_1', 'Medical Cabinet A', 'cabinet', new THREE.Vector3(19, 0, -34), [
      { itemId: 'medical_supplies', quantity: 1 },
      { itemId: 'water_bottle', quantity: 1 },
    ]);
    this.createContainer('cabinet_med_2', 'Medical Cabinet B', 'cabinet', new THREE.Vector3(34, 0, -34), [
      { itemId: 'medical_supplies', quantity: 1 },
      { itemId: 'medkit', quantity: 1 },
    ]);

    // Red Cross Supply Chests scattered everywhere (Ammo + Medkits)
    const redCrossSpots = [
      ['rc_shelter_yard', new THREE.Vector3(-24, 0, 18), 60, 1],
      ['rc_street_west', new THREE.Vector3(-32, 0, 2), 60, 1],
      ['rc_street_center', new THREE.Vector3(0, 0, 2), 90, 1],
      ['rc_street_north', new THREE.Vector3(0, 0, -24), 60, 1],
      ['rc_street_south', new THREE.Vector3(2, 0, 26), 60, 1],
      ['rc_warehouse_yard', new THREE.Vector3(-19, 0, -14), 60, 1],
      ['rc_clinic_yard', new THREE.Vector3(20, 0, -14), 60, 1],
      ['rc_extraction', new THREE.Vector3(26, 0, 22), 90, 1],
    ];
    for (const [id, pos, ammoQty, medQty] of redCrossSpots) {
      this.createRedCrossChest(id, pos, ammoQty, medQty);
    }
  }

  createRedCrossChest(id, position, ammoQty, medQty) {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 0.7), whiteMat);
    base.position.y = 0.275;
    base.castShadow = true;
    g.add(base);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.1, 0.74), redMat);
    lid.name = 'placeholder-lid';
    lid.position.y = 0.60;
    g.add(lid);

    // 3D Red Cross emblem on front and top
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.04), redMat);
    crossH.position.set(0, 0.30, 0.36);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.04), redMat);
    crossV.position.set(0, 0.30, 0.36);
    g.add(crossH, crossV);

    g.position.copy(position);
    this.group.add(g);

    const box = new THREE.Box3(
      new THREE.Vector3(position.x - 0.5, 0, position.z - 0.36),
      new THREE.Vector3(position.x + 0.5, 0.68, position.z + 0.36)
    );
    this.physics.addBoxCollider(`col_${id}`, box, g, true);

    const chest = new SearchableContainer({
      id,
      label: 'Red Cross Chest',
      position,
      mesh: g,
      loot: [
        { itemId: 'ammo_pistol', quantity: ammoQty },
        { itemId: 'medkit', quantity: medQty },
      ],
      eventBus: this.eventBus,
      inventory: this.inventory,
    });
    this.containers.push(chest);
    this.interactables.push(chest);
  }

  createDoor(id, label, hingeX, hingeZ, width, state, openAngle, baseRotY = 0) {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, 0, hingeZ);
    pivot.rotation.y = baseRotY;

    const visual = this.assets.instantiate('door', () => {
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(width, 2.4, 0.16),
        new THREE.MeshStandardMaterial({
          color: state === 'locked' ? 0x7f1d1d : 0x854d0e,
          roughness: 0.75,
        })
      );
      leaf.position.set(width / 2, 1.2, 0);
      leaf.castShadow = true;
      return leaf;
    });
    pivot.add(visual.root);
    this.group.add(pivot);

    const colliderId = `col_${id}`;
    const box = baseRotY === 0
      ? new THREE.Box3(
          new THREE.Vector3(hingeX, 0, hingeZ - 0.15),
          new THREE.Vector3(hingeX + width, 2.4, hingeZ + 0.15)
        )
      : new THREE.Box3(
          new THREE.Vector3(hingeX - 0.15, 0, hingeZ - width),
          new THREE.Vector3(hingeX + 0.15, 2.4, hingeZ)
        );
    this.physics.addBoxCollider(colliderId, box, pivot, true);

    const door = new Door({
      id,
      label,
      position: new THREE.Vector3(hingeX + (baseRotY === 0 ? width / 2 : 0), 0, hingeZ),
      pivotGroup: pivot,
      colliderId,
      physics: this.physics,
      eventBus: this.eventBus,
      state,
      openAngle,
    });
    this.doors.push(door);
    this.interactables.push(door);
  }

  createContainer(id, label, assetKey, position, loot) {
    const isCabinet = assetKey === 'cabinet';
    const visual = this.assets.instantiate(assetKey, () => {
      const g = new THREE.Group();
      const w = isCabinet ? 1.0 : 0.9;
      const h = isCabinet ? 1.5 : 0.65;
      const d = isCabinet ? 0.55 : 0.9;
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({
          color: isCabinet ? 0xe2e8f0 : 0x78552b,
          roughness: 0.8,
        })
      );
      base.position.y = h / 2;
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);

      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.04, 0.1, d + 0.04),
        new THREE.MeshStandardMaterial({ color: isCabinet ? 0xef4444 : 0x451a03, roughness: 0.7 })
      );
      lid.name = 'placeholder-lid';
      lid.position.y = h + 0.05;
      g.add(lid);
      return g;
    });

    visual.root.position.copy(position);
    this.group.add(visual.root);
    if (visual.mixer) this.mixers.push(visual.mixer);

    const half = isCabinet ? 0.45 : 0.46;
    const box = new THREE.Box3(
      new THREE.Vector3(position.x - half, 0, position.z - half),
      new THREE.Vector3(position.x + half, isCabinet ? 1.6 : 0.75, position.z + half)
    );
    this.physics.addBoxCollider(`col_${id}`, box, visual.root, true);

    const container = new SearchableContainer({
      id,
      label,
      position,
      mesh: visual.root,
      mixer: visual.mixer,
      actions: visual.actions,
      loot,
      eventBus: this.eventBus,
      inventory: this.inventory,
    });
    this.containers.push(container);
    this.interactables.push(container);
  }

  clear() {
    this.physics.clear();
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.interactables = [];
    this.containers = [];
    this.doors = [];
    this.mixers = [];
  }
}
