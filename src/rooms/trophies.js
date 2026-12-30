import * as THREE from 'three';
import { sfx } from '../audio.js';
import { SIDE, createCloth } from '../cloth.js';
import { GONE, onWall } from '../cutaway.js';
import { t as T } from '../i18n.js';
import { KitBatch, block, madeOf, paint, palette } from '../kit.js';
import { QUESTS } from '../quests/index.js';
import { LAYER, solid, time } from '../render.js';
import { turned } from '../shapes.js';
import { rng } from '../textures.js';
import { arms, candlestick, rug } from './decor.js';
import { buildRoundDoor } from './rounddoor.js';
import { BARS, COLOURS, feel, makeTrophies } from './sculptures.js';

// Trophy hall: x 15..25, z 28..37, south of the hall. One pedestal for each quest (quests/index.js): under a veil as long as there is
// something to do, in the light when it is done. Nothing shows where the ones of the hidden quests will rise.

const PLACES = { garden: [17.5, 30.4], statues: [22.5, 30.4], blade: [17.5, 34.4], tape: [22.5, 34.4], seals: [20, 35.9], shadow: [17.5, 32.4], slime: [17.1, 36.7], crow: [22.9, 36.7] };
const TOP = 0.88; // how high a pedestal is
const DAIS = 0.24; // and the steps under the one in the middle
const NEAR = 3.4; // tiles from which a veil falls
const UNVEIL = 1.5; // seconds until the light is all gold
const RISE = 1.6; // seconds for a pedestal out of the floor
const BOOK = { x: 18.02, z: 28.55 };
const WHOLE = [new THREE.Vector3(20, 1, 32.5), 7]; // a ball around the room, for what moves in the shader

const [GOLD, BLACK, IVORY, DARK, LIGHT, VELVET, NIGHT] = [54, 72, 73, 74, 75, 76, 77]; // strips of the table in kit.js

