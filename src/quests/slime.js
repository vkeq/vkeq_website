import * as THREE from 'three';
import { flee, ways } from '../creatures.js';
import { Glows } from '../fx.js';
import { KitBatch, block, madeOf, palette } from '../kit.js';
import { LAYER, solid } from '../render.js';
import { sculpt } from '../sculpt.js';
import { turned } from '../shapes.js';
import { reaches } from '../stroke.js';
import { sfx } from '../audio.js';

// The golden slime. Now and then it is there, in a corner that is not in the picture: it hops where the visitor can see it, waits, and runs
// from who comes near. In a corner it gets stuck for a moment, and there the katana can reach it: it bursts into coins.
// The first half thinks and draws nothing, so scripts/check.mjs can play with it.

const FIRST = [120, 180]; // seconds of play before it comes the first time
const AGAIN = [150, 270]; // and after a time when nobody has caught it
const RARELY = 600; // when somebody has: only for joy
const COINS = [24, 9]; // the first one, and the others
const BORED = 25; // seconds that it waits for somebody to run after it
const SHY = 3.2; // tiles: nobody comes nearer
const TIRED = 10; // hops one after the other, then it has to breathe
const CROUCH = 0.06;
const FLY = 0.27;
const LAND = 0.07;
const LONG = 2; // tiles a hop: 5 a second, faster than who walks (4.2) and slower than who runs (5.6)

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const between = ([a, b], random) => a + (b - a) * random();

export const newGold = (x, z, goal = null) => ({ x, z, y: 0, r: 0.27, facing: 0, squash: 1, hop: null, t: 0, wait: 0.5, goal, hops: 0, alone: 0, scared: false, stuck: false });

/**
 * One step of its life. `goal`: where it wants to be seen first. Returns 'hop' when it jumps, 'land' when it comes down,
 * 'stuck' when it sees no way out, 'bored' when it has waited long enough.
 */
export function moveGold(c, dt, hero, free, random) {
  const near = far(c, hero);
  c.alone = near < 4.5 ? 0 : c.alone + dt;
  if (near < SHY !== c.scared) [c.scared, c.wait] = [near < SHY, near < SHY ? 0.08 : 0.5];
  if (!c.hop) {
    c.facing += wrap(Math.atan2(hero.x - c.x, hero.z - c.z) - c.facing) * Math.min(1, dt * 9); // it looks at him
    c.squash += (1 + Math.sin(c.alone * 6 + c.wait * 4) * 0.035 - c.squash) * Math.min(1, dt * 12);
    if ((c.wait -= dt) > 0) return null;
    if (c.alone > BORED) return 'bored';
    let to = null;
    if (near < SHY) {
      to = flee(c, LONG, hero, free, random);
      // in a corner it loses a moment to think, then it jumps where it can, also past him
      if (!c.stuck && (!to || to.d < LONG * 0.6)) return (c.stuck = true), (c.wait = 0.5), 'stuck';
      if (!c.stuck && c.hops >= TIRED) return (c.hops = 0), (c.wait = 0.35), null;
      if (c.stuck) to = ways(c, LONG, free, random).sort((a, b) => b.d - a.d)[0];
      c.goal = null;
      c.hops++;
    } else if (c.goal) {
      to = ways(c, LONG, free, random).sort((a, b) => far(a, c.goal) - far(b, c.goal))[0];
      if (far(to, c.goal) > far(c, c.goal) - 0.2) c.goal = to = null;
    }
    c.stuck = false;
    c.wait = near < SHY || c.goal ? 0 : 1.1 + random() * 1.4;
    if (!to || to.d < 0.3) {
      if (near < SHY) return null;
      to = { x: c.x, z: c.z }; // it hops where it is, to be noticed
      c.hops = 0;
    }
    c.hop = { from: { x: c.x, z: c.z }, to, high: 0.34 + 0.12 * Math.min(1, far(c, to)) };
    c.t = 0;
    return 'hop';
  }
  c.t += dt;
  const { from, to, high } = c.hop;
  if (far(from, to) > 0.1) c.facing += wrap(Math.atan2(to.x - from.x, to.z - from.z) - c.facing) * Math.min(1, dt * 18);
  if (c.t < CROUCH) c.squash = 1 - 0.3 * Math.sin((c.t / CROUCH) * (Math.PI / 2));
  else if (c.t < CROUCH + FLY) {
    const k = (c.t - CROUCH) / FLY;
    [c.x, c.z] = [from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k];
    c.y = high * 4 * k * (1 - k);
    c.squash = 0.86 + 0.42 * Math.sin(Math.PI * k);
  } else {
    const landed = c.y > 0;
    [c.x, c.z, c.y] = [to.x, to.z, 0];
    const k = (c.t - CROUCH - FLY) / LAND;
    c.squash = 1 - 0.38 * Math.sin(Math.PI * Math.min(1, k));
    if (k >= 1) c.hop = null;
    if (landed) return 'land';
  }
  return null;
}

