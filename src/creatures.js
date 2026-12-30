import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYER, drops, solid } from './render.js';
import { reaches } from './stroke.js';

// Mice, bats and a slime. Nobody can hurt them: they run, fly or hop away from the hero.
// The first half moves them and draws nothing, so scripts/check.mjs can test it.

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Sixteen straight ways out of (c.x, c.z), each as long as it is free, at most `most` tiles. */
export function ways(c, most, free, random) {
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
export function flee(c, most, hero, free, random) {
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

export const newMouse = (x, z, random) => ({ kind: 'mouse', x, z, y: 0, r: 0.12, facing: random() * 6, wait: random() * 3, goal: null, scared: false, run: 0, up: 0 });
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
  // when nobody is near it sits up on its hind legs and sniffs the air
  c.up += ((!c.goal && near > 3 && c.wait > 0.5 ? 1 : 0) - c.up) * Math.min(1, dt * 7);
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
const paint = (g, colourAt) => {
  const p = g.deleteAttribute('uv').attributes.position;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => new THREE.Color(colourAt(p.getX(i), p.getY(i), p.getZ(i))).toArray()).flat(), 3));
  return g;
};
/** Coloured boxes joined in one shape: [x, y, z, width, height, depth, colour]. */
const boxes = (list) => mergeGeometries(list.map(([x, y, z, w, h, d, hex]) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), () => hex)));
/** Made on a wheel, [radius, height] from the foot to the top. */
const lathe = (profile, sides) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const blend = (low, high) => (k) => new THREE.Color(low).lerp(new THREE.Color(high), Math.max(0, Math.min(1, k)));
/** An eye that looks along z, with its white dot. */
const eye = (x, y, z, r, colour = '#12101c', spark = '#ffffff') => [paint(new THREE.SphereGeometry(r, 6, 4).translate(x, y, z), () => colour), boxes([[x, y + r * 0.4, z + r * 0.75, r * 0.7, r * 0.7, r * 0.6, spark]])];
/** A thin round tail or finger through these points. */
const cord = (points, r, colour) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length + 1, r, 3), () => colour);

