import * as THREE from 'three';
import { KitBatch, palette } from './kit.js';
import { LAYER, solid } from './render.js';
import { rng } from './textures.js';

// What the coins are for: with 10, 25 and 50 of them the heap of gold near the door of the Treasure Room grows. Nothing is saved.

export const GOALS = [10, 25, 50];
/** For a quest: the coins taken in this visit. */
export const coinFacts = { coins: 0 };
/** The next number of coins to reach, or null. */
export const nextGoal = (coins) => GOALS.find((g) => g > coins) ?? null;

const HEAP = { x: 16.7, z: 10.62 }; // over the one of rooms/treasury.js: what makes it solid is there
const SIZES = [[0.92, 0.98], [0.96, 1.22], [1, 1.46]]; // width and height at each goal

/** Three heaps in one mesh: only the one of the last goal is drawn. */
export function createHoard(scene, kit) {
  const batch = new KitBatch(kit);
  const random = rng(31);
  let end = 0;
  const parts = SIZES.map(([r, h], step) => {
    batch.add('mound', HEAP.x, 0, HEAP.z, { turn: step * 2, scale: [r, h, r] });
    for (let i = 0; i < 120 + step * 30; i++) {
      const [a, f] = [random() * 6.283, random() ** 0.62]; // closer together at the top, where it is steep
      batch.add('coinlet', HEAP.x + Math.cos(a) * f * r, h * (1 - f) ** 0.9 + 0.015, HEAP.z + Math.sin(a) * f * r, { turn: random() * 6, lean: [random() - 0.5, random() - 0.5], scale: 0.8 + random() * 0.35 });
    }
    batch.add('goblet', HEAP.x + 0.3 - step * 0.28, h * 0.6, HEAP.z + 0.18 - step * 0.2, { scale: 0.6, lean: [0.7, 0.4], turn: step * 2.4 });
    if (step === 2) batch.add('crown', HEAP.x, h - 0.1, HEAP.z, { scale: 1.05, lean: [0.12, -0.1] });
    const start = end;
    end = batch.items.reduce((n, i) => n + i.piece.index.length, 0);
    return [start, end - start];
  });
  const heap = new THREE.Mesh(batch.build(), solid({ map: palette(), palette: true, grain: 0.12 }));
  heap.layers.set(LAYER.solid);
  heap.visible = false;
  scene.add(heap);
  return {
    x: HEAP.x,
    z: HEAP.z,
    /** One coin more. True if with it the heap grows. */
    add() {
      const step = GOALS.indexOf(++coinFacts.coins);
      if (step < 0) return false;
      heap.geometry.setDrawRange(...parts[step]);
      heap.visible = true;
      return true;
    },
  };
}
