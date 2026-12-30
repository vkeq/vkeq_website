import * as THREE from 'three';
import { KitBatch, block, madeOf } from '../kit.js';
import { onWall } from '../cutaway.js';
import { t as T } from '../i18n.js';
import { sfx } from '../audio.js';
import { rng } from '../textures.js';
import { LAYER } from '../render.js';
import { clump, tube, turned } from '../shapes.js';
import { VoxBatch } from '../voxel.js';
import { boxesOf } from '../player.js';
import { BLADES } from '../forging.js';

// The forge: x 2..9, z 2..11, behind a wall of the treasury that sinks. Fire in the north, the anvil in the middle, the four
// blades one can make on the wall beside the fire. What happens at the anvil is in quests/blade.js.

const [IRON, WOOD, EMBER, STEEL, SILVER, OAK, SOOT, BRICK, COPPER, WATER] = [3, 7, 53, 55, 56, 59, 64, 65, 66, 67];
const FIRE = { x: 4.95, z: 2.3 };
export const ANVIL = { x: 5.6, z: 6.4, top: 0.9 };
export const TROUGH = { x: 8, z: 4.35 };
const BREATH = 3.6; // seconds from one push of the bellows to the next

/** How full the bellows are at the second t, 0 to 1, and how hard they blow. */
const breathing = (t) => {
  const k = (t / BREATH) % 1;
  const s = k < 0.26 ? 1 - k / 0.26 : (k - 0.3) / 0.7;
  const full = Math.max(0, s) ** 2 * (3 - 2 * Math.max(0, s));
  return [full, k < 0.4 ? Math.sin((k / 0.4) * Math.PI) : 0];
};

