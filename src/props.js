import * as THREE from 'three';
import { VoxBatch } from './voxel.js';
import { KitBatch } from './kit.js';
import { buildEntrance } from './rooms/entrance.js';
import { buildLibrary } from './rooms/library.js';
import { buildTreasury } from './rooms/treasury.js';
import { buildPortals } from './rooms/portals.js';

// Builds every room's props and interactables.
// An interactable: { id, x, z, radius, prompt(), hit (Object3D for clicks), sound, action }.
export function buildProps(scene, grid, world, kit, actions) {
  const items = [];
  const updaters = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const ctx = {
    scene,
    grid,
    world,
    actions,
    updaters,
    rugCells: new Set(),
    breakables: [],
    kit: null, // KayKit models of the room that never move: ctx.kit.add('barrel_large', x, y, z, { turn, scale, slot })
    vb: null, // coloured boxes lit by the scene
    lit: null, // coloured boxes that shine by themselves (gold, crystals, screens)
    // Exact box footprint of a prop (half width / half depth) — the player collides with it.
    solid(x, z, hw = 0.35, hd = hw) {
      grid.addCollider(x, z, hw, hd);
    },
    // Something the katana can break: 'barrel', 'crate' or 'vase'. src/breakables.js draws it and makes it solid.
    breakable(kind, x, z, turn = 0) {
      ctx.breakables.push({ kind, x, z, turn });
    },
    // Boxes added inside `build` hang on that wall: they sink with it when it would hide the hero.
    on(slot, build) {
      ctx.vb.slot = ctx.lit.slot = slot;
      build();
      ctx.vb.slot = ctx.lit.slot = 0;
    },
    // Register an interactable. `hitBox: [x, y, z, w, h, d]` creates an invisible click target.
    item(def) {
      if (def.hitBox) {
        const [x, y, z, w, h, d] = def.hitBox;
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat);
        m.position.set(x, y, z);
        scene.add(m);
        def.hit = m;
      }
      items.push(def);
    },
  };

  for (const build of [buildEntrance, buildLibrary, buildTreasury, buildPortals]) {
    // each room has its own batches, so a room out of sight costs nothing
    ctx.kit = new KitBatch(kit);
    ctx.vb = new VoxBatch(5);
    ctx.lit = new VoxBatch(6, { glow: true });
    build(ctx);
    world.put(ctx.kit);
    ctx.vb.build(scene);
    ctx.lit.build(scene);
  }

  return {
    items,
    breakables: ctx.breakables,
    rugCells: ctx.rugCells,
    update(t, dt) {
      for (const u of updaters) u(t, dt);
    },
  };
}
