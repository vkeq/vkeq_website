import * as THREE from 'three';
import { label } from '../voxel.js';
import { t as T } from '../i18n.js';
import { rng } from '../textures.js';
import { KitBatch, block, madeOf, palette } from '../kit.js';
import { LAYER, solid } from '../render.js';
import { onWall } from '../cutaway.js';
import { turned } from '../shapes.js';
import { arms, candles, candlestick, hanger, pixels, rug } from './decor.js';
import { chartScreen } from './screens.js';

// Library: x 2..11, z 15..24. Books on every side around a lit fireplace, and in the middle the one about vkeq.

const [TRIM, STONE, PALE, IRON, WOOD, DARK] = [0, 1, 2, 3, 4, 7]; // strips of the table in kit.js
const [RED, BLUE, PAPER, MACHINE, CYAN, EMBERS, GOLD] = [19, 36, 48, 49, 50, 53, 54];
const COVERS = [35, 36, 37, 38, 39, 35, 36, 38];
const LECTERN = { x: 6.5, z: 18.5 };

export function buildLibrary(ctx) {
  const { scene, world, actions, updaters, kit } = ctx;
  const { cut, glows } = world;
  const random = rng(11);
  const pieces = kit.kit.pieces;
  makePieces(pieces, random);
  const [north, south, west, east] = ['north', 'south', 'west', 'east'].map((w) => cut.side('bio', w));
  /** On a wall: `x` along it and `z` out of it, as the room sees it. */
  const on = (side, name, along, y = 0, { x = 0, z = 0, turn = 0, ...more } = {}) => {
    const [bx, bz] = onWall(side, along);
    const [c, s] = [Math.cos(side.turn), Math.sin(side.turn)];
    kit.add(name, bx + x * c + z * s, y, bz - x * s + z * c, { turn: side.turn + turn, slot: side.slot, ...more });
  };

  // ---------- shelves → anecdotes about books
  for (const [id, x] of [['shelf-l', 3.2], ['shelf-r', 9.8]]) {
    on(north, id, x);
    ctx.solid(x, 14.74, 1.62, 0.26);
    ctx.item({ id, x, z: 15.6, radius: 1.8, prompt: () => T('prompts.books'), hitBox: [x, 1, 14.75, 3.2, 2, 0.5], sound: 'shelf', action: () => actions.fact('books') });
  }
  on(west, 'shelf-w', 19.5);
  ctx.solid(1.74, 19.5, 0.26, 0.98);
  // on their boards, where there are no books
  on(north, 'trunk_small_A', 3.2, 0.99, { x: 0, z: 0.24, scale: 0.92, strips: { 1: GOLD } });
  on(north, 'bottle_A_green', 9.8, 1.0, { x: -1.24, z: 0.24, scale: 0.62 });
  on(north, 'bottle_B_brown', 9.8, 1.0, { x: -0.92, z: 0.26, scale: 0.62, strips: { 6: 39 } });
  on(north, 'candle_triple', 9.8, 0.56, { x: 1.06, z: 0.25, scale: 0.7 });
  on(west, 'coin_stack_small', 19.5, 1.0, { x: -0.42, z: 0.24, scale: 0.9 });
  glows.halo(10.86, 0.86, 14.95, 0.9, '#ffae4a', 0.3, north.slot);
  on(north, 'ladder', 4.32, 0, { z: 0.82, lean: [-0.3, 0] });
  // up there something shines: the nest of the crow (quests/crow.js)
  for (const [dx, dy, dz] of [[-0.08, 0.17, 0.12], [0.12, 0.24, 0], [0.02, 0.2, -0.06]]) glows.glint(3.2 + dx, 1.98 + dy, 14.76 + dz, '#ffe9b0', north.slot);
  ctx.solid(4.32, 15.15, 0.24, 0.16);

  fireplace(ctx, north, on);
  lectern(ctx);
  desk(ctx);
  globe(ctx, 2.55, 17.45);
  flyingBooks(ctx);

  // ---------- where one sits and reads
  {
    const [x, z] = [9.6, 22.7];
    roundRug(ctx, x, z, 1.42);
    kit.add('armchair', 10.35, 0.03, 23.1, { turn: -2.25 });
    ctx.solid(10.35, 23.1, 0.4);
    kit.add('round_table', 9.2, 0.03, 23.6);
    kit.add('candle_triple', 9.08, 0.56, 23.5, { scale: 0.8 });
    kit.add('openbook', 9.34, 0.56, 23.68, { scale: 0.5, turn: 0.7 });
    ctx.solid(9.2, 23.6, 0.36);
    glows.halo(9.08, 0.95, 23.5, 1.7, '#ffae4a', 0.34);
    const light = new THREE.PointLight('#ff9f45', 5, 5);
    light.position.set(9.2, 1.35, 23.1);
    scene.add(light);
    kit.add('pile5', 10.95, 0, 22.1, { turn: 0.4 });
    kit.add('pile3', 8.55, 0.03, 22.35, { turn: 1.9 });
    ctx.solid(10.95, 22.1, 0.22);
    ctx.solid(8.55, 22.35, 0.22, 0.18);
  }

  // ---------- books that nobody put back
  for (const [name, x, z, turn] of [['pile5', 8.35, 15.35, 0.3], ['pile3', 5.0, 15.35, 1.2], ['pile3', 2.15, 21.1, 0.2], ['pile5', 2.1, 22.6, 1.1]]) {
    kit.add(name, x, 0, z, { turn });
    ctx.solid(x, z, 0.22);
  }
  // a tower of them in the corner
  kit.add('tower', 10.9, 0, 17.75, { slot: cut.add(10.9, 17.75, 0.32, 1.6) });
  ctx.solid(10.9, 17.75, 0.26);

  // ---------- on the walls
  for (const side of [south, west, east]) for (let along = side.from + 0.5; along < side.to; along++) if (side !== east || Math.abs(along - 19.5) > 1) on(side, 'panel', along);
  for (const [side, along] of [[east, 15.55], [east, 23.6], [west, 15.55], [west, 23.5]]) arms(ctx, side, along, BLUE);
  for (const along of [17.4, 21.6]) hanger(ctx, east, along, 6, 25);
  for (const along of [2.6, 10.4]) on(south, 'ledge', along, 1.02);
  candles(ctx, 2.0, 20.75, 1);

  // ---------- what the katana can break
  for (const [kind, x, z] of [['vase', 2.0, 16.2], ['vase', 11.05, 21.2], ['crate', 10.98, 15.7], ['vase', 2.75, 24.05], ['vase', 6.49, 24.12], ['barrel', 7.45, 24.05], ['stool', 5.8, 22.5], ['stool', 10.35, 16.85]]) ctx.breakable(kind, x, z, x * 5 + z); // 6.49: from 6.5 on it is the violet urn, which the torch above burns out
}

