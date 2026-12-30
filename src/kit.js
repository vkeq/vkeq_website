import * as THREE from 'three';
import { inflateSync } from 'three/addons/libs/fflate.module.js';
import { bytesOf } from './files.js';
import { CLOTH, CRYSTAL, DAMP, END, GOLD, IRON, LEATHER, MOSSY, PAPER, PAVING, SIZE, STONE, WOOD } from './skins.js';
import { stirred, hangs } from './sway.js';

// The free 3D models by Kay Lousberg (KayKit, CC0), packed by scripts/models.mjs into one small file.
// A piece has no picture of its own: every vertex says which colour strip it takes and where along it,
// and the strips are the table below. Changing a colour here repaints every model that uses it.

export const UNIT = 0.5; // one unit of the models is half a tile

// Each strip goes from light to dark. 0..31 are the ones the models know, the others are ours: a piece placed
// with `strips: { 0: 32 }` takes strip 32 where it would take 0, so each room can have its own stone.
const COLOURS = [
  ['#a59dc4', '#766e9c', '#4a4270'], // 0 stone trim
  ['#e3ecff', '#a9b4dc', '#66699f', '#4d4a7d'], // 1 stone and metal
  ['#e79a55', '#c9713c', '#9b4a31'],
  ['#3a3566', '#1c1838', '#0d0a1e'], // 3 iron
  ['#d58446', '#a9552f', '#6e2f26'], // 4 wood
  ['#bdaedb', '#9080ba', '#5d508a'], // 5 paving
  ['#ffa24a', '#e06a2b', '#8c2c2a'],
  ['#8a7a94', '#665876', '#473c59'], // 7 dark wood, rubble
  ['#ffffff', '#e4e9f7', '#b2bddb'],
  ['#f7d9a4', '#e6b06c', '#c98a4c'],
  ['#a9b1e0', '#7f82c0', '#54528f'],
  ['#c79aff', '#8848dc', '#41139a'],
  ['#ff4fa3', '#c4206f', '#71184f'],
  ['#8df5e6', '#3cc4c0', '#1a7f98'],
  ['#d8f25a', '#4fc46c', '#1a7f98'],
  ['#ffeeb0', '#ff9a7a', '#f04a52'],
  ['#5ee0a0', '#33ac92', '#267f92'], // 16 leaves
  ['#b4e83a', '#4cb24a', '#0a8a55'],
  ['#ffb0ac', '#ff7d8c', '#ee4a6c'],
  ['#ff7a68', '#e0263a', '#8a1238'], // 19 red cloth
  ['#ffe26a', '#ffb04e', '#ff8436'],
  ['#fff6a8', '#f5c542', '#d97f1c'],
  ['#8fe0ff', '#4aa0f0', '#3156c8'], // 22 blue cloth
  ['#fff7a0', '#ffcc3c', '#f04a22'], // 23 gold
  ['#fffaf0', '#ecd8c4', '#c6a488'], // 24 wax
  ['#fff3b0', '#ffb32e', '#ff5a1a'], // 25 flame, shines by itself
  ['#6d5f9a', '#4b3f78', '#2f2757'], // 26 ground outside
  ['#6f6aa6', '#4a4682', '#2d2a5c'], // 27 rocks outside
  ['#d9b88a', '#a9835f', '#6b4a48'], // 28 treasury: paving, 30 trim, 31 stone
  ['#c98350', '#98563a', '#5e3030'], // 29 library: boards
  ['#cbb0a0', '#947684', '#574468'],
  ['#fff0d8', '#d0b0a8', '#84688c', '#54427a'],
  ['#8f91a3', '#5d5f73', '#343645'], // 32 portals: paving, 33 trim, 34 stone, all slate: violet is for the portal alone
  ['#888a9c', '#4e5063', '#2b2c3a'],
  ['#c6c9d4', '#8a8c9e', '#535566', '#363846'],
  ['#e2505a', '#a02840', '#561632'], // 35 leather: red, 36 blue, 37 green, 38 tan, 39 violet
  ['#5b9ae0', '#2c56b0', '#1c2c6c'],
  ['#5cc08a', '#268064', '#154a50'],
  ['#ecb56a', '#b8743a', '#6a3a2e'],
  ['#b478e0', '#7440b0', '#3c2270'],
  ...Array(8), // 40..47 are the garden's, see rooms/shrine.js
  ['#efe2c8', '#d8c3a2', '#a08078'], // 48 paper
  ['#4a4870', '#26243f', '#100e22'], // 49 screens and other machines
  ['#ffffff', '#8af0ff', '#2a9cf0', '#2440b8', '#1c2078'], // 50 crystal: cyan, 51 violet, 52 pink
  ['#ffffff', '#e0b8ff', '#9a58ff', '#5424c0', '#2c1470'],
  ['#ffffff', '#ffc0e8', '#ff58b0', '#a82090', '#4a1468'],
  ['#fff0a0', '#ff9a30', '#e03a18', '#5a1a24'], // 53 embers
  ['#ffe27a', '#f9b42e', '#cf6f1c', '#7c3218'], // 54 old gold: statues, frames, bars
  ['#7f8aad', '#3a4160', '#1a1e33', '#0c0e1a'], // 55 dark steel, 56 silver: the plates of the house, like the katana
  ['#f6f8ff', '#c6cfe8', '#7d88ae', '#3a4163'],
  ['#ffeeb0', '#ffd35c', '#e2952b', '#7a3f14'], // 57 the gold of the name, as on the first screen
  ['#717386', '#474959', '#272834'], // 58 the ring of the portal and the altars
  ['#b3906f', '#7b5b49', '#46322f'], // 59 old oak: near a torch the wood of the models turns to orange plastic
  ['#a88a94', '#775a6c', '#4a3550'], // 60 trophies: paving, 61 trim, 62 stone: warm and dark like an old gallery
  ['#c9a68c', '#8e6a66', '#543a4c'],
  ['#dcbfb4', '#a5828a', '#694c68', '#432f4c'],
  ['#8d8794', '#5a5264', '#352f42', '#201c2c'], // 63 forge: stone black with smoke
  ['#686076', '#2a2532', '#0f0d14'], // 64 coal and soot, 65 the bricks of the furnace, 66 copper, 67 water in the dark
  ['#c08e78', '#7c4c42', '#3a2228'],
  ['#ffbe8a', '#c06a38', '#6e2f22', '#2e1216'],
  ['#8ec4f0', '#23507a', '#0b1a2e'],
  // 68..71 are free for the forge, 72..79 for the trophies, 80..87 for the observatory and the cave, 88..95 for whoever lives here
];
// the trophy hall: 72 black marble, 73 ivory, 74 and 75 the two marbles of its floor, 76 velvet, 77 the curtains
Object.assign(COLOURS, {
  72: ['#7f7492', '#3f364e', '#241c30', '#120d1a'],
  73: ['#e9dcc9', '#c4b3aa', '#8f7c80', '#54445a'],
  74: ['#594a66', '#352a44', '#1f172c'],
  75: ['#97838a', '#6a5866', '#403248'],
  76: ['#e04860', '#94183a', '#4c0b22', '#240510'],
  77: ['#5566c8', '#28337e', '#141a48', '#090c24'],
});
const STRIPS = 96;
const STEPS = 9;
const SHINING = { 25: 2.2, 50: 0.95, 51: 0.95, 52: 0.95, 53: 1.5, 83: 1, 84: 1 }; // how strong the ones that shine by themselves are
const METAL = [21, 23, 54, 56, 57, 72, 74, 75, 85]; // gold, silver, brass and polished marble glint when the camera turns

