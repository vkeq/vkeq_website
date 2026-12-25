import * as THREE from 'three';
import { label } from '../voxel.js';
import { CONFIG } from '../config.js';
import { t as T } from '../i18n.js';
import { rng } from '../textures.js';
import { KitBatch, block, frozen, madeOf, palette } from '../kit.js';
import { LAYER, NOISE, solid } from '../render.js';
import { CLEAR, make } from '../fx.js';
import { onWall } from '../cutaway.js';
import { clump, turned } from '../shapes.js';
import { voxelLogo } from '../logos.js';

// Portal room: x 29..38, z 15..24. A ring of stone with a vortex in it, and in front a circle of runes tied to one altar for each social.
// The way from the door (x 29, z 19..20) to the portal stays free, and so does the floor around (33.5, 23).

const [TRIM, STONE, ROCK, IRON, VIOLET, CYAN, AMETHYST, PINK, GOLD] = [33, 34, 27, 3, 39, 50, 51, 52, 54]; // strips of the table in kit.js
const PORTAL = { x: 33.5, y: 1.95, z: 14.85, r: 1.53, R: 2.05, thick: 0.28 }; // the middle of the ring, inner and outer radius, half its thickness
const CIRCLE = { x: 33.5, z: 19.5, r: 2.06 };
const STONES = 20;
// where the altars are, in the order of CONFIG.socials: around the circle, two more if one day they are needed
const SPOTS = [[30.75, 17.35], [36.25, 17.35], [30.75, 21.65], [36.25, 21.65], [37.35, 19.5], [33.5, 23]];
const GUARD = 3.12; // how far from the middle of the portal the guardians stand
const TAU = Math.PI * 2;

