import * as THREE from 'three';
import { KitBatch, block, frozen, madeOf } from '../kit.js';
import { sculpt } from '../sculpt.js';
import { clump, leaf, tube, turned } from '../shapes.js';

// The eight trophies of the hall, one for each quest, and the V of the house. A trophy stands on y = 0 and is about one tile high.

const TAU = Math.PI * 2;
const CUBE = 0.14; // tiles
const [IRON, WHITE, GOLD, STEEL, SILVER, SCREEN] = [3, 8, 54, 55, 56, 49]; // strips of the table in kit.js
const [HOT, MINT, CORAL, VIOLET] = [53, 50, 52, 51]; // the ones that shine by themselves: two of them have other colours here
const GLASS = 21; // black, and like metal it sends back the light
const [BARK, BLOOM, MOSS, FEATHER, AMBER] = [40, 41, 42, 43, 44]; // of this file only
export const COLOURS = {
  [MINT]: ['#d8ffe6', '#4ff09a', '#12a864', '#0a5a48'],
  [CORAL]: ['#ffe0e0', '#ff6a78', '#d02448', '#6a1238'],
  [GLASS]: ['#9a8cff', '#2c2454', '#0e0a20', '#05040c'],
  [BARK]: ['#b08078', '#74485a', '#3d2440'],
  [BLOOM]: ['#fff4f8', '#ffc6dc', '#f78fb8', '#cf5a98', '#7c3a7e'],
  [MOSS]: ['#b4e884', '#5aac60', '#28685a'],
  [FEATHER]: ['#8ea4f0', '#3b4484', '#1a1c42', '#0a0a1e'],
  [AMBER]: ['#ffe88a', '#ffb93a', '#e07c1c', '#8a3c10'],
};

// ------------------------------------------------ shapes, in units of the models (half a tile)
/** A flat shape made thick: its corners counterclockwise seen from +z, from -d to d. */
function thick(shape, d, strip, shade = 60) {
  const [front, back] = [d, -d].map((z) => shape.map(([x, y]) => [x, y, z]));
  return [
    { points: front, strip, shade },
    { points: [...back].reverse(), strip, shade },
    ...shape.map((_, i) => {
      const j = (i + 1) % shape.length;
      return { points: [back[i], back[j], front[j], front[i]], strip, shade: shade + 90 };
    }),
  ];
}
/** The V of the house: one arm is a stroke, the other a katana with the point down. About 1.1 wide and 1.35 high, its middle at the origin. */
export function vee(d, { stroke = SILVER, blade = SILVER, guard = GOLD, grip = STEEL, bold = 1 } = {}) {
  const up = 0.06;
  const left = [[0, -0.72], [0.52, 0.5], [0.52 - 0.27 * bold, 0.5], [0, -0.72 + 0.6 * bold]].map(([x, y]) => [-x, y + up]).reverse();
  // along the katana from its point, and across it
  const on = (a, b, w, v = w) => [[a, w], [b, v], [b, -v], [a, -w]].map(([t, c]) => [t * 0.345 + c * 0.939, -0.72 + up + t * 0.939 - c * 0.345]);
  const w = 0.085 * bold;
  return [
    ...thick(left, d, stroke, 40),
    ...thick([[0, -0.72 + up], ...on(0.2, 0.86, w).slice(0, 3), on(0.36, 0.36, w)[3]], d, blade, 20),
    ...thick(on(0.86, 0.94, w * 2.2), d * 1.35, guard, 40),
    ...[0, 1, 2, 3].flatMap((i) => thick(on(0.94 + i * 0.115, 1.055 + i * 0.115, w * 0.8), d * 1.1, i % 2 ? guard : grip, 50)),
  ];
}
/** A ring around the z axis: at each of its `n` places `at(i)` says [how thick, which strip]. `from` and `to` for a part of it. */
export function ring(R, at, { n = 48, sides = 6, from = 0, to = TAU } = {}) {
  const loop = Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    const [r] = at(i % n);
    return Array.from({ length: sides }, (_, j) => {
      const b = (j / sides) * TAU;
      return [Math.sin(a) * (R + Math.cos(b) * r), Math.cos(a) * (R + Math.cos(b) * r), Math.sin(b) * r];
    });
  });
  return loop.slice(1).flatMap((next, i) => next.map((_, j) => ({ points: [loop[i][j], next[j], next[(j + 1) % sides], loop[i][(j + 1) % sides]], strip: at(i)[1], shade: 50 + ((i * 31 + j * 17) % 70) })));
}

