import * as THREE from 'three';
import { sfx } from '../audio.js';
import { CONFIG, money, monthLabel } from '../config.js';
import { columns } from '../figures.js';
import { locale } from '../i18n.js';
import { KitBatch, madeOf, paint, palette } from '../kit.js';
import { solid } from '../render.js';
import { turned } from '../shapes.js';

// The payouts as columns of coins, in a row behind the chest: they rise from the floor the first time it opens.
// Then they stay: who closes the panel can walk along them, read month and amount, and touch them to hear their note again.

const BEHIND = 2.12; // tiles from the chest to the row
const COIN = 0.1; // tiles, about: whole coins, but a column ends exactly where its amount says
const FOOT = 0.045; // the bottom of a plate
const LID = 0.4; // seconds: first the chest opens
const RISE = 0.5; // for one column
const ALL = 1.5; // for all of them, one after the other
const HOP = 0.35; // the coins fly on for a moment, those at the top more
/** Milliseconds from the hand on the chest to the panel, the first time. */
export const SHOW = (LID + ALL + HOP) * 1000;
const GOLD = ['#ffe28a', '#ffc24a', '#ffa626', '#c85e1a', '#7c3018'].map((c) => new THREE.Color(c)); // light .. dark

/** What a visitor has done here, for whoever wants to know. `read`: the columns that said month and amount. `touched`: their notes, in order. */
export const visited = { count: 0, risen: false, read: new Set(), touched: [] };

