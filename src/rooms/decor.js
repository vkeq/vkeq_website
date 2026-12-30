import * as THREE from 'three';
import { LAYER, solid } from '../render.js';
import { block, madeOf } from '../kit.js';
import { onWall } from '../cutaway.js';
import { turned } from '../shapes.js';
import { stirred, hangs } from '../sway.js';

// What more than one room uses. Every builder draws into the shared batches of `ctx`.

const [INK, RED, GOLD, STEEL, SILVER, OAK, VELVET] = [3, 19, 54, 55, 56, 59, 76]; // strips of the table in kit.js

/**
 * The shield of the house, looking at +z around the origin: dark steel, a thin silver border and the V of vkeq,
 * which is a stroke of chrome and a katana with the point down.
 */
function shield() {
  const half = [[0, 0.82], [0.3, 0.72], [0.66, 0.84], [0.68, 0.08], [0.5, -0.45], [0, -0.98]]; // its right side, from the top to the point
  const keel = (x) => 0.2 - x * 0.24; // the middle comes forward, so the two sides take the light in two ways
  const faces = [];
  for (const s of [-1, 1]) {
    const face = (points, strip, shade) => faces.push({ points: (s > 0 ? points : [...points].reverse()).map(([x, y, h]) => [s * x, y, h]), strip, shade });
    const at = (k, up) => half.map(([x, y]) => [x * k, y * k, keel(x * k) + up]);
    // something flat that stands out from the plate: its corners counterclockwise, how high it is
    const slab = (shape, h, strip, shade) => {
      const top = shape.map(([x, y]) => [x, y, keel(x) + h]);
      face(top, strip, shade);
      top.forEach((a, i) => {
        const b = top[(i + 1) % top.length];
        face([b, a, [a[0], a[1], keel(a[0])], [b[0], b[1], keel(b[0])]], strip, 200);
      });
    };
    const [out, rim, plate, back] = [at(1, 0.06), at(0.88, 0.06), at(0.88, 0), half.map(([x, y]) => [x, y, -0.06])];
    face([...plate].reverse(), STEEL, s > 0 ? 120 : 70);
    face(back, OAK, 120); // seen from behind the pillar
    for (let i = 0; i < half.length - 1; i++) {
      const j = i + 1;
      face([out[i], rim[i], rim[j], out[j]], SILVER, 70);
      face([rim[i], plate[i], plate[j], rim[j]], SILVER, 200);
      face([out[j], back[j], back[i], out[i]], SILVER, 170);
    }
    if (s < 0) {
      slab([[0, -0.72], [0.5, 0.5], [0.36, 0.5], [0, -0.42]], 0.09, SILVER, 10);
      slab([[0, -0.42], [0.36, 0.5], [0.24, 0.5], [0, -0.16]], 0.09, SILVER, 130);
      continue;
    }
    // along the katana from its point, and across it
    const on = (a, b, w, v = w) => [[a, w], [b, v], [b, -v], [a, -w]].map(([t, c]) => [t * 0.345 + c * 0.939, -0.72 + t * 0.939 - c * 0.345]);
    slab([[0, -0.72], ...on(0.16, 0.86, 0.07).slice(0, 3), on(0.3, 0.3, 0.07)[3]], 0.1, SILVER, 40);
    slab(on(0.86, 0.93, 0.17), 0.13, SILVER, 0);
    for (let i = 0; i < 4; i++) slab(on(0.94 + i * 0.115, 1.055 + i * 0.115, 0.055), 0.11, i % 2 ? SILVER : STEEL, 0);
  }
  return madeOf(faces);
}

/** Cloth that hangs from the origin and looks at +z, with a silver hem and two points below. Half its width, its length and the hem, in units of the models. */
function cloth(w, long, hem) {
  const faces = [];
  const n = 6;
  const wave = (i) => Math.sin(i * 1.5 + 0.4) * 0.05;
  for (let i = 0; i < n; i++) {
    const tail = (x) => (i === n - 1 ? (1 - x / w) * 0.55 : 0); // shorter in the middle
    const [top, foot] = [(-i / n) * long, (-(i + 1) / n) * long];
    for (const s of [-1, 1])
      for (const [x0, x1, strip] of [[0, w - hem, RED], [w - hem, w, SILVER]]) {
        const points = [[x0, foot + tail(x0), wave(i + 1)], [x1, foot + tail(x1), wave(i + 1)], [x1, top, wave(i)], [x0, top, wave(i)]].map(([x, y, z]) => [s * x, y, z]);
        faces.push({ points: s > 0 ? points : points.reverse(), strip, shade: 90 + (i % 2) * 40 + (s > 0 ? 20 : 0) });
      }
  }
  return faces;
}