/**
 * The colour table as a tiny picture: one column per strip. `changes` = { strip: [light .. dark] }.
 * Its transparency says what the strip is made of: under 128 it shines by itself (that strong), 192 metal, 255 the rest.
 */
export function palette(changes = {}) {
  const data = new Uint8Array(STRIPS * STEPS * 4);
  const c = new THREE.Color();
  const next = new THREE.Color();
  for (let s = 0; s < STRIPS; s++) {
    const stops = changes[s] ?? COLOURS[s] ?? COLOURS[0];
    for (let k = 0; k < STEPS; k++) {
      const f = (k / (STEPS - 1)) * (stops.length - 1);
      const i = Math.min(Math.floor(f), stops.length - 2);
      // mixed as they are written (sRGB), like a painter would
      c.setStyle(stops[i], THREE.LinearSRGBColorSpace).lerp(next.setStyle(stops[i + 1], THREE.LinearSRGBColorSpace), f - i);
      data.set([c.r * 255, c.g * 255, c.b * 255, SHINING[s] ? SHINING[s] * 32 : METAL.includes(s) ? 192 : 255], (k * STRIPS + s) * 4);
    }
  }
  const t = new THREE.DataTexture(data, STRIPS, STEPS);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
const stripAt = (s) => Math.round(((s + 0.5) / STRIPS) * 255);

function octToNormal(u, v, out, at) {
  const z = 1 - Math.abs(u) - Math.abs(v);
  const x = z < 0 ? (1 - Math.abs(v)) * (u < 0 ? -1 : 1) : u;
  const y = z < 0 ? (1 - Math.abs(u)) * (v < 0 ? -1 : 1) : v;
  const l = Math.hypot(x, y, z) || 1;
  out[at] = x / l;
  out[at + 1] = y / l;
  out[at + 2] = z / l;
}

// Reads the file written by scripts/models.mjs: see there for what each plane holds.
export function unpackKit(bytes) {
  const raw = inflateSync(bytes);
  const size = new DataView(raw.buffer, raw.byteOffset, 4).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + size)));
  let start = 4 + size;
  const plane = head.planes.map((n) => raw.subarray(start, (start += n)));
  const [xl, xh, yl, yh, zl, zh, nu, nv, strip, shade, index, joint, weight, movesLow, movesHigh] = plane;
  const int16 = (lo, hi, i) => ((lo[i] | (hi[i] << 8)) << 16) >> 16;
  let V = 0;
  let I = 0;
  const read = ([vertices, indices]) => {
    const p = { position: new Float32Array(vertices * 3), normal: new Float32Array(vertices * 3), strip: strip.subarray(V, V + vertices), shade: shade.subarray(V, V + vertices), index: new Uint16Array(indices) };
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < vertices; i++, V++) {
      p.position[i * 3] = (x += int16(xl, xh, V)) / head.grid;
      p.position[i * 3 + 1] = (y += int16(yl, yh, V)) / head.grid;
      p.position[i * 3 + 2] = (z += int16(zl, zh, V)) / head.grid;
      octToNormal(((nu[V] << 24) >> 24) / 127, ((nv[V] << 24) >> 24) / 127, p.normal, i * 3);
    }
    let used = 0;
    for (let i = 0; i < indices; i++) {
      let back = 0;
      for (let shift = 0, more = true; more; shift += 7) {
        const b = index[I++];
        back |= (b & 127) << shift;
        more = b > 127;
      }
      p.index[i] = back ? used - back : used++;
    }
    return p;
  };
  const pieces = {};
  for (const [name, def] of Object.entries(head.pieces)) pieces[name] = Object.assign(read(def), { at: def.slice(2) });

  const { hero } = head;
  const body = read(hero.size);
  const bones = hero.bones.length;
  let m = 0;
  const clips = Object.entries(hero.clips).map(([name, clip]) => {
    const tracks = [];
    for (let i = 0; i < clip.tracks.length; i += 3) {
      const [bone, kind, still] = clip.tracks.slice(i, i + 3);
      const k = kind ? 3 : 4;
      const frames = still ? 1 : clip.frames;
      const values = new Float32Array(frames * k);
      for (let c = 0; c < k; c++) for (let f = 0, v = 0; f < frames; f++) values[f * k + c] = (v += int16(movesLow, movesHigh, m++)) / (kind ? 4096 : 32767);
      const times = Float32Array.from({ length: frames }, (_, f) => (f * clip.length) / Math.max(1, clip.frames - 1));
      const at = `${THREE.PropertyBinding.sanitizeNodeName(hero.bones[bone].name)}.${['quaternion', 'position', 'scale'][kind]}`;
      tracks.push(kind ? new THREE.VectorKeyframeTrack(at, times, values) : new THREE.QuaternionKeyframeTrack(at, times, values));
    }
    return new THREE.AnimationClip(name, clip.length, tracks);
  });
  return { pieces, hero: { body, joint: joint.slice(0, body.strip.length * 4), weight: weight.slice(0, body.strip.length * 4), bones: hero.bones, clips, count: bones } };
}