export function buildPortals(ctx) {
  const { scene, world, actions, updaters, kit } = ctx;
  const { cut, glows } = world;
  const random = rng(23);
  const pieces = kit.kit.pieces;
  makePieces(kit.kit, random);
  const [north, south, west, east] = ['north', 'south', 'west', 'east'].map((w) => cut.side('social', w));
  const slot = cut.like([north], 5.4); // the ring is taller than the walls, and sinks with the one behind it
  const stone = solid({ map: palette(), palette: true, grain: 0.16 });

  // ---------- the portal
  const { x, y, z } = PORTAL;
  kit.add('stairs', x, 0, 14.6, { slot });
  kit.add('ring', x, y, z, { slot });
  for (const s of [-1, 1]) {
    kit.add('shoulder', x + s * 2.24, 0, 14.94, { slot });
    glows.flame(x + s * 2.24, 1.36, 14.94, 0.34, slot, true);
    glows.halo(x + s * 2.24, 1.55, 14.98, 1.7, '#a878ff', 0.34, slot);
    // a guardian on each side: the hero in stone, raising a crystal
    kit.add('pedestal', x + s * GUARD, 0, 15.05, { slot });
    kit.add('guardian', x + s * GUARD, 0.92, 15.05, { slot, scale: [s * 1.2, 1.2, 1.2], turn: -s * 0.2 });
    glows.halo(x + s * GUARD, 2.78, 15.05, 2, '#4ac8ff', 0.3, slot);
    ctx.solid(x + s * GUARD, 15, 0.42, 0.4);
    const l = new THREE.PointLight('#5ac8ff', 7, 5.5);
    l.position.set(x + s * (GUARD - 0.25), 2.7, 16.1);
    scene.add(l);
  }
  ctx.solid(x, 15.1, 2.66, 0.44);
  ctx.solid(x, 15.6, 1.5, 0.2);
  glows.halo(x, y, z + 0.5, 5.4, '#7a4cff', 0.14, slot);
  glows.sparks(x, 0.3, 15.6, 1.9, 2.4, 30, '#b48cff', slot);
  const light = new THREE.PointLight('#8a62ff', 11, 9);
  light.position.set(x, 1.7, 16.5);
  scene.add(light);
  const sign = label({ key: 'labels.social' }, { color: '#d9c4ff' });
  sign.position.set(x, 4.9, z + 0.3);
  scene.add(sign);
  ctx.item({ id: 'portal', x, z: 16.6, radius: 2.2, prompt: () => T('prompts.portal'), hitBox: [x, y, z, 4.4, 4.2, 0.8], sound: 'portal', action: actions.allSocials });

  // ---------- stones that float around it, crystals that turn
  /** The same piece many times, each on its own way: move(i, t, object). */
  const swarm = (batch, n, move) => {
    const m = new THREE.InstancedMesh(batch.build(), stone, n);
    m.layers.set(LAYER.mover);
    m.frustumCulled = false;
    const o = new THREE.Object3D();
    const place = (t) => {
      for (let i = 0; i < n; i++) {
        move(i, t, o);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    };
    place(0);
    updaters.push(place);
    scene.add(m);
  };
  const FLOAT = [[-2.62, 2.75, 15.3, 0.62], [-3.5, 3.05, 14.9, 0.46], [-2.2, 3.75, 15.1, 0.4], [-1.25, 4.42, 14.9, 0.3], [2.7, 2.65, 15.2, 0.5], [3.45, 3.3, 15, 0.64], [2.25, 3.95, 15, 0.34], [1.15, 4.5, 15.1, 0.42], [-3.1, 4.05, 15, 0.28], [3.05, 4.3, 14.9, 0.26]];
  swarm(new KitBatch(kit.kit).add('island', 0, 0, 0, { slot }).add('crystal0', 0.06, 0.12, 0.02, { slot, scale: [0.62, 0.62, 0.62], lean: [0.12, 0] }).add('crystal1', -0.16, 0.12, 0.08, { slot, scale: [0.42, 0.34, 0.42], turn: -1, lean: [0.45, 0] }), FLOAT.length, (i, t, o) => {
    const [dx, h, fz, s] = FLOAT[i];
    o.position.set(x + dx, h + Math.sin(t * 0.8 + i * 1.7) * 0.1, fz + Math.cos(t * 0.5 + i * 2.3) * 0.06);
    o.rotation.set(Math.sin(t * 0.4 + i) * 0.14, i * 2 + t * 0.15 * (i % 2 ? 1 : -1), Math.cos(t * 0.35 + i * 1.3) * 0.14);
    o.scale.setScalar(s);
  });
  swarm(new KitBatch(kit.kit).add('gem_long', 0, 0, 0, { slot }), 3, (i, t, o) => {
    if (i < 2) o.position.set(x + (i ? GUARD : -GUARD), 2.42 + Math.sin(t * 1.3 + i * 2) * 0.05, 15.08);
    else o.position.set(x, 4 + Math.sin(t * 1.1) * 0.04, z + 0.05);
    o.rotation.set(0, t * 0.7 + i, 0);
    o.scale.setScalar(i < 2 ? 1 : 1.15);
  });

  // ---------- an altar for each social, with its logo floating in a light of its colour
  const altars = CONFIG.socials.slice(0, SPOTS.length).map((s, i) => {
    const [ax, az] = SPOTS[i];
    const own = cut.add(ax, az, 0.45, 1.25, 0.3);
    kit.add('altar', ax, 0, az, { slot: own, turn: Math.PI / 8 });
    const high = 1.42;
    const color = new THREE.Color(s.color);
    color.multiplyScalar(Math.min(1, 0.3 / Math.max(0.01, color.r * 0.3 + color.g * 0.59 + color.b * 0.11))); // a white one would blind the others
    const air = color.getHSL({}).s < 0.2 ? new THREE.Color('#2f6fb8') : color; // white light in this blue air would look like dust
    const holder = new THREE.Group(); // a child of the scene: scripts/banner.cjs looks for it by name
    holder.name = 'logo-' + s.id;
    holder.position.set(ax, high, az);
    const logo = voxelLogo(s.icon || s.id, { u: 0.06 }) ?? new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: s.color }));
    // it always looks at whoever is watching, or half of the time a name would be read from behind
    logo.onBeforeRender = (_, __, camera) => {
      holder.rotation.y = Math.atan2(camera.position.x - ax, camera.position.z - az) + holder.userData.swing;
      holder.updateMatrixWorld(true);
    };
    holder.userData.swing = 0;
    holder.add(logo);
    scene.add(holder);
    cut.follow(holder, own);
    updaters.push((t) => {
      holder.userData.swing = Math.sin(t * 0.9 + i * 1.6) * 0.6;
      logo.position.y = Math.sin(t * 2 + i) * 0.06;
    });
    glows.halo(ax, high, az, 1.9, air, 0.2, own);
    glows.beam(ax, 0.8, az, 0.3, 0.4, 0.62, air, 0.3, own);
    glows.sparks(ax, 0.8, az, 0.34, 1.2, 9, color, own);
    const name = label(s.label, { color: s.color === '#e8e8f0' ? '#ffffff' : s.color });
    name.position.set(ax, high + 0.66, az);
    scene.add(name);
    ctx.solid(ax, az, 0.38);
    ctx.item({ id: 'social-' + s.id, x: ax, z: az, radius: 1.5, prompt: () => s.label, hitBox: [ax, 1, az, 0.95, 2, 0.95], sound: () => ['crystal', i], action: () => actions.social(s) });
    return { x: ax, z: az, color };
  });
  scene.add(magic(altars, slot));
  glows.sparks(CIRCLE.x, 0.05, CIRCLE.z, 1.9, 1.5, 34, '#7ad0ff');

  // ---------- crystals: a tall one and the small ones around it
  const cluster = (cx, cz, strip, tall, n, own = 0, { spread = 1, side = 0, y: from = 0 } = {}) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + cx * 3 + cz;
      const far = i ? (0.17 + 0.09 * (i % 3)) * tall * spread : 0;
      const high = tall * (i ? 0.34 + 0.36 * random() : 1);
      const wide = (0.5 + high * 0.42) * (i ? 1 : 1.1);
      kit.add('crystal' + (i % 3), cx + Math.sin(a) * far, from, cz + Math.cos(a) * far, { turn: a, lean: [i ? 0.2 + 0.32 * random() : 0.06, 0], scale: [wide, high, wide], slot: own, strips: { [CYAN]: i % 4 === 3 ? side || strip : strip } });
    }
    for (let i = 0; i < 4; i++) glows.star(cx + (random() - 0.5) * 0.5 * tall, tall * (0.3 + 0.65 * random()), cz + (random() - 0.5) * 0.5 * tall, '#e8f4ff', own);
  };
  for (const [cx, cz, strip, side, color, tall] of [[29.2, 15.2, AMETHYST, CYAN, '#9a58ff', 1.7], [37.8, 15.2, CYAN, AMETHYST, '#3ab8ff', 1.85], [29.25, 23.75, CYAN, AMETHYST, '#3ab8ff', 1.6], [37.75, 23.75, AMETHYST, PINK, '#b46aff', 1.8]]) {
    cluster(cx, cz, strip, tall, 9, cut.add(cx, cz, 0.55, tall), { side });
    ctx.solid(cx, cz, 0.5);
    glows.halo(cx, 0.8, cz, 2.6, color, 0.26);
    if (cz < 20) continue;
    const l = new THREE.PointLight(color, 7, 7);
    l.position.set(cx + (cx < 33 ? 0.75 : -0.75), 1.1, cz - 0.75);
    scene.add(l);
  }
  for (const [cx, cz, strip, tall] of [[38.15, 18.9, AMETHYST, 0.7], [34.4, 24.15, CYAN, 0.62], [28.9, 17.2, CYAN, 0.55], [32.6, 24.2, PINK, 0.42]]) {
    cluster(cx, cz, strip, tall, 5);
    ctx.solid(cx, cz, 0.24, 0.2);
  }

  // ---------- on the walls
  for (const [side, along] of [[west, 15.7], [west, 23.4], [east, 15.8], [east, 23.2], [south, 29.7], [south, 37.3]]) {
    const [bx, bz] = onWall(side, along, -0.25);
    kit.add('banner_shield_red', bx, 0.05, bz, { turn: side.turn, slot: side.slot, strips: { 19: VIOLET, 4: 36 } });
  }

  // ---------- where the potions are made
  {
    const [tx, tz] = [37.85, 21.5];
    kit.add('table_medium_tablecloth', tx, 0, tz, { turn: Math.PI / 2, strips: { 24: VIOLET } });
    for (const [name, dx, dz, s, strips] of [['bottle_A_green', -0.12, -0.3, 0.7, { 17: CYAN }], ['bottle_B_brown', 0.14, -0.12, 0.7, { 6: PINK }], ['bottle_A_green', 0.1, 0.32, 0.56, { 17: AMETHYST }]]) kit.add(name, tx + dx, 0.5, tz + dz, { scale: s, strips });
    kit.add('candle_triple', tx - 0.12, 0.5, tz + 0.12, { scale: 0.7 });
    glows.halo(tx - 0.12, 0.85, tz + 0.12, 1.2, '#ffae4a', 0.3);
    ctx.solid(tx, tz, 0.5);
  }

  // ---------- what the katana can break
  for (const [kind, bx, bz] of [['vase', 28.98, 18.15], ['vase', 28.98, 21.0], ['vase', 31.5, 24.1], ['vase', 35.6, 24.12], ['crate', 38.05, 17.1], ['vase', 37.95, 20.4], ['barrel', 29.0, 22.2]]) ctx.breakable(kind, bx, bz, bx * 5 + bz);
}

