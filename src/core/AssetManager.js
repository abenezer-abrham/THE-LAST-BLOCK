import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

/**
 * Central GLB asset loader with seamless placeholder fallback.
 * Drop matching .glb files into public/models/ and they replace placeholders automatically.
 */
export class AssetManager {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.cache = new Map();
    this.missingKeys = new Set();
  }

  /**
   * Preload optional GLB files; missing files log once and fall back to placeholders.
   * @param {Record<string, string>} manifest Map of assetKey -> url
   */
  async preloadManifest(manifest) {
    const tasks = Object.entries(manifest).map(async ([key, url]) => {
      try {
        await this.loadGLB(key, url);
      } catch {
        this.missingKeys.add(key);
      }
    });
    await Promise.all(tasks);
  }

  async loadGLB(key, url) {
    if (this.cache.has(key)) return this.cache.get(key);
    const gltf = await this.gltfLoader.loadAsync(url);
    gltf.scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    const entry = { scene: gltf.scene, animations: gltf.animations || [] };
    this.cache.set(key, entry);
    return entry;
  }

  has(key) {
    return this.cache.has(key);
  }

  /**
   * Instantiate a loaded GLB with AnimationMixer, or build a labeled placeholder visual.
   * @returns {{ root: THREE.Object3D, mixer: THREE.AnimationMixer|null, actions: Map, isPlaceholder: boolean }}
   */
  instantiate(key, placeholderFactory) {
    if (this.cache.has(key)) {
      const entry = this.cache.get(key);
      const root = SkeletonUtils.clone(entry.scene);
      const mixer = new THREE.AnimationMixer(root);
      const actions = new Map();
      for (const clip of entry.animations) {
        actions.set(clip.name, mixer.clipAction(clip));
      }
      return { root, mixer, actions, isPlaceholder: false };
    }
    const root = placeholderFactory ? placeholderFactory() : new THREE.Group();
    root.userData.placeholderAsset = key;
    return { root, mixer: null, actions: new Map(), isPlaceholder: true };
  }

  dispose() {
    for (const { scene } of this.cache.values()) {
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
    this.cache.clear();
  }
}