/** Downloads the models. The one-file build (npm run build:single) carries them inside the page instead. */
export const loadKit = async () => unpackKit(await bytesOf('models/kaykit.bin', window.__models));

/** What the drawing needs from a piece: strip, place along it and slot (the wall it sinks with, see cutaway.js). */
export function paint(piece, { strips, slot = 0 } = {}) {
  const n = piece.strip.length;
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const s = piece.strip[i];
    out[i * 4] = stripAt(strips?.[s] ?? s);
    out[i * 4 + 1] = piece.shade[i];
    out[i * 4 + 2] = slot;
  }
  return out;
}

// What each strip is made of (see skins.js). The others stay clean
const MADE = new Uint8Array(STRIPS);
for (const [skin, strips] of [
  [STONE, [1, 31, 62, 63]], [DAMP, [34, 47]], [PAVING, [0, 5, 26, 27, 28, 30, 32, 44, 58, 60, 61, 65, 80, 81, 86]], [MOSSY, [33, 46]], [WOOD, [2, 4, 7, 29, 41, 59]], [IRON, [3, 55, 56]],
  [GOLD, [21, 23, 54, 57, 66]], [CLOTH, [19, 22, 76, 77]], [LEATHER, [35, 36, 37, 38, 39]], [PAPER, [48]], [CRYSTAL, [50, 51, 52]],
]) for (const s of strips) MADE[s] = skin;