// ------------------------------------------------ the fire
function fireplace(ctx, north, on) {
  const { scene, world, kit, updaters } = ctx;
  const { glows } = world;
  const { slot } = north;
  const [x, z] = [6.5, north.at];
  on(north, 'fireplace', x);
  for (const [dx, dy, dz, turn] of [[-0.12, 0.2, 0.34, 1.5], [0.1, 0.19, 0.24, 1.66], [0, 0.32, 0.29, 1.25]]) kit.add('log', x + dx - Math.sin(turn) * 0.32, dy, z + dz - Math.cos(turn) * 0.32, { turn, lean: [Math.PI / 2, 0], slot, scale: 0.72 });
  ctx.solid(x, z + 0.34, 1.36, 0.34);
  ctx.solid(x, z + 0.8, 1.15, 0.2);
  for (const [dx, dz, size] of [[-0.44, 0.3, 0.34], [0.42, 0.3, 0.38], [-0.16, 0.36, 0.5], [0.16, 0.24, 0.6]]) glows.flame(x + dx, 0.22, z + dz, size, slot);
  glows.halo(x, 0.55, z + 0.5, 2.8, '#ff6a1c', 0.3, slot);
  glows.sparks(x, 0.4, z + 0.42, 0.4, 1.1, 16, '#ff9a34', slot);
  on(north, 'candle_triple', x, 1.34, { x: -1.12, z: 0.36, scale: 0.72 });
  on(north, 'candle_triple', x, 1.34, { x: 1.12, z: 0.36, scale: 0.72, turn: 2 });
  for (const s of [-1, 1]) glows.halo(x + s * 1.12, 1.66, z + 0.42, 0.9, '#ffae4a', 0.3, slot);
  const light = new THREE.PointLight('#ff7f30', 15, 9);
  light.position.set(x, 0.75, z + 1.45);
  scene.add(light);
  updaters.push((t) => (light.intensity = 15 + Math.sin(t * 9) * 1.3 + Math.sin(t * 14.7) * 1.1 + Math.sin(t * 3.1) * 1.2));

  // over it, a market at night: candles that rise like mountains under the moon
  const [w, h] = [52, 24];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const f = (color, px, py, pw, ph) => ((g.fillStyle = color), g.fillRect(px, py, pw, ph));
  ['#1a1650', '#2a2272', '#443098', '#6a44b8'].forEach((color, i) => f(color, 0, i * 6, w, 6));
  f('#fff6d0', 38, 3, 6, 6);
  for (const [px, py] of [[38, 3], [43, 3], [38, 8], [43, 8]]) f('#1a1650', px, py, 1, py > 5 ? 0 : 1);
  for (const [px, py] of [[4, 3], [11, 6], [19, 2], [27, 5], [33, 10], [48, 8], [6, 10]]) f('#cfd6ff', px, py, 1, 1);
  [6, 9, 7, 10, 13, 11, 14, 12, 15, 17, 14, 18, 20].forEach((tall, i) => {
    const up = i === 0 || tall >= [6, 9, 7, 10, 13, 11, 14, 12, 15, 17, 14, 18, 20][i - 1];
    f(up ? '#2fd27a' : '#ff4a62', i * 4 + 2, h - tall - 1, 1, tall);
    f(up ? '#2fd27a' : '#ff4a62', i * 4 + 1, h - tall + 1, 3, tall);
    f(up ? '#b4ffd0' : '#ffc0c6', i * 4 + 1, h - tall + 1, 1, tall);
  });
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.6), solid({ map: pixels(c), grain: 0 }));
  picture.position.set(x, 1.68, z + 0.435);
  picture.layers.set(LAYER.solid);
  scene.add(picture);
  world.cut.follow(picture, slot);
}