export function buildTrophies(ctx) {
  const { scene, world, quests, updaters, kit, bursts } = ctx;
  const { cut, glows } = world;
  const random = rng(41);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { pieces } = kit.kit;
  makePieces(pieces);
  const trophies = makeTrophies(kit.kit, random);
  const [north, south, west, east] = ['north', 'south', 'west', 'east'].map((w) => cut.side('trophies', w));
  const hang = (side, name, along, y = 0, out = 0, more) => {
    const [x, z] = onWall(side, along, out);
    kit.add(name, x, y, z, { turn: side.turn, slot: side.slot, ...more });
  };

  // ---------- the floor: two marbles, polished, with a border along the walls
  const floor = new KitBatch(kit.kit);
  for (let x = 15; x <= 25; x++)
    for (let z = 28; z <= 37; z++) {
      const edge = x === 15 || x === 25 || z === 28 || z === 37;
      floor.add('marble' + Math.floor(random() * 3), x, 0, z, { turn: Math.floor(random() * 4) * (Math.PI / 2), strips: { [DARK]: edge ? BLACK : (x + z) % 2 ? DARK : LIGHT } });
    }
  world.put(floor, LAYER.flat);
  rug(ctx, 19, 28, 21, 34, { cloth: '#9c1838', dark: '#4a0c26', inset: 0.4 });

  // ---------- the walls
  for (const side of [north, south, west, east])
    for (let along = side.from + 0.5; along < side.to; along++) if (!(side === north && Math.abs(along - 20) < 2) && !(side === east && Math.abs(along - 32.5) < 1.1)) hang(side, 'wainscot', along);
  for (const [side, along] of [[north, 15.6], [north, 24.4], [west, 28.6], [west, 36.5], [east, 28.8], [east, 37], [south, 15.4], [south, 24.6]]) arms(ctx, side, along, VELVET);
  hang(south, 'drapes', 20, 0, 0, { slot: cut.like([south], GONE) }); // its rod is as high as the wall
  for (const z of [30.5, 34.5]) {
    kit.add('gallery_bench', 14.98, 0, z, { turn: Math.PI / 2 });
    ctx.solid(14.98, z, 0.3, 0.74);
  }

  buildRoundDoor(ctx);

  // ---------- the pedestals
  const poses = QUESTS.map(({ id }, i) => new THREE.Vector4(PLACES[id][0], -9, PLACES[id][1], i * 1.1)); // x, y, z, turn. Under -5 it is not there
  const shapes = new KitBatch(kit.kit); // everything that turns, moves or comes out of the floor
  const own = []; // for each point of them: which trophy, and how it moves (see `moving`)
  const part = (i, kind, name, ...where) => {
    shapes.add(name, ...where);
    for (let n = pieces[name].strip.length; n; n--) own.push(i, kind);
  };
  kit.add('trophy_dais', PLACES.seals[0], 0, PLACES.seals[1]);
  for (const [w, d] of [[1.2, 0.5], [0.5, 1.2], [0.9, 0.9]]) ctx.solid(...PLACES.seals, w, d);
  for (const s of [-1, 1]) candlestick(ctx, 20 + s * 1.62, 0, 36.6, s);

  const stands = QUESTS.map(({ id, hidden }, i) => {
    const [x, z] = PLACES[id];
    const { glow, parts } = trophies[id];
    const foot = id === 'seals' ? DAIS : 0;
    const top = foot + TOP;
    // two slots: of the pedestal a low stone is left, of what stands on it nothing. No bat sits on them (see cut.tops)
    const [low, high] = [TOP - 0.12, top + 0.95].map((deep) => cut.add(x, z, 0.5, 1.49, 1.49 - deep));
    if (hidden) part(i, 0, 'trophy_stand', 0, 0, 0, { slot: low });
    else kit.add('trophy_stand', x, foot, z, { slot: low });
    for (const [name, px, py, pz, more] of parts) part(i, 1, name, px, py + top, pz, { slot: high, ...more });
    if (id === 'tape') BARS.forEach(({ y, strip, long }, k) => [-1, 1].forEach((s) => part(i, 2 + k, 'book_bar', s * (long / 2 - 0.28), y + top, s * 0.057, { scale: [long, 1, 1], slot: high, strips: { 8: strip } })));
    if (!hidden && id !== 'seals') ctx.solid(x, z, 0.42);
    const stand = {
      id, i, x, z, hidden, top,
      slot: high,
      shown: quests.has(id),
      lit: 0, // how much of the gold is on
      age: Infinity, // seconds since it was unveiled
      // light from above: it is brightest where it falls
      cold: hidden ? null : glows.beam(x, top - 0.05, z, 0.5, 0.2, 2, '#7f94e0', 0.18, high),
      gold: glows.beam(x, top - 0.05, z, 0.56, 0.2, 2.2, new THREE.Color('#ffb84a').lerp(new THREE.Color(glow), 0.4), 0, high),
      halo: glows.halo(x, top + 0.42, z, 2, glow, 0.5, high),
      cloth: hidden || quests.has(id) ? null : { lay: () => createCloth({ size: 2.2, turn: i % 2 ? 0.12 : -0.1, balls: feel(kit.kit, parts, poses[i].w).map(([bx, by, bz, r]) => [bx, by + top, bz, r]), top: top + 0.03, half: 0.5, ground: (gx, gz) => (!foot ? 0 : Math.hypot(gx, gz) < 0.97 ? foot : Math.hypot(gx, gz) < 1.28 ? foot / 2 : 0) }) },
    };
    // one lamp for each of the five, and dust in its light; the others stand in the light of their neighbours
    if (!hidden) {
      glows.sparks(x, top, z, 0.45, 1.7, 4, '#a9a4d8', high);
      const [cold, warm] = ['#9fb0f0', '#ffd9a0'].map((c) => new THREE.Color(c));
      warm.lerp(new THREE.Color(glow), 0.35);
      stand.lamp = ctx.lamp('#9fb0f0', 7, 4.6, x + (x < 20 ? 0.9 : x > 20 ? -0.9 : 0.5), top + 1.7, z - 1, () => 0.4 + 0.6 * stand.lit);
      stand.tint = () => stand.lamp.color.copy(cold).lerp(warm, stand.lit);
    }
    return stand;
  });
  const mesh = world.put(shapes, LAYER.flat);
  mesh.material = moving(poses);
  mesh.geometry.setAttribute('own', new THREE.Float32BufferAttribute(own, 2));
  mesh.geometry.boundingSphere = new THREE.Sphere(...WHOLE);

  // ---------- the veils
  const veils = stands.filter((s) => s.cloth);
  veils.forEach((s, i) => (s.veil = i));
  /** Its veil, made when it is needed: after the first picture. */
  const veil = (s) => (s.cloth?.lay ? (s.cloth = s.cloth.lay()) : s.cloth);
  const sheet = sheets(veils);
  const cloths = new THREE.Mesh(sheet.geometry, solid({ map: palette(), palette: true, grain: 0.1, side: THREE.DoubleSide }));
  cloths.layers.set(LAYER.flat);
  scene.add(cloths);

  /** The veil is not there any more. */
  function away(s) {
    if (!s.cloth) return;
    s.cloth = null;
    sheet.draw(s);
  }
  /** It stands in the light. `now`: as if it had always been so. */
  function show(s, now) {
    s.shown = true;
    s.age = now ? Infinity : 0;
    if (now) s.lit = 1;
    if (s.hidden) {
      ctx.solid(s.x, s.z, 0.42);
      plaque(s);
    }
    poses[s.i].y = s.hidden && !now ? -2 : 0;
    light(s);
  }
  function light(s) {
    s.gold(s.lit * 0.32);
    s.cold?.((1 - s.lit) * 0.18);
    s.halo(s.hidden ? s.lit : 0.35 + 0.65 * s.lit); // of the ones that nobody knows there is no sign
    s.tint?.();
  }
  const plaque = ({ id, x, z }) =>
    ctx.item({ id: 'plaque-' + id, x, z, radius: id === 'seals' ? 2.2 : 1.9, prompt: () => T('prompts.plaque'), hitBox: [x, 0.8, z, 0.9, 1.6, 0.9], sound: 'board', action: () => ctx.actions.plaque(id) });

  for (const s of stands) {
    if (!s.hidden) plaque(s);
    if (s.shown) show(s, true);
  }

  // ---------- the book of the quests
  {
    const { x, z } = BOOK;
    const slot = cut.add(x, z, 0.5, 1.3, 0.35);
    const [y, tilt] = [1.02, 0.5];
    kit.add('lectern', x, 0, z, { turn: Math.PI, slot, scale: 0.92, strips: { 4: BLACK, 7: IVORY, 19: VELVET } });
    kit.add('slope', x, y, z, { turn: Math.PI, lean: [tilt, 0], slot, scale: 0.92, strips: { 4: BLACK } });
    kit.add('openbook', x, y + Math.cos(tilt) * 0.045, z - Math.sin(tilt) * 0.045, { turn: Math.PI, lean: [tilt, 0], slot, scale: 0.92 });
    glows.halo(x, 1.2, z, 1.4, '#ffd27a', 0.12, slot);
    glows.beam(x, y, z, 0.26, 0.6, 1.3, '#ffcf70', 0.08, slot);
    ctx.solid(x, z, 0.4, 0.36);
    ctx.item({ id: 'trophies', x, z, radius: 1.7, prompt: () => T('prompts.quests'), hitBox: [x, 0.7, z, 0.9, 1.4, 0.8], sound: 'book', action: () => ctx.actions.questbook() });
  }
  for (const [x, z] of [[15.05, 28.05], [24.95, 28.05], [15.05, 37], [24.95, 37]]) ctx.breakable('vase', x, z, x * 5 + z);

  let first = true;
  updaters.push((t, dt, now) => {
    if (first) stands.forEach(light); // before, the glows are not drawn yet
    first = false;
    // the veils are laid while the title is still there: one after the other, a small part of each frame, and nobody sees one half laid
    const next = veils.find((s) => s.cloth && !s.cloth.still && s.age === Infinity);
    if (next) {
      const until = performance.now() + Math.max(2, dt * 150);
      do veil(next).step();
      while (!next.cloth.still && performance.now() < until);
      if (next.cloth.still) sheet.draw(next);
    }
    if (now.z < 25) return; // nobody is here
    for (const s of stands) {
      const near = now.playing && now.room === 'trophies' ? Math.hypot(now.x - s.x, now.z - s.z) : Infinity;
      if (!s.shown && near < NEAR && near > (s.hidden ? 1 : 0) && quests.has(s.id)) {
        show(s, calm);
        sfx[s.hidden ? 'sink' : 'unveil'](s);
        if (calm) away(s);
        else veil(s)?.slide(20 - s.x || 0.2, s.x === 20 ? -1 : -0.5); // towards the carpet and who comes in
      }
      if (!s.shown) continue;
      if (!calm) poses[s.i].w += dt * 0.55;
      if (s.age === Infinity) continue;
      s.age += dt;
      if (s.hidden) {
        const k = Math.min(1, s.age / RISE);
        poses[s.i].y = -2 * (1 - k) ** 2;
        if (s.age - dt < k * RISE && Math.floor(s.age * 7) !== Math.floor((s.age - dt) * 7)) bursts.dust(s.x, 0.05, s.z, '#8d7488', 3, { size: 0.3, spread: 0.5 });
      } else if (s.cloth && !s.cloth.still) {
        s.steps = Math.min(3, (s.steps ?? 0) + dt * 60);
        for (; s.steps >= 1; s.steps--) s.cloth.step();
        sheet.draw(s);
      }
      if (s.lit < 1) {
        if (!s.lit) bursts.sparks(s.x, s.top + 0.4, s.z, ['#fff2c0', '#ffd25a', '#ffae3a'], 26, { force: 0.7, up: 0.8, spread: 0.3 });
        s.lit = Math.min(1, Math.max(0, s.age - (s.hidden ? RISE - 0.4 : 0.3)) / UNVEIL + 1e-3);
        light(s);
      }
    }
    // when he has left, somebody puts the fallen veils away
    if (now.room !== 'trophies') for (const s of veils) if (s.shown && s.cloth?.still) away(s);
  });
}

