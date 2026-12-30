import * as THREE from 'three';
import { UNIT, block, madeOf, paint, palette } from './kit.js';
import { LAYER, adopt, shown, solid } from './render.js';
import { VoxBatch } from './voxel.js';
import { createPosture, turnTo } from './walk.js';

// The hero: black hood, a scarf up to the eyes, black and silver katana on the back, like the one of vkeq.com.
// Body, bones and moves are KayKit's (see kit.js), the colours, the katana and what holds it are ours.

const INK = ['#5f63aa', '#3c3f80', '#232552'];
const COAL = ['#4a4d88', '#2e305e', '#1a1c3e'];
const STEEL = ['#f2f7ff', '#b4c0e0', '#6a72a0'];
const BLACK = ['#3a3a52', '#1c1c2c', '#0c0c16'];
const LEATHER = ['#9698bc', '#63658c', '#34355a'];
const GLOVES = ['#585a7c', '#30314c', '#161724'];
const SHADOW = ['#ac8474', '#80594f', '#4e3438']; // what is seen of the face, under the hood
const [SCARF, LACQUER, STRAP, SILVER] = [40, 41, 42, 54]; // strips of ours; 54 glints when the camera turns (METAL in kit.js)
const CLOTHES = { 0: SHADOW, 3: STEEL, 5: STEEL, 6: GLOVES, 8: INK, 9: COAL, 15: COAL, 19: BLACK, 22: GLOVES, [SCARF]: ['#5d659c', '#262a50', '#101228'], [LACQUER]: ['#7f86b4', '#1b1b2c', '#08080f'], [STRAP]: LEATHER, [SILVER]: STEEL };

// Speed of the ground under the feet when the clips play at their own pace, in tiles per second.
const PACE = { walk: 1.35, run: 2.75 };

const LONG = 1.42; // the blade
const curve = (t) => 0.64 * (t - 0.5) ** 2; // how far it bends, from the tip (0) to the guard (1)
/**
 * How each katana looks: the four of the forge and the golden one of the garden. `sheath`: its scabbard, lacquer and rings.
 * `arc`: the light a stroke leaves in the air. `shines`: how strong the blade shines by itself, or else the lamps light it.
 */
export const LOOKS = {
  silver: { edge: '#dfe7fb', tip: '#dfe7fb', blade: '#17172a', collar: '#c9d4f2', back: '#4a4d78', guard: '#e6ecff', wrap: ['#e2e9ff', '#15152a'], end: '#dfe7fb', sheath: [CLOTHES[LACQUER], STEEL], arc: '#7fb4ff' },
  red: { edge: '#ffb060', tip: '#ffd9a0', blade: '#380a10', collar: '#ffb84a', back: '#ff5a1c', guard: '#ff7a2c', wrap: ['#ff5a30', '#24080c'], end: '#ffa050', sheath: [['#ff6a44', '#b81710', '#3a060c'], ['#fff0b0', '#ff8a2a', '#a8300c']], arc: '#ff4a14', shines: 1.5 },
  white: { edge: '#ffffff', tip: '#ffffff', blade: '#b4ccff', collar: '#ffffff', back: '#e8f1ff', guard: '#dbe8ff', wrap: ['#ffffff', '#8aa6e6'], end: '#ffffff', sheath: [['#ffffff', '#c3d5fb', '#7288c8'], ['#ffffff', '#9ec2ff', '#4f74c8']], arc: '#cfe0ff', shines: 1.25 },
  green: { edge: '#c8fff0', tip: '#e4fff8', blade: '#0c7a68', collar: '#b8ffe8', back: '#3cf0c0', guard: '#6af0cc', wrap: ['#a4ffe4', '#0a4f4a'], end: '#8affdc', sheath: [['#6af0cc', '#0f8474', '#063c40'], ['#d8fff2', '#4ae0b8', '#12806e']], arc: '#24f0b0', shines: 1.3 },
  gold: { edge: '#fff6c0', tip: '#fffbe6', blade: '#ffc93c', collar: '#fff3b0', back: '#ffe27a', guard: '#ffb32e', wrap: ['#fff0a8', '#c47a12'], end: '#ffe27a', sheath: [['#ffe9a0', '#b9791c', '#5e3410'], ['#fff3b0', '#ffb32e', '#b06a14']], arc: '#ffb52e', shines: 1 },
};
// At which part of each clip the left boot comes down: the right one half a clip later.
const DOWN = { walk: 0.1, run: 0.2 };
// The two ends of his scarf: they come out from under the scabbard, where they are tied, and hang down his back in three parts each.
const TAILS = [{ at: [-0.27, 1.12, -0.3], long: 1.08, wide: 0.17 }, { at: [-0.04, 0.98, -0.33], long: 0.9, wide: 0.15 }];
const PARTS = 3;
const FOLDS = [0, 1, 2, 3, 4, 5, 5.7, 6]; // the rows of points of a tail, two for each part: the last bit is the silver hem
// The roll: how far each bone bends when he is all curled up, in radians, from the hips outwards, and what he turns around, in tiles.
const CURL = { spine: 0.7, chest: 0.65, head: 0.45, upperlegl: -2, upperlegr: -2, lowerlegl: 2.3, lowerlegr: 2.3, upperarml: -2.1, upperarmr: -2.1, lowerarml: -0.6, lowerarmr: -0.6 };
const MIDDLE = { y: 0.36, z: 0.1 };
/**
 * The boxes of the katana, about one tile and a half long in the units of the models: along y with the tip down, the edge
 * towards +x, the hand at the origin. Each is [is it blade, x, y, z, w, h, d, colour, tilt]. `look`: one of LOOKS.
 */
