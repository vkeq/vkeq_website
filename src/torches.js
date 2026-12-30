import * as THREE from 'three';
import { SPAWN, findPath } from './map.js';
import { drops } from './render.js';
import { reaches } from './stroke.js';
import { sfx } from './audio.js';

// The katana puts out the torches and lights them again. In a room where all of them are out it is night: the moon gets lower and the
// light that follows the hero turns cold. When the hall and the treasure room are both dark, footprints lead from his feet to the hollow
// wall of the garden. Until then every torch that goes out shows the first of them for a moment, one more each time.

const WAY = ['entrance', 'treasury']; // the rooms between the door and the garden: 14 torches. All the 21 would be too long a hunt
const BACK = 120; // seconds after the last stroke on a torch: then they catch fire again by themselves, where nobody looks:
const FAR = 8; // in another room, at least this many tiles from the hero (their light ends before) and out of the picture
const STEP = 0.4; // tiles from a footprint to the next one
const PACE = 0.09; // seconds from a footprint to the next one
const STAY = 5; // how long the first ones are seen
const EMBERS = 0.28; // how strong a torch is just after it went out
const light = (colour, strength) => new THREE.Color(colour).multiplyScalar(strength);
// The lights of the night (the moon, from above, from below, the lantern of the hero): colder than the usual ones, less from the sky so that
// the moon draws sharp shadows, and never so low that floor, walls or hero are lost on a phone in the sun
const NIGHT = [light('#a4bcff', 0.6), light('#7486ff', 0.13), light('#43348a', 0.15), light('#9cb8ff', 0.6)];
const BROWN = [light('#6888ff', 1.12), light('#536bff', 0.17), NIGHT[2], NIGHT[3]]; // the stone of the treasure room looks cold only under a bluer moon

/** For a quest: the torches that are out now, and if the whole way to the garden is on the floor. */
export const torchFacts = { out: 0, trail: false };

/** How strong a torch burns `age` seconds after the stroke. `from`: how strong it was then. */
function burning(out, from, age) {
  if (age < 0.09) return from + ((out ? EMBERS : 1.9) - from) * (age / 0.09);
  return out ? EMBERS * Math.max(0, 1 - (age - 0.09) / 2.2) : 1 + 0.9 * Math.max(0, 1 - (age - 0.09) / 0.5) ** 2;
}

/**
 * Footprints along a line of points: { x, z, turn, foot }, left and right in turn, the last two side by side.
 * The corners are made round where `free(x, z)` says that the hero could walk there.
 */
function footprints(points, free) {
  const line = points.map(({ x, z }) => ({ x, z }));
  for (let k = 0; k < 12; k++)
    for (let i = 1; i < line.length - 1; i++) {
      const [a, b, c] = [line[i - 1], line[i], line[i + 1]];
      const [x, z] = [(a.x + b.x * 2 + c.x) / 4, (a.z + b.z * 2 + c.z) / 4];
      if (free(x, z)) line[i] = { x, z };
    }
  const steps = [];
  const put = (x, z, turn) => {
    const foot = steps.length % 2 ? 1 : -1;
    steps.push({ x: x + Math.cos(turn) * foot * 0.12, z: z - Math.sin(turn) * foot * 0.12, turn, foot });
  };
  let left = STEP; // to the next one
  let turn = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    if (long) turn = Math.atan2(b.x - a.x, b.z - a.z);
    let at = left;
    for (; at < long; at += STEP) put(a.x + ((b.x - a.x) * at) / long, a.z + ((b.z - a.z) * at) / long, turn);
    left = at - long;
  }
  const end = line.at(-1);
  put(end.x, end.z, turn);
  put(end.x, end.z, turn);
  return steps;
}

