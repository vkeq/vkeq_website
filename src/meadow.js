import * as THREE from 'three';
import { ROOMS } from './map.js';
import { BAYER, LAYER, NOISE, time } from './render.js';
import { REACH, reaches } from './stroke.js';
import { gusts } from './sway.js';

// What lies and grows on the ground of the secret garden, in two draw calls. The first is the soil with the pond. The second is the
// grass: it sways, it opens where the hero passes, the katana mows it in a half moon and after a while it grows back.

const { x0, z0, x1, z1 } = ROOMS.find((r) => r.id === 'shrine');
export const BOX = { x0: x0 - 0.5, z0: z0 - 0.5, x1: x1 + 0.5, z1: z1 + 0.5 }; // its walls
const FINE = 16; // cells in a tile, as in the grain of the stones: the ground is painted in them and the half moon is cut out of them
const [WIDE, DEEP] = [(BOX.x1 - BOX.x0) * FINE, (BOX.z1 - BOX.z0) * FINE];
const BLADES = 4; // of a tuft. Wide ones: thinner than a pixel of the game they would flicker
const STUBBLE = 0.08; // tiles
const FLIGHT = 1.2; // seconds that what is cut stays in the air
const LOOSE = 48; // tufts that fly at each stroke, from all of the half moon
export const BACK = 20; // seconds before it begins to grow again
export const GROWS = 5; // and how long it takes
const SWEEP = 0.09; // seconds the blade needs from his left to his right
const NEVER = -1e3;
const ASIDE = 0.62; // tiles: how near the hero must be to push a tuft aside

const GREENS = ['#17464f', '#1c5a59', '#25725d', '#378c60', '#58aa66', '#88c86f', '#c2e684']; // dark to light
const EARTH = ['#3a3350', '#4f425c', '#665468'];
const MOWN = ['#3c8c61', '#54a266', '#79ba6b'];
const FLOWERS = ['#f6f0ff', '#ffc0da', '#ffe08a'];
const PETALS = ['#d96c9d', '#f7a5c6'];
const WARM = [255, 190, 96]; // the light of the lanterns, painted on the ground and on the blades around them
const bytes = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const linear = (list) => list.map((c) => new THREE.Color(c));

// Everything here says to the light (render.js) that it lies on the ground: grass takes the light of the ground behind it and
// has no dark outline, which would leave nothing of a blade three pixels wide. 1.7: the greens above are dull under the lanterns.
const LIE = `
  layout(location = 0) out highp vec4 gColour; layout(location = 1) out highp vec4 gShape;
  const vec3 LOW = vec3(${BOX.x0.toFixed(1)}, 0., ${BOX.z0.toFixed(1)}), HIGH = vec3(${BOX.x1.toFixed(1)}, 99., ${BOX.z1.toFixed(1)});
  void lie(vec3 c, float deep) {
    vec3 n = viewMatrix[1].xyz; float near = floor(deep * 32.) / 32.;
    gColour = vec4(c * 1.7, 0.); gShape = vec4(n.xy / (abs(n.x) + abs(n.y) + abs(n.z)), near, deep - near);
  }\n`;
// when a cell was cut and on which side of the hero it was, and how much of what stood there is back
const FIELD = `
  uniform highp sampler2D field; uniform float time, wind;
  ivec2 cellAt(vec2 xz) { return clamp(ivec2(floor((xz - vec2(${BOX.x0.toFixed(1)}, ${BOX.z0.toFixed(1)})) * ${FINE}.)), ivec2(0), ivec2(${WIDE - 1}, ${DEEP - 1})); }
  float sinceCut(ivec2 cell) { return time - texelFetch(field, cell, 0).r; }
  float grown(float since, float late) { return since < 0. ? 1. : smoothstep(0., ${GROWS}., since - ${BACK}. - late); }\n`;

const hash = (x, z) => ((n) => n - Math.floor(n))(Math.sin(x * 127.1 + z * 311.7) * 43758.5453);
function puff(x, z) {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j].map((f) => f * f * (3 - 2 * f));
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
/** How far (x, z) is from the nearest of these circles. */
function far(list, x, z) {
  let least = Infinity;
  for (const [a, b, r = 0] of list) least = Math.min(least, Math.sqrt((x - a) ** 2 + (z - b) ** 2) - r);
  return least;
}

