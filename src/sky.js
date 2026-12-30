// The picture in the telescope: the night, the Earth at dawn, and a katana that falls towards it and turns as it falls.
// It is worked out pixel by pixel into plain bytes, without a canvas or a renderer: a phone needs two or three milliseconds for it.
// The unit is the radius of the round picture: x to the right, y down, both 0 in the middle.

const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const ramp = (...colours) => colours.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
const NIGHT = ramp('#03040c', '#060818', '#0a0d24', '#131331', '#20193a');
const SEA = ramp('#020617', '#051130', '#0a2356', '#11428a', '#2470ba', '#58a9e2', '#b4e6fb');
const CLOUD = ramp('#0b1230', '#1b2855', '#3b508c', '#728dc2', '#b2c7e8', '#e9f0fc', '#fffaee');
const AIR = ramp('#ecfbff', '#9fe0ff', '#4aa9fb', '#1f66dc', '#133c9c', '#0c2262', '#081238', '#050a20'); // from the ground up
const DAWN = ramp('#fff8e4', '#ffd9a0', '#ff9c74', '#c8609a', '#5b3f9e', '#1f2468', '#0b133c', '#050a20');
const STEEL = ramp('#141b2e', '#34435f', '#6a80a3', '#a5bad6', '#dce8f6', '#ffffff');
const BLACK = ramp('#04050b', '#0c1019', '#1a2130', '#323f57', '#7389a8', '#e4f0ff');
const RIM = ramp('#f0c89c', '#5580c4'); // the dawn on its right side, the blue of the Earth on the left one
const LIGHT = [128, 196, 255]; // of the trail

const EARTH = { x: 0.14, y: 2.06, r: 1.72 };
const STORM = { x: -0.13, z: 0.6 }; // on the ground: to the right, and towards us
const TIP = [-0.1, 0.44]; // where the point of the katana comes to rest, right over the storm
const LEAN = 0.2; // of the fall, from the vertical
const [BLADE, LONG] = [0.86, 1.18]; // up to the guard, and the whole katana

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const hash = (i) => { const s = Math.sin(i * 127.1 + (i % 97) ** 2 + 11.7) * 43758.5453; return s - Math.floor(s); };

// clouds and smoke: a square of soft noise that goes on over its edges
const N = 128;
let noise;
function makeNoise() {
  const out = new Float32Array(N * N);
  for (const [cells, much] of [[4, 0.5], [8, 0.26], [16, 0.15], [32, 0.09]]) {
    const at = (x, y) => hash((x % cells) + (y % cells) * 57 + cells * 131);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const [x, y] = [(i / N) * cells, (j / N) * cells];
        const [a, b] = [Math.floor(x), Math.floor(y)];
        const [u, v] = [x - a, y - b].map((k) => k * k * (3 - 2 * k));
        out[j * N + i] += much * ((at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v);
      }
    }
  }
  return out;
}
const smoke = (x, y) => noise[((Math.floor(y * N) & (N - 1)) * N) + (Math.floor(x * N) & (N - 1))];

