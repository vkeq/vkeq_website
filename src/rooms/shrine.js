import * as THREE from 'three';
import { KitBatch, madeOf, palette } from '../kit.js';
import { BAYER, LAYER, solid, speck, time } from '../render.js';
import { Glows } from '../fx.js';
import { onWall } from '../cutaway.js';
import { katana } from '../player.js';
import { VoxBatch } from '../voxel.js';
import { rng } from '../textures.js';
import { clump, leaf, tube, turned } from '../shapes.js';
import { t as T } from '../i18n.js';

// The secret room: x 31..38, z 2..11, behind the cracked wall of the treasury. A garden among ruins:
// a cherry tree, a golden katana the hero can take, a book with a different verse every time.
// Until the wall falls nothing of it is drawn, and the grid does not know it (see grid.seal in map.js).

const WALL_Z = 6.5; // the middle of the cracked wall
const BLOWS = 3;
const SWORD = { x: 34.8, z: 6.5 };
const BOOK = { x: 36.9, z: 9.9 };
const TREE = { x: 36.9, z: 3.8 };
const LANTERNS = [[32.1, 4.9], [32.1, 8.1], [35.2, 10.7], [33.6, 2.7]];
const POND = { x: 33, z: 10, rx: 1.15, rz: 0.85 };

// Colours of this room only (strips of the table in kit.js that nobody else uses)
const [GRASS, BARK, BLOOM, MOSS, SLAB, BLADE] = [40, 41, 42, 43, 44, 45];
const COLOURS = {
  [GRASS]: ['#7ed873', '#43a867', '#23706a', '#1b4a5e'],
  [BARK]: ['#9a6a74', '#6b4257', '#3d2440'],
  [BLOOM]: ['#fff2f7', '#ffc6dc', '#f78fb8', '#cf5a98', '#7c3a7e'],
  [MOSS]: ['#a6e07a', '#4f9e5c', '#24604f'],
  [SLAB]: ['#dcd6f2', '#a69fcb', '#6f6799', '#4b4474'],
  [BLADE]: ['#b8f08a', '#5cc46c', '#2c8a6c'],
};