// ------------------------------------------------ the book in the middle → about vkeq
function lectern(ctx) {
  const { scene, world, actions, kit, updaters } = ctx;
  const { glows } = world;
  const { x, z } = LECTERN;
  rug(ctx, 5, 17, 8, 20, { cloth: '#2447c4', dark: '#141f66', inset: 0.1 });
  const [y, tilt] = [1.1, 0.5];
  const slot = world.cut.add(x, z, 0.5, 1.3, 0.35);
  kit.add('step', x, 0, z);
  kit.add('lectern', x, 0.13, z, { slot });
  kit.add('slope', x, y, z, { lean: [tilt, 0], slot });
  kit.add('openbook', x, y + Math.cos(tilt) * 0.045, z + Math.sin(tilt) * 0.045, { lean: [tilt, 0], slot });
  for (const s of [-1, 1]) candlestick(ctx, x + s * 1.24, 0.03, z - 1.2, s);
  ctx.solid(x, z, 0.44, 0.4);
  glows.halo(x, 1.25, z, 1.5, '#ffd27a', 0.2, slot);
  glows.beam(x, y + 0.02, z, 0.3, 0.74, 1.7, '#ffcf70', 0.16, slot);
  glows.sparks(x, y + 0.1, z, 0.42, 1.3, 22, '#ffe29a', slot);
  for (let i = 0; i < 6; i++) glows.glint(x - 0.35 + i * 0.14, y + 0.1 + ((i * 0.37) % 0.3), z - 0.2 + ((i * 0.53) % 0.4), '#ffe9b0', slot);
  const l = label({ key: 'labels.about' }, { color: '#ffd27a' });
  l.position.set(x, 1.95, z);
  scene.add(l);
  const light = new THREE.PointLight('#ffd890', 4, 5.5);
  light.position.set(x, 2.1, z + 0.7);
  scene.add(light);
  updaters.push((t) => {
    light.intensity = 4 + Math.sin(t * 2.2) * 0.6;
    l.position.y = 1.95 + Math.sin(t * 2) * 0.04;
  });
  ctx.item({ id: 'bio', x, z, radius: 1.9, prompt: () => T('prompts.bio'), hitBox: [x, 0.7, z, 1, 1.4, 0.9], sound: 'book', action: actions.bio });
}

// ------------------------------------------------ the trading desk → anecdotes about trading
function desk(ctx) {
  const { scene, world, actions, kit, updaters } = ctx;
  const { glows } = world;
  const [x, z] = [4, 22.5];
  kit.add('desk', x, 0, z);
  kit.add('mug', x - 0.72, 0.82, z + 0.2);
  glows.sparks(x - 0.72, 0.96, z + 0.2, 0.05, 0.4, 5, '#8a86a8');
  kit.add('pile3', x + 0.82, 0.82, z + 0.06, { scale: 0.7, turn: 0.4 });
  kit.add('chair', x + 0.08, 0, z + 0.86, { turn: Math.PI + 0.12, scale: 1.25 });
  // one chart that goes on from a screen to the next: three rectangles, one picture, one drawing
  const view = chartScreen(132, 26, { seed: 3, vol: 25 });
  const at = [];
  const uv = [];
  const [w, h] = [0.31, 0.185]; // half sizes
  [[-0.66, 0.36, 0.1], [0, 0, 0], [0.66, -0.36, 0.1]].forEach(([dx, turn, dz], i) => {
    const [cx, cz] = [x + dx, z - 0.2 + dz];
    kit.add('monitor', cx, 0.82, cz, { turn });
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const corner = (u, v) => {
      at.push(cx + u * w * c + 0.034 * s, 1.18 + v * h, cz - u * w * s + 0.034 * c);
      uv.push((i + (u + 1) / 2) / 3, (v + 1) / 2);
    };
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) corner(u, v);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: view.texture })));
  updaters.push((t, dt) => view.tick(dt));
  glows.halo(x, 1.15, z + 0.1, 2.2, '#3ab0ff', 0.22);
  const light = new THREE.PointLight('#5ac8ff', 4, 4.5);
  light.position.set(x, 1.25, z + 0.75);
  scene.add(light);
  ctx.solid(x, z, 1.05, 0.44);
  ctx.solid(x + 0.08, z + 0.86, 0.27);
  ctx.item({ id: 'pc', x, z: 22.4, radius: 1.9, prompt: () => T('prompts.pc'), hitBox: [x, 0.8, z, 2.1, 1.1, 1.2], sound: 'wake', action: actions.pc });
}