/**
 * How a skin lies on a piece, found once. For each vertex `way`: the two directions of its face (bits 0-1 and 2-3, the second is up when it can be),
 * 16 the second is the longer one (wood has its grain that way), 32 the short end of a plank or a post, 64 iron, 128 rubble. `own`: another number for each part.
 * `middle`: where the rings of that short end are.
 */
function laid(piece) {
  if (piece.laid) return piece.laid;
  const { position, normal, index, strip } = piece;
  const n = strip.length;
  // its parts (a plank, a brick): the faces that touch
  const part = new Uint32Array(n);
  const spot = new Int32Array(n * 3);
  for (let i = 0; i < spot.length; i++) spot[i] = Math.round(position[i] * 256);
  const places = 2 ** Math.ceil(Math.log2(n * 2 + 1));
  const first = new Int32Array(places).fill(-1); // the first vertex of each spot. A Map takes three times as long
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [spot[i * 3], spot[i * 3 + 1], spot[i * 3 + 2]];
    let at = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (places - 1);
    for (let j; (j = first[at] * 3) >= 0 && (spot[j] !== x || spot[j + 1] !== y || spot[j + 2] !== z); ) at = (at + 1) & (places - 1);
    if (first[at] < 0) first[at] = i;
    part[i] = first[at];
  }
  const root = (i) => {
    while (part[i] !== i) i = part[i] = part[part[i]];
    return i;
  };
  for (let i = 0; i < index.length; i += 3) part[root(index[i + 1])] = part[root(index[i + 2])] = root(index[i]);
  const low = new Float32Array(n * 3).fill(Infinity);
  const high = new Float32Array(n * 3).fill(-Infinity);
  for (let i = 0; i < n; i++) {
    const b = root(i) * 3;
    for (let a = 0; a < 3; a++) {
      const v = position[i * 3 + a];
      if (v < low[b + a]) low[b + a] = v;
      if (v > high[b + a]) high[b + a] = v;
    }
  }
  const way = new Uint8Array(n);
  const own = new Uint8Array(n);
  const middle = new Float32Array(n * 2);
  const furniture = !strip.includes(0) && strip.some((s) => s !== 1); // its strip 1 is iron, the one of walls is stone
  const rubble = strip.every((s) => s === 7); // stones painted like dark wood
  for (let i = 0; i < n; i++) {
    const b = root(i) * 3;
    const [x, y, z] = [Math.abs(normal[i * 3]), Math.abs(normal[i * 3 + 1]), Math.abs(normal[i * 3 + 2])];
    const face = y > x && y > z ? 1 : x > z ? 0 : 2;
    const u = face ? 0 : 2;
    const w = face === 1 ? 2 : 1;
    const [wide, tall, deep] = [high[b + u] - low[b + u], high[b + w] - low[b + w], high[b + face] - low[b + face]];
    way[i] = u | (w << 2) | (tall > wide ? 16 : 0) | (deep > Math.max(wide, tall) * 1.2 ? 32 : 0) | (furniture && strip[i] === 1 ? 64 : 0) | (rubble ? 128 : 0);
    own[i] = (b * 53) % 128;
    middle[i * 2] = (low[b + u] + high[b + u]) / 2;
    middle[i * 2 + 1] = (low[b + w] + high[b + w]) / 2;
  }
  // the pieces come as lists of every kind: with one kind only the loops of build(), half a million vertices, are quicker
  return (piece.laid = { position: new Float32Array(position), normal: new Float32Array(normal), index: new Uint32Array(index), strip: new Uint8Array(strip), way, own, middle });
}