export function buildForge(ctx) {
  const { world, kit, glows } = ctx;
  const { cut } = world;
  const random = rng(17);
  const between = (a, b) => a + (b - a) * random();
  makePieces(kit.kit.pieces, random, between);
  const [north, south, west, east] = ['north', 'south', 'west', 'east'].map((w) => cut.side('forge', w));
  /** Hangs a piece on a wall, `along` it, at height y, `out` of it. */
  const on = (side, name, along, y = 0, out = 0, more = {}) => {
    const [x, z] = onWall(side, along, out);
    kit.add(name, x, y, z, { ...more, turn: side.turn + (more.turn ?? 0), slot: side.slot });
  };
  hiding(ctx);

  // ---------- the furnace, with its hood and chimney
  const deep = cut.like([north], 3.1);
  kit.add('furnace', FIRE.x, 0, FIRE.z, { slot: deep });
  kit.add('hood', FIRE.x, 1.42, FIRE.z - 0.05, { scale: [1, 1, 0.66], slot: deep });
  kit.add('chimney', FIRE.x, 2.3, FIRE.z - 0.3, { slot: deep });
  kit.add('soot', FIRE.x, 0, north.at + 0.015, { slot: north.slot });
  kit.add('scorch', FIRE.x, 0.012, FIRE.z + 1.5);
  kit.add('coal_crumbs', FIRE.x, 0, FIRE.z + 1.1);
  ctx.solid(FIRE.x, FIRE.z, 1.38, 0.86);
  const bed = [[-0.36, 0.05, 0.3], [-0.14, -0.12, 0.42], [0.06, 0.1, 0.36], [0.2, -0.14, 0.46], [0.38, 0.06, 0.32]].map(([dx, dz, size]) => glows.flame(FIRE.x + dx, 0.72, FIRE.z + 0.34 + dz, size, deep));
  const coals = glows.halo(FIRE.x, 0.8, FIRE.z + 0.72, 1.5, '#ff7a24', 0.62, deep);
  const warm = glows.halo(FIRE.x, 0.95, FIRE.z + 0.95, 3.6, '#ff5a14', 0.26, deep);
  glows.sparks(FIRE.x, 3.8, FIRE.z - 0.3, 0.26, 2, 16, '#ff9a34'); // over the chimney
  world.glows.sparks(FIRE.x, 0.4, FIRE.z - 0.3, 0.3, 2.4, 14, '#ff9a34'); // and between the rocks of before: whoever looks over the wall of the treasury sees that something burns there
  glows.halo(FIRE.x, 3.85, FIRE.z - 0.3, 1.3, '#ff6a1c', 0.36, deep);

  // ---------- the bellows push by themselves
  const [bx, bz] = [2.95, 2.75];
  kit.add('bellows_foot', bx, 0, bz);
  const bag = world.put(new KitBatch(kit.kit).add('bellows', 0, 0, 0), LAYER.mover, ctx.parent, glows);
  bag.position.set(bx, 0.62, bz);
  ctx.solid(bx - 0.05, bz, 0.72, 0.44);

  // ---------- the anvil on its trunk
  kit.add('anvil_ring', ANVIL.x, 0, ANVIL.z);
  kit.add('anvil_trunk', ANVIL.x, 0, ANVIL.z);
  kit.add('anvil', ANVIL.x, 0.48, ANVIL.z);
  kit.add('tongs', ANVIL.x + 0.5, 0.42, ANVIL.z + 0.16, { lean: [0, 0.16], turn: 0.5 });
  ctx.solid(ANVIL.x, ANVIL.z, 0.4, 0.36);

  // ---------- the fire goes on under the floor: embers behind two gratings, they breathe with the bellows
  const under = [[5.6, 8.75, 0], [3.05, 6.95, 1]].flatMap(([x, z, turn]) => {
    kit.add('fire_grate', x, 0, z, { turn: (turn * Math.PI) / 2 });
    return [-0.75, 0, 0.75].map((d) => glows.halo(x + (turn ? 0 : d), 0.12, z + (turn ? d : 0), 1.5, '#ff5a14', 0.3));
  });

  // ---------- the trough
  kit.add('trough', TROUGH.x, 0, TROUGH.z);
  ctx.solid(TROUGH.x, TROUGH.z, 0.82, 0.38);

  // ---------- the four blades on the wall, each in its own light, and a fifth that is on the anvil while one works
  const batch = new VoxBatch(7, { glow: true });
  const pattern = [...BLADES, 'silver'].map(boxesOf);
  const EACH = pattern[0].length;
  pattern.forEach((boxes, k) => {
    batch.slot = k < 4 ? north.slot : 0;
    for (const [, x, y, z, w, h, d, colour, tilt] of boxes) batch.add(x, y, z, w, h, d, colour, 0, 0, tilt);
  });
  const blades = batch.build(ctx.parent);
  const own = Array.from({ length: EACH * 5 }, (_, i) => (blades.getMatrixAt(i, new THREE.Matrix4()), blades.instanceMatrix.array.slice(i * 16, i * 16 + 16)));
  const m = new THREE.Matrix4();
  /** Puts blade k in its place in the room. */
  const lay = (k, place) => {
    for (let i = k * EACH; i < k * EACH + EACH; i++) blades.setMatrixAt(i, m.fromArray(own[i]).premultiply(place));
    blades.instanceMatrix.needsUpdate = true;
  };
  const flat = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)); // lying, the handle to the east, the edge up
  const LIGHTS = { silver: '#9fb8ff', red: '#ff4a18', white: '#bcd4ff', green: '#1ee6a4' };
  const shine = BLADES.map((look, i) => {
    const [along, y] = [7.2 + (i % 2) * 1.5, i < 2 ? 1.52 : 0.98];
    on(north, 'plaque', along, y);
    lay(i, new THREE.Matrix4().makeTranslation(along + 0.2, y - 0.02, north.at + 0.17).multiply(flat).scale(new THREE.Vector3(0.62, 0.62, 0.62)));
    const lights = [-0.34, 0, 0.34].map((dx) => glows.halo(along + dx, y + 0.08, north.at + 0.36, 0.78, LIGHTS[look], look === 'silver' ? 0.26 : 0.36, north.slot));
    return (k) => lights.forEach((set) => set(k)); // three halos make a light as long as the blade
  });
  lay(4, m.makeTranslation(ANVIL.x, 0, ANVIL.z).scale(new THREE.Vector3(1e-3, 1e-3, 1e-3)).clone());

  // ---------- the west side: a bench, tools, chains
  on(west, 'forge_bench', 5.6);
  ctx.solid(west.at + 0.44, 5.6, 0.44, 0.98);
  kit.add('candle_triple', west.at + 0.3, 0.6, 4.9, { slot: west.slot, turn: 1 });
  glows.halo(west.at + 0.34, 0.95, 4.9, 1.2, '#ff9238', 0.22, west.slot);
  for (const [z, turn, metal] of [[5.55, 0.1, SILVER], [5.7, -0.05, COPPER], [5.5, 0.02, STEEL]]) kit.add('ingot', west.at + 0.36, 0.6 + (turn > 0.05 ? 0.1 : 0), z, { turn: Math.PI / 2 + turn, strips: { [STEEL]: metal } });
  kit.add('hammer', west.at + 0.5, 0.63, 6.2, { turn: 0.7 });
  on(west, 'tool_board', 5.6, 1.4);
  on(west, 'hoist', 3.1, 1.72);

  // the grindstone
  kit.add('grindstone', 2.75, 0, 8.4, { turn: 0.35 });
  ctx.solid(2.75, 8.4, 0.5, 0.42);

  // ---------- coal in the corner, with a shovel
  kit.add('coalheap', 2.55, 0, 10.55);
  kit.add('shovel', 3.05, 0.34, 10.3, { lean: [-0.35, 0.3], turn: 0.6 });
  ctx.solid(2.5, 10.6, 0.86, 0.76);
  kit.add('coalheap', 7.0, 0, 2.05, { scale: 0.62, turn: 2, slot: deep });
  kit.add('coal_bucket', 7.65, 0, 2.5);
  ctx.solid(7.15, 2.1, 0.66, 0.5);

  // ---------- steel that waits, and blades nobody has come for
  for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - (l >> 1); i++) kit.add('ingot', 8.4 + (l % 2 ? (i - 1) * 0.2 : 0), 0.02 + l * 0.1, 10.4 + (l % 2 ? 0 : (i - 1) * 0.2), { turn: l % 2 ? Math.PI / 2 : 0, scale: 1.25, strips: { [STEEL]: [STEEL, SILVER, COPPER][l] } });
  ctx.solid(8.4, 10.4, 0.36);
  kit.add('barrel_large', 9.0, 0, 9.25, { turn: 0.5, scale: 0.92 });
  for (const [dx, dz, a] of [[-0.12, 0.05, 0.2], [0.1, 0.12, -0.18], [0.04, -0.14, 0.1]]) kit.add('hilt', 9.0 + dx, 0.86, 9.25 + dz, { lean: [a, -a * 0.8], turn: a * 9 });
  ctx.solid(9.0, 9.25, 0.42);
  kit.add('crates_stacked', 6.3, 0, 11.0, { turn: 0.06, scale: 0.86 });
  ctx.solid(6.3, 11.0, 0.46, 0.46);
  on(east, 'hoist', 3.2, 1.72);
  on(south, 'tool_board', 3.9, 1.35);
  on(south, 'blade_rack', 7.6, 0, 0.05);
  ctx.solid(7.6, south.at - 0.28, 0.82, 0.28);
  kit.add('candle_triple', 6.3, 0.92, 10.95, { turn: 2 });
  glows.halo(6.3, 1.28, 10.9, 1.3, '#ff9238', 0.22);

  // ---------- a lamp with a blue flame on each side of the passage, the only cold light
  for (const [x, z, s] of [[11, 5.62, 1], [11, 7.38, -1]]) {
    const { slot } = cut.side('passage5', s > 0 ? 'north' : 'south');
    kit.add('cold_lamp', x, 1.1, z, { turn: s > 0 ? 0 : Math.PI, slot });
    glows.flame(x, 1.24, z + s * 0.12, 0.2, slot, true);
    glows.halo(x, 1.34, z + s * 0.14, 1.4, '#4a78ff', 0.42, slot);
  }
  ctx.lamp('#5a86ff', 6, 5, 10.8, 1.5, 6.5);

  // ---------- the fire, the room lives by it
  let forced = 0; // somebody pushes the bellows on purpose: the fire flares up
  let glow = 0; // of the steel on the anvil
  const lamp = ctx.lamp('#ff8a3e', 46, 13, FIRE.x + 0.1, 2.3, FIRE.z + 2.1, (t) => 0.72 + 0.05 * Math.sin(t * 9) + 0.04 * Math.sin(t * 14.7) + 0.19 * Math.max(breathing(t)[1], forced));
  const near = ctx.lamp('#ffb060', 14, 4.5, ANVIL.x, 1.75, ANVIL.z + 0.55, () => 0.08 + 0.92 * glow);
  lamp.userData.peak = 46;
  let was = 1;
  ctx.updaters.push((t, dt, now) => {
    if (!world.hidden.forge.visible || now.x > 17 || now.z > 13) return; // out of sight
    forced = Math.max(0, forced - dt * 0.9);
    const [full, push] = breathing(t);
    const blow = Math.max(push, forced);
    bag.scale.y = 0.34 + 0.66 * full;
    bed.forEach((set, i) => set(0.82 + 0.1 * Math.sin(t * (5 + i) + i * 2) + 0.42 * blow));
    coals(0.7 + 0.1 * Math.sin(t * 2.3) + 0.5 * blow);
    warm(0.8 + 0.5 * blow);
    under.forEach((set, i) => set(0.7 + 0.12 * Math.sin(t * 1.7 + i * 2.1) + 0.6 * blow));
    if (blow > 0.5 && was <= 0.5) ctx.actions.bursts.sparks(FIRE.x, 0.85, FIRE.z + 0.95, ['#fff0b0', '#ffa030', '#ff5a14'], 9, { force: 0.45, up: 0.55, spread: 0.3, long: 0.9 });
    was = blow;
  });

  const anvil = { id: 'anvil', ...ANVIL, radius: 1.75, stand: { x: ANVIL.x + 1.1, z: ANVIL.z + 0.1 }, prompt: () => T('prompts.anvil'), hitBox: [ANVIL.x, 0.6, ANVIL.z, 1.5, 1.2, 1.1], sound: 'anvil', action() {} };
  ctx.item(anvil);
  return {
    anvil,
    /** The blade on the anvil: put(place), paint(i, colour) of its box i, and which boxes are its blade, from the guard to the tip in three parts. */
    work: {
      parts: pattern[4].map(([sharp, , y]) => (sharp ? Math.min(2, Math.floor(-y / 0.4734)) : -1)),
      put: (place) => lay(4, place),
      paint(i, colour) {
        blades.setColorAt(EACH * 4 + i, colour);
        blades.instanceColor.needsUpdate = true;
      },
    },
    /** How much of its light the blade k on the wall has: 1 as always. */
    shine: (k, much) => shine[k](much),
    flare: () => (forced = 1),
    /** The light of the steel on the anvil, 0 to 1, and its colour. */
    light(much, colour) {
      glow = much;
      if (colour) near.color.set(colour);
    },
  };
}

