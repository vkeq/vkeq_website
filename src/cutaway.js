import { ROOMS, CORRIDORS } from './map.js';
import { drops } from './render.js';

// The camera turns all around, so what stands between it and the hero sinks into the ground:
// - a wall stands only while the camera and the hero are both on the side it faces, else a low stub is left;
//   the two of a passage go also when the passage lies between hero and camera: they would fill the corners of the picture;
// - a pillar (or anything given to `add`) sinks while it covers the hero, or while it is so near that it covers the room.
// Each of them has a slot: the shader lowers every point that carries that number (see drops in render.js).
// Nothing here draws, so scripts/check.mjs can test it.

export const TALL = 2;
export const STUB = 0.35;
export const GONE = 3.4; // what hangs over a passage sinks completely, or it would lie across it

const TURN = { north: 0, south: Math.PI, west: Math.PI / 2, east: -Math.PI / 2 }; // how to turn a model that looks south

/** The four walls of each room and the two of each corridor. `at` is where the face is, `inside` which way it looks, `way` where a corridor goes. */
export function wallSides() {
  const sides = [];
  const add = (room, name, axis, at, inside, from, to, way) => sides.push({ room, name, axis, at, inside, from, to, way, turn: TURN[name] });
  for (const r of ROOMS) {
    add(r.id, 'north', 'z', r.z0 - 0.5, 1, r.x0 - 0.5, r.x1 + 0.5);
    add(r.id, 'south', 'z', r.z1 + 0.5, -1, r.x0 - 0.5, r.x1 + 0.5);
    add(r.id, 'west', 'x', r.x0 - 0.5, 1, r.z0 - 0.5, r.z1 + 0.5);
    add(r.id, 'east', 'x', r.x1 + 0.5, -1, r.z0 - 0.5, r.z1 + 0.5);
  }
  CORRIDORS.forEach((c, i) => {
    if (c.z1 - c.z0 >= c.x1 - c.x0) {
      // runs north-south: its walls are at its sides, between the walls of the two rooms
      add('passage' + i, 'west', 'x', c.x0 - 0.5, 1, c.z0, c.z1, 'z');
      add('passage' + i, 'east', 'x', c.x1 + 0.5, -1, c.z0, c.z1, 'z');
    } else {
      add('passage' + i, 'north', 'z', c.z0 - 0.5, 1, c.x0, c.x1, 'x');
      add('passage' + i, 'south', 'z', c.z1 + 0.5, -1, c.x0, c.x1, 'x');
    }
  });
  return sides;
}

/** The point [x, z] on a wall, `along` it and `out` of it into the room. */
export const onWall = (side, along, out = 0) => (side.axis === 'z' ? [along, side.at + side.inside * out] : [side.at + side.inside * out, along]);

/** Does this wall stay up? `slack` keeps it from changing its mind at every step along the line. */
export const stands = (side, hero, eye, slack = 0) =>
  (hero[side.axis] - side.at) * side.inside > -slack && (eye[side.axis] - side.at) * side.inside > -slack && !(side.way && between(side, hero[side.way], eye[side.way], slack));
const between = ({ from, to }, hero, eye, slack) => (hero < from - 0.5 - slack && eye > from) || (hero > to + 0.5 + slack && eye < to);

/** Is a round thing (radius r, height h) in the way, seen from `eye`? */
export function covers(thing, hero, eye) {
  const ex = eye.x - hero.x;
  const ez = eye.z - hero.z;
  const far = Math.hypot(ex, ez) || 1;
  const along = ((thing.x - hero.x) * ex + (thing.z - hero.z) * ez) / far; // how far from the hero, towards the camera
  const aside = Math.abs((thing.x - hero.x) * ez - (thing.z - hero.z) * ex) / far;
  if (along < 0.1) return false;
  if (thing.h > 1.3 && along > 2 && aside < (far - along) * 0.5 + thing.r) return true; // tall, in the foreground
  return aside < thing.r + 0.4 && thing.h > 0.15 + (along * eye.y) / far; // the line of sight to the feet passes under its top
}

/**
 * The floor under a ray from the camera (o + d * t). A tap on a wall that stands means the floor in front of it,
 * not the room behind. `tall(x, z)`: how high the wall on that tile is now.
 * Returns { x, z, t, wall } or null, `wall` = a wall stopped it.
 */
export function castFloor(o, d, grid, tall) {
  if (d.y > -1e-3) return null;
  const end = -o.y / d.y;
  const step = 0.08 / Math.max(1e-3, Math.hypot(d.x, d.z));
  let front = null;
  for (let t = 0; t < end; t += step) {
    const x = o.x + d.x * t;
    const z = o.z + d.z * t;
    if (grid.isFloor(Math.round(x), Math.round(z))) front = { x, z };
    else if (o.y + d.y * t < tall(Math.round(x), Math.round(z))) return front && { ...front, t, wall: true };
  }
  return { x: o.x + d.x * end, z: o.z + d.z * end, t: end, wall: false };
}

export function createCutaway() {
  const things = [{ slot: 0 }];
  const followers = [];
  const slot = (thing) => {
    if (things.length >= drops.value.length) throw new Error('too many things that sink: raise SLOTS in src/render.js');
    thing.slot = things.length;
    thing.up = true;
    things.push(thing);
    return thing.slot;
  };
  const sides = wallSides();
  sides.forEach(slot);
  const side = (room, name) => sides.find((s) => s.room === room && s.name === name);

  return {
    sides,
    side,
    /** Something that goes with one or more walls: it stays up while one of them does. Returns the slot to build it with. `inside`: it comes so far into the room, and goes as soon as the camera is that near to the wall. */
    like: (walls, depth = TALL - STUB, inside = 0) => slot({ like: walls, depth, inside }),
    /** Anything tall inside a room: it sinks when it is in the way. Returns its slot. */
    add: (x, z, r, h, stub = 0.14) => slot({ x, z, r, h, depth: h - stub }),
    /** The tops of the tall things, where bats sit. Not the statues, which are 1.5 high: a bat on the head of the bear is a hat. */
    tops: () => things.filter((t) => t.h > 1.5).map(({ x, z, h, slot }) => ({ x, y: h, z, slot })),
    /** An object that is not in a batch, but sinks like one that has this slot. */
    follow: (object, slot) => followers.push({ object, slot, y: object.position.y }),
    /** How high the wall on this tile is now (0 where there is none). */
    tall(x, z) {
      let h = 0;
      for (const s of sides) {
        const across = s.axis === 'x' ? x : z;
        const along = s.axis === 'x' ? z : x;
        if (across === s.at - s.inside * 0.5 && along > s.from - 1 && along < s.to + 1) h = Math.max(h, TALL - drops.value[s.slot]);
      }
      return h;
    },
    /** Call every frame. `now`: no animation (photos, first frame). */
    update(dt, hero, eye, now = false) {
      const k = now ? 1 : 1 - Math.exp(-dt * 11);
      for (const t of things) {
        if (!t.slot) continue;
        if (t.at !== undefined) t.up = stands(t, hero, eye, t.up ? 0.12 : 0);
        else if (t.like) t.up = t.like.some((s) => s.up && (!t.inside || (eye[s.axis] - s.at) * s.inside > t.inside - (t.up ? 0.12 : 0)));
        else t.up = !covers(t, hero, eye);
        const goal = t.up ? 0 : (t.depth ?? TALL - STUB);
        drops.value[t.slot] += (goal - drops.value[t.slot]) * k;
      }
      for (const f of followers) f.object.position.y = f.y - drops.value[f.slot];
    },
  };
}
