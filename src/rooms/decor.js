import * as THREE from 'three';
import { glow } from '../voxel.js';
import { LAYER, solid } from '../render.js';
import { onWall } from '../cutaway.js';

// Reusable voxel props. Every builder draws into the shared batches of `ctx`
// (ctx.vb = lit by the scene, ctx.lit = self-illuminated) and marks solid cells.

const TAU = Math.PI * 2;

/** A drawing as a texture: hard pixels near, a quiet average far away (nothing trembles while you walk). */
export function pixels(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Ring of `n` boxes around (x, z): an octagonal "cylinder" made of staves.
export function ring(batch, x, y, z, r, h, n, colors, thick = 0.05, jitter = 0.1) {
  const w = 2 * r * Math.tan(Math.PI / n) + 0.01;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const col = Array.isArray(colors) ? colors[k % colors.length] : colors;
    batch.add(x + Math.cos(a) * r, y, z + Math.sin(a) * r, w, h, thick, col, jitter, -a - Math.PI / 2);
  }
}

// Octagon disc (two rotated squares)
export function disc(batch, x, y, z, r, h, color, jitter = 0.08) {
  const s = r * 1.53;
  batch.add(x, y, z, s, h, s, color, jitter);
  batch.add(x, y, z, s, h, s, color, jitter, Math.PI / 4);
}

// Carpet drawn pixel by pixel (16 a tile): borders, lozenges and a row of medallions along its length.
export function rug(ctx, x0, z0, x1, z1, { cloth = '#c4243c', dark = '#7e1236', gold = '#eab040', light = '#fff0a8', inset = 0.15 } = {}) {
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) ctx.rugCells.add(`${x},${z}`);
  const [w, d] = [x1 - x0 + 1 - inset * 2, z1 - z0 + 1 - inset * 2];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const across = w > d; // the medallions follow the long side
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
  const n = Math.max(1, Math.round(L / 26));
  for (let m = 0; m < n; m++)
    for (let k = -3; k <= 3; k++) {
      const s = 4 - Math.abs(k);
      const y = Math.round(((m + 0.5) / n) * L) + k;
      g.fillStyle = gold;
      g.fillRect(Math.round(W / 2) - s, y, s * 2, 1);
      if (s < 3) continue;
      g.fillStyle = light;
      g.fillRect(Math.round(W / 2) - s + 2, y, s * 2 - 4, 1);
    }
  const map = pixels(c);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W / 16, L / 16), solid({ map }));
  top.rotation.set(-Math.PI / 2, 0, across ? Math.PI / 2 : 0);
  top.position.set(cx, 0.045, cz);
  top.layers.set(LAYER.flat);
  ctx.scene.add(top);
  ctx.vb.add(cx, 0.02, cz, w, 0.04, d, gold, 0);
  // fringe at the two short ends
  for (const end of [-1, 1])
    for (let i = 0.07; i < Math.min(w, d); i += 0.125) {
      const k = i - Math.min(w, d) / 2;
      const e = end * (Math.max(w, d) / 2 + 0.06);
      if (across) ctx.vb.add(cx + e, 0.012, cz + k, 0.15, 0.024, 0.06, gold);
      else ctx.vb.add(cx + k, 0.012, cz + e, 0.06, 0.024, 0.15, gold);
    }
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
  const m = new THREE.Mesh(cloth, solid({ map, side: THREE.DoubleSide }));
  const [x, z] = onWall(side, along, 0.08);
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

export function crystalCluster(ctx, x, z, color) {
  const { lit, scene } = ctx;
  const seed = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758.5);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.95 + seed;
    const h = 0.3 + ((i * 37) % 7) * 0.11;
    const tilt = 0.25 + (i % 3) * 0.12;
    lit.add(x + Math.cos(a) * 0.22, h / 2, z + Math.sin(a) * 0.22, 0.13, h, 0.13, color, 0.3, a, Math.cos(a) * tilt, Math.sin(a) * tilt);
    lit.add(x + Math.cos(a) * 0.22, h + 0.02, z + Math.sin(a) * 0.22, 0.07, 0.07, 0.07, '#ffffff', 0.1, a);
  }
  lit.add(x, 0.6, z, 0.2, 1.2, 0.2, color, 0.2, 0.4);
  lit.add(x, 1.25, z, 0.1, 0.12, 0.1, '#ffffff', 0.1, 0.4);
  ctx.vb.add(x, 0.04, z, 0.7, 0.08, 0.6, '#3a3452', 0.2, seed);
  const g = glow(color, 1.8, 0.35);
  g.position.set(x, 0.6, z);
  scene.add(g);
  ctx.solid(x, z, 0.34, 0.3);
}