/** Writes in `skin`, from vertex `V` on, which skin an item wears (the third number: 2 is the first one, 1 none) and which place of it, in 1/256 of a tile. */
function wear({ piece, strips, y }, nth, size, skin, V) {
  const { position, strip, way, own, middle } = laid(piece);
  const from = [0, y * 256, 0];
  for (let i = 0; i < strip.length; i++) {
    // each slab and each plank takes another part of the skin, but walls keep their feet on its first row
    from[0] = ((nth * 41 + own[i]) % SIZE) * 8;
    from[2] = ((nth * 67 + own[i] * 3) % SIZE) * 8;
    const other = strips?.[strip[i]];
    let made = other !== undefined ? MADE[other] : way[i] & 64 ? IRON : way[i] & 128 ? PAVING : MADE[strip[i]];
    if (made === WOOD && way[i] & 32) made = END;
    if ((made === STONE || made === DAMP || made === MOSSY) && !(way[i] & 4)) made = PAVING; // rows of bricks and moss are for what stands
    const turned = made === WOOD && way[i] & 16 ? 1 : 0;
    skin[(V + i) * 4 + 2] = made + 1;
    for (let k = 0; k < 2; k++) {
      const a = (way[i] >> (k * 2)) & 3;
      const at = position[i * 3 + a];
      skin[(V + i) * 4 + (k ^ turned)] = made === END ? (at - middle[i * 2 + k]) * size[a] + 512 : at * size[a] + from[a];
    }
  }
}

// Collects many pieces and renders them as ONE mesh (one draw call), like VoxBatch does with boxes.
export class KitBatch {
  constructor(kit) {
    this.kit = kit;
    this.items = [];
  }

  /**
   * x, y, z in tiles. `turn` around the vertical, `lean` around x and z, `scale` a number or [x, y, z].
   * `hang`: it moves in the air, from a `nail` at this height: 'wall' if there is one behind it, 'free' if not (see sway.js).
   */
  add(name, x, y, z, { turn = 0, lean = [0, 0], scale = 1, slot = 0, strips, hang, nail = y } = {}) {
    const piece = this.kit.pieces[name];
    if (!piece) throw new Error(`no model called ${name}: add it to scripts/models.mjs`);
    this.items.push({ piece, x, y, z, turn, lean, scale, slot, strips, hang, nail });
    if (hang) stirred.push({ x, z, what: name.startsWith('chain') ? 'chain' : 'cloth' });
    return this;
  }