/** `look`: the lights of the night (render.js), `lantern`: the lamp that follows the hero, `calm`: nothing runs along the floor. */
export function createTorches({ camera, world, grid, hero, shrine, bursts, marks, look, lantern, calm }) {
  const { torches } = world;
  for (const t of torches) Object.assign(t, { kind: 'torch', r: 0.2, out: false, from: 1, age: Infinity, smoke: 0 });
  const lights = [look.moon.value, look.above.value, look.below.value, lantern.color];
  const usual = lights.map((c) => c.clone());
  const dark = (room) => torches.some((t) => t.room === room) && torches.every((t) => t.out || t.room !== room);
  let here = 'entrance';
  let quiet = 0; // seconds since the katana touched a torch

  const at = new THREE.Vector3();
  function unseen(t) {
    if (t.room === here || Math.hypot(t.x - hero.x, t.z - hero.z) < FAR) return false;
    at.copy(t.pos).project(camera);
    return at.z > 1 || Math.max(Math.abs(at.x), Math.abs(at.y)) > 1.4; // behind, or so far out that its light is out too
  }
  const free = (x, z) => !grid.hitsProp(x, z, 0.28) && [-0.28, 0.28].every((a) => [-0.28, 0.28].every((b) => !grid.isWall(Math.round(x + a), Math.round(z + b))));
  /** Lights up the way from the hero to the hollow wall or, if it has fallen, into the garden: `count` steps of it, for `stay` seconds. */
  function lead(count = Infinity, stay = Infinity) {
    const goal = shrine.open ? (x, z) => grid.roomAt(x, z) === 'shrine' && x === 33 : (x, z) => x === 27 && (z === 6 || z === 7);
    const start = { x: hero.x, z: hero.z };
    const from = (p) => findPath(grid, Math.round(p.x), Math.round(p.z), goal);
    const way = from(start) ?? from(SPAWN);
    if (!way) return;
    const wall = { x: way.at(-1).x, z: 6.5 };
    marks.lead(footprints([start, ...way.slice(1, -1), wall], free).slice(0, count), calm.matches ? 0 : PACE, stay);
  }
  function turn(t, out) {
    Object.assign(t, { out, from: t.lit, age: 0, smoke: 0 });
    torchFacts.out = torches.filter((o) => o.out).length;
    const all = WAY.every(dark);
    if (torchFacts.trail && !all) marks.fade();
    if (all && !torchFacts.trail) {
      lead();
      sfx.wake(hero);
    }
    torchFacts.trail = all;
  }

  return {
    /** The hero is in another room. */
    moved: (room) => (here = room),
    /** The wall has fallen: the way goes on. */
    opened: () => torchFacts.trail && lead(),
    /** The nearest torch that the stroke reaches goes out, or catches fire. Returns it. `from`: for reaches(), see stroke.js. */
    strike(facing, from = hero) {
      const far = (t) => Math.hypot(t.x - hero.x, t.z - hero.z);
      const [t] = torches.filter((t) => reaches(from, facing, t.x, t.z, t.r)).sort((a, b) => far(a) - far(b));
      if (!t) return null;
      quiet = 0;
      const y = Math.max(0.3, t.pos.y - 0.1 - drops.value[t.slot]); // on a wall that is cut away it is lower
      turn(t, !t.out);
      sfx[t.out ? 'snuff' : 'kindle'](t);
      bursts.sparks(t.x, y, t.z, ['#ffd27a', '#ff8a2e', '#ff5a1e'], t.out ? 9 : 22, t.out ? { force: 0.35, up: 0.45, long: 1.1 } : { force: 0.6, up: 1.1, long: 0.8 });
      if (t.out && !torchFacts.trail) lead(3 + torches.filter((o) => o.out && WAY.includes(o.room)).length, STAY);
      return t;
    },
    update(dt) {
      quiet += dt;
      if (torchFacts.out && quiet > BACK) for (const t of torches) if (t.out && unseen(t)) turn(t, false);
      for (const t of torches) {
        if (t.age > 3) continue;
        t.age += dt;
        t.burn(burning(t.out, t.from, t.age));
        if (!t.out || t.age > 1.7 || (t.smoke -= dt) > 0) continue;
        // a thread of smoke, thick at the beginning
        bursts.dust(t.x, Math.max(0.2, t.pos.y - 0.3 - drops.value[t.slot]), t.z, '#6d74a3', t.age < 0.1 ? 3 : 1, { size: 0.15 + t.age * 0.07, spread: 0.05, force: 0.14, up: 2.6, long: 1.6 });
        t.smoke = 0.12;
      }
      const to = !dark(here) ? usual : here === 'treasury' ? BROWN : NIGHT;
      lights.forEach((c, i) => c.lerp(to[i], 1 - Math.exp(-dt * 4.5)));
    },
  };
}
