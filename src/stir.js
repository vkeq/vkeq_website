import * as THREE from 'three';
import { KitBatch, block, madeOf, palette } from './kit.js';
import { LAYER, solid } from './render.js';
import { turned } from './shapes.js';
import { AIR, air, blow, stirred } from './sway.js';
import { rng } from './textures.js';
import { sfx } from './audio.js';

// What the hero stirs as he goes, in the things nobody has to touch: dust under his feet, wind in cloths, chains and flames,
// vases that wobble, stools and crates that slide, coins, sheets and splinters that jump away. Only what is near him costs something.

const RUN = 5.6; // his speed, in tiles a second: what follows is for somebody who runs that fast, less for who walks
const WINDY = 2.6; // slower than this the air does not notice him
const HERO = 0.27; // how thick he is
const DUST = { treasury: '#b39a78', bio: '#a98a72', social: '#8d90a8', trophies: '#9a8398', shrine: '#86ac64', forge: '#77707e', observatory: '#7d84a8' };
const [STONE, RUG] = ['#8f89ad', '#b57a80'];

// What stands loose on the floor (see breakables.js): how much it rocks, how far it slides, what one hears.
const LOOSE = {
  vase: { rocks: 1, sound: 'wobble' },
  urn: { rocks: 1, sound: 'wobble' },
  bottle: { rocks: 1.2, sound: 'wobble' },
  barrel: { rocks: 0.35, sound: 'wobble' },
  crate: { rocks: 0.25, slides: 0.8, sound: 'scrape' },
  stool: { rocks: 0.5, slides: 1.1, sound: 'scrape' },
};
const AWAY = 0.4; // tiles from its place, at most: a hand's width
const [STIFF, DAMP] = [13, 0.14]; // it rocks twice a second and is still again after two

// Small things on the floor. `spots`: around this place, from this far to that far, so many. `near`: from how far they notice his feet
const LITTER = {
  treasury: { piece: 'coinlet', sound: 'scatter', near: 0.48, fall: 9, hop: 1, lies: 0.004, spots: [[14.1, 3.1, 1.25, 2, 10], [16.7, 10.72, 1, 1.8, 8], [25.9, 2.9, 1.15, 1.7, 5], [13.75, 9.4, 0.5, 1.1, 3], [20, 8.8, 0.3, 1.9, 13]] },
  bio: { piece: 'sheet', sound: 'cloth', near: 0.75, fall: 2.2, hop: 1.1, lies: 0.006, spots: [[6.25, 18.8, 1, 2.1, 7], [4, 21.8, 0.9, 1.7, 5]] },
  social: { piece: 'splinter', sound: 'crystal', near: 0.48, fall: 9, hop: 0.9, lies: 0.03, spots: [[29.2, 15.2, 1.1, 1.9, 4], [37.8, 15.2, 1.1, 1.9, 3], [29.25, 23.75, 1, 1.8, 4], [37.75, 23.75, 1, 1.8, 3], [33.5, 24, 0.6, 1.5, 4]] },
};
const HEAPS = [[14.1, 3.1, 1.15, 0.8, 0.8], [16.7, 10.72, 0.86, 0.6, Math.PI]]; // the gold of the treasury: place, radius, height and the side one comes from
const ROLLING = [-0.7, 0.1, 0.8]; // a heap loses these three when he runs by
/** How high the gold is there. */
const heap = (x, z) => HEAPS.reduce((most, [hx, hz, r, h]) => Math.max(most, h * (1 - Math.hypot(x - hx, z - hz) / r)), 0);
const CARPET = 0.045;

function pieces(all) {
  all.coinlet ??= turned([[0.19, 0, 23], [0.19, 0.07, 23]], 8); // the coins of the heaps, see rooms/treasury.js
  all.sheet ??= madeOf([...block([0, 0, 0], [0.2, 0.008, 0.27], 48, { edge: 0, shade: 60 }), ...[-0.08, -0.03, 0.02].flatMap((z, i) => block([i * -0.008, 0.005, z], [0.14 - i * 0.02, 0.004, 0.018], 3, { edge: 0, shade: 160 }))]);
  all.splinter ??= turned([[0, -0.16, 50], [0.07, -0.05, 50], [0.05, 0.08, 50], [0, 0.17, 50]], 5);
}