// ------------------------------------------------ pieces of this room
function makePieces(kit, random) {
  const { pieces } = kit;
  pieces.ring ??= wheel();
  pieces.stairs ??= stairs([[2.72, 1.3, 0.15], [2.3, 0.98, 0.15]], TRIM);
  pieces.shoulder ??= madeOf([
    ...block([0, 0.14, 0], [0.86, 0.28, 0.86], TRIM, { edge: 0.04 }),
    ...block([0, 0.6, 0], [0.68, 0.7, 0.68], ROCK, { edge: 0.05 }),
    ...block([0, 1.0, 0], [0.8, 0.14, 0.8], TRIM, { edge: 0.03 }),
    ...block([0, 1.14, 0], [0.42, 0.16, 0.42], IRON, { edge: 0.05 }),
  ]);
  pieces.pedestal ??= madeOf([
    ...block([0, 0.1, 0], [0.86, 0.2, 0.8], TRIM, { edge: 0.03 }),
    ...block([0, 0.5, 0], [0.64, 0.62, 0.58], ROCK, { edge: 0.05 }),
    ...block([0, 0.86, 0], [0.78, 0.13, 0.72], TRIM, { edge: 0.03 }),
  ]);
  // foot, stem and plate of the altars
  pieces.altar ??= turned([[0.98, 0, ROCK], [0.98, 0.16, ROCK], [0.86, 0.24, TRIM], [0.74, 0.24, TRIM], [0.74, 0.44, TRIM], [0.46, 0.62, STONE], [0.36, 1.05, STONE], [0.44, 1.2, STONE], [0.76, 1.36, TRIM], [0.8, 1.54, TRIM], [0.66, 1.62, ROCK], [0.56, 1.56, IRON]], 8);
  for (let i = 0; i < 3; i++) pieces['crystal' + i] ??= crystal(random);
  pieces.gem_long ??= turned([[0, 0, CYAN], [0.34, 0.5, CYAN], [0.36, 0.72, CYAN], [0, 1.3, CYAN]], 6);
  pieces.island ??= madeOf(clump([0, 0, 0], 1, STONE, random).map((f) => ({ ...f, points: f.points.map(([px, py, pz]) => [px, py * (py > 0 ? 0.5 : 1.5), pz]) })));
  if (!pieces.guardian) {
    const p = frozen(kit.hero, 'cheer', 1);
    // stone everywhere, but darkness under the hood and two eyes in it
    const other = { 0: IRON, 1: IRON, 2: CYAN, 3: TRIM, 5: ROCK, 6: IRON, 15: ROCK, 19: ROCK };
    pieces.guardian = { ...p, strip: p.strip.map((s) => other[s] ?? STONE) };
  }
}