export function boxesOf(look) {
  const c = LOOKS[look];
  const light = (color) => new THREE.Color(color).multiplyScalar(c.shines ?? 1);
  const boxes = [];
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const tilt = -Math.atan((1.28 * (t - 0.5)) / LONG);
    boxes.push([true, curve(t), (t - 1) * LONG, 0, 0.105, 0.105, 0.07, light(i === 0 ? c.tip : i === 15 ? c.edge : i === 14 ? c.collar : c.blade), tilt]);
    if (i && i < 14) boxes.push([true, curve(t) + 0.05, (t - 1) * LONG, 0, 0.03, 0.105, 0.075, light(c.back), tilt]); // the edge
  }
  boxes.push([false, 0.165, 0.055, 0, 0.26, 0.05, 0.22, c.guard, -0.22]);
  for (let i = 0; i < 7; i++) boxes.push([false, 0.18 + i * 0.014, 0.12 + i * 0.066, 0, 0.095, 0.075, 0.09, c.wrap[(i + 1) % 2], -0.2]);
  boxes.push([false, 0.278, 0.575, 0, 0.105, 0.055, 0.1, c.end, -0.2]);
  return boxes;
}
export function katana(look) {
  const g = new THREE.Group();
  const lit = new VoxBatch(3);
  const blade = LOOKS[look].shines ? new VoxBatch(3, { glow: true }) : lit;
  for (const [sharp, x, y, z, w, h, d, colour, tilt] of boxesOf(look)) (sharp ? blade : lit).add(x, y, z, w, h, d, colour, 0, 0, tilt);
  lit.build(g);
  if (blade !== lit) blade.build(g);
  adopt(g);
  return g;
}

const pose = (x, y, z, ...turn) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x, y, z);
const SLANT = 0.82; // of the katana on the back, in radians from the vertical
const BACK = pose(-0.455, 0.479, -0.443, -0.156, Math.PI, -SLANT); // from the chest: the handle over the right shoulder, the tip above the left heel
/** The fist around the handle. `up` 1 while he raises it: the blade to the sky, its flat side to who looks from behind. */
const grip = (up) => pose(0, 0, 0, 0.5 + up * 0.84, up * 0.32, Math.PI - 0.1 - up * 1.2).multiply(new THREE.Matrix4().makeTranslation(-0.21, -0.33, 0));

