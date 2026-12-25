import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYER, drops, solid } from './render.js';
import { reaches } from './stroke.js';

// Mice, bats and a slime. Nobody can hurt them: they run, fly or hop away from the hero.
// The first half moves them and draws nothing, so scripts/check.mjs can test it.

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Sixteen straight ways out of (c.x, c.z), each as long as it is free, at most `most` tiles. */
function ways(c, most, free, random) {
  const start = random() * Math.PI;
  return Array.from({ length: 16 }, (_, i) => {
    const a = start + (i * Math.PI) / 8;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    let d = 0;
    while (d + 0.15 <= most && free(c.x + sx * (d + 0.15), c.z + sz * (d + 0.15), c.r)) d += 0.15;
    return { x: c.x + sx * d, z: c.z + sz * d, d };
  });
}
/** The way that ends farthest from the hero without passing under his feet. */
function flee(c, most, hero, free, random) {
  let best = null;
  let most_ = -Infinity;
  for (const w of ways(c, most, free, random)) {
    if (w.d < 0.3) continue;
    const k = Math.max(0, Math.min(1, ((hero.x - c.x) * (w.x - c.x) + (hero.z - c.z) * (w.z - c.z)) / (w.d * w.d)));
    const passes = Math.hypot(c.x + (w.x - c.x) * k - hero.x, c.z + (w.z - c.z) * k - hero.z);
    const good = far(w, hero) + w.d * 0.3 - (passes < 0.55 ? 3 : 0);
    if (good > most_) [best, most_] = [w, good];
  }
  return best;
}

export const newMouse = (x, z, random) => ({ kind: 'mouse', x, z, y: 0, r: 0.12, facing: random() * 6, wait: random() * 3, goal: null, scared: false, run: 0 });
/** Returns 'squeak' when it is startled. */
export function moveMouse(c, dt, hero, free, random) {
  const near = far(c, hero);
  let said = null;
  if (near < 1.9 && !c.scared) {
    c.scared = true;
    c.goal = null;
    said = 'squeak';
  }
  if (!c.goal) {
    if (c.scared && near < 3.4) c.goal = flee(c, 3, hero, free, random);
    else if (c.scared) {
      c.scared = false;
      c.wait = 1 + random() * 2;
    } else if ((c.wait -= dt) < 0) {
      const open = ways(c, 2.6, free, random).filter((w) => w.d > 0.5);
      c.goal = open[Math.floor(random() * open.length)] ?? null;
      c.wait = 0.6 + random() * 3;
    }
  }
  c.run = 0;
  if (c.goal) {
    const speed = c.scared ? 4.2 : 1.2;
    const d = far(c, c.goal);
    const step = Math.min(d, speed * dt);
    const [nx, nz] = d > 1e-6 ? [c.x + ((c.goal.x - c.x) / d) * step, c.z + ((c.goal.z - c.z) / d) * step] : [c.x, c.z];
    if (d > 0.03) c.facing += wrap(Math.atan2(c.goal.x - c.x, c.goal.z - c.z) - c.facing) * Math.min(1, dt * 14);
    if (d < 0.03 || !free(nx, nz, c.r)) c.goal = null;
    else [c.x, c.z, c.run] = [nx, nz, speed];
  }
  return said;
}

