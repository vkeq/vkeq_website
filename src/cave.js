import * as THREE from 'three';
import { CORRIDORS, ROOMS, SECRETS, secretOf } from './map.js';
import { rng } from './textures.js';
import { KitBatch, madeOf } from './kit.js';
import { LAYER, LEVEL, NOISE, RIPPLE, lake, time } from './render.js';

// The cave around the building: the rock it stands on, stones and pillars that rise from a dark lake, crystals, and moonlight that falls through
// the holes of the vault. The water has no shape: night() in render.js paints it wherever nothing is drawn, LEVEL tiles over the floor (it is
// negative). So every stone ends exactly at LEVEL, and the same stones upside down under it are what the water mirrors.
// Two drawings in all: the stones and their reflection. What hides a secret room is a third one, until somebody finds it.

// Strips of the table in kit.js: rock, ground, what grows where it is wet, then two rows of pillars that shine by themselves, or the haze would
// make flat shapes of them: the farther, the nearer to the colour of the mist.
const [ROCK, GROUND, MOSS, FAR, FARTHER] = [80, 81, 82, 83, 84];
const CRYSTAL = [50, 51, 52];
export const CAVE = {
  80: ['#b3aede', '#7d78b0', '#4e4a7e', '#2a2750'],
  81: ['#aea9d2', '#7a74a4', '#504c7e'],
  82: ['#93c398', '#4f836c', '#2c5654'],
  83: ['#7a78c8', '#4d4a92', '#2f2c62', '#1b1a40'],
  84: ['#5a62ac', '#434a8a', '#32386e', '#252a56'],
  // the observatory: brass, and its worn flagstones
  85: ['#ffeeb4', '#dba84a', '#8d5a26', '#3e2716'],
  86: ['#c6cbe6', '#8c91b6', '#585c86', '#34365c'],
};
const GLOW = { 50: '#38c8ff', 51: '#9a62ff', 52: '#ff62b4' };
// Where moonlight comes down: x, z, how wide it is. The first is over the observatory, the widest.
export const WELLS = [[33.5, 32.5, 2.7], [-21, 3, 2.3], [47, -31, 2.2], [76, 22, 3], [3, 66, 2.6]];
export const TALL_FROM = 16; // tiles from the rooms: nearer than this the camera could end up behind a pillar

const TAU = Math.PI * 2;
const box = (r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, (r.x1 - r.x0 + 1) / 2, (r.z1 - r.z0 + 1) / 2];
const PLACES = [...ROOMS, ...CORRIDORS].map(box);
/** How many tiles a point is outside the nearest of these rooms: negative inside. */
export function outside(x, z, places = PLACES) {
  let least = 999;
  for (const r of places) {
    const a = Math.abs(x - r[0]) - r[2];
    const b = Math.abs(z - r[1]) - r[3];
    const d = a > 0 && b > 0 ? Math.sqrt(a * a + b * b) : Math.max(a, b);
    if (d < least) least = d;
  }
  return least;
}
const rough = (x, z) => Math.sin(x * 1.3 + z * 0.7) * 0.5 + Math.sin(z * 1.9 - x * 0.6 + 2) * 0.5; // -1 to 1
const FALL = 1.7; // how steep the shore is
/** How high the ground is: level by the walls, uneven further out, then it breaks off into the water. */
export function ground(x, z) {
  const d = outside(x, z);
  return -0.12 + Math.max(0, Math.min(1, d - 0.8)) * (0.12 + 0.3 * rough(x, z)) - Math.max(0, d - 1.9 - 0.7 * rough(x * 0.4 + 3, z * 0.4)) * FALL;
}

/** The part of a face that is over the water. */
function dry(points) {
  const out = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    if (a[1] > LEVEL) out.push(a);
    if (a[1] > LEVEL !== b[1] > LEVEL) out.push(a.map((v, n) => v + ((b[n] - v) * (LEVEL - a[1])) / (b[1] - a[1])));
  });
  return out;
}

