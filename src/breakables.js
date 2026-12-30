import * as THREE from 'three';
import { KitBatch, madeOf, palette } from './kit.js';
import { LAYER, solid } from './render.js';
import { turned } from './shapes.js';
import { reaches } from './stroke.js';
import { rng } from './textures.js';

// Barrels, crates and vases that the katana breaks, and the coins that jump out.
// They come back while nobody looks: when the hero is in another room, some time later. Until then the room remembers them:
// parts of the same model lie around a dark mark on the floor.

const SHARDS = [[0, 2.1, 0, 0.42], [2.1, 3.5, 0.3, 0.72], [3.5, 5.6, 0.6, 1], [5, 6.2, 0.1, 0.5], [1, 1.8, 0.5, 0.8]];
// `rest`: what is left on the floor. Which part of the model: from this angle to that one, from this height to that one; `hoop`: only its iron
const LOOKS = {
  barrel: { piece: 'barrel_small', scale: 1.15, r: 0.28, tall: 0.55, coins: [1, 3], pieces: ['#c9713c', '#a9552f', '#6e2f26', '#8a86a8'], made: 'wood', rest: [[0.1, 1.2, 0, 0.66], [1.6, 2.2, 0.3, 1], [2.5, 3.4, 0, 1], [4, 4.6, 0, 0.5], [0.4, 5.6, 0.15, 0.36, 'hoop']] },
  crate: { piece: 'box_small', scale: 1.1, r: 0.29, tall: 0.5, coins: [1, 4], pieces: ['#d58446', '#a9552f', '#6e2f26', '#8a86a8'], made: 'wood', rest: [[-0.8, 0.8, 0, 0.62], [0.8, 2.35, 0.45, 1], [2.36, 3.92, 0, 0.3], [3.93, 5.5, 0.75, 1]] },
  vase: { piece: 'vase_clay', scale: 1, r: 0.2, tall: 0.45, coins: [2, 5], pieces: ['#e79a55', '#c9713c', '#4aa0f0', '#9b4a31'], made: 'clay', rest: SHARDS },
  urn: { piece: 'vase_violet', scale: 1.1, r: 0.21, tall: 0.5, coins: [2, 5], pieces: ['#8848dc', '#c79aff', '#f5c542', '#41139a'], made: 'clay', rest: SHARDS },
  stool: { piece: 'stool', scale: 1.15, r: 0.2, tall: 0.28, coins: [0, 1], pieces: ['#d58446', '#a9552f', '#6e2f26'], made: 'wood', like: 'crate', rest: [[0.1, 1.5, 0, 0.5], [2, 3.4, 0, 0.5], [4, 5.4, 0, 0.5]] },
  bottle: { piece: 'bottle_B_brown', scale: 1.05, r: 0.13, tall: 0.42, coins: [0, 1], pieces: ['#ffa24a', '#e06a2b', '#8c2c2a'], made: 'clay', like: 'vase', rest: [[0.2, 1.7, 0, 0.5], [2.4, 3.6, 0, 0.5], [4.2, 5.6, 0, 0.5]] },
};
const BACK = 25; // seconds before a broken thing can come back
const COINS = 48;

/** For a quest: how many things the katana has broken in this visit. */
export const breakFacts = { broken: 0 };

/** A part of a round model as it lies on the floor, its back up, seen also from inside. */
function shard({ position, index, strip, shade }, from, to, low, high, hoop) {
  const faces = [];
  const mid = (from + to) / 2;
  const [s, c] = [Math.sin(mid), Math.cos(mid)];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, d] = [index[i], index[i + 1], index[i + 2]];
    const at = [a, b, d].map((k) => [position[k * 3], position[k * 3 + 1], position[k * 3 + 2]]);
    const [x, y, z] = [0, 1, 2].map((k) => (at[0][k] + at[1][k] + at[2][k]) / 3);
    const off = Math.atan2(x, z) - mid;
    if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > (to - from) / 2 || y < low || y > high || Math.hypot(x, z) < 0.2 || (hoop && strip[a] !== 1)) continue;
    const points = hoop ? at : at.map(([x, y, z]) => [x * c - z * s, x * s + z * c, (low + high) / 2 - y]); // what looked out looks up
    const dark = (shade[a] + shade[b] + shade[d]) / 3;
    faces.push({ points, strip: strip[a], shade: dark }, { points: [...points].reverse(), strip: strip[a], shade: Math.min(255, dark + 70) });
  }
  const floor = Math.min(...faces.flatMap((f) => f.points.map((p) => p[1])));
  return madeOf(faces.map((f) => ({ ...f, points: f.points.map(([x, y, z]) => [x, y - floor, z]) })));
}

