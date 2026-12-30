import * as THREE from 'three';
import { rng } from './textures.js';

// The small life of every surface: cracks, chips, the grain of wood, the weave of cloth. Nothing is downloaded: each skin is drawn here once,
// in squares of 1/32 of a tile, and says how much lighter or darker the colour of the thing is there. In the distance it fades by itself.
// KitBatch (kit.js) lays the skins on the models: which strip is made of what is written there, in MADE.

export const [STONE, PAVING, DAMP, MOSSY, WOOD, END, IRON, GOLD, CLOTH, LEATHER, PAPER, CRYSTAL] = Array.from({ length: 12 }, (_, i) => i + 1); // 0 = clean
export const SIZE = 128; // squares on a side: four tiles, then it starts again

/** One skin: `tone` is what the colour is multiplied by, `moss` how green it is. The edges meet, so everything goes round. */
function sheet(random) {
  const tone = new Float32Array(SIZE * SIZE).fill(1);
  const moss = new Float32Array(SIZE * SIZE);
  const at = (x, y) => ((y % SIZE) + SIZE) % SIZE * SIZE + (((x % SIZE) + SIZE) % SIZE);
  const between = (a, b) => a + (b - a) * random();
  const int = (a, b) => Math.floor(between(a, b + 1));
  const s = {
    tone, moss, at, between, int, random,
    dot: (x, y, k) => (tone[at(x, y)] = k),
    /** Every square times `f`, or times the one of `tones` that `f` (0 to 1) picks: few clear steps. */
    each(f, tones) {
      for (let y = 0, i = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++, i++) {
          const v = f(x, y);
          tone[i] *= tones ? tones[Math.min(tones.length - 1, Math.floor(v * tones.length))] : v;
        }
    },
    /** Soft stains `wide` squares across: 0 to 1. */
    stains(wide, tall = wide) {
      const [nx, ny] = [SIZE / wide, SIZE / tall];
      const spots = Float32Array.from({ length: nx * ny }, random);
      const spot = (i, j) => spots[(j % ny) * nx + (i % nx)];
      const soft = (f) => f * f * (3 - 2 * f);
      return (x, y) => {
        const i = Math.floor(x / wide);
        const j = Math.floor(y / tall);
        const u = soft(x / wide - i);
        const v = soft(y / tall - j);
        return (spot(i, j) * (1 - u) + spot(i + 1, j) * u) * (1 - v) + (spot(i, j + 1) * (1 - u) + spot(i + 1, j + 1) * u) * v;
      };
    },
    /** A line that wanders: dark, with the light on its lower lip. */
    crack(x, y, dx, dy, length, dark, light) {
      for (let i = 0; i < length; i++) {
        s.dot(x, y, dark);
        if (tone[at(x + 1, y - 1)] >= 1) s.dot(x + 1, y - 1, light);
        const side = random();
        if (side < 0.3) dx ? (y += side < 0.15 ? 1 : -1) : (x += side < 0.15 ? 1 : -1);
        else [x, y] = [x + dx, y + dy];
        // a branch leaves it at half a right angle
        if (length > 12 && random() < 0.06) s.crack(x, y, dx && dy ? dx : dx || (random() < 0.5 ? 1 : -1), dx && dy ? 0 : dy || (random() < 0.5 ? 1 : -1), length / 3, dark, light);
      }
    },
    /** A corner that is gone: the light falls on its lower lip. */
    chip(x, y, dark, light) {
      const [wide, tall] = [int(1, 4), int(1, 3)];
      for (const [off, k] of [[1, light], [0, dark]]) for (let j = 0; j < tall; j++) for (let i = 0; i < wide - j; i++) s.dot(x + i + off, y - j - off, k);
    },
    /** Moss at the foot of what stands: rows 0 to 24 are the ones just over the floor. */
    grow() {
      const [tall, thick] = [s.stains(16, 128), s.stains(4)];
      for (let x = 0; x < SIZE; x++) for (let y = 0; y < 24; y++) {
        const left = tall(x, 0) * 12 + thick(x, y) * 9 - 4 - y;
        if (left > 0) moss[at(x, y)] = left < 1.5 ? 0.55 : thick(x + 40, y) > 0.55 ? 0.95 : 0.78;
      }
    },
    many: (n, f) => { for (let i = 0; i < n; i++) f(int(0, SIZE - 1), int(0, SIZE - 1)); },
  };
  return s;
}