/** All the stones of the cave, as faces for madeOf (in tiles), and what lights the water: { stones, mirrored, covers, crystals, feet }. */
export function cave() {
  const random = rng(23); // of sixty tries the one with crystals on every side
  const between = (a, b) => a + (b - a) * random();
  const stones = [];
  const mirrored = []; // the ones the water shows
  const crystals = []; // [x, y, z, size, strip]
  const feet = []; // [x, z, r] of what stands in the water
  let list = stones;
  const add = (points, strip, shade, wet = false) => {
    const f = { points: dry(points), strip, shade };
    if (f.points.length < 3) return;
    list.push(f);
    if (wet && f.points.some((q) => q[1] < 2.5)) mirrored.push(f); // the lake never shows more than their feet
  };

  /** Ground made of triangles, one tile wide, over a rectangle. */
  function field(x0, z0, x1, z1, high, there) {
    const known = new Map(); // each corner is of four squares
    const at = (x, z) => known.get(x * 1000 + z) ?? known.set(x * 1000 + z, corner(x, z)).get(x * 1000 + z);
    const corner = (x, z) => {
      const d = outside(x, z);
      const [jx, jz] = Math.abs(d) > 0.9 ? [Math.sin(x * 12.9 + z * 78.2) * 0.24, Math.sin(x * 39.3 + z * 11.1) * 0.24] : [0, 0];
      return [x + jx, high(x + jx, z + jz), z + jz];
    };
    for (let x = x0; x < x1; x++)
      for (let z = z0; z < z1; z++) {
        if (!there(x + 0.5, z + 0.5)) continue;
        const [a, b, c, d] = [at(x, z), at(x, z + 1), at(x + 1, z + 1), at(x + 1, z)];
        for (const t of (Math.floor(x) + Math.floor(z)) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
          const [e, f] = [1, 2].map((i) => t[i].map((v, n) => v - t[0][n]));
          const up = e[2] * f[0] - e[0] * f[2];
          const steep = up / Math.hypot(e[1] * f[2] - e[2] * f[1], up, e[0] * f[1] - e[1] * f[0]) < 0.75;
          const wild = rough(x * 0.5 + 5, z * 0.5) > 0.45;
          add(t, steep ? ROCK : wild ? MOSS : GROUND, Math.round((steep ? 80 : 90) + random() * (steep ? 100 : 60)), steep);
        }
      }
  }

  /** A stone made of rings, [radius, height] from below: a pillar, a stump, a spike that stands or hangs. Each side keeps its own roughness, so its edges run straight. */
  function column(x, z, rings, strip, { n = 7, tip = [0, 0], tone = () => 90 + random() * 110, wet = true, cap } = {}) {
    const start = random() * TAU;
    const side = Array.from({ length: n }, () => between(0.84, 1.16));
    const [low, tall] = [rings[0][1], rings.at(-1)[1] - rings[0][1]];
    const at = (j, [r, y]) => {
      const [a, k] = [start + ((j % n) / n) * TAU, r * side[j % n]];
      const l = ((y - low) / tall) ** 2;
      return [x + Math.sin(a) * k + tip[0] * l, y, z + Math.cos(a) * k + tip[1] * l];
    };
    for (let i = 1; i < rings.length; i++)
      for (let j = 0; j < n; j++) {
        const [a, b] = [rings[i - 1], rings[i]];
        const points = !b[0] ? [at(j, a), at(j + 1, a), at(j, b)] : !a[0] ? [at(j, a), at(j + 1, b), at(j, b)] : [at(j, a), at(j + 1, a), at(j + 1, b), at(j, b)];
        add(points, strip, tone(start + ((j + 0.5) / n) * TAU, (a[1] + b[1]) / 2), wet);
      }
    if (cap) add(Array.from({ length: n }, (_, j) => at(j, rings.at(-1))), cap, 60 + random() * 60);
  }
  /** A boulder: a rough ball with twenty faces. */
  const ball = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  function boulder(x, y, z, r, strip = ROCK) {
    const [turn, tall] = [random() * TAU, between(0.6, 0.95)];
    const push = Array.from({ length: 7 }, () => between(0.8, 1.2));
    for (let i = 0; i < ball.count; i += 3) {
      const points = [0, 1, 2].map((k) => {
        const [px, py, pz] = [ball.getX(i + k), ball.getY(i + k), ball.getZ(i + k)];
        const f = r * push[Math.round(Math.abs(px * 3 + py * 5 + pz * 7)) % 7];
        return [x + (px * Math.cos(turn) + pz * Math.sin(turn)) * f, y + py * f * tall, z + (pz * Math.cos(turn) - px * Math.sin(turn)) * f];
      });
      if (points.some((q) => q[1] > y)) add(points, strip, 60 + random() * 130);
    }
  }
  const spike = (x, y, z, r, h) => column(x, z, [[r, y - 0.1], [r * 0.62, y + h * 0.28], [r * 0.36, y + h * 0.66], [0, y + h]], ROCK, { n: 5, tip: [between(-0.12, 0.12), between(-0.12, 0.12)], wet: false });
  /** Crystals that come out of one point and open like a hand. They light what is around. */
  function bunch(x, y, z, size, strip, n = 5, lit = true) {
    for (let i = 0; i < n; i++) {
      const [a, lean, h] = [i * 2.4 + x, i ? between(0.25, 0.75) : 0.08, size * (i ? between(0.4, 0.8) : 1)];
      const way = new THREE.Vector3(Math.sin(a) * lean, 1, Math.cos(a) * lean).normalize();
      const e = new THREE.Vector3(1, 0, 0).cross(way).normalize();
      const f = new THREE.Vector3().crossVectors(way, e);
      const r = h * 0.13 + size * 0.03;
      const at = (j, k, up) => [0, 1, 2].map((c) => [x, y, z][c] + way.getComponent(c) * h * up + (e.getComponent(c) * Math.cos((j / 4) * TAU) + f.getComponent(c) * Math.sin((j / 4) * TAU)) * r * k);
      for (let j = 0; j < 4; j++) {
        const tone = [70, 150, 215, 130][j];
        add([at(j, 0.75, -0.05), at(j + 1, 0.75, -0.05), at(j + 1, 1, 0.68), at(j, 1, 0.68)], strip, tone, y < -0.5);
        add([at(j, 1, 0.68), at(j + 1, 1, 0.68), at(0, 0, 1)], strip, Math.round(tone * 0.45), y < -0.5);
      }
    }
    if (lit) crystals.push([x, y, z, size, strip]);
  }
  const pick = (l) => l[Math.floor(random() * l.length)];

  // ---------- the rock the building stands on, and what lies on it
  field(-3.5, -3.5, 44.5, 43.5, ground, (x, z) => outside(x, z) > 0);
  for (let x = -3; x < 45; x++)
    for (let z = -3; z < 44; z++) {
      const [px, pz] = [x + between(-0.3, 0.3), z + between(-0.3, 0.3)];
      const [d, y, k] = [outside(px, pz), ground(px, pz), random()];
      if (d < 1 || y < LEVEL + 0.2) continue;
      if (k < 0.15) boulder(px, y, pz, between(0.16, 0.42) * (d > 1.6 ? 1.3 : 1));
      else if (k < 0.225) spike(px, y, pz, between(0.16, 0.3), between(0.5, 1.15));
      else if (k < 0.25) bunch(px, y, pz, between(0.4, 0.75), pick(CRYSTAL), 4);
    }
  // ---------- stones that come out of the water near the shore, and crystals on some of them
  for (let i = 0; i < 400 && feet.length < 26; i++) {
    const [x, z, r] = [between(-9, 50), between(-9, 49), between(0.4, 1.15)];
    if (outside(x, z) < 3.4 + r || outside(x, z) > 9 || feet.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + r + 1)) continue;
    const y = LEVEL + between(0.35, 1.5) * r;
    column(x, z, [[r * 1.15, LEVEL - 0.1], [r, LEVEL + (y - LEVEL) * 0.45], [r * 0.74, y]], ROCK, { n: 7, cap: random() < 0.45 ? MOSS : GROUND });
    if (random() < 0.42) bunch(x, y - 0.05, z, between(0.6, 1.1), pick(CRYSTAL));
    feet.push([x, z, r]);
  }
  // ---------- the pillars that hold the vault, in two rows, and the spikes that hang between them
  const sun = [-0.75, 0.66]; // the light comes from the same side as in the rooms
  const lit = (a, y) => {
    const k = Math.sin(a) * sun[0] + Math.cos(a) * sun[1];
    return Math.max(0, Math.min(255, Math.round((k > 0.4 ? 40 : k > -0.25 ? 120 : 200) - 46 * Math.max(0, 1 - (y - LEVEL) / 3) + 60 * Math.min(1, Math.max(0, y - 4) / 12))));
  };
  // strip, how many, how far from the middle, how much farther, how big, how many sides
  for (const [strip, n, far, more, big, sides] of [[FAR, 13, 40, 8, 1, 7], [FARTHER, 19, 62, 16, 1.5, 6]])
    for (let i = 0; i < n; i++) {
      const [a, d, r] = [((i + between(0.1, 0.9)) / n) * TAU + big, far + random() * more, between(1.1, 2.3) * big];
      const [x, z] = [20 + Math.sin(a) * d, 20 + Math.cos(a) * d * 0.97];
      if (outside(x, z) < TALL_FROM + r * 2 || WELLS.some(([wx, wz, w]) => Math.hypot(wx - x, wz - z) < w + r * 2)) continue;
      const steps = strip === FAR ? [[1.8, LEVEL - 0.1], [1.35, LEVEL + 0.7], [1.28, 0.5], [1, 1.8], [1.06, 2.8], [0.86, 5], [0.8, 8.5], [2.4, 26]] : [[1.8, LEVEL - 0.1], [1.2, 1.2], [0.88, 4.5], [0.9, 10], [2.4, 26]];
      const rings = steps.map(([k, y]) => [k * r * between(0.93, 1.07), y + between(-0.2, 0.2) * Math.min(y + 1, 1)]);
      column(x, z, rings, strip, { n: sides, tone: lit });
      feet.push([x, z, r * 1.7]);
      // a smaller one leans on it, and crystals grow at its foot, on the side of the rooms
      const [bx, bz] = [x + Math.sin(a + 1.7) * r * 1.9, z + Math.cos(a + 1.7) * r * 1.9];
      const h = between(1.5, 4.5) * big;
      column(bx, bz, [[r * 0.8, LEVEL - 0.1], [r * 0.5, h * 0.3], [r * 0.26, h * 0.75], [0, h]], strip, { n: 5, tone: lit });
      if (random() < 0.62) bunch(x - Math.sin(a - 0.5) * r * 1.75, LEVEL, z - Math.cos(a - 0.5) * r * 1.75, between(1.3, 2.4) * big, pick(CRYSTAL));
    }
  for (let i = 0; i < 20; i++) {
    const [a, d] = [random() * TAU, between(37, 74)];
    const [x, z, r, y] = [20 + Math.sin(a) * d, 20 + Math.cos(a) * d, between(0.5, 1.3), between(5.5, 13)];
    if (outside(x, z) > TALL_FROM) column(x, z, [[0, y], [r * 0.34, y + 1.8], [r * 0.6, y + 5], [r * 1.5, 26]], d > 55 ? FARTHER : FAR, { n: 6, tone: lit, wet: false });
  }

  // ---------- what hides each secret room: a heap of rock like the rest
  const covers = {};
  for (const id of SECRETS) {
    list = covers[id] = [];
    const own = [...ROOMS, ...CORRIDORS].filter((r) => secretOf(r) === id).map(box);
    const high = (x, z) => {
      const inside = -outside(x, z, own);
      return -0.12 + Math.max(0, Math.min(1, inside / 1.8)) * (0.42 + 0.3 * rough(x * 0.9 + 1, z * 0.9));
    };
    const [x0, z0, x1, z1] = [Math.min(...own.map(([x, , w]) => x - w)), Math.min(...own.map(([, z, , d]) => z - d)), Math.max(...own.map(([x, , w]) => x + w)), Math.max(...own.map(([, z, , d]) => z + d))];
    field(x0, z0, x1, z1, high, (x, z) => outside(x, z, own) < 0);
    for (let x = x0 + 1; x < x1; x += 1.25)
      for (let z = z0 + 1; z < z1; z += 1.25) {
        const [px, pz, k] = [x + between(-0.4, 0.4), z + between(-0.4, 0.4), random()];
        if (outside(px, pz, own) > -0.7) continue;
        const y = high(px, pz);
        if (k < 0.3) boulder(px, y, pz, between(0.25, 0.7));
        else if (k < 0.48) spike(px, y, pz, between(0.2, 0.42), between(0.6, 1.5));
        else if (k < 0.54) bunch(px, y, pz, between(0.5, 0.9), pick(CRYSTAL), 5, false);
      }
  }
  return { stones, mirrored, covers, crystals, feet };
}

