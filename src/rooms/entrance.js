import * as THREE from 'three';
import { label } from '../voxel.js';
import { CONFIG } from '../config.js';
import { t as T } from '../i18n.js';
import { block, madeOf } from '../kit.js';
import { LAYER } from '../render.js';
import { make } from '../fx.js';
import { arms, banner, candles, hanger, pillar, rug } from './decor.js';

const [INK, WOOD, GREEN, PINK, RED, PAPER, SCREEN, GOLD, STEEL, SILVER, NAME, OAK] = [3, 7, 16, 18, 19, 48, 49, 54, 55, 56, 57, 59]; // strips of the table in kit.js

// Entrance hall: x 15..25, z 15..24. Spawn at (20, 21).
export function buildEntrance(ctx) {
  const { scene, world, actions, vb, kit } = ctx;
  const { cut } = world;
  const north = cut.side('entrance', 'north');

  // Notice board on the north wall (opens automatically on start)
  kit.kit.pieces.notices ??= notices();
  kit.add('notices', 16.5, 0, 14.5, { slot: north.slot });
  {
    const l = label({ key: 'labels.welcome' }, { color: '#ffe9a8' });
    l.position.set(16.5, 2.3, 14.65);
    scene.add(l);
    ctx.item({ id: 'welcome', x: 16.5, z: 15.2, radius: 1.6, prompt: () => T('prompts.welcome'), hitBox: [16.5, 1.1, 14.65, 1.9, 1.7, 0.5], sound: 'board', action: actions.welcome });
  }

  // On the walls: the chart of the house, shields. A bit farther south the one in the east would stand before the camera of the first screen
  banner(ctx, north, 23.3);
  for (const [wall, along] of [['west', 22.6], ['east', 22.35]]) arms(ctx, cut.side('entrance', wall), along, RED);
  candles(ctx, 23.15, 14.8);
  candles(ctx, 25.2, 16.9, 1.3);
  candles(ctx, 14.8, 21.1, 2.2);
  hanger(ctx, north, 15.05, 7, 25);
  for (const wall of ['west', 'east']) hanger(ctx, cut.side('entrance', wall), 23.6, 6); // what lifts the kegs and the crates

  // Pillars: each one sinks only while it covers the hero
  for (const [x, z] of [[17, 17], [23, 17], [17, 22], [23, 22]]) {
    const slot = cut.add(x, z, 0.46, 2);
    if (z < 20) pillar(ctx, x, z, slot);
    else {
      kit.add('pillar', x, 0, z, { slot });
      hanger(ctx, { axis: 'z', at: z + 0.29, inside: 1, turn: 0, slot }, x, 8, 25);
    }
    ctx.solid(x, z, 0.46);
  }

  nameplate(ctx, 20, 2.8, 14.63, north.over);

  // Direction signs: the arrow follows the camera
  [
    ['labels.toTreasury', 20, 1.75, 14.25, '#f5c542'],
    ['labels.toLibrary', 14.25, 1.75, 19.5, '#e0a96d'],
    ['labels.toPortals', 25.75, 1.75, 19.5, '#b48cff'],
    ['labels.toTrophies', 20, 1.75, 24.75, '#ff9aa8'],
  ].forEach(([key, x, y, z, color]) => {
    const s = label({ key, arrow: true }, { color });
    s.position.set(x, y, z);
    scene.add(s);
  });

  // Red carpet towards the treasury
  rug(ctx, 19, 15, 21, 23, { inset: 0.4, fold: 0.875 }); // there is something under that corner: quests/seals.js

  // What one can only read about is of old oak, what the katana can break is of bright wood
  const oak = { 4: OAK };
  // Oil (south-west corner): big kegs with a tap that drips → oil market anecdotes. Nobody can break these.
  kit.add('keg', 15.05, 0, 23.75, { turn: 2.2, scale: 1.12, strips: oak });
  kit.add('barrel_large_decorated', 16.12, 0, 24, { turn: 0.5, scale: 0.86, strips: oak });
  kit.add('barrel_large', 15.0, 0, 22.72, { turn: 1.9, scale: 0.8, strips: oak });
  ctx.solid(15.05, 23.75, 0.44);
  ctx.solid(16.12, 24, 0.36);
  ctx.solid(15, 22.72, 0.33);
  // it leaks
  for (const [x, z, w, d, r] of [[15.86, 23.12, 0.66, 0.42, 0.3], [16.14, 22.98, 0.42, 0.46, 0.9], [15.56, 23.24, 0.36, 0.22, 0]]) vb.add(x, 0.008, z, w, 0.016, d, '#2b2450', 0, r);
  for (const [x, z, w, d, r, c] of [[15.9, 23.08, 0.36, 0.17, 0.3, '#4b3f8c'], [16.1, 22.98, 0.2, 0.22, 0.9, '#4b3f8c'], [15.98, 23.02, 0.14, 0.06, 0.3, '#c86adf'], [15.8, 23.16, 0.1, 0.05, 0.3, '#5fd0e8']]) vb.add(x, 0.012, z, w, 0.016, d, c, 0, r);
  ctx.item({ id: 'oil', x: 15.4, z: 23.4, radius: 1.9, prompt: () => T('prompts.oil'), hitBox: [15.45, 0.5, 23.4, 1.7, 1, 1.9], sound: 'barrel', action: () => actions.fact('oil') });

  // Goods (south-east corner): big crates one on the other → futures & options anecdotes. Nobody can break these either.
  kit.add('crates_stacked', 24.95, 0, 23.95, { turn: -1.4, scale: 0.86, strips: oak });
  kit.add('box_large', 23.86, 0, 24, { turn: 0.12, scale: 0.94, strips: oak });
  kit.add('box_large', 23.9, 0.7, 24.02, { turn: 0.5, scale: 0.62, strips: oak });
  kit.add('box_large', 25.02, 0, 22.9, { turn: -0.2, scale: 0.84, strips: oak });
  kit.add('coin_stack_small', 24.35, 0, 23.3, { turn: 0.6 });
  ctx.solid(24.95, 23.95, 0.42);
  ctx.solid(23.86, 24, 0.38);
  ctx.solid(25.02, 22.9, 0.34);
  ctx.item({ id: 'crates', x: 24.6, z: 23.5, radius: 1.9, prompt: () => T('prompts.crates'), hitBox: [24.6, 0.5, 23.6, 1.6, 1.1, 1.6], sound: 'crate', action: () => actions.fact('futures') });

  // What the katana can break: along the walls, never on the way to something
  for (const [kind, x, z] of [['vase', 18, 14.95], ['vase', 22.05, 14.95], ['barrel', 25.05, 14.98], ['crate', 24.35, 14.95], ['vase', 25.12, 15.68], ['barrel', 14.95, 15.0], ['vase', 18.05, 24.1], ['vase', 21.95, 24.1], ['stool', 15.15, 16.2], ['stool', 17.15, 23.45], ['stool', 24.75, 21.3], ['bottle', 16.75, 23.1], ['bottle', 15.2, 21.85]]) ctx.breakable(kind, x, z, x * 3 + z);
}