/** A material whose every part follows the pose of its trophy: `own` = which one, and 0 stands, 1 turns with it, 2 and more a bar of the order book. */
function moving(poses) {
  const m = solid({ map: palette(COLOURS), palette: true });
  m.uniforms.pose = { value: poses };
  m.uniforms.time = time;
  const after = (what, code) => (m.vertexShader = m.vertexShader.replace(what, `${what}\n${code}`));
  after('attribute vec4 pal;', ` attribute vec2 own; uniform vec4 pose[${poses.length}];`);
  after(
    '#include <beginnormal_vertex>',
    `vec4 mine = pose[int(own.x + .5)]; float angle = own.y > .5 ? mine.w : 0.; vec2 way = vec2(cos(angle), sin(angle));
    objectNormal.xz = vec2(objectNormal.x * way.x + objectNormal.z * way.y, objectNormal.z * way.x - objectNormal.x * way.y);`,
  );
  after(
    '#include <begin_vertex>',
    `if (own.y > 1.5) { // orders come and go, by whole pixels
      float s = sign(transformed.z), k = own.y * 7.3, beat = floor(time * 5. + k);
      transformed.x = s * ((s * transformed.x + .28) * (.45 + .55 * fract(sin(beat * 12.9 + k) * 43758.5)) - .28);
    }
    transformed.xz = vec2(transformed.x * way.x + transformed.z * way.y, transformed.z * way.x - transformed.x * way.y) + mine.xz;
    transformed.y += mine.y; if (mine.y < -5.) transformed = vec3(0., -99., 0.);`,
  );
  return m;
}