const SPAN = 128; // tiles the picture of the lake covers, around the middle of the map, and how many of its pixels make a tile
const FINE = 2;
export const shoreAt = (x, z) => [(x + 44) * FINE, (z + 44) * FINE];
/** What lights the water, seen from above: colour of the light that lies on it, and how near the shore is (1 there, 0 two and a half tiles away). */
function picture({ crystals, feet }) {
  const n = SPAN * FINE;
  const data = new Uint8Array(n * n * 4);
  const dab = (x, z, r, put) => {
    const [cx, cz] = shoreAt(x, z);
    const k = r * FINE;
    for (let j = Math.max(0, Math.floor(cz - k)); j <= Math.min(n - 1, cz + k); j++)
      for (let i = Math.max(0, Math.floor(cx - k)); i <= Math.min(n - 1, cx + k); i++) {
        const d = Math.sqrt((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2) / FINE;
        if (d < r) put((j * n + i) * 4, d);
      }
  };
  const c = new THREE.Color();
  const light = (x, z, r, color, power) => {
    c.set(color);
    const [red, green, blue] = [c.r, c.g, c.b].map((v) => v * 255 * power);
    dab(x, z, r, (at, d) => {
      const k = 1 - d / r;
      data[at] = Math.min(255, data[at] + red * k);
      data[at + 1] = Math.min(255, data[at + 1] + green * k);
      data[at + 2] = Math.min(255, data[at + 2] + blue * k);
    });
  };
  const near = (at, away) => (data[at + 3] = Math.max(data[at + 3], 255 * Math.min(1, 1 - away / 2.5)));
  for (const [x, , z, size, strip] of crystals) light(x, z, 1.6 + size * 2.6, GLOW[strip], 0.75);
  for (const [x, z, r] of WELLS.slice(1)) light(x, z, r * 2.6, '#a8c4ff', 1.5);
  for (const [x, z, r] of feet) dab(x, z, r + 2.5, (at, d) => near(at, d - r));
  for (let j = 0; j < 54 * FINE; j++)
    for (let i = 0; i < 54 * FINE; i++) {
      const [x, z] = [-6 + (i + 0.5) / FINE, -6 + (j + 0.5) / FINE];
      const [a, b] = shoreAt(x, z);
      const away = (LEVEL - ground(x, z)) / FALL;
      if (away < 2.5) near((Math.floor(b) * n + Math.floor(a)) * 4, away);
    }
  for (let i = 0; i < n; i++) for (const at of [i, n * (n - 1) + i, i * n, i * n + n - 1]) data.fill(0, at * 4, at * 4 + 4); // dark at the edge: that is what lies beyond
  const t = new THREE.DataTexture(data, n, n);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Puts the cave in the scene. `put` and `glows` are the ones of the building. Returns what hides each secret room. */
export function buildCave(kit, put, glows, scene, paint) {
  const all = cave();
  const piece = (name, faces) => {
    kit.pieces[name] = madeOf(faces);
    return new KitBatch(kit).add(name, 0, 0, 0, { scale: 2 }); // the pieces of the kit are in half tiles
  };
  put(piece('cave', all.stones));
  const lids = Object.fromEntries(SECRETS.map((id) => [id, put(piece('cover-' + id, all.covers[id]))]));

  lake.value = picture(all);
  const water = new THREE.Mesh(
    piece('cave-below', all.mirrored).build(),
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.BackSide, // upside down
      uniforms: { map: { value: paint }, time },
      vertexShader: `attribute vec4 pal; out vec2 u; out vec3 at; out float deep;
        void main() { u = pal.xy; at = vec3(position.x, ${(LEVEL * 2).toFixed(2)} - position.y, position.z); vec4 v = viewMatrix * vec4(at, 1.); deep = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `layout(location = 0) out highp vec4 gColour; layout(location = 1) out highp vec4 gShape;
        in vec2 u; in vec3 at; in float deep; uniform sampler2D map; uniform float time;
        ${NOISE}${RIPPLE}
        void main() {
          float up = (${LEVEL.toFixed(2)} - at.y) / 9.; vec3 way = at - cameraPosition;
          vec2 w = cameraPosition.xz + way.xz * (${LEVEL.toFixed(2)} - cameraPosition.y) / min(way.y, -1e-3); // where the water shows it
          float v = ripple(w, distance(cameraPosition.xz, w), time);
          if (up > 1. || v > .62 || v < .3 + up * .3) discard; // the waves pull it apart, the more the higher it is
          vec4 t = texture(map, u);
          vec3 c = t.a < .4 ? t.rgb * t.a * 7.97 * .62 : t.rgb * vec3(.1, .13, .2);
          gColour = vec4(mix(c, c * vec3(.35, .6, .8), .5 + up * .5), -1.);
          float near = floor(deep * 32.) / 32.; gShape = vec4(1., 1., near, deep - near); // it faces away from us: no outline around it
        }`,
    }),
  );
  water.layers.set(LAYER.flat);
  scene.add(water);

  for (const [x, y, z, size, strip] of all.crystals) {
    glows.halo(x, y + size * 0.45, z, size * 4.2, GLOW[strip], 0.26);
    glows.glint(x, y + size * 0.8, z, '#e8f4ff');
  }
  for (const [x, z, r] of WELLS) {
    glows.beam(x, LEVEL, z, r, r * 0.62, 27, '#9cb8ff', 0.24);
    if (x === WELLS[0][0]) continue; // that one falls on the rock
    glows.beam(x, LEVEL, z, r, r * 0.8, -9, '#7fa4f0', 0.2); // in the water
    glows.halo(x, LEVEL + 0.4, z, r * 5, '#9cb8ff', 0.2);
  }
  return lids;
}
