import * as THREE from 'three';
import { KitBatch, madeOf } from './kit.js';
import { LAYER } from './render.js';
import { turned } from './shapes.js';
import { reaches } from './stroke.js';

// The bamboo of the secret garden. Every cane is drawn as two halves, so that the katana can pass between them: the upper one slides
// along the cut, drops beside the stump and topples. Like the vases, the canes are whole again when the hero has been elsewhere.

export const CUT = 0.52; // tiles: how high the blade passes in front of the hero (stroke.js)
const THICK = 0.07;
const HIGH = 1.9; // tiles from the cut to the tip, before it is made longer or shorter
const BACK = 25; // seconds before a cane can come back
const SLIDE = 0.2; // seconds along the cut,
const TOPPLE = 0.75; // then until it lies down
const REST = 0.5; // and until it is still

/** The upper half `t` seconds after the stroke: how far it has slid (0 to 1), how high its foot is and how far it has leaned over. */
export function falling(t, from = CUT) {
  const loose = Math.max(0, t - SLIDE);
  const down = loose - TOPPLE;
  return {
    slid: Math.min(1, t / SLIDE) ** 2,
    foot: Math.max(0, from - 5.5 * loose * loose),
    lean: down < 0 ? (Math.PI / 2) * (loose / TOPPLE) ** 2.6 : Math.PI / 2 - 0.1 * Math.abs(Math.sin(down * 9)) * Math.exp(-down * 6),
  };
}

/** Where a cane of this length lies down: the free way nearest to the one it is pushed. */
export function wayDown(x, z, wish, long, free) {
  for (const more of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.5, -2.5, 3.1]) {
    const a = wish + more;
    if ([0.25, 0.5, 0.75, 1].every((k) => free(x + Math.sin(a) * long * k, z + Math.cos(a) * long * k))) return a;
  }
  return wish;
}

