import * as THREE from 'three';
import { ROOMS, CORRIDORS, FLOOR, W, H, layout } from './map.js';
import { rng } from './textures.js';
import { KitBatch, madeOf, palette } from './kit.js';
import { LAYER, drops, solid } from './render.js';
import { Glows, motes } from './fx.js';
import { GONE, onWall } from './cutaway.js';

// The building: floors, walls, passages and torches made of KayKit pieces, on a rock in the night sky.

// What stands along each wall, from the west or from the north. Two tiles each: . plain, w window, s shelf, c cracked,
// b broken, a passage under an arch, x the hollow wall of the garden (rooms/shrine.js draws it).
// Three tiles each: A wide passage, G the closed gate, _ plain.
const WALLS = {
  entrance: { north: '..A.w', south: '..G..', west: 'w.a..', east: 'w.a..' },
  treasury: { north: '.w._.w.', south: '...A...', west: '.w.w.', east: '.wxw.' },
  bio: { north: '.....', south: '.w.w.', west: '.w.w.', east: '..a..' },
  social: { north: '.....', south: '.w.w.', west: '..a..', east: '.w.w.' },
  shrine: { north: 'b.cb', south: '.b.b', west: 'c.a.b', east: 'b.bc.' },
};
const PIECE = { '.': 'wall', w: 'wall_archedwindow_gated', s: 'wall_shelves', c: 'wall_cracked', b: 'wall_broken', _: 'wall', G: 'wall_doorway' };

// Each room paints the same stones its own way (strips of the table in kit.js).
const PAINT = { entrance: {}, treasury: { 5: 28, 0: 30, 1: 31 }, bio: { 4: 29 }, social: { 5: 32, 0: 33, 1: 34 }, shrine: { 0: 46, 1: 47 } };
const MOSSY = { 46: ['#c4e29a', '#6fa07c', '#3a5a6c'], 47: ['#e4ecdc', '#a4b2bc', '#646c98', '#403f70'] }; // the garden's stones
// Torches: wall, how far along it, and their colour if they do not burn orange.
const TORCHES = {
  entrance: [['north', 17.75], ['north', 22.25], ['west', 17.5], ['west', 21.5], ['east', 17.5], ['east', 21.5], ['south', 17.5], ['south', 22.5]],
  treasury: [['north', 16.9], ['north', 23.1], ['west', 6.5], ['east', 9.75], ['south', 15.5], ['south', 24.5]],
  bio: [['east', 16.5], ['east', 22.5], ['south', 6.5]],
  social: [['west', 16.5], ['west', 22.5], ['east', 19.5, '#86b4f0'], ['south', 33.5, '#86b4f0']],
};
// The model called candle_triple has no flames: where its three wicks end, in its own units.
export const WICKS = [[-0.01, 0.69, 0], [0.24, 0.87, -0.05], [0.2, 0.63, 0.14]];

const QUARTER = Math.PI / 2;

// ---------- pieces of ours, made like KayKit's so that they mix
/** Wedge stones over a passage, `half` wide on each side, standing on two pillars. */
function arch(half, rise, stones = 11) {
  const faces = [];
  for (let i = 0; i < stones; i++) {
    const key = i === (stones - 1) / 2;
    const [a0, a1] = [i, i + 1].map((k, q) => Math.PI * (k / stones) + (q ? -0.012 : 0.012));
    const [r, R] = [0, key ? 0.95 : i % 2 ? 0.68 : 0.76];
    const d = key ? 0.72 : i % 2 ? 0.5 : 0.56;
    const at = (a, k, z) => [Math.cos(a) * (half + k), Math.sin(a) * (rise + k), z];
    const [A, B, C, D] = [at(a0, r, d), at(a0, R, d), at(a1, R, d), at(a1, r, d)];
    const [E, F, G, I] = [A, B, C, D].map(([x, y]) => [x, y, -d]);
    const s = key ? 23 : 0;
    for (const [points, shade] of [[[A, B, C, D], 90 + (i % 3) * 25], [[I, G, F, E], 90 + (i % 3) * 25], [[B, F, G, C], 20], [[D, I, E, A], 220], [[A, E, F, B], 150], [[C, G, I, D], 150]]) faces.push({ points, strip: s, shade });
  }
  return madeOf(faces);
}
/** A rough stone, half in the ground. */
function rock(random) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  const push = new Map();
  const faces = [];
  for (let i = 0; i < p.count; i += 3)
    faces.push({
      points: [0, 1, 2].map((k) => {
        const v = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)];
        const key = v.map((n) => n.toFixed(2)).join();
        if (!push.has(key)) push.set(key, 0.72 + random() * 0.5);
        return v.map((n) => n * push.get(key));
      }),
      strip: 27,
      shade: Math.floor(30 + random() * 190),
    });
  return madeOf(faces);
}

