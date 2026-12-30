import * as THREE from 'three';
import { label } from '../voxel.js';
import { t as T } from '../i18n.js';
import { rng } from '../textures.js';
import { KitBatch, block, madeOf, palette } from '../kit.js';
import { LAYER, solid } from '../render.js';
import { sculpt } from '../sculpt.js';
import { turned } from '../shapes.js';
import { arms, pillar, rug } from './decor.js';
import { chartScreen } from './screens.js';
import { payoutColumns } from './columns.js';
import { sfx } from '../audio.js';

// Treasure room: x 13..27, z 2..11. A gold chest on round steps between a bull and a bear, gold in every corner.
// Two ways into secret rooms: the tiles x 25..27, z 5..8 stay free for the hollow wall of the garden (rooms/shrine.js),
// and x 13..15, z 5..8 for the wall of the forge (rooms/forge.js).

const STONE = { 5: 28, 0: 30, 1: 31 }; // the colours of this room's walls
const GOLD = 54;
const RED = 19;
const CHEST = { x: 20, z: 6, y: 0.33, scale: 1.75 };

export function buildTreasury(ctx) {
  const { scene, world, kit } = ctx;
  const { cut, glows } = world;
  const random = rng(5);
  const between = (a, b) => a + (b - a) * random();
  const pieces = kit.kit.pieces;
  makePieces(pieces, random);
  const [north, south, west, east] = ['north', 'south', 'west', 'east'].map((w) => cut.side('treasury', w));

  chest(ctx, payoutColumns(ctx, CHEST, rng(9)));
  statues(ctx, chart(ctx, north), between);
  rug(ctx, 19, 8, 21, 11, { inset: 0.4 });

  // ---------- gold in the corners → anecdotes about gold
  const spot = (id, x, z, radius) => ctx.item({ id, x, z, radius, prompt: () => T('prompts.gold'), hitBox: [x, 0.35, z, radius * 1.3, 0.7, radius * 1.3], sound: 'gold', action: () => ctx.actions.fact('gold') });

  heap(14.1, 3.1, 1.15, 0.8);
  openChest(13.55, 2.45, 0.6);
  kit.add('goblet', 14.95, 0.3, 3.5, { scale: 0.62, lean: [0.9, 0.3], turn: 1 });
  kit.add('crown', 14.35, 0.74, 3.2, { scale: 0.85, lean: [0.24, -0.2] });
  ctx.solid(14, 3, 0.92, 0.85);
  spot('gold-coins-nw', 14.2, 3.2, 2);

  bars(26.05, 3.05, -0.32);
  kit.add('trunk_medium_B', 25.1, 0, 2.15, { turn: 0.2, scale: 1.3 });
  kit.add('coin_stack_medium', 25.05, 0, 3.0, { turn: 1 });
  kit.add('coin_stack_small', 26.9, 0, 3.95, { turn: 2 });
  ctx.solid(25.84, 2.9, 1, 0.76);
  ctx.solid(25.1, 2.15, 0.34, 0.26);
  spot('gold-bars-e', 26, 3.1, 1.9);

  heap(16.7, 10.72, 0.86, 0.6);
  kit.add('goblet', 16.15, 0, 10.1, { scale: 0.62 });
  ctx.solid(16.7, 10.75, 0.7, 0.55);
  spot('gold-coins-s', 16.7, 10.6, 1.7);

  // ---------- the crown of the house, on a cushion under the moon
  {
    const [x, z] = [14.1, 10.8]; // one still reaches the torch behind it
    kit.add('column', x, 0, z, { scale: [1.5, 1.05, 1.5], strips: STONE });
    kit.add('cushion', x, 0.735, z, { turn: 0.2 });
    kit.add('crown', x, 0.85, z, { scale: 1.15, turn: 0.3 });
    glows.halo(x, 1.05, z, 1.7, '#ffc04a', 0.32);
    glows.beam(x, 0.9, z, 0.28, 0.4, 1.3, '#ffd67a', 0.2);
    for (let i = 0; i < 5; i++) glows.glint(x + between(-0.24, 0.24), between(0.95, 1.2), z + between(-0.24, 0.24));
    ctx.solid(x, z, 0.3);
  }

  // ---------- a table with the cups of the house
  {
    const [x, z] = [26.3, 10.35];
    kit.add('table_medium_tablecloth', x, 0, z, { turn: Math.PI / 2, strips: { 24: RED } });
    for (const [dx, dz, s] of [[-0.3, -0.22, 0.6], [0.02, 0.24, 0.7], [0.3, -0.1, 0.56]]) kit.add('goblet', x + dx, 0.5, z + dz, { scale: s, turn: dx * 9 });
    kit.add('coin_stack_small', x - 0.05, 0.5, z - 0.1, { turn: 1 });
    kit.add('candle_triple', x + 0.34, 0.5, z + 0.32, { scale: 0.8 });
    kit.add('trunk_large_A', 25.05, 0, 10.75, { turn: 0.24, scale: 1.12 });
    kit.add('trunk_small_A', 25, 0.56, 10.72, { turn: -0.3, scale: 1.3 });
    for (let i = 0; i < 4; i++) glows.glint(x + between(-0.4, 0.4), between(0.7, 0.95), z + between(-0.4, 0.4));
    ctx.solid(x, z, 0.5);
    ctx.solid(25.05, 10.75, 0.44, 0.38);
  }
  kit.add('trunk_large_A', 13.2, 0, 9.1, { turn: Math.PI / 2, scale: 1.15, strips: { 1: GOLD, 4: 35 } });
  kit.add('coin_stack_small', 13.75, 0, 9.4, { turn: 0.4 });
  ctx.solid(13.2, 9.1, 0.38, 0.45);

  // ---------- on the walls
  for (const [side, along] of [[north, 13.3], [north, 26.7], [south, 17.1], [south, 22.9]]) arms(ctx, side, along, RED);
  for (const [side, along] of [[west, 2.6], [east, 2.6]]) arms(ctx, side, along);

  // ---------- what the katana can break
  for (const [kind, x, z] of [['vase', 13.35, 4.55], ['vase', 15.2, 11.05], ['vase', 16.35, 1.98], ['vase', 23.65, 1.98], ['vase', 22.35, 11.05], ['barrel', 23.1, 11.0], ['vase', 26.95, 8.75]]) ctx.breakable(kind, x, z, random() * 6);

  /** A heap of coins, `r` wide and `h` high, with glints on it. */
  function heap(x, z, r, h) {
    kit.add('mound', x, 0, z, { turn: random() * 6, scale: [r, h, r] });
    const n = Math.round(250 * r * r);
    for (let i = 0; i < n; i++) {
      const [a, f] = [random() * 6.283, Math.sqrt(random()) * 1.16];
      const y = Math.max(0, h * (1 - f) ** 0.9 || 0);
      const slope = f < 1 ? 0.5 : 0.08;
      kit.add('coinlet', x + Math.cos(a) * f * r, y + 0.015, z + Math.sin(a) * f * r, { turn: random() * 6, lean: [between(-slope, slope), between(-slope, slope)], scale: between(0.8, 1.15) });
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + r * 5;
      kit.add(i ? 'coin_stack_small' : 'coin_stack_medium', x + Math.cos(a) * r * 0.86, 0, z + Math.sin(a) * r * 0.86, { turn: a });
    }
    for (let i = 0; i < 3; i++) {
      const [a, f] = [random() * 6.283, between(0.2, 0.7)];
      kit.add('gem' + i, x + Math.cos(a) * f * r, h * (1 - f) + 0.05, z + Math.sin(a) * f * r, { turn: random() * 6, lean: [0.4, 0.3] });
    }
    glows.halo(x, h * 0.7, z, r * 2.6, '#ffa838', 0.24);
    for (let i = 0; i < 9 * r; i++) {
      const [a, f] = [random() * 6.283, Math.sqrt(random())];
      glows.glint(x + Math.cos(a) * f * r, h * (1 - f) + 0.08, z + Math.sin(a) * f * r);
    }
  }
  /** A small chest that somebody left open. */
  function openChest(x, z, turn) {
    const s = 1.2;
    const strips = { 4: 35, 1: GOLD };
    kit.add('chest_gold', x, 0.12, z, { turn, scale: s, strips });
    const [, hy, hz] = pieces.chest_gold_lid.at;
    kit.add('chest_gold_lid', x + Math.sin(turn) * hz * 0.5 * s, 0.12 + hy * 0.5 * s, z + Math.cos(turn) * hz * 0.5 * s, { turn, lean: [-1.5, 0], scale: s, strips });
  }
  /** Gold bars, three layers of them on a pallet. */
  function bars(x, z, turn) {
    const at = (dx, dz) => [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
    kit.add('pallet', x, 0, z, { turn });
    for (let l = 0; l < 4; l++)
      for (let i = 0; i < 4 - l; i++)
        for (const row of [-1, 1]) {
          const [px, pz] = at((i - (3 - l) / 2) * 0.24, row * 0.23);
          kit.add('bar', px, 0.1 + l * 0.125, pz, { turn: turn + between(-0.05, 0.05) });
        }
    glows.halo(x, 0.4, z, 2, '#ffa838', 0.26);
    for (let i = 0; i < 8; i++) {
      const [px, pz] = at(between(-0.4, 0.4), between(-0.4, 0.4));
      glows.glint(px, between(0.25, 0.62), pz);
    }
  }
}

// ------------------------------------------------ the chest → performance. `rise()`: the columns of coins, see columns.js
function chest(ctx, rise) {
  const { scene, world, actions, kit, updaters } = ctx;
  const { glows } = world;
  const { x, y, z, scale } = CHEST;
  kit.add('dais', x, 0, z, { strips: STONE });
  // a circle made of three boxes
  for (const [w, d] of [[1.68, 0.7], [0.7, 1.68], [1.24, 1.24]]) ctx.solid(x, z, w, d);

  const strips = { 1: GOLD };
  const body = world.put(new KitBatch(kit.kit).add('chest_gold', 0, 0, 0, { scale, strips }));
  body.position.set(x, y, z);
  const [, hy, hz] = kit.kit.pieces.chest_gold_lid.at;
  const lid = world.put(new KitBatch(kit.kit).add('chest_gold_lid', 0, 0, 0, { scale, strips }), LAYER.mover);
  lid.position.set(x, y + hy * 0.5 * scale, z + hz * 0.5 * scale);

  const l = label({ key: 'labels.performance' }, { color: '#ffd84a' });
  l.position.set(x, 1.75, z);
  scene.add(l);
  const light = new THREE.PointLight('#ffcf80', 5, 6.5);
  light.position.set(x, 2.3, z + 1.3);
  light.userData.peak = 9;
  scene.add(light);
  glows.halo(x, 0.9, z, 3.4, '#ffae3a', 0.2);
  const beam = glows.beam(x, y + 0.5, z, 0.5, 1.15, 2.4, '#ffcf5a', 0);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    glows.glint(x + Math.cos(a) * 0.72, y + 0.12 + ((i * 0.37) % 1) * 0.8, z + Math.sin(a) * 0.58);
  }

  // coins that jump out when it opens: one mesh for all of them
  const COINS = 30;
  const coins = new THREE.InstancedMesh(new KitBatch(kit.kit).add('coin', 0, 0, 0, { scale: 1.2 }).build(), solid({ map: palette(), palette: true }), COINS);
  coins.layers.set(LAYER.mover);
  coins.frustumCulled = false;
  coins.visible = false;
  scene.add(coins);
  const flying = Array.from({ length: COINS }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, life: 0 }));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const size = new THREE.Vector3();
  const burst = () => {
    for (const c of flying) {
      const a = Math.random() * Math.PI * 2;
      const out = 0.8 + Math.random() * 2;
      c.at.set(x, y + 0.7, z);
      c.v.set(Math.cos(a) * out, 3 + Math.random() * 2.4, Math.sin(a) * out);
      c.spin = Math.random() * 6;
      c.life = 2 + Math.random();
    }
    coins.visible = true;
  };
  let open = 0;
  let target = 0;
  updaters.push((t, dt) => {
    open += (target - open) * Math.min(1, dt * 6);
    lid.rotation.x = -open * 1.75;
    light.intensity = 5 + open * 4 + Math.sin(t * 3) * 0.4;
    beam(Math.round(open * 24) / 20);
    l.position.y = 1.75 + Math.sin(t * 2) * 0.04;
    if (!coins.visible) return;
    let any = false;
    flying.forEach((c, i) => {
      if (c.life > 0) {
        any = true;
        c.life -= dt;
        c.spin += dt * 9;
        c.v.y -= 10 * dt;
        c.at.addScaledVector(c.v, dt);
        // they land on the steps or on the floor
        const far = Math.hypot(c.at.x - x, c.at.z - z);
        const ground = 0.06 + (far < 1.2 ? 0.33 : far < 1.65 ? 0.16 : 0);
        if (c.at.y < ground) {
          c.at.y = ground;
          c.v.set(c.v.x * 0.55, c.v.y < -1 ? -c.v.y * 0.4 : 0, c.v.z * 0.55);
        }
      }
      coins.setMatrixAt(i, m.compose(c.at, q.setFromEuler(e.set(c.spin, c.spin * 0.7, 0)), size.setScalar(Math.max(0, Math.min(1, c.life * 2)))));
    });
    coins.instanceMatrix.needsUpdate = true;
    coins.visible = any;
  });
  ctx.item({
    id: 'chest',
    x,
    z,
    radius: 2.6,
    prompt: () => T('prompts.chest'),
    hitBox: [x, 0.6, z, 1.9, 1.2, 2.2], // not wider than it looks: beside it a finger means a column
    sound: 'chest',
    action: () => {
      if (target === 0) burst();
      target = 1;
      actions[rise() ? 'payouts' : 'performance'](() => (target = 0));
    },
  });
}

