// A square of cloth: it falls over round things, lies there without costing anything, and slides off when somebody pulls it.
// Plain maths, so scripts/check.mjs can test it. rooms/trophies.js draws it.

export const SIDE = 25; // points on each side
const STEP = 1 / 60; // seconds
const FALL = 9 * STEP * STEP;
const TRIES = 6; // how often the threads are put right in one step
const GRIP = 28; // steps that somebody pulls
const LAID = 110; // steps after which it lies still,
const DOWN = 170; // and after which it is still on the floor

// Threads between neighbours, across every hole of the net, and longer ones that keep it from folding like paper: [a, b, length, how stiff]
const threads = [];
for (let j = 0; j < SIDE; j++)
  for (let i = 0; i < SIDE; i++)
    for (const [di, dj, stiff] of [[1, 0, 1], [0, 1, 1], [1, 1, 0.5], [-1, 1, 0.5], [2, 0, 0.12], [0, 2, 0.12]])
      if (i + di >= 0 && i + di < SIDE && j + dj < SIDE) threads.push([(j * SIDE + i) * 3, ((j + dj) * SIDE + i + di) * 3, Math.hypot(di, dj), stiff / 2]);
const [FROM, TO] = [0, 1].map((n) => Uint16Array.from(threads, (t) => t[n]));
const [LONG, STIFF] = [2, 3].map((n) => Float32Array.from(threads, (t) => t[n]));

/**
 * All in tiles around the middle of what it covers: `size` of a side, `turn`, `balls` [[x, y, z, r]] standing for the thing,
 * a square block under it (`top` high, `half` wide on each side) and the `ground` around, a function of (x, z).
 */
export function createCloth({ size, turn = 0, balls, top, half, ground = () => 0 }) {
  const net = size / (SIDE - 1);
  const high = Math.max(...balls.map(([, y, , r]) => y + r)) + 0.06;
  const wide = Math.max(...balls.map(([x, , z, r]) => Math.hypot(x, z) + r)) + 0.02;
  const at = new Float32Array(SIDE * SIDE * 3);
  for (let k = 0; k < SIDE * SIDE; k++) {
    const [x, z] = [((k % SIDE) / (SIDE - 1) - 0.5) * size, (Math.floor(k / SIDE) / (SIDE - 1) - 0.5) * size];
    at.set([x * Math.cos(turn) + z * Math.sin(turn), high + Math.sin(k * 1.7) * 0.004, z * Math.cos(turn) - x * Math.sin(turn)], k * 3);
  }
  const was = at.slice();
  let age = 0;
  let pull = null; // { x, z, hand: the points that are held, age }

  function step() {
    age++;
    const held = pull && pull.age++ < GRIP;
    const slow = pull ? 0.985 : 0.95;
    for (let k = 0; k < at.length; k += 3) {
      const vx = (at[k] - was[k]) * slow;
      const vy = (at[k + 1] - was[k + 1]) * slow;
      const vz = (at[k + 2] - was[k + 2]) * slow;
      was[k] = at[k];
      was[k + 1] = at[k + 1];
      was[k + 2] = at[k + 2];
      // what still lies on top is drawn after the rest, or it would stay there
      const drawn = pull && at[k + 1] > top - 0.06 ? 0.0016 : 0;
      at[k] += vx + (pull ? pull.x * drawn : 0);
      at[k + 1] += vy - FALL;
      at[k + 2] += vz + (pull ? pull.z * drawn : 0);
    }
    if (held)
      for (const k of pull.hand) {
        at[k] = was[k] + pull.x * 0.048;
        at[k + 1] = was[k + 1] - 0.012;
        at[k + 2] = was[k + 2] + pull.z * 0.048;
      }
    const thin = pull ? Math.max(0, 1 - Math.max(0, pull.age - 18) / 26) : 1; // horns and beaks must not hold it for ever
    for (let n = 0; n < TRIES; n++) {
      for (let t = 0; t < FROM.length; t++) {
        const i = FROM[t];
        const j = TO[t];
        const x = at[j] - at[i];
        const y = at[j + 1] - at[i + 1];
        const z = at[j + 2] - at[i + 2];
        const d = Math.sqrt(x * x + y * y + z * z) || 1e-6;
        const k = ((d - LONG[t] * net) / d) * STIFF[t];
        at[i] += x * k;
        at[i + 1] += y * k;
        at[i + 2] += z * k;
        at[j] -= x * k;
        at[j + 1] -= y * k;
        at[j + 2] -= z * k;
      }
      if (n % 2) collide(thin);
    }
  }
  function collide(thin) {
    const grip = pull ? 0.04 : 0.3; // how much it sticks to what it touches
    for (let k = 0; k < at.length; k += 3) {
      const near = Math.hypot(at[k], at[k + 2]) < wide; // most of it hangs beside them
      for (let n = near ? balls.length : 0; n--; ) {
        const b = balls[n];
        const x = at[k] - b[0];
        const y = at[k + 1] - b[1];
        const z = at[k + 2] - b[2];
        const d = x * x + y * y + z * z;
        const far = (b[3] + 0.02) * thin;
        if (d >= far * far) continue;
        const push = far / (Math.sqrt(d) || 1e-6);
        at[k] = b[0] + x * push;
        at[k + 1] = b[1] + y * push;
        at[k + 2] = b[2] + z * push;
        stick(k, grip);
      }
      const ax = Math.abs(at[k]);
      const az = Math.abs(at[k + 2]);
      if (at[k + 1] < top && ax < half && az < half) {
        if (top - at[k + 1] < half - Math.max(ax, az)) at[k + 1] = top;
        else if (ax > az) at[k] = Math.sign(at[k]) * half;
        else at[k + 2] = Math.sign(at[k + 2]) * half;
        stick(k, grip);
      }
      // the folds of what lies on the floor: every point keeps a height of its own
      const low = ground(at[k], at[k + 2]) + 0.055 + 0.04 * Math.sin(k * 0.71) * Math.cos(k * 0.043);
      if (at[k + 1] < low) {
        at[k + 1] = low;
        stick(k, 0.5);
      }
    }
  }
  const stick = (k, much) => {
    for (let c = 0; c < 3; c++) was[k + c] += (at[k + c] - was[k + c]) * much;
  };

  return {
    at,
    /** Nothing moves any more. */
    get still() {
      return pull ? pull.age > DOWN : age > LAID;
    },
    step,
    /** Somebody pulls it off, towards (x, z). */
    slide(x, z) {
      const long = Math.hypot(x, z) || 1;
      const way = (k) => (at[k] * x + at[k + 2] * z) / long;
      const hem = Array.from({ length: SIDE * SIDE }, (_, k) => k * 3).sort((a, b) => way(b) - way(a));
      pull = { x: x / long, z: z / long, hand: hem.slice(0, 14), age: 0 };
    },
  };
}