/** `spots`: [x, z, how tall]. `strips`: { cane, leaf, flesh } of the colour table. */
export function createBamboo({ parent, kit, material, spots, strips: { cane, leaf, flesh }, grid, bursts, random, calm = false }) {
  // in units of the models: half a tile
  const joint = (y, r) => [[r, y - 0.05, cane], [r + 0.04, y - 0.02, cane], [r + 0.04, y + 0.03, cane], [r, y + 0.06, cane]];
  kit.pieces.cane_low ??= turned([[0.142, -0.1, cane], ...joint(0.42, 0.142), [0.14, CUT * 2, cane], [0.139, CUT * 2, flesh]], 7);
  kit.pieces.cane_high ??= turned([[0, 0, flesh], [0.139, 0, flesh], ...[0.12, 0.76, 1.4, 2.04, 2.6, 3.1].flatMap((y, i) => joint(y, 0.138 - i * 0.013)), [0.03, HIGH * 2, cane]], 7);
  // a hand of long leaves hangs from each of the upper joints
  const faces = [];
  [1.4, 2.04, 2.3, 2.6, 2.95, 3.1, 3.5, 3.75].forEach((y, i) => {
    for (let k = 0; k < 4; k++) {
      const a = i * 2.4 + (k - 1.5) * 0.34;
      const [long, wide, sink] = [0.72 + random() * 0.3, 0.1, 0.16 + random() * 0.5];
      const at = (d, side, up) => [Math.sin(a) * d + Math.cos(a) * side, y + up, Math.cos(a) * d - Math.sin(a) * side];
      const [root, left, right, tip] = [at(0.05, 0, 0), at(long * 0.5, -wide, 0.12 - sink * 0.35), at(long * 0.5, wide, 0.12 - sink * 0.35), at(long, 0, -sink)];
      for (const points of [[root, right, tip], [root, tip, left], [tip, right, root], [left, tip, root]]) faces.push({ points, strip: leaf, shade: Math.round(10 + random() * 120) });
    }
  });
  kit.pieces.cane_leaves ??= madeOf(faces);

  const draw = (...names) => {
    const batch = new KitBatch(kit);
    for (const name of names) batch.add(name, 0, 0, 0);
    const mesh = new THREE.InstancedMesh(batch.build(), material, spots.length);
    mesh.layers.set(LAYER.solid);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(34.5, 1, 6.5), 9); // the whole garden: canes fall
    parent.add(mesh);
    return mesh;
  };
  const [low, high] = [draw('cane_low'), draw('cane_high', 'cane_leaves')];
  const [m, q, turn, axis, at, size, slant] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
  const UP = new THREE.Vector3(0, 1, 0);

  const canes = spots.map(([x, z, tall], i) => ({ x, z, r: 0.12, tall, i, turn: random() * 6, cut: CUT, slope: [0, 0], way: 0, gone: 0, t: Infinity }));
  function pose(c, t) {
    turn.setFromAxisAngle(UP, c.turn);
    // both halves are slanted along the cut
    slant.identity();
    [slant.elements[1], slant.elements[9]] = c.slope;
    m.compose(at.set(c.x, 0, c.z), turn, size.set(1, c.cut / CUT, 1)).premultiply(slant.setPosition(0, -c.slope[0] * c.x - c.slope[1] * c.z, 0));
    low.setMatrixAt(c.i, m);
    const { slid, foot, lean } = c.gone ? falling(t, c.cut) : { slid: 0, foot: c.cut, lean: 0 };
    q.setFromAxisAngle(axis.set(Math.cos(c.way), 0, -Math.sin(c.way)), lean);
    const steep = Math.hypot(...c.slope);
    const aside = slid * THICK * 2.6; // down the slope of the cut
    at.set(c.x - (c.slope[0] / (steep || 1)) * aside, Math.max(0, foot - aside * steep) + Math.sin(lean) * THICK, c.z - (c.slope[1] / (steep || 1)) * aside);
    m.compose(at, q.multiply(turn), size.set(1, (c.tall - c.cut) / HIGH, 1));
    if (c.gone) m.multiply(slant.identity().set(1, 0, 0, 0, ...slopeOf(c), 0, 0, 0, 1, 0, 0, 0, 0, 1));
    high.setMatrixAt(c.i, m);
    low.instanceMatrix.needsUpdate = high.instanceMatrix.needsUpdate = true;
  }
  // the slope as the cane sees it, which is turned and made longer
  const slopeOf = (c) => {
    const k = HIGH / (c.tall - c.cut);
    return [(c.slope[0] * Math.cos(c.turn) - c.slope[1] * Math.sin(c.turn)) * k, 1, (c.slope[0] * Math.sin(c.turn) + c.slope[1] * Math.cos(c.turn)) * k];
  };
  for (const c of canes) {
    grid.addCollider(c.x, c.z, 0.08);
    pose(c, 0);
  }

  return {
    canes,
    /** `lean`: how much the stroke is tilted, up on the left of the hero. Returns the canes it has cut: the shadows must be drawn again. */
    strike(hero, facing, lean, now) {
      const hit = canes.filter((c) => !c.gone && reaches(hero, facing, c.x, c.z, THICK));
      for (const c of hit) {
        const to = hero.around ? Math.atan2(c.x - hero.x, c.z - hero.z) : facing; // when he spins, away from him
        c.slope = [Math.cos(facing) * Math.tan(lean), -Math.sin(facing) * Math.tan(lean)];
        c.cut = Math.max(0.32, Math.min(0.85, CUT + (c.x - hero.x) * c.slope[0] + (c.z - hero.z) * c.slope[1]));
        c.way = wayDown(c.x, c.z, to - 0.8, c.tall - c.cut, (x, z) => !grid.isWall(Math.round(x), Math.round(z)) && !grid.hitsProp(x, z, 0.08));
        c.gone = now;
        c.t = calm ? 9 : 0;
        pose(c, 9); // its shadow is drawn once, where it will lie
        bursts.pieces(c.x, c.cut, c.z, ['#e8dcae', '#a9cf74', '#6fa653'], 5, { way: { x: Math.sin(to), z: Math.cos(to) }, size: 0.045, spread: 0.05, force: 0.7 });
      }
      return hit;
    },
    /** The hero is in the room `here`. Returns true when canes have come back. */
    restore(here, now) {
      const back = canes.filter((c) => c.gone && here !== 'shrine' && now - c.gone > BACK);
      for (const c of back) {
        Object.assign(c, { gone: 0, t: Infinity, cut: CUT, slope: [0, 0], way: 0 });
        pose(c, 0);
      }
      return back.length > 0;
    },
    update(dt) {
      for (const c of canes) {
        if (c.t > SLIDE + TOPPLE + REST) continue;
        const lands = c.t < SLIDE + TOPPLE && c.t + dt >= SLIDE + TOPPLE;
        c.t += dt;
        pose(c, c.t);
        if (!lands) continue;
        const long = (c.tall - c.cut) * 0.7;
        bursts.pieces(c.x + Math.sin(c.way) * long, 0.12, c.z + Math.cos(c.way) * long, ['#9fe08a', '#4fae72', '#23695f'], 8, { size: 0.045, spread: 0.4, force: 0.45 });
      }
    },
  };
}