/** The small things of one room. All of them are one mesh: it is drawn when it is in the picture, and written only while something moves. */
function createLitter(scene, kit, grid, rugCells, material, look, calm, random) {
  const { piece, spots, near, fall, hop, lies } = look;
  const floor = (x, z) => lies + (rugCells.has(`${Math.round(x)},${Math.round(z)}`) ? CARPET : 0) + (piece === 'coinlet' ? heap(x, z) : 0);
  const wall = (x, z) => grid.isWall(Math.round(x), Math.round(z));
  const bits = [];
  const add = (x, y, z, feels = near) => bits.push({ home: [x, y, z], x, y, z, feels, turn: random() * 6.3, tip: 0, vx: 0, vy: 0, vz: 0, spin: 0, flies: false });
  for (const [x, z, from, to, n] of spots)
    for (let i = 0, tries = 0; i < n && tries < 200; tries++) {
      const [a, d] = [random() * 6.283, from + random() * (to - from)];
      const [bx, bz] = [x + Math.sin(a) * d, z + Math.cos(a) * d];
      if (wall(bx, bz) || grid.hitsProp(bx, bz, 0.14) || bits.some((b) => Math.hypot(b.x - bx, b.z - bz) < 0.3)) continue;
      add(bx, floor(bx, bz), bz);
      i++;
    }
  if (piece === 'coinlet')
    for (const [x, z, r, , open] of HEAPS)
      for (const a of ROLLING) {
        const [bx, bz] = [x + Math.sin(open + a) * r * 0.75, z + Math.cos(open + a) * r * 0.75];
        add(bx, floor(bx, bz) + 0.04, bz, 0.95);
      }
  const mesh = new THREE.InstancedMesh(new KitBatch(kit).add(piece, 0, 0, 0, { scale: 1.05 }).build(), material, bits.length);
  mesh.layers.set(LAYER.flat);
  scene.add(mesh);
  const [m, q, e, at, one] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3(1, 1, 1)];
  const flat = piece === 'splinter' ? Math.PI / 2 : 0; // it lies on its side
  const write = (b, i) => mesh.setMatrixAt(i, m.compose(at.set(b.x, b.y, b.z), q.setFromEuler(e.set(flat + b.tip, b.turn, 0, 'YXZ')), one));
  bits.forEach(write);
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius += 2;
  const { center, radius } = mesh.boundingSphere;
  let moved = false;

  return {
    bits,
    /** `kicked(bit)`: his foot has just touched one. */
    update(dt, now, kicked) {
      const far = Math.hypot(now.x - center.x, now.z - center.z) - radius;
      if (far > 0) {
        if (moved && far > 4) {
          // nobody sees it: all of them are back in their places
          for (const b of bits) [b.x, b.y, b.z] = b.home, (b.flies = false), (b.tip = 0);
          bits.forEach(write);
          mesh.instanceMatrix.needsUpdate = true;
          moved = false;
        }
        return;
      }
      let any = false;
      for (let i = 0; i < bits.length; i++) {
        const b = bits[i];
        if (!b.flies) {
          const dx = b.x - now.x;
          const dz = b.z - now.z;
          const d = Math.hypot(dx, dz) || 1;
          if (now.speed < 1.2 || d > b.feels || calm.matches) continue;
          const hard = Math.min(1.2, now.speed / RUN);
          b.vx = ((dx / d) * (0.5 + random()) + now.way.x * (0.6 + random())) * hard;
          b.vz = ((dz / d) * (0.5 + random()) + now.way.z * (0.6 + random())) * hard;
          b.vy = (1 + random() * 1.4) * hop * hard;
          b.spin = (random() - 0.5) * 24;
          b.feels = near;
          b.flies = moved = true;
          kicked(b);
        }
        any = true;
        const inside = grid.hitsProp(b.x, b.z, 0.02); // a coin that comes down from the heap
        const stops = (x, z) => wall(x, z) || (!inside && grid.hitsProp(x, z, 0.04));
        if (stops(b.x + b.vx * dt, b.z)) b.vx *= -0.4;
        else b.x += b.vx * dt;
        if (stops(b.x, b.z + b.vz * dt)) b.vz *= -0.4;
        else b.z += b.vz * dt;
        b.vy -= fall * dt;
        b.y += b.vy * dt;
        b.turn += b.spin * dt;
        b.tip = fall < 5 ? Math.sin(b.turn * 3) * 0.6 : b.tip + b.spin * dt * 0.8;
        const low = floor(b.x, b.z);
        if (b.y <= low) {
          b.y = low;
          b.vx *= 0.55;
          b.vz *= 0.55;
          b.spin *= 0.5;
          if (b.vy < -0.9) b.vy *= -0.4;
          else if (inside) [b.vx, b.vy, b.vz] = [now.way.x * 0.8, 0.7, now.way.z * 0.8]; // still on the slope
          else b.vy = b.tip = 0, (b.flies = Math.abs(b.vx) + Math.abs(b.vz) > 0.12);
        }
        write(b, i);
      }
      if (any) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** `changed()`: something that throws a shadow stands elsewhere now. */
export function createStir({ scene, kit, grid, props, bursts, breakables, calm, changed, random = Math.random }) {
  pieces(kit.pieces);
  const material = solid({ map: palette(), palette: true });
  const litter = Object.values(LITTER).map((look) => ({ look, ...createLitter(scene, kit, grid, props.rugCells, material, look, calm, rng(look.piece.length)) }));

  // ---- sounds: quiet, and never the same one twice in a second
  let time = 0;
  const heard = {};
  function sound(name, at) {
    if (time < (heard[name] ?? 0)) return;
    heard[name] = time + 1.1;
    if (name === 'crystal') sfx.crystal(Math.floor(random() * 5), at);
    else sfx[name](at);
  }

  // ---- dust
  let ran = false;
  function dust(now) {
    const puff = (n, size, behind, force) => {
      const [x, z] = [now.x - now.way.x * behind, now.z - now.way.z * behind];
      const tint = props.rugCells.has(`${Math.round(x)},${Math.round(z)}`) ? RUG : (DUST[grid.roomAt(Math.round(x), Math.round(z))] ?? STONE);
      bursts.dust(x, 0.05, z, tint, n, { size, spread: 0.13, force, up: 0.55, long: 0.55 });
    };
    if (now.event === 'start') puff(2, 0.1, 0.12, 0.5);
    if (now.event === 'stop') puff(5, 0.15, -0.22, 0.8);
    if (now.event === 'roll') puff(5, 0.18, 0.3, 0.9);
    if (now.event === 'up') puff(4, 0.15, -0.1, 0.8);
    if (now.event === 'skid') {
      puff(7, 0.17, -0.28, 1.1);
      sound('skid', now);
    }
    if (now.speed > 4.6 && !ran) puff(3, 0.14, 0.3, 0.6);
    ran = now.speed > (ran ? 2 : 4.6);
  }

  // ---- wind
  let calmer = 0; // from when on the air can be moved again
  function wind(now) {
    let windy = false;
    for (const s of stirred) {
      if (time < (s.next ?? 0) || (s.x - now.x) ** 2 + (s.z - now.z) ** 2 > 1.7) continue;
      s.next = time + 1.6;
      windy = true;
      if (s.what !== 'flame' && s.what !== 'water') sound(s.what, s);
    }
    if (!windy || calm.matches) return;
    calmer = time + 0.45;
    blow(now.x + now.way.x * 0.2, now.z + now.way.z * 0.2, Math.min(1.1, now.speed / RUN), time);
  }

  // ---- what stands loose
  const wall = (x, z, r) => grid.isWall(Math.round(x - r), Math.round(z - r)) || grid.isWall(Math.round(x + r), Math.round(z - r)) || grid.isWall(Math.round(x - r), Math.round(z + r)) || grid.isWall(Math.round(x + r), Math.round(z + r));
  function put(t, x, z) {
    grid.removeCollider(t.box);
    const free = Math.hypot(x - t.home[0], z - t.home[1]) < AWAY && !wall(x, z, t.r) && !grid.hitsProp(x, z, t.r);
    if (free) [t.x, t.z] = [x, z];
    t.box = grid.addCollider(t.x, t.z, t.r);
    return free;
  }
  function rock(t, dt, now) {
    const { rocks, slides, sound: noise } = LOOSE[t.kind] ?? LOOSE.barrel;
    const dx = t.x - now.x;
    const dz = t.z - now.z;
    const far = Math.hypot(dx, dz) || 1;
    if (far > 1.2 && !t.alive) {
      if (t.slid && now.room !== t.room && far > 9) {
        put(t, ...t.home);
        breakables.place(t);
        t.slid = false;
        changed();
      }
      return;
    }
    const gap = Math.hypot(Math.max(0, Math.abs(dx) - t.r), Math.max(0, Math.abs(dz) - t.r)) - HERO;
    const towards = (dx * now.way.x + dz * now.way.z) / far;
    const pushes = gap < 0.05 && now.will > 0 && towards > 0.5;
    const hit = pushes ? 1 : gap < 0.3 && now.speed > 3.6 && towards < 0.6 ? 0.4 : 0; // or the air of somebody who runs by
    if (hit && !t.felt && !calm.matches) {
      const hard = (0.35 + Math.max(now.will, now.speed) / RUN) * hit * rocks * 4;
      const [x, z] = pushes ? [now.way.x, now.way.z] : [dx / far, dz / far];
      t.tipX = (t.tipX ?? 0) + x * hard;
      t.tipZ = (t.tipZ ?? 0) + z * hard;
      t.alive = true;
      sound(noise, t);
    }
    if (pushes && slides) {
      const fast = (t.felt ? 0.5 : (Math.max(now.will, now.speed) / RUN) * 2.4) * slides; // the first blow, then he pushes
      if ((t.vx ?? 0) * now.way.x + (t.vz ?? 0) * now.way.z < fast) [t.vx, t.vz] = [now.way.x * fast, now.way.z * fast];
      t.alive = true;
    }
    t.felt = !!hit || (t.felt && gap < 0.4);
    if (!t.alive) return;

    t.tipX = ((t.tipX ?? 0) - t.leanX * STIFF * STIFF * dt) * (1 - 2 * DAMP * STIFF * dt);
    t.tipZ = ((t.tipZ ?? 0) - t.leanZ * STIFF * STIFF * dt) * (1 - 2 * DAMP * STIFF * dt);
    t.leanX = Math.max(-0.35, Math.min(0.35, t.leanX + t.tipX * dt));
    t.leanZ = Math.max(-0.35, Math.min(0.35, t.leanZ + t.tipZ * dt));
    if (t.vx || t.vz) {
      if (put(t, t.x + t.vx * dt, t.z + t.vz * dt)) t.slid = t.shadow = true;
      else t.vx = t.vz = 0;
      t.vx *= 1 - Math.min(1, 7 * dt);
      t.vz *= 1 - Math.min(1, 7 * dt);
      if (Math.abs(t.vx) + Math.abs(t.vz) < 0.1) t.vx = t.vz = 0;
    }
    if (!t.vx && !t.vz && Math.abs(t.leanX) + Math.abs(t.leanZ) < 0.004 && Math.abs(t.tipX) + Math.abs(t.tipZ) < 0.06) {
      t.alive = false;
      t.leanX = t.leanZ = t.tipX = t.tipZ = 0;
      if (t.shadow) changed(); // it lies where the thing is again
      t.shadow = false;
    }
    breakables.place(t);
  }

  return {
    litter,
    update(seconds, dt, now) {
      time = seconds;
      air.value = calm.matches ? 0 : AIR;
      if (!dt) return;
      dust(now);
      if (now.speed > WINDY && time > calmer) wind(now);
      for (const t of breakables.things) if (!t.gone) rock(t, dt, now);
      for (const { look, update } of litter) update(dt, now, (b) => sound(look.sound, b));
    },
    /** The katana moves the air too. */
    strike(hero, facing) {
      if (!calm.matches) blow(hero.x + Math.sin(facing) * 0.4, hero.z + Math.cos(facing) * 0.4, 0.9, time);
      return 0;
    },
  };
}