/** Faces between rows of points: the first row is the top one, each goes from left to right for who looks from outside. */
const sheet = (rows, strip, shade) => rows.slice(1).flatMap((row, j) => row.slice(1).map((p, i) => ({ points: [rows[j][i], row[i], p, rows[j][i + 1]], strip: strip(j), shade: shade(j, i) })));

/** The bones of KayKit's hero and, after them, the ones of the two tails of cloth: they hang from the chest. */
function withTails(bones) {
  const chest = bones.findIndex((b) => b.name === 'chest');
  const [t, r, s] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  return TAILS.reduce((all, { at: [x, y, z], long }, n) => {
    const step = long / PARTS;
    for (let k = 0; k < PARTS; k++) {
      const down = new THREE.Matrix4().makeTranslation(x, y - k * step, z);
      if (!k) new THREE.Matrix4().fromArray(bones[chest].inverse).multiply(down).decompose(t, r, s);
      all.push({ name: `tail${n}${k}`, parent: k ? all.length - 1 : chest, t: k ? [0, -step, 0] : t.toArray(), r: k ? [0, 0, 0, 1] : r.toArray(), s: k ? [1, 1, 1] : s.toArray(), inverse: down.invert().toArray() });
    }
    return all;
  }, [...bones]);
}

/**
 * KayKit's body with what he wears over it: scarf, strap, scabbard. It is all one skin, drawn once.
 * The eyes and brows of the model (strips 1 and 2) go away, his own are in createPlayer.
 */