// ------------------------------------------------ the notice board
/** Planks between two posts under a roof of slates, looking at +z. A small blade pins the letter that welcomes whoever arrives. */
function notices() {
  const faces = [];
  const put = (strip, shade, at, size, more) => faces.push(...block(at, size, strip, { edge: 0, shade, ...more }));
  for (let i = 0; i < 4; i++) put(WOOD, 140 + (i % 2) * 40, [0, 0.67 + i * 0.26, 0.05], [1.6, 0.25, 0.08], { edge: 0.02 });
  put(WOOD, 70, [0, 0.46, 0.1], [1.94, 0.1, 0.22], { edge: 0.025 });
  for (const s of [-1, 1]) {
    put(WOOD, 70, [s * 0.86, 1, 0.08], [0.13, 1.54, 0.17], { edge: 0.03 });
    for (let i = 0; i < 4; i++) put(STEEL, 20 + ((i * 5) % 3) * 30, [s * (0.12 + i * 0.27), 1.95 - i * 0.075, 0.17], [0.31, 0.055, 0.46], { edge: 0.015, roll: -s * 0.14 });
  }
  put(SILVER, 60, [0, 2, 0.17], [0.13, 0.08, 0.5], { edge: 0.02 });
  // the letter
  put(PAPER, 30, [-0.36, 1.08, 0.115], [0.56, 0.72, 0.02], { roll: 0.05 });
  for (const [y, w, h] of [[1.29, 0.24, 0.06], [1.16, 0.4, 0.035], [1.07, 0.42, 0.035], [0.98, 0.38, 0.035], [0.89, 0.2, 0.035]]) put(WOOD, 220, [-0.57 + w / 2, y, 0.13], [w, h, 0.01], { roll: 0.05 });
  put(RED, 90, [-0.2, 0.82, 0.14], [0.13, 0.13, 0.03], { edge: 0.03 });
  for (const [strip, along, w, h] of [[SILVER, 0.08, 0.05, 0.16], [SILVER, 0.17, 0.16, 0.035], [INK, 0.32, 0.06, 0.26], [SILVER, 0.25, 0.07, 0.03], [SILVER, 0.33, 0.07, 0.03], [SILVER, 0.41, 0.07, 0.03]]) put(strip, 20, [-0.42 + along * 0.48, 1.34 + along * 0.77, 0.125 + along * 0.42], [w, h, w], { lean: 0.5, roll: -0.5 });
  // a chart, and a promise in gold
  put(PAPER, 60, [0.36, 1.22, 0.112], [0.58, 0.54, 0.02], { roll: -0.03 });
  put(SCREEN, 170, [0.36, 1.22, 0.12], [0.5, 0.46, 0.02], { roll: -0.03 });
  for (const [x, y, h, strip] of [[0.21, 1.13, 0.14, GREEN], [0.36, 1.23, 0.22, GREEN], [0.51, 1.26, 0.15, PINK]]) for (const [w, tall] of [[0.1, h], [0.03, h + 0.14]]) put(strip, 50, [x, y, 0.135], [w, tall, 0.012 - w * 0.05]);
  put(PAPER, 80, [0.38, 0.74, 0.115], [0.4, 0.3, 0.02], { roll: 0.07 });
  put(GOLD, 60, [0.38, 0.75, 0.135], [0.17, 0.17, 0.03], { edge: 0.05 });
  for (const [x, y] of [[0.36, 1.45], [0.37, 0.87]]) put(SILVER, 20, [x, y, 0.14], [0.05, 0.05, 0.05]);
  return madeOf(faces);
}