/** Where it can come: tiles of his room that are free and not in the picture, neither under his feet nor at the other end. */
export const corners = (tiles, hero, seen) => tiles.filter((p) => far(p, hero) > 2.9 && far(p, hero) < 9 && !seen(p.x, p.z));
/** And where it lets itself be seen: in the picture, in front of him, as near as it dares. */
export const stage = (tiles, hero, seen) => tiles.filter((p) => far(p, hero) > SHY + 0.4 && far(p, hero) < 6 && seen(p.x, p.z)).sort((a, b) => far(a, hero) - far(b, hero));

/** Its shape, for its trophy too: a round drop of soft gold with a smile like a V. The coin it has swallowed shows through on its back. */
export function goldShape(kit) {
  const foot = Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.785) * 0.15, 0.115, Math.cos(i * 0.785) * 0.15, 0.115]).filter(([, , z]) => z > -1e-6);
  kit.pieces.goldslime ??= sculpt([[0, 0.19, 0, 0.245, 0, 0.29, 0, 0.18], ...foot.map((b) => [...b, ...b])], 57, { step: 0.036, melt: 0.07 });
  const v = (open, y, z, long, wide, lean, strip, shade) => [-1, 1].flatMap((side) => block([(side * long * Math.sin(open)) / 2, y, z], [wide, long, 0.05], strip, { edge: 0, shade, roll: -side * open, lean, turn: side * 0.12 }));
  const eyes = [-1, 1].flatMap((side) => [
    ...block([side * 0.092, 0.275, 0.207], [0.066, 0.12, 0.06], 3, { edge: 0.018, shade: 255, lean: -0.24, turn: side * 0.36 }),
    ...block([side * 0.092 + 0.012, 0.31, 0.233], [0.026, 0.034, 0.02], 8, { edge: 0, shade: 0 }),
  ]);
  const coin = turned([[0, 0, 57], [0.27, 0, 57], [0.27, 0.05, 54], [0.21, 0.05, 54], [0.21, 0.035, 54], [0, 0.035, 54]], 14);
  kit.pieces.goldface ??= madeOf([...eyes, ...v(1.02, 0.178, 0.253, 0.092, 0.024, 0, 54, 255), ...v(0.44, 0.255, -0.262, 0.15, 0.036, 0.24, 25, 60)]);
  kit.pieces.goldcoin ??= coin;
  return new KitBatch(kit).add('goldslime', 0, 0, 0).add('goldface', 0, 0, 0).add('goldcoin', 0, 0.255, -0.218, { lean: [-Math.PI / 2 + 0.24, 0] });
}