/** The ring of the portal, around the origin and looking at +z: wedges of stone, every other one a little bigger. */
function wheel() {
  const { r, R, thick } = PORTAL;
  const faces = [];
  for (let i = 0; i < STONES; i++) {
    const big = i % 2;
    const [a0, a1] = [(i / STONES) * TAU + 0.012, ((i + 1) / STONES) * TAU - 0.012];
    const [r0, r1, d, e] = [r - big * 0.03, R + big * 0.07, thick + big * 0.03, 0.035];
    const at = (a, k, depth) => [Math.cos(a) * k * 2, Math.sin(a) * k * 2, depth * 2];
    const rim = (inset, depth) => [[a0, r0, 1, 1], [a0, r1, 1, -1], [a1, r1, -1, -1], [a1, r0, -1, 1]].map(([a, k, u, v]) => at(a + (u * inset) / k, k + v * inset, depth));
    const [front, edge, back] = [rim(e, d), rim(0, d - e), rim(0, -d)];
    const tone = 95 + ((i * 7) % 5) * 14;
    faces.push({ points: front, strip: ROCK, shade: tone });
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      const up = Math.sin((a0 + a1) / 2) * (j === 1 ? 1 : j === 3 ? -1 : 0);
      faces.push({ points: [edge[j], edge[k], front[k], front[j]], strip: ROCK, shade: Math.round(60 - up * 40) });
      faces.push({ points: [back[j], back[k], edge[k], edge[j]], strip: ROCK, shade: Math.round(140 - up * 80) });
    }
  }
  return madeOf(faces);
}