function dress({ body, joint, weight }, bones) {
  const id = (name) => bones.findIndex((b) => b.name === name);
  const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
  const all = { joint: [...joint], weight: [...weight], index: [] };
  for (const k of ['position', 'normal', 'shade']) all[k] = [...body[k]];
  // the drape on the chest goes with the scarf, the mark under it and the bare ankles disappear in the clothes
  all.strip = Array.from(body.strip, (s, i) => {
    const on = bones[joint[i * 4]].name;
    if (s === 9 && (on === 'chest' || on === 'spine')) return SCARF;
    if (s === 6 && body.position[i * 3 + 1] > 0.7) return 8;
    return s === 0 && on !== 'head' ? 19 : s;
  });
  const torso = [];
  for (let i = 0; i < body.index.length; i += 3) {
    const t = [...body.index.subarray(i, i + 3)];
    if (body.strip[t[0]] === 1 || body.strip[t[0]] === 2) continue;
    all.index.push(...t);
    if (['hips', 'spine', 'chest'].includes(bones[joint[t[0] * 4]].name)) torso.push(t);
  }
  const spots = [...new Set(torso.flat())];
  /** Adds a piece that follows one bone, or else whatever part of the body it lies on. */
  function put(faces, bone) {
    const piece = madeOf(faces);
    const from = all.strip.length;
    for (const k of ['position', 'normal', 'strip', 'shade']) all[k].push(...piece[k]);
    for (const i of piece.index) all.index.push(from + i);
    for (let i = 0; i < piece.strip.length; i++) {
      v.fromArray(piece.position, i * 3);
      const near = (k) => w.fromArray(body.position, k * 3).distanceToSquared(v);
      const k = bone ? 0 : spots.reduce((a, b) => (near(b) < near(a) ? b : a));
      all.joint.push(...(bone ? [id(bone), 0, 0, 0] : joint.subarray(k * 4, k * 4 + 4)));
      all.weight.push(...(bone ? [255, 0, 0, 0] : weight.subarray(k * 4, k * 4 + 4)));
    }
  }

  // the scarf, from one side of the hood to the other, over the nose: [height, radius, shade] of each fold.
  // No sharp step in it: a dark line there looks like a mouth
  const folds = [[1.58, 0.44, 40], [1.605, 0.47, 0], [1.575, 0.496, 60], [1.53, 0.492, 130], [1.48, 0.478, 100], [1.43, 0.48, 150], [1.37, 0.458, 190], [1.3, 0.425, 220], [1.22, 0.33, 240]];
  const scarf = folds.map(([y, r]) =>
    Array.from({ length: 13 }, (_, i) => {
      const a = (i - 6) * 0.19;
      return [Math.sin(a) * r, y, Math.cos(a) * r + 0.05 * Math.exp(-((a / 0.24) ** 2))];
    }),
  );
  put(sheet(scarf, () => SCARF, (j, i) => folds[j][2] + ((i + j) % 3) * 7), 'head');

  // the strap: a ring in the plane of the katana, on whatever is there
  const middle = new THREE.Vector3(0, 0.95, 0);
  const along = new THREE.Vector3(Math.sin(SLANT), -Math.cos(SLANT), 0);
  const across = new THREE.Vector3(Math.cos(SLANT), Math.sin(SLANT), 0);
  const ray = new THREE.Ray(middle);
  const skin = torso.map((t) => t.map((i) => new THREE.Vector3().fromArray(body.position, i * 3)));
  const out = Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    ray.direction.copy(along).multiplyScalar(Math.cos(a)).setZ(Math.sin(a));
    return ray.at(Math.max(...skin.map((t) => (ray.intersectTriangle(...t, false, v) ? v.distanceTo(middle) : 0))) + 0.025, new THREE.Vector3());
  });
  put(sheet([-1, 1].map((k) => out.map((p) => p.clone().addScaledVector(across, k * 0.055).toArray())), () => STRAP, (_, i) => 60 + (i % 2) * 25));
  const { y, z } = out[6];
  const roll = SLANT - Math.PI / 2;
  put(block([0, y * UNIT, z * UNIT], [0.072, 0.086, 0.03], SILVER, { edge: 0.012, roll }));
  put(block([0, y * UNIT, (z + 0.02) * UNIT], [0.03, 0.044, 0.022], LACQUER, { edge: 0, roll }));

  // the scabbard, bent like the blade: [radius, height, strip] from the mouth to the tip
  const tube = [[0.01, 0.01, LACQUER], [0.1, 0.01, SILVER], [0.1, -0.07, SILVER], [0.085, -0.07, LACQUER], [0.085, -0.32, LACQUER], [0.102, -0.32, SILVER], [0.102, -0.39, SILVER], [0.085, -0.39, LACQUER], [0.085, -0.66, LACQUER], [0.084, -0.92, LACQUER], [0.082, -1.18, LACQUER], [0.08, -1.4, SILVER], [0.08, -1.5, SILVER], [0.05, -1.55, SILVER], [0.004, -1.55]];
  const place = new THREE.Matrix4().fromArray(bones[id('chest')].inverse).invert().multiply(BACK);
  const rings = tube.map(([r, h]) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return v.set(curve(h / LONG + 1) + Math.sin(a) * r, h, Math.cos(a) * r * 0.74).applyMatrix4(place).toArray();
    }),
  );
  put(sheet(rings, (j) => tube[j][2], (_, i) => [150, 200, 230, 200, 150, 60, 10, 90][i]), 'chest'); // light along its upper side

  // the two tails, seen from both sides: a fold down the middle, silver at the end. Where two bones meet each of them pulls by a half
  TAILS.forEach(({ at: [x, y, z], long, wide }, n) => {
    const cloth = FOLDS.map((f) => {
      const w = wide * (0.55 + f * 0.09);
      return [w, 0, -w].map((d) => [x + d, y - (long * f) / 6, z - (d ? 0 : 0.02 + f * 0.008)]);
    });
    const from = all.strip.length;
    const strip = (j) => (j === FOLDS.length - 2 ? SILVER : SCARF);
    put(sheet(cloth, strip, (j, i) => 15 + j * 8 + i * 55), `tail${n}0`);
    put(sheet(cloth.map((row) => row.map(([a, b, c]) => [a, b, c + 0.012]).reverse()), strip, (_, i) => 110 + i * 30), `tail${n}0`);
    for (let i = from; i < all.strip.length; i++) {
      const j = Math.floor(((y - all.position[i * 3 + 1]) / long) * 6 + 0.01);
      const k = Math.min(PARTS - 1, j >> 1);
      const half = j === 2 || j === 4;
      all.joint.splice(i * 4, 2, id(`tail${n}${k}`), half ? id(`tail${n}${k - 1}`) : 0);
      all.weight.splice(i * 4, 2, half ? 128 : 255, half ? 127 : 0);
    }
  });
  return all;
}

