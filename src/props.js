import * as THREE from 'three';
import { VoxBatch } from './voxel.js';
import { KitBatch } from './kit.js';
import { buildEntrance } from './rooms/entrance.js';
import { buildLibrary } from './rooms/library.js';
import { buildTreasury } from './rooms/treasury.js';
import { buildPortals } from './rooms/portals.js';
import { buildTrophies } from './rooms/trophies.js';
import { buildForge } from './rooms/forge.js';
import { buildObservatory } from './rooms/observatory.js';
import { LAYER } from './render.js';
import { Glows } from './fx.js';

// Builds every room's props and interactables.
// An interactable: { id, x, z, radius, prompt(), hit (Object3D for clicks), sound, action }.
// `rest()` comes after each room: the next one waits for it.
export async function buildProps(scene, grid, world, kit, actions, quests, bursts, rest) {
  const items = [];
  const secret = {}; // the interactables of the secret rooms, until they are found
  const made = {}; // what a room gives to the quest that lives in it (`life` in main.js)
  const updaters = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const ctx = {
    scene,
    grid,
    world,
    actions,
    quests,
    bursts,
    updaters, // (seconds, dt, now) at every frame. `now`: see main.js
    room: null, // the id of the room that is being built
    parent: scene, // where its own meshes go: in a secret room nothing may be added to the scene, or it is seen from outside
    glows: null, // flames, halos, shafts and glints of this room
    rugCells: new Set(),
    breakables: [],
    kit: null, // KayKit models of the room that never move: ctx.kit.add('barrel_large', x, y, z, { turn, scale, slot })
    vb: null, // coloured boxes lit by the scene
    lit: null, // coloured boxes that shine by themselves (gold, crystals, screens)
    // Exact box footprint of a prop (half width / half depth) — the player collides with it.
    solid(x, z, hw = 0.35, hd = hw) {
      grid.addCollider(x, z, hw, hd);
    },
    // Something the katana can break: 'barrel', 'crate', 'vase', 'stool' or 'bottle'. src/breakables.js draws it and makes it solid.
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
        ctx.parent.add(m);
        def.hit = m;
      }
      (secret[ctx.room] ?? items).push(def);
    },
    // A light of this room, see world.lamp
    lamp: (...light) => world.lamp(ctx.room, ...light),
  };

  const rooms = { entrance: buildEntrance, bio: buildLibrary, treasury: buildTreasury, social: buildPortals, trophies: buildTrophies, forge: buildForge, observatory: buildObservatory };
  for (const [id, build] of Object.entries(rooms)) {
    // each room has its own batches, so a room out of sight costs nothing
    ctx.room = id;
    ctx.parent = world.hidden[id] ?? scene;
    ctx.glows = world.hidden[id] ? new Glows() : world.glows;
    if (world.hidden[id]) secret[id] = [];
    ctx.kit = new KitBatch(kit);
    ctx.vb = new VoxBatch(5);
    ctx.lit = new VoxBatch(6, { glow: true });
    made[id] = build(ctx);
    world.put(ctx.kit, LAYER.solid, ctx.parent, ctx.glows);
    ctx.vb.build(ctx.parent);
    ctx.lit.build(ctx.parent);
    if (world.hidden[id]) ctx.glows.build(ctx.parent);
    await rest();
  }
  ctx.room = null; // what a room adds later, while one plays, is there at once
  ctx.parent = scene;

  return {
    items,
    secret,
    made,
    breakables: ctx.breakables,
    rugCells: ctx.rugCells,
    update(t, dt, now) {
      for (const u of updaters) u(t, dt, now);
    },
  };
}