/** Half-round steps against a wall: half width, depth and height of each, in tiles. */
function stairs(list, strip, n = 16) {
  const faces = [];
  let y = 0;
  for (const [w, d, h] of list) {
    const at = (j, up) => [Math.cos((j / n) * Math.PI) * w * 2, up * 2, Math.sin((j / n) * Math.PI) * d * 2];
    for (let j = 0; j < n; j++) faces.push({ points: [at(j + 1, y), at(j, y), at(j, y + h), at(j + 1, y + h)], strip, shade: 130 + ((j * 7) % 4) * 18 });
    faces.push({ points: Array.from({ length: n + 1 }, (_, j) => at(n - j, y + h)), strip, shade: 40 });
    y += h;
  }
  return madeOf(faces);
}

/** A crystal one tile tall with six sides: light at the tip, dark at the foot. */
function crystal(random) {
  const rings = [[0.24, 0], [0.33, 0.8], [0.29, 1.46]];
  const tip = [(random() - 0.5) * 0.2, 2, (random() - 0.5) * 0.2];
  const at = (j, [r, y]) => [Math.sin((j / 6) * TAU) * r, y, Math.cos((j / 6) * TAU) * r];
  const faces = [];
  for (let j = 0; j < 6; j++) {
    const tone = [62, 128, 178, 106, 156, 84][j] + random() * 20;
    for (let k = 0; k < 2; k++) faces.push({ points: [at(j, rings[k]), at(j + 1, rings[k]), at(j + 1, rings[k + 1]), at(j, rings[k + 1])], strip: CYAN, shade: Math.round(tone + (k ? 0 : 60)) });
    faces.push({ points: [at(j, rings[2]), at(j + 1, rings[2]), tip], strip: CYAN, shade: Math.round(tone * 0.6) });
  }
  return madeOf(faces);
}

