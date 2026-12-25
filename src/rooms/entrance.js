import { label, voxelText } from '../voxel.js';
import { CONFIG } from '../config.js';
import { t as T } from '../i18n.js';
import { onWall } from '../cutaway.js';
import { rug, banner, candles } from './decor.js';

// Entrance hall: x 15..25, z 15..24. Spawn at (20, 21).
export function buildEntrance(ctx) {
  const { scene, world, actions, vb, kit } = ctx;
  const { cut } = world;
  const north = cut.side('entrance', 'north');

  // Notice board on the north wall (opens automatically on start)
  ctx.on(north.slot, () => {
    const [x, z] = [16.5, 14.5];
    const WOOD = ['#a9552f', '#6e2f26', '#d58446'];
    vb.add(x, 1.12, z + 0.05, 1.66, 1.08, 0.1, WOOD[1], 0.06);
    for (let i = 0; i < 4; i++) vb.add(x, 0.72 + i * 0.27, z + 0.09, 1.6, 0.25, 0.06, WOOD[0], 0.16);
    for (const s of [-1, 1]) vb.add(x + s * 0.84, 1.08, z + 0.08, 0.12, 1.3, 0.16, WOOD[2]);
    vb.add(x, 0.54, z + 0.08, 1.8, 0.1, 0.16, WOOD[2]);
    // little roof
    for (const s of [-1, 1]) vb.add(x + s * 0.49, 1.84, z + 0.13, 1.06, 0.09, 0.36, WOOD[0], 0.1, 0, -s * 0.2);
    vb.add(x, 1.96, z + 0.13, 0.12, 0.1, 0.4, '#f5c542', 0);
    // pinned notes, the middle one with the candles of a chart
    for (const [nx, ny, w, h, c, r] of [[-0.48, 1.3, 0.44, 0.4, '#fffaf0', 0.05], [0.1, 1.14, 0.5, 0.62, '#fff0a8', -0.05], [0.58, 1.34, 0.32, 0.3, '#ffb0ac', 0.1], [-0.5, 0.82, 0.4, 0.28, '#a6ffc4', -0.05]]) {
      vb.add(x + nx, ny, z + 0.135, w, h, 0.02, c, 0, 0, r);
      if (w < 0.5) for (let i = 0; i < 3; i++) vb.add(x + nx - 0.03, ny + h * 0.18 - i * 0.08, z + 0.15, w * (0.62 - i * 0.12), 0.03, 0.01, '#7a5a60', 0, 0, r);
      vb.add(x + nx, ny + h / 2 - 0.05, z + 0.16, 0.06, 0.06, 0.04, '#e0263a', 0);
    }
    for (const [cx, cy, h, c] of [[-0.14, 1.04, 0.16, '#22a45c'], [0, 1.14, 0.22, '#22a45c'], [0.14, 1.08, 0.14, '#e0263a']]) {
      vb.add(x + 0.1 + cx, cy, z + 0.15, 0.08, h, 0.012, c, 0);
      vb.add(x + 0.1 + cx, cy, z + 0.149, 0.024, h + 0.14, 0.012, c, 0);
    }
  });
  {
    const l = label({ key: 'labels.welcome' }, { color: '#ffe9a8' });
    l.position.set(16.5, 2.3, 14.65);
    scene.add(l);
    ctx.item({ id: 'welcome', x: 16.5, z: 15.2, radius: 1.6, prompt: () => T('prompts.welcome'), hitBox: [16.5, 1.1, 14.65, 1.9, 1.7, 0.5], sound: 'board', action: actions.welcome });
  }

  // On the walls: the chart of the house, shields
  banner(ctx, north, 23.3);
  for (const wall of ['west', 'east']) {
    const side = cut.side('entrance', wall);
    const [x, z] = onWall(side, 22.6, -0.25);
    kit.add('banner_shield_red', x, 0.05, z, { turn: side.turn, slot: side.slot });
  }
  candles(ctx, 21.95, 14.78);
  candles(ctx, 25.2, 16.9, 1.3);
  candles(ctx, 14.8, 21.1, 2.2);

  // Pillars: each one sinks only while it covers the hero
  for (const [x, z] of [[17, 17], [23, 17], [17, 22], [23, 22]]) {
    kit.add(z < 20 ? 'pillar_decorated' : 'pillar', x, 0, z, { slot: cut.add(x, z, 0.46, 2) });
    ctx.solid(x, z, 0.46);
  }

  // The name in gold on the arch towards the treasure
  ctx.on(north.over, () => {
    vb.add(20, 2.78, 14.6, 2.72, 0.86, 0.1, '#eab040', 0);
    vb.add(20, 2.78, 14.63, 2.6, 0.74, 0.1, '#2a1c4a', 0);
    for (const s of [-1, 1]) for (const v of [-1, 1]) vb.add(20 + s * 1.24, 2.78 + v * 0.31, 14.66, 0.1, 0.1, 0.12, '#fff0a8', 0);
  });
  {
    const title = voxelText(CONFIG.name.toUpperCase(), { voxel: 0.072, depth: 0.1 });
    title.position.set(20.02, 2.38, 14.7);
    scene.add(title);
    cut.follow(title, north.over);
  }

  // Direction signs: the arrow follows the camera
  [
    ['labels.toTreasury', 20, 1.75, 14.25, '#f5c542'],
    ['labels.toLibrary', 14.25, 1.75, 19.5, '#e0a96d'],
    ['labels.toPortals', 25.75, 1.75, 19.5, '#b48cff'],
  ].forEach(([key, x, y, z, color]) => {
    const s = label({ key, arrow: true }, { color });
    s.position.set(x, y, z);
    scene.add(s);
  });

  // Red carpet towards the treasury
  rug(ctx, 19, 15, 21, 23, { inset: 0.4 });

  // Oil barrels (south-west corner) → oil market anecdotes
  kit.add('barrel_large_decorated', 15, 0, 24, { turn: 0.5, scale: 0.78 });
  kit.add('barrel_large', 16.02, 0, 24, { turn: -0.4, scale: 0.76 });
  kit.add('barrel_large', 14.98, 0, 23, { turn: 1.9, scale: 0.74 });
  for (const [x, z] of [[15, 24], [16, 24], [15, 23]]) ctx.solid(x, z, 0.3);
  // it leaks
  for (const [x, z, w, d, r] of [[16.5, 23.45, 0.62, 0.4, 0.3], [16.75, 23.3, 0.4, 0.44, 0.9], [16.2, 23.55, 0.34, 0.2, 0]]) vb.add(x, 0.008, z, w, 0.016, d, '#2b2450', 0, r);
  for (const [x, z, w, d, r, c] of [[16.55, 23.42, 0.34, 0.16, 0.3, '#4b3f8c'], [16.72, 23.3, 0.2, 0.22, 0.9, '#4b3f8c'], [16.62, 23.36, 0.14, 0.06, 0.3, '#c86adf'], [16.44, 23.5, 0.1, 0.05, 0.3, '#5fd0e8']]) vb.add(x, 0.012, z, w, 0.016, d, c, 0, r);
  ctx.item({ id: 'oil', x: 15.4, z: 23.6, radius: 1.8, prompt: () => T('prompts.oil'), hitBox: [15.4, 0.45, 23.6, 1.6, 0.9, 1.6], sound: 'barrel', action: () => actions.fact('oil') });

  // Crates (south-east corner) → futures & options anecdotes
  kit.add('crates_stacked', 25, 0, 24, { turn: -1.4, scale: 0.72 });
  kit.add('box_large', 24, 0, 24.02, { turn: 0.16, scale: 0.8 });
  kit.add('box_small_decorated', 25, 0, 23, { turn: -0.35, scale: 0.86 });
  ctx.solid(25, 24, 0.36);
  ctx.solid(24, 24, 0.36);
  ctx.solid(25, 23, 0.31);
  ctx.item({ id: 'crates', x: 24.6, z: 23.6, radius: 1.8, prompt: () => T('prompts.crates'), hitBox: [24.6, 0.5, 23.6, 1.6, 1.1, 1.6], sound: 'crate', action: () => actions.fact('futures') });
}
