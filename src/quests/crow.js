import * as THREE from 'three';
import { KitBatch, block, madeOf, palette } from '../kit.js';
import { LAYER, drops, solid } from '../render.js';
import { sculpt } from '../sculpt.js';
import { turned } from '../shapes.js';
import { rng } from '../textures.js';
import { reaches } from '../stroke.js';
import { sfx } from '../audio.js';
import { t as T } from '../i18n.js';

// The crow. It lands near the visitor, calls, and flies on when he comes near: from the hall to the chest, where it takes a coin, back through
// the hall and into the library, to the nest where it keeps all it has stolen. Who does not follow finds it still there. Afterwards it is a friend.
// The first part is plain numbers, so scripts/check.mjs can test it.

const FIRST = 90; // seconds of play before it comes
const AGAIN = [110, 230]; // and between the visits of a friend
const NEAR = 2.5; // tiles: when he is so near, it flies on
const CALL = 12; // seconds between the first two calls, then longer and longer
const AIR = 5; // tiles a second: who runs keeps up

const HALL = [[17, 17], [23, 17], [17, 22], [23, 22]]; // the pillars
const SHELF = { x: 3.2, y: 1.98, z: 14.76 }; // the nest is on the bookcase in the corner of the library
/** Where it waits, one after the other. The first is whatever pillar is in the picture. `on`: the thing under it that can sink (see `tops` in cutaway.js). */
export const WAY = [
  { room: 'entrance', x: 17, y: 2, z: 17, on: true },
  { room: 'treasury', x: 20, y: 1.46, z: 6 }, // the lid of the chest
  { room: 'entrance', x: 17, y: 2, z: 17, on: true },
  { room: 'bio', x: 10.9, y: 1.6, z: 17.75, on: true }, // the tower of books behind the door
  { room: 'bio', x: SHELF.x + 0.62, y: SHELF.y, z: SHELF.z + 0.06, wall: 'north' },
];
const DOORS = { treasury: [[20, 14.8], [20, 11.2]], bio: [[14.8, 19.5], [11.2, 19.5]] }; // from the hall: this side, the other side
/** The points it flies through to the next place: never through a wall. */
export const route = (a, b) => [a, ...(a.room === b.room ? [] : [...[...(DOORS[a.room] ?? [])].reverse(), ...(DOORS[b.room] ?? [])].map(([x, z]) => ({ x, y: 1.55, z }))), b];

/** How it waits: update(dt, far, last) says 'call' now and then, less and less often, and 'go' when he is near. From the `last` place it does not go. */
export function createWait() {
  let [age, left, calls] = [0, 0, 0];
  return {
    /** It has just landed. */
    start: () => ([age, left, calls] = [0, 0.8, 0]),
    /** 1 the first time that it calls, then less and less. */
    get loud() {
      return 1 / Math.max(1, calls);
    },
    update(dt, far, last) {
      age += dt;
      if (age > 1.2 && far < NEAR && !last) return 'go';
      if ((left -= dt) > 0) return null;
      left = Math.min(90, CALL * 1.4 ** calls++);
      return 'call';
    },
  };
}

// ------------------------------------------------------------------ what it looks like
const [FEATHER, IRON, STEEL, OLD, OAK, FLAME, SILVER, GOLD, CYAN] = [88, 3, 1, 7, 59, 25, 56, 57, 50]; // strips of the table in kit.js
const COLOURS = { [FEATHER]: ['#8fa4f4', '#3a4390', '#1b1f4a', '#0c0d22'] };

/** A pointed box along z: each ring is [z, width, height, y of its middle]. */
function spike(rings, strip, [x0, y0] = [0, 0]) {
  const at = rings.map(([z, w, h, y]) => [[-w, h], [w, h], [w, -h], [-w, -h]].map(([a, b]) => [(x0 + a / 2) * 2, (y0 + y + b / 2) * 2, z * 2]));
  const faces = [];
  for (let i = 1; i < at.length; i++) for (let k = 0; k < 4; k++) faces.push({ points: [at[i - 1][k], at[i][k], at[i][(k + 1) % 4], at[i - 1][(k + 1) % 4]], strip, shade: [30, 120, 210, 120][k] });
  return [...faces, { points: at.at(-1).slice().reverse(), strip, shade: 120 }];
}