export function buildWorld(scene, grid, kit, cut) {
  const random = rng(42);
  const paint = palette(MOSSY);
  const stone = solid({ map: paint, palette: true, grain: 0.16 });
  const glows = new Glows();
  const torches = [];
  // Puts the models of a batch in the scene as one mesh and lights their candles. With LAYER.mover it may move, and its shadow with it.
  const put = (batch, layer = LAYER.solid, parent = scene) => {
    for (const { piece, x, y, z, turn, scale, slot } of batch.items) {
      if (piece !== kit.pieces.candle_triple) continue;
      for (const wick of WICKS) {
        const [fx, up, fz] = hinge(x, z, turn, wick.map((v) => v * scale), 1);
        glows.flame(fx, y + up + 0.03, fz, 0.12, slot);
      }
    }
    const m = new THREE.Mesh(batch.build(), stone);
    m.layers.set(layer);
    parent.add(m);
    return m;
  };
  const garden = new THREE.Group(); // everything behind the hollow wall: nobody sees it until the wall falls
  garden.visible = false;
  scene.add(garden);
  const closed = layout(false).cells;
  kit.pieces.arch_wide ??= arch(3, 1.5, 13);
  kit.pieces.arch ??= arch(2, 1.2);
  for (let i = 0; i < 4; i++) kit.pieces['rock' + i] ??= rock(random);

  // ---------- floors
  const pick = (list) => list[Math.floor(random() * list.length)];
  const small = (b, x, z, strips, worn = 0.2) => b.add(random() >= worn ? 'floor_tile_small' : pick(['floor_tile_small_broken_A', 'floor_tile_small_broken_B', 'floor_tile_small_weeds_A', 'floor_tile_small_weeds_B']), x, -0.025, z, { turn: Math.floor(random() * 4) * QUARTER, strips });
  for (const r of ROOMS) {
    if (r.floor === 'grass') continue;
    const b = new KitBatch(kit);
    const strips = PAINT[r.id];
    const wide = r.x1 - r.x0 + 1;
    for (let x = r.x0; x <= r.x1; ) {
      // slabs of two tiles; a room of an odd width has three lines of small ones in the middle
      const middle = wide % 2 && x === (r.x0 + r.x1) / 2 - 1;
      for (let z = r.z0; z < r.z1; z += 2)
        if (r.floor === 'floorWood') b.add('floor_wood_large', x + 0.5, -0.025, z + 0.5, { turn: 0, strips });
        else if (middle) for (let i = 0; i < 6; i++) small(b, x + (i % 3), z + Math.floor(i / 3), strips, 0); // the carpets lie here
        else if (random() < 0.13) for (let i = 0; i < 4; i++) small(b, x + (i % 2), z + (i >> 1), strips);
        else b.add('floor_tile_large', x + 0.5, -0.025, z + 0.5, { turn: Math.floor(random() * 4) * QUARTER, strips });
      x += middle ? 3 : 2;
    }
    put(b, LAYER.flat);
  }
  for (const secret of [false, true]) {
    const b = new KitBatch(kit);
    for (const c of CORRIDORS) for (let x = c.x0; x <= c.x1 && secret === !!c.secret; x++) for (let z = c.z0; z <= c.z1; z++) small(b, x, z, secret ? { 5: 47 } : undefined, secret ? 0.7 : 0.2);
    put(b, LAYER.flat, secret ? garden : scene);
  }

  // ---------- walls
  const skies = [];
  for (const r of [...ROOMS, ...CORRIDORS.map((c, i) => ({ ...c, id: 'passage' + i }))]) {
    const b = new KitBatch(kit);
    const strips = PAINT[r.secret ? 'shrine' : r.id];
    for (const side of cut.sides.filter((s) => s.room === r.id)) {
      const { slot, turn } = side;
      let from = side.from;
      for (const c of WALLS[r.id]?.[side.name] ?? '.') {
        const long = 'AG_'.includes(c) ? 3 : 2;
        const [x, z] = onWall(side, from + long / 2, -0.25);
        if (c === 'a' || c === 'A') {
          for (const end of [from - 0.12, from + long + 0.12]) {
            const [px, pz] = onWall(side, end, -0.25);
            b.add('pillar', px, 0, pz, { scale: [0.8, 1, 0.8], turn, slot, strips });
          }
          side.over = cut.like([side], GONE);
          b.add(c === 'A' ? 'arch_wide' : 'arch', x, 2, z, { turn, slot: side.over, strips });
        } else {
          if (c !== 'x') b.add(PIECE[c], x, 0, z, { turn, scale: [long / 2, 1, 1], slot, strips });
          if (c === 'G') b.add('wall_doorway_door', ...hinge(x, z, turn, kit.pieces.wall_doorway_door.at, long / 2), { turn, scale: [long / 2, 1, 1], slot, strips: { ...strips, 4: 59 } });
          if (c === 'w') {
            skies.push([x, z, turn, slot]);
            const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
            const [px, pz] = onWall(side, from + 1, 0.02);
            glows.shaft(px, 1.18, pz, 0.42, 0.46, side.axis === 'z' ? 'x' : 'z', [dx * 3.4 + (dz ? 0.9 : 0), -1.3, dz * 3.4 + (dx ? 0.9 : 0)], '#8fb0ff', 1.1, slot);
          }
        }
        from += long;
      }
    }
    // a post closes each corner: it stays while one of its two walls does
    if (WALLS[r.id])
      for (const v of ['north', 'south'])
        for (const h of ['west', 'east']) {
          const [z, x] = [cut.side(r.id, v), cut.side(r.id, h)];
          b.add('pillar', x.at - x.inside * 0.25, 0, z.at - z.inside * 0.25, { slot: cut.like([z, x]), strips });
        }
    put(b, LAYER.solid, r.secret ? garden : scene);
  }
  // the night behind the windows
  {
    const g = new THREE.BufferGeometry();
    const P = [];
    const slots = [];
    const v = new THREE.Vector3();
    for (const [x, z, turn, slot] of skies)
      for (const [a, b] of [[-0.65, 0.45], [0.65, 0.45], [0.65, 1.85], [-0.65, 0.45], [0.65, 1.85], [-0.65, 1.85]]) {
        v.set(a, b, -0.1).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
        P.push(x + v.x, v.y, z + v.z);
        slots.push(0, 0, slot, 0);
      }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('pal', new THREE.Uint8BufferAttribute(slots, 4, true));
    const m = new THREE.Mesh(g, solid({ paint: new THREE.Color('#5f8dff').multiplyScalar(1.4), shine: 1, side: THREE.DoubleSide }));
    m.layers.set(LAYER.flat);
    scene.add(m);
  }

  // ---------- torches
  /** On a wall of a room: its flame, its halo, its light and its sparks. */
  function torch(room, wall, along, cold) {
    const y = 0.92;
    const side = cut.side(room, wall);
    const { slot, turn } = side;
    const [wx, wz] = onWall(side, along);
    const [x, z] = onWall(side, along, 0.27);
    const [lx, lz] = onWall(side, along, 0.55);
    fixed.add('torch_mounted', wx, y, wz, { turn, slot });
    const flame = glows.flame(x, y + 0.45, z, 0.32, slot, !!cold);
    const halo = glows.halo(x, y + 0.6, z, 1.8, cold ?? '#ff8a30', 0.34, slot);
    const light = new THREE.PointLight(cold ?? '#ff8a35', 10, 7.5);
    light.position.set(lx, y + 0.65, lz);
    scene.add(light);
    const i = torches.length;
    torches.push({
      room,
      x,
      z,
      pos: new THREE.Vector3(x, y + 0.6, z),
      light,
      power: 10,
      phase: random() * 10,
      slot,
      lit: 1,
      /** The top of the flame, for a finger: it sinks with a wall that is cut away. */
      get top() {
        return 1.7 - drops.value[slot];
      },
      /** The only way to change how strong it burns: 1 as it was made, more for a moment when it catches fire, under 0.3 only embers, 0 out. */
      burn(k) {
        if (k === this.lit) return;
        this.lit = k;
        const fire = Math.max(0, (k - 0.3) / 0.7);
        flame(fire);
        halo(k);
        sparks(i, Math.min(1, fire));
      },
    });
  }
  let sparks = null; // of all the torches: see finish()
  const fixed = new KitBatch(kit);
  for (const [room, list] of Object.entries(TORCHES)) for (const [wall, along, cold] of list) torch(room, wall, along, cold);

  // ---------- the rock it all stands on
  const cover = new KitBatch(kit); // stones where the garden is, as long as nobody knows about it
  for (const [x, z, s] of [[30.6, 3.4, 1.1], [32.8, 9.6, 1.4], [34.2, 5.4, 0.9], [36.4, 8.2, 1.2], [35.6, 2.8, 1.5], [30.4, 10.4, 0.8]]) cover.add('rock' + Math.floor(random() * 4), x, -0.25, z, { turn: random() * 6, scale: [s * 2, s * 1.5, s * 2] });
  const lid = put(cover);
  {
    const [x0, x1, z0, z1, round] = [-3, W + 2, -3, H + 2, 7];
    // how far outside the island a point is (negative = inside)
    const outside = (x, z) => {
      const dx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + round;
      const dz = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + round;
      return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - round + Math.sin(x * 0.9) * 0.5 + Math.cos(z * 1.1 + x * 0.3) * 0.5;
    };
    const chunks = new Map();
    const chunk = (x, z) => {
      const key = Math.floor(x / 15) + ',' + Math.floor(z / 15);
      if (!chunks.has(key)) chunks.set(key, new KitBatch(kit));
      return chunks.get(key);
    };
    const covered = (x, z) => [0, 1].every((i) => [0, 1].every((j) => closed[z + j]?.[x + i] === FLOOR));
    for (let x = x0 - 1; x <= x1; x += 2)
      for (let z = z0 - 1; z <= z1; z += 2) {
        const far = outside(x + 0.5, z + 0.5);
        if (far > 0.6 || covered(x, z)) continue;
        const turn = Math.floor(random() * 4) * QUARTER;
        chunk(x, z).add(random() < 0.25 ? 'floor_dirt_large_rocky' : 'floor_dirt_large', x + 0.5, -0.09, z + 0.5, { turn, strips: { 0: 26, 1: 26, 2: 26, 5: 26, 7: 26, 3: 27, 4: 26, 9: 26, 10: 26 } });
        const s = far > -1.6 ? 0.9 + random() * 1.5 : random() < 0.2 ? 0.25 + random() * 0.45 : 0;
        const free = [-1, 0, 1, 2].every((i) => [-1, 0, 1, 2].every((j) => !grid.cells[z + j]?.[x + i])) || s < 0.8;
        if (s && free && !grid.cells[z]?.[x] && !grid.cells[z + 1]?.[x + 1]) chunk(x, z).add('rock' + Math.floor(random() * 4), x + random(), -0.25, z + random(), { turn: random() * 6, scale: [s * 2, s * (1 + random()), s * 2], strips: {} });
      }
    for (const b of chunks.values()) put(b);
  }

  const places = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (closed[z][x] === FLOOR) places.push([x, z]);

  return {
    torches,
    glows,
    cut,
    put,
    garden,
    /** The wall in front of the garden has fallen. */
    reveal() {
      garden.visible = true;
      lid.visible = false;
    },
    /** Call after the rooms have added their things. */
    finish() {
      put(fixed);
      glows.build(scene);
      sparks = motes(scene, places, torches.map((t) => ({ ...t.pos, slot: t.slot })), random);
    },
    update(t) {
      for (const c of torches) c.light.intensity = c.power * c.lit * (0.87 + 0.13 * (Math.sin(t * 11 + c.phase) * 0.5 + Math.sin(t * 23 + c.phase * 2) * 0.3 + Math.sin(t * 5.3 + c.phase) * 0.2));
    },
  };
}

function hinge(x, z, turn, [hx, hy, hz], wide) {
  const v = new THREE.Vector3(hx * wide, hy, hz).multiplyScalar(0.5).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
  return [x + v.x, v.y, z + v.z];
}
