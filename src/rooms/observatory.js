import * as THREE from 'three';
import { KitBatch, block, madeOf } from '../kit.js';
import { BAYER, LAYER, NOISE, drops, time } from '../render.js';
import { onWall } from '../cutaway.js';
import { rng } from '../textures.js';
import { clump, tube, turned } from '../shapes.js';
import { t as T } from '../i18n.js';

// The observatory: x 29..38, z 28..37, behind the round door of the trophy hall. A round shaft dug in the rock, the only place from which one
// sees the sky: moonlight falls down it on a big brass telescope, and a still pool shows the round hole up there with the stars in it.
// The way from the door (x 29, z 32..33) to the telescope stays free, and so does the floor around it.

const [ROCK, GROUND, MOSS, BRASS, SLAB, SLATE] = [80, 81, 82, 85, 86, 58]; // strips of the table in kit.js, the first ones as in cave.js
const [INK, FLAME, PAPER, STEEL, SILVER, OAK] = [3, 25, 48, 55, 56, 59];
const [CYAN, VIOLET, PINK] = [50, 51, 52];
const C = { x: 33.5, z: 32.5 }; // the middle of the shaft
const R = 4.72; // how wide it is
const HIGH = 6.8; // how high the rock is drawn: more than the camera ever sees
const LEAN = 0.66; // of the telescope from the vertical, towards north
const AXLE = 2.42; // how high it turns
const POOL = { x: 31.3, z: 35.35, r: 1.02 };
const THREAD = [31.0, 35.85]; // where the thickest thread of water falls into it
const RINGS = { x: 36.35, z: 34.75, y: 1.52 }; // the armillary sphere
const TABLE = { x: 31.05, z: 29.75, turn: 0.72 };
const LEDGE = { a: 1.98, y: 2.35 }; // where the ladder goes: angle around the middle, height
const TAU = Math.PI * 2;
/** On a circle around the middle of the shaft. The angle 0 looks south, a quarter of a turn looks east. */
const round = (a, r) => [C.x + Math.sin(a) * r, C.z + Math.cos(a) * r];