  build() {
    const vertices = this.items.reduce((n, i) => n + i.piece.strip.length, 0);
    const position = new Float32Array(vertices * 3);
    const normal = new Int8Array(vertices * 4);
    const pal = new Uint8Array(vertices * 4);
    const skin = new Int16Array(vertices * 4);
    const index = new Uint32Array(this.items.reduce((n, i) => n + i.piece.index.length, 0));
    const m = new THREE.Matrix4();
    const v = new THREE.Vector3();
    const n3 = new THREE.Matrix3();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    let V = 0;
    let I = 0;
    for (const [k, it] of this.items.entries()) {
      const { piece } = it;
      const from = laid(piece);
      const n = from.strip.length;
      if (Array.isArray(it.scale)) s.fromArray(it.scale);
      else s.setScalar(it.scale);
      m.compose(v.set(it.x, it.y, it.z), q.setFromEuler(e.set(it.lean[0], it.turn, it.lean[1], 'YXZ')), s.multiplyScalar(UNIT));
      n3.getNormalMatrix(m);
      const mirrored = m.determinant() < 0;
      pal.set(paint(piece, it), V * 4);
      wear(it, k, [s.x * 256, s.y * 256, s.z * 256], skin, V);
      // half a million vertices before the first picture: plain numbers, no vectors
      const a = m.elements;
      const b = n3.elements;
      for (let i = 0; i < n; i++) {
        const f = i * 3;
        const p = (V + i) * 3;
        const o = (V + i) * 4;
        const x = from.position[f];
        const y = from.position[f + 1];
        const z = from.position[f + 2];
        position[p] = a[0] * x + a[4] * y + a[8] * z + a[12];
        position[p + 1] = a[1] * x + a[5] * y + a[9] * z + a[13];
        position[p + 2] = a[2] * x + a[6] * y + a[10] * z + a[14];
        const nx = from.normal[f];
        const ny = from.normal[f + 1];
        const nz = from.normal[f + 2];
        const wx = b[0] * nx + b[3] * ny + b[6] * nz;
        const wy = b[1] * nx + b[4] * ny + b[7] * nz;
        const wz = b[2] * nx + b[5] * ny + b[8] * nz;
        const long = 127 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1);
        normal[o] = wx * long;
        normal[o + 1] = wy * long;
        normal[o + 2] = wz * long;
        if (it.hang) pal[(V + i) * 4 + 3] = hangs(it.nail - position[p + 1], it.hang === 'wall' ? it.turn : undefined);
      }
      for (let i = 0; i < from.index.length; i += 3) {
        index[I++] = from.index[i] + V;
        index[I++] = from.index[i + (mirrored ? 2 : 1)] + V;
        index[I++] = from.index[i + (mirrored ? 1 : 2)] + V;
      }
      V += n;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
    g.setAttribute('pal', new THREE.BufferAttribute(pal, 4, true));
    g.setAttribute('skin', new THREE.BufferAttribute(skin, 4));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return g;
  }
}

/**
 * A piece of ours, to put among KayKit's: `kit.pieces.vase = madeOf(faces)`, then add it to a KitBatch like the others.
 * A face is { points: [[x, y, z], ...] counterclockwise seen from outside, in units of the models, strip, shade: 0 light .. 255 dark }.
 */
export function madeOf(faces) {
  const p = { position: [], normal: [], strip: [], shade: [], index: [] };
  const [a, b, c, n] = [0, 0, 0, 0].map(() => new THREE.Vector3());
  for (const { points, strip, shade } of faces) {
    c.fromArray(points[0]);
    n.crossVectors(a.fromArray(points[1]).sub(c), b.fromArray(points[2]).sub(c)).normalize();
    const start = p.strip.length;
    for (const q of points) {
      p.position.push(q[0], q[1], q[2]);
      p.normal.push(n.x, n.y, n.z);
      p.strip.push(strip);
      p.shade.push(shade);
    }
    for (let i = 2; i < points.length; i++) p.index.push(start, start + i - 1, start + i);
  }
  return p;
}