// ------------------------------------------------ the name of the house on the arch
/** Where a word has its pixels, row by row: [first, last + 1, row], and which ones have nothing above or below them. */
function pixelRows(text) {
  const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const font = '8px "Press Start 2P", monospace';
  g.font = font;
  const [w, h] = [Math.ceil(g.measureText(text).width) || 1, 8]; // the owner may empty the name
  Object.assign(g.canvas, { width: w, height: h });
  Object.assign(g, { font, textBaseline: 'top', fillStyle: '#fff' });
  g.fillText(text, 0, 0);
  const { data } = g.getImageData(0, 0, w, h);
  const on = (x, y) => x >= 0 && x < w && y >= 0 && y < h && data[(y * w + x) * 4 + 3] > 200;
  const rows = (test) => {
    const list = [];
    for (let y = 0; y < h; y++)
      for (let x = 0, from = -1; x <= w; x++) {
        const here = x < w && test(x, y);
        if (here && from < 0) from = x;
        if (!here && from >= 0) list.push([from, x, y]), (from = -1);
      }
    return list;
  };
  return { w: w - 1, h: 7, all: rows(on), tops: rows((x, y) => on(x, y) && !on(x, y - 1)), feet: rows((x, y) => on(x, y) && !on(x, y + 1)) };
}