export function buildObservatory(ctx) {
  const { scene, world, glows, kit } = ctx;
  const { cut } = world;
  const random = rng(91);
  const between = (a, b) => a + (b - a) * random();
  const pieces = kit.kit.pieces;
  makePieces(pieces, random);
  const whole = (name, faces, slot = 0) => ((pieces[name] = madeOf(faces)), kit.add(name, 0, 0, 0, { slot })); // faces that already are where they belong
  const inHalves = (points) => points.map((p) => p.map((v) => v * 2)); // the pieces of the kit are in half tiles

  // ---------- the rock: four arcs, each sinks with the wall behind it
  const slots = {};
  ['south', 'east', 'north', 'west'].forEach((name, side) => {
    const slot = (slots[name] = cut.like([cut.side('observatory', name)], HIGH - 0.3));
    const middle = (side * TAU) / 4;
    // its columns, and in the west the way in
    const door = name === 'west';
    const columns = door ? [-0.785, -0.6, -0.45, -0.31, 0.31, 0.45, 0.6, 0.785] : Array.from({ length: 9 }, (_, i) => (i / 8 - 0.5) * 1.5708);
    const layers = [[-0.1, 0], [0.42, 0.16], [0.6, -0.1], [1.15, 0.02], [1.5, 0.24], [1.68, -0.12], [2.35, 0], [2.62, 0.2], [2.8, -0.16], [3.6, 0.06], [3.95, 0.26], [4.15, -0.06], [5.1, 0.1], [5.5, 0.26], [5.7, 0], [HIGH, 0.12]]; // height, how far out: the stone lies in beds, and each bed leaves a ledge
    const at = (i, j) => {
      const [y, out] = layers[j];
      const a = middle + columns[i];
      const edge = i % (columns.length - 1) === 0; // the four arcs meet here
      const k = Math.sin(a * 7 + j * 2.1) * 0.13 + Math.sin(a * 17 + j * 5.3) * 0.08;
      const [x, z] = round(a + (edge || (door && y < 3) ? 0 : Math.sin(a * 23 + j * 3.7) * 0.045), R - out + k);
      return [x, y + (j && j < layers.length - 1 ? Math.sin(a * 11 + j) * 0.07 : 0), z];
    };
    const faces = [];
    const face = (points, strip, shade) => faces.push({ points: inHalves(points), strip, shade: Math.round(shade) });
    for (let j = 1; j < layers.length; j++)
      for (let i = 1; i < columns.length; i++) {
        if (door && i === 4 && layers[j][0] < 2.7) continue;
        const ledge = layers[j][1] < layers[j - 1][1] - 0.15; // it looks up
        const [a, b, c, d] = [at(i, j - 1), at(i - 1, j - 1), at(i - 1, j), at(i, j)];
        const strip = () => (ledge ? (random() < 0.3 ? MOSS : GROUND) : j % 5 === 3 ? GROUND : ROCK);
        const tone = (ledge ? 40 : 95) + between(0, 70) + (j % 3) * 14;
        if ((i + j) % 2) face([a, b, c], strip(), tone), face([a, c, d], strip(), tone + between(-18, 18));
        else face([a, b, d], strip(), tone), face([b, c, d], strip(), tone + between(-18, 18));
      }
    // the top, for when it has sunk: a rough edge that closes the shaft. And its two ends, for when the arc beside it has sunk: the rock is thick
    const far = (n, y) => { const [x, z] = round(middle + columns[n], 5.75); return [x, y, z]; };
    const last = columns.length - 1;
    for (let i = 1; i <= last; i++) face([at(i, layers.length - 1), at(i - 1, layers.length - 1), far(i - 1, HIGH - 0.1), far(i, HIGH - 0.1 + (i % 2) * 0.1)], GROUND, between(90, 170));
    for (let j = 1; j < layers.length; j++) {
      const [low, high] = [layers[j - 1][0], layers[j][0]];
      const bed = [j % 5 === 3 ? GROUND : ROCK, 128 + ((j * 37) % 60)];
      face([at(0, j - 1), far(0, low), far(0, high), at(0, j)], ...bed);
      face([far(last, low), at(last, j - 1), at(last, j), far(last, high)], ...bed);
    }
    if (door) for (const [i, s] of [[3, 1], [4, -1]]) for (let j = 1; layers[j][0] < 2.7; j++) { // the thickness of the rock on both sides of the way in
      const [a, b] = [at(i, j - 1), at(i, j)];
      const back = ([, y, z]) => [28.2, y, z];
      face(s > 0 ? [a, b, back(b), back(a)] : [b, a, back(a), back(b)], ROCK, between(140, 210));
    }
    whole('shaft-' + name, faces, slot);
  });
  const against = (a) => slots[['south', 'east', 'north', 'west'][Math.round(a / (TAU / 4)) % 4]];

  // roots that come down from above, and what grows on the ledges
  for (const [a, y0, y1] of [[0.5, 6.4, 2.9], [2.55, 6.4, 1.7], [2.75, 6.6, 3.3], [3.62, 6.4, 2.3], [1.2, 6.6, 3.6], [5.45, 6.4, 3.1], [5.7, 6.6, 4]]) {
    const points = Array.from({ length: 5 }, (_, i) => { const [x, z] = round(a + Math.sin(i * 1.9 + a) * 0.05, R - 0.32 - 0.1 * Math.sin(i * 2.3)); return [x * 2, (y0 + ((y1 - y0) * i) / 4) * 2, z * 2]; });
    whole('root-' + a, tube(points, [0.2, 0.16, 0.12, 0.07, 0.02], OAK, 5), against(a));
  }
  for (const [a, y, s] of [[1.75, 0.55, 0.3], [2.5, 1.6, 0.34], [3.3, 2.75, 0.4], [0.75, 1.62, 0.3], [2.9, 0.5, 0.36], [3.9, 1.6, 0.3], [1.35, 2.72, 0.32], [5.5, 1.6, 0.3], [0.1, 2.7, 0.34]]) {
    const [x, z] = round(a, R - 0.16);
    whole('moss-' + a, clump([x * 2, y * 2, z * 2], s * 1.25, MOSS, random).map((f) => ({ ...f, points: f.points.map(([p, q, r]) => [p, y * 2 + (q - y * 2) * 0.4, r]) })), against(a));
  }
  for (const [a, y, s, strip] of [[2.2, 1.66, 0.52, CYAN], [2.28, 1.62, 0.34, CYAN], [3.05, 0.56, 0.46, VIOLET], [1.5, 0.56, 0.42, CYAN], [0.95, 2.72, 0.5, PINK], [3.45, 1.66, 0.5, CYAN], [3.55, 1.6, 0.32, CYAN], [5.62, 0.56, 0.44, VIOLET], [0.32, 0.56, 0.4, CYAN], [2.62, 3.95, 0.55, VIOLET]]) {
    const [x, z] = round(a, R - 0.2);
    kit.add('crystal0', x, y - 0.06, z, { turn: a, lean: [-0.35, 0.1], scale: [s, s * 1.5, s], slot: against(a), strips: { [CYAN]: strip } });
    kit.add('crystal1', ...[round(a + 0.05, R - 0.26)].flatMap(([p, q]) => [p, y - 0.06, q]), { turn: a + 2, lean: [-0.6, -0.3], scale: [s * 0.62, s * 0.95, s * 0.62], slot: against(a), strips: { [CYAN]: strip } });
  }

  // ---------- the floor: worn flagstones in rings, lighter where the moon falls
  {
    const faces = [{ points: inHalves(Array.from({ length: 24 }, (_, i) => [...round((i / 24) * TAU, 5.1)]).map(([x, z]) => [x, -0.07, z])), strip: INK, shade: 60 }];
    [[1.42, 2.12, 13], [2.12, 2.86, 18], [2.86, 3.62, 24], [3.62, 4.32, 28], [4.32, 5, 32]].forEach(([r0, r1, n], k) => {
      for (let i = 0; i < n; i++) {
        const [a0, a1] = [i, i + 1].map((q) => ((q + k * 0.37) / n) * TAU);
        const g = 0.022; // the gap
        const h = between(-0.022, 0.012);
        const corner = (a, r, u, v, inset, y) => { const [x, z] = round(a + (u * (g + inset)) / r, r + v * (g + inset)); return [x, y, z]; };
        const rim = (inset, y) => [corner(a0, r1, 1, -1, inset, y), corner(a1, r1, -1, -1, inset, y), corner(a1, r0, -1, 1, inset, y), corner(a0, r0, 1, 1, inset, y)];
        const [x, z] = round((a0 + a1) / 2, (r0 + r1) / 2);
        if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + 0.16) continue;
        const [top, low] = [rim(0.035, h), rim(0, h - 0.05)];
        const wet = random() < 0.05;
        const shade = [22, 40, 84, 124, 150][k] + between(0, 48);
        faces.push({ points: inHalves(top), strip: wet ? MOSS : SLAB, shade: Math.round(shade) });
        for (let j = 0; j < 4; j++) faces.push({ points: inHalves([low[j], low[(j + 1) % 4], top[(j + 1) % 4], top[j]]), strip: SLAB, shade: j === 0 ? 30 : 170 });
      }
    });
    // all around them the rock again: it climbs into the four corners of the room. And the earth around the pool
    for (let i = 0; i < 4; i++) {
      const line = [[0.28, 0], [0.45, 0.22], [0.62, 0.62], [0.785, 0.95], [0.95, 0.5], [1.12, 0.3], [1.29, 0]].map(([a, y]) => {
        const turn = (i * TAU) / 4 + a;
        const h = y ? y + between(-0.12, 0.16) : -0.05;
        const [[x0, z0], [x1, z1]] = [round(turn, 4.86), round(turn, 5 / Math.cos(a > 0.785 ? 1.5708 - a : a) + 0.06)];
        return [[x0, -0.06, z0], [x1, h, z1]];
      });
      for (let j = 1; j < line.length; j++) {
        const [[a, b], [c, d]] = [line[j - 1], line[j]];
        faces.push({ points: inHalves([a, b, d]), strip: ROCK, shade: Math.round(between(80, 170)) }, { points: inHalves([a, d, c]), strip: j % 3 ? GROUND : MOSS, shade: Math.round(between(80, 170)) });
      }
    }
    faces.push({ points: inHalves(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; const r = POOL.r + between(0.3, 0.5); return [POOL.x + Math.sin(a) * r, -0.04, POOL.z + Math.cos(a) * r]; })), strip: GROUND, shade: 150 });
    whole('flags', faces);
  }
  kit.add('round_steps', C.x, 0, C.z);

  // ---------- the telescope
  kit.add('pier', C.x, 0.42, C.z);
  kit.add('fork', C.x, 0, C.z);
  kit.add('scope', C.x, AXLE, C.z, { lean: [-LEAN, 0] });
  kit.add('finder', C.x, AXLE + 0.33 * Math.sin(LEAN), C.z + 0.33 * Math.cos(LEAN), { lean: [-LEAN, 0] });
  kit.add('weight', C.x + 0.7, 1.56, C.z - 0.46);
  kit.add('gear', C.x - 0.66, AXLE, C.z, { lean: [0, Math.PI / 2], scale: 0.62 });
  kit.add('gear', C.x - 0.66, AXLE - 0.78, C.z + 0.24, { lean: [0, Math.PI / 2], scale: 0.24 });
  kit.add('handwheel', C.x - 0.82, AXLE - 0.78, C.z + 0.24, { lean: [0, Math.PI / 2], scale: 0.42 });
  for (const [w, d] of [[1.3, 0.62], [0.62, 1.3], [1.02, 1.02]]) ctx.solid(C.x, C.z, w, d);
  ctx.item({ id: 'telescope', x: C.x, z: C.z + 1.5, radius: 1.9, prompt: () => T('prompts.telescope'), hitBox: [C.x, 1.9, C.z + 0.4, 1.4, 3.6, 3.2], sound: 'telescope', action: () => ctx.actions.gaze() });

  // ---------- where one works: a table with charts and a lamp, books, a sphere of rings that turns, a ladder to a ledge
  {
    const { x, z, turn } = TABLE;
    const on = (dx, dz) => [x + dx * Math.cos(turn) + dz * Math.sin(turn), z + dz * Math.cos(turn) - dx * Math.sin(turn)];
    kit.add('chart_table', x, 0, z, { turn });
    const put = (name, dx, y, dz, more = {}) => { const [px, pz] = on(dx, dz); kit.add(name, px, y, pz, { ...more, turn: turn + (more.turn ?? 0) }); };
    put('lamp', -0.52, 0.74, -0.2, { scale: 1 });
    put('pile3', 0.55, 0.74, -0.2, { turn: 0.4, scale: 0.9 });
    put('pile5', -1.05, 0, -0.25, { turn: 1, scale: 1.1 });
    put('pile3', -1.02, 0, 0.3, { turn: 2.2, scale: 1.1 });
    ctx.solid(...on(0, 0), 0.62, 0.5);
    const [lx, lz] = on(-0.52, -0.2);
    glows.halo(lx, 1.02, lz, 1.5, '#ffae4a', 0.42);
    ctx.lamp('#ffb060', 7, 4.6, ...((p) => [p[0], 1.35, p[1]])(on(-0.3, 0.35)), (t) => 0.93 + 0.07 * Math.sin(t * 7) * Math.sin(t * 3.1));
  }
  kit.add('sphere_stand', RINGS.x, 0, RINGS.z);
  ctx.solid(RINGS.x, RINGS.z, 0.42);
  {
    const [x, z] = round(LEDGE.a, R - 0.42);
    kit.add('shelf_rock', x, LEDGE.y, z, { turn: LEDGE.a, slot: against(LEDGE.a) });
    const [fx, fz] = round(LEDGE.a, R - 1.12);
    kit.add('ladder', fx, 0, fz, { turn: LEDGE.a, lean: [0.2, 0], scale: [1.1, 1.36, 1.1], slot: against(LEDGE.a) });
    kit.add('lamp', ...((p) => [p[0], LEDGE.y + 0.02, p[1]])(round(LEDGE.a - 0.07, R - 0.62)), { slot: against(LEDGE.a) });
    kit.add('pile3', ...((p) => [p[0], LEDGE.y, p[1]])(round(LEDGE.a + 0.09, R - 0.5)), { turn: 2, slot: against(LEDGE.a) });
    glows.halo(...((p) => [p[0], LEDGE.y + 0.3, p[1]])(round(LEDGE.a - 0.07, R - 0.62)), 1.3, '#ffae4a', 0.36, against(LEDGE.a));
    ctx.lamp('#ffb060', 5, 4, ...((p) => [p[0], LEDGE.y + 0.55, p[1]])(round(LEDGE.a, R - 1.1)));
    ctx.solid(...round(LEDGE.a, R - 0.9), 0.4);
  }
  // fallen stones, and a rim of rough ones around the pool
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU;
    const s = between(0.13, 0.22);
    kit.add('rock' + (i % 4), POOL.x + Math.sin(a) * (POOL.r + 0.08), -0.02, POOL.z + Math.cos(a) * (POOL.r + 0.08), { turn: a * 3, scale: [s * 2, s * 1.3, s * 2], strips: { 27: i % 4 ? ROCK : MOSS } });
  }
  for (const [a, r, s] of [[2.35, 4.2, 0.3], [2.52, 4.3, 0.2], [3.75, 4.25, 0.24], [0.42, 4.25, 0.3], [0.6, 4.4, 0.18], [5.35, 4.3, 0.22]]) { const [x, z] = round(a, r); kit.add('rock' + (Math.round(a * 10) % 4), x, -0.02, z, { turn: a * 7, scale: [s * 2, s * 1.7, s * 2], strips: { 27: ROCK } }); }
  for (const [w, d] of [[0.95, 0.5], [0.5, 0.95], [0.75, 0.75]]) ctx.solid(POOL.x, POOL.z, w, d);
  // the corners of the room are rock
  for (const h of [-1, 1]) for (const v of [-1, 1]) for (const [x, z, w, d] of [[4.15, 4.15, 0.85, 0.85], [4.6, 2.7, 0.4, 0.6], [2.7, 4.6, 0.6, 0.4]]) ctx.solid(C.x + h * x, C.z + v * z, w, d);

  // ---------- the light: one wide cone from the hole above, with dust in it
  glows.beam(C.x, 0.02, C.z, 3.1, 1.7, 9, '#b4c8ff', 0.17);
  glows.beam(C.x, 9, C.z, 1.7, 3.1, -9, '#b4c8ff', 0.16);
  glows.beam(C.x, 9, C.z, 1.1, 2.1, -9, '#c8d8ff', 0.26);
  glows.sparks(C.x, 6.4, C.z, 2.1, -6, 46, '#cfdcff');
  glows.halo(C.x, 0.3, C.z, 6.6, '#7f9cff', 0.16);
  ctx.lamp('#c2d2ff', 50, 9, C.x, 5.2, C.z);
  const thread = (a, from, to, wide, out = 0.3) => { const [x, z] = round(a, R - out); return { x, z, from, to, wide, slot: against(a) }; };
  ctx.parent.add(water([{ x: THREAD[0], z: THREAD[1], from: 4, to: 0, wide: 0.075, slot: slots.south }, thread(2.42, 5.6, 0, 0.05), thread(3.35, 4.1, 0, 0.04), thread(1.32, 5.6, 0.02, 0.045)]));
  const hoops = world.put(new KitBatch(kit.kit).add('hoops', 0, 0, 0), LAYER.flat, ctx.parent);
  hoops.position.set(RINGS.x, RINGS.y, RINGS.z);
  hoops.rotation.set(0.4, 0, 0.12);
  ctx.updaters.push((t) => (hoops.rotation.y = t * 0.22));

  // the round door
  const side = cut.side('trophies', 'east');
  const [x, z] = onWall(side, 32.5, -0.25);
  const door = new THREE.Group();
  world.put(new KitBatch(ctx.kit.kit).add('wall', x, 0, z, { turn: side.turn, slot: side.slot, strips: { 0: 61, 1: 62 } }), undefined, door);
  scene.add(door);
  ctx.updaters.push(() => (door.visible = !world.hidden.observatory.visible));
}