// ------------------------------------------------ the garden: a cherry tree in a bowl
function bonsai(random) {
  const faces = [...tube([[0.02, 0.3, 0], [0.2, 0.62, 0.05], [-0.08, 0.92, 0.1], [0.06, 1.2, 0]], [0.15, 0.1, 0.08, 0.05], BARK, 7)];
  for (const line of [[[-0.02, 0.86, 0.09], [0.24, 1.0, 0.12], [0.44, 1.08, 0.14]], [[0.08, 0.76, 0.07], [-0.2, 0.94, -0.06], [-0.42, 1.02, -0.12]], [[-0.02, 0.98, 0.06], [0.06, 1.06, 0.24], [0.12, 1.08, 0.4]]]) faces.push(...tube(line, [0.07, 0.045, 0.02], BARK, 5));
  for (let i = 0; i < 4; i++) faces.push(...tube([[0.02, 0.42, 0], [Math.cos(i * 1.6) * 0.2, 0.42, Math.sin(i * 1.6) * 0.2], [Math.cos(i * 1.6) * 0.34, 0.37, Math.sin(i * 1.6) * 0.34]], [0.08, 0.05, 0.02], BARK, 5));
  const crown = [[0.04, 1.36, 0, 0.33], [0.47, 1.16, 0.14, 0.27], [-0.45, 1.13, -0.12, 0.29], [0.14, 1.16, 0.43, 0.26], [-0.04, 1.16, -0.43, 0.27], [-0.24, 1.28, 0.24, 0.2]];
  for (const [x, y, z, r] of crown) faces.push(...clump([x, y, z], r, BLOOM, random, { middle: 1.22, tall: 0.5 }));
  for (let i = 0; i < 84; i++) {
    const [x, y, z, r] = crown[i % crown.length];
    const v = new THREE.Vector3(random() - 0.5, random() - 0.4, random() - 0.5).normalize().multiplyScalar(r * (0.94 + random() * 0.22));
    faces.push(...leaf([x + v.x, y + v.y * 0.85, z + v.z], 0.05 + random() * 0.05, BLOOM, Math.round(20 + random() * 120), random));
  }
  // moss in the bowl, and petals that have fallen on it
  for (let i = 0; i < 7; i++) faces.push(...clump([Math.cos(i * 0.9) * 0.36, 0.38, Math.sin(i * 0.9) * 0.36], 0.13, MOSS, random));
  for (let i = 0; i < 14; i++) faces.push(...leaf([Math.cos(i * 2.4) * (0.2 + random() * 0.6), i % 3 ? 0.47 : 0.03, Math.sin(i * 2.4) * (0.2 + random() * 0.6)], 0.05, BLOOM, 60, random));
  return madeOf(faces);
}

// ------------------------------------------------ the order book: a screen on both sides, its bars are added one by one (they move)
export const BARS = Array.from({ length: 9 }, (_, i) => ({ y: 0.565 - i * 0.049, strip: i < 4 ? CORAL : i > 4 ? MINT : 25, long: [0.3, 0.52, 0.4, 0.2, 0.54, 0.26, 0.46, 0.54, 0.34][i] }));
const desk = () =>
  madeOf([
    ...block([0, 0.025, 0], [0.34, 0.05, 0.26], SILVER, { edge: 0.015 }),
    ...block([0, 0.09, 0], [0.09, 0.1, 0.07], STEEL, { edge: 0.015 }),
    ...block([0, 0.37, 0], [0.74, 0.54, 0.1], STEEL, { edge: 0.03, shade: 60 }),
    ...block([0, 0.37, 0], [0.64, 0.46, 0.108], SCREEN, { edge: 0, shade: 170 }),
  ]);

/** How a cloth feels a trophy that is turned so: a ball [x, y, z, r] in every little cube of space where there is some of it. */
export function feel(kit, parts, turn) {
  const batch = new KitBatch(kit);
  for (const [name, x, y, z, more] of parts) batch.add(name, x, y, z, more);
  const { attributes, index } = batch.build().rotateY(turn);
  const corners = [0, 1, 2].map(() => new THREE.Vector3());
  const p = new THREE.Vector3();
  const cubes = new Map();
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = corners.map((v, k) => v.fromBufferAttribute(attributes.position, index.getX(i + k)));
    const n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / CUBE);
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
      p.copy(a).multiplyScalar(n - u - v).addScaledVector(b, u).addScaledVector(c, v).divideScalar(n * CUBE).round();
      cubes.set(p.x + p.y * 100 + p.z * 10000, [p.x * CUBE, p.y * CUBE, p.z * CUBE, CUBE * 0.85]);
    }
  }
  return [...cubes.values()];
}