const CROUCH = 0.2;
const FLY = 0.4;
const LAND = 0.16;
export const newSlime = (x, z, random, size = 1) => ({ kind: 'slime', x, z, y: 0, r: 0.24 * size, size, facing: random() * 6, wait: random() * 2, hop: null, t: 0, squash: 1, scared: false });
/** Hops: crouch, fly, land. `to`: somewhere it wants to go. Returns 'plop' when it lands. */
export function moveSlime(c, dt, hero, free, random, to = null) {
  const near = far(c, hero);
  if (near < 1.8) c.scared = true;
  else if (near > 3.5) c.scared = false;
  if (!c.hop) {
    if (near < 6) c.facing += wrap(Math.atan2(hero.x - c.x, hero.z - c.z) - c.facing) * Math.min(1, dt * 5); // it looks at him
    c.squash += (1 + Math.sin((c.wait + c.x) * 5) * 0.04 - c.squash) * Math.min(1, dt * 10);
    if ((c.wait -= dt * (c.scared || to ? 6 : 1)) > 0) return null;
    let w = null;
    if (to && !c.scared) {
      const d = far(c, to);
      const step = Math.min(d, 0.8);
      w = { x: c.x + ((to.x - c.x) / (d || 1)) * step, z: c.z + ((to.z - c.z) / (d || 1)) * step };
      if (!free(w.x, w.z, c.r)) w = null;
    }
    if (!w) {
      const open = ways(c, c.scared ? 1.5 : 0.9, free, random).filter((o) => o.d > 0.3);
      w = c.scared ? flee(c, 1.5, hero, free, random) : open[Math.floor(random() * open.length)];
    }
    c.wait = 0.8 + random() * 1.6;
    if (!w) return null;
    c.hop = { from: { x: c.x, z: c.z }, to: w };
    c.t = 0;
  }
  c.t += dt;
  const { from, to: goal } = c.hop;
  c.facing += wrap(Math.atan2(goal.x - from.x, goal.z - from.z) - c.facing) * Math.min(1, dt * 12);
  if (c.t < CROUCH) c.squash = 1 - 0.34 * Math.sin((c.t / CROUCH) * (Math.PI / 2));
  else if (c.t < CROUCH + FLY) {
    const k = (c.t - CROUCH) / FLY;
    c.x = from.x + (goal.x - from.x) * k;
    c.z = from.z + (goal.z - from.z) * k;
    c.y = 0.42 * 4 * k * (1 - k) * c.size;
    c.squash = 0.9 + 0.35 * Math.sin(Math.PI * k);
  } else {
    const landed = c.y > 0;
    [c.x, c.z, c.y] = [goal.x, goal.z, 0];
    const k = (c.t - CROUCH - FLY) / LAND;
    c.squash = 1 - 0.36 * Math.sin(Math.PI * Math.min(1, k));
    if (k >= 1) [c.hop, c.squash] = [null, 1];
    if (landed) return 'plop';
  }
  return null;
}

/** perches: [{ x, y, z, slot? }]. A bat sits on one of them until somebody comes close, then flies to another. */
export const newBat = (perches, i, random) => ({ kind: 'bat', at: i, x: perches[i].x, y: perches[i].y, z: perches[i].z, r: 0.25, facing: random() * 6, wait: 8 + random() * 20, fly: null, flap: 0 });
export function moveBat(c, dt, hero, perches, taken, random, startle = false) {
  const here = perches[c.at];
  if (!c.fly) {
    [c.x, c.y, c.z] = [here.x, here.y - (here.slot ? drops.value[here.slot] : 0), here.z];
    c.flap = 0;
    const near = far(c, hero);
    if (near < 9) c.wait -= dt;
    if (!(near < 1.7 || startle || c.wait < 0)) return null;
    const others = perches.map((_, i) => i).filter((i) => i !== c.at && !taken.has(i) && far(perches[i], hero) > 2.4 && far(perches[i], c) < 11);
    if (!others.length) return ((c.wait = 2), null);
    const to = others[Math.floor(random() * others.length)];
    const goal = perches[to];
    const [mx, mz] = [(c.x + goal.x) / 2, (c.z + goal.z) / 2];
    const side = (random() < 0.5 ? -1 : 1) * (0.8 + random());
    const long = Math.hypot(goal.x - c.x, goal.y - c.y, goal.z - c.z);
    c.fly = { from: { x: c.x, y: c.y, z: c.z }, goal, by: { x: mx - ((goal.z - c.z) / (long || 1)) * side * 1.4, y: Math.max(c.y, goal.y) + 0.5 + random() * 0.6, z: mz + ((goal.x - c.x) / (long || 1)) * side * 1.4 }, t: 0, long: 0.7 + long / 3.6 };
    c.at = to;
    c.wait = 8 + random() * 20;
    return 'flap';
  }
  const f = c.fly;
  f.t += dt;
  const k = Math.min(1, f.t / f.long);
  const s = k * k * (3 - 2 * k);
  const curve = (axis) => (1 - s) ** 2 * f.from[axis] + 2 * (1 - s) * s * f.by[axis] + s * s * (f.goal[axis] - (axis === 'y' && f.goal.slot ? drops.value[f.goal.slot] : 0));
  const wild = Math.sin(Math.PI * k); // it flutters on the way, not where it starts and ends
  const [nx, nz] = [curve('x') + Math.sin(f.t * 9) * 0.13 * wild, curve('z') + Math.cos(f.t * 7) * 0.13 * wild];
  if (Math.hypot(nx - c.x, nz - c.z) > 1e-4) c.facing += wrap(Math.atan2(nx - c.x, nz - c.z) - c.facing) * Math.min(1, dt * 10);
  [c.x, c.y, c.z] = [nx, curve('y') + Math.sin(f.t * 17) * 0.05 * wild, nz];
  c.flap = f.t;
  if (k >= 1) c.fly = null;
  return null;
}