// ------------------------------------------------ a globe that turns under the window
// Ten degrees each: # land, ~ ice, the rest is sea
const EARTH = `
.........~~~~~~~~~~~................
......#~##~#~~~~~~~...##...####.....
.#######.###..~~~#..#################
..##########..~..#.################.
.....#########....####.############.
......#######.....###..############.
.......####.......##.#.###########.#
........###.....#######.###.#####...
.........##....#########.#..##..#...
..........###..########......#.#....
..........######..#####.......####..
...........#####...####........##.##
...........#####...####.#......####.
...........####....###.#.....######.
...........###......##........#####.
...........##...................#..#
...........#........................
....~~....~~~....~~~~~~~~~~~~~~~~~..`.trim().split('\n');
function globe(ctx, x, z) {
  const { scene, kit, updaters } = ctx;
  const c = document.createElement('canvas');
  [c.width, c.height] = [36, 18];
  const g = c.getContext('2d');
  EARTH.forEach((row, y) => [...row].slice(0, 36).forEach((k, i) => ((g.fillStyle = k === '#' ? (Math.abs(y - 8.5) < 2 ? '#48b058' : '#9ccc58') : k === '~' ? '#f2fbff' : (i + y) % 2 ? '#2f7fe0' : '#2a70d4'), g.fillRect(i, y, 1, 1))));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 14), solid({ map: pixels(c), grain: 0 }));
  ball.position.set(x, 0.92, z);
  ball.rotation.order = 'ZYX'; // it turns around an axis that leans like the real one
  ball.rotation.z = -0.41;
  ball.layers.set(LAYER.solid);
  scene.add(ball);
  kit.add('globe_stand', x, 0, z);
  ctx.solid(x, z, 0.4);
  updaters.push((t) => (ball.rotation.y = t * 0.35));
}

// ------------------------------------------------ three books that fly around the lectern
function flyingBooks(ctx) {
  const { scene, kit, updaters } = ctx;
  const wings = new THREE.InstancedMesh(new KitBatch(kit.kit).add('halfbook', 0, 0, 0, { scale: 0.74 }).build(), solid({ map: palette(), palette: true }), 6);
  wings.layers.set(LAYER.mover);
  wings.frustumCulled = false;
  scene.add(wings);
  const m = new THREE.Matrix4();
  const wing = new THREE.Matrix4();
  const back = new THREE.Matrix4().makeRotationY(Math.PI);
  const e = new THREE.Euler();
  updaters.push((t) => {
    for (let i = 0; i < 3; i++) {
      const a = t * 0.32 + i * 2.09;
      const flap = 0.35 + Math.sin(t * 5 + i * 1.7) * 0.42;
      m.makeRotationFromEuler(e.set(0.12, -a, 0.1, 'YXZ')).setPosition(LECTERN.x + Math.cos(a) * 1.7, 1.75 + Math.sin(t * 1.3 + i * 2) * 0.16, LECTERN.z + Math.sin(a) * 1.7);
      wings.setMatrixAt(i * 2, wing.makeRotationZ(flap).premultiply(m));
      wings.setMatrixAt(i * 2 + 1, wing.makeRotationZ(-flap).multiply(back).premultiply(m));
    }
    wings.instanceMatrix.needsUpdate = true;
  });
}

function roundRug(ctx, x, z, r) {
  const n = Math.round(r * 64);
  const c = document.createElement('canvas');
  [c.width, c.height] = [n, n];
  const g = c.getContext('2d');
  // rings, each up to this part of the radius, and between two of them a row of small rectangles that lie along the circle
  const [dark, blue, gold] = ['#141f66', '#2447c4', '#eab040'];
  const rings = [[0.2, dark], [0.27, gold], [0.52, blue], [0.56, gold], [0.8, dark], [0.88, blue], [0.93, gold], [2, dark]];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [dx, dy] = [i + 0.5 - n / 2, j + 0.5 - n / 2];
      const far = Math.hypot(dx, dy) / (n / 2);
      const tile = far > 0.64 && far < 0.72 && ((Math.atan2(dy, dx) / Math.PI + 1) * 9) % 1 < 0.6;
      g.fillStyle = tile ? gold : rings.find(([to]) => far < to)[1];
      g.fillRect(i, j, 1, 1);
    }
  const top = new THREE.Mesh(new THREE.CircleGeometry(r, 26), solid({ map: pixels(c), woven: true }));
  top.rotation.x = -Math.PI / 2;
  top.position.set(x, 0.04, z);
  top.layers.set(LAYER.flat);
  ctx.scene.add(top);
  ctx.kit.kit.pieces.rug_rim ??= turned([[2, 0, GOLD], [2, 0.06, GOLD], [0, 0.06, GOLD]], 26);
  ctx.kit.add('rug_rim', x, 0, z, { scale: [r * 1.02, 1, r * 1.02] });
  for (let cz = Math.ceil(z - r); cz <= z + r; cz++) for (let cx = Math.ceil(x - r); cx <= x + r; cx++) if (Math.hypot(cx - x, cz - z) < r) ctx.rugCells.add(`${cx},${cz}`);
}

// ------------------------------------------------ pieces (sizes in tiles, those of `turned` in half tiles)
/** A rectangle that looks at +z: gold on a spine, a line on a page. */
const plate = (x, y, z, w, h, strip, shade = 60) => ({ points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [(x + (i * w) / 2) * 2, (y + (j * h) / 2) * 2, z * 2]), strip, shade });