/** Both eyes, around the middle of the head: the lids come down towards the nose. */
function eyeShape() {
  const p = [];
  for (const side of [-1, 1]) {
    const [a, b, c, d] = [[0.21, 0], [0.1, 0.012], [0.1, 0.07], [0.21, 0.11]].map(([x, y]) => [x * side, y - 0.05, Math.sqrt(0.472 ** 2 - x * x)]);
    p.push(...(side > 0 ? [b, a, d, b, d, c] : [a, b, c, a, c, d]).flat());
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3) >> 1), 3));
}

export function createPlayer(kit) {
  const { clips } = kit.hero;
  const bones = withTails(kit.hero.bones);
  const body = (kit.hero.dressed ??= dress(kit.hero, bones)); // his shadow has the same (quests/shadow.js)
  const root = new THREE.Group();
  const model = new THREE.Group();
  model.scale.setScalar(UNIT);
  root.add(model);

  const skeleton = new THREE.Skeleton(
    bones.map((b) => {
      const bone = new THREE.Bone();
      bone.name = THREE.PropertyBinding.sanitizeNodeName(b.name);
      bone.position.fromArray(b.t);
      bone.quaternion.fromArray(b.r);
      bone.scale.fromArray(b.s);
      return bone;
    }),
    bones.map((b) => new THREE.Matrix4().fromArray(b.inverse)),
  );
  bones.forEach((b, i) => (b.parent < 0 ? model : skeleton.bones[b.parent]).add(skeleton.bones[i]));
  const bone = (name) => skeleton.bones.find((b) => b.name === name);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(body.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(body.normal, 3));
  g.setAttribute('pal', new THREE.BufferAttribute(paint(body, { strips: { 21: 22 } }), 4, true)); // gloves that do not glint
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(body.joint, 4));
  g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(body.weight, 4, true));
  g.setIndex(body.index);
  const skin = (material) => {
    const mesh = new THREE.SkinnedMesh(g, material);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false; // its box does not follow the bones, and it is always in the picture anyway
    model.add(mesh);
    return mesh;
  };
  const clothes = solid({ map: palette(CLOTHES), palette: true, hero: 1 });
  const colours = {}; // the clothes with each scabbard, painted when somebody wears it
  const shape = skin(clothes);
  shape.layers.set(LAYER.mover);

  // the eyes shine by themselves, just under the glow
  const eyes = new THREE.Mesh(eyeShape(), solid({ paint: shown(new THREE.Color('#cfdcee')), shine: 1 }));
  eyes.layers.set(LAYER.flat);
  eyes.position.y = 0.415;
  bone('head').add(eyes);
  let blink = 3; // seconds until the next one

  // where something hides him, his shape shows through. Pushed towards us by more than his own size (with the katana in his
  // hand by more than the blade too), so that an arm behind his back does not count as hidden
  const push = { value: 1 };
  const ghost = skin(
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { push },
      transparent: true,
      depthWrite: false,
      depthFunc: THREE.GreaterDepth,
      vertexShader: `#include <skinning_pars_vertex>
        uniform float push;
        void main() {
          #include <skinbase_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec4 v = modelViewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * v;
          v.z += push; vec4 near = projectionMatrix * v; gl_Position.z = near.z / near.w * gl_Position.w;
        }`,
      fragmentShader: 'layout(location = 0) out highp vec4 o; void main() { ivec2 p = ivec2(gl_FragCoord.xy); if (((p.x + p.y) & 1) == 0) discard; o = vec4(.35, .5, 1.25, 1.); }',
    }),
  );
  ghost.layers.set(LAYER.effect);
  ghost.renderOrder = -1;

  // ---- katana: in its scabbard, or in the right hand for the strokes
  const swords = {};
  let sword;
  let look; // of the katana he has now, or null while he holds something else
  let held = false;
  function hold(inHand, up = 0) {
    inHand ||= !look; // a tool does not go on his back
    held = inHand;
    push.value = inHand ? 1.7 : 1;
    bone(inHand ? 'handslotr' : 'chest').add(sword);
    (inHand ? grip(up) : BACK).decompose(sword.position, sword.quaternion, sword.scale);
  }
  /** Something else in his hand in place of the katana: a tool made like it, see mallet() in quests/blade.js. */
  function wield(tool) {
    sword?.removeFromParent();
    sword = tool;
    look = null;
    sword.traverse((o) => {
      o.layers.set(LAYER.mover);
      if (o.material) o.material.uniforms.hero.value = 1;
    });
    hold(true);
  }
  /** Gives him a katana, one of LOOKS. */
  function wear(name) {
    const inHand = !!look && held;
    wield((swords[name] ??= katana(name)));
    look = name;
    const [lacquer, rings] = LOOKS[name].sheath;
    clothes.uniforms.map.value = colours[name] ??= palette({ ...CLOTHES, [LACQUER]: lacquer, [SILVER]: rings });
    hold(inHand);
  }
  wear('silver');

  // ---- moves
  const mixer = new THREE.AnimationMixer(model);
  const actions = Object.fromEntries(clips.map((c) => [c.name, mixer.clipAction(c)]));
  for (const name of ['idle', 'walk', 'run']) actions[name].play().setEffectiveWeight(name === 'idle' ? 1 : 0);
  actions.idle.setEffectiveTimeScale(0.5); // a breath in two seconds
  let once = null; // a move played one time over the others
  let foot = 0; // which boot came down last: 0 and 1 walking, 2 and 3 running
  let started = 0; // the second of the clip it started from
  let moving = 0; // 0 still, 1 walking, 2 running: eased, so clips blend
  const posture = createPosture();
  let goal = Math.PI; // where he turns to: he starts looking north, towards the treasure

  /** Plays 'use', 'cheer', 'stroke' or 'stroke2' one time, from second `from` of the clip. Returns how many seconds it takes. */
  function play(name, speed = 1, from = 0) {
    hold(name !== 'use'); // to touch something both hands are free
    if (once) once.stop();
    once = actions[name].reset().setLoop(THREE.LoopOnce).setEffectiveTimeScale(speed).play();
    once.time = started = from;
    return (once.getClip().duration - from) / speed;
  }

  // ---- what the body does by itself, on top of the clips
  const [here, turn] = [new THREE.Vector3(), new THREE.Quaternion()];
  const [aside, upright] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)];
  /** The turn of a bone in the space of the model. */
  const turnOf = (b, out) => {
    for (out.identity(); b !== model; b = b.parent) out.premultiply(b.quaternion);
    return out;
  };

  /** Bends a bone, with all that hangs from it, around a line of the model: `aside` to nod, `upright` to look around. */
  const [before, over] = [new THREE.Quaternion(), new THREE.Quaternion()];
  function bow(b, axis, angle) {
    over.setFromAxisAngle(axis, angle);
    turnOf(b.parent, before);
    b.quaternion.premultiply(before).premultiply(over).premultiply(before.invert());
  }

  // The mixer does not write a turn again that has not changed in the clip: it finds these bones as it has left them (`own`).
  const mine = Object.entries(CURL).map(([name, angle]) => ({ bone: bone(name), angle, own: new THREE.Quaternion() }));
  const fold = (curl) => {
    for (const f of mine) bow(f.bone, aside, f.angle * curl);
  };

  // standing still he breathes, and now and then he looks around
  const glance = { at: 0, to: 0, wait: 3 }; // radians, seconds
  function rest(dt, still) {
    const breath = Math.sin((actions.idle.time / actions.idle.getClip().duration) * Math.PI * 2);
    bow(bone('chest'), aside, breath * -0.045 * still);
    if ((glance.wait -= dt) < 0) {
      glance.to = glance.to ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.35);
      glance.wait = glance.to ? 0.8 + Math.random() : 2.5 + Math.random() * 4;
    }
    glance.at += (glance.to * still - glance.at) * (1 - Math.exp(-dt * 8));
    bow(bone('head'), upright, glance.at);
  }

  // the roll: he curls up, goes over once and opens again on his feet
  let round = []; // the points of him that touch the floor on the way, as numbers of his skin
  let tumble = null; // { t, time }
  let curl = 0; // 0 open, 1 a ball
  function curlUp(dt) {
    if (!tumble) return;
    const p = Math.min(1, (tumble.t += dt) / tumble.time);
    curl = Math.min(1, p / 0.2, (1 - p) / 0.24);
    curl *= curl * (3 - 2 * curl);
    fold(curl);
    const a = 2 * Math.PI * (p - Math.sin(2 * Math.PI * p) * 0.05);
    model.rotation.x += a;
    model.position.z = MIDDLE.z - MIDDLE.y * Math.sin(a) - MIDDLE.z * Math.cos(a);
    // whatever is lowest in this moment lies on the floor
    model.position.y = 0;
    root.updateMatrixWorld(true);
    let low = Infinity;
    for (const i of round) low = Math.min(low, touch(i).applyMatrix4(model.matrixWorld).y);
    model.position.y = -low / root.scale.y;
    if (p === 1) {
      tumble = null;
      curl = model.position.y = model.position.z = 0;
    }
  }
  const touch = (i) => shape.applyBoneTransform(i, here.fromBufferAttribute(g.attributes.position, i));

  // the tails of the scarf hang, fly behind him when he runs and stay behind when he turns: each part follows the one above a moment later
  const tails = TAILS.map((_, n) => ({ parts: Array.from({ length: PARTS }, (_, k) => ({ bone: bone(`tail${n}${k}`), back: 0.4, side: 0, vBack: 0, vSide: 0 })) }));
  const down = new THREE.Vector3(0, -1, 0);
  const [above, whole] = [new THREE.Quaternion(), new THREE.Quaternion()];
  let wind = 0; // seconds, for the flutter
  function trail(dt, speed, turned) {
    const run = Math.min(1, speed / 5.6);
    wind += dt * (3 + run * 9);
    turnOf(bone('chest'), turn);
    const lies = 2 * Math.atan2(turn.x, turn.w); // how far his back leans forward: no cloth goes through it
    tails.forEach(({ parts }, n) => {
      above.copy(turn);
      parts.forEach((p, k) => {
        const flies = curl > 0.5 ? lies - k * 0.6 : run ** 0.7 * (1.1 + k * 0.12) + Math.sin(wind - k * 1.2 + n * 1.9) * (0.04 + run * 0.13) - posture.bend;
        const goes = { back: Math.max(flies, lies + (k ? 0 : 0.12)), side: Math.max(-0.7, Math.min(0.7, (dt ? turned / dt : 0) * 0.07 + posture.lean)) + (n ? 0.1 : -0.08) };
        const stiff = 15 - k * 3;
        for (const [at, v] of [['back', 'vBack'], ['side', 'vSide']]) {
          p[v] += ((goes[at] - p[at]) * stiff - 1.1 * p[v]) * stiff * dt;
          p[at] = Math.max(-1.9, Math.min(1.9, p[at] + p[v] * dt));
        }
        if (!k) p.back = Math.max(p.back, lies + 0.05);
        here.set(Math.sin(p.side), -Math.cos(p.back), -Math.sin(p.back)).normalize();
        whole.setFromUnitVectors(down, here);
        p.bone.quaternion.copy(above.invert().multiply(whole));
        above.copy(whole);
      });
    });
  }

  /** Call every frame. speed in tiles per second, (dirX, dirZ) where he goes. Returns true when a boot touches the ground. */
  function animate(dt, speed, dirX, dirZ) {
    if (speed > 0) goal = Math.atan2(dirX, dirZ);
    const turned = turnTo(root.rotation.y, goal, dt * (tumble ? 3 : 1));
    root.rotation.y += turned;
    posture.update(dt, speed, turned);
    model.rotation.set(posture.bend, 0, -posture.lean);
    model.position.y = Math.abs(Math.sin(posture.lean)) * 0.09; // the boot on the inside does not sink into the floor
    const pace = speed <= 0 || curl > 0.5 ? 0 : speed < 3 ? 1 : 2;
    moving += (pace - moving) * (1 - Math.exp(-dt * 12));
    if (Math.abs(pace - moving) < 0.01) moving = pace;

    let own = 0;
    if (once) {
      const left = once.getClip().duration - once.time;
      own = Math.min(1, (once.time - started) * 8 + 0.1, left * 6 + 0.02);
      if (once === actions.cheer) hold(left > 0.3, own * own); // raised, then in its scabbard while the hand is still at the shoulder
      if (!once.isRunning() || left <= 0.001) {
        once.stop();
        once = null;
        own = 0;
      } else once.setEffectiveWeight(own);
    }
    actions.idle.setEffectiveWeight((1 - own) * Math.max(0, 1 - moving));
    actions.walk.setEffectiveWeight((1 - own) * Math.max(0, 1 - Math.abs(moving - 1)));
    actions.run.setEffectiveWeight((1 - own) * Math.max(0, moving - 1));
    if (speed > 0) {
      actions.walk.setEffectiveTimeScale(speed / PACE.walk);
      actions.run.setEffectiveTimeScale(speed / PACE.run);
    }
    for (const f of mine) f.bone.quaternion.copy(f.own);
    mixer.update(dt);
    for (const f of mine) f.own.copy(f.bone.quaternion);
    rest(dt, (1 - own) * Math.max(0, 1 - moving));
    curlUp(dt);
    trail(dt, speed, turned);
    if ((blink -= dt) < -0.09) blink = 4 + Math.random() * 2;
    eyes.scale.y = blink < 0 ? 0.1 : 1;
    const clip = pace < 2 ? 'walk' : 'run';
    const last = foot;
    foot = (Math.floor((actions[clip].time / actions[clip].getClip().duration - DOWN[clip]) * 2 + 2) % 2) + (pace < 2 ? 0 : 2);
    return pace > 0 && (foot ^ last) === 1; // the other boot of the same clip
  }
  root.rotation.y = goal;
  animate(0, 0, 0, 0);
  // half and all curled up, seen from every side: the points that stick out most
  for (const curl of [0, 0.5, 0.5]) {
    fold(curl); // one after the other: they add up
    root.updateMatrixWorld(true);
    const at = Array.from({ length: g.attributes.position.count }, (_, i) => (body.joint[i * 4] < kit.hero.bones.length ? touch(i).toArray() : null)); // not the cloth
    for (let k = 0; k < 16; k++) {
      const [y, z] = [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)];
      let best = 0;
      at.forEach((p, i) => p && p[1] * y + p[2] * z > at[best][1] * y + at[best][2] * z && (best = i));
      if (!round.includes(best)) round.push(best);
    }
  }

  return {
    root,
    animate,
    play,
    hold,
    wear,
    wield,
    /** The look of the katana he has now, null while he holds a tool. */
    get look() {
      return look;
    },
    bone,
    /** Head over heels once, in so many seconds, the way he goes. */
    roll(time) {
      hold(false);
      tumble = { t: 0, time };
    },
    /** Turns him towards something, dx and dz from where he is. */
    face: (dx, dz) => (goal = Math.atan2(dx, dz)),
    /** The way he looks: 0 south, a quarter of a turn is east. Set it to turn him at once. */
    get facing() {
      return root.rotation.y;
    },
    set facing(angle) {
      root.rotation.y = goal = angle;
    },
  };
}
