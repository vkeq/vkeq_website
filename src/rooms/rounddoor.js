import * as THREE from 'three';
import { sfx } from '../audio.js';
import { GONE, TALL, onWall } from '../cutaway.js';
import { haptic } from '../device.js';
import { KitBatch, block, madeOf, palette } from '../kit.js';
import { solid } from '../render.js';
import { vee } from './sculptures.js';

// The round door in the east wall of the trophy hall: a disc of stone that stands in a groove, before a round opening. Around its middle
// it has five sockets with the shape of the V of the house. quests/seals.js puts the golden seals in them: with the fifth it rolls aside.

const Z = 32.5; // along the wall
const [HOLE, MID] = [0.95, 0.6]; // the opening: its radius, and how high its middle is
const [R, HIGH, OUT] = [1.1, 0.72, 0.21]; // the disc: its radius, how high its middle is (its foot is in the groove), and how far from the wall
const WAY = 2.1; // tiles it rolls
const [LIGHT, ROLL] = [1.3, 2.6]; // seconds in which light runs in the grooves, and in which it rolls
const [DARK, GOLD, SHINE, STONE, RIM, PALE] = [7, 54, 50, 58, 72, 73]; // strips of the table in kit.js
const TAU = Math.PI * 2;
export const SOCKETS = Array.from({ length: 5 }, (_, i) => [Math.sin((i / 5) * TAU) * 0.63, Math.cos((i / 5) * TAU) * 0.63]); // from the one above, clockwise

/** The door of this visit, for quests/seals.js. */
export let door = null;

export function buildRoundDoor(ctx) {
  const { scene, world, grid, kit, actions, quests, bursts } = ctx;
  const { pieces } = kit.kit;
  const side = world.cut.side('trophies', 'east');
  pieces.moon_gate ??= gate();
  pieces.door_dark ??= madeOf(block([0, 0.8, 0], [1.96, 1.6, 0.04], DARK, { edge: 0, shade: 255 }));
  pieces.door_disc ??= disc();
  pieces.seal ??= madeOf(vee(0.13, { stroke: GOLD, blade: GOLD, guard: GOLD, grip: GOLD, bold: 1.5 }));

  // ---------- the opening in the wall, and the groove along it
  const [wx, wz] = onWall(side, Z);
  kit.add('moon_gate', wx, 0, wz, { turn: side.turn, slot: side.slot });
  // behind the disc it is dark, or one would see the night through the gap. It goes away when the door opens.
  const dark = world.cut.like([{ get up() { return t < 0 && side.up; } }], GONE);
  kit.add('door_dark', onWall(side, 0, -0.3)[0], 0, wz, { turn: side.turn, slot: dark });
  for (const s of [-1, 1]) ctx.solid(26, Z + s * 0.9, 0.5, 0.1); // at the floor the opening is narrower than two tiles
  const track = (out, y, wide, tall, colour) => ctx.vb.add(onWall(side, 0, out)[0], y, Z + WAY / 2, wide, tall, WAY + 2 * R + 0.16, colour, 0.1);
  track(OUT, -0.02, 0.26, 0.05, '#120d1a');
  for (const s of [-1, 1]) track(OUT + s * 0.17, 0.01, 0.08, 0.07, '#4a4058');
  ctx.vb.add(onWall(side, 0, OUT)[0], 0.12, Z + WAY + R + 0.16, 0.44, 0.3, 0.2, '#4a4058', 0.1); // here it stops

  // ---------- the disc, with the seals already in it: each stays inside the stone until it is found
  const body = new THREE.Group();
  body.position.set(...onWall(side, Z, OUT).toSpliced(1, 0, HIGH));
  body.rotation.y = side.turn;
  scene.add(body);
  const batch = new KitBatch(kit.kit).add('door_disc', 0, 0, 0, { slot: side.slot });
  for (const [x, y] of SOCKETS) batch.add('seal', x, y, -0.06, { scale: 0.58, slot: side.slot });
  const mesh = world.put(batch, undefined, body);
  // the grain of the stone is painted on the place, not on the thing: on what turns it would swim
  mesh.material = solid({ map: palette({ [SHINE]: ['#ffffff', '#cfe4ff', '#7fb0ff', '#3f68e0'] }), palette: true });
  const { position, pal } = mesh.geometry.attributes;
  const { when, strip } = pieces.door_disc;

  let glow = 0; // how much of the blue light comes out
  const halo = world.glows.halo(onWall(side, 0, -0.3)[0], 0.8, Z, 3.4, '#6f9cff', 0.5, side.slot);
  ctx.lamp('#7fa8ff', 16, 7, onWall(side, 0, -0.9)[0], 1.2, Z, () => glow);

  let t = -1; // seconds since the last seal went in, -1: it is shut, Infinity: it is open
  let box = null; // what the hero cannot walk through
  function roll(way) {
    mesh.position.x = way;
    mesh.rotation.z = -way / R;
    if (box) grid.removeCollider(box);
    box = grid.addCollider(body.position.x, Z + way, 0.14, R - 0.06);
  }
  function shine(k) {
    when.forEach((w, i) => w >= 0 && pal.setX(i, ((w < k ? SHINE : strip[i]) + 0.5) / 96));
    pal.needsUpdate = true;
  }
  const light = (k) => halo((glow = k));

  let puffs = 0;
  const at = { x: body.position.x - 0.4, z: Z };
  door = {
    at,
    /** Where a seal goes, in the world. */
    socket: (i) => mesh.localToWorld(new THREE.Vector3(...SOCKETS[i], 0.12)),
    seat(i) {
      const n = pieces.seal.strip.length;
      for (let k = strip.length + i * n; k < strip.length + (i + 1) * n; k++) position.setZ(k, position.getZ(k) + 0.17);
      position.needsUpdate = true;
    },
    shut: () => light(0),
    /** `now`: it stood open already. */
    open(now) {
      t = now ? Infinity : 0;
      if (!now) return;
      shine(1);
      light(1);
      roll(WAY);
    },
    update(dt, hero) {
      if (t < 0 && world.hidden.observatory.visible) return door.open(true); // somebody has opened the room by hand
      if (t < 0 || t === Infinity) return;
      const before = t;
      t += dt;
      if (before < 0.3 && t >= 0.3) sfx.shadow(at);
      if (before < LIGHT) shine((t - 0.3) / (LIGHT - 0.4));
      if (t < LIGHT) return;
      if (before < LIGHT) {
        sfx['round-door'](at);
        actions.open('observatory');
      }
      const k = Math.min(1, (t - LIGHT) / ROLL);
      light(Math.min(1, k * 1.6));
      roll(WAY * k * k * (3 - 2 * k));
      while (grid.hitsProp(hero.x, hero.z, 0.27) && hero.x > at.x - 0.6) hero.x -= 0.01; // it pushes away who stands there
      if (t > LIGHT + puffs * 0.13) {
        puffs++;
        bursts.dust(at.x + 0.3, 0.05, Z + mesh.position.x - 0.5, '#8d7488', 3, { size: 0.3, spread: 0.4 });
        quests.tell('jolt', 0.3);
      }
      if (k < 1) return;
      t = Infinity;
      haptic(40);
      quests.tell('jolt', 0.5);
      bursts.dust(at.x + 0.3, 0.1, Z + WAY + R, '#8d7488', 10, { size: 0.36, spread: 0.6 });
      actions.recast(); // its shadow
      quests.finish('seals', at);
    },
  };
  roll(0);
}