/** A katana in tiles, leaning by `roll` around the origin, its point down. */
function blade(roll) {
  const part = (y, w, h, d, strip, bend = 0) => {
    const x = bend * 0.03 - Math.sin(roll) * y;
    return block([x, Math.cos(roll) * y, 0], [w, h, d], strip, { roll: roll + bend * 0.07, edge: 0.012, shade: 70 });
  };
  return [...part(-0.52, 0.06, 0.46, 0.02, SILVER, Math.sign(roll)), ...part(0.08, 0.066, 0.78, 0.022, SILVER), ...part(0.49, 0.18, 0.04, 0.08, SILVER), ...part(0.7, 0.066, 0.38, 0.05, INK), ...[0.6, 0.72, 0.84].flatMap((y) => part(y, 0.074, 0.035, 0.056, SILVER))];
}

/** The arms of the house, made once for all the rooms. */
function heraldry(pieces) {
  pieces.shield ??= shield();
  pieces.pennant ??= madeOf([...cloth(0.78, 3.1, 0.1), ...block([0, 0, 0], [0.94, 0.06, 0.06], SILVER, { edge: 0.02, shade: 60 })]);
  pieces.sash ??= madeOf(cloth(0.46, 2.6, 0.08));
  pieces.blades ??= madeOf([...blade(0.8), ...blade(-0.8)]);
}

/** The shield of the house on a wall, with a cloth of this colour behind it, or with two katanas if there is none. */
export function arms(ctx, side, along, colour) {
  const { kit } = ctx;
  heraldry(kit.kit.pieces);
  const hang = (name, y, out, more) => {
    const [x, z] = onWall(side, along, out);
    kit.add(name, x, y, z, { turn: side.turn, slot: side.slot, ...more });
  };
  if (colour) hang('pennant', 1.86, 0.06, { strips: { [RED]: colour }, hang: 'wall' });
  else hang('blades', 1.2, 0.04);
  hang('shield', 1.18, 0.09, { scale: colour ? 0.86 : 1, ...(colour && { hang: 'wall', nail: 1.86 }) }); // it is sewn on the cloth
}

/** Links of iron from a nail down, `n` of them, then a small lantern with a light of this strip in it, or a hook. In tiles. */
function chain(n, light) {
  const step = 0.066;
  const iron = (at, size, strip = SILVER) => block(at, size, strip, { edge: 0, shade: 130 });
  const links = Array.from({ length: n }, (_, i) => {
    const y = -0.04 - i * step;
    const way = (a, b) => (i % 2 ? [0, b, a] : [a, b, 0]); // each link is turned across the one above
    const size = (a, b) => (i % 2 ? [0.014, b, a] : [a, b, 0.014]);
    return [-1, 1].flatMap((s) => [...iron(way(s * 0.021, y), size(0.014, 0.088)), ...iron(way(0, y + s * 0.037), size(0.03, 0.014))]);
  });
  const y = -0.04 - n * step;
  const end = light
    ? [...iron([0, y, 0], [0.05, 0.05, 0.05]), ...iron([0, y - 0.035, 0], [0.15, 0.025, 0.15], STEEL), ...block([0, y - 0.115, 0], [0.08, 0.12, 0.08], light, { edge: 0.02, shade: 60 }), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => iron([a * 0.056, y - 0.115, b * 0.056], [0.016, 0.14, 0.016], STEEL))), ...iron([0, y - 0.195, 0], [0.15, 0.025, 0.15], STEEL)]
    : [...iron([0, y - 0.03, 0], [0.022, 0.1, 0.022]), ...iron([0.035, y - 0.085, 0], [0.09, 0.022, 0.022]), ...iron([0.075, y - 0.055, 0], [0.022, 0.05, 0.022])];
  return madeOf([...links.flat(), ...end]);
}

/** A chain that hangs from an iron arm, `n` links long, and swings when somebody runs by. `light`: 25 fire, 50 crystal, or else it ends with a hook. */
export function hanger(ctx, side, along, n, light) {
  const { kit, world } = ctx;
  const { pieces } = kit.kit;
  const name = `chain${n}_${light ?? 'hook'}`;
  const [nail, out] = [1.84, 0.2];
  pieces[name] ??= chain(n, light);
  pieces.arm ??= madeOf([...block([0, 0, 0.015], [0.09, 0.2, 0.03], STEEL, { edge: 0.01 }), ...block([0, 0.03, 0.12], [0.03, 0.03, 0.22], STEEL, { edge: 0 }), ...block([0, -0.03, 0.07], [0.024, 0.024, 0.16], STEEL, { edge: 0, lean: -0.7 })]);
  const at = onWall(side, along, 0);
  const [x, z] = onWall(side, along, out);
  kit.add('arm', at[0], nail, at[1], { turn: side.turn, slot: side.slot });
  kit.add(name, x, nail, z, { turn: side.turn, slot: side.slot, hang: 'wall' });
  if (light) ctx.glows.halo(x, nail - 0.15 - n * 0.066, z, 0.8, light === 25 ? '#ffae4a' : '#6fd8ff', 0.3, side.slot);
}