/** Books side by side from x0 to x1 on a board at height y, no taller than `tall`. They look at +z. */
function books(x0, x1, y, tall, z, random) {
  const faces = [];
  let leaned = false;
  for (let x = x0; x < x1 - 0.06; ) {
    const r = random();
    if (r < 0.07 && !leaned && x > x0) {
      x += 0.05 + random() * 0.08;
      continue;
    }
    if (r < 0.14 && x1 - x > 0.4) {
      const n = 2 + Math.floor(random() * 3);
      for (let i = 0; i < n; i++) faces.push(...lying(x + 0.17, y + i * 0.068, z, 0.3 - i * 0.02, 0.22, COVERS[Math.floor(random() * COVERS.length)], (random() - 0.5) * 0.2));
      x += 0.36;
      continue;
    }
    const w = Math.min(x1 - x, 0.07 + random() * 0.05);
    const h = tall * (0.68 + random() * 0.27);
    const d = 0.26 + random() * 0.05;
    const strip = COVERS[Math.floor(random() * COVERS.length)];
    leaned = r > 0.93 && x > x0 && x1 - x > 0.2;
    faces.push(...block([x + w / 2 + (leaned ? h * 0.12 : 0), y + h / 2, z], [w, h, d], strip, { edge: 0, shade: 45 + Math.floor(random() * 65), roll: leaned ? 0.24 : 0 }));
    if (!leaned && random() < 0.75) {
      const front = z + d / 2 + 0.004;
      faces.push(plate(x + w / 2, y + h * 0.8, front, w, 0.03, GOLD));
      if (random() < 0.6) faces.push(plate(x + w / 2, y + h * 0.18, front, w, 0.03, GOLD));
      else faces.push(plate(x + w / 2, y + h * 0.5, front, w * 0.6, h * 0.24, PAPER, 40));
    }
    x += w + 0.006 + (leaned ? h * 0.24 : 0);
  }
  return faces;
}
/** One book that lies flat: two boards and the paper between them. */
const lying = (x, y, z, w, d, strip, turn = 0) => [
  ...block([x, y + 0.008, z], [w, 0.016, d], strip, { edge: 0, turn, shade: 160 }),
  ...block([x, y + 0.034, z], [w - 0.03, 0.036, d - 0.03], PAPER, { edge: 0, turn, shade: 120 }),
  ...block([x, y + 0.06, z], [w, 0.016, d], strip, { edge: 0, turn, shade: 160 }),
];
/** A bookcase with its back on the wall. `free`: bays without books, [bay, level]. */
function bookcase(w, h, levels, free, random) {
  const d = 0.4;
  const faces = [
    ...block([0, h / 2, 0.03], [w, h, 0.06], DARK, { edge: 0, shade: 225 }),
    ...block([0, 0.07, d / 2 + 0.03], [w + 0.06, 0.14, d + 0.08], WOOD, { shade: 150 }),
    ...block([0, h - 0.02, d / 2 + 0.03], [w + 0.08, 0.1, d + 0.1], WOOD, { shade: 90 }),
    ...block([0, h + 0.05, d / 2 + 0.04], [w + 0.18, 0.06, d + 0.18], WOOD, { shade: 130 }),
  ];
  const bays = Math.max(2, Math.round(w / 1.06));
  const bay = w / bays;
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + i * bay;
    faces.push(...block([x, h / 2, d / 2 + 0.03], [0.1, h - 0.1, d + 0.03], WOOD, { edge: 0.022 }));
    faces.push(...block([x, h - 0.02, d + 0.09], [0.075, 0.075, 0.04], GOLD, { edge: 0.02, roll: Math.PI / 4 }));
  }
  const gap = (h - 0.2) / levels;
  for (let l = 0; l < levels; l++) {
    const y = 0.14 + l * gap;
    if (l) faces.push(...block([0, y - 0.022, d / 2 + 0.01], [w, 0.045, d], WOOD, { edge: 0, shade: 130 }));
    for (let i = 0; i < bays; i++) if (!free.some(([b, v]) => b === i && v === l)) faces.push(...books(-w / 2 + i * bay + 0.06, -w / 2 + (i + 1) * bay - 0.06, y, gap - 0.07, 0.24, random));
  }
  return madeOf(faces);
}

