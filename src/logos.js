import * as THREE from 'three';
import { shown } from './render.js';

// Pixel-art versions of social logos, extruded into things that float on the altars.
// Each map is a list of rows; every character is a colour key from `colors`
// ('.' = empty). `grad` colours are computed per pixel.

const LOGOS = {
  spotify: {
    colors: { G: '#1db954', K: '#0b0b0b' },
    rows: [
      '....GGGGGG....',
      '..GGGGGGGGGG..',
      '.GGGGGGGGGGGG.',
      '.GGKKKKKKKGGG.',
      'GGKGGGGGGGKKGG',
      'GGGGGGGGGGGGKG',
      'GGGKKKKKKKGGGG',
      'GGKGGGGGGGKKGG',
      'GGGGGGGGGGGGGG',
      '.GGGKKKKKKGGG.',
      '.GGKGGGGGGKGG.',
      '..GGGGGGGGGG..',
      '....GGGGGG....',
    ],
  },
  instagram: {
    grad: ['#feda75', '#fa7e1e', '#d62976', '#962fbf', '#4f5bd5'],
    rows: [
      '.OOOOOOOOOOOO.',
      'OOOOOOOOOOOOOO',
      'OO........OOOO',
      'OO.........OOO',
      'OO...OOOO...OO',
      'OO..OO..OO..OO',
      'OO..O....O..OO',
      'OO..O....O..OO',
      'OO..OO..OO..OO',
      'OO...OOOO...OO',
      'OO..........OO',
      'OOOOOOOOOOOOOO',
      '.OOOOOOOOOOOO.',
    ],
  },
  discord: {
    colors: { B: '#5865f2', W: '#ffffff' },
    rows: [
      '..BBB....BBB..',
      '.BBBBBBBBBBBB.',
      '.BBBBBBBBBBBB.',
      'BBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBB',
      'BBBWWBBBBWWBBB',
      'BBBWWBBBBWWBBB',
      'BBBWWBBBBWWBBB',
      'BBBBBBBBBBBBBB',
      '.BBBBBBBBBBBB.',
      '.BBB.BBBB.BBB.',
      '..B........B..',
    ],
  },
  youtube: {
    colors: { R: '#ff0000', W: '#ffffff' },
    rows: [
      '.RRRRRRRRRRRR.',
      'RRRRRRRRRRRRRR',
      'RRRRRWRRRRRRRR',
      'RRRRRWWRRRRRRR',
      'RRRRRWWWRRRRRR',
      'RRRRRWWWWRRRRR',
      'RRRRRWWWRRRRRR',
      'RRRRRWWRRRRRRR',
      'RRRRRWRRRRRRRR',
      'RRRRRRRRRRRRRR',
      '.RRRRRRRRRRRR.',
    ],
  },
  x: {
    colors: { K: '#111111', W: '#ffffff' },
    rows: [
      'KKKKKKKKKKKK',
      'KWWKKKKKKWKK',
      'KKWWKKKKWKKK',
      'KKKWWKKWKKKK',
      'KKKKWWWKKKKK',
      'KKKKWWWKKKKK',
      'KKKKWKWWKKKK',
      'KKKWKKKWWKKK',
      'KKWKKKKKWWKK',
      'KWKKKKKKKWWK',
      'KKKKKKKKKKKK',
    ],
  },
  tiktok: {
    colors: { K: '#111111', W: '#ffffff', C: '#25f4ee', P: '#fe2c55' },
    rows: [
      '.......CW...',
      '.......CWW..',
      '.......CWPW.',
      '.......CW.PW',
      '....CCCCW...',
      '...CWWWPW...',
      '..CW..PCW...',
      '..CW..PCW...',
      '..CW..PW....',
      '...WWWWP....',
      '....PPP.....',
    ],
  },
  lastfm: {
    colors: { R: '#d51007', W: '#ffffff' },
    rows: [
      '.RRRRRRRRRRRR.',
      'RRRRRRRRRRRRRR',
      'RRRRRRRRRRRRRR',
      'RRWWWRRRRWWWRR',
      'RRRRRWRRWRRRRR',
      'RRWWWWRRRWWRRR',
      'RRWRRWRRRRRWRR',
      'RRWWWWRRWWWRRR',
      'RRRRRRRRRRRRRR',
      'RRRRRRRRRRRRRR',
      '.RRRRRRRRRRRR.',
    ],
  },
};

export const LOGO_IDS = Object.keys(LOGOS);

function lerpHex(stops, t) {
  const c = new THREE.Color();
  const s = Math.max(0, Math.min(0.9999, t)) * (stops.length - 1);
  const i = Math.floor(s);
  return c.set(stops[i]).lerp(new THREE.Color(stops[i + 1]), s - i).getHexString();
}

/** The logo as a thing with a thickness, `u` tiles a pixel, centred on its origin: one mesh that shines by itself. Null if unknown. */
export function voxelLogo(id, { u = 0.05, depth = 3 } = {}) {
  const L = LOGOS[id];
  if (!L) return null;
  const h = L.rows.length;
  const w = Math.max(...L.rows.map((r) => r.length));
  const full = (x, y) => (L.rows[y]?.[x] ?? '.') !== '.';
  const [position, normal, color] = [[], [], []];
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      const on = full(x, y);
      // all around it a dark border, one pixel wide and not so thick
      if (!on && ![-1, 0, 1].some((j) => [-1, 0, 1].some((i) => full(x + i, y + j)))) continue;
      const c = shown(new THREE.Color(on ? (L.grad ? '#' + lerpHex(L.grad, (x + (h - 1 - y)) / (w + h - 2)) : L.colors[L.rows[y][x]]) : '#0c0a1c'));
      const [cx, cy, d] = [(x + 0.5 - w / 2) * u, (h / 2 - y - 0.5) * u, (depth / 2 - (on ? 0 : 0.6)) * u];
      const face = (n, k) => {
        // two directions along the face, so that n = a x b
        const a = n[2] ? [n[2], 0, 0] : [0, 0, -n[0] || n[1]];
        const b = n[2] ? [0, 1, 0] : n[0] ? [0, 1, 0] : [1, 0, 0];
        const half = [u / 2, u / 2, d];
        const at = (i, j) => [cx + (n[0] + a[0] * i + b[0] * j) * half[0], cy + (n[1] + a[1] * i + b[1] * j) * half[1], (n[2] + a[2] * i + b[2] * j) * half[2]];
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
          position.push(...at(i, j));
          normal.push(...n);
          color.push(c.r * k, c.g * k, c.b * k);
        }
      };
      face([0, 0, 1], 1);
      face([0, 0, -1], 1);
      if (full(x - 1, y) !== on || !on) face([-1, 0, 0], 0.5);
      if (full(x + 1, y) !== on || !on) face([1, 0, 0], 0.5);
      if (full(x, y - 1) !== on || !on) face([0, 1, 0], 0.8);
      if (full(x, y + 1) !== on || !on) face([0, -1, 0], 0.32);
    }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries({ position, normal, color })) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

// Flat pixel version of a logo as a data URL (for HTML panels), or null if unknown.
const urlCache = {};
export function logoDataURL(id) {
  const L = LOGOS[id];
  if (!L) return null;
  if (urlCache[id]) return urlCache[id];
  const h = L.rows.length;
  const w = Math.max(...L.rows.map((r) => r.length));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  L.rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      g.fillStyle = L.grad ? '#' + lerpHex(L.grad, (x + (h - 1 - y)) / (w + h - 2)) : L.colors[ch];
      g.fillRect(x, y, 1, 1);
    }),
  );
  return (urlCache[id] = c.toDataURL());
}