const DRAW = {
  [STONE](s) {
    const [big, bare] = [s.stains(16), s.stains(32)];
    s.each(big, [0.8, 0.92, 1, 1, 1.12]);
    // where the plaster is gone, the bricks under it: rows of 8 squares, joints dark with a lit edge
    s.each((x, y) => {
      const gone = bare(x, y) - 0.6;
      if (gone < 0) return 1;
      if (gone < 0.02) return 0.7;
      const across = (x + (Math.floor(y / 8) % 2) * 8) % 16;
      return y % 8 === 0 || across === 0 ? 0.6 : y % 8 === 7 || across === 1 ? 1.22 : 1;
    });
    s.many(5, (x, y) => s.crack(x, y, 0, -1, s.int(12, 30), 0.5, 1.24));
    s.many(46, (x, y) => s.chip(x, y, 0.62, 1.25));
  },
  [PAVING](s) {
    const [big, small] = [s.stains(16), s.stains(4)];
    s.each((x, y) => big(x, y) * 0.6 + small(x, y) * 0.4, [0.82, 0.9, 0.97, 1.03, 1.1, 1.17]);
    s.many(520, (x, y) => { const k = s.random() < 0.5 ? 0.92 : 1.08; for (let i = s.int(1, 5); i > 0; i--) s.tone[s.at(x + i, y)] *= k; }); // strokes of the brush
    s.many(70, (x, y) => s.dot(x, y, 0.8));
    s.many(6, (x, y) => s.crack(x, y, s.random() < 0.5 ? 1 : 0, s.random() < 0.5 ? 1 : -1, s.int(16, 40), 0.5, 1.28));
    s.many(34, (x, y) => s.chip(x, y, 0.66, 1.26));
    s.many(16, (x, y) => { for (let i = s.int(3, 7); i > 0; i--) s.dot(x + i, y + i, 1.18); });
  },
  [DAMP](s) {
    DRAW[STONE](s);
    s.grow();
  },
  [MOSSY](s) {
    DRAW[PAVING](s);
    s.grow();
  },
  [WOOD](s) {
    const [band, wave] = [s.stains(64, 4), s.stains(32, 16)];
    s.each((x, y) => band(x, y + Math.round(wave(x, y) * 3)), [0.78, 0.9, 1, 1, 1.12]);
    s.many(150, (x, y) => { const k = [0.66, 0.74, 1.2][s.int(0, 2)]; for (let i = s.int(5, 26); i > 0; i--) s.dot(x + i, y, k); });
    s.many(5, (x, y) => {
      for (let a = 0; a < 30; a++) s.dot(x + Math.round(Math.cos(a) * 4), y + Math.round(Math.sin(a) * 2), 0.6);
      for (let i = -2; i < 3; i++) s.dot(x + i, y, Math.abs(i) < 2 ? 0.5 : 1.15);
    });
  },
  // rings around the middle of the sheet
  [END](s) {
    const off = s.stains(16);
    s.each((x, y) => (Math.floor(Math.hypot(x - 64, y - 64) + off(x, y) * 2) % 3 ? 1.05 : 0.86)) // from near, stronger rings are a maze;
    for (let i = 0; i < 9; i++) s.dot(64 + i, 64 + (i >> 2), 0.5);
  },
  [IRON](s) {
    const big = s.stains(16);
    s.each(big, [0.84, 1, 1, 1.1]);
    s.many(70, (x, y) => { const way = s.random() < 0.7 ? 1 : -1; for (let i = s.int(3, 9); i > 0; i--) (s.dot(x + i * way, y + i, 1.5), s.dot(x + i * way, y + i - 1, 0.74)); });
    s.many(60, (x, y) => s.chip(x, y, 0.62, 1.2));
  },
  // beaten with a small hammer
  [GOLD](s) {
    s.each(s.stains(32, 16), [0.8, 1, 1, 1.15]);
    for (let j = 0; j < SIZE; j += 8) for (let i = 0; i < SIZE; i += 8) {
      const [a, b, r] = [i + s.int(0, 3) + (j % 16) / 4, j + s.int(0, 3), s.between(1.8, 3.4)];
      for (let y = -3; y < 4; y++) for (let x = -3; x < 4; x++) if (Math.hypot(x, y) < r) s.dot(a + x, b + y, x - y < -1 ? 0.76 : x - y > 2 ? 1.4 : 0.96);
    }
    s.many(10, (x, y) => s.crack(x, y, 1, 0, s.int(6, 14), 0.6, 1.4));
  },
  [CLOTH](s) {
    s.each(s.stains(16, 128), [0.84, 0.95, 1, 1.08]);
    s.each((x, y) => ((x + y) % 2 ? 0.86 : 1.14) * (y % 4 ? 1.02 : 0.88));
  },
  [LEATHER](s) {
    const [big, small] = [s.stains(8), s.stains(4)];
    s.each((x, y) => (big(x, y) + small(x, y)) / 2, [0.78, 0.92, 1, 1.1]);
    s.many(26, (x, y) => s.crack(x, y, 1, 0, s.int(3, 8), 0.66, 1.2));
    s.many(60, (x, y) => s.dot(x, y, 1.3));
  },
  [PAPER](s) {
    for (let y = 1; y < SIZE; y += 3) for (let x = 0; x < SIZE; x += 2) for (let i = s.int(2, 6); i > 0; i--) s.dot(x++, y, 0.7);
  },
  // planes that cross inside, each with its own light
  [CRYSTAL](s) {
    const light = Array.from({ length: 512 }, () => [0.6, 0.8, 1, 1.05, 1.3][s.int(0, 4)]);
    s.each((x, y) => {
      const [a, b, c] = [(x * 2 + y) % SIZE, (x + 2 * (SIZE - y)) % SIZE, (x + y) % SIZE];
      return a % 16 === 0 || b % 32 === 0 ? 1.45 : light[(a >> 4) * 64 + (b >> 5) * 16 + (c >> 4)];
    });
  },
};

let made;
/** All the skins, one behind the other in one small picture. */
export function skins() {
  if (made) return made;
  const data = new Uint8Array(SIZE * SIZE * 2 * (CRYSTAL + 1));
  for (let k = 0; k <= CRYSTAL; k++) {
    const s = sheet(rng(40 + k));
    DRAW[k]?.(s);
    const even = (128 * SIZE * SIZE) / s.tone.reduce((a, b) => a + b); // a thing stays as light as it is without its skin
    for (let i = 0, to = k * SIZE * SIZE * 2; i < SIZE * SIZE; i++) {
      data[to++] = Math.min(255, s.tone[i] * even);
      data[to++] = s.moss[i] * 255;
    }
  }
  made = new THREE.DataArrayTexture(data, SIZE, SIZE, CRYSTAL + 1);
  Object.assign(made, { format: THREE.RGFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.NearestFilter, minFilter: THREE.NearestMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return made;
}