// ------------------------------------------------ a live chart in a gold frame, between two pillars
function chart(ctx, north) {
  const { scene, world, kit, updaters } = ctx;
  const { slot } = north;
  const view = chartScreen(112, 44, { header: 'NQ 1m', seed: 5, body: 5, gap: 2 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.94, 1.55), new THREE.MeshBasicMaterial({ map: view.texture }));
  screen.position.set(20, 1.14, north.at + 0.1);
  scene.add(screen);
  world.cut.follow(screen, slot);
  kit.add('frame', 20, 0, north.at, { slot });
  for (const x of [17.32, 22.68]) {
    pillar(ctx, x, north.at + 0.4, slot, STONE);
    ctx.solid(x, north.at + 0.4, 0.4);
  }
  const light = new THREE.PointLight('#5ad1ff', 4, 7);
  light.position.set(20, 0.9, north.at + 1.7);
  light.userData.peak = 12;
  scene.add(light);
  updaters.push((t, dt) => view.tick(dt));
  return { wake: view.wake, light };
}

// ------------------------------------------------ the bull and the bear: a press turns one by a quarter. When both look at the chart the way to the forge opens
const TURNING = 0.95; // seconds of a quarter
/** How much of a quarter is done after k of that time: it sticks, gives way, and settles. */
const heave = (k) => ((k = Math.max(0, k - 0.2) / 0.8), k * k * (3 - 2 * k));
function statues(ctx, { wake, light }, between) {
  const { world, kit, actions, quests, updaters } = ctx;
  const { cut, glows } = world;
  const z = 6.2;
  let solved = quests.has('statues');
  let since = solved ? Infinity : 0; // seconds after both looked
  if (solved) wake(true);
  // `quarters` from the chart, where it looks when you find it; `eye` of the model
  const both = [['bull', 15.9, -1, [0.6, 0.44, 0.09]], ['bear', 24.05, -3, [0.19, 0.91, 0.07]]].map(([name, x, quarters, [ex, ey, ez]], i) => {
    const right = Math.atan2(z - 2, 20 - x); // how it is turned when it looks at the chart
    const slot = cut.add(x, z, 0.62, 1.5, -0.5);
    kit.add('plinth', x, 0, z, { slot, strips: STONE });
    kit.add('compass', x, 0, z, { turn: right, slot });
    const model = new KitBatch(kit.kit).add('turntable', 0, 0, 0, { slot }).add(name, i ? 0 : 0.14, 0.07, 0, { slot, scale: 1.12 });
    if (!i) model.add('horns', 0.14, 0.07, 0, { slot, scale: 1.12 });
    const mesh = world.put(model);
    mesh.position.set(x, 0.5, z);
    ctx.solid(x, z, 0.6);
    glows.halo(x, 0.95, z, 2.2, '#ffb84a', 0.2, slot);
    for (let k = 0; k < 6; k++) glows.glint(x + between(-0.45, 0.45), between(0.8, 1.45), z + between(-0.2, 0.2), '#fff0b0', slot);
    // the light of the chart on its face, and its eyes
    const at = (px, pz) => [x + Math.cos(right) * px + Math.sin(right) * pz, z - Math.sin(right) * px + Math.cos(right) * pz];
    const y = 0.57 + ey * 1.12;
    const [fx, fz] = at(ex * 1.12, 0);
    const [sx, sy, sz] = [20 + Math.sign(x - 20) * 1.1, 1.2, 2.1];
    const lights = [
      ...[-1, 1].map((k) => (([px, pz]) => glows.halo(px, y, pz, 0.3, '#c8f4ff', 2, slot))(at(ex * 1.12 + 0.02, k * ez * 1.12))),
      glows.halo(fx, y, fz, 1.5, '#4ac4ff', 0.55, slot),
      glows.shaft(sx, sy, sz, 0.34, 0.3, 'x', [(fx - sx) * 1.3, (y - sy) * 1.3, (fz - sz) * 1.3], '#5ad1ff', 1.9, slot),
    ];
    const it = { x, z, mesh, right, quarters: solved ? 0 : quarters, k: 1, lit: -1, set: (k) => lights.forEach((l) => l(k)) };
    ctx.item({
      id: name,
      x,
      z,
      get radius() {
        return it.quarters ? 1.75 : 0; // when it looks at the chart it has done its part, and nobody can spoil it
      },
      prompt: () => T('prompts.' + name),
      hitBox: [x, 0.75, z, 1.3, 1.5, 1.3],
      action() {
        if (it.k < 1) it.again = true; // in a hurry: another quarter after this one
        else it.turn();
      },
    });
    it.turn = () => {
      it.again = false;
      it.k = 0;
      it.quarters++;
      mesh.layers.set(LAYER.mover);
      actions.recast();
      actions.bursts.dust(x, 0.5, z, '#b7a0a4', 6, { size: 0.24, spread: 0.5, force: 0.7, up: 0.3 });
      sfx.statue(it);
    };
    return it;
  });
  updaters.push((t, dt) => {
    for (const [i, it] of both.entries()) {
      const sees = !it.quarters;
      if (it.k < 1) {
        it.k = Math.min(1, it.k + dt / TURNING);
        if (it.k === 1) {
          it.mesh.layers.set(LAYER.solid);
          actions.recast();
          actions.feel(0.22);
          actions.bursts.dust(it.x, 0.5, it.z, '#b7a0a4', 4, { size: 0.2, spread: 0.5, force: 0.5, up: 0.2 });
          if (sees) sfx.crystal(i * 2, it);
          else if (it.again) it.turn();
        }
      }
      it.mesh.rotation.y = it.right + (it.quarters - 1 + heave(it.k)) * (Math.PI / 2) + (it.k < 1 ? Math.sin(it.k * 90) * 0.008 : 0);
      const lit = Math.max(0, Math.min(1, it.lit + (sees && it.k === 1 ? dt * 2.5 : -dt * 6)));
      if (lit !== it.lit) it.set((it.lit = lit));
    }
    light.intensity = 4 + (both[0].lit + both[1].lit) * 3;
    if (!solved && both.every((it) => it.lit === 1)) {
      solved = true;
      sfx.screen({ x: 20, z: 2 });
      wake();
    }
    if (!solved || since > 1.1) return;
    since += dt;
    light.intensity += 2;
    if (since <= 1.1) return;
    actions.open('forge');
    actions.show('sinking');
    quests.finish('statues', { x: 12, z: 6.5 });
  });
}