/** One mesh for all the veils: `draw(stand)` copies the cloth of one of them. */
function sheets(stands) {
  // which point of the net every corner is: the hem is of gold, so its corners are points of their own
  const seen = new Map();
  const index = [];
  const corner = (i, j, gold) => {
    const key = (j * SIDE + i) * 2 + gold;
    if (!seen.has(key)) seen.set(key, seen.size);
    return seen.get(key);
  };
  for (let j = 0; j < SIDE - 1; j++)
    for (let i = 0; i < SIDE - 1; i++) {
      const gold = +(!i || !j || i === SIDE - 2 || j === SIDE - 2);
      const [a, b, c, d] = [corner(i, j, gold), corner(i + 1, j, gold), corner(i + 1, j + 1, gold), corner(i, j + 1, gold)];
      index.push(...((i + j) % 2 ? [a, d, b, d, c, b] : [a, d, c, a, c, b]));
    }
  const net = [...seen.keys()];
  const n = net.length;
  const strip = net.map((key) => (key % 2 ? GOLD : VELVET));
  const g = new THREE.BufferGeometry();
  const place = new THREE.BufferAttribute(new Float32Array(n * stands.length * 3), 3);
  const face = new THREE.BufferAttribute(new Float32Array(n * stands.length * 3), 3);
  g.setAttribute('position', place);
  g.setAttribute('normal', face);
  g.setAttribute('pal', new THREE.BufferAttribute(Uint8Array.from(stands.flatMap(({ slot }) => [...paint({ strip, shade: strip.map(() => 90) }, { slot })])), 4, true));
  g.setIndex(stands.flatMap((_, v) => index.map((k) => k + v * n)));
  g.boundingSphere = new THREE.Sphere(...WHOLE);
  const normal = new Float32Array(SIDE * SIDE * 3);
  const [u, v] = [new THREE.Vector3(), new THREE.Vector3()];
  return {
    geometry: g,
    draw({ veil, x, z, cloth }) {
      const from = veil * n * 3;
      for (const a of [place, face]) a.addUpdateRange(from, n * 3), (a.needsUpdate = true);
      if (!cloth) return place.array.fill(0, from, from + n * 3);
      const { at } = cloth;
      for (let j = 0; j < SIDE; j++)
        for (let i = 0; i < SIDE; i++) {
          const point = (di, dj) => (Math.min(SIDE - 1, Math.max(0, j + dj)) * SIDE + Math.min(SIDE - 1, Math.max(0, i + di))) * 3;
          const [w, e, a, b] = [point(-1, 0), point(1, 0), point(0, -1), point(0, 1)];
          u.set(at[e] - at[w], at[e + 1] - at[w + 1], at[e + 2] - at[w + 2]);
          v.set(at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]);
          v.cross(u).normalize().toArray(normal, (j * SIDE + i) * 3);
        }
      net.forEach((key, k) => {
        const p = (key >> 1) * 3;
        place.array.set([at[p] + x, at[p + 1], at[p + 2] + z], from + k * 3);
        face.array.set([normal[p], normal[p + 1], normal[p + 2]], from + k * 3);
      });
    },
  };
}