/** A wall two tiles wide with a round opening, seen from +z, its face at z = 0. */
function gate() {
  const faces = [];
  const foot = Math.asin(MID / HOLE);
  const up = Math.atan2(TALL - MID, 1);
  const angles = [...Array.from({ length: 27 }, (_, i) => -foot + ((Math.PI + 2 * foot) * i) / 26), Math.atan2(-MID, 1), up, Math.PI - up, Math.PI - Math.atan2(-MID, 1)].sort((a, b) => a - b);
  // each ray from the middle: where it leaves the opening, and where the wall
  const rays = angles.map((a) => [HOLE, Math.min(1 / Math.abs(Math.cos(a)), (Math.sin(a) > 0 ? TALL - MID : MID) / Math.abs(Math.sin(a)))].map((d) => [Math.cos(a) * d, MID + Math.sin(a) * d]));
  const quad = (points, strip, shade) => faces.push({ points: points.map((p) => p.map((v) => v * 2)), strip, shade });
  const on = ([x, y], z) => [x, y, z];
  rays.slice(1).forEach(([in1, out1], i) => {
    const [in0, out0] = rays[i];
    quad([on(in0, 0), on(out0, 0), on(out1, 0), on(in1, 0)], 62, 100);
    quad([on(in1, -0.5), on(out1, -0.5), on(out0, -0.5), on(in0, -0.5)], 62, 150);
    quad([on(in0, 0), on(in1, 0), on(in1, -0.5), on(in0, -0.5)], 61, 170);
  });
  quad([[-1, TALL, 0], [1, TALL, 0], [1, TALL, -0.5], [-1, TALL, -0.5]], 61, 30);
  for (const s of [-1, 1]) faces.push(...block([s * 1.02, TALL / 2, -0.27], [0.16, TALL - 0.02, 0.46], 62, { edge: 0, shade: 150 })); // the walls beside it do not quite reach it
  for (const [x, y, wide] of [[-0.84, 1.58, 0.24], [-0.88, 1.43, 0.15], [0.8, 1.62, 0.3], [0.86, 1.47, 0.18], [0.1, 1.87, 0.26], [-0.5, 1.8, 0.2]]) faces.push(...block([x, y, 0.01], [wide, 0.11, 0.07], 62, { edge: 0.02, shade: 80 })); // like on the other walls
  // the stones around it
  const stones = 15;
  for (let i = 0; i < stones; i++) {
    const [a, b] = [i, i + 1].map((k, q) => -foot + 0.1 + ((Math.PI + 2 * foot - 0.2) * k) / stones + (q ? -0.012 : 0.012));
    const [r0, r1, d] = [HOLE - 0.02, HOLE + (i % 2 ? 0.16 : 0.2), i % 2 ? 0.045 : 0.06];
    const p = (t, r, z) => [Math.cos(t) * r, MID + Math.sin(t) * r, z];
    quad([p(a, r0, d), p(a, r1, d), p(b, r1, d), p(b, r0, d)], 61, 60 + (i % 3) * 30);
    quad([p(a, r1, d), p(a, r1, 0), p(b, r1, 0), p(b, r1, d)], 61, 30);
    quad([p(a, r0, 0), p(a, r0, d), p(b, r0, d), p(b, r0, 0)], 61, 190);
    quad([p(a, r0, 0), p(a, r1, 0), p(a, r1, d), p(a, r0, d)], 61, 150);
    quad([p(b, r0, d), p(b, r1, d), p(b, r1, 0), p(b, r0, 0)], 61, 150);
  }
  return madeOf(faces);
}