function pieces(kit) {
  const p = kit.pieces;
  if (p.crowbody) return;
  p.crowbody = sculpt([[-0.12, 0.16, 0, 0.062, 0, 0.175, 0, 0.098], [0, 0.175, 0, 0.098, 0.075, 0.22, 0, 0.1], [0.075, 0.235, 0, 0.085, 0.105, 0.3, 0, 0.068]], FEATHER, { step: 0.028, melt: 0.05 });
  // the head, from the neck: a cap of feathers, two bright eyes, the beak
  p.crowhead = sculpt([[0.005, 0.03, 0, 0.083, 0.035, 0.036, 0, 0.074], [-0.03, 0.075, 0, 0.05, -0.08, 0.1, 0, 0.018]], FEATHER, { step: 0.026, melt: 0.04 });
  p.crowface = madeOf([
    ...[-1, 1].flatMap((s) => [...block([s * 0.062, 0.05, 0.062], [0.026, 0.046, 0.042], IRON, { edge: 0, shade: 255, turn: s * -0.25 }), ...block([s * 0.071, 0.054, 0.068], [0.014, 0.026, 0.026], FLAME, { edge: 0, shade: 20, turn: s * -0.25 })]),
    ...spike([[0.07, 0.066, 0.042, 0.036], [0.15, 0.046, 0.036, 0.032], [0.225, 0.014, 0.018, 0.002]], STEEL),
    ...spike([[0.07, 0.054, 0.026, 0.004], [0.19, 0.02, 0.016, 0]], SILVER),
  ]);
  p.crowtail = madeOf([-0.3, 0, 0.3].flatMap((a) => block([-Math.sin(a) * 0.11, a ? 0 : 0.008, -Math.cos(a) * 0.11], [0.062, 0.014, 0.24], FEATHER, { edge: 0, turn: a, shade: 170 })));
  p.crowlegs = madeOf([-1, 1].flatMap((s) => [...block([s * 0.045, 0.055, -0.005], [0.02, 0.12, 0.02], IRON, { edge: 0, shade: 40 }), ...block([s * 0.045, 0.009, 0.02], [0.05, 0.018, 0.075], IRON, { edge: 0, shade: 60 })]));
  // a wing along x, the front edge towards +z: the arm, then the hand with five fingers
  const feather = (a, long, wide, y, x = 0, z = 0) => block([x + (Math.cos(a) * long) / 2, y, z - (Math.sin(a) * long) / 2], [long, 0.012, wide], FEATHER, { edge: 0, turn: a, shade: 175 + y * 1500 });
  p.crowarm = madeOf([...block([0.09, 0, 0.015], [0.2, 0.034, 0.07], FEATHER, { edge: 0.012, shade: 150 }), ...[0, 1, 2, 3].flatMap((i) => feather(1.45, 0.17 + i * 0.008, 0.062, -0.004 - (i % 2) * 0.008, 0.03 + i * 0.048, 0.01))]);
  p.crowhand = madeOf([...block([0.05, 0, 0.012], [0.12, 0.03, 0.055], FEATHER, { edge: 0.01, shade: 150 }), ...[0.16, 0.48, 0.8, 1.1, 1.38].flatMap((a, i) => feather(a, 0.29 - i * 0.024, 0.05, -0.004 - (i % 2) * 0.008, 0.02, 0.012))]);
  p.crowcoin = turned([[0, -0.016, GOLD], [0.11, -0.016, GOLD], [0.11, 0.016, GOLD], [0, 0.016, GOLD]], 10);
}