/** A round picture of radius `r` pixels. paint() works on `bytes`: size x size pixels, four bytes each. */
export function createSky(r) {
  noise ??= makeNoise();
  const size = r * 2 + 1;
  const bytes = new Uint8ClampedArray(size * size * 4).map((_, i) => (i % 4 === 3 ? 255 : 0));
  const still = new Uint8Array(size * size * 3); // the night behind everything
  const wide = new Int16Array(size); // of the circle, on each side of the middle of a row
  const twinkle = []; // the stars that are not still: [byte, colour, how fast]

  for (let j = 0; j < size; j++) {
    wide[j] = Math.floor(Math.sqrt(Math.max(0, (r + 0.4) ** 2 - (j - r) ** 2)));
    for (let i = 0; i < size; i++) {
      const [x, y] = [(i - r) / r, (j - r) / r];
      const band = Math.abs(x * 0.62 + y * 0.78 + 0.34); // the milky way, low on the left
      const cloud = clamp(1 - band * 2.1) * clamp(smoke(x * 0.35 + 0.2, y * 0.35) * 2.6 - 0.7);
      const c = NIGHT[Math.min(4, Math.floor(0.4 + cloud * 3.6 + DITHER[(j & 3) * 4 + (i & 3)]))];
      still.set(c, (j * size + i) * 3);
    }
  }
  for (let n = 0; n < 190; n++) {
    const [i, j] = [Math.floor(hash(n) * size), Math.floor(hash(n + 500) * size * 0.8)];
    const big = n % 13 === 0;
    const k = big ? 1 : 0.28 + 0.6 * hash(n + 900) ** 2;
    const c = (n % 5 === 1 ? [255, 226, 190] : n % 3 ? [226, 236, 255] : [164, 196, 255]).map((v) => v * k);
    for (const [a, b] of big ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]) {
      if (i + a >= size || j + b >= size) continue;
      still.set(c, ((j + b) * size + i + a) * 3);
      if (n % 4 === 0) twinkle.push([((j + b) * size + i + a) * 3, c, 0.7 + hash(n + 77) * 1.6]);
    }
  }

  const turnX = new Float32Array(256); // how the storm has turned the air, by the square of the distance from its eye
  const turnZ = new Float32Array(256);
  const deep = new Float32Array(256);

  function earth(time, y0) {
    for (let n = 0; n < 256; n++) {
      const far = Math.sqrt(n / 400);
      const a = 3.1 * Math.log(far + 0.05) + time * 0.05;
      turnX[n] = Math.cos(a);
      turnZ[n] = Math.sin(a);
      deep[n] = 0.5 * Math.exp((-n / 400) * 13) - 0.9 * Math.exp((-n / 400) * 900);
    }
    const R = EARTH.r;
    for (let j = 0; j < size; j++) {
      const y = (j - r) / r - y0;
      for (let i = r - wide[j]; i <= r + wide[j]; i++) {
        const at = j * size + i;
        const x = (i - r) / r - EARTH.x;
        const d = Math.sqrt(x * x + y * y) / R;
        const b = DITHER[(j & 3) * 4 + (i & 3)];
        const sun = Math.exp(-((x - 0.3) ** 2) * 3.4); // where the dawn is, behind the curve: a glow, never a disc
        let c;
        let [warm, d1] = [0, null];
        if (d > 1.13) {
          bytes[at * 4] = still[at * 3], bytes[at * 4 + 1] = still[at * 3 + 1], bytes[at * 4 + 2] = still[at * 3 + 2];
          continue;
        }
        if (d >= 1) {
          const k = Math.sqrt(d - 1) * 20 * (1.16 - 0.34 * sun) + b;
          if (k >= 7.2) {
            bytes[at * 4] = still[at * 3], bytes[at * 4 + 1] = still[at * 3 + 1], bytes[at * 4 + 2] = still[at * 3 + 2];
            continue;
          }
          c = AIR[k | 0];
          warm = Math.floor(clamp(sun * 1.35 - 0.25) * 6 + b) / 6;
          d1 = DAWN[k | 0];
        } else {
          const z = Math.sqrt(1 - d * d);
          const X = x / R;
          const light = clamp(0.66 * (-y / R) + 0.62 * X - 0.42 * z + 0.12);
          const [px, pz] = [X - STORM.x, z - STORM.z];
          const n = Math.min(255, (px * px + pz * pz) * 400) | 0;
          const [u, v] = [px * turnX[n] - pz * turnZ[n], px * turnZ[n] + pz * turnX[n]];
          const fine = 0.34 * clamp(z * 2.6);
          const thick = smoke(u * 1.15 + 0.4, v * 1.15) * 0.66 + (smoke(u * 3.4, v * 3.4 + 0.3) - 0.5) * fine + 0.17 + deep[n];
          const lit = thick - smoke(u * 1.15 + 0.41, v * 1.15 - 0.012) * 0.66 - (smoke(u * 3.4 + 0.01, v * 3.4 + 0.288) - 0.5) * fine - 0.17 - deep[n]; // the side towards the dawn is brighter
          const haze = clamp(1 - z * 3.6);
          if (thick > 0.545 + b * 0.06) c = CLOUD[Math.min(6, Math.max(0, light * 6.6 + (thick - 0.55) * 3 + lit * 9 + haze * 1.6 + b * 0.9 - 0.3)) | 0];
          else c = SEA[Math.min(6, Math.max(0, light * 4.2 + haze * 2.4 + sun * haze * 1.2 + b - 0.4)) | 0];
        }
        for (let n = 0; n < 3; n++) bytes[at * 4 + n] = warm ? c[n] + (d1[n] - c[n]) * warm : c[n];
      }
    }
  }

  const add = (at, k) => { for (let n = 0; n < 3; n++) bytes[at + n] += LIGHT[n] * k; };
  const put = (at, c) => { bytes[at] = c[0], bytes[at + 1] = c[1], bytes[at + 2] = c[2]; };

  /** `near` 0..1: how close it is, and how bright its trail. `gone` 0..1: it falls away from us into the storm. */
  function katana(time, near, gone) {
    const big = (0.56 + 0.54 * near) * (1 - 0.8 * gone);
    const lean = LEAN + 0.012 * Math.sin(time * 0.9);
    const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
    const tipX = TIP[0] + (1 - near) * 0.17 - gone * 0.03;
    const tipY = TIP[1] - (1 - near) * 0.42 + gone * 0.2 + 0.006 * Math.sin(time * 1.7);
    const one = 1 / (r * big); // a pixel, in lengths of the katana
    const turn = time * 0.8 - 0.3 * Math.sin(time * 1.6); // it shows its flat side longer than its edge
    const [c, s] = [Math.cos(turn), Math.sin(turn)];

    // the blade across: spine, ridge, edge, ridge, spine. [along the width, along the thickness], then the angle its faces look to
    const U = [-0.5, -0.1, 0.5, -0.1, -0.5];
    const V = [-0.12, -0.19, 0, 0.19, 0.12];
    const looks = U.map((u, n) => { const m = (n + 1) % 5; return Math.atan2(-(U[m] - u), V[m] - V[n]) + turn; });
    const glint = (angle, along) => { let a = (angle + (along - 0.4) * 1.1) % 6.2832; if (a > 3.1416) a -= 6.2832; if (a < -3.1416) a += 6.2832; return Math.max(0, 1 - Math.abs(a - 0.5) / 0.5) + 0.8 * Math.max(0, 1 - Math.abs(a + 1.2) / 0.34); };
    const W = 0.076;
    const xs = [0, 0, 0, 0, 0];

    for (let j = 0; j < size; j++) {
      const y = (j - r) / r - tipY;
      if (y > 0.09) break;
      const middle = tipX - (y / cos) * sin; // of the katana on this row
      const from = Math.max(r - wide[j], Math.floor((middle - 0.17) * r + r));
      const to = Math.min(r + wide[j], Math.ceil((middle + 0.17) * r + r));
      for (let i = from; i <= to; i++) {
        const x = (i - r) / r - tipX;
        const along = (x * sin - y * cos) / big; // from the point up
        const q = (x * cos + y * sin) / big;
        const b = DITHER[(j & 3) * 4 + (i & 3)];
        const at = (j * size + i) * 4;

        // the trail: threads of light that run up from the katana, loose and dark as they get far
        const aside = Math.abs(q) / (0.05 + 0.035 * along);
        if (along > 0 && aside < 1) {
          const k = near * (1 - aside) * Math.exp(-Math.abs(along - 0.75) / (0.28 + 0.75 * near + gone)) * (0.25 + 1.5 * smoke(Math.floor(q * r * big) * 0.173, along * 0.45 - time * 1.1) ** 2 * 2);
          add(at, Math.floor(k * 6 + b) / 6);
        }
        // the air it pushes, around the point
        const push = near * Math.exp(-(q * q + (along - 0.02) ** 2) * 420);
        if (push > 0.05) add(at, (Math.floor(push * 5 + b) / 5) * 0.7);

        const sag = -0.05 * (1 - (2 * (along / LONG) - 1) ** 2); // the curve of the katana, that one sees turn
        if (along > -one && along < BLADE) {
          const tip = clamp(along / 0.1);
          const w = W * (0.8 + 0.2 * (along / BLADE));
          let [low, high] = [9, -9];
          for (let n = 0; n < 5; n++) {
            xs[n] = ((-0.5 + (U[n] + 0.5) * Math.sqrt(tip)) * c + V[n] * tip * s) * w + sag * c;
            if (xs[n] < low) low = xs[n];
            if (xs[n] > high) high = xs[n];
          }
          if (q < low - one || q > high + one) continue;
          if (q < low || q > high) { put(at, BLACK[0]); continue; } // a dark line around it, like everything in the game
          if (q > high - one || q < low + one) { put(at, RIM[q > high - one ? 0 : 1]); continue; }
          for (let n = 0; n < 5; n++) {
            const [a, z] = [xs[n], xs[(n + 1) % 5]];
            if (a > z || q < a || q > z) continue; // it looks away from us, or it is not here
            const bevel = n === 1 || n === 2;
            const e = n === 1 ? (q - a) / (z - a + 1e-6) : (z - q) / (z - a + 1e-6); // from the ridge to the edge
            const shine = glint(looks[n], along);
            const milk = bevel && e > 0.58 + 0.1 * Math.sin(along * 74) + 0.07 * Math.sin(along * 33) ? 1.5 : 0; // the wavy line of the temper
            put(at, (bevel ? STEEL : BLACK)[Math.min(5, (bevel ? 1.3 : 0.7) + milk + shine * 2.6 + b * 0.9) | 0]);
          }
        } else if (along >= BLADE && along < LONG + one) {
          const x0 = q - sag * c;
          const top = LONG - along;
          const w = 0.034 + 0.003 * Math.cos((along - 1.03) * 14);
          if (Math.abs(x0) > w + one || top < -one) continue;
          if (Math.abs(x0) > w || top < 0) { put(at, BLACK[0]); continue; }
          const face = Math.asin(x0 / w) + turn; // around the grip
          const round = Math.sqrt(1 - (x0 / w) ** 2);
          if (Math.abs(x0) > w - one) put(at, RIM[x0 > 0 ? 0 : 1]);
          else if (top < 0.034) put(at, STEEL[Math.min(5, 1 + round * 2.4 + (x0 > 0 ? 1 : 0) + b) | 0]); // the pommel
          else {
            let side = face % Math.PI; if (side > Math.PI / 2) side -= Math.PI; if (side < -Math.PI / 2) side += Math.PI;
            const knot = Math.abs((((along - BLADE) / 0.052) % 1) - 0.5) * 2;
            const diamond = Math.abs(side) / 0.72 + knot < 0.86;
            put(at, diamond ? STEEL[Math.min(5, 1.8 + round * 1.6 + b) | 0] : BLACK[Math.min(4, 0.9 + round * 0.8 + (x0 > w * 0.45 ? 1.2 : 0) + (knot > 0.9 ? 0.8 : 0) + b * 0.7) | 0]);
          }
        }
        // the guard, round, seen a little from above, and the silver collar under it
        const gx = (q - sag * c) / 0.092;
        const gy = (along - BLADE) / 0.03;
        const g = gx * gx + gy * gy;
        if (g < 1) put(at, g > 0.62 ? STEEL[Math.min(5, 1.4 + (gx * 0.8 + gy * 0.9 + 1) * 1.4 + b * 0.8) | 0] : BLACK[Math.min(4, 1.2 + b + gx) | 0]);
        else if (along < BLADE - 0.02 && along > BLADE - 0.062 && Math.abs(q - sag * c) < 0.028 * Math.abs(c) + 0.014) put(at, STEEL[Math.min(5, 3 + b * 1.6) | 0]);
      }
    }

    // sparks that stay behind
    for (let n = 0; n < 26; n++) {
      const up = ((hash(n) + time * (0.28 + 0.3 * hash(n + 40))) % 1) * (0.5 + 1.1 * near);
      const q = (hash(n + 80) - 0.5) * (0.1 + 0.16 * up);
      const [i, j] = [Math.round((tipX + (q * cos + up * sin) * big) * r) + r, Math.round((tipY + (q * sin - up * cos) * big) * r) + r];
      if (j < 1 || j >= size - 1 || Math.abs(i - r) >= wide[j] - 1) continue;
      const k = near * (1 - up / 1.7) * (n % 3 ? 0.6 : 1);
      for (const [a, d] of n % 4 ? [[0, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]]) add(((j + d) * size + i + a) * 4, k * 1.3);
    }
  }

  const row = new Float32Array(size * 3);
  /** Out of focus by `far` pixels: the mean of what is around, along the rows and then along the columns. */
  function blur(far) {
    for (const [step, line] of [[4, size * 4], [size * 4, 4]]) {
      for (let j = 0; j < size; j++) {
        for (let n = 0; n < 3; n++) {
          const base = j * line + n;
          let sum = 0;
          const get = (i) => bytes[base + Math.min(size - 1, Math.max(0, i)) * step];
          for (let i = -far; i <= far; i++) sum += get(i);
          for (let i = 0; i < size; i++) {
            row[i] = sum;
            sum += get(i + far + 1) - get(i - far);
          }
          for (let i = 0; i < size; i++) bytes[base + i * step] = row[i] / (far * 2 + 1);
        }
      }
    }
  }

  return {
    size,
    bytes,
    wide,
    /** `time` in seconds; `focus` 0..1, sharp at 1; `gone` 0..1, when somebody follows it. */
    paint(time, focus = 1, gone = 0) {
      for (const [at, c, fast] of twinkle) for (let n = 0; n < 3; n++) still[at + n] = c[n] * (0.55 + 0.45 * Math.sin(time * fast + at));
      const near = 1 - Math.exp(-time / 3.4);
      earth(time, EARTH.y + 0.09 * (1 - near) - 0.12 * gone);
      katana(time, near, gone);
      // it finds the point by itself, goes a little too far and comes back
      const far = Math.round(r * (0.11 * (1 - focus) ** 3 + 0.035 * Math.sin(Math.PI * clamp((focus - 0.45) / 0.55)) ** 2));
      if (far) blur(far), blur(Math.max(1, far >> 1));
    },
  };
}