/**
 * Where the tufts stand: [x, z, how tall, a number of its own]. `things` are the round places where there is none, [x, z, radius], and
 * `path` the stones one walks on. Grass is thick and tall along the walls and around things, in islands in the open, thin by the path.
 */
export function sow(many, random, things, path) {
  const tufts = [];
  for (let i = 0; i < many * 60 && tufts.length < many; i++) {
    const [x, z] = [BOX.x0 + 0.1 + random() * (BOX.x1 - BOX.x0 - 0.2), BOX.z0 + 0.1 + random() * (BOX.z1 - BOX.z0 - 0.2)];
    const [thing, step] = [far(things, x, z), far(path, x, z)];
    if (thing < 0.06 || step < 0.1) continue;
    const wall = Math.min(x - BOX.x0, BOX.x1 - x, z - BOX.z0, BOX.z1 - z);
    const island = Math.sin(x * 1.7 + z * 0.9) + Math.sin(x * 0.8 - z * 1.9 + 2);
    const thick = Math.max(1 - wall / 0.95, 1 - thing / 0.45, 0.07 + island * 0.17) * Math.min(1, 0.1 + step / 0.8);
    if (random() > thick || tufts.some((t) => Math.hypot(t[0] - x, t[1] - z) < 0.15)) continue;
    tufts.push([x, z, 0.17 + 0.25 * thick + 0.1 * random(), random()]);
  }
  return tufts;
}

function tuftShape() {
  const [blade, index] = [[], []];
  const rows = [0, 0.4, 0.75, 1];
  for (let b = 0; b < BLADES; b++)
    rows.forEach((up, j) => {
      const n = b * rows.length * 2 + j * 2;
      for (const side of [-1, 1]) blade.push(up, side, (b / BLADES) * Math.PI * 2, (b * 0.37 + 0.11) % 1);
      if (j) index.push(n - 2, n - 1, n, n - 1, n + 1, n);
    });
  // eight corners at the end of the first blade: some tufts have a flower there
  const n = blade.length / 4;
  for (const [side, up] of [[-0.4, -1], [0.4, -1], [1, -0.4], [1, 0.4], [0.4, 1], [-0.4, 1], [-1, 0.4], [-1, -0.4]]) blade.push(2.5 + up / 2, side, 0, 0.11);
  for (let i = 1; i < 7; i++) index.push(n, n + i, n + i + 1);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('blade', new THREE.Float32BufferAttribute(blade, 4)); // how far up, which side, which way it leans, its number
  g.setIndex(index);
  return g;
}

/**
 * `tree`: [x, z], petals lie around it. `lanterns`: [[x, z]], what is near them is warmer. `pond`: { x, z, rx, rz }.
 * `calm`: no wind, for who wants no movement.
 */