function makePieces(pieces, random) {
  pieces['shelf-l'] ??= bookcase(3.18, 1.9, 4, [[1, 2]], random);
  pieces['shelf-r'] ??= bookcase(3.18, 1.9, 4, [[0, 2], [2, 1]], random);
  pieces['shelf-w'] ??= bookcase(1.9, 1.9, 4, [[0, 2]], random);
  pieces.ledge ??= madeOf([
    ...block([0, 0, 0.17], [1.36, 0.06, 0.34], WOOD),
    ...[-0.5, 0.5].flatMap((x) => block([x, -0.11, 0.1], [0.08, 0.18, 0.2], DARK, { edge: 0.03 })),
    ...books(-0.6, 0.6, 0.03, 0.36, 0.17, random),
  ]);
  pieces.panel ??= madeOf([
    ...block([0, 0.2, 0.06], [1, 0.34, 0.1], WOOD, { edge: 0, shade: 175 }),
    ...[-0.25, 0.25].flatMap((x) => block([x, 0.21, 0.1], [0.4, 0.24, 0.05], WOOD, { edge: 0.02, shade: 120 })),
    ...block([0, 0.42, 0.075], [1, 0.07, 0.17], PALE, { edge: 0.02, shade: 100 }),
    ...block([0, 0.035, 0.075], [1, 0.07, 0.16], WOOD, { edge: 0.02, shade: 150 }),
  ]);
  pieces.ladder ??= madeOf([...[-0.2, 0.2].flatMap((x) => block([x, 0.93, 0], [0.06, 1.86, 0.07], PALE, { edge: 0.015 })), ...Array.from({ length: 7 }, (_, i) => block([0, 0.2 + i * 0.25, 0], [0.36, 0.045, 0.05], WOOD, { edge: 0.01 })).flat()]);
  pieces.fireplace ??= hearth(random);
  pieces.log ??= turned([[0, 0, 9], [0.2, 0, 9], [0.2, 1.8, DARK], [0, 1.8, 9]], 7);
  pieces.step ??= turned([[1.96, 0, TRIM], [1.96, 0.18, TRIM], [1.86, 0.26, GOLD], [1.62, 0.26, GOLD], [1.6, 0.27, WOOD], [0, 0.27, WOOD]], 16);
  pieces.lectern ??= madeOf([
    ...block([0, 0.05, 0], [0.62, 0.1, 0.56], WOOD, { edge: 0.03 }),
    ...block([0, 0.14, 0], [0.46, 0.08, 0.42], GOLD),
    ...block([0, 0.46, 0], [0.26, 0.6, 0.26], WOOD, { edge: 0.05 }),
    ...[-1, 1].flatMap((s) => [...block([s * 0.16, 0.42, 0], [0.07, 0.5, 0.18], DARK, { edge: 0.03 }), ...block([0, 0.5, s * 0.135], [0.12, 0.12, 0.03], GOLD, { edge: 0.02, roll: Math.PI / 4 })]),
    ...block([0, 0.8, 0], [0.42, 0.1, 0.38], GOLD, { edge: 0.035 }),
    // a cloth hangs behind, so it is not a bare board from there
    ...block([0, 0.72, -0.27], [0.5, 0.56, 0.03], RED, { edge: 0, shade: 120 }),
    ...block([0, 0.46, -0.28], [0.5, 0.06, 0.035], GOLD, { edge: 0 }),
    ...block([0, 0.74, -0.29], [0.16, 0.16, 0.03], GOLD, { edge: 0.02, roll: Math.PI / 4 }),
  ]);
  pieces.slope ??= madeOf([...block([0, 0, 0], [0.98, 0.08, 0.72], WOOD, { edge: 0.03, shade: 80 }), ...block([0, 0.05, 0.36], [0.98, 0.09, 0.06], GOLD, { edge: 0.02 })]);
  pieces.openbook ??= openBook();
  pieces.halfbook ??= madeOf([...block([0.17, 0, 0], [0.34, 0.025, 0.42], 35, { edge: 0 }), ...block([0.155, 0.03, 0], [0.29, 0.04, 0.36], PAPER, { edge: 0, shade: 90 }), ...block([0.31, 0, 0.18], [0.07, 0.04, 0.07], GOLD, { edge: 0 }), ...block([0.31, 0, -0.18], [0.07, 0.04, 0.07], GOLD, { edge: 0 })]);
  pieces.desk ??= madeOf([
    ...block([0, 0.78, 0], [2.14, 0.08, 0.9], WOOD, { edge: 0.03, shade: 100 }),
    ...block([0, 0.71, 0], [2.0, 0.08, 0.78], DARK, { shade: 120 }),
    ...block([0, 0.42, -0.34], [1.1, 0.5, 0.05], WOOD, { shade: 130 }),
    ...block([0, 0.42, -0.37], [0.8, 0.34, 0.05], DARK),
    ...[-1, 1].flatMap((s) => [
      ...block([s * 0.76, 0.34, 0], [0.48, 0.68, 0.74], WOOD, { shade: 170 }),
      ...block([s * 0.76, 0.36, -0.37], [0.36, 0.5, 0.04], DARK),
      ...[0.15, 0.36, 0.57].flatMap((y) => [...block([s * 0.76, y, 0.375], [0.4, 0.17, 0.03], WOOD, { edge: 0.012, shade: 60 }), ...block([s * 0.76, y, 0.4], [0.1, 0.04, 0.04], GOLD, { edge: 0.01 })]),
    ]),
    // keyboard, mouse
    ...block([-0.05, 0.835, 0.22], [0.56, 0.03, 0.2], MACHINE, { edge: 0.01, shade: 60 }),
    ...[0.15, 0.21, 0.27].flatMap((z) => block([-0.05, 0.855, z], [0.5, 0.02, 0.04], STONE, { edge: 0, shade: 130 })),
    ...block([0.4, 0.835, 0.24], [0.07, 0.035, 0.11], MACHINE, { edge: 0.012, shade: 60 }),
  ]);
  pieces.monitor ??= madeOf([
    ...block([0, 0.36, 0], [0.68, 0.43, 0.06], MACHINE, { edge: 0.02, shade: 90 }),
    ...block([0, 0.36, -0.05], [0.4, 0.24, 0.05], MACHINE, { shade: 130 }),
    ...block([0, 0.36, -0.08], [0.09, 0.09, 0.02], CYAN, { edge: 0.02, shade: 110, roll: Math.PI / 4 }),
    ...block([0, 0.1, -0.06], [0.07, 0.2, 0.05], MACHINE, { edge: 0.01 }),
    ...block([0, 0.012, -0.03], [0.3, 0.024, 0.2], MACHINE, { edge: 0.008, shade: 60 }),
  ]);
  pieces.mug ??= turned([[0.12, 0, 8], [0.13, 0.26, 8], [0.1, 0.26, 8], [0.1, 0.22, DARK], [0, 0.22, DARK]], 8);
  pieces.globe_stand ??= madeOf([
    ...Array.from({ length: 20 }, (_, i) => (i / 20) * Math.PI * 2).flatMap((a) => block([Math.cos(a) * 0.43, 0.92 + Math.sin(a) * 0.43, 0], [0.045, 0.142, 0.06], GOLD, { edge: 0, roll: a })),
    ...Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2).flatMap((a) => block([Math.sin(a) * 0.52, 0.86, Math.cos(a) * 0.52], [0.215, 0.05, 0.1], WOOD, { edge: 0, turn: a, shade: 90 })),
    ...[0, 1, 2, 3].flatMap((i) => {
      const a = (i + 0.5) * (Math.PI / 2);
      return block([Math.sin(a) * 0.46, 0.44, Math.cos(a) * 0.46], [0.09, 0.84, 0.09], WOOD, { edge: 0.02, turn: a });
    }),
    ...block([0, 0.2, 0], [0.66, 0.05, 0.09], WOOD, { edge: 0.015, turn: Math.PI / 4 }),
    ...block([0, 0.2, 0], [0.66, 0.05, 0.09], WOOD, { edge: 0.015, turn: -Math.PI / 4 }),
    ...block([0, 0.36, 0], [0.09, 0.3, 0.09], GOLD),
  ]);
  pieces.armchair ??= madeOf([
    ...block([0, 0.22, 0], [0.84, 0.24, 0.78], 35, { shade: 130 }),
    ...block([0, 0.38, 0.05], [0.52, 0.14, 0.64], RED, { edge: 0.05, shade: 150 }),
    ...block([0, 0.68, -0.32], [0.84, 0.82, 0.2], 35, { edge: 0.07, lean: -0.14, shade: 130 }),
    ...block([0, 0.72, -0.21], [0.54, 0.52, 0.12], RED, { edge: 0.05, lean: -0.14, shade: 150 }),
    ...[-1, 1].flatMap((s) => [
      ...block([s * 0.36, 0.44, 0.05], [0.17, 0.32, 0.76], 35, { edge: 0.05, shade: 130 }),
      ...block([s * 0.36, 0.61, 0.06], [0.19, 0.05, 0.8], WOOD, { edge: 0.02, shade: 120 }),
      ...block([s * 0.36, 0.44, 0.435], [0.08, 0.2, 0.02], GOLD, { edge: 0 }),
      ...[-0.3, 0.32].flatMap((z) => block([s * 0.33, 0.05, z], [0.09, 0.1, 0.09], GOLD, { edge: 0.02 })),
    ]),
    ...block([0, 0.8, -0.44], [0.2, 0.2, 0.02], GOLD, { edge: 0, lean: -0.14, roll: Math.PI / 4 }),
  ]);
  pieces.round_table ??= turned([[0.5, 0, DARK], [0.42, 0.1, WOOD], [0.13, 0.24, WOOD], [0.11, 0.86, WOOD], [0.3, 0.94, WOOD], [0.74, 0.97, WOOD], [0.76, 1.06, PALE], [0, 1.06, PALE]], 12);
  const heap = (n) => madeOf(Array.from({ length: n }, (_, i) => lying((random() - 0.5) * 0.07, i * 0.068, (random() - 0.5) * 0.06, 0.4 - random() * 0.08, 0.3 - random() * 0.04, COVERS[(i * 3 + n) % COVERS.length], (random() - 0.5) * 0.9)).flat());
  pieces.pile3 ??= heap(3);
  pieces.pile5 ??= heap(6);
  pieces.tower ??= madeOf(Array.from({ length: 23 }, (_, i) => lying(Math.sin(i * 0.55) * 0.05 * (i / 12), i * 0.068, Math.cos(i * 0.4) * 0.03, 0.42 - (i / 23) * 0.12 + random() * 0.05, 0.32 - (i / 23) * 0.06, COVERS[(i * 5 + (i >> 2)) % COVERS.length], (random() - 0.5) * 1.1)).flat());
}