/** `at`: where the chest is. Returns rise(): true if there is something to look at before the panel. */
export function payoutColumns(ctx, at, random) {
  const { kit, scene, world, updaters, actions } = ctx;
  kit.kit.pieces.plate ??= turned([[1, 0, 54], [1, 0.07, 54], [0.92, 0.13, 54], [0.84, 0.13, 54], [0.82, 0.08, 55], [0, 0.08, 55]], 18);
  const list = columns(CONFIG.performance.payouts).map((c) => {
    const [x, z, half] = [at.x + c.x, at.z - BEHIND, c.wide / 2 + 0.06];
    kit.add('plate', x, 0, z, { scale: [half * 2, 1, half * 2] });
    // before they rise too: nobody is where the coins come out. As deep as this, who stands before or behind them is on a free tile
    ctx.solid(x, z, half, 0.36);
    const low = Math.min(c.tall, 1.49); // from 1.5 on bats would sit on it (cut.tops), when there is nothing there yet
    return { ...c, x, z, half, count: c.tall && Math.max(1, Math.round(c.tall / COIN)), slot: world.cut.add(x, z, c.wide / 2, low, low - c.tall + 0.14), text: {}, from: 0, hop: 0, step: 0 };
  });

  // every coin is a bit out of line and turned in its own way; the V of the one at the top can be read from the door
  const coins = list.flatMap((c) =>
    Array.from({ length: c.count }, (_, j) => {
      const top = j === c.count - 1;
      const off = () => (random() - 0.5) * (top ? 0.03 : 0.07);
      return { c, y: FOOT + (j * c.tall) / c.count, high: (j + 1) / c.count, x: c.x + off(), z: c.z + off(), turn: top ? off() * 9 : random() * 6, tone: 0.95 + random() * 0.3 };
    }),
  );
  if (!coins.length) return () => false; // no payouts, or none with an amount
  visited.count = list.length;
  const mesh = new THREE.InstancedMesh(coin(kit.kit), solid({ map: palette(), palette: true, vertexColors: true }), coins.length);
  // silver is white here, and glints: the colour is in the coin itself
  mesh.geometry.setAttribute('pal', new THREE.InstancedBufferAttribute(Uint8Array.from(coins.flatMap(({ c }) => [...paint({ strip: [56], shade: [0] }, c)])), 4, true));
  scene.add(mesh);
  const [m, p, q, s, up, colour] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Color()];
  const part = (t, long) => Math.min(1, Math.max(0, t / long));
  const write = (now) => {
    coins.forEach(({ c, x, y, z, high, turn }, i) => {
      const deep = (1 - part(now - c.from, RISE)) ** 2 * (c.tall + FOOT);
      const hop = Math.sin(part(now - c.hop, HOP) * Math.PI) * 0.16 * high ** 2;
      mesh.setMatrixAt(i, m.compose(p.set(x, y - deep + hop, z), q.setFromAxisAngle(up, turn), s.set(c.wide, c.tall / c.count, c.wide)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  /** The column that is being read shines among the others, or nobody knows which one the words speak of. */
  const light = (read) => {
    coins.forEach(({ c, tone }, i) => mesh.setColorAt(i, colour.setScalar(tone * (!read ? 1 : c === read ? 1.25 : 0.5))));
    mesh.instanceColor.needsUpdate = true;
  };
  const seconds = () => performance.now() / 1000;
  light();
  write(Infinity);
  mesh.computeBoundingSphere(); // of the columns as they will stand
  write(-1); // under the floor, where they can be prepared with the rest (engine.warm)

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let until = 0; // something moves until then
  let read, asked; // the column that is lit, the one whose words are on the screen in this frame
  updaters.push(() => {
    mesh.visible = visited.risen;
    if (asked !== read) light((read = asked));
    asked = undefined;
    if (!until) return;
    const now = seconds();
    write(now);
    let stands = false;
    for (const c of list) {
      if (c.step === 0 && now > c.from) sfx.pile(c.note, { x: c.x, z: at.z + 2 }), c.step++; // from where one stands, or the chest covers it
      if (c.step === 1 && now > c.hop) (stands = true), c.step++;
    }
    if (stands) actions.recast(); // its shadow is on the floor
    if (now > until) until = 0;
  });

  return () => {
    if (visited.risen) return false;
    visited.risen = true;
    const now = seconds();
    list.forEach((c, i) => {
      const high = Math.max(0.5, c.tall); // for a finger, also when there is a single coin
      c.from = now + LID + (i * (ALL - RISE)) / Math.max(1, list.length - 1);
      c.hop = c.from + RISE;
      if (calm.matches) [c.from, c.hop, c.step] = [0, 0, 1];
      ctx.item({
        id: 'payout-' + i,
        x: c.x,
        z: c.z,
        radius: 1.5,
        stand: { x: c.x + Math.sign(c.x - at.x) * 0.28, z: c.z + 0.66 }, // a bit aside, or he would hide a low one
        prompt() {
          asked = c;
          visited.read.add(i);
          return (c.text[locale()] ??= `${monthLabel(c.payout.date)} · ${money(c.payout.amount)}`);
        },
        hitBox: [c.x, high / 2, c.z, c.half * 2, high, c.half * 2],
        sound: () => ['pile', c.note],
        action() {
          visited.touched.push(c.note);
          if (calm.matches) return;
          c.hop = seconds();
          until = Math.max(until, c.hop + HOP);
        },
      });
    });
    until = calm.matches ? now : now + SHOW / 1000;
    return true;
  };
}

/** A coin one tile wide and high, painted from GOLD: a dark line under it, a rim, the V of the house. */
function coin(kit) {
  const { pieces } = kit;
  pieces.payout_coin ??= turned([[0.92, 0, 4], [1, 0.22, 4], [1, 1.66, 2], [0.95, 2, 0], [0.78, 2, 1], [0.75, 1.84, 3], [0, 1.84, 2]], 18);
  const arms = [[[-0.42, -0.38], [0, 0.5], [0, 0.16], [-0.2, -0.38]], [[0.42, -0.38], [0.2, -0.38], [0, 0.16], [0, 0.5]]];
  pieces.payout_mark ??= madeOf(arms.map((arm) => ({ points: arm.map(([x, z]) => [x, 1.9, z]), strip: 3, shade: 70 })));
  const g = new KitBatch(kit).add('payout_coin', 0, 0, 0).add('payout_mark', 0, 0, 0).build();
  const c = new THREE.Color();
  g.setAttribute('color', new THREE.Float32BufferAttribute([pieces.payout_coin, pieces.payout_mark].flatMap(({ strip, shade }) => strip.flatMap((k, i) => c.copy(GOLD[k]).multiplyScalar(1.95 - shade[i] / 180).toArray())), 3));
  return g;
}