/** The disc around the z axis. `when`: for each point of a groove, how far light has run when it gets there (0 to 1), -1 for the stone. */
function disc() {
  const faces = [];
  const n = 50;
  const face = (points, strip, shade, when = -1) => faces.push({ points: points.map((p) => p.map((v) => v * 2)), strip, shade, when });
  const spot = (i, r, z) => [Math.sin((i / n) * TAU) * r, Math.cos((i / n) * TAU) * r, z];
  const far = (i) => 1 - Math.abs(((i / n) % 1) * 2 - 1); // 0 above, 1 below
  // from the edge to the middle: [radius, height, what ends there, shade]
  const line = [[R, -0.1], [R, 0.06, RIM, 60], [R - 0.05, 0.11, RIM, 20], [0.99, 0.11, RIM, 90], [0.97, 0.07, DARK, 90], [0.93, 0.07, DARK, 90], [0.91, 0.09, RIM, 30], [0.34, 0.09, STONE, 120], [0.32, 0.07, DARK, 90], [0.28, 0.07, DARK, 90], [0.26, 0.14, RIM, 40], [0.22, 0.16, GOLD, 40], [0.16, 0.13, GOLD, 120], [0, 0.13, RIM, 110]];
  for (let i = 0; i < n; i++)
    for (let k = 1; k < line.length; k++) {
      const [[r0, z0], [r1, z1, strip, shade]] = [line[k - 1], line[k]];
      face([spot(i + 1, r0, z0), spot(i, r0, z0), spot(i, r1, z1), spot(i + 1, r1, z1)], strip, shade, strip === DARK ? far(i + 0.5) * 0.7 + (k > 6 ? 0.25 : 0) : -1);
    }
  // a groove that goes from a socket to the next
  for (let i = 0; i < n; i++)
    if ((i + 0.5) % 10 > 3 && (i + 0.5) % 10 < 7) face([spot(i + 1, 0.65, 0.094), spot(i, 0.65, 0.094), spot(i, 0.61, 0.094), spot(i + 1, 0.61, 0.094)], DARK, 90, far(i + 0.5) * 0.7 + 0.1);
  // the sockets: a V of light stone, and in it the hole that waits for something of that shape
  const vees = [[[0, -0.27], [0.24, 0.24], [0.04, 0.24], [0, 0.13]], [[0, -0.19], [0.17, 0.19], [0.1, 0.19], [0, -0.02]]];
  SOCKETS.forEach(([x, y], i) =>
    vees.forEach((half, hole) => {
      for (const s of [-1, 1]) {
        const points = half.map(([a, b], k) => [x + s * a, y + b + (s > 0 && b > 0.18 && k < 3 ? 0.05 : 0), 0.096 + hole * 0.006]); // the arm of the katana is longer
        face(s > 0 ? points : points.reverse(), hole ? DARK : PALE, hole ? 230 : 70, hole ? far(i * 10) * 0.7 + 0.1 : -1);
      }
    }),
  );
  const piece = madeOf(faces);
  piece.when = faces.flatMap(({ points, when }) => points.map(() => when));
  return piece;
}