/** A pillar with the arms of the house on its south side. */
export function pillar(ctx, x, z, slot, strips) {
  const { kit } = ctx;
  heraldry(kit.kit.pieces);
  kit.add('pillar', x, 0, z, { slot, strips });
  kit.add('sash', x, 1.6, z + 0.3, { slot, hang: 'wall' });
  kit.add('shield', x, 1.06, z + 0.33, { slot, scale: 0.9, hang: 'wall', nail: 1.6 });
}

/** A drawing as a texture: hard pixels near, a quiet average far away (nothing trembles while you walk). */
export function pixels(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Carpet drawn pixel by pixel (16 a tile): borders, lozenges and two lines that cross along its length.
// `fold`: so many tiles of its north west corner lie folded back (only on one that runs north-south).
export function rug(ctx, x0, z0, x1, z1, { cloth = '#c4243c', dark = '#7e1236', gold = '#eab040', light = '#fff0a8', inset = 0.15, fold = 0 } = {}) {
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) ctx.rugCells.add(`${x},${z}`);
  const [w, d] = [x1 - x0 + 1 - inset * 2, z1 - z0 + 1 - inset * 2];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const across = w > d; // the lines follow the long side
  const [W, L] = [Math.min(w, d), Math.max(w, d)].map((n) => Math.round(n * 16));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = L;
  const g = c.getContext('2d');
  [[0, dark], [2, gold], [3, dark], [5, cloth], [6, gold], [7, cloth]].forEach(([k, color]) => {
    g.fillStyle = color;
    g.fillRect(k, k, W - 2 * k, L - 2 * k);
  });
  g.fillStyle = dark;
  for (let j = 7; j < L - 7; j++) for (let i = 7; i < W - 7; i++) if ((i + j) % 8 === 0 || (i - j + 8 * L) % 8 === 0) g.fillRect(i, j, 1, 1);
  // two lines that go up and down like a price and cross each other
  g.fillStyle = gold;
  const n = Math.round((L - W) / 24);
  for (let j = 9; n && j < L - 9; j++) {
    const far = Math.round(Math.abs((((j - 9) / (L - 18)) * n * 2) % 2 - 1) * 7);
    for (const s of [-1, 1]) g.fillRect(Math.floor(W / 2) + s * (7 - far), j, 1, 1);
  }
  for (let j = 0; j < fold * 16; j++) g.clearRect(0, j, fold * 16 - j, 1);
  const map = pixels(c);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W / 16, L / 16), solid({ map, woven: true }));
  top.rotation.set(-Math.PI / 2, 0, across ? Math.PI / 2 : 0);
  top.position.set(cx, 0.045, cz);
  top.layers.set(LAYER.flat);
  ctx.scene.add(top);
  ctx.vb.add(cx, 0.02, cz + fold / 2, w, 0.04, d - fold, gold, 0);
  if (fold) {
    const [x, z] = [cx - w / 2, cz - d / 2];
    for (let i = 0; i < fold; i += 1 / 16) ctx.vb.add(cx + (fold - i) / 2, 0.02, z + i + 1 / 32, w - fold + i, 0.04, 1 / 16, gold, 0);
    ctx.kit.kit.pieces.rug_corner ??= corner(fold * 16);
    ctx.kit.add('rug_corner', x, 0, z);
  }
  // fringe at the two short ends
  for (const end of [-1, 1])
    for (let i = end < 0 ? 0.07 + fold : 0.07; i < Math.min(w, d); i += 0.125) {
      const k = i - Math.min(w, d) / 2;
      const e = end * (Math.max(w, d) / 2 + 0.06);
      if (across) ctx.vb.add(cx + e, 0.012, cz + k, 0.15, 0.024, 0.06, gold);
      else ctx.vb.add(cx + k, 0.012, cz + e, 0.06, 0.024, 0.15, gold);
    }
}