/** Makes the pieces and says what each trophy is made of: [piece, x, y, z, options]. `glow`: its light. */
export function makeTrophies(kit, random) {
  const { pieces } = kit;
  pieces.bonsai ??= bonsai(random);
  pieces.bonsai_bowl ??= turned([[0.36, 0, GOLD], [0.38, 0.05, GOLD], [0.28, 0.1, WHITE], [0.52, 0.2, WHITE], [0.62, 0.34, WHITE], [0.64, 0.42, GOLD], [0.56, 0.42, GOLD], [0.54, 0.36, MOSS], [0, 0.4, MOSS]], 14);
  // everything with z is there on both sides
  pieces.head_bull ??= sculpt(
    [
      [0.0, 0.1, 0, 0.15, 0.06, 0.3, 0, 0.14], // neck
      [0.08, 0.34, 0, 0.125, 0.24, 0.25, 0, 0.085],
      [0.24, 0.25, 0, 0.085, 0.31, 0.2, 0, 0.072], // muzzle
      [0.33, 0.215, 0.045, 0.022, 0.35, 0.215, 0.05, 0.018],
      [0.05, 0.38, 0.11, 0.035, -0.01, 0.37, 0.23, 0.02], // ears
      [0.16, 0.37, 0.085, 0.025, 0.2, 0.36, 0.085, 0.02], // brows
    ],
    GOLD,
    { step: 0.03, melt: 0.05 },
  );
  pieces.head_horns ??= sculpt([[0.07, 0.43, 0.07, 0.042, 0.09, 0.49, 0.2, 0.036], [0.09, 0.49, 0.2, 0.036, 0.19, 0.64, 0.22, 0.012]], WHITE, { step: 0.024 });
  pieces.head_bear ??= sculpt(
    [
      [0.0, 0.1, 0, 0.16, -0.08, 0.3, 0, 0.15],
      [-0.1, 0.36, 0, 0.145, -0.15, 0.36, 0, 0.135],
      [-0.22, 0.32, 0, 0.075, -0.32, 0.3, 0, 0.055],
      [-0.36, 0.32, 0, 0.025, -0.37, 0.32, 0, 0.022], // nose
      [-0.06, 0.49, 0.1, 0.05, -0.05, 0.51, 0.115, 0.042], // ears
      [-0.21, 0.41, 0.07, 0.022, -0.25, 0.39, 0.06, 0.018],
    ],
    GOLD,
    { step: 0.03, melt: 0.05 },
  );
  pieces.heads_foot ??= turned([[0.5, 0, STEEL], [0.5, 0.1, STEEL], [0.4, 0.16, GOLD], [0.34, 0.26, STEEL], [0, 0.26, STEEL]], 8);
  pieces.little_anvil ??= madeOf([
    ...block([0, 0.04, 0], [0.44, 0.08, 0.28], STEEL, { shade: 120 }),
    ...block([0, 0.1, 0], [0.34, 0.06, 0.2], STEEL, { shade: 90 }),
    ...block([0, 0.17, 0], [0.18, 0.12, 0.13], STEEL, { shade: 120 }),
    ...block([-0.02, 0.27, 0], [0.42, 0.11, 0.2], STEEL, { shade: 70, edge: 0.02 }),
    ...block([-0.25, 0.29, 0], [0.09, 0.07, 0.15], STEEL, { shade: 70 }),
    ...tube([[0.36, 0.55, 0], [0.6, 0.57, 0], [0.86, 0.62, 0]], [0.16, 0.1, 0.015], STEEL, 8),
    // a hammer that somebody has put down
    ...block([-0.12, 0.045, 0.24], [0.085, 0.085, 0.15], SILVER, { edge: 0.018 }),
    ...block([0.09, 0.04, 0.25], [0.36, 0.035, 0.035], BARK, { edge: 0.008 }),
  ]);
  // white hot in the middle, red towards the ends
  pieces.hot_blade ??= madeOf([
    ...Array.from({ length: 11 }, (_, i) => {
      const k = i / 10 - 0.42;
      return block([k * 0.98, 0.385 + k * 0.22 + k * k * 0.12, 0], [0.105, i > 9 ? 0.04 : 0.075, 0.03], HOT, { edge: 0.008, roll: 0.22 + k * 0.24, shade: Math.round(8 + Math.abs(k - 0.1) * 230) });
    }).flat(),
    ...block([-0.47, 0.3, 0], [0.1, 0.04, 0.028], IRON, { edge: 0.006, roll: 0.12 }),
  ]);
  pieces.vee_ring ??= madeOf([
    ...ring(0.78, (i) => (i % 10 === 5 ? [0.045, STEEL] : [i % 10 === 4 || i % 10 === 6 ? 0.125 : 0.085, GOLD]), { n: 50 }).map((f) => ({ ...f, points: f.points.map(([x, y, z]) => [x, y + 0.95, z]) })),
    ...vee(0.085).map((f) => ({ ...f, points: f.points.map(([x, y, z]) => [x * 0.86, y * 0.86 + 0.95, z]) })),
  ]);
  pieces.vee_foot ??= turned([[0.4, 0, GOLD], [0.4, 0.06, GOLD], [0.3, 0.1, STEEL], [0.14, 0.14, GOLD], [0.12, 0.2, GOLD], [0, 0.2, GOLD]], 10);
  pieces.order_book ??= desk();
  pieces.book_bar ??= madeOf(block([0, 0, 0], [1, 0.034, 0.004], WHITE, { edge: 0, shade: 70 }));
  pieces.slime_body ??= turned([[0, 0], [0.62, 0.02], [0.7, 0.18], [0.66, 0.44], [0.47, 0.72], [0.24, 0.86], [0, 0.88]].map(([r, y]) => [r, y, AMBER]), 18);
  const eyes = [-1, 1].flatMap((s) => [...block([s * 0.1, 0.2, 0.31], [0.065, 0.1, 0.06], IRON, { edge: 0.015, shade: 230 }), ...block([s * 0.1 + 0.015, 0.228, 0.342], [0.026, 0.03, 0.01], WHITE, { edge: 0, shade: 0 })]);
  pieces.slime_face ??= madeOf([...eyes, ...block([0, 0.125, 0.335], [0.08, 0.024, 0.03], IRON, { edge: 0, shade: 230 }), ...block([-0.13, 0.36, 0.12], [0.1, 0.03, 0.06], WHITE, { edge: 0.01, shade: 0, roll: 0.5 }), ...block([-0.2, 0.3, 0.13], [0.035, 0.03, 0.03], WHITE, { edge: 0, shade: 0 })]);
  pieces.crow_body ??= sculpt(
    [
      [-0.08, 0.32, 0, 0.09, 0.07, 0.38, 0, 0.1], // body, towards +x
      [0.07, 0.42, 0, 0.085, 0.13, 0.5, 0, 0.066],
      [0.13, 0.53, 0, 0.072, 0.17, 0.53, 0, 0.066], // head
      [-0.14, 0.29, 0, 0.055, -0.38, 0.17, 0, 0.03], // tail
      [0.02, 0.38, 0.08, 0.055, -0.26, 0.25, 0.085, 0.022], // folded wings
    ],
    FEATHER,
    { step: 0.026, melt: 0.045 },
  );
  pieces.crow_beak ??= madeOf([
    ...tube([[0.42, 1.06, 0], [0.56, 1.05, 0], [0.74, 0.97, 0]], [0.075, 0.055, 0.012], IRON, 5),
    ...[-1, 1].flatMap((s) => [...block([0.185, 0.548, s * 0.064], [0.034, 0.034, 0.02], 25, { edge: 0.006, shade: 40 }), ...block([0.192, 0.548, s * 0.075], [0.014, 0.018, 0.012], IRON, { edge: 0, shade: 255 }), ...tube([[-0.02, 0.54, s * 0.09], [0.0, 0.42, s * 0.09]], [0.022, 0.018], IRON, 4)]),
    // the key hangs from it by its ring
    ...ring(0.09, () => [0.026, GOLD], { n: 12, sides: 4 }).map((f) => ({ ...f, points: f.points.map(([x, y, z]) => [z + 0.62, y + 0.9, x]) })),
    ...block([0.31, 0.32, 0], [0.026, 0.2, 0.026], GOLD, { edge: 0.006, shade: 50 }),
    ...[0.24, 0.285].flatMap((y) => block([0.31, y, 0.032], [0.022, 0.026, 0.05], GOLD, { edge: 0.004, shade: 50 })),
  ]);
  pieces.crow_branch ??= madeOf([
    ...tube([[-0.66, 0.24, 0.1], [-0.3, 0.42, 0.02], [0.14, 0.38, 0], [0.62, 0.52, -0.08]], [0.07, 0.075, 0.06, 0.03], BARK, 6),
    ...tube([[0.3, 0.42, -0.02], [0.44, 0.34, 0.16], [0.6, 0.36, 0.28]], [0.04, 0.03, 0.012], BARK, 5),
    ...tube([[-0.4, 0.38, 0.03], [-0.56, 0.52, -0.12], [-0.6, 0.66, -0.2]], [0.045, 0.03, 0.012], BARK, 5),
    ...tube([[0.02, -0.06, 0], [-0.04, 0.2, 0.03], [-0.02, 0.4, 0]], [0.15, 0.09, 0.07], BARK, 6), // the stump it grows from
    ...tube([[0.02, 0.06, 0], [0.24, 0.03, 0.14], [0.36, 0, 0.2]], [0.09, 0.06, 0.02], BARK, 5),
    ...tube([[0.02, 0.06, 0], [-0.2, 0.03, 0.18], [-0.3, 0, 0.28]], [0.09, 0.06, 0.02], BARK, 5),
    ...tube([[0.02, 0.06, 0], [-0.06, 0.03, -0.22], [-0.1, 0, -0.34]], [0.09, 0.06, 0.02], BARK, 5),
  ]);
  if (!pieces.dark_swordsman) {
    const p = frozen(kit.hero, 'stroke', 0.62);
    pieces.dark_swordsman = { ...p, strip: p.strip.map(() => GLASS) };
  }
  // the cut is widest in the middle and ends in nothing
  pieces.round_cut ??= madeOf(ring(0.84, (i) => [0.012 + 0.062 * Math.sin((Math.PI * i) / 40) ** 0.7, VIOLET], { n: 40, sides: 5, from: 0.4, to: 5.6 }));

  // the coins in the slime, just under its skin: around it, how high, how far from the middle, how much each looks up
  const COINS = [[0.85, 0.17, 0.395, 0.05], [2.05, 0.29, 0.345, 0.5], [2.8, 0.13, 0.4, 0], [3.7, 0.3, 0.335, 0.55], [4.6, 0.15, 0.395, 0.05], [5.45, 0.28, 0.35, 0.45], [1.3, 0.41, 0.24, 0.95], [4.4, 0.42, 0.225, 1]];
  return {
    garden: { glow: '#ff86b8', parts: [['bonsai_bowl', 0, 0, 0], ['bonsai', 0, 0, 0]] },
    statues: { glow: '#ffb43a', parts: [['heads_foot', 0, 0, 0], ['head_bull', 0.05, 0.05, 0, { scale: 1.1 }], ['head_horns', 0.05, 0.05, 0, { scale: 1.1 }], ['head_bear', -0.05, 0.05, 0, { scale: 1.1 }]] },
    blade: { glow: '#ff7a2a', parts: [['little_anvil', 0, 0, 0, { scale: 1.2 }], ['hot_blade', 0, 0, 0, { scale: 1.2 }]] },
    seals: { glow: '#ffd25a', parts: [['vee_foot', 0, 0, 0], ['vee_ring', 0, 0, 0]] },
    tape: { glow: '#5ae0b0', parts: [['order_book', 0, 0, 0]] },
    slime: { glow: '#ffcf3a', parts: [['slime_body', 0, 0.03, 0, { scale: 1.15 }], ['slime_face', 0, 0.03, 0, { scale: 1.15 }], ...COINS.map(([a, y, r, up]) => ['coin', Math.sin(a) * r, y + 0.03, Math.cos(a) * r, { turn: a, lean: [Math.PI / 2 - up, 0], scale: 0.85 }])] },
    crow: { glow: '#7f9cff', parts: [['crow_branch', 0, 0, 0], ['crow_body', 0, 0, 0], ['crow_beak', 0, 0, 0]] },
    shadow: { glow: '#a070ff', parts: [['dark_swordsman', 0, 0, 0, { scale: 0.62 }], ['round_cut', 0, 0.34, 0, { lean: [Math.PI / 2 - 0.36, 0.18] }]] },
  };
}