function slimeShape() {
  const tone = blend('#1f8f5c', '#b8f56a');
  const body = paint(lathe([[0, 0], [0.27, 0.01], [0.3, 0.08], [0.28, 0.19], [0.2, 0.3], [0.1, 0.355], [0, 0.365]], 12), (x, y) => tone(Math.min(1, y / 0.36) ** 1.4));
  return mergeGeometries([body, boxes([[-0.09, 0.17, 0.255, 0.055, 0.085, 0.05, '#0c2418'], [0.09, 0.17, 0.255, 0.055, 0.085, 0.05, '#0c2418'], [-0.075, 0.195, 0.283, 0.022, 0.026, 0.01, '#ffffff'], [0.105, 0.195, 0.283, 0.022, 0.026, 0.01, '#ffffff'], [0, 0.11, 0.285, 0.07, 0.022, 0.02, '#0c2418'], [-0.1, 0.3, 0.1, 0.07, 0.02, 0.05, '#f4ffd8']])]);
}
// a drop with a pointed nose, round ears, a curved tail. The nose is at z = 0.2
function mouseShape() {
  const [fur, ear] = [blend('#6f6890', '#c6bfdc'), blend('#ffb3c2', '#8f87ac')];
  const body = lathe([[0, -0.15], [0.055, -0.145], [0.095, -0.1], [0.108, -0.03], [0.1, 0.04], [0.074, 0.11], [0.04, 0.165], [0.014, 0.195], [0, 0.2]], 10).rotateX(Math.PI / 2).scale(0.92, 1, 1).translate(0, 0.095, 0);
  paint(body, (x, y, z) => (z > 0.185 ? '#ff9fb4' : y < 0.05 && z > -0.11 ? '#e2dcf0' : fur((y - 0.02) / 0.17))); // a light belly, for when it sits up
  const ears = [-1, 1].map((side) => {
    const g = lathe([[0, 0.012], [0.04, 0.012], [0.052, 0], [0.04, -0.01], [0, -0.01]], 9);
    paint(g, (x, y) => ear(y > 0.005 ? 0 : 1));
    return g.rotateX(Math.PI / 2 - 0.25).rotateY(side * 0.45).translate(side * 0.062, 0.195, 0.055);
  });
  const tail = cord([[0, 0.05, -0.13], [0.02, 0.035, -0.22], [0.055, 0.03, -0.29], [0.04, 0.03, -0.37], [-0.02, 0.045, -0.42]], 0.0135, '#e08aa2');
  const feet = boxes([[-0.055, 0.014, 0.05, 0.035, 0.028, 0.06, '#ff9fb4'], [0.055, 0.014, 0.05, 0.035, 0.028, 0.06, '#ff9fb4'], [-0.065, 0.014, -0.07, 0.04, 0.028, 0.075, '#ff9fb4'], [0.065, 0.014, -0.07, 0.04, 0.028, 0.075, '#ff9fb4']]);
  return mergeGeometries([body, ...ears, tail, feet, ...eye(-0.055, 0.128, 0.108, 0.02), ...eye(0.055, 0.128, 0.108, 0.02)]);
}
// a round furry body, pointed ears, two yellow eyes
function batShape() {
  const fur = blend('#46386f', '#8b78c4');
  const body = paint(lathe([[0, 0], [0.05, 0.01], [0.085, 0.055], [0.09, 0.105], [0.075, 0.15], [0.04, 0.18], [0, 0.19]], 9), (x, y, z) => (z > 0.045 && y < 0.1 ? '#a996dc' : fur(y / 0.19)));
  const ears = [-1, 1].map((side) => paint(new THREE.ConeGeometry(0.036, 0.1, 4).rotateZ(-side * 0.35).translate(side * 0.052, 0.205, 0), (x, y) => (y > 0.2 ? '#5a4a8c' : '#43366a')));
  return mergeGeometries([body, ...ears, ...eye(-0.034, 0.125, 0.072, 0.021, '#ffe26a', '#1c1430'), ...eye(0.034, 0.125, 0.072, 0.021, '#ffe26a', '#1c1430'), boxes([[-0.012, 0.085, 0.09, 0.01, 0.022, 0.008, '#ffffff'], [0.012, 0.085, 0.09, 0.01, 0.022, 0.008, '#ffffff']])]);
}
// skin between three bent fingers, seen from both sides. It opens along x
function wingShape() {
  const [root, wrist, ends, dips] = [[0, 0, 0.02], [0.13, 0.03, 0.07], [[0.34, 0, 0.04], [0.29, 0, -0.08], [0.16, 0, -0.12], [0.02, 0, -0.07]], [[0.29, 0.005, -0.02], [0.21, 0.005, -0.07], [0.09, 0.005, -0.06]]];
  const rim = ends.flatMap((p, i) => (dips[i] ? [p, dips[i]] : [p]));
  const points = [];
  for (const [a, b] of [...rim.slice(1).map((p, i) => [rim[i], p]), [rim.at(-1), root]]) points.push(...wrist, ...a, ...b, ...wrist, ...b, ...a);
  const skin = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  skin.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2)).setIndex(Array.from({ length: points.length / 3 }, (_, i) => i));
  skin.computeVertexNormals();
  const tone = blend('#6a4f9c', '#4a3a78');
  const bones = mergeGeometries([cord([root, wrist, ends[0]], 0.012, '#8b78c4'), ...ends.slice(1, 3).map((e) => cord([wrist, [(wrist[0] + e[0]) / 2, 0.02, (wrist[2] + e[2]) / 2], e], 0.008, '#8b78c4'))]);
  const index = [...bones.index.array];
  bones.setIndex([...index, ...index.reverse()]); // the other wing is this one in a mirror
  return mergeGeometries([paint(skin, (x) => tone(x / 0.3)), bones]);
}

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
  const drawn = { mouse: herd(mouseShape(), mice.length), bat: herd(batShape(), bats.length), wing: herd(wingShape(), bats.length * 2), slime: herd(slimeShape(), slimes.length * 2) };
  const [m, body, q, e, at, size] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(0, 0, 0, 'YXZ'), new THREE.Vector3(), new THREE.Vector3()];
  const pose = (c, w = 1, h = 1, lean = 0, sway = 0) => m.compose(at.set(c.x, c.y, c.z), q.setFromEuler(e.set(lean, c.facing + sway, 0)), size.set(w, h, w));

  let startled = 0;
  /** A slime is off at once, without crouching first. */
  const leap = (c, hero) => {
    const to = flee(c, 1.4, hero, free, random);
    if (to) [c.hop, c.t, c.scared] = [{ from: { x: c.x, z: c.z }, to }, CROUCH, true];
  };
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
        for (const c of s.halves) leap(c, hero);
      }
      return n;
    },
    /** The hero comes rolling: whoever is in his way jumps aside at once. */
    dodge(hero) {
      for (const s of slimes) for (const c of s.halves ?? [s.whole]) if (!c.hop && far(c, hero) < 1.4) leap(c, hero);
    },
    update(dt, hero, time) {
      mice.forEach((c, i) => {
        const said = moveMouse(c, dt, hero, free, random);
        if (said) say(said, c);
        const step = Math.sin(time * (c.run > 2 ? 26 : 13) + i);
        c.y = c.run ? Math.abs(step) * 0.035 : c.up * 0.08;
        drawn.mouse.setMatrixAt(i, pose(c, 1, c.run ? 1 : 1 + Math.sin(time * 9 + i * 2) * 0.05, c.up * (Math.sin(time * 21) * 0.07 - 0.95), c.run ? step * 0.14 : 0)); // the tail swings with the steps
      });
      const taken = new Set(bats.map((c) => c.at));
      bats.forEach((c, i) => {
        const said = moveBat(c, dt, hero, homes.perches, taken, random, startled && far(c, hero) < 4);
        if (said) say(said, c);
        taken.add(c.at);
        drawn.bat.setMatrixAt(i, body.copy(pose(c, 1, 1, c.fly ? 0.5 : 0)));
        const open = c.fly ? Math.sin(c.flap * 26) * 0.85 + 0.15 : -1.25;
        for (const side of [0, 1]) drawn.wing.setMatrixAt(i * 2 + side, m.compose(at.set(side ? -0.06 : 0.06, c.fly ? 0.12 : 0.16, 0), q.setFromEuler(e.set(0, 0, side ? -open : open)), size.set((side ? -1 : 1) * (c.fly ? 1 : 0.5), 1, 1)).premultiply(body));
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