export function createSlime({ scene, world, grid, kit, bursts, hero, quests }) {
  const skin = solid({ map: palette(), palette: true, paint: new THREE.Color(1, 1, 1) });
  const body = new THREE.Mesh(goldShape(kit).build(), skin);
  body.layers.set(LAYER.mover);
  body.frustumCulled = false;
  const light = new Glows();
  const shine = light.halo(0, 0, 0, 1.5, '#ffb23c', 0.42);
  light.build(scene);
  const halo = light.halosDrawn;
  scene.add(body);
  const show = (on) => (body.visible = halo.visible = on);
  show(false);

  const random = Math.random;
  let next = quests.has('slime') ? RARELY : between(FIRST, random); // seconds of play until it comes
  let look = 0; // until it looks for a corner again
  let c = null;
  let room = null;
  let burst = -1; // seconds since the blow, -1 when it is whole
  let trail = 0;
  let jumps = 0;

  // it stays in the room where it came: no door, and no secret way, is a way out for it
  const free = (x, z, r) => [-r, r].every((a) => [-r, r].every((b) => grid.roomAt(Math.round(x + a), Math.round(z + b)) === room)) && !grid.hitsProp(x, z, r);
  const tiles = () => {
    const list = [];
    grid.room.forEach((line, z) => line.forEach((id, x) => id === room && free(x, z, 0.3) && list.push({ x, z })));
    return list;
  };
  const at = new THREE.Vector3();
  const inPicture = (camera, edge) => (x, z) => {
    at.set(x, 0.3, z).project(camera);
    return at.z < 1 && Math.abs(at.x) < edge && Math.abs(at.y) < edge;
  };
  const gold = (n, more) => bursts.sparks(c.x, c.y + 0.12, c.z, ['#fff6c0', '#ffd257', '#ffb02e'], n, more);
  function leave(wait) {
    c = null;
    burst = -1;
    next = wait;
    show(false);
  }
  function come(camera, place) {
    const all = tiles();
    const from = place ?? corners(all, hero, inPicture(camera, 1.15)).sort(() => random() - 0.5)[0];
    if (!from) return;
    const seen = place ? [] : stage(all, hero, inPicture(camera, 0.72)).slice(0, 12);
    c = newGold(from.x, from.z, seen.sort((a, b) => far(a, from) - far(b, from))[0]);
    c.facing = Math.atan2(hero.x - c.x, hero.z - c.z);
    skin.uniforms.paint.value.setScalar(1);
    show(true);
    sfx['gold-hop'](c); // from its side: who hears it turns around
  }

  return {
    /** For photos and tests: now, or now and in this place. */
    come(place = null) {
      if (c) leave(0);
      room = grid.roomAt(Math.round(hero.x), Math.round(hero.z));
      if (place) come(null, place);
      else next = 0;
    },
    get here() {
      return c;
    },
    around: () => (c && burst < 0 ? [c] : []),
    strike(hero, facing) {
      if (!c || burst >= 0 || !reaches(hero, facing, c.x, c.z, c.r)) return 0;
      burst = 0;
      sfx.split(c);
      gold(12, { force: 0.8, up: 0.7 });
      return 0.8;
    },
    rehearse: (on) => show(on || !!c),
    update(t, dt, now) {
      if (!c) {
        if (!now.playing || (next -= dt) > 0 || (look -= dt) > 0) return;
        look = 0.5;
        room = now.room;
        if (!world.hidden[room]) come(now.camera);
        return;
      }
      if (burst >= 0) {
        // it swells with light, then it is a rain of coins
        burst += dt;
        const k = Math.min(1, burst / 0.17);
        body.scale.setScalar(1.16 + k * 0.62 + Math.sin(burst * 90) * 0.05);
        skin.uniforms.paint.value.setScalar(1 + k * k * 1.6);
        shine(1 + k * 3);
        if (k < 1) return;
        const place = { x: c.x, y: 0.5, z: c.z };
        sfx['gold-burst'](c);
        gold(44, { force: 1.15, up: 1.15, long: 1.1 });
        bursts.dust(c.x, 0.15, c.z, '#ffcf62', 6, { size: 0.4, force: 1.2 });
        bursts.pieces(c.x, 0.3, c.z, ['#fff0b0', '#ffd35c', '#e2952b'], 14, { size: 0.09, force: 1.2 });
        quests.tell('coins', { ...place, n: COINS[quests.has('slime') ? 1 : 0] });
        leave(RARELY);
        return quests.finish('slime', place);
      }
      if (!now.playing) c.alone = 0; // nobody can run after it while he reads
      const said = moveGold(c, dt, hero, free, random);
      if (said === 'bored') {
        sfx.plop(c);
        bursts.dust(c.x, 0.1, c.z, '#ffcf62', 4, { size: 0.26 });
        gold(1, { force: 0.05, up: 1, spread: 0.02, long: 1.6 }); // the last one
        return leave(quests.has('slime') ? RARELY : between(AGAIN, random));
      }
      if (said === 'hop' && jumps++ % 3 === 0) sfx['gold-hop'](c);
      if (said === 'land') gold(6, { force: 0.4, up: 0.4, spread: 0.12, long: 0.7 });
      if (c.y > 0 && (trail -= dt) < 0) (trail = 0.05), gold(1, { force: 0.08, up: 0.12, spread: 0.14, long: 0.9 });
      const shiver = c.stuck ? Math.sin(t * 70) * 0.03 : 0;
      body.position.set(c.x + shiver, c.y, c.z);
      body.rotation.y = c.facing;
      body.scale.set(1.16 / Math.sqrt(c.squash), 1.16 * c.squash, 1.16 / Math.sqrt(c.squash));
      const where = halo.geometry.attributes.at;
      where.setXYZ(0, c.x, c.y + 0.3, c.z);
      where.needsUpdate = true;
    },
  };
}