// ------------------------------------------------ pieces KayKit does not have (sizes of `turned` are in half tiles)
function makePieces(pieces, random) {
  pieces.dais ??= turned([[3.36, 0, 30], [3.36, 0.22, 30], [3.24, 0.32, GOLD], [2.5, 0.32, 28], [2.5, 0.54, 30], [2.38, 0.65, GOLD], [2.16, 0.65, 28], [2.12, 0.67, GOLD], [0, 0.67, RED]], 20);
  pieces.goblet ??= turned([[0.24, 0, GOLD], [0.26, 0.06, GOLD], [0.08, 0.14, GOLD], [0.07, 0.34, GOLD], [0.13, 0.4, GOLD], [0.27, 0.56, GOLD], [0.3, 0.86, GOLD], [0.25, 0.84, GOLD], [0.2, 0.62, 12], [0, 0.6, 12]], 10);
  pieces.coinlet ??= turned([[0.19, 0, 23], [0.19, 0.07, 23]], 8);
  pieces.plinth ??= turned([[1.36, 0, 0], [1.36, 0.26, 0], [1.24, 0.38, 0], [1.08, 0.42, 1], [1.08, 0.7, 1], [1.26, 0.8, 0], [1.32, 0.86, 0], [1.32, 0.96, 0], [1.24, 1, 0]], 12);
  // round it, what tells that the statue turns: four plates of gold, three knobs, and a crystal on the side of the chart (+x)
  pieces.compass ??= madeOf(
    [0, 1, 2, 3].flatMap((i) => {
      const a = (i * Math.PI) / 2;
      const at = (r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];
      return [...block(at(0.54, 0.28), [0.04, 0.15, 0.3], GOLD, { edge: 0.015, shade: 90, turn: a }), ...block(at(0.65, 0.455), i ? [0.08, 0.07, 0.1] : [0.12, 0.11, 0.15], i ? GOLD : 50, { edge: 0.03, turn: a })];
    }),
  );
  // the disc under the feet, with teeth that show how far it has gone
  pieces.turntable ??= turned([[1.14, 0, GOLD], [1.2, 0.03, GOLD], [1.2, 0.1, GOLD], [1.1, 0.14, 30]], 16);
  pieces.pallet ??= madeOf([-0.36, 0, 0.36].flatMap((dx) => block([dx, 0.05, 0], [0.26, 0.1, 1.04], 4, { edge: 0.02 })));
  pieces.cushion ??= madeOf([...block([0, 0.06, 0], [0.44, 0.12, 0.44], RED, { edge: 0.05 }), ...[-1, 1].flatMap((i) => [-1, 1].flatMap((j) => block([i * 0.21, 0.05, j * 0.21], [0.07, 0.07, 0.07], GOLD, { edge: 0.02 })))]);
  // a bar is narrower above
  {
    const [w, d, h, k] = [0.22, 0.42, 0.22, 0.74];
    const [a, b] = [0, 1].map((up) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * w * (up ? k : 1), up * h, j * (d - (up ? w * (1 - k) : 0))]));
    pieces.bar ??= madeOf([{ points: [b[3], b[2], b[1], b[0]], strip: GOLD, shade: 20 }, ...[0, 1, 2, 3].map((i) => ({ points: [a[(i + 1) % 4], a[i], b[i], b[(i + 1) % 4]], strip: GOLD, shade: i % 2 ? 140 : 105 }))]);
  }
  ['#', '#', '#'].forEach((_, i) => (pieces['gem' + i] ??= turned([[0.02, 0, [12, 13, 22][i]], [0.17, 0.14, [12, 13, 22][i]], [0.1, 0.24, [12, 13, 22][i]]], 6)));
  pieces.crown ??= crown();
  pieces.mound ??= mound(random);
  pieces.frame ??= frame();
  // Two animals of gold. They look towards +x; everything with z is there on both sides, except the legs that take a step.
  pieces.bull ??= sculpt(
    [
      [-0.3, 0.43, 0, 0.16, 0.1, 0.45, 0, 0.19], // body, then the hump and the chest
      [0.1, 0.5, 0, 0.19, 0.2, 0.42, 0, 0.18],
      [0.2, 0.5, 0, 0.16, 0.4, 0.42, 0, 0.115], // neck and head, low
      [0.4, 0.42, 0, 0.115, 0.55, 0.3, 0, 0.075],
      [0.36, 0.48, 0.1, 0.03, 0.31, 0.47, 0.2, 0.018], // ears
      [0.17, 0.36, 0.09, 0.08, 0.3, 0.2, 0.11, 0.05], // front legs
      [0.3, 0.2, 0.11, 0.05, 0.26, 0.04, 0.11, 0.048],
      [0.12, 0.36, -0.09, 0.08, 0.1, 0.18, -0.11, 0.05],
      [0.1, 0.18, -0.11, 0.05, 0.02, 0.04, -0.11, 0.048],
      [-0.33, 0.4, 0.09, 0.11, -0.28, 0.2, 0.11, 0.055], // back legs
      [-0.28, 0.2, 0.11, 0.055, -0.4, 0.04, 0.11, 0.048],
      [-0.32, 0.4, -0.09, 0.11, -0.4, 0.21, -0.11, 0.055],
      [-0.4, 0.21, -0.11, 0.055, -0.53, 0.05, -0.11, 0.048],
      [-0.44, 0.52, 0, 0.032, -0.6, 0.6, 0.02, 0.024], // tail in the air
      [-0.6, 0.6, 0.02, 0.024, -0.56, 0.78, 0.03, 0.02],
      [-0.56, 0.78, 0.03, 0.03, -0.48, 0.84, 0.03, 0.045],
    ],
    GOLD,
    { step: 0.036, alone: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
  );
  pieces.horns ??= sculpt([[0.41, 0.5, 0.06, 0.042, 0.44, 0.55, 0.2, 0.038], [0.44, 0.55, 0.2, 0.038, 0.57, 0.72, 0.21, 0.014]], 24, { step: 0.03 });
  pieces.bear ??= sculpt(
    [
      [-0.02, 0.34, 0, 0.21, 0.02, 0.62, 0, 0.18], // standing up, belly and chest
      [0.08, 0.44, 0, 0.19, 0.06, 0.6, 0, 0.16],
      [0.04, 0.7, 0, 0.13, 0.08, 0.86, 0, 0.13], // neck and head
      [0.13, 0.85, 0, 0.085, 0.26, 0.83, 0, 0.055],
      [0.03, 0.96, 0.09, 0.045, 0.03, 0.98, 0.1, 0.038], // ears
      [0.02, 0.66, 0.14, 0.095, 0.22, 0.62, 0.21, 0.075], // arms up
      [0.22, 0.62, 0.21, 0.075, 0.36, 0.78, 0.18, 0.068],
      [0.38, 0.82, 0.14, 0.022, 0.46, 0.86, 0.13, 0.01], // claws
      [0.38, 0.82, 0.19, 0.022, 0.47, 0.85, 0.2, 0.01],
      [0, 0.26, 0.12, 0.13, 0.06, 0.1, 0.14, 0.09], // legs and feet
      [0.05, 0.05, 0.14, 0.066, 0.2, 0.045, 0.16, 0.056],
      [-0.22, 0.24, 0, 0.055, -0.25, 0.25, 0, 0.05],
    ],
    GOLD,
    { step: 0.036 },
  );
}