// ------------------------------------------------ pieces (sizes of `block` in tiles, the others in half tiles)
function makePieces(pieces) {
  // a slab of marble with its edges cut
  for (let i = 0; i < 3; i++) {
    const at = (x, z, k) => [x * (k ? 1 : 0.965), k ? -0.05 : 0, z * (k ? 1 : 0.965)];
    const around = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    pieces['marble' + i] ??= madeOf([{ points: around.map(([x, z]) => at(x, z, 0)), strip: DARK, shade: 70 + i * 40 }, ...around.map(([x, z], k) => ((next) => ({ points: [at(x, z, 1), at(...next, 1), at(...next, 0), at(x, z, 0)], strip: DARK, shade: 20 }))(around[(k + 1) % 4]))]);
  }
  pieces.wainscot ??= madeOf([
    ...block([0, 0.07, 0.08], [1, 0.14, 0.2], BLACK, { edge: 0.02, shade: 70 }),
    ...block([0, 0.36, 0.05], [1, 0.5, 0.1], BLACK, { edge: 0, shade: 120 }),
    ...block([0, 0.36, 0.105], [0.72, 0.32, 0.03], LIGHT, { edge: 0.014, shade: 110 }),
    ...block([0, 0.64, 0.08], [1, 0.06, 0.18], GOLD, { edge: 0.02, shade: 90 }),
  ]);
  pieces.trophy_stand ??= madeOf([
    ...block([0, 0.06, 0], [1, 0.12, 1], BLACK, { edge: 0.03, shade: 80 }),
    ...block([0, 0.15, 0], [0.86, 0.07, 0.86], GOLD, { edge: 0.025, shade: 90 }),
    ...block([0, 0.45, 0], [0.66, 0.54, 0.66], IVORY, { edge: 0.05, shade: 90 }),
    ...block([0, 0.75, 0], [0.76, 0.07, 0.76], GOLD, { edge: 0.025, shade: 90 }),
    ...block([0, 0.83, 0], [0.88, 0.1, 0.88], IVORY, { edge: 0.03, shade: 60 }),
    // a plaque on each side, with three lines of writing: whoever comes, from wherever
    ...[0, 1, 2, 3].flatMap((i) => {
      const turn = (i * Math.PI) / 2;
      const on = (out, y, size, strip, shade) => block([Math.sin(turn) * out, y, Math.cos(turn) * out], size, strip, { turn, edge: 0.01, shade });
      return [...on(0.335, 0.46, [0.42, 0.24, 0.025], GOLD, 70), ...[0.52, 0.46, 0.4].flatMap((y, k) => on(0.345, y, [k ? 0.26 : 0.32, k ? 0.02 : 0.034, 0.012], BLACK, 200))];
    }),
  ]);
  pieces.trophy_dais ??= turned([[2.56, 0, BLACK], [2.56, 0.16, BLACK], [2.46, 0.24, GOLD], [1.94, 0.24, LIGHT], [1.94, 0.4, BLACK], [1.84, 0.48, GOLD], [1.62, 0.48, LIGHT], [1.58, 0.49, BLACK], [0, 0.49, BLACK]], 20);
  pieces.gallery_bench ??= madeOf([
    ...block([0, 0.3, 0], [1.4, 0.08, 0.46], BLACK, { shade: 80 }),
    ...block([0, 0.38, 0], [1.32, 0.12, 0.4], VELVET, { edge: 0.045, shade: 60 }),
    ...[-0.44, 0, 0.44].flatMap((x) => block([x, 0.445, 0], [0.04, 0.02, 0.04], GOLD, { edge: 0 })),
    ...[-0.58, 0.58].flatMap((x) => [...block([x, 0.14, 0], [0.12, 0.26, 0.36], IVORY, { edge: 0.03, shade: 100 }), ...block([x, 0.03, 0], [0.16, 0.06, 0.42], GOLD, { edge: 0.015 })]),
  ]);
  pieces.drapes ??= drapes();
}

