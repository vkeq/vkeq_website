import * as THREE from 'three';
import { LAYER, solid } from '../render.js';
import { onWall } from '../cutaway.js';

// What more than one room uses. Every builder draws into the shared batches of `ctx`.

/** A drawing as a texture: hard pixels near, a quiet average far away (nothing trembles while you walk). */
export function pixels(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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