function crown() {
  const faces = [];
  const n = 7;
  const at = (k, r, y) => [Math.sin((k / n) * Math.PI) * r, y, Math.cos((k / n) * Math.PI) * r];
  for (let i = 0; i < n * 2; i++) {
    const [ya, yb] = i % 2 ? [0.52, 0.28] : [0.28, 0.52]; // low between two points
    faces.push({ points: [at(i, 0.34, 0.14), at(i + 1, 0.34, 0.14), at(i + 1, 0.4, yb), at(i, 0.4, ya)], strip: GOLD, shade: 40 + (i % 2) * 40 });
    faces.push({ points: [at(i, 0.35, ya), at(i + 1, 0.35, yb), at(i + 1, 0.29, 0.02), at(i, 0.29, 0.02)], strip: GOLD, shade: 170 });
    faces.push({ points: [at(i, 0.36, 0), at(i + 1, 0.36, 0), at(i + 1, 0.36, 0.14), at(i, 0.36, 0.14)], strip: GOLD, shade: 110 });
    faces.push({ points: [at(i, 0.36, 0.14), at(i + 1, 0.36, 0.14), at(i + 1, 0.3, 0.15), at(i, 0.3, 0.15)], strip: GOLD, shade: 10 });
    const [x, y, z] = at(i, i % 2 ? 0.2 : 0.185, i % 2 ? 0.29 : 0.035);
    faces.push(...block([x, y, z], i % 2 ? [0.05, 0.05, 0.05] : [0.05, 0.04, 0.05], i % 2 ? 24 : [12, 22, 16][i % 3], { edge: 0.014, turn: (i / n) * Math.PI }));
  }
  return madeOf(faces);
}