export function bookStack(ctx, x, z, n = 5, y0 = 0) {
  const cols = ['#8c2f39', '#2f5d8c', '#3f7d4a', '#c9a24a', '#6a3f8c', '#b5652b'];
  for (let i = 0; i < n; i++) {
    const w = 0.42 - i * 0.025;
    const rot = Math.sin(i * 3.7 + x) * 0.35;
    ctx.vb.add(x, y0 + 0.045 + i * 0.09, z, w, 0.08, 0.3, cols[(i + Math.round(x)) % cols.length], 0.1, rot);
    ctx.vb.add(x, y0 + 0.045 + i * 0.09, z, w - 0.04, 0.084, 0.27, '#efe3c0', 0.05, rot); // pages
  }
  if (!y0) ctx.solid(x, z, 0.24, 0.18);
}

export function candle(ctx, x, z, y = 0, h = 0.24) {
  ctx.vb.add(x, y + h / 2, z, 0.08, h, 0.08, '#efe3c0', 0.08);
  ctx.vb.add(x, y + 0.01, z, 0.14, 0.02, 0.14, '#8a6a3a', 0.05);
  ctx.lit.add(x, y + h + 0.04, z, 0.05, 0.08, 0.05, '#ffcc55', 0.05);
  ctx.lit.add(x, y + h + 0.09, z, 0.025, 0.04, 0.025, '#fff2b0', 0.05);
}

export function goldBars(ctx, x, z, rot = 0) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let l = 0; l < 3; l++)
    for (let i = 0; i < 3 - l; i++) {
      const lx = -0.28 + i * 0.28 + l * 0.14;
      const px = x + lx * c;
      const pz = z - lx * s;
      ctx.lit.add(px, 0.06 + l * 0.12, pz, 0.24, 0.1, 0.48, '#d8a830', 0.1, rot);
      ctx.lit.add(px, 0.115 + l * 0.12, pz, 0.18, 0.012, 0.4, '#ffe27a', 0.08, rot); // bevelled top
    }
  ctx.solid(x, z, 0.38, 0.3);
}

export function coinPile(ctx, x, z) {
  const { lit } = ctx;
  let seed = Math.round(x * 31 + z * 17);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // heap of flat coins
  for (let i = 0; i < 46; i++) {
    const r = Math.sqrt(rnd()) * 0.42;
    const a = rnd() * TAU;
    const hgt = Math.max(0, 0.3 - r * 0.65) * (0.7 + rnd() * 0.3);
    lit.add(x + Math.cos(a) * r, 0.02 + hgt, z + Math.sin(a) * r, 0.11, 0.025, 0.11, rnd() < 0.3 ? '#ffe27a' : '#e0b030', 0.15, rnd() * TAU, (rnd() - 0.5) * 0.6);
  }
  // a few coin stacks and a gem
  for (const [dx, dz, n] of [[0.32, 0.25, 5], [-0.3, 0.3, 3]]) for (let i = 0; i < n; i++) lit.add(x + dx, 0.02 + i * 0.03, z + dz, 0.11, 0.025, 0.11, '#e8b838', 0.1, i);
  lit.add(x - 0.05, 0.3, z + 0.02, 0.08, 0.08, 0.08, '#ff3b6b', 0.1, 0.7, 0.6);
  ctx.solid(x, z, 0.38);
}

// Floating sparkles around a point (golden twinkles), returns an updater.
export function sparkles(ctx, x, y, z, { count = 24, radius = 0.8, height = 1.2, color = '#ffe27a', size = 0.06 } = {}) {
  const pos = new Float32Array(count * 3);
  const seeds = Array.from({ length: count }, () => [Math.random() * TAU, Math.random(), Math.random() * 10]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ctx.scene.add(pts);
  ctx.updaters.push((t) => {
    seeds.forEach(([a, r, s], i) => {
      const life = (t * 0.35 + s) % 1;
      const rr = radius * (0.4 + r * 0.6);
      pos[i * 3] = x + Math.cos(a + t * 0.4) * rr;
      pos[i * 3 + 1] = y + life * height;
      pos[i * 3 + 2] = z + Math.sin(a + t * 0.4) * rr;
    });
    geo.attributes.position.needsUpdate = true;
    pts.material.opacity = 0.65 + Math.sin(t * 6) * 0.25;
  });
  return pts;
}
