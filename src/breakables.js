import * as THREE from 'three';
import { KitBatch, palette } from './kit.js';
import { LAYER, solid } from './render.js';
import { turned } from './shapes.js';
import { reaches } from './stroke.js';

// Barrels, crates and vases that the katana breaks, and the coins that jump out.
// They come back while nobody looks: when the hero is in another room, some time later.

const LOOKS = {
  barrel: { piece: 'barrel_small', scale: 1.15, r: 0.28, tall: 0.55, coins: [1, 3], pieces: ['#c9713c', '#a9552f', '#6e2f26', '#8a86a8'], sound: 'wood' },
  crate: { piece: 'box_small', scale: 1.1, r: 0.29, tall: 0.5, coins: [1, 4], pieces: ['#d58446', '#a9552f', '#6e2f26', '#8a86a8'], sound: 'wood' },
  vase: { piece: 'vase_clay', scale: 1, r: 0.2, tall: 0.45, coins: [2, 5], pieces: ['#e79a55', '#c9713c', '#4aa0f0', '#9b4a31'], sound: 'clay' },
  urn: { piece: 'vase_violet', scale: 1.1, r: 0.21, tall: 0.5, coins: [2, 5], pieces: ['#8848dc', '#c79aff', '#f5c542', '#41139a'], sound: 'clay' },
};
const BACK = 25; // seconds before a broken thing can come back
const COINS = 48;

/** changed(): something still has gone or come back, so the shadows must be drawn again. */
export function createBreakables(scene, kit, grid, bursts, { changed, coin, random = Math.random }) {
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

  const place = (t, up) => {
    at.set(t.x, 0, t.z);
    drawn[t.kind].setMatrixAt(t.i, m.compose(at, q.setFromEuler(e.set(0, t.turn, 0)), size.setScalar(up ? LOOKS[t.kind].scale : 0)));
    drawn[t.kind].instanceMatrix.needsUpdate = true;
  };
  const stand = (t) => {
    t.gone = 0;
    t.box = grid.addCollider(t.x, t.z, t.r);
    place(t, true);
  };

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
        things.push({ ...t, kind, i: same, r: LOOKS[kind].r, room: grid.roomAt(Math.round(t.x), Math.round(t.z)), gone: 0 });
      }
      for (const kind of Object.keys(LOOKS)) {
        const n = things.filter((t) => t.kind === kind).length;
        if (!n) continue;
        drawn[kind] = new THREE.InstancedMesh(new KitBatch(kit).add(LOOKS[kind].piece, 0, 0, 0).build(), stone, n);
        drawn[kind].layers.set(LAYER.solid);
        scene.add(drawn[kind]);
      }
      things.forEach(stand);
    },
    /** Breaks everything the stroke reaches. Returns the broken things. */
    strike(hero, facing, now) {
      const hit = things.filter((t) => !t.gone && reaches(hero, facing, t.x, t.z, t.r));
      for (const t of hit) {
        const look = LOOKS[t.kind];
        t.gone = now;
        t.sound = look.sound;
        grid.removeCollider(t.box);
        place(t, false);
        const d = Math.hypot(t.x - hero.x, t.z - hero.z) || 1;
        bursts.pieces(t.x, look.tall * 0.5, t.z, look.pieces, look.sound === 'wood' ? 13 : 10, { way: { x: (t.x - hero.x) / d, z: (t.z - hero.z) / d }, size: look.sound === 'wood' ? 0.13 : 0.1 });
        bursts.dust(t.x, 0.12, t.z, look.sound === 'wood' ? '#8d7488' : '#b9907c', 4);
        toss(t.x, look.tall * 0.6, t.z, look.coins[0] + Math.floor(random() * (look.coins[1] - look.coins[0] + 1)));
      }
      if (hit.length) changed();
      return hit;
    },
    /** What was broken long ago, in the rooms where the hero is not, is whole again. */
    restore(here, now) {
      const back = things.filter((t) => t.gone && t.room !== here && now - t.gone > BACK);
      back.forEach(stand);
      if (back.length) changed();
    },
    update(dt, hero) {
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