/** The wall of the treasury in front of the passage: down it goes, slow and heavy, when the way is open. */
function hiding({ scene, world, kit, grid, actions, quests, updaters }) {
  const side = world.cut.side('treasury', 'west');
  const [x, z] = onWall(side, 6.5, -0.25);
  const wall = new THREE.Group();
  world.put(new KitBatch(kit.kit).add('wall', x, 0, z, { turn: side.turn, slot: side.slot, strips: { 0: 30, 1: 31 } }), undefined, wall);
  scene.add(wall);
  let down = quests.has('statues') ? 1 : 0; // how much of it is under the floor
  let puff = 0;
  let stop;
  wall.visible = !down;
  updaters.push((t, dt) => {
    if (down === 1 || !world.hidden.forge.visible) return;
    if (!down) {
      sfx.sink({ x, z });
      stop = grid.addCollider(x, z, 0.4, 1); // nobody walks through it while it goes down
    }
    down = Math.min(1, down + dt / 1.9);
    wall.position.set(Math.sin(t * 80) * 0.012, -2.05 * down * (0.4 + 0.6 * down), 0);
    actions.feel(dt * 2.4 + (down < 0.05 ? 0.12 : 0)); // as much as goes away: a low tremble as long as it moves
    if ((puff -= dt) < 0) {
      puff = 0.12;
      for (const k of [-0.7, 0, 0.7]) actions.bursts.dust(x + 0.35, 0.12, z + k, '#a08a9c', 1, { size: 0.5, spread: 0.3, force: 0.9, up: 0.5, long: 1.2 });
    }
    if (down < 1) return;
    wall.visible = false;
    grid.removeCollider(stop);
    actions.recast();
  });
}