/** changed(): something still has gone or come back, so the shadows must be drawn again. */
export function createBreakables(scene, kit, grid, bursts, marks, { changed, coin, random = Math.random }) {
  kit.pieces.vase_clay ??= turned([[0.2, 0, 4], [0.36, 0.16, 9], [0.42, 0.36, 9], [0.41, 0.52, 22], [0.32, 0.68, 9], [0.18, 0.78, 9], [0.27, 0.92, 4]]);
  kit.pieces.vase_violet ??= turned([[0.24, 0, 11], [0.2, 0.1, 23], [0.38, 0.34, 11], [0.42, 0.56, 11], [0.36, 0.7, 23], [0.2, 0.84, 11], [0.25, 0.94, 23]]);
  const stone = solid({ map: palette(), palette: true, grain: 0.12 });
  const things = [];
  const drawn = {}; // kind: one mesh for all of them
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const e = new THREE.Euler();
  const tilt = new THREE.Quaternion();

  const place = (t, up) => {
    at.set(t.x, Math.hypot(t.leanX, t.leanZ) * t.r * 0.7, t.z); // it rocks on the edge of its foot, not through the floor
    q.setFromEuler(e.set(0, t.turn, 0)).premultiply(tilt.setFromEuler(e.set(t.leanZ, 0, -t.leanX)));
    drawn[t.kind].setMatrixAt(t.i, m.compose(at, q, size.setScalar(up ? LOOKS[t.kind].scale : 0)));
    drawn[t.kind].instanceMatrix.needsUpdate = true;
  };
  const stand = (t) => {
    Object.assign(t, { gone: 0, x: t.home[0], z: t.home[1], leanX: 0, leanZ: 0 });
    t.box = grid.addCollider(t.x, t.z, t.r);
    place(t, true);
  };

  // ---- what is left: one mesh for the whole dungeon, which draws only what is broken now
  let rest = null;
  let falls = 0; // seconds until the last pieces lie on the floor
  function litter() {
    const batch = new KitBatch(kit);
    const more = rng(11);
    let n = 0;
    for (const t of things) {
      t.from = n;
      const { piece, scale } = LOOKS[t.kind];
      LOOKS[t.kind].rest.forEach((part, k) => {
        const name = `rest_${t.kind}${k}`;
        const lies = (kit.pieces[name] ??= shard(kit.pieces[piece], ...part));
        let [x, z] = [t.x, t.z];
        for (let i = 0; i < 20; i++) {
          const [a, d] = [more() * 6.3, 0.12 + more() * 0.36];
          [x, z] = [t.x + Math.sin(a) * d, t.z + Math.cos(a) * d];
          if (!grid.isWall(Math.round(x), Math.round(z)) && !grid.hitsProp(x, z, 0.12)) break;
        }
        batch.add(name, x, 0.004 + k * 0.006, z, { turn: more() * 6.3, lean: [(more() - 0.5) * 0.24, (more() - 0.5) * 0.24], scale });
        n += lies.index.length;
      });
      t.to = n;
    }
    rest = new THREE.Mesh(batch.build(), solid({ map: palette(), palette: true, grain: 0.12 }));
    rest.userData.all = rest.geometry.index.array.slice();
    rest.layers.set(LAYER.flat);
    rest.frustumCulled = false;
    scene.add(rest);
    lie();
  }
  function lie() {
    const { index } = rest.geometry;
    let n = 0;
    for (const t of things) {
      if (!t.gone) continue;
      index.array.set(rest.userData.all.subarray(t.from, t.to), n);
      n += t.to - t.from;
    }
    index.needsUpdate = true;
    rest.geometry.setDrawRange(0, n);
    rest.visible = n > 0;
  }

  // ---- coins
  const gold = new THREE.InstancedMesh(new KitBatch(kit).add('coin', 0, 0, 0, { scale: 1.5 }).build(), solid({ map: palette(), palette: true }), COINS);
  gold.layers.set(LAYER.mover);
  gold.frustumCulled = false;
  scene.add(gold);
  const coins = Array.from({ length: COINS }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), age: 0, turn: 0, alive: false }));
  let next = 0;
  function toss(x, y, z, n) {
    for (let i = 0; i < n; i++) {
      const c = coins[next];
      next = (next + 1) % COINS;
      const a = random() * Math.PI * 2;
      const out = 0.5 + random() * 1.1;
      c.at.set(x, y, z);
      c.v.set(Math.cos(a) * out, 2.6 + random() * 1.8, Math.sin(a) * out);
      c.age = 0;
      c.turn = random() * 6;
      c.alive = true;
    }
  }

  return {
    things,
    toss,
    /** Once, with the list the rooms have made. */
    build(list) {
      for (const t of list) {
        // two kinds of vase, so that they do not look like copies
        const kind = t.kind === 'vase' && (Math.round(t.x) + Math.round(t.z)) % 2 ? 'urn' : t.kind;
        const same = things.filter((o) => o.kind === kind).length;
        // the same object the room has made: who has hidden something in it looks at `gone` (quests/seals.js)
        things.push(Object.assign(t, { kind, like: LOOKS[kind].like ?? kind, home: [t.x, t.z], i: same, n: things.length, r: LOOKS[kind].r, room: grid.roomAt(Math.round(t.x), Math.round(t.z)), gone: 0 }));
      }
      for (const kind of Object.keys(LOOKS)) {
        const n = things.filter((t) => t.kind === kind).length;
        if (!n) continue;
        drawn[kind] = new THREE.InstancedMesh(new KitBatch(kit).add(LOOKS[kind].piece, 0, 0, 0).build(), stone, n);
        drawn[kind].layers.set(LAYER.solid);
        scene.add(drawn[kind]);
      }
      litter();
      things.forEach(stand);
    },
    /** One that stands is somewhere else now, or leans: `leanX`, `leanZ`, radians towards east and south. See stir.js. */
    place: (t) => place(t, true),
    /** Breaks everything the stroke reaches, or whatever else `near` says. Returns the broken things. */
    strike(hero, facing, now, near = reaches) {
      const hit = things.filter((t) => !t.gone && near(hero, facing, t.x, t.z, t.r));
      for (const t of hit) {
        const look = LOOKS[t.kind];
        t.gone = now;
        grid.removeCollider(t.box);
        place(t, false);
        const d = Math.hypot(t.x - hero.x, t.z - hero.z) || 1;
        const wood = look.made === 'wood';
        bursts.pieces(t.x, look.tall * 0.5, t.z, look.pieces, wood ? 13 : 10, { way: { x: (t.x - hero.x) / d, z: (t.z - hero.z) / d }, size: wood ? 0.13 : 0.1, long: wood ? 1.8 : 1 });
        bursts.dust(t.x, 0.12, t.z, wood ? '#8d7488' : '#b9907c', 4);
        marks.stain(t.n, t, t.kind === 'crate');
        falls = 0.35;
        toss(t.x, look.tall * 0.6, t.z, look.coins[0] + Math.floor(random() * (look.coins[1] - look.coins[0] + 1)));
      }
      breakFacts.broken += hit.length;
      if (hit.length) changed();
      return hit;
    },
    /** What was broken long ago, in the rooms where the hero is not, is whole again. */
    restore(here, now) {
      const back = things.filter((t) => t.gone && t.room !== here && now - t.gone > BACK);
      for (const t of back) stand(t), marks.clean(t.n);
      if (back.length) lie(), changed();
    },
    update(dt, hero) {
      if (falls > 0 && (falls -= dt) <= 0) lie();
      let any = false;
      coins.forEach((c, i) => {
        if (c.alive) {
          any = true;
          c.age += dt;
          c.turn += dt * 5;
          const [dx, dz] = [hero.x - c.at.x, hero.z - c.at.z];
          const d = Math.hypot(dx, dz);
          if (c.age > 0.55 && d < 2.3) {
            // the hero draws them: slowly at first, then fast
            const pull = 3 + c.age * 9;
            c.at.x += (dx / (d || 1)) * Math.min(d, pull * dt);
            c.at.z += (dz / (d || 1)) * Math.min(d, pull * dt);
            c.at.y += (0.45 - c.at.y) * Math.min(1, dt * 8);
            if (d < 0.32) {
              c.alive = false;
              coin(c.at);
            }
          } else {
            c.v.y -= 11 * dt;
            for (const axis of ['x', 'z']) {
              const to = c.at[axis] + c.v[axis] * dt;
              if (axis === 'x' ? grid.isWall(Math.round(to), Math.round(c.at.z)) : grid.isWall(Math.round(c.at.x), Math.round(to))) c.v[axis] *= -0.5;
              else c.at[axis] = to;
            }
            c.at.y += c.v.y * dt;
            if (c.at.y < 0.16) {
              c.at.y = 0.16;
              c.v.set(c.v.x * 0.5, c.v.y < -0.8 ? -c.v.y * 0.42 : 0, c.v.z * 0.5);
            }
            if (c.age > 30) c.alive = false;
          }
        }
        gold.setMatrixAt(i, m.compose(c.at, q.setFromEuler(e.set(Math.PI / 2, 0, c.turn)), size.setScalar(c.alive ? Math.min(1, (30 - c.age) * 2) : 0)));
      });
      if (any || gold.visible) gold.instanceMatrix.needsUpdate = true;
      gold.visible = any;
    },
  };
}