/** The fireplace: hearth, two jambs, stones over the fire, a mantel and the chimney. */
function hearth(random) {
  const faces = [
    ...block([0, 0.035, 0.52], [2.5, 0.07, 1.04], TRIM, { edge: 0.03 }),
    ...block([0, 0.55, 0.05], [1.7, 1, 0.1], IRON, { edge: 0, shade: 215 }), // black with smoke
    ...block([0, 0.1, 0.32], [1.4, 0.08, 0.4], EMBERS, { edge: 0.03, shade: 215 }),
    ...block([0, 1.2, 0.33], [2.72, 0.09, 0.72], TRIM, { edge: 0.03 }),
    ...block([0, 1.29, 0.35], [2.92, 0.09, 0.8], WOOD, { edge: 0.03, shade: 90 }),
    ...block([0, 1.66, 0.2], [1.96, 0.72, 0.4], STONE, { edge: 0.04, shade: 130 }),
    ...block([0, 2.02, 0.22], [2.14, 0.09, 0.5], TRIM, { edge: 0.03 }),
  ];
  for (const s of [-1, 1]) {
    faces.push(...block([s * 1.06, 0.6, 0.3], [0.44, 1.12, 0.6], STONE, { edge: 0.045, shade: 125 }));
    faces.push(...block([s * 1.06, 0.13, 0.32], [0.54, 0.16, 0.7], TRIM, { edge: 0.035 }));
    faces.push(...block([s * 1.06, 1.06, 0.32], [0.54, 0.12, 0.68], TRIM, { edge: 0.03 }));
    faces.push(...block([s * 1.06, 0.6, 0.61], [0.2, 0.2, 0.03], GOLD, { edge: 0.02, roll: Math.PI / 4 }));
    // the gold frame of the picture
    faces.push(...block([s * 0.69, 1.68, 0.42], [0.08, 0.74, 0.08], GOLD, { edge: 0.025 }));
    faces.push(...block([0, 1.68 + s * 0.33, 0.42], [1.46, 0.08, 0.08], GOLD, { edge: 0.025 }));
  }
  // wedge stones over the fire, the middle one of gold
  for (let i = -3; i <= 3; i++) faces.push(...block([i * 0.246, 1.0 + (3 - Math.abs(i)) * 0.012, 0.32], [0.23, i ? 0.26 : 0.32, i ? 0.6 : 0.68], i ? (i % 2 ? STONE : TRIM) : GOLD, { edge: 0.03, shade: 100 + (i & 1) * 20, roll: -i * 0.05 }));
  // the grate, and embers that fell out of it
  for (let i = -4; i <= 4; i++) faces.push(...block([i * 0.17, 0.2, 0.6], [0.03, 0.26, 0.03], IRON, { edge: 0 }));
  faces.push(...block([0, 0.33, 0.6], [1.46, 0.035, 0.035], IRON, { edge: 0 }), ...block([0, 0.12, 0.6], [1.46, 0.03, 0.03], IRON, { edge: 0 }));
  for (let i = 0; i < 14; i++) faces.push(...block([(random() - 0.5) * 1.2, 0.15 + random() * 0.03, 0.2 + random() * 0.26], [0.07, 0.05, 0.07], EMBERS, { edge: 0, shade: 120 + Math.floor(random() * 130), turn: random() * 3, roll: random() }));
  // stones that stick out of the chimney and of the jambs
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    faces.push(...block([side * (0.82 + random() * 0.1), 1.42 + (i / 9) * 0.5, 0.4], [0.2, 0.09, 0.04], STONE, { edge: 0.015, shade: 70 + random() * 80 }));
    faces.push(...block([side * (1 + random() * 0.12), 0.28 + (i / 9) * 0.68, 0.6], [0.2, 0.09, 0.04], STONE, { edge: 0.015, shade: 70 + random() * 80 }));
  }
  return madeOf(faces);
}