/** A rough hill one tile wide and high, for a heap of coins. */
function mound(random) {
  const [rings, sides] = [5, 18];
  const P = Array.from({ length: rings + 1 }, (_, i) =>
    Array.from({ length: sides }, (_, j) => {
      const f = 1 - i / rings;
      const [a, r] = [((j + (i % 2) * 0.5) / sides) * Math.PI * 2, f * 2 * (0.94 + random() * 0.12)];
      return [Math.sin(a) * r, i ? 2 * (1 - f) ** 0.9 * (0.92 + random() * 0.08) : -0.04, Math.cos(a) * r];
    }),
  );
  const faces = [];
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      const [a, b, c, d] = [P[i][j], P[i][k], P[i + 1][k], P[i + 1][j]];
      for (const points of i % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) faces.push({ points, strip: GOLD, shade: Math.round(115 + random() * 30) });
    }
  return madeOf(faces);
}

/** The frame of the chart: two steps of gold, corners, and three candles on top. */
function frame() {
  const [w, h, y] = [4.14, 1.75, 1.14];
  const faces = [...block([0, y, 0.04], [w, h, 0.08], 49, { edge: 0 })];
  for (const s of [-1, 1]) {
    faces.push(...block([(s * w) / 2, y, 0.1], [0.17, h + 0.1, 0.2], GOLD, { edge: 0.045, shade: 100 }));
    faces.push(...block([0, y + (s * h) / 2, 0.1], [w + 0.1, 0.17, 0.2], GOLD, { edge: 0.045, shade: 100 }));
    faces.push(...block([s * (w / 2 - 0.12), y, 0.09], [0.05, h - 0.12, 0.09], 12, { edge: 0.01 }));
    faces.push(...block([0, y + s * (h / 2 - 0.12), 0.09], [w - 0.24, 0.05, 0.09], 12, { edge: 0.01 }));
    for (const v of [-1, 1]) {
      faces.push(...block([(s * w) / 2, y + (v * h) / 2, 0.13], [0.3, 0.3, 0.26], GOLD, { edge: 0.07, shade: 80 }));
      faces.push(...block([(s * w) / 2, y + (v * h) / 2, 0.26], [0.13, 0.13, 0.06], v > 0 ? 12 : 13, { edge: 0.03, roll: Math.PI / 4 }));
    }
  }
  for (const [x, dy, tall] of [[-0.24, 0.2, 0.2], [0, 0.32, 0.3], [0.24, 0.24, 0.16]]) {
    faces.push(...block([x, y + h / 2 + dy, 0.12], [0.16, tall, 0.14], GOLD, { edge: 0.03, shade: 70 }));
    faces.push(...block([x, y + h / 2 + dy, 0.12], [0.045, tall + 0.2, 0.05], GOLD, { edge: 0.01, shade: 110 }));
  }
  faces.push(...block([0, y + h / 2 + 0.1, 0.1], [0.9, 0.08, 0.2], GOLD, { edge: 0.03 }));
  return madeOf(faces);
}