/** Two curtains gathered at the sides under three swags with a gold fringe. They hang on a wall and look at +z. */
function drapes() {
  const faces = [];
  const [TOP, FOOT, WIDE, CORD] = [3.84, 0.2, 2.16, 0.6];
  const [rows, folds] = [10, 14];
  for (const s of [-1, 1]) {
    const at = (i, j) => {
      const [u, v] = [i / folds, j / rows];
      const inner = v < CORD ? 1.42 * Math.sin((v / CORD) * (Math.PI / 2)) ** 1.8 : 1.42 - 0.34 * ((v - CORD) / (1 - CORD)) ** 0.7;
      return [s * (inner + (WIDE - inner) * u), TOP + (FOOT - TOP) * v, 0.24 + (i % 2 ? 0.13 : 0) * (1 - 0.5 * Math.exp(-(((v - CORD) / 0.12) ** 2)))];
    };
    for (let i = 0; i < folds; i++)
      for (let j = 0; j < rows; j++) {
        const points = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)];
        faces.push({ points: s > 0 ? points : points.reverse(), strip: j === rows - 1 ? GOLD : NIGHT, shade: 50 + (i % 2) * 70 + j * 5 });
      }
    faces.push(...block([s * 0.87, TOP / 2 - 1.09, 0.17], [0.42, 0.06, 0.16], GOLD, { edge: 0.02 }), ...block([s * 0.68, TOP / 2 - 1.24, 0.24], [0.06, 0.24, 0.06], GOLD, { edge: 0.02 }));
  }
  for (let n = -1; n <= 1; n++)
    for (let i = 0; i < 8; i++) {
      const at = (k, down) => {
        const u = k / 8;
        return [(n + u - 0.5) * 1.44, TOP - down * (0.24 + 0.5 * Math.sin(u * Math.PI)), 0.44 + (k % 2) * 0.06 + down * 0.05];
      };
      faces.push({ points: [at(i, 1), at(i + 1, 1), at(i + 1, 0), at(i, 0)], strip: NIGHT, shade: 40 + (i % 2) * 60 });
      faces.push({ points: [at(i, 1.2), at(i + 1, 1.2), at(i + 1, 1), at(i, 1)], strip: GOLD, shade: 60 + (i % 2) * 50 });
    }
  faces.push(...block([0, TOP / 2 + 0.02, 0.2], [2.34, 0.08, 0.08], GOLD, { edge: 0.025, shade: 70 }));
  for (const s of [-1, 1]) faces.push(...block([s * 1.2, TOP / 2 + 0.02, 0.2], [0.12, 0.13, 0.13], GOLD, { edge: 0.04, shade: 50 }));
  return madeOf(faces);
}