// ------------------------------------------------------------------ what they look like
/** Coloured boxes joined in one shape: [x, y, z, width, height, depth, colour]. */
function boxes(list) {
  const c = new THREE.Color();
  return mergeGeometries(
    list.map(([x, y, z, w, h, d, hex]) => {
      const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).deleteAttribute('uv');
      c.set(hex);
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
      return g;
    }),
  );
}
function slimeShape() {
  const body = new THREE.LatheGeometry([[0, 0], [0.27, 0.01], [0.3, 0.08], [0.28, 0.19], [0.2, 0.3], [0.1, 0.355], [0, 0.365]].map(([x, y]) => new THREE.Vector2(x, y)), 12).deleteAttribute('uv');
  const [low, high] = [new THREE.Color('#1f8f5c'), new THREE.Color('#b8f56a')];
  const p = body.attributes.position;
  body.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => low.clone().lerp(high, Math.min(1, p.getY(i) / 0.36) ** 1.4).toArray()).flat(), 3));
  return mergeGeometries([body, boxes([[-0.09, 0.17, 0.255, 0.055, 0.085, 0.05, '#0c2418'], [0.09, 0.17, 0.255, 0.055, 0.085, 0.05, '#0c2418'], [-0.075, 0.195, 0.283, 0.022, 0.026, 0.01, '#ffffff'], [0.105, 0.195, 0.283, 0.022, 0.026, 0.01, '#ffffff'], [0, 0.11, 0.285, 0.07, 0.022, 0.02, '#0c2418'], [-0.1, 0.3, 0.1, 0.07, 0.02, 0.05, '#f4ffd8']])]);
}
const MOUSE = [
  [0, 0.085, -0.02, 0.15, 0.13, 0.22, '#8d86a8'],
  [0, 0.09, 0.13, 0.11, 0.1, 0.11, '#a49dc0'],
  [0, 0.07, 0.195, 0.05, 0.05, 0.04, '#ff9fb4'],
  [-0.055, 0.16, 0.1, 0.055, 0.06, 0.025, '#ff9fb4'],
  [0.055, 0.16, 0.1, 0.055, 0.06, 0.025, '#ff9fb4'],
  [-0.057, 0.105, 0.15, 0.014, 0.028, 0.028, '#12101c'],
  [0.057, 0.105, 0.15, 0.014, 0.028, 0.028, '#12101c'],
  [0, 0.05, -0.2, 0.028, 0.028, 0.16, '#d98aa0'],
  [0, 0.075, -0.3, 0.026, 0.026, 0.07, '#d98aa0'],
];
const BAT = [
  [0, 0.09, 0, 0.14, 0.16, 0.12, '#5a4a86'],
  [0, 0.05, 0.05, 0.09, 0.07, 0.05, '#8f7cc0'],
  [-0.045, 0.2, 0, 0.04, 0.07, 0.03, '#43366a'],
  [0.045, 0.2, 0, 0.04, 0.07, 0.03, '#43366a'],
  [-0.035, 0.12, 0.062, 0.03, 0.03, 0.012, '#ffe26a'],
  [0.035, 0.12, 0.062, 0.03, 0.03, 0.012, '#ffe26a'],
];
const WING = [
  [0.1, 0, 0, 0.13, 0.022, 0.15, '#6c5a9c'],
  [0.2, 0, 0.01, 0.1, 0.02, 0.11, '#5a4a86'],
  [0.28, 0, 0.03, 0.08, 0.02, 0.06, '#43366a'],
];

/**
 * homes: { mice: [[x, z]], slimes: [[x, z]], perches: [{ x, y, z, slot }], bats: how many }.
 * say(name, creature): a noise it makes.
 */