/** The body of the hero stopped at a second of a clip, as a piece like the others: a statue. `hold(m)` gets the matrix of the right hand. */
export function frozen({ body, joint, weight, bones, clips }, name, second = 0, hold) {
  const moves = Object.fromEntries(clips.find((c) => c.name === name).tracks.map((t) => [t.name, t.createInterpolant().evaluate(second)]));
  const v = new THREE.Vector3();
  const world = [];
  const skin = bones.map((b, i) => {
    const at = THREE.PropertyBinding.sanitizeNodeName(b.name);
    const [p, r, s] = [['position', b.t], ['quaternion', b.r], ['scale', b.s]].map(([kind, rest]) => moves[`${at}.${kind}`] ?? rest);
    world[i] = new THREE.Matrix4().compose(v.fromArray(p), new THREE.Quaternion().fromArray(r).normalize(), new THREE.Vector3().fromArray(s));
    if (b.parent >= 0) world[i].premultiply(world[b.parent]);
    if (at === 'handslotr') hold?.(world[i]);
    return world[i].clone().multiply(new THREE.Matrix4().fromArray(b.inverse));
  });
  const [position, normal] = [body.position.slice(), body.normal.slice()];
  const m = new THREE.Matrix4();
  for (let i = 0; i < body.strip.length; i++) {
    m.elements.fill(0);
    for (let k = i * 4; k < i * 4 + 4; k++) for (let e = 0; e < 16; e++) m.elements[e] += (skin[joint[k]].elements[e] * weight[k]) / 255;
    v.fromArray(position, i * 3).applyMatrix4(m).toArray(position, i * 3);
    v.fromArray(normal, i * 3).transformDirection(m).toArray(normal, i * 3);
  }
  return { ...body, position, normal };
}

/**
 * A box with cut edges, like the ones of KayKit: faces for madeOf. Its middle and its size are in tiles.
 * `shade`: 0 light .. 255 dark for the sides, the top is lighter and the edges catch the light. `edge: 0` = a plain box.
 */
export function block([x, y, z], [w, h, d], strip, { edge = 0.025, shade = 110, turn = 0, lean = 0, roll = 0 } = {}) {
  const half = [w / 2, h / 2, d / 2];
  const e = Math.min(edge, ...half);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, turn, roll, 'YXZ'));
  const middle = new THREE.Vector3(x, y, z).divideScalar(UNIT);
  // the corner s = [±1, ±1, ±1] of the side that looks along `axis`. Each is in three faces or more
  const known = [];
  const at = (axis, s) => (known[axis * 9 + s[0] * 4 + s[1] * 2 + s[2] + 7] ??= new THREE.Vector3(s[0] * (axis === 0 ? half[0] : half[0] - e), s[1] * (axis === 1 ? half[1] : half[1] - e), s[2] * (axis === 2 ? half[2] : half[2] - e)).applyQuaternion(q).divideScalar(UNIT).add(middle));
  const faces = [];
  const [n, a, b] = [0, 0, 0].map(() => new THREE.Vector3());
  const face = (points, cut) => {
    n.crossVectors(a.subVectors(points[1], points[0]), b.subVectors(points[2], points[0])).normalize();
    if (n.dot(a.subVectors(points[0], middle)) < 0) {
      points.reverse();
      n.negate();
    }
    const tone = shade - (cut ? 45 : 0) - n.y * (n.y > 0 ? 55 : 90) + n.x * 8;
    faces.push({ points: points.map((p) => p.toArray()), strip, shade: Math.max(0, Math.min(255, Math.round(tone))) });
  };
  const sign = [-1, 1];
  for (let i = 0; i < 3; i++) {
    const [j, k] = [(i + 1) % 3, (i + 2) % 3];
    const s = (vi, vj, vk) => ((r) => ((r[i] = vi), (r[j] = vj), (r[k] = vk), r))([]);
    for (const v of sign) {
      face([at(i, s(v, -1, -1)), at(i, s(v, 1, -1)), at(i, s(v, 1, 1)), at(i, s(v, -1, 1))]);
      if (e > 0) for (const u of sign) face([at(i, s(v, u, -1)), at(i, s(v, u, 1)), at(j, s(v, u, 1)), at(j, s(v, u, -1))], true);
    }
  }
  if (e > 0) for (const i of sign) for (const j of sign) for (const k of sign) face([0, 1, 2].map((axis) => at(axis, [i, j, k])), true);
  return faces;
}