export function createMeadow({ parent, many, random, things, path, tree, lanterns, pond, calm = false }) {
  const tufts = sow(many, random, things, path);
  const cut = new Float32Array(WIDE * DEEP * 2).fill(NEVER); // when, and at which angle from the hero
  /** Calls `each(index, x, z)` for the cells around (x, z), `r` tiles on each side. */
  const around = (x, z, r, each) => {
    const [i0, j0, i1, j1] = [(x - r - BOX.x0) * FINE, (z - r - BOX.z0) * FINE, (x + r - BOX.x0) * FINE, (z + r - BOX.z0) * FINE].map(Math.floor);
    for (let j = Math.max(0, j0); j <= Math.min(DEEP - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(WIDE - 1, i1); i++) each(j * WIDE + i, BOX.x0 + (i + 0.5) / FINE, BOX.z0 + (j + 0.5) / FINE);
  };
  const warmth = (x, z) => Math.max(0, 1 - far(lanterns, x, z) / 1.35) ** 1.5;

  // ---- how the ground looks, painted once: as it grows, and under it as the katana leaves it
  const look = new Uint8Array(WIDE * DEEP * 2 * 4);
  {
    const shade = new Float32Array(WIDE * DEEP); // under the tufts it is darker
    for (const [a, b] of tufts) around(a, b, 0.2, (i, x, z) => (shade[i] = Math.max(shade[i], 1 - Math.hypot(x - a, z - b) / 0.2)));
    const [greens, earth, mown, petals] = [GREENS, EARTH, MOWN, PETALS].map((list) => list.map(bytes));
    around(pond.x, pond.z, 9, (i, x, z) => {
      const grain = hash(x * FINE, z * FINE);
      const pick = (list, k) => list[Math.max(0, Math.min(list.length - 1, Math.floor(k)))];
      const tone = 1.6 + (puff(x * 0.9 + 5, z * 0.9) - 0.5) * 2.6 + (puff(x * 2.6, z * 2.6 + 9) - 0.5) * 1.3 + (grain - 0.5) * 0.8 - shade[i] * 1.1;
      let [now, after] = [pick(greens, tone), pick(mown, 0.5 + tone * 0.3 + grain * 1.6 - 0.5)];
      const bare = Math.max(1 - far(path, x, z) / 0.24, 1 - (Math.hypot((x - pond.x) / pond.rx, (z - pond.z) / pond.rz) - 1) / 0.2);
      if (bare > 0.15 + grain * 0.8) now = after = pick(earth, grain * 1.3 + puff(x * 3, z * 3) * 2);
      const fallen = hash(x * FINE + 71, z * FINE);
      const often = 0.12 * Math.max(0, 1 - far([tree], x, z) / 3.4);
      if (fallen < often) now = petals[fallen < often * 0.6 ? 1 : 0];
      const warm = Math.floor(warmth(x, z) * 5 + grain * 0.9) / 5;
      [now, after].forEach((c, k) => look.set([...c.map((v, n) => v + (WARM[n] * (0.45 + v / 400) - v) * warm * 0.5), grain * 255], (i + k * WIDE * DEEP) * 4));
    });
  }
  const texture = (data, tall, format, type) => Object.assign(new THREE.DataTexture(data, WIDE, tall, format, type), { needsUpdate: true });
  const field = texture(cut, DEEP, THREE.RGFormat, THREE.FloatType);
  const paint = texture(look, DEEP * 2, THREE.RGBAFormat, THREE.UnsignedByteType);
  paint.colorSpace = THREE.SRGBColorSpace;
  const near = [...lanterns].sort((a, b) => far([a], pond.x, pond.z) - far([b], pond.x, pond.z)).slice(0, 2);
  const uniforms = {
    field: { value: field }, look: { value: paint }, time, wind: { value: calm ? 0 : 1 },
    green: { value: linear(GREENS) }, flower: { value: linear(FLOWERS) }, petal: { value: linear(PETALS) },
    tree: { value: new THREE.Vector2(...tree) }, pond: { value: new THREE.Vector4(pond.x, pond.z, pond.rx, pond.rz) }, lantern: { value: near.map((l) => new THREE.Vector2(...l)) }, gusts,
  };
  const add = (geometry, vertexShader, fragmentShader) => {
    const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, side: THREE.DoubleSide, vertexShader, fragmentShader: LIE + FIELD + fragmentShader }));
    m.layers.set(LAYER.flat);
    parent.add(m);
    return m;
  };

  // ---- the ground and the pond
  const middle = [(BOX.x0 + BOX.x1) / 2, (BOX.z0 + BOX.z1) / 2];
  add(
    new THREE.PlaneGeometry(BOX.x1 - BOX.x0, BOX.z1 - BOX.z0).rotateX(-Math.PI / 2).translate(middle[0], 0.004, middle[1]),
    `out vec3 at; out float deep; out vec2 adrift[6]; out vec4 ring[3]; uniform float time, wind; uniform vec4 pond;
    ${NOISE}
    void main() {
      at = position; vec4 v = viewMatrix * vec4(at, 1.); deep = -v.z; gl_Position = projectionMatrix * v;
      float t = time * wind;
      for (int i = 0; i < 6; i++) { float k = float(i) * 2.4; adrift[i] = pond.xy + pond.zw * .7 * vec2(sin(t * .05 + k), cos(t * .037 + k * 1.7)); } // petals on the water
      for (int i = 0; i < 3; i++) { float k = float(i), n = t * .2 + k * .37, f = fract(n); ring[i] = vec4(pond.xy + pond.zw * (vec2(h2(vec2(floor(n), k)), h2(vec2(k + 9., floor(n)))) - .5), f * .5, f); } // where one has touched it
    }`,
    `${BAYER}${NOISE}in vec3 at; in float deep; in vec2 adrift[6]; in vec4 ring[3]; uniform sampler2D look; uniform vec3 petal[2]; uniform vec4 pond, gusts[4]; uniform vec2 lantern[2];
    vec3 water(vec2 u, float edge) {
      float t = time * wind, b = bayer(ivec2(gl_FragCoord.xy)), slow = sin(u.x * 6. + t * .7 + sin(u.y * 5. + t * .4)) * sin(u.y * 7. - t * .5);
      float down = (1. - edge) * 2.1 + slow * .1 + (b - .5) * .3;
      vec3 c = down < .3 ? vec3(.075, .25, .3) : down < .85 ? vec3(.03, .125, .22) : down < 1.4 ? vec3(.014, .055, .14) : vec3(.007, .024, .08);
      float w = (sin(u.x * 8. + t * .9 + sin(u.y * 6. + t * .6) * 1.3) * .5 + .5) * (sin(u.y * 10. - t * .7 + u.x * 4.) * .5 + .5);
      if (w > .93) c = vec3(.3, .5, .75); // the moon in the ripples
      for (int i = 0; i < 3; i++) if (abs(distance(at.xz, ring[i].xy) - ring[i].z) < .018 && ring[i].w + b * .4 < .95) c += vec3(.12, .2, .28) * (1. - ring[i].w);
      for (int i = 0; i < 4; i++) { float a = time - gusts[i].z, d = distance(at.xz, gusts[i].xy); if (a > 0. && a < 1.8 && d < .4 + a && abs(fract(d * 4. - a * 3.) - .5) < .1) c += vec3(.16, .26, .34) * gusts[i].w * (1. - a / 1.8); } // somebody runs by
      // the lanterns seen in the water: strokes of yellow, which the ripples pull apart
      vec3 way = at - cameraPosition; way /= length(way.xz);
      for (int i = 0; i < 2; i++) {
        vec2 q = lantern[i] - at.xz; float s = dot(q, way.xz) * 7., row = floor(s), n = h2(vec2(row, floor(t * 1.4 + row * .37)));
        float light = 1. - smoothstep(.1, .6, abs(-way.y * s / 7. - .72));
        if (s > 0. && fract(s) < .55 && abs(q.x * way.z - q.y * way.x + (fract(n * 7.) - .5) * .1) < (.03 + .12 * n) * light) c = mix(c, vec3(1.25, .62, .12), .35 + .5 * light);
      }
      for (int i = 0; i < 6; i++) { vec2 d = abs(at.xz - adrift[i]); if (i % 2 == 0) d = d.yx; if (d.x + d.y * 1.6 < .055) c = petal[i % 2] * (d.y < .012 ? .95 : .7); }
      return c;
    }
    void main() {
      vec2 u = (at.xz - pond.xy) / pond.zw;
      if (dot(u, u) < 1.2) { float edge = length(u) + sin(atan(u.y, u.x) * 5.) * .05; if (edge < 1.) { lie(water(u, edge), deep); gColour.a = -1.; return; } }
      ivec2 cell = cellAt(at.xz); float grain = texelFetch(look, cell, 0).a;
      lie(texelFetch(look, grown(sinceCut(cell), 0.) > grain ? cell : cell + ivec2(0, ${DEEP}), 0).rgb, deep);
    }`,
  );

  // ---- the tufts
  const g = tuftShape();
  const loose = Array.from({ length: LOOSE * 2 }, () => [0, 0, 0, 1]); // out of sight until a stroke needs them. Their number is over 1
  const at = new THREE.InstancedBufferAttribute(new Float32Array([...tufts, ...loose].flat()), 4);
  const bend = new THREE.InstancedBufferAttribute(new Float32Array([...tufts, ...loose].flatMap(([x, z]) => [0, 0, warmth(x, z)])), 3); // which way it is pushed; how near a lantern
  for (const [name, list] of Object.entries({ at, bend })) g.setAttribute(name, list.setUsage(THREE.DynamicDrawUsage));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(middle[0], 0, middle[1]), 7);
  add(
    g,
    `attribute vec4 blade, at; attribute vec3 bend; out vec3 where; out vec2 spot; out float deep, tone, warm; flat out int head;
    uniform vec2 tree;
    ${FIELD}${NOISE}
    void main() {
      float id = fract(at.w), k = fract(blade.w + id * 7.3), turn = blade.z + id * 6.3 + k; vec2 out_ = vec2(cos(turn), sin(turn)), root = at.xy + out_ * .035;
      float since = sinceCut(cellAt(root)), tall = at.z * (.62 + .55 * k), low = min(${STUBBLE} / tall, 1.), top = mix(low, 1., grown(since, k * 3.)), up = min(blade.x, top);
      bool bloom = blade.x > 1.5, loose = at.w >= 1., flies = since > 0. && since < ${FLIGHT} && (loose || bloom || blade.z > 3.);
      if (loose && !flies) { gl_Position = vec4(2., 2., 2., 1.); return; }
      // gusts cross the garden, and each blade trembles a little by itself
      float gust = puff(at.xy * .55 - time * vec2(.55, .3)) - .35;
      vec2 lean = out_ * (.25 + .45 * k) + wind * (vec2(.5, .28) * gust + out_ * sin(time * 2.3 + k * 40.) * .05) + bend.xy * 1.5;
      vec3 p = vec3(root.x, 0., root.y) + vec3(lean.x * up, 1. / sqrt(1. + dot(lean, lean) * up), lean.y * up) * tall * up;
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), high = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      head = bloom && id > .87 ? int(id * 70.) % 3 : -1;
      if (flies) { // two blades of the tuft, its flower and the petals near the tree go where the katana goes, from his left to his right
        float a = texelFetch(field, cellAt(root), 0).g; vec2 way = vec2(cos(a) * .5 - sin(a), sin(a) * .5 + cos(a)) * (.7 + 2. * fract(k * 5.3)); float turned = since * (7. + 9. * k) + k * 20.;
        p = vec3(root.x, tall * .7 + (1.6 + 2.2 * k) * since - 4.6 * since * since, root.y) + vec3(way.x, 0., way.y) * since * (1. - since * .3);
        if (bloom && head < 0 && distance(at.xy, tree) < 3.) head = 1;
        if (!bloom) p += vec3(cos(turned) * out_.x, sin(turned), cos(turned) * out_.y) * (blade.x - .5) * tall * (1. - low) * (1. - smoothstep(${(FLIGHT * 0.75).toFixed(2)}, ${FLIGHT}, since));
        p.y = max(p.y, .03); up = .7 + blade.x * .3;
      }
      // always seen from its flat side
      if (!bloom) p += right * blade.y * (.045 - .032 * up * up);
      else p += (right * blade.y + high * (blade.x * 2. - 5.)) * .036 * step(0., float(head)) * (flies ? 1. : step(1., top));
      vec4 v = viewMatrix * vec4(p, 1.);
      where = p; spot = vec2(blade.y, blade.x * 2. - 5.); deep = -v.z; warm = bend.z * (.4 + .6 * up); tone = .4 + id * 1.3 + k * .8 + up * 3.2 + max(gust, 0.) * up * 1.3 * wind + blade.y * .35; gl_Position = projectionMatrix * v;
    }`,
    `in vec3 where; in vec2 spot; in float deep, tone, warm; flat in int head; uniform vec3 green[${GREENS.length}], flower[3];
    void main() {
      // as far as the ground behind it, or the wall
      vec3 way = where - cameraPosition; way += step(abs(way), vec3(1e-4)) * 1e-4;
      vec3 s = (mix(LOW, HIGH, step(0., way)) - cameraPosition) / way, c = head < 0 ? green[int(clamp(tone, 0., ${GREENS.length - 1}.))] : dot(spot, spot) < .16 ? vec3(1., .6, .1) : flower[head]; // a yellow heart
      lie(mix(c, vec3(1., .5, .12) * (.35 + c.g), floor(warm * 5.) * .11), deep * max(1., min(s.x, min(s.y, s.z))));
    }`,
  );

  // Each tuft is a spring: the hero pushes it aside, and when he has passed it swings back.
  const speed = new Float32Array(tufts.length * 2);
  let still = true;
  let next = 0;
  return {
    tufts,
    bend: bend.array, // how far each one is pushed: x, z and a number that stays
    /** The stroke of a hero who looks towards `facing`. Returns how many tufts it has cut. */
    mow(hero, facing) {
      const now = time.value;
      const reach = hero.around ?? REACH;
      // not what is cut already: strokes come four in a second, and what still flies must not start again
      const falls = (x, z) => reaches(hero, facing, x, z, 0) && now - cut[(Math.floor((z - BOX.z0) * FINE) * WIDE + Math.floor((x - BOX.x0) * FINE)) * 2] > BACK + GROWS / 2;
      let gone = 0;
      tufts.forEach(([x, z], i) => {
        const [dx, dz] = [x - hero.x, z - hero.z];
        const d = Math.hypot(dx, dz) || 1;
        if (falls(x, z)) gone++;
        // what it does not reach feels the air of the blade, which goes from his left to his right
        const air = Math.max(0, 1 - d / (reach * 1.8)) * 7;
        speed[i * 2] -= (dz / d) * air;
        speed[i * 2 + 1] += (dx / d) * air;
      });
      for (let i = 0; i < LOOSE; i++) {
        const [x, z] = [hero.x, hero.z].map((v) => v + (random() * 2 - 1) * reach);
        if (!falls(x, z) || Math.min(far(things, x, z), far(path, x, z), x - BOX.x0, BOX.x1 - x, z - BOX.z0, BOX.z1 - z) < 0) continue;
        const n = tufts.length + (next = (next + 1) % loose.length);
        at.array.set([x, z, 0.2 + random() * 0.2, 1 + random() * 0.999], n * 4);
        bend.array[n * 3 + 2] = warmth(x, z);
      }
      at.needsUpdate = true;
      around(hero.x, hero.z, reach, (i, x, z) => {
        if (falls(x, z)) cut.set([now + SWEEP * (0.5 + 0.5 * Math.sin(facing - Math.atan2(x - hero.x, z - hero.z))), Math.atan2(z - hero.z, x - hero.x)], i * 2);
      });
      field.needsUpdate = true;
      still = false;
      return gone;
    },
    /** Call it every frame: it works only while the hero is here or something still swings. */
    update(dt, hero) {
      if (still && hero.x < BOX.x0 - 1) return;
      const b = bend.array;
      let [fast, bent] = [0, 0];
      for (let i = 0; i < tufts.length; i++) {
        const dx = tufts[i][0] - hero.x;
        const dz = tufts[i][1] - hero.z;
        const d = Math.sqrt(dx * dx + dz * dz) + 1e-4;
        const push = Math.max(0, 1 - d / ASIDE) / d;
        const [s, k] = [i * 2, i * 3];
        speed[s] += ((dx * push - b[k]) * 110 - speed[s] * 5) * dt;
        speed[s + 1] += ((dz * push - b[k + 1]) * 110 - speed[s + 1] * 5) * dt;
        b[k] += speed[s] * dt;
        b[k + 1] += speed[s + 1] * dt;
        fast = Math.max(fast, Math.abs(speed[s]) + Math.abs(speed[s + 1]));
        bent = Math.max(bent, Math.abs(b[k]) + Math.abs(b[k + 1]));
      }
      if (fast > 1e-3) bend.needsUpdate = true;
      still = fast + bent < 2e-3;
    },
  };
}