// ------------------------------------------------ everything made of light, in one drawing
// Eight signs, five pixels by six: the V of vkeq, candles, bars, a coin and other shapes. They are made up on purpose:
// real runes, stars and crosses mean something to somebody, so none of them is here.
const SIGNS = `
#...# ..#.. ..#.. ....# ..#.. ..#.. ..... .###.
#...# .###. .###. ....# .###. .#.#. .###. #...#
#...# .###. .#.#. ..#.# ##.## #...# ##### #.#.#
.#.#. .###. .#.#. ..#.# ##.## ..... ##### #.#.#
.#.#. .###. .###. #.#.# .###. ##### .###. #...#
..#.. ..#.. ..#.. #.#.# ..#.. ##### ..#.. .###.`.trim().split('\n').map((row) => row.split(' '));
const signBits = SIGNS[0].map((_, k) => SIGNS.reduce((n, row, y) => n + [...row[k]].reduce((m, c, x) => m + (c === '#' ? 2 ** ((5 - y) * 5 + x) : 0), 0), 0));

// The logo of vkeq as in scripts/icons.mjs, in light: a stroke of chrome and a katana with the point down. # bright, + less, - dim
const LOGO = `
..............##
.##..........+-.
.+-.........-+..
............+-..
+##.........-+..
###-+.....####..
###-+......--###
.##-+......#+-..
.##-+......#+-..
..##-+....#+-...
...##+....#+-...
....##+..#+-....
.....####+-.....
......###-......
.......#-.......`.trim().split('\n');
const logoBits = LOGO.map((row) => [...row].reduce((n, c, x) => n + '.-+#'.indexOf(c) * 4 ** x, 0) + 'u');

const MAGIC_AT = `
  attribute vec2 part; out vec3 w; flat out int kind;
  void main() { w = position; kind = int(part.x + .5); gl_Position = projectionMatrix * viewMatrix * vec4(position.x, position.y - drops[int(part.y + .5)], position.z, 1.); }`;