// The tube, all around the picture: rings of brass and dark steel, one behind the other. [where it ends, its colours, how bright]
const BRASS = ramp('#0a0610', '#3a2412', '#8f5f22', '#d9a441', '#ffe9a8');
const TUBE = ramp('#030208', '#070510', '#0d0a1c', '#16112a', '#231c3e');
const RINGS = [[1.012, TUBE, 0], [1.045, BRASS, 4.2], [1.056, TUBE, 0], [1.3, TUBE, 2.6], [1.316, BRASS, 1.9], [1.328, TUBE, 0], [1.72, TUBE, 1.7], [1.736, BRASS, 1.1], [1.75, TUBE, 0], [2.4, TUBE, 1]];

/** The inside of the tube on the whole screen, `w` x `h` pixels, around a picture of radius `r` at (cx, cy). */
export function paintTube(bytes, w, h, cx, cy, r) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const [x, y] = [i - cx, j - cy];
      const d = Math.sqrt(x * x + y * y) / r;
      const n = RINGS.findIndex(([end]) => d < end);
      const [end, colours, bright] = RINGS[n] ?? [9, TUBE, 0];
      const from = RINGS[n - 1]?.[0] ?? 1;
      const metal = colours === BRASS;
      const side = (x * -0.55 + y * -0.83) / (d * r + 1e-6); // the light comes from above, on the left; what comes out of the picture lights the wall below
      const k = metal ? bright * (0.55 + 0.45 * side * side + 0.25 * side) : bright * (1 - (d - from) / (end - from)) * (0.5 - 0.5 * side) + bright * 0.25;
      const c = colours[Math.min(4, Math.max(0, k + DITHER[(j & 3) * 4 + (i & 3)] - 0.5)) | 0];
      const at = (j * w + i) * 4;
      bytes[at] = c[0], bytes[at + 1] = c[1], bytes[at + 2] = c[2], bytes[at + 3] = 255;
    }
  }
}