/** The big open book, flat on its back: x across the two pages, z from their top to their foot. */
function openBook() {
  const faces = [];
  const bend = [[0, 0.03], [0.05, 0.085], [0.17, 0.1], [0.31, 0.08], [0.4, 0.045]];
  for (const s of [-1, 1]) {
    faces.push(...block([s * 0.215, 0.012, 0], [0.43, 0.024, 0.6], 35, { edge: 0.008 }));
    for (const z of [-0.27, 0.27]) faces.push(...block([s * 0.4, 0.02, z], [0.07, 0.04, 0.07], GOLD, { edge: 0.01 }));
    const at = ([x, y], z) => [s * x * 2, y * 2, z * 2];
    for (let i = 0; i < bend.length - 1; i++) {
      const [a, b] = [bend[i], bend[i + 1]];
      const top = [at(a, 0.27), at(b, 0.27), at(b, -0.27), at(a, -0.27)];
      faces.push({ points: s > 0 ? top : top.reverse(), strip: PAPER, shade: 45 + Math.abs(i - 1.5) * 26 });
      for (const z of [0.27, -0.27]) {
        const end = [[a[0], 0.02], [b[0], 0.02], b, a].map((q) => at(q, z));
        faces.push({ points: z * s > 0 ? end : end.reverse(), strip: PAPER, shade: 170 });
      }
    }
    const edge = [at([0.4, 0.02], 0.27), at([0.4, 0.02], -0.27), at([0.4, 0.045], -0.27), at([0.4, 0.045], 0.27)];
    faces.push({ points: s > 0 ? edge : edge.reverse(), strip: PAPER, shade: 190 });
    // written lines, and a big first letter in gold
    for (let i = 0; i < 6; i++) faces.push(...block([s * (i < 2 && s < 0 ? 0.13 : 0.2), 0.096, -0.19 + i * 0.075], [i === 5 ? 0.16 : i < 2 && s < 0 ? 0.12 : 0.25, 0.012, 0.025], DARK, { edge: 0, shade: 130 }));
  }
  faces.push(...block([-0.28, 0.092, -0.15], [0.1, 0.014, 0.11], GOLD, { edge: 0 }));
  faces.push(...block([0.03, 0.05, 0.34], [0.05, 0.02, 0.16], RED, { edge: 0 })); // the ribbon
  return madeOf(faces);
}