const MAGIC = `${CLEAR}${NOISE}
  in vec3 w; flat in int kind; uniform float time; uniform vec3 altar[${SPOTS.length}], tint[${SPOTS.length}]; uniform int altars;
  const int SIGN[8] = int[8](${signBits.join()});
  const uint LOGO[${LOGO.length}] = uint[${LOGO.length}](${logoBits.join()});
  const float TAU = 6.28318;
  const vec3 RAMP[7] = vec3[7](vec3(.02, .008, .1), vec3(.07, .02, .3), vec3(.2, .05, .76), vec3(.42, .13, 1.), vec3(.5, .42, 1.15), vec3(.28, .85, 1.3), vec3(1.2, 1.6, 2.));

  // the signs written around the origin between two circles, n of them, with their top outside
  float signs(vec2 p, float a, float b, float n, float turn, float px) {
    float r = length(p), c = fract(atan(p.y, p.x + 1e-5) / TAU + turn) * n, size = (b - a) / 6., y = (r - a) / size, x = (fract(c) - .5) * TAU * r / n / size + 2.5;
    if (x < 0. || x >= 5. || y < 0. || y >= 6.) return 0.;
    return mix(float((SIGN[int(c) * 3 % 8] >> (int(y) * 5 + int(x))) & 1), .4, smoothstep(.05, .14, px)); // far away only their light is left
  }
  float line(float d) { return step(abs(d), max(.02, fwidth(d) * .55)); }

  // the whirlpool: a funnel, so its middle moves when the camera does
  vec3 vortex(vec2 p, vec3 look) {
    float edge = length(p); if (edge > 1.) discard;
    vec2 way = clamp(look.xy / max(-look.z, .2), -.9, .9), q = p;
    for (int i = 0; i < 4; i++) { float d = max(1. - length(q), 0.); q = p + way * .8 * d * d; }
    float r = length(q) + 1e-3, a = atan(q.y, q.x + 1e-5), deep = log(r);
    float v = (.5 + .5 * sin(a * 3. + deep * 4.6 + time * 1.5)) * .56 + (.5 + .5 * sin(a * 5. + deep * 7. + time * 2.2)) * .16;
    v = v * (1. - r * .3) + exp(-r * r * 20.) * .8 + smoothstep(.88, 1., edge) * (.45 + .2 * sin(a * 9. - time * 4.));
    vec3 c = RAMP[int(clamp(v * 6. + bayer(ivec2(gl_FragCoord.xy)) * .9 - .2, 0., 6.))];
    vec2 g = vec2(a / TAU * 28., deep * 5. + time * .9); // sparks that fall into it
    if (h2(floor(g) + 5.) > .93 && length(fract(g) - .5) < .24) c = vec3(1.2, 1.15, 1.5);
    return c;
  }

  vec4 runes(vec2 p) {
    float r = length(p) + 1e-4, px = fwidth(r), turn = time * .012, round = atan(p.y, p.x + 1e-5) / TAU + .5;
    float wave = smoothstep(.4, 0., abs(fract(time * .14) * 4. - r)), here = smoothstep(2.6, .4, distance(w.xz, hero.xz));
    // two rings of signs that turn against each other, and inside them the marks of a dial
    vec3 c = vec3(.34, .12, 1.35) * (line(r - 2.06) + line(r - 1.66) + line(r - 1.04));
    c += vec3(.62, .36, 1.8) * signs(p, 1.72, 2., 18., turn, px) + vec3(.14, .6, 1.4) * signs(p, 1.32, 1.58, 16., -turn * 2., px);
    float mark = abs(fract(round * 48.) - .5) * TAU * r / 48., big = step(fract(round * 48. / 4. + .125), .25);
    if (r > (big > 0. ? 1.1 : 1.17) && r < 1.25) c += vec3(.34, .12, 1.35) * step(mark, max(.013 + .012 * big, px * .4));
    if (r < 2.06) c += vec3(.09, .04, .27) * floor((1. - r / 2.06) * 4. + bayer(ivec2(gl_FragCoord.xy)) * .9) / 4.;
    c *= .5 + wave * .9 + here * .7;
    vec2 side = vec2(viewMatrix[0].x, viewMatrix[2].x); // the logo turns with whoever looks at it, like the ones on the altars
    ivec2 m = ivec2(floor(vec2(dot(p, side), dot(p, vec2(-side.y, side.x))) / .083 + vec2(8., 7.8)));
    if (m.x >= 0 && m.y >= 0 && m.x < 16 && m.y < ${LOGO.length}) c += vec3(.4, .62, 1.05) * float((LOGO[m.y] >> uint(m.x * 2)) & 3u) / 3. * (.8 + wave * .4);
    float dark = r < 2.06 ? .3 : 0.; // how much of the floor is left out, so that the lines stand out

    // from the circle to the altars runs a light of the colour of each one
    for (int i = 0; i < altars; i++) {
      vec2 a = altar[i].xy - vec2(${CIRCLE.x}, ${CIRCLE.z}), d = normalize(a), b = p - a;
      float far = length(a) - .62, s = abs(dot(p, vec2(-d.y, d.x))), along = dot(p, d), ring = length(b), border = line(s - .11), one = line(ring - .62), two = line(ring - .74);
      float near = smoothstep(2.3, .9, distance(altar[i].xy, hero.xz)), run = along - 2.06 - fract(time * .28 + float(i) * .23) * 1.5, k = 0.;
      if (along > 2.06 && along < far) k += (border + step(s, .045) * step(fract(along * 5.), .55)) * (.45 + 2.2 * exp(-24. * run * run));
      k += one + two * step(.5, fract(atan(b.y, b.x + 1e-5) / TAU * 14. + time * .08));
      c += tint[i] * k * (.8 + near * 1.6);
      if (ring < .62) dark = .3;
    }
    // arrows that lead to the portal
    if (abs(p.x) < .34 && p.y < -2.14 && p.y > -3.7) c += vec3(.3, .14, 1.4) * step(fract((abs(p.x) * .8 - p.y) * 2.1 - time * .7), .34) * smoothstep(-3.7, -3.2, p.y);
    // painted over the floor, not added to it: brighter than this, its glow would lie on the hero like a veil
    c = min(c, 1.08);
    return vec4(c, max(dark, min(1., max(c.r, max(c.g, c.b)))));
  }

  void main() {
    o = vec4(0.);
    if (kind == 0) {
      vec2 p = (w.xy - vec2(${PORTAL.x}, ${PORTAL.y})) / ${PORTAL.r.toFixed(3)};
      o = vec4(vortex(p, normalize(w - cameraPosition)) * (1. + .25 * smoothstep(3.6, 1., distance(w.xz, hero.xz))), 1.);
    } else if (kind == 1) {
      vec2 p = (w.xy - vec2(${PORTAL.x}, ${PORTAL.y})) * vec2(-1., 1.); float n = floor(fract(atan(p.y, p.x + 1e-5) / TAU) * ${STONES}.);
      float on = .5 + .5 * sin(n * .94 - time * 1.3); on *= on * on;
      o.rgb = mix(vec3(.5, .2, 1.5), vec3(.5, 1.3, 2.4), on) * signs(p, 1.64, 1.95, ${STONES}., 0., fwidth(length(p))) * (.5 + .5 * on);
    } else if (kind == 2) o = runes(w.xz - vec2(${CIRCLE.x}, ${CIRCLE.z}));
    else {
      float n = puff(w.xz * .75 + vec2(time * .1, time * .04) + w.y * 19.) * .62 + puff(w.xz * 2. - time * .07 + w.y * 7.) * .38;
      vec2 wall = min(w.xz - vec2(28.5, 14.5), vec2(38.5, 24.5) - w.xz);
      float m = floor(clamp((n - .42) * 2.8, 0., 1.) * smoothstep(0., 1.3, min(wall.x, wall.y)) * 3. + bayer(ivec2(gl_FragCoord.xy)) * .95) / 3.;
      o.rgb = mix(vec3(.24, .1, .62), vec3(.05, .3, .6), puff(w.xz * .4 + 9.)) * m * .1 * clear(w);
    }
  }`;