// The bones: [name, parent, x, y, z] when it stands with open wings, looking at +z. And what hangs on them.
const BONES = [['body', null, 0, 0.16, 0], ['legs', null, 0, 0.11, 0], ['head', 'body', 0, 0.295, 0.1], ['tail', 'body', 0, 0.165, -0.13], ['armL', 'body', 0.07, 0.24, 0.05], ['handL', 'armL', 0.255, 0.24, 0.05], ['armR', 'body', -0.07, 0.24, 0.05], ['handR', 'armR', -0.255, 0.24, 0.05], ['coin', 'head', 0, 0.295, 0.32], ['key', 'head', 0, 0.29, 0.31]];
const PARTS = [['crowbody', 'body', { turn: -Math.PI / 2 }, true], ['crowlegs', 'legs', {}, true], ['crowhead', 'head', { turn: -Math.PI / 2 }], ['crowface', 'head'], ['crowtail', 'tail'], ['crowarm', 'armL'], ['crowhand', 'handL'], ['crowarm', 'armR', { scale: [-1, 1, 1] }], ['crowhand', 'handR', { scale: [-1, 1, 1] }], ['crowcoin', 'coin', { lean: [0, Math.PI / 2] }], ['key', 'key', { scale: 0.42, turn: Math.PI / 2, strips: { 1: GOLD } }]];

/** Its body: one skin over these bones, drawn once. */
function createBody(kit) {
  pieces(kit);
  const [root, bones, batch, skin] = [new THREE.Group(), {}, new KitBatch(kit), []];
  for (const [name, parent, x, y, z] of BONES) {
    const b = (bones[name] = new THREE.Bone());
    const from = BONES.find(([n]) => n === parent) ?? [0, 0, 0, 0, 0];
    b.position.set(x - from[2], y - from[3], z - from[4]);
    b.userData.rest = b.position.clone();
    (bones[parent] ?? root).add(b);
  }
  for (const [piece, bone, more, stays] of PARTS) {
    const i = BONES.findIndex(([n]) => n === bone);
    const [, , x, y, z] = stays ? [0, 0, 0, 0, 0] : BONES[i];
    batch.add(piece, x, y, z, more);
    for (let k = 0; k < kit.pieces[piece].strip.length; k++) skin.push(i, 0, 0, 0);
  }
  const g = batch.build();
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(skin, 4));
  g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(skin.map((_, i) => (i % 4 ? 0 : 255)), 4, true));
  const mesh = new THREE.SkinnedMesh(g, solid({ map: palette(COLOURS), palette: true, hero: 1 }));
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(Object.values(bones)), new THREE.Matrix4());
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.25, 0), 0.75);
  mesh.layers.set(LAYER.mover);
  return { root, bones };
}

/** A ring of twigs with all that it has stolen inside. */
function nestShape(kit) {
  const random = rng(5);
  const twigs = Array.from({ length: 34 }, (_, i) => {
    const [a, k] = [i * 2.4, i / 34];
    const r = 0.17 + k * 0.1;
    return block([Math.sin(a) * r, 0.025 + k * 0.15, Math.cos(a) * r], [0.24 + random() * 0.14, 0.024, 0.026], i % 3 ? OAK : OLD, { edge: 0, shade: 40 + random() * 130, turn: a + (random() - 0.5) * 0.9, roll: (random() - 0.5) * 0.5 });
  }).flat();
  const ring = turned([[0.13, 0, SILVER], [0.18, 0, SILVER], [0.18, 0.05, SILVER], [0.13, 0.05, SILVER], [0.13, 0, SILVER]], 12);
  kit.pieces.nest ??= madeOf([...twigs, ...block([0, 0.03, 0], [0.34, 0.05, 0.34], OLD, { shade: 200 })]);
  kit.pieces.silverring ??= ring;
  kit.pieces.stolengem ??= turned([[0, 0, CYAN], [0.12, 0.12, CYAN], [0, 0.3, CYAN]], 5);
  return [
    new KitBatch(kit).add('nest', 0, 0, 0),
    [['coin', 0.09, 0.13, 0.08, { lean: [0.5, 0.2], scale: 1.05 }], ['coin', -0.08, 0.12, 0.1, { lean: [-0.4, 0.5], scale: 1.05 }], ['coin', 0.02, 0.15, -0.05, { lean: [1.1, 0], scale: 1.05 }], ['coin', -0.11, 0.14, -0.06, { lean: [0.9, -0.6], scale: 1.05 }], ['silverring', 0.12, 0.17, -0.02, { lean: [1.2, 0.5], scale: 1.1 }], ['stolengem', -0.03, 0.12, 0.02, { lean: [0.3, 0.4], scale: 1.1 }], ['key', -0.02, 0.2, 0.09, { scale: 0.44, turn: 0.5, lean: [0, 0.7], strips: { 1: GOLD } }]],
  ];
}