export function createCreatures(scene, grid, homes, say, random = Math.random) {
  const free = (x, z, r) => ![[-r, -r], [r, -r], [-r, r], [r, r]].some(([a, b]) => grid.isWall(Math.round(x + a), Math.round(z + b))) && !grid.hitsProp(x, z, r);
  const mice = homes.mice.map(([x, z]) => newMouse(x, z, random));
  const bats = Array.from({ length: Math.min(homes.bats, homes.perches.length) }, (_, i) => newBat(homes.perches, Math.floor((i * homes.perches.length) / homes.bats), random));
  // a slime that is cut goes on as two small ones, which look for each other and join again
  const slimes = homes.slimes.map(([x, z]) => ({ whole: newSlime(x, z, random), halves: null, apart: 0 }));

  const material = solid({ vertexColors: true });
  const herd = (geometry, n) => {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, n));
    mesh.count = n;
    mesh.layers.set(LAYER.mover);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const drawn = { mouse: herd(boxes(MOUSE), mice.length), bat: herd(boxes(BAT), bats.length), wing: herd(boxes(WING), bats.length * 2), slime: herd(slimeShape(), slimes.length * 2) };
  const [m, body, q, e, at, size] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(0, 0, 0, 'YXZ'), new THREE.Vector3(), new THREE.Vector3()];
  const pose = (c, w = 1, h = 1, lean = 0) => m.compose(at.set(c.x, c.y, c.z), q.setFromEuler(e.set(lean, c.facing, 0)), size.set(w, h, w));

  let startled = 0;
  return {
    /** Everything the hero could turn towards when he strikes. */
    around: () => [...mice, ...slimes.flatMap((s) => s.halves ?? [s.whole])],
    /** Nobody gets hurt: mice run, bats fly away, a slime becomes two. Returns how many felt it. */
    strike(hero, facing) {
      let n = 0;
      startled = 1;
      for (const c of mice)
        if (reaches(hero, facing, c.x, c.z, c.r)) {
          [c.scared, c.goal] = [true, flee(c, 3, hero, free, random)];
          say('squeak', c);
          n++;
        }
      for (const s of slimes) {
        const hit = (s.halves ?? [s.whole]).filter((c) => reaches(hero, facing, c.x, c.z, c.r));
        if (!hit.length) continue;
        n++;
        say('split', hit[0]);
        s.apart = 6;
        if (!s.halves) {
          const { x, z } = s.whole;
          s.halves = [0, 1].map(() => newSlime(x, z, random, 0.66));
        }
        for (const c of s.halves) {
          const w = flee(c, 1.4, hero, free, random);
          if (w) [c.hop, c.t, c.scared] = [{ from: { x: c.x, z: c.z }, to: w }, CROUCH, true];
        }
      }
      return n;
    },
    update(dt, hero, time) {
      mice.forEach((c, i) => {
        const said = moveMouse(c, dt, hero, free, random);
        if (said) say(said, c);
        c.y = c.run ? Math.abs(Math.sin(time * (c.run > 2 ? 26 : 13) + i)) * 0.035 : 0;
        drawn.mouse.setMatrixAt(i, pose(c, 1, c.run ? 1 : 1 + Math.sin(time * 9 + i * 2) * 0.05));
      });
      const taken = new Set(bats.map((c) => c.at));
      bats.forEach((c, i) => {
        const said = moveBat(c, dt, hero, homes.perches, taken, random, startled && far(c, hero) < 4);
        if (said) say(said, c);
        taken.add(c.at);
        drawn.bat.setMatrixAt(i, body.copy(pose(c, 1, 1, c.fly ? 0.5 : 0)));
        const open = c.fly ? Math.sin(c.flap * 26) * 0.85 + 0.15 : -1.25;
        for (const side of [0, 1]) drawn.wing.setMatrixAt(i * 2 + side, m.compose(at.set(side ? -0.06 : 0.06, 0.1, 0), q.setFromEuler(e.set(0, side ? Math.PI : 0, open)), size.set(c.fly ? 1 : 0.62, 1, 1)).premultiply(body));
      });
      startled = 0;
      slimes.forEach((s, i) => {
        s.apart -= dt;
        if (s.halves && s.apart < 0 && far(...s.halves) < 0.5 && s.halves.every((c) => !c.hop)) {
          const [a, b] = s.halves;
          Object.assign(s.whole, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y: 0, hop: null, wait: 1.5, squash: 0.6, facing: a.facing });
          s.halves = null;
          say('join', s.whole);
        }
        const middle = s.halves && s.apart < 0 ? { x: (s.halves[0].x + s.halves[1].x) / 2, z: (s.halves[0].z + s.halves[1].z) / 2 } : null;
        for (const k of [0, 1]) {
          const c = s.halves ? s.halves[k] : k ? null : s.whole;
          if (c) {
            const said = moveSlime(c, dt, hero, free, random, middle);
            if (said) say(said, c);
          }
          drawn.slime.setMatrixAt(i * 2 + k, c ? pose(c, c.size / Math.sqrt(c.squash), c.size * c.squash) : m.makeScale(0, 0, 0));
        }
      });
      for (const d of Object.values(drawn)) d.instanceMatrix.needsUpdate = true;
    },
  };
}