/** What the room is made of, as pieces for a KitBatch. The ladder, the books and the crystals are the ones of the library and of the portals. */
function makePieces(pieces, random) {
  pieces.round_steps ??= turned([[2.56, 0, SLAB], [2.56, 0.2, SLAB], [2.44, 0.28, SLAB], [2.02, 0.28, SLAB], [2.02, 0.5, SLAB], [1.9, 0.58, SLAB], [1.48, 0.58, SLAB], [1.48, 0.8, SLAB], [1.36, 0.88, SLAB]], 20);
  // ---- the telescope: a pier and a fork that carry it, the tube around the axle (y 0), a small one along it to aim, wheels to turn it
  pieces.pier ??= turned([[0.92, 0, STEEL], [0.92, 0.18, STEEL], [0.76, 0.28, BRASS], [0.56, 0.36, STEEL], [0.44, 1.1, STEEL], [0.54, 1.22, BRASS], [0.54, 1.42, BRASS], [0.42, 1.52, STEEL], [0.42, 2.16, STEEL], [0.66, 2.36, BRASS], [0.66, 2.56, BRASS]], 10);
  pieces.fork ??= madeOf([
    ...block([0, 1.72, 0], [1.2, 0.18, 0.4], STEEL),
    ...[-1, 1].flatMap((s) => [...block([s * 0.5, 2.08, 0], [0.14, 0.76, 0.3], STEEL, { lean: 0 }), ...block([s * 0.5, AXLE, 0], [0.18, 0.26, 0.4], BRASS)]),
    ...block([0, AXLE, 0], [1.5, 0.11, 0.11], SILVER, { lean: 0.785 }),
    ...block([0.7, AXLE - 0.32, -0.24], [0.07, 0.86, 0.07], SILVER, { lean: 0.6 }), // the arm of the counterweight
  ]);
  pieces.weight ??= turned([[0, 0, STEEL], [0.36, 0.08, STEEL], [0.46, 0.3, STEEL], [0.46, 0.44, BRASS], [0.36, 0.7, STEEL], [0, 0.78, STEEL]], 9);
  pieces.scope ??= turned([
    [0, -3.95, INK], [0.17, -3.95, STEEL], [0.17, -3.6, STEEL], [0.1, -3.54, BRASS], [0.1, -3.26, BRASS], [0.25, -3.16, BRASS], [0.25, -2.74, STEEL], [0.36, -2.64, BRASS], [0.36, -2.2, BRASS], // the eyepiece
    [0.45, -2.08, BRASS], [0.45, -1.36, BRASS], [0.53, -1.32, STEEL], [0.53, -1.08, STEEL], [0.45, -1.04, BRASS], [0.45, -0.4, BRASS], [0.6, -0.34, STEEL], [0.6, 0.34, STEEL], [0.45, 0.4, BRASS], [0.45, 1.5, BRASS], [0.53, 1.54, STEEL], [0.53, 1.78, STEEL], [0.45, 1.82, BRASS], [0.45, 2.6, BRASS],
    [0.58, 2.76, BRASS], [0.58, 3.9, BRASS], [0.65, 3.94, STEEL], [0.65, 4.12, STEEL], [0.54, 4.12, STEEL], [0.54, 3.5, INK], [0, 3.5, CYAN], // the hood and the glass in it
  ], 12);
  pieces.finder ??= turned([[0, -1.5, INK], [0.13, -1.5, STEEL], [0.13, -1.2, STEEL], [0.1, -1.16, BRASS], [0.1, 0.8, BRASS], [0.16, 0.9, STEEL], [0.16, 1.3, STEEL], [0.1, 1.3, INK], [0, 1.1, INK]], 6);
  pieces.gear ??= wheel(14, 6);
  pieces.handwheel ??= wheel(0, 5);

  // ---- the table with the charts: circles, a line that falls through them, notes
  const ink = (points) => ({ points: points.map(([x, z]) => [x * 2, 0.7475 * 2, z * 2]), strip: INK, shade: 60 });
  const ring = (x, z, r, n = 14) => Array.from({ length: n }, (_, i) => [i, i + 1].map((k) => (k / n) * TAU)).map(([a, b]) => ink([[x + Math.sin(a) * r, z + Math.cos(a) * r], [x + Math.sin(b) * r, z + Math.cos(b) * r], [x + Math.sin(b) * (r - 0.02), z + Math.cos(b) * (r - 0.02)], [x + Math.sin(a) * (r - 0.02), z + Math.cos(a) * (r - 0.02)]]));
  const line = (x, z, w, turn) => { const [c, s] = [Math.cos(turn), Math.sin(turn)]; return ink([[-w, 0.01], [w, 0.01], [w, -0.01], [-w, -0.01]].map(([a, b]) => [x + a * c + b * s, z + b * c - a * s])); };
  pieces.chart_table ??= madeOf([
    ...block([0, 0.68, 0], [1.6, 0.08, 0.92], OAK),
    ...[-0.66, 0.66].flatMap((x) => [...block([x, 0.32, -0.34], [0.1, 0.64, 0.1], OAK, { shade: 150 }), ...block([x, 0.32, 0.34], [0.1, 0.64, 0.1], OAK, { shade: 150 }), ...block([x, 0.16, 0], [0.07, 0.07, 0.6], OAK, { shade: 170 })]),
    ...block([-0.02, 0.732, 0.06], [0.86, 0.014, 0.62], PAPER, { edge: 0, turn: 0.06, shade: 60 }),
    ...block([0.44, 0.738, 0.22], [0.42, 0.014, 0.34], PAPER, { edge: 0, turn: -0.5, shade: 90 }),
    ...ring(-0.1, 0.06, 0.24), ...ring(-0.1, 0.06, 0.15, 10), ...ring(-0.02, 0.18, 0.035, 6),
    line(0.06, 0.08, 0.3, 0.9), line(0.26, -0.1, 0.09, 0), line(0.26, -0.14, 0.07, 0), line(0.26, -0.18, 0.09, 0), line(0.44, 0.2, 0.12, -0.5), line(0.46, 0.25, 0.1, -0.5),
    ...[[0.5, -0.3, 0.3], [0.52, -0.22, 0.2]].flatMap(([x, z, t]) => tube([[x * 2 - 0.4, 1.56, z * 2], [x * 2 + 0.4, 1.56, z * 2 + t]], [0.07, 0.07], PAPER, 5)), // rolled up
  ]);
  pieces.lamp ??= turned([[0.24, 0, STEEL], [0.24, 0.08, STEEL], [0.16, 0.12, BRASS], [0.18, 0.34, FLAME], [0.15, 0.54, FLAME], [0.24, 0.58, STEEL], [0.09, 0.78, STEEL], [0, 0.86, BRASS]], 8);

  // ---- the sphere of rings: what stays still, and what turns
  pieces.sphere_stand ??= madeOf([
    ...block([0, 0.07, 0], [0.8, 0.14, 0.8], SLAB, { turn: 0.785 }), ...block([0, 0.19, 0], [0.56, 0.1, 0.56], SLATE, { turn: 0.785 }), ...block([0, 0.52, 0], [0.13, 0.6, 0.13], BRASS), ...block([0, 0.84, 0], [0.24, 0.07, 0.24], BRASS, { turn: 0.785 }),
  ]);
  const hoop = (r, wide, tip, turn) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, 0, 'YXZ'));
    const at = (i, k, y) => new THREE.Vector3(Math.sin((i / 24) * TAU) * k, y, Math.cos((i / 24) * TAU) * k).applyQuaternion(q).toArray();
    return Array.from({ length: 24 }, (_, i) => [[r, -wide, r, wide, 50], [r, wide, r * 0.9, wide, 15], [r * 0.9, wide, r * 0.9, -wide, 130], [r * 0.9, -wide, r, -wide, 190]].map(([r0, y0, r1, y1, shade]) => ({ points: [at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1)], strip: BRASS, shade }))).flat();
  };
  const land = clump([0, 0, 0], 0.4, 22, random).map((f, i) => ({ ...f, strip: Math.sin(f.points[0][0] * 9 + f.points[0][1] * 7) > 0.25 ? 16 : 22 }));
  pieces.hoops ??= madeOf([...hoop(1.16, 0.075, 0, 0), ...hoop(1.06, 0.045, Math.PI / 2, 0), ...hoop(1.06, 0.045, Math.PI / 2, Math.PI / 2), ...hoop(0.9, 0.09, 0.41, 0.6), ...land, ...block([0, 0, 0], [0.035, 1.3, 0.035], SILVER, { edge: 0 })]);
  pieces.shelf_rock ??= madeOf(clump([0, 0, 0], 1.5, ROCK, random).map((f) => ({ ...f, strip: f.points.every((p) => p[1] > 0.1) ? MOSS : ROCK, points: f.points.map(([x, y, z]) => [x, y > 0 ? y * 0.04 : y * 0.62, z * 0.75]) })));
}