/** Gold letters in three steps on a plate of dark steel with a silver border. They have a little light of their own, and now and then a glint crosses them. */
function nameplate(ctx, x, y, z, slot) {
  const { w, h, all, tops, feet } = pixelRows(CONFIG.name.toUpperCase());
  const v = Math.min(0.075, 2.3 / w); // one pixel of the letters: a longer name must still fit under the arch
  const bar = ([a, b, row], up, tall, deep, shade) => block([((a + b) / 2 - w / 2) * v, (h / 2 - row - up - tall / 2) * v, deep / 2 + 0.05], [(b - a) * v, tall * v, deep], NAME, { edge: 0, shade }).map((f) => (f.points.every((p) => p[2] === f.points[0][2]) ? f : { ...f, shade: 255 })); // dark sides: the word can be read along the wall too
  const letters = [...all.flatMap((r) => bar(r, 0, 1, 0.12, 85)), ...tops.flatMap((r) => bar(r, 0, 0.4, 0.13, 0)), ...feet.flatMap((r) => bar(r, 1, 0.42, 0.1, 170)), ...feet.flatMap((r) => bar(r, 1.42, 0.34, 0.08, 250))];
  const [W, H] = [w * v + 0.46, h * v + 0.4];
  const border = [];
  for (const s of [-1, 1]) {
    border.push(...block([0, s * (H / 2), 0.05], [W + 0.05, 0.05, 0.12], SILVER, { edge: 0.015, shade: 60 }));
    border.push(...block([s * (W / 2), 0, 0.05], [0.05, H + 0.05, 0.12], SILVER, { edge: 0.015, shade: 60 }));
    for (const u of [-1, 1]) border.push(...block([s * (W / 2 - 0.09), u * (H / 2 - 0.09), 0.06], [0.06, 0.06, 0.05], SILVER, { edge: 0.015, shade: 60 }));
  }
  ctx.kit.kit.pieces.nameplate ??= madeOf([...block([0, 0, 0], [W, H, 0.1], STEEL, { edge: 0, shade: 150 }), ...border, ...letters]);
  ctx.kit.add('nameplate', x, y, z, { slot });

  // the light of the letters, drawn over their fronts
  const P = [];
  const own = [];
  for (const [faces, k] of [[letters, 1], [border, 0]])
    for (const { points, shade } of faces) {
      if (points.some((p) => p[2] !== points[0][2]) || points[0][2] < 0.15) continue; // only what looks at us
      for (const i of [0, 1, 2, 0, 2, 3]) P.push(points[i][0] / 2 + x, points[i][1] / 2 + y, points[i][2] / 2 + z), own.push(k * (1 - shade / 400), slot);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('own', new THREE.Float32BufferAttribute(own, 2));
  const m = make(
    'attribute vec2 own; out vec2 k; void main(){ k = vec2(own.x, position.x + position.y * .5); vec4 v = viewMatrix * vec4(position.x, position.y - drops[int(own.y + .5)], position.z, 1.); v.z += .01; gl_Position = projectionMatrix * v; }',
    'in vec2 k; uniform float at; void main(){ float d = abs(k.y - at); o = vec4(vec3(1., .62, .14) * .5 * k.x + vec3(1., .9, .6) * (step(d, .05) + .35 * step(d, .13)), 1.); }',
  );
  const at = (m.uniforms.at = { value: -1e3 });
  const mesh = new THREE.Mesh(g, m);
  mesh.layers.set(LAYER.effect);
  ctx.scene.add(mesh);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const middle = x + y * 0.5;
  ctx.updaters.push((t) => (at.value = calm.matches ? -1e3 : middle - 2 + (t % 8) * 4)); // every eight seconds
}