// ------------------------------------------------ pieces KayKit does not have. `block` is in tiles; `turned`, `tube` and `clump` in half tiles
function makePieces(pieces, random, between) {
  /** Rows of stones between x0 and x1, from y0 up, on a face that looks south at z. `black(x, y)`: how likely a stone is black with smoke. */
  const stones = (x0, x1, y0, rows, z, deep, strip, black = () => 0, h = 0.2) => {
    const faces = [];
    for (let r = 0; r < rows; r++)
      for (let x = x0, first = true; x < x1 - 1e-3; first = false) {
        let w = first && r % 2 ? between(0.14, 0.22) : between(0.26, 0.42);
        if (x1 - x - w < 0.14) w = x1 - x;
        const [cx, y] = [x + w / 2, y0 + (r + 0.5) * h];
        faces.push(...block([cx, y, z - deep / 2 + between(-0.02, 0.02)], [w - 0.012, h - 0.012, deep], random() < black(cx, y) ? SOOT : strip, { edge: 0.028, shade: between(60, 175) }));
        x += w;
      }
    return faces;
  };
  /** A flat shape as thick as y1 - y0. points: [x, z], counterclockwise seen from above. */
  const slab = (points, y0, y1, strip, shade = 110) => [
    { points: points.map(([x, z]) => [x * 2, y1 * 2, z * 2]), strip, shade: shade - 55 },
    ...points.map(([x, z], i) => {
      const [u, v] = points[(i + 1) % points.length];
      return { points: [[x * 2, y0 * 2, z * 2], [u * 2, y0 * 2, v * 2], [u * 2, y1 * 2, v * 2], [x * 2, y1 * 2, z * 2]], strip, shade: shade + (v < z ? 30 : 0) };
    }),
  ];

  // the furnace: its middle on the floor, its mouth to the south (+z)
  {
    const f = 0.8; // where its face is
    const faces = [
      ...stones(-1.3, 1.3, 0, 3, f, 1.6, BRICK),
      ...[-1.3, 0.56].flatMap((x) => stones(x, x + 0.74, 0.6, 4, f, 1.6, BRICK, (cx, y) => (y - 0.5) * 1.5 - Math.abs(cx) * 0.6)),
      ...block([0, 1.38, 0], [2.6, 0.1, 1.62], STEEL, { edge: 0.03, shade: 120 }),
      ...block([0, 0.6, f + 0.02], [1.36, 0.07, 0.3], STEEL, { edge: 0.02, shade: 90 }),
      ...block([0, 0.95, -0.35], [1.2, 0.9, 0.1], EMBER, { edge: 0, shade: 235 }), // the back, red with heat
      ...block([0, 0.6, 0.1], [1.12, 0.04, 0.9], EMBER, { edge: 0, shade: 190 }),
    ];
    // the arch over the mouth
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI;
      faces.push(...block([Math.cos(a) * 0.62, 0.78 + Math.sin(a) * 0.46, f - 0.18], [0.22, 0.27, 0.42], i === 2 || i === 4 ? SOOT : BRICK, { edge: 0.03, shade: 60 + (i % 2) * 40, roll: a - Math.PI / 2 }));
    }
    for (const s of [-1, 1]) for (const y of [0.3, 1.0]) faces.push(...block([s * 1.18, y, f + 0.02], [0.1, 0.42, 0.05], STEEL, { edge: 0.015, shade: 70 }));
    // the coals: a heap that is bright below
    for (let i = 0; i < 44; i++) {
      const [x, z] = [between(-0.5, 0.5), between(-0.22, 0.62)];
      const y = 0.64 + 0.17 * (1 - (x / 0.6) ** 2) * between(0.5, 1);
      faces.push(...block([x, y, z], [between(0.09, 0.17), between(0.07, 0.12), between(0.09, 0.15)], i % 3 ? EMBER : SOOT, { edge: 0.025, shade: between(40, 190), turn: random() * 3, lean: random(), roll: random() }));
    }
    // a bar that waits in the coals: its end is as bright as they are
    for (const [i, strip] of [EMBER, EMBER, STEEL, STEEL, STEEL].entries()) faces.push(...block([0.2 + i * 0.022, 0.72 + i * 0.012, 0.42 + i * 0.155], [0.06, 0.05, 0.158], strip, { edge: 0.01, shade: 30 + i * 25, turn: 0.14 }));
    pieces.furnace ??= madeOf(faces);
  }
  pieces.hood ??= turned([[3.5, 0, COPPER], [3.56, 0.03, COPPER], [3.56, 0.2, COPPER], [3.36, 0.24, STEEL], [2.5, 0.86, STEEL], [2.58, 0.88, COPPER], [2.58, 0.98, COPPER], [2.46, 1, STEEL], [1.46, 1.76, STEEL], [1.56, 1.78, COPPER], [1.56, 1.9, COPPER], [1.4, 1.92, STEEL]], 4);
  {
    const faces = [];
    for (let r = 0; r < 7; r++)
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + (r % 2 ? 0.02 : 0);
        faces.push(...block([Math.sin(a) * 0.24, (r + 0.5) * 0.2, Math.cos(a) * 0.24], [between(0.56, 0.62), 0.19, 0.24], random() < r * 0.13 ? SOOT : BRICK, { edge: 0.03, shade: between(80, 120) + r * 14, turn: a }));
      }
    faces.push(...block([0, 1.45, 0], [0.86, 0.12, 0.86], STEEL, { edge: 0.03 }), ...block([0, 1.5, 0], [0.4, 0.06, 0.4], EMBER, { edge: 0, shade: 150 }));
    pieces.chimney ??= madeOf(faces);
  }
  // smoke has painted the wall and the floor around it
  const stain = (list, place, strip, shade) => madeOf([{ points: list.map(place), strip, shade }]);
  pieces.soot ??= stain([[-1.5, 0.9], [-1.32, 0.86], [1.32, 0.8], [1.62, 1.0], [1.44, 1.3], [1.6, 1.62], [1.2, 1.98], [-1.05, 1.98], [-1.52, 1.7], [-1.34, 1.34]], ([x, y]) => [x * 2, y * 2, 0], SOOT, 215);
  const crumbs = [];
  for (let i = 0; i < 26; i++) crumbs.push(...block([between(-1.4, 1.5), 0.025, between(-0.55, 1.5)], [between(0.04, 0.11), between(0.03, 0.07), between(0.04, 0.1)], SOOT, { edge: 0.012, shade: between(40, 150), turn: random() * 3 }));
  pieces.coal_crumbs ??= madeOf(crumbs);
  pieces.scorch ??= stain([[-1.0, -0.66], [-1.24, -0.2], [-0.8, 0.16], [-0.5, 0.52], [0.1, 0.4], [0.62, 0.6], [0.94, 0.1], [1.2, -0.3], [1.0, -0.66]].reverse(), ([x, z]) => [x * 2, 0, -z * -2], SOOT, 200);

  // the bellows seen from above: a pear, the nozzle to the east
  {
    const pear = [[0.72, 0.07], [0.72, -0.07], [0.4, -0.18], [-0.1, -0.38], [-0.52, -0.4], [-0.74, -0.2], [-0.74, 0.2], [-0.52, 0.4], [-0.1, 0.38], [0.4, 0.18]];
    const grown = (k) => pear.map(([x, z]) => [x * k, z * k]);
    pieces.bellows_foot ??= madeOf([
      ...slab(grown(1.04), 0.54, 0.62, OAK, 90),
      ...[[-0.5, -0.24], [-0.5, 0.24], [0.3, -0.12], [0.3, 0.12]].flatMap(([x, z]) => block([x, 0.27, z], [0.1, 0.54, 0.1], OAK, { edge: 0.02 })),
      ...block([-0.5, 0.2, 0], [0.07, 0.07, 0.5], OAK),
      ...tube([[1.36, 1.34, 0], [1.7, 1.38, 0], [2.0, 1.4, 0]], [0.13, 0.1, 0.09], STEEL, 7),
    ]);
    pieces.bellows ??= madeOf([
      ...[0, 1, 2].flatMap((i) => [...slab(grown(0.93), i * 0.13, i * 0.13 + 0.065, 35, 150), ...slab(grown(1.0), i * 0.13 + 0.065, i * 0.13 + 0.13, 35, 90)]),
      ...slab(grown(1.05), 0.39, 0.47, OAK, 70),
      ...block([-0.82, 0.43, 0], [0.24, 0.06, 0.08], STEEL),
      ...[[-0.58, -0.28], [-0.58, 0.28], [-0.1, -0.3], [-0.1, 0.3], [0.36, 0]].flatMap(([x, z]) => block([x, 0.48, z], [0.07, 0.04, 0.07], 54, { edge: 0.015 })),
      ...block([-0.2, 0.485, 0], [0.7, 0.035, 0.09], STEEL, { edge: 0.01, shade: 80 }),
    ]);
  }

  pieces.anvil_ring ??= turned([[1.74, 0, STEEL], [1.74, 0.07, STEEL], [1.6, 0.09, STEEL], [1.56, 0.04, SOOT], [0, 0.04, SOOT]], 18);
  pieces.anvil_trunk ??= turned([[0.98, 0, OAK], [0.86, 0.12, OAK], [0.8, 0.26, STEEL], [0.83, 0.28, STEEL], [0.83, 0.42, STEEL], [0.78, 0.44, OAK], [0.76, 0.72, OAK], [0.79, 0.74, STEEL], [0.79, 0.86, STEEL], [0.76, 0.88, OAK], [0.74, 0.96, OAK], [0.5, 0.97, OAK], [0.24, 0.98, OAK]], 11);
  pieces.anvil ??= madeOf([
    ...block([0, 0.045, 0], [0.62, 0.09, 0.4], STEEL, { edge: 0.03, shade: 120 }),
    ...block([0, 0.12, 0], [0.42, 0.08, 0.28], STEEL, { edge: 0.03, shade: 140 }),
    ...block([0, 0.2, 0], [0.3, 0.12, 0.19], STEEL, { edge: 0.03, shade: 150 }),
    ...block([0.04, 0.32, 0], [0.74, 0.16, 0.27], STEEL, { edge: 0.035, shade: 110 }),
    ...block([0.04, 0.405, 0], [0.76, 0.035, 0.28], STEEL, { edge: 0.014, shade: 80 }), // worn bright by the hammer
    ...tube([[-0.6, 0.66, 0], [-1.0, 0.7, 0], [-1.36, 0.78, 0]], [0.25, 0.17, 0.05], STEEL, 8).map((f) => ({ ...f, shade: 230 - 230 * f.points[0][1] })), // the horn: light above, dark below
  ]);
  // tongs and hammers lie or hang
  pieces.tongs ??= madeOf([-1, 1].flatMap((s) => [...block([0.05 * s, 0.1, 0], [0.028, 0.56, 0.028], IRON, { edge: 0.008, shade: 50, roll: 0.09 * s }), ...block([-0.05 * s, 0.42, 0], [0.034, 0.14, 0.04], IRON, { edge: 0.008, shade: 40, roll: 0.3 * s })]));
  pieces.hammer ??= madeOf([...block([0, 0, 0], [0.5, 0.045, 0.055], OAK, { edge: 0.012, shade: 50 }), ...block([0.24, 0.01, 0], [0.12, 0.11, 0.26], STEEL, { edge: 0.025, shade: 90 })]);

  // the trough: four walls of stone, and water as dark as a night
  pieces.trough ??= madeOf([
    ...[-1, 1].flatMap((s) => [
      ...stones(-0.82, 0.82, 0, 2, s * 0.31 + 0.08, 0.16, 58, () => 0.12, 0.27),
      ...[0, 1].flatMap((r) => block([s * 0.75, 0.135 + r * 0.27, 0], [0.15, 0.26, 0.5], 58, { edge: 0.035, shade: 90 + r * 20 })),
    ]),
    ...[-1, 1].flatMap((s) => block([s * 0.45, 0.27, 0], [0.08, 0.57, 0.82], COPPER, { edge: 0.02, shade: 130 })),
    { points: [[-1.4, 0.86, 0.5], [1.4, 0.86, 0.5], [1.4, 0.86, -0.5], [-1.4, 0.86, -0.5]], strip: WATER, shade: 190 },
    ...[[-0.8, 0.2, 0.5], [0.3, -0.22, 0.62], [0.9, 0.16, 0.34], [-0.2, 0.05, 0.4]].map(([x, z, w]) => ({ points: [[x - w / 2, 0.865, z + 0.03], [x + w / 2, 0.865, z + 0.03], [x + w / 2, 0.865, z - 0.03], [x - w / 2, 0.865, z - 0.03]], strip: WATER, shade: 30 })),
  ]);

  // where a blade rests: a dark board with an iron rim and two pegs
  pieces.plaque ??= madeOf([
    ...block([0, 0, 0.03], [1.4, 0.4, 0.06], WOOD, { edge: 0.015, shade: 215 }),
    ...[-1, 1].flatMap((s) => [...block([0, s * 0.2, 0.045], [1.44, 0.045, 0.09], STEEL, { edge: 0.012, shade: 70 }), ...block([s * 0.7, 0, 0.045], [0.045, 0.44, 0.09], STEEL, { edge: 0.012, shade: 70 }), ...block([s * 0.36, -0.07, 0.11], [0.06, 0.07, 0.16], OAK, { edge: 0.015, shade: 60 }), ...block([s * 0.36, 0, 0.19], [0.06, 0.15, 0.04], OAK, { edge: 0.012, shade: 50 })]),
  ]);

  pieces.forge_bench ??= madeOf([
    ...block([0, 0.55, 0.42], [1.92, 0.1, 0.76], OAK, { edge: 0.025, shade: 80 }),
    ...[-1, 1].flatMap((s) => [0.14, 0.7].flatMap((z) => block([s * 0.82, 0.25, z], [0.14, 0.5, 0.14], OAK, { edge: 0.02, shade: 130 }))),
    ...block([0, 0.18, 0.42], [1.6, 0.05, 0.56], OAK, { edge: 0.015, shade: 140 }),
    ...block([0.5, 0.27, 0.42], [0.4, 0.14, 0.3], STEEL, { edge: 0.03 }),
    ...block([-0.4, 0.29, 0.44], [0.5, 0.18, 0.36], 35, { edge: 0.04, shade: 130 }),
    // a vice at its corner
    ...block([-0.78, 0.66, 0.7], [0.2, 0.14, 0.2], STEEL, { edge: 0.03 }),
    ...block([-0.78, 0.7, 0.88], [0.22, 0.2, 0.08], STEEL, { edge: 0.025 }),
    ...tube([[-1.56, 1.24, 1.8], [-1.56, 1.24, 2.1]], [0.05, 0.05], SILVER, 6),
  ]);
  pieces.ingot ??= madeOf(block([0, 0.05, 0], [0.5, 0.095, 0.15], STEEL, { edge: 0.03, shade: 120 }));
  // a grating in the floor over embers
  {
    const faces = [{ points: [[-2.3, 0.02, 0.5], [2.3, 0.02, 0.5], [2.3, 0.02, -0.5], [-2.3, 0.02, -0.5]], strip: SOOT, shade: 230 }];
    for (let i = 0; i < 46; i++) faces.push(...block([between(-1.08, 1.08), 0.008, between(-0.2, 0.2)], [between(0.07, 0.15), 0.03, between(0.06, 0.13)], i % 4 ? EMBER : SOOT, { edge: 0, shade: between(120, 235), turn: random() * 3 }));
    for (const s of [-1, 1]) faces.push(...block([0, 0.03, s * 0.28], [2.44, 0.07, 0.08], STEEL, { edge: 0.02, shade: 120 }), ...block([s * 1.18, 0.03, 0], [0.08, 0.07, 0.5], STEEL, { edge: 0.02, shade: 120 }));
    for (let i = 0; i < 11; i++) faces.push(...block([-1 + i * 0.2, 0.038, 0], [0.05, 0.05, 0.5], STEEL, { edge: 0, shade: 110 }));
    pieces.fire_grate ??= madeOf(faces);
  }

  // blades that nobody has finished lean on a rail
  {
    const faces = [...[-1, 1].flatMap((s) => [...block([s * 0.72, 0.5, 0.16], [0.09, 1, 0.09], OAK, { edge: 0.02, shade: 110 }), ...block([s * 0.72, 0.04, 0.24], [0.12, 0.08, 0.46], OAK, { edge: 0.02, shade: 120 })]), ...block([0, 0.92, 0.16], [1.6, 0.08, 0.1], OAK, { edge: 0.02, shade: 80 }), ...block([0, 0.1, 0.36], [1.46, 0.08, 0.1], OAK, { edge: 0.02, shade: 100 })];
    for (const [x, long, strip] of [[-0.5, 1.22, STEEL], [-0.25, 1.36, SILVER], [0, 1.12, STEEL], [0.25, 1.4, SILVER], [0.5, 1.2, STEEL]]) {
      // [left, edge, right] at each height: a ridge in the middle, light on one side and dark on the other, curved like a katana
      const rows = Array.from({ length: 9 }, (_, i) => {
        const k = i / 8;
        const [cx, y, z, half] = [x - Math.sin(k * 3.1) * 0.07, 0.13 + k * long, 0.36 - k * long * 0.16, i === 8 ? 0.004 : i ? 0.052 : 0.028];
        return [[cx - half, y, z], [cx, y, z + 0.022], [cx + half, y + (i === 8 ? 0.05 : 0), z]].map((p) => p.map((v) => v * 2));
      });
      for (let i = 0; i < 8; i++) for (const j of [0, 1]) faces.push({ points: [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], strip, shade: j ? 120 : 30 });
    }
    pieces.blade_rack ??= madeOf(faces);
  }

  // a board of tools: hammers, tongs, files and a saw, dark on pale wood
  {
    const faces = [...block([0, 0, 0.03], [2.1, 0.74, 0.05], OAK, { edge: 0.015, shade: 90 }), ...[-1, 1].flatMap((s) => block([0, s * 0.36, 0.05], [2.16, 0.05, 0.08], WOOD, { edge: 0.012, shade: 150 }))];
    const hammer = (x, s) => faces.push(...block([x, -0.04, 0.09], [0.05 * s, 0.44 * s, 0.05], 38, { edge: 0.01, shade: 80 }), ...block([x, 0.17 * s, 0.1], [0.24 * s, 0.11 * s, 0.1 * s], STEEL, { edge: 0.025, shade: 60 }));
    hammer(-0.84, 1.05);
    hammer(-0.52, 0.85);
    hammer(0.88, 1.15);
    for (const s of [-1, 1]) faces.push(...block([-0.16 + s * 0.055, -0.08, 0.085], [0.034, 0.46, 0.034], STEEL, { edge: 0.008, shade: 50, roll: s * 0.14 }), ...block([-0.16 - s * 0.05, 0.2, 0.085], [0.04, 0.14, 0.04], STEEL, { edge: 0.008, shade: 40, roll: s * 0.4 }));
    [0.12, 0.26, 0.4].forEach((x, i) => faces.push(...block([x, 0.06, 0.08], [0.045, 0.3 - i * 0.04, 0.03], SILVER, { edge: 0.008, shade: 70 }), ...block([x, -0.16, 0.08], [0.06, 0.14, 0.05], 35, { edge: 0.012, shade: 90 })));
    faces.push(...block([0.62, 0.02, 0.08], [0.05, 0.5, 0.05], 38, { edge: 0.01 }), ...block([0.62, 0.24, 0.08], [0.2, 0.05, 0.05], STEEL, { edge: 0.01, shade: 60 }));
    pieces.tool_board ??= madeOf(faces);
  }

  // a beam on two brackets, with chains and hooks
  {
    const faces = [...block([0, 0, 0.42], [2.2, 0.17, 0.17], OAK, { edge: 0.03, shade: 90 })];
    for (const s of [-1, 1]) faces.push(...block([s * 0.86, 0, 0.17], [0.12, 0.12, 0.36], STEEL, { edge: 0.02 }), ...block([s * 0.86, -0.16, 0.14], [0.08, 0.34, 0.08], STEEL, { edge: 0.02, lean: 0.7 }));
    for (const [x, n, load] of [[-0.62, 6, 0], [-0.1, 9, 1], [0.46, 5, 0]]) {
      for (let i = 0; i < n; i++) faces.push(...block([x, -0.13 - i * 0.075, 0.42], i % 2 ? [0.062, 0.085, 0.022] : [0.022, 0.085, 0.062], STEEL, { edge: 0.01, shade: 40 }));
      const y = -0.13 - n * 0.075;
      faces.push(...tube([[x * 2, y * 2, 0.84], [x * 2 + 0.12, y * 2 - 0.14, 0.84], [x * 2, y * 2 - 0.26, 0.84], [x * 2 - 0.14, y * 2 - 0.14, 0.84]], [0.045, 0.05, 0.045, 0.02], SILVER, 5));
      if (load) faces.push(...block([x, y - 0.2, 0.42], [0.3, 0.2, 0.3], COPPER, { edge: 0.05, shade: 110 }), ...block([x, y - 0.1, 0.42], [0.35, 0.035, 0.35], STEEL, { edge: 0.012, shade: 60 }), ...block([x, y - 0.095, 0.42], [0.24, 0.04, 0.24], SOOT, { edge: 0, shade: 230 }));
    }
    pieces.hoist ??= madeOf(faces);
  }

  // the grindstone: a grey wheel in a wooden frame, a crank, a drop of water under it
  {
    const wheel = turned([[0.0, -0.13, 1], [0.62, -0.13, 1], [0.7, -0.09, 1], [0.7, 0.09, 1], [0.62, 0.13, 1], [0, 0.13, 1]], 16);
    const faces = [];
    for (let i = 0; i < wheel.index.length; i += 3) faces.push({ points: [0, 1, 2].map((k) => { const [x, y, z] = wheel.position.slice(wheel.index[i + k] * 3, wheel.index[i + k] * 3 + 3); return [x, 1.12 - z, y]; }), strip: 1, shade: 150 + (i % 4) * 12 });
    for (const s of [-1, 1]) {
      faces.push(...block([0, 0.56, s * 0.15], [0.96, 0.08, 0.07], OAK, { edge: 0.02, shade: 90 }));
      for (const t of [-1, 1]) faces.push(...block([t * 0.36, 0.28, s * 0.19], [0.08, 0.58, 0.08], OAK, { edge: 0.02, shade: 120, roll: t * 0.16, lean: -s * 0.1 }));
    }
    faces.push(...block([0, 0.56, 0], [0.07, 0.07, 0.56], STEEL, { edge: 0.015, shade: 60 }), ...block([0, 0.66, 0.29], [0.05, 0.24, 0.05], STEEL, { edge: 0.012, shade: 60 }), ...block([0, 0.77, 0.36], [0.05, 0.05, 0.16], 38, { edge: 0.012 }));
    faces.push(...block([0, 0.13, 0], [0.62, 0.1, 0.24], WOOD, { edge: 0.02, shade: 130 }), ...block([0, 0.175, 0], [0.52, 0.02, 0.16], WATER, { edge: 0, shade: 150 }));
    pieces.grindstone ??= madeOf(faces);
  }

  // coal
  {
    const lump = (x, y, z, s) => clump([x * 2, y * 2, z * 2], s * 2, SOOT, random, { middle: 0.5, tall: 1.6 });
    const heap = [];
    for (let i = 0; i < 60; i++) {
      const [a, r] = [random() * 6.283, Math.sqrt(random()) * 0.86];
      const h = 0.62 * (1 - r / 0.9);
      heap.push(...block([Math.cos(a) * r, h, Math.sin(a) * r * 0.86], [between(0.13, 0.26), between(0.12, 0.2), between(0.13, 0.24)], SOOT, { edge: 0.045, shade: between(70, 190), turn: random() * 3, lean: random(), roll: random() }));
    }
    pieces.coalheap ??= madeOf([...lump(0, 0.12, 0, 0.62), ...lump(0.1, 0.3, 0, 0.34), ...heap]);
    const bucket = turned([[0.3, 0, STEEL], [0.42, 0.62, STEEL], [0.45, 0.64, STEEL], [0.45, 0.7, STEEL], [0.38, 0.7, STEEL], [0.36, 0.56, SOOT], [0, 0.58, SOOT]], 10);
    pieces.coal_bucket ??= bucket;
  }
  pieces.shovel ??= madeOf([...block([0, 0.34, 0], [0.05, 0.86, 0.05], OAK, { edge: 0.012, shade: 60 }), ...block([0, 0.78, 0], [0.2, 0.05, 0.05], OAK, { edge: 0.012, shade: 50 }), ...block([0, -0.18, 0.02], [0.28, 0.32, 0.03], STEEL, { edge: 0.012, shade: 60, lean: 0.12 })]);
  // the handle of a katana that looks out of a barrel
  pieces.hilt ??= madeOf([...block([0, 0.04, 0], [0.16, 0.03, 0.16], 54, { edge: 0.01 }), ...[0, 1, 2, 3, 4].flatMap((i) => block([0, 0.09 + i * 0.065, 0], [0.065, 0.062, 0.055], i % 2 ? 24 : IRON, { edge: 0.01, shade: 90 })), ...block([0, 0.42, 0], [0.075, 0.04, 0.065], 54, { edge: 0.01 })]);
  pieces.cold_lamp ??= madeOf([...block([0, 0, 0.03], [0.14, 0.3, 0.05], STEEL, { edge: 0.02, shade: 80 }), ...block([0, 0.02, 0.12], [0.05, 0.05, 0.18], STEEL, { edge: 0.012 }), ...block([0, 0.07, 0.13], [0.17, 0.07, 0.17], STEEL, { edge: 0.03, shade: 60 })]);
}