/** Vortex, signs on the stones, circle on the floor and mist: one mesh, four kinds of square. */
function magic(altars, slot) {
  const [P, part, index] = [[], [], []];
  const square = (kind, own, corners) => {
    const n = P.length / 3;
    for (const c of corners) P.push(...c), part.push(kind, own);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const { x, y, z, r, R, thick } = PORTAL;
  const up = (s, at) => [[x - s, y - s, at], [x + s, y - s, at], [x + s, y + s, at], [x - s, y + s, at]];
  const flat = (at) => [[28.5, at, 24.5], [38.5, at, 24.5], [38.5, at, 14.5], [28.5, at, 14.5]];
  square(0, slot, up(r, z - 0.02));
  square(1, slot, up(R, z + thick + 0.045));
  square(2, 0, flat(0.02));
  for (const at of [0.12, 0.3]) square(3, 0, flat(at));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 2));
  g.setIndex(index);
  const m = make(MAGIC_AT, MAGIC, THREE.NormalBlending, { premultipliedAlpha: true }); // opaque where the alpha is 1, light on top of the rest where it is 0
  const list = (get) => Array.from({ length: SPOTS.length }, (_, i) => (altars[i] ? get(altars[i]) : new THREE.Vector3()));
  Object.assign(m.uniforms, { altars: { value: altars.length }, altar: { value: list((a) => new THREE.Vector3(a.x, a.z, 0)) }, tint: { value: list((a) => new THREE.Vector3(...a.color).multiplyScalar(1.7)) } });
  const mesh = new THREE.Mesh(g, m);
  mesh.layers.set(LAYER.effect);
  return mesh;
}