/** A wheel around the vertical axis, one unit wide, with or without teeth. */
function wheel(teeth, spokes) {
  const faces = [];
  const n = teeth ? teeth * 4 : 24;
  const h = 0.09;
  const rim = (i) => (teeth ? ((i & 3) < 2 ? 1.12 : 0.94) : 1);
  const at = (i, r, y) => [Math.sin((i / n) * TAU) * r, y, Math.cos((i / n) * TAU) * r];
  for (let i = 0; i < n; i++) {
    const [r, q, inner] = [rim(i), rim(i + 1), teeth ? 0.72 : 0.86];
    faces.push({ points: [at(i, r, h), at(i + 1, q, h), at(i + 1, inner, h), at(i, inner, h)], strip: BRASS, shade: 40 });
    faces.push({ points: [at(i, inner, -h), at(i + 1, inner, -h), at(i + 1, q, -h), at(i, r, -h)], strip: BRASS, shade: 150 });
    faces.push({ points: [at(i, r, -h), at(i + 1, q, -h), at(i + 1, q, h), at(i, r, h)], strip: BRASS, shade: 110 });
    faces.push({ points: [at(i, inner, h), at(i + 1, inner, h), at(i + 1, inner, -h), at(i, inner, -h)], strip: BRASS, shade: 180 });
  }
  for (let i = 0; i < spokes; i++) faces.push(...block([Math.sin((i / spokes) * TAU) * 0.2, 0, Math.cos((i / spokes) * TAU) * 0.2], [0.05, 0.05, 0.4], BRASS, { edge: 0, turn: (i / spokes) * TAU, shade: 70 }));
  faces.push(...block([0, 0, 0], [0.17, 0.14, 0.17], STEEL, { edge: 0.03 }));
  return madeOf(faces);
}