export function buildShrine({ scene, world, grid, kit, bursts, actions }) {
  const random = rng(77);
  const between = (a, b) => a + (b - a) * random();
  const { cut, garden } = world; // the garden group is not drawn before the wall falls
  const side = cut.side('treasury', 'east');
  const stone = solid({ map: palette(COLOURS), palette: true, grain: 0.14 });
  const put = (batch, parent, layer = LAYER.solid) => {
    const m = new THREE.Mesh(batch.build(), stone);
    m.layers.set(layer);
    parent.add(m);
    return m;
  };
  const lamp = (color, peak, reach, x, y, z) => {
    const l = new THREE.PointLight(color, 0, reach);
    l.userData.peak = peak;
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };

  // ------------------------------------------------ the wall that can be broken
  const [wx, wz] = onWall(side, WALL_Z, -0.25);
  const wall = put(new KitBatch(kit).add('wall_cracked', wx, 0, wz, { turn: side.turn, slot: side.slot, strips: { 0: 30, 1: 31 } }), scene);
  // Light comes out of the cracks, more of them after each blow: [z, height] from the middle of the wall
  const CRACKS = [
    [[[-0.15, 0.2], [0.05, 0.6], [-0.08, 1.0]]],
    [[[-0.08, 1.0], [0.2, 1.42], [0.1, 1.7]], [[0.05, 0.6], [0.45, 0.76]]],
    [[[0.1, 1.7], [0.28, 1.94]], [[-0.08, 1.0], [-0.5, 1.16], [-0.72, 1.62]], [[0.45, 0.76], [0.74, 0.42]], [[-0.15, 0.2], [-0.52, 0.08]], [[0.2, 1.42], [0.62, 1.5]]],
  ];
  const seams = CRACKS.map((lines, i) => {
    const b = new VoxBatch(3 + i, { glow: true });
    b.slot = side.slot;
    for (const line of lines)
      for (let k = 1; k < line.length; k++) {
        // a crooked line that gets thinner, dark at the edges
        const [[z0, y0], [z1, y1]] = [line[k - 1], line[k]];
        const parts = Math.ceil(Math.hypot(z1 - z0, y1 - y0) / 0.13);
        let [z, y] = [z0, y0];
        for (let p = 1; p <= parts; p++) {
          const bend = p < parts ? between(-0.045, 0.045) : 0;
          const [tz, ty] = [z0 + ((z1 - z0) * p) / parts + bend, y0 + ((y1 - y0) * p) / parts - bend * 0.6];
          const wide = 0.042 * (1 - ((k - 1 + p / parts) / (line.length - 1)) * 0.7);
          for (const [out, more, color] of [[0, 0, '#ffffff'], [0.012, 0.05, '#2a1024']])
            b.add(side.at - 0.005 + out, (y + ty) / 2, WALL_Z + (z + tz) / 2, 0.03, wide + more, Math.hypot(tz - z, ty - y) + 0.02 + more * 0.5, color, 0, 0, 0, -Math.atan2(ty - y, tz - z));
          [z, y] = [tz, ty];
        }
      }
    const m = b.build(scene);
    m.material = solid({ paint: new THREE.Color(), shine: 1 });
    m.layers.set(LAYER.flat);
    return m;
  });
  const leak = lamp('#ffb870', 7, 4.5, side.at - 0.45, 0.95, WALL_Z);
  // what is left when it has fallen
  kit.pieces.brick ??= madeOf(
    [[[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]].map((points, i) => ({ points, strip: 1, shade: [90, 140, 90, 140, 40][i] })),
  );
  const ruin = new KitBatch(kit);
  for (const end of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const long = between(0.1, 0.36) * (i > 5 ? 0.6 : 1) + (i < 2 ? 0.08 : 0);
      ruin.add('brick', wx, i * 0.25, WALL_Z + end * (1 - long / 2), { scale: [0.5 - (i % 2) * 0.03, 0.48, long], slot: side.slot, strips: { 1: i % 3 ? 31 : 30 } });
    }
  for (const [x, z, s, r] of [[26.95, 5.35, 0.3, 0.4], [28.5, 5.62, 0.32, 2], [28.35, 7.42, 0.36, 4.2], [26.9, 7.68, 0.24, 1.2], [27.2, 5.72, 0.16, 3], [27.35, 7.3, 0.18, 5]]) ruin.add('brick', x, -0.02, z, { turn: r, lean: [0.2 * s, 0.3], scale: [s, s * 0.8, s * 0.7], strips: { 1: 31 } });
  const remains = put(ruin, scene);
  remains.visible = false;

  // ------------------------------------------------ the garden
  const still = new KitBatch(kit);
  const flat = new KitBatch(kit);
  // grass: half a tile at a time, lighter and darker in large patches
  {
    const faces = [];
    const wave = (x, z) => Math.sin(x * 1.1 + z * 0.7) + Math.sin(x * 0.6 - z * 1.3 + 2) + (random() - 0.5) * 0.7;
    // corners out of line, so that nobody sees a grid
    const corner = (i, j) => {
      const edge = i === 0 || j === 0 || i === 16 || j === 20;
      const [a, b] = [Math.sin(i * 12.9 + j * 78.2) * 43758.5, Math.sin(i * 39.3 + j * 11.1) * 24634.6];
      return [30.5 + (i + (edge ? 0 : (a - Math.floor(a) - 0.5) * 0.9)) * 0.5, 0, 1.5 + (j + (edge ? 0 : (b - Math.floor(b) - 0.5) * 0.9)) * 0.5];
    };
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 20; j++) {
        const [a, b, c, d] = [corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j), corner(i, j)];
        for (const points of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) faces.push({ points: points.map((p) => p.map((n) => n * 2)), strip: GRASS, shade: Math.round(120 - wave((points[0][0] + points[1][0] + points[2][0]) / 3, (points[0][2] + points[1][2] + points[2][2]) / 3) * 30) });
      }
    kit.pieces.lawn ??= madeOf(faces);
    flat.add('lawn', 0, 0.004, 0);
  }
  const inPond = (x, z, more = 1.12) => ((x - POND.x) / POND.rx) ** 2 + ((z - POND.z) / POND.rz) ** 2 < more ** 2;
  const taken = (x, z) => Math.hypot(x - SWORD.x, z - SWORD.z) < 1.4 || inPond(x, z) || (Math.abs(z - WALL_Z) < 0.55 && x < 34);
  // tufts of grass and little flowers
  {
    const blade = (x, z, h, a, lean) => {
      const [c, s] = [Math.cos(a) * 0.05, Math.sin(a) * 0.05];
      const tip = [x + Math.cos(a * 3) * lean, h, z + Math.sin(a * 3) * lean];
      return [[[x - c, 0, z - s], [x + c, 0, z + s], tip], [[x + c, 0, z + s], [x - c, 0, z - s], tip]].map((points) => ({ points, strip: BLADE, shade: Math.round(between(20, 200)) }));
    };
    const faces = [];
    for (let i = 0; i < 95; i++) {
      const [x, z] = [between(30.7, 38.3), between(1.7, 11.3)];
      if (taken(x, z)) continue;
      for (let k = 0; k < 5; k++) faces.push(...blade((x + between(-0.1, 0.1)) * 2, (z + between(-0.1, 0.1)) * 2, between(0.16, 0.42), random() * 6, between(0.02, 0.16)));
      if (i % 3 === 0) {
        const [fx, fz, h] = [(x + 0.08) * 2, z * 2, between(0.24, 0.36)];
        for (const [k, strip, r] of [[0, i % 2 ? 8 : 20, 0.075], [0.03, i % 2 ? 23 : 8, 0.035]]) faces.push({ points: [[fx - r, h + k, fz + r], [fx + r, h + k, fz + r], [fx + r, h + k, fz - r], [fx - r, h + k, fz - r]], strip, shade: 30 });
      }
    }
    // petals that have already fallen
    for (let i = 0; i < 150; i++) {
      const [a, d] = [random() * Math.PI * 2, Math.sqrt(random()) * 3.4];
      const [x, z] = [TREE.x + Math.cos(a) * d, TREE.z + Math.sin(a) * d];
      if (x < 30.7 || x > 38.3 || z < 1.7 || z > 11.3 || inPond(x, z, 0.9)) continue;
      const y = Math.hypot(x - SWORD.x, z - SWORD.z) < 1.3 ? 0.32 : 0.03;
      const [c, s] = [Math.cos(a * 7) * 0.07, Math.sin(a * 7) * 0.07];
      faces.push({ points: [[x * 2 - c, y, z * 2 - s], [x * 2 + s, y, z * 2 - c], [x * 2 + c, y, z * 2 + s], [x * 2 - s, y, z * 2 + c]].reverse(), strip: BLOOM, shade: Math.round(between(20, 130)) });
    }
    kit.pieces.meadow ??= madeOf(faces);
    flat.add('meadow', 0, 0.006, 0);
  }
  // stepping stones up to the sword
  for (let i = 0; i < 3; i++) kit.pieces['step' + i] ??= turned([[0.8, 0, SLAB], [0.78, 0.1, SLAB], [0.7, 0.13, SLAB]], 7 + i);
  for (const [x, z, s, r] of [[30.9, 6.35, 0.95, 0], [31.75, 6.72, 0.8, 1], [32.55, 6.4, 0.9, 2], [33.3, 6.66, 0.72, 3], [35.9, 8.35, 0.66, 4], [36.3, 9.05, 0.7, 5]]) flat.add('step' + (Math.round(x * 3) % 3), x, 0, z, { turn: r, scale: s });

  // the sword: two round steps of stone, a stand of dark wood
  kit.pieces.sword_steps ??= turned([[2.36, 0, SLAB], [2.36, 0.2, SLAB], [2.2, 0.28, 0], [1.72, 0.28, SLAB], [1.72, 0.5, SLAB], [1.58, 0.58, 0]], 12);
  still.add('sword_steps', SWORD.x, 0, SWORD.z, { turn: 0.26 });
  const wood = new VoxBatch(8);
  {
    const y = 0.29;
    wood.add(SWORD.x, y + 0.04, SWORD.z, 0.34, 0.08, 0.98, '#5a2a44', 0.1);
    wood.add(SWORD.x, y + 0.09, SWORD.z, 0.24, 0.03, 0.86, '#7a3a54', 0.1);
    for (const end of [-1, 1]) {
      const z = SWORD.z + end * 0.33;
      wood.add(SWORD.x, y + 0.26, z, 0.08, 0.34, 0.09, '#5a2a44', 0.1);
      for (const k of [-1, 1]) wood.add(SWORD.x + k * 0.075, y + 0.44, z, 0.05, 0.12, 0.09, '#7a3a54', 0.1);
      wood.add(SWORD.x, y + 0.41, z, 0.16, 0.05, 0.09, '#5a2a44', 0.1);
      wood.add(SWORD.x, y + 0.05, SWORD.z + end * 0.5, 0.36, 0.1, 0.05, '#f5b93c', 0);
    }
  }
  const sword = katana('gold');
  sword.matrixAutoUpdate = false;
  sword.matrix
    .makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))
    .scale(new THREE.Vector3(0.62, 0.62, 0.62))
    .setPosition(SWORD.x, 0.76, SWORD.z + 0.25);
  garden.add(sword);

  // the tree
  {
    const faces = [];
    faces.push(...tube([[0, -0.1, 0], [0.28, 0.9, 0.1], [-0.12, 1.9, 0.26], [0.2, 2.9, 0]], [0.66, 0.44, 0.38, 0.32], BARK, 7));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.3;
      faces.push(...tube([[0, 0.42, 0], [Math.cos(a) * 0.7, 0.16, Math.sin(a) * 0.7], [Math.cos(a) * between(1.2, 1.6), -0.08, Math.sin(a) * between(1.2, 1.6)]], [0.34, 0.2, 0.05], BARK, 5));
    }
    for (const line of [[[1.6, 3.9, 0.5], [2.7, 4.5, 0.9]], [[-1.2, 3.7, -0.6], [-2.4, 4.3, -0.9]], [[0.3, 3.9, -1.3], [0.5, 4.6, -2.5]], [[-0.4, 3.8, 1.3], [-0.8, 4.4, 2.3]], [[0.4, 4.2, 0.1], [0.3, 5.4, 0.1]]]) faces.push(...tube([[0.16, 2.7, 0.02], ...line], [0.28, 0.17, 0.07], BARK, 5));
    const crown = [[0, 6.1, 0, 1.5], [1.5, 5.5, 0.4, 1.3], [2.9, 4.8, 0.9, 1.15], [-1.3, 5.4, -0.5, 1.35], [-2.6, 4.6, -0.9, 1.1], [0.5, 5.3, -1.5, 1.25], [0.6, 4.7, -2.7, 1], [-0.6, 5.2, 1.4, 1.3], [-0.9, 4.5, 2.5, 1.05], [1.6, 4.7, -1.6, 1], [1.5, 4.6, 1.9, 1.05], [-2, 4.5, 1.2, 1], [-1.9, 4.4, -2, 0.95], [3.4, 4.2, -0.2, 0.8], [0, 4.7, 0, 1.3]];
    for (const [x, y, z, r] of crown) faces.push(...clump([x, y, z], r, BLOOM, random, { middle: 5, tall: 2 }));
    for (let i = 0; i < 300; i++) {
      const [x, y, z, r] = crown[i % crown.length];
      const v = new THREE.Vector3(random() - 0.5, random() - 0.42, random() - 0.5).normalize().multiplyScalar(r * between(0.92, 1.16));
      faces.push(...leaf([x + v.x, y + v.y * 0.85, z + v.z], between(0.1, 0.2), BLOOM, Math.round(255 * Math.max(0.02, Math.min(0.9, 0.5 - (v.y / r) * 0.3 - (y - 5) * 0.12 + (random() - 0.5) * 0.3))), random));
    }
    kit.pieces.cherry ??= madeOf(faces);
    still.add('cherry', TREE.x, 0, TREE.z, { turn: 0.5, slot: cut.add(TREE.x, TREE.z, 1.5, 3.4, -0.5) });
  }

  // lanterns of stone
  kit.pieces.lantern_foot ??= turned([[0.44, 0, SLAB], [0.44, 0.15, SLAB], [0.3, 0.22, SLAB], [0.17, 0.28, SLAB], [0.15, 1.02, SLAB], [0.32, 1.14, SLAB], [0.36, 1.26, SLAB]], 6);
  kit.pieces.lantern_light ??= turned([[0.25, 1.26, 25], [0.25, 1.6, 25]], 4);
  kit.pieces.lantern_post ??= turned([[0.075, 1.26, SLAB], [0.075, 1.6, SLAB]], 4);
  kit.pieces.lantern_roof ??= turned([[0.24, 1.58, SLAB], [0.56, 1.66, SLAB], [0.53, 1.74, 0], [0.17, 2.02, 0], [0.09, 2.08, SLAB], [0.13, 2.2, SLAB], [0, 2.36, SLAB]], 6);
  const glows = new Glows();
  for (const [x, z] of LANTERNS) {
    for (const part of ['foot', 'light', 'roof']) still.add('lantern_' + part, x, 0, z);
    for (let i = 0; i < 4; i++) still.add('lantern_post', x + (i & 1 ? 0.1 : -0.1), 0, z + (i & 2 ? 0.1 : -0.1));
    glows.halo(x, 0.72, z, 1.7, '#ffb050', 0.36);
    grid.addCollider(x, z, 0.24);
  }

  // the book on its lectern, two candles, the light of the moon on it
  kit.pieces.book_stone ??= turned([[0.62, 0, SLAB], [0.62, 0.16, SLAB], [0.4, 0.26, 0], [0.32, 0.36, SLAB], [0.3, 1.1, SLAB], [0.52, 1.3, SLAB], [0.56, 1.44, 0]], 4);
  still.add('book_stone', BOOK.x, 0, BOOK.z);
  const pages = new VoxBatch(9, { glow: true });
  const book = new THREE.Group();
  {
    const cover = new VoxBatch(10);
    for (const k of [-1, 1]) {
      // from the spine outwards, along z; the reader stands on the west side
      cover.add(0, 0.015, k * 0.17, 0.42, 0.025, 0.34, '#7a1f38', 0.05, 0, 0, -k * 0.12);
      pages.add(0, 0.055, k * 0.155, 0.36, 0.05, 0.29, '#fff3cf', 0.03, 0, 0, -k * 0.12);
      for (let i = 0; i < 5; i++) cover.add(0.125 - i * 0.062, 0.085 + (k > 0 ? 0 : 0.001), k * 0.155, 0.018, 0.006, i === 4 ? 0.12 : 0.21, i === 0 ? '#c0392b' : '#8a6a4a', 0, 0, 0, -k * 0.12);
      for (const e of [-1, 1]) cover.add(e * 0.195, 0.03, k * 0.31, 0.04, 0.03, 0.05, '#f5c542', 0, 0, 0, -k * 0.12);
    }
    cover.add(-0.24, 0.02, 0.02, 0.16, 0.012, 0.035, '#e0263a', 0);
    cover.build(book);
    pages.build(book);
    book.position.set(BOOK.x - 0.02, 0.76, BOOK.z);
    book.rotation.z = 0.36;
    garden.add(book);
    // a small cross of gold on the front
    const cross = new VoxBatch(11);
    cross.add(BOOK.x - 0.135, 0.36, BOOK.z, 0.03, 0.24, 0.045, '#ffd257', 0);
    cross.add(BOOK.x - 0.135, 0.41, BOOK.z, 0.03, 0.045, 0.15, '#ffd257', 0);
    cross.build(garden);
  }
  glows.halo(BOOK.x - 0.05, 0.86, BOOK.z, 1.9, '#ffe2a0', 0.4);
  glows.halo(SWORD.x, 0.85, SWORD.z, 2.6, '#ffc040', 0.3);
  glows.beam(BOOK.x, 0.2, BOOK.z, 0.5, 0.36, 3.6, '#ffe9c0', 0.42);
  for (const [x, z, name] of [[BOOK.x + 0.1, BOOK.z - 0.78, 'candle_lit'], [BOOK.x + 0.15, BOOK.z + 0.8, 'candle_lit'], [BOOK.x + 0.5, BOOK.z - 0.5, 'candle_thin_lit']]) {
    still.add(name, x, 0, z, { turn: x * 5, scale: 0.9 });
    glows.halo(x, 0.42, z, 0.9, '#ffae4a', 0.3);
  }
  grid.addCollider(BOOK.x, BOOK.z, 0.3);
  grid.addCollider(BOOK.x + 0.2, BOOK.z, 0.36, 0.95);

  // stones, moss, a pond
  for (const [x, z, s, i] of [[31, 10.9, 0.5, 0], [34.5, 9.55, 0.34, 1], [31.75, 9.3, 0.42, 2], [38, 6, 0.6, 3], [38.1, 7, 0.4, 1], [31.2, 2.4, 0.62, 2], [34.9, 2.3, 0.44, 0]]) {
    still.add('rock' + i, x, 0.02, z, { turn: x * 7, scale: [s, s * 0.8, s], strips: { 27: SLAB } });
    if (s > 0.4) grid.addCollider(x, z, s * 0.42);
  }
  {
    const faces = [];
    for (const [x, y, z, r] of [[31, 0.42, 10.9, 0.3], [38, 0.52, 6, 0.36], [31.2, 0.54, 2.4, 0.36], [30.6, 0.05, 5.2, 0.24], [30.6, 0.05, 8, 0.28], [38.4, 0.06, 8.6, 0.3], [33.4, 0.05, 1.6, 0.3], [36, 0.05, 1.6, 0.22]]) faces.push(...clump([x * 2, y * 2, z * 2], r * 2, MOSS, random));
    kit.pieces.moss ??= madeOf(faces);
    still.add('moss', 0, 0, 0);
  }
  grid.addCollider(SWORD.x, SWORD.z, 1.02, 0.6);
  grid.addCollider(SWORD.x, SWORD.z, 0.6, 1.02);
  grid.addCollider(TREE.x, TREE.z, 0.42);
  grid.addCollider(POND.x, POND.z, POND.rx * 0.72, POND.rz * 0.72);
  put(still, garden);
  put(flat, garden, LAYER.flat);
  wood.build(garden);
  glows.build(garden);

  const effect = (vertexShader, fragmentShader, blending, uniforms = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending, uniforms: { time, ...uniforms }, vertexShader, fragmentShader: 'layout(location = 0) out highp vec4 o;\n' + BAYER + fragmentShader });
  {
    const pond = new THREE.Mesh(
      new THREE.CircleGeometry(1, 22),
      effect(
        'out vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        `in vec2 u; uniform float time;
        void main() {
          float edge = length(u) + sin(atan(u.y, u.x) * 5.) * .05, b = bayer(ivec2(gl_FragCoord.xy));
          if (edge > .97) discard;
          float w = sin(u.x * 8. + time * .9 + sin(u.y * 6. + time * .6) * 1.3) * .5 + .5; w *= sin(u.y * 10. - time * .7 + u.x * 4.) * .5 + .5;
          vec3 c = mix(vec3(.035, .09, .2), vec3(.09, .26, .42), floor(w * 4. + b) / 4.);
          c = mix(c, vec3(.5, .75, 1.1), step(.9, w)); // the moon in the ripples
          c = mix(c, vec3(.32, .5, .62), step(.86 + b * .05, edge)); // the shore
          o = vec4(c, 1.);
        }`,
        THREE.NormalBlending,
      ),
    );
    pond.rotation.x = -Math.PI / 2;
    pond.scale.set(POND.rx, POND.rz, 1);
    pond.position.set(POND.x, 0.012, POND.z);
    pond.layers.set(LAYER.effect);
    garden.add(pond);
  }

  // Petals that fall, fireflies, sparks over the sword and the book: single pixels moved by the graphics card.
  const gold = { value: 1 };
  const drift = (list, parent) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3));
    g.setAttribute('kind', new THREE.Float32BufferAttribute(list.flatMap((p) => [p[3], random(), random()]), 3));
    const p = new THREE.Points(
      g,
      effect(
        `attribute vec3 kind; uniform float time, gold, speck; out vec3 c;
        void main() {
          vec3 w = position; float a = kind.y * 60., r = kind.z; int k = int(kind.x + .5); gl_PointSize = speck;
          if (k == 0 || k == 3) { // a petal: down in 12 to 20 seconds, with the wind; k 3 comes out of the crack
            float f = fract(time * (.05 + .035 * r) + kind.y), spin = sin(time * (2.5 + 2. * r) + a);
            w.y *= 1. - f; w += vec3(sin(time * .8 + a) * .3 + (k == 0 ? f * 1.4 - .7 : -f * 1.1), 0., cos(time * .6 + a * 2.) * .28);
            c = spin > 0. ? vec3(1.15, .8, .95) : vec3(.95, .42, .66); gl_PointSize = speck * (spin > -.3 ? 2. : 1.);
          } else if (k == 1) { // a firefly
            w += vec3(sin(time * .35 + a) * .7 + sin(time * .9 + a * 3.) * .2, sin(time * .6 + a * 2.) * .3, cos(time * .3 + a) * .7);
            float on = smoothstep(.1, .7, sin(time * (.9 + r) + a)); c = vec3(1.3, 1.7, .5) * on; gl_PointSize = speck * (on > .6 ? 2. : 1.);
          } else { // a spark that rises
            float f = fract(time * (.2 + .22 * r) + kind.y); w += vec3(sin(a + f * 3.) * .1, f * 1.1, cos(a * 2. + f * 3.) * .1);
            c = vec3(2.2, 1.5, .4) * (1. - f) * (k == 2 ? gold : 1.);
          }
          gl_Position = max(c.r, c.g) < .02 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(w, 1.);
        }`,
        'in vec3 c; void main(){ o = vec4(c, 1.); }',
        THREE.NormalBlending,
        { gold, speck },
      ),
    );
    p.frustumCulled = false;
    p.layers.set(LAYER.effect);
    parent.add(p);
    return p;
  };
  const some = (n, make) => Array.from({ length: n }, make);
  drift(
    [
      ...some(90, () => [between(31, 38), 3.3, between(2, 11), 0]),
      ...some(16, () => [between(31, 38), between(0.4, 1.7), between(2, 11), 1]),
      ...some(16, () => [SWORD.x + between(-0.1, 0.1), 0.7, SWORD.z + between(-0.6, 0.6), 2]),
      ...some(10, () => [BOOK.x + between(-0.2, 0.2), 0.85, BOOK.z + between(-0.3, 0.3), 4]),
    ],
    garden,
  );
  const escaped = drift(some(7, () => [side.at - 0.1, 0.95, WALL_Z + between(-0.4, 0.4), 3]), scene);

  // ------------------------------------------------ lights, things to do
  const lamps = [lamp('#ffc452', 9, 5, SWORD.x - 0.5, 1.35, SWORD.z), lamp('#ff9ec4', 9, 6.5, TREE.x - 1.6, 2.3, TREE.z + 1.7), lamp('#ffd9a0', 8, 5.5, BOOK.x - 0.8, 1.3, BOOK.z - 0.3)];
  let blows = 0;
  let mine = false; // the hero has the golden katana
  let lit = 0; // how much of the lights is on
  let shiver = 0;
  const box = ([x, y, z, w, h, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(x, y, z);
    garden.add(m);
    return m;
  };
  const items = [
    {
      id: 'sword',
      x: SWORD.x,
      z: SWORD.z,
      radius: 2,
      prompt: () => T(mine ? 'prompts.swordBack' : 'prompts.sword'),
      hit: box([SWORD.x, 0.6, SWORD.z, 1.2, 1.2, 1.6]),
      sound: () => ['sword', mine],
      action() {
        mine = !mine;
        sword.visible = !mine;
        actions.gild(mine);
        bursts.sparks(SWORD.x, 0.85, SWORD.z, ['#fff6c0', '#ffd257', '#ff9a2e'], 26, { spread: 0.4, up: 1.2 });
      },
    },
    { id: 'bible', x: BOOK.x, z: BOOK.z, radius: 1.7, prompt: () => T('prompts.bible'), hit: box([BOOK.x, 0.6, BOOK.z, 0.9, 1.2, 1]), sound: 'verse', action: () => actions.verse() },
  ];

  return {
    items,
    get open() {
      return blows >= BLOWS;
    },
    /** What the hero can turn towards when he strikes. */
    target: (hero) => ({ x: side.at + 0.1, z: Math.max(WALL_Z - 0.9, Math.min(WALL_Z + 0.9, hero.z)), r: 0.2 }),
    /** A stroke of the katana. Returns how many blows the wall has taken, or 0 if this one missed it. */
    strike(hero, facing) {
      if (blows >= BLOWS || hero.x < side.at - 1.7 || Math.abs(hero.z - WALL_Z) > 1.25 || Math.sin(facing) < 0.35) return 0;
      blows++;
      shiver = 1;
      const [x, z] = [side.at - 0.05, Math.max(WALL_Z - 0.7, Math.min(WALL_Z + 0.7, hero.z))];
      const stones = ['#d0b0a8', '#84688c', '#54427a', '#cbb0a0'];
      const back = { x: -1, z: 0 };
      if (blows < BLOWS) {
        bursts.pieces(x, 0.9, z, stones, 8, { way: back, size: 0.09, spread: 0.3, force: 0.7 });
        bursts.sparks(x, 1, z, ['#fff0c0', '#ffc060'], 12, { force: 0.8 });
        bursts.dust(x, 0.7, z, '#8f7690', 4, { size: 0.3 });
      } else {
        for (const y of [0.4, 1.1]) bursts.pieces(x + 0.2, y, WALL_Z, stones, 22, { way: back, size: 0.17, spread: 0.9, force: 1.1 });
        for (const k of [-0.6, 0, 0.6]) bursts.dust(x + 0.2, 0.35, WALL_Z + k, '#a08a9c', 5, { size: 0.62, spread: 0.4, long: 1.5 });
        bursts.sparks(x, 1, WALL_Z, ['#fff0c0', '#ffc6dc', '#ffc060'], 40, { force: 1.2, spread: 0.6, long: 1.1 });
        wall.visible = escaped.visible = false;
        for (const s of seams) s.visible = false;
        remains.visible = true;
        world.reveal();
      }
      return blows;
    },
    /** Shows everything, to draw it once while the game loads; then hides it again. */
    rehearse(on) {
      garden.visible = remains.visible = on;
    },
    update(t, dt) {
      const open = blows >= BLOWS;
      const flicker = 0.75 + 0.25 * Math.sin(t * 2.1) * Math.sin(t * 3.7 + 1);
      leak.intensity = open ? 6 * (1 - lit) : (1.6 + blows * 2.4) * flicker;
      if (!open) {
        seams.forEach((s, i) => {
          s.visible = i <= blows;
          s.material.color.set('#ffb860').multiplyScalar((0.8 + blows * 0.7) * flicker);
        });
        shiver = Math.max(0, shiver - dt * 4);
        wall.position.z = Math.round(Math.sin(t * 90) * shiver * 2) * 0.02;
      } else if (lit < 1) lit = Math.min(1, lit + dt / 1.6);
      lamps.forEach((l, i) => (l.intensity = l.userData.peak * lit * (0.92 + 0.08 * Math.sin(t * 1.7 + i * 2)) * (i || !mine ? 1 : 0.3)));
      gold.value += ((mine ? 0 : 1) - gold.value) * Math.min(1, dt * 4);
      book.position.y = 0.76 + Math.sin(t * 1.3) * 0.012;
    },
  };
}