export function createCrow({ scene, world, grid, kit, cut, bursts, hero, props, quests, calm }) {
  const random = Math.random;
  const { root, bones } = createBody(kit);
  root.scale.setScalar(1.35);
  scene.add(root);
  const slotOf = (p) => (p.wall ? cut.side(p.room, p.wall).slot : p.on ? (cut.tops().find((t) => Math.hypot(t.x - p.x, t.z - p.z) < 0.5)?.slot ?? 0) : 0);
  const places = WAY.map((p) => ({ ...p, slot: slotOf(p) }));

  // ---- the nest: always there, for who looks up
  const [batch, loot] = nestShape(kit);
  const twigs = batch.items[0].piece.index.length;
  for (const [name, x, y, z, more] of loot) batch.add(name, x, y, z, more);
  const slot = places.at(-1).slot;
  for (const it of batch.items) it.slot = slot;
  const nest = new THREE.Mesh(batch.build(), solid({ map: palette(), palette: true }));
  nest.position.set(SHELF.x, SHELF.y, SHELF.z);
  nest.rotation.order = 'YXZ';
  nest.layers.set(LAYER.solid);
  scene.add(nest);
  let tipped = 0; // 0 as it was, 1 over the edge and empty
  const tip = (k) => {
    nest.position.set(SHELF.x, SHELF.y + 0.1 * Math.sin(Math.PI * k), SHELF.z + 0.24 * k);
    nest.rotation.x = k * 1.15;
  };
  const empty = () => nest.geometry.setDrawRange(0, twigs);
  if (quests.has('crow')) (tipped = 1), tip(1), empty();

  // ---- what it is doing
  const wait = createWait();
  const at = root.position;
  let step = -1; // of the way, -1 before it comes, WAY.length when it is a friend
  let doing = 'away'; // 'away', 'fly', 'stand'
  let next = quests.has('crow') ? AGAIN[0] : FIRST; // seconds of play until it comes
  let to = null; // the place where it stands, or where it goes
  let air = null; // { curve, t, long }
  let item = null; // what one can do at the nest
  let still = 0; // seconds since it landed
  let stays = 0; // how long a friend stays
  let facing = 0;
  // how it holds itself: each of these goes towards what it should be
  const now = { open: 0, pitch: 0, yaw: 0, tilt: 0, nod: 0 };
  const goal = { yaw: 0, tilt: 0, nod: 0 };
  let look = 0; // seconds until it moves its head
  let hop = -1; // seconds since it jumped
  let calling = 9; // seconds since it called
  let flap = 0;
  if (quests.has('crow')) step = WAY.length;

  const show = (on) => (root.visible = on);
  const carry = (what) => ['coin', 'key'].forEach((n) => bones[n].scale.setScalar(n === what ? 1 : 0.001));
  carry(quests.has('crow') ? 'key' : null);
  show(false);
  const far = () => Math.hypot(at.x - hero.x, at.z - hero.z);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const v = new THREE.Vector3();
  const inPicture = (camera, x, y, z) => (v.set(x, y, z).project(camera), v.z < 1 && Math.abs(v.x) < 0.72 && Math.abs(v.y) < 0.8);

  /** Its voice comes from farther away than it is: that is how it gets quieter. */
  function call(loud) {
    calling = 0;
    const k = Math.min(3, 0.8 + 0.5 / loud);
    sfx.caw({ x: hero.x + (at.x - hero.x) * k, z: hero.z + (at.z - hero.z) * k });
  }
  function fly(points, place) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x, p.y, p.z)), false, 'centripetal');
    air = { curve, t: 0, long: curve.getLength() / AIR + 0.5 };
    to = place;
    doing = 'fly';
    show(true);
    sfx.wings(at);
  }
  const place = (p) => ({ ...p, y: p.y - drops.value[p.slot ?? 0] });
  function go() {
    step++;
    const from = { ...to, x: at.x, y: at.y, z: at.z };
    fly(route(from, place(places[step])), places[step]);
  }
  /** It comes down from the sky, over the shoulder of the visitor. */
  function arrive(p, camera) {
    const [dx, dz] = [p.x - camera.position.x, p.z - camera.position.z];
    at.set(p.x - dx * 0.75, 5.5, p.z - dz * 0.75);
    facing = Math.atan2(dx, dz);
    const end = place(p);
    fly([at, { x: p.x - dx * 0.3, y: 3.4 + end.y * 0.3, z: p.z - dz * 0.3 }, end], p);
  }
  function leave() {
    const a = random() * 6;
    fly([at, { x: at.x + Math.sin(a) * 2, y: at.y + 2, z: at.z + Math.cos(a) * 2 }, { x: at.x + Math.sin(a) * 6, y: 7, z: at.z + Math.cos(a) * 6 }], null);
    next = AGAIN[0] + random() * (AGAIN[1] - AGAIN[0]);
  }

  // ---- the end of the way: a shelf that nobody looks at, and all the gold it wanted
  function offer() {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.8, 0.7));
    hit.position.set(SHELF.x + 0.3, SHELF.y + 0.3, SHELF.z);
    hit.updateMatrixWorld();
    item = { id: 'nest', x: SHELF.x, z: 15.6, high: 3.3, radius: 1.9, prompt: () => T('prompts.nest'), hit, sound: 'shelf', action: open };
    props.items.unshift(item); // before the books of that shelf, which are in the same place
  }
  function open() {
    if (tipped) return;
    tipped = 0.001;
    props.items.splice(props.items.indexOf(item), 1);
    sfx.scatter(SHELF);
    bursts.pieces(SHELF.x, SHELF.y + 0.2, SHELF.z + 0.2, ['#7b5b49', '#665876', '#46322f'], 14, { size: 0.05, force: 0.7 });
  }
  function pour() {
    empty();
    carry('key');
    const [x, y, z] = [SHELF.x, SHELF.y + 0.15, SHELF.z + 0.6];
    bursts.sparks(x, y, z, ['#fff6c0', '#ffd257', '#8af0ff'], 26, { force: 0.8, up: 0.6, long: 1 });
    bursts.pieces(x, y, z, ['#f6f8ff', '#c6cfe8', '#8af0ff'], 6, { size: 0.07, force: 0.6 });
    quests.tell('coins', { x, y, z, n: 20 });
    quests.finish('crow', { x: SHELF.x, y: 1.7, z: 15.3 });
    call(1);
    [step, stays, still] = [WAY.length, 9, 0];
  }

  /** The bones, from the few numbers of `now`. */
  function pose(dt, flies) {
    const k = (speed) => 1 - Math.exp(-dt * speed);
    now.open += ((flies ? 1 : hop >= 0 || calling < 0.9 ? 0.32 : 0) - now.open) * k(flies ? 16 : 12);
    now.pitch += ((flies ? 0.12 : -0.34) - now.pitch) * k(9);
    for (const n of ['yaw', 'tilt', 'nod']) now[n] += ((flies ? 0 : goal[n]) - now[n]) * k(26); // quick, like all birds
    const beat = calm.matches ? 0.25 : Math.sin(flap);
    const late = calm.matches ? 0 : Math.sin(flap - 1.1);
    const o = now.open;
    for (const [side, arm, hand] of [[1, bones.armL, bones.handL], [-1, bones.armR, bones.handR]]) {
      arm.quaternion.slerpQuaternions(FOLDED[side], v4.setFromEuler(euler.set(0, side * 0.12, side * (0.12 + beat * 0.8 * o))), o);
      arm.scale.set(0.86 + 0.14 * o, 1 + 0.5 * (1 - o), 0.62 + 0.38 * o);
      hand.quaternion.setFromEuler(euler.set(0, side * -0.18 * (1 - o), side * (late * 0.6 * o)));
      hand.scale.set(0.72 + 0.28 * o, 1, 0.55 + 0.45 * o);
    }
    const cry = calling < 0.9 ? Math.max(0, Math.sin((calling / 0.45) * Math.PI)) : 0;
    bones.body.rotation.x = now.pitch + cry * 0.3;
    bones.body.position.y = bones.body.userData.rest.y - (flies ? beat * 0.03 : cry * 0.03);
    bones.head.rotation.set(-now.pitch * 0.8 + now.nod - cry * 0.55, now.yaw, now.tilt, 'YXZ');
    bones.head.position.z = bones.head.userData.rest.z + cry * 0.04;
    bones.tail.rotation.x = (flies ? -0.14 : 0.22) + cry * 0.4;
    bones.tail.scale.x = 0.55 + 0.75 * o;
    bones.legs.scale.y = 1 - 0.75 * o * (flies ? 1 : 0);
  }

  return {
    /** For photos and tests: now, or at once at this step of the way (4 is the nest). */
    come(k = -1) {
      if (k < 0) return (next = 0);
      step = k;
      to = places[k];
      const p = place(to);
      at.set(p.x, p.y, p.z);
      carry(k > 1 ? 'coin' : null);
      land();
    },
    get here() {
      return { step, doing, x: at.x, y: at.y, z: at.z };
    },
    around: () => (item && !tipped ? [{ x: SHELF.x, z: SHELF.z + 0.1, r: 0.35 }] : []),
    strike(who, way) {
      if (doing === 'stand' && step >= WAY.length && to.y === 0 && reaches(who, way, at.x, at.z, 0.3)) leave(); // a friend is only frightened
      if (!item || tipped || !reaches(who, way, SHELF.x, SHELF.z + 0.1, 0.35)) return 0;
      open();
      return 0.5;
    },
    rehearse: (on) => show(on || doing !== 'away'),
    update(t, dt, { camera, room, playing }) {
      if (tipped && tipped < 1) {
        const before = tipped;
        tipped = Math.min(1, tipped + dt / 0.55);
        tip(tipped * tipped * (2.6 - 1.6 * tipped)); // over the edge, and a little back
        if (before < 0.6 && tipped >= 0.6) pour();
      }
      if (doing === 'away') {
        if (!playing || (next -= dt) > 0) return;
        next = 0.5; // if this is not the moment, it looks again soon
        if (step < 0) {
          if (room !== 'entrance') return;
          const all = HALL.map(([x, z]) => ({ ...WAY[0], x, z })).map((p) => ({ ...p, slot: slotOf(p) })).filter((p) => drops.value[p.slot] < 0.1 && Math.hypot(p.x - hero.x, p.z - hero.z) > NEAR + 0.3 && inPicture(camera, p.x, 2.2, p.z));
          if (!all.length) return;
          places[0] = all.sort((a, b) => Math.hypot(a.x - hero.x, a.z - hero.z) - Math.hypot(b.x - hero.x, b.z - hero.z))[0];
          step = 0;
          return arrive(places[0], camera);
        }
        if (!room || world.hidden[room]) return;
        const a = random() * 6.28;
        const p = { room, x: hero.x + Math.sin(a) * 3, y: 0, z: hero.z + Math.cos(a) * 3 };
        if (grid.roomAt(Math.round(p.x), Math.round(p.z)) !== room || grid.hitsProp(p.x, p.z, 0.35) || !inPicture(camera, p.x, 0.2, p.z)) return;
        stays = 16 + random() * 12;
        return arrive(p, camera);
      }

      if (doing === 'fly') {
        air.t += dt;
        const u = Math.min(1, air.t / air.long);
        const k = u * (0.55 + u * (1.35 - 0.9 * u)); // it speeds up, and brakes before it lands
        air.curve.getPointAt(k, v);
        const [dx, dz] = [v.x - at.x, v.z - at.z];
        if (Math.hypot(dx, dz) > 1e-4) {
          const turn = wrap(Math.atan2(dx, dz) - facing);
          facing += turn * Math.min(1, dt * 9);
          root.rotation.z = -Math.max(-0.6, Math.min(0.6, turn * 1.4));
        }
        at.copy(v);
        flap += dt * (u < 0.2 || u > 0.8 ? 30 : 19);
        if (u === 1) {
          if (to) land();
          else (doing = 'away'), show(false);
        }
        root.rotation.y = facing;
        return pose(dt, doing === 'fly');
      }

      // ---- it stands
      still += dt;
      calling += dt;
      at.set(at.x, place(to).y, at.z);
      const d = far();
      const last = step === WAY.length - 1;
      if (step < WAY.length) {
        const said = playing ? wait.update(dt, d, last) : null; // it waits also while he reads
        if (said === 'go') return go();
        if (said === 'call' && d < 11) call(wait.loud);
      } else if ((stays -= dt) < 0 || d > 8 || (to.y === 0 && d < 1.1)) return leave();
      if (d > 14) return; // nobody sees it
      const other = places[step + 1] ?? hero;
      if ((look -= dt) < 0) {
        look = 0.35 + random() * 1.1;
        const eye = last ? (random() < 0.5 ? nest.position : hero) : random() < 0.62 ? hero : other;
        const turn = wrap(Math.atan2(eye.x - at.x, eye.z - at.z) - facing);
        goal.yaw = Math.max(-1.3, Math.min(1.3, turn));
        goal.tilt = random() < 0.3 ? (random() - 0.5) * 0.9 : 0;
        goal.nod = eye === hero && to.y > 1 ? 0.3 : 0;
        if (Math.abs(turn) > 1.1 || random() < (last ? 0.75 : 0.12)) (hop = 0), (goal.turn = turn);
        if (to.room === 'treasury' && still > 1.6 && step === 1) carry('coin'); // it has found what it came for
      }
      let up = 0;
      if (hop >= 0) {
        hop += dt;
        const k = Math.min(1, hop / 0.26);
        up = Math.sin(Math.PI * k) * (last ? 0.17 : 0.09);
        const part = goal.turn * Math.min(1, dt * 12);
        facing += part;
        goal.turn -= part;
        goal.yaw -= part;
        if (k === 1) hop = -1;
      }
      flap += dt * 24;
      at.y += up;
      root.rotation.set(0, facing, 0);
      pose(dt, false);
    },
  };

  function land() {
    doing = 'stand';
    show(true);
    still = 0;
    look = 0.2;
    wait.start();
    if (to.y > 0) sfx.wings(at);
    if (step === WAY.length - 1 && !item) offer();
  }
}

// Folded: what pointed aside points back, the front edge goes down, the upper side looks outwards
const FOLDED = Object.fromEntries([1, -1].map((s) => [s, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.06, -0.2 * s, -s).normalize(), new THREE.Vector3(s, 0, 0.06), new THREE.Vector3(0, -1, 0.2)))]));
const euler = new THREE.Euler();
const v4 = new THREE.Quaternion();