/** The still pool that shows the hole of the shaft, and the threads of water that fall from the ledges: one drawing. */
function water(threads) {
  const P = [];
  const own = []; // for a thread: which side of it, how long it is, the wall it sinks with. The pool has no width
  const quad = (points, extra) => { for (const i of [0, 1, 2, 0, 2, 3]) P.push(...points[i]), own.push(...extra(i)); };
  const s = POOL.r + 0.06;
  quad([[-s, s], [s, s], [s, -s], [-s, -s]].map(([x, z]) => [POOL.x + x, -0.015, POOL.z + z]), () => [0, 0, 0]);
  for (const { x, z, from, to, wide, slot } of threads) quad([[x, to, z], [x, to, z], [x, from, z], [x, from, z]], (i) => [wide * (i % 3 ? 1 : -1), from - to, slot]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3));
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    uniforms: { time, drops },
    vertexShader: `attribute vec3 own; uniform float drops[${drops.value.length}]; out vec3 at, thread; out float deep;
      void main() {
        at = position; thread = own; vec4 v = viewMatrix * vec4(position.x, position.y - drops[int(own.z + .5)], position.z, 1.);
        v.x += own.x; v.z += abs(own.x) * 2.; deep = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `layout(location = 0) out highp vec4 gColour; layout(location = 1) out highp vec4 gShape;
      in vec3 at, thread; in float deep; uniform float time;
      ${BAYER}${NOISE}
      void main() {
        float b = bayer(ivec2(gl_FragCoord.xy)), near = floor(deep * 32.) / 32.; vec3 c;
        gShape = vec4(1., 1., near, deep - near); // no outline around water
        if (thread.y > 0.) { // it falls in threads that come apart below
          float n = puff(vec2(at.x * 9. + thread.x * 40., at.y * 1.7 + time * 4.)), k = abs(thread.x) / .075;
          if (k > .16 + n * .9 - .2 * smoothstep(1.4, 0., at.y) * b) discard;
          c = mix(vec3(.06, .15, .31), vec3(.3, .5, .78), step(.6, n + b * .25));
        } else {
          vec2 q = (at.xz - vec2(${POOL.x}, ${POOL.z})) / ${POOL.r.toFixed(2)}, way = normalize(at.xz - cameraPosition.xz + 1e-4), hit = q - vec2(${((THREAD[0] - POOL.x) / POOL.r).toFixed(3)}, ${((THREAD[1] - POOL.z) / POOL.r).toFixed(3)});
          float r = length(q); if (r > 1.) discard;
          float wave = length(hit); q += normalize(hit + 1e-4) * sin(wave * 26. - time * 5.) * .03 * exp(-wave * 2.2); // rings from where the water falls in
          // the hole up there, seen in the water: its edge is near and moves with us, the sky in it is far and moves less
          vec2 hole = q + way * .13, sky = hole * .8 + way * .55 / clamp((cameraPosition.y - at.y) / length(at.xz - cameraPosition.xz), .3, 2.);
          float rock = length(hole) + (puff(vec2(atan(hole.y, hole.x) * 3., 4.)) - .5) * .12;
          c = vec3(.006, .022, .045) + vec3(.02, .05, .075) * step(.55, puff(q * 6. + time * .12));
          if (rock < .8) {
            c = mix(vec3(.05, .1, .3), vec3(.012, .022, .1), floor(smoothstep(.8, .1, rock) * 5. + b * .9) / 5.);
            vec2 id = floor(sky * 11.), f = abs(fract(sky * 11.) - .2 - .6 * vec2(h2(id + 3.), h2(id + 8.))); float k = h2(id);
            if (k > .62 && max(f.x, f.y) < .08 + .11 * step(.88, k)) c = mix(vec3(.2, .35, .9), vec3(1.2, 1.25, 1.3), k) * (.7 + .3 * sin(time * 1.3 + k * 60.));
            float moon = length(hole - vec2(.5, -.5)); // only a slice of it looks over the edge
            if (moon < .42) c = vec3(.86, .92, 1.06) * (.72 + .28 * step(.42, puff(hole * 9. + 2.))) * (moon > .39 ? .8 : 1.);
            // now and then something bright goes by, very slowly: a blade, with its light behind it
            float t = fract(time / 24.) * 24. - 6.; vec2 from = vec2(-.62, -.5), run = normalize(vec2(.78, .62)), e = hole - from - run * t * .11; float along = dot(e, run), aside = abs(e.x * run.y - e.y * run.x);
            if (t > 0. && along < .1 && along > -.5 && aside < .022 + .02 * step(-.12, along)) c = mix(vec3(.3, .5, 1.1) * (1. + along * 1.8), vec3(1.7, 1.8, 2.), step(-.12, along));
          } else if (rock < .86) c = vec3(.1, .17, .3);
          if (r > .9) c = mix(c, vec3(.03, .12, .15), .7);
          if (abs(wave - .1) < .03 || abs(fract(wave * 2.4 - time * .5) - .5) < .02 * (1. + b)) c += vec3(.1, .16, .24) * exp(-wave * 1.4);
        }
        gColour = vec4(c, -1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.layers.set(LAYER.flat);
  mesh.frustumCulled = false; // shortcut: always drawn while the room is open, it is one small call. Give the threads their real width if that changes
  return mesh;
}