/** The corner of a carpet folded back, seen from below: n squares of 1/16 of a tile on each side, from the point where the corner was. */
function corner(n) {
  const faces = [];
  const high = (i, j) => 0.05 + 0.075 * Math.exp(-(((i + j) / n - 1.1) ** 2) * 14); // it does not want to lie flat
  const at = (i, j) => [i / 8, high(i, j) * 2, j / 8];
  for (let i = 0; i < n; i++)
    for (let j = n - 1 - i; j < n; j++) {
      const edge = n - 1 - Math.max(i, j);
      const points = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)];
      if (i + j < n) points.pop(); // half a square, on the fold
      faces.push({ points, strip: edge === 1 ? GOLD : VELVET, shade: edge ? 90 + ((i + j) % 4 ? 0 : 40) : 170 });
    }
  // where it bends
  const bend = (i, k) => [(i - [0, 0.7, 0.2][k]) / 8, [high(0, n), 0.06, 0][k] * 2, (n - i - [0, 0.7, 0.2][k]) / 8];
  for (let i = 0; i < n; i++) for (const k of [0, 1]) faces.push({ points: [bend(i, k + 1), bend(i + 1, k + 1), bend(i + 1, k), bend(i, k)].reverse(), strip: RED, shade: 60 + k * 90 });
  return madeOf(faces);
}

// Banner of the house on a wall: three candles of a chart, on blue
export function banner(ctx, side, along) {
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 44;
  const g = c.getContext('2d');
  const f = (color, x, y, w, h) => ((g.fillStyle = color), g.fillRect(x, y, w, h));
  f('#f5b93c', 0, 0, 24, 44);
  f('#1f3aa8', 1, 2, 22, 40);
  f('#2c50d0', 2, 3, 20, 36);
  f('#1f3aa8', 2, 3, 20, 2);
  // swallow tail
  for (let i = 0; i < 12; i++) for (const x of [i, 23 - i]) g.clearRect(x, 44 - Math.max(0, i - 3), 1, 12);
  for (const [x, y, h, color, edge] of [[4, 19, 10, '#35d07a', '#a6ffc4'], [10, 11, 14, '#35d07a', '#a6ffc4'], [16, 15, 9, '#ff4a62', '#ffb0b8']]) {
    f(color, x + 1, y - 3, 2, h + 6);
    f(color, x, y, 4, h);
    f(edge, x, y, 1, h);
  }
  const map = pixels(c);
  const cloth = new THREE.PlaneGeometry(0.8, 1.47, 1, 8);
  const p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 4.4 + 1) * 0.025);
  cloth.computeVertexNormals();
  cloth.setAttribute('pal', new THREE.Uint8BufferAttribute(Array.from({ length: p.count }, (_, i) => [0, 0, 0, hangs(0.735 - p.getY(i), side.turn)]).flat(), 4, true));
  const m = new THREE.Mesh(cloth, solid({ map, woven: true, side: THREE.DoubleSide }));
  const [x, z] = onWall(side, along, 0.08);
  stirred.push({ x, z, what: 'cloth' });
  m.position.set(x, 1.06, z);
  m.rotation.y = side.turn;
  ctx.scene.add(m);
  ctx.world.cut.follow(m, side.slot);
  const [rx, rz] = onWall(side, along, 0.09);
  ctx.on(side.slot, () => {
    const flat = side.axis === 'z';
    ctx.vb.add(rx, 1.81, rz, flat ? 0.98 : 0.07, 0.06, flat ? 0.07 : 0.98, '#f5b93c', 0);
  });
}

// Three candles of different heights, lit. Small: the hero can pass by.
export function candles(ctx, x, z, turn = 0) {
  const { kit, world } = ctx;
  const at = (r, a) => [x + Math.cos(a + turn) * r, z + Math.sin(a + turn) * r];
  for (const [name, r, a, scale] of [['candle_lit', 0.1, 0, 0.8], ['candle_thin_lit', 0.1, 2.3, 0.72], ['candle_melted', 0.12, 4.1, 0.8]]) kit.add(name, at(r, a)[0], 0, at(r, a)[1], { turn: a, scale });
  world.glows.halo(x, 0.5, z, 1, '#ffae4a', 0.3);
}

/** A tall candlestick of gold with three candles on it. */
export function candlestick(ctx, x, y, z, turn) {
  const { kit, world } = ctx;
  kit.kit.pieces.candlestick ??= turned([[0.4, 0, GOLD], [0.36, 0.1, GOLD], [0.12, 0.22, GOLD], [0.08, 0.9, GOLD], [0.16, 1.0, GOLD], [0.08, 1.1, GOLD], [0.08, 1.9, GOLD], [0.44, 2.04, GOLD], [0.44, 2.12, GOLD], [0, 2.12, GOLD]], 8);
  kit.add('candlestick', x, y, z);
  kit.add('candle_triple', x, y + 1.07, z, { scale: 0.86, turn });
  world.glows.halo(x, y + 1.47, z, 1.3, '#ffae4a', 0.32);
  ctx.solid(x, z, 0.2);
}
