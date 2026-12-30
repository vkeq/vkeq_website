import * as THREE from 'three';

// What the air does to all that hangs: cloths, chains, flames. The graphics card moves them, so they cost the processor nothing.
// A point that hangs says how in the fourth number of its `pal` (see `hangs`): KitBatch.add writes it when it is told { hang }.
// stir.js makes the wind, where somebody runs by.

const [GUSTS, STEP] = [4, 20]; // STEP: how many pieces a tile of cloth is measured in
/** The last places where somebody ran by: x, z, when (seconds of the game) and how hard. */
export const gusts = { value: Array.from({ length: GUSTS }, () => new THREE.Vector4(0, 0, -99, 0)) };
/** The air is never quite still: how far it moves what hangs one tile under its nail. 0 for who wants no movement. */
export const AIR = 0.022;
export const air = { value: AIR };
/** What answers when somebody runs by: { x, z, what: 'cloth', 'chain', 'flame', 'splinter' or 'water' }. */
export const stirred = [];

let next = 0;
/** A gust from (x, z). `hard`: 1 is somebody who runs. */
export function blow(x, z, hard, when) {
  gusts.value[next].set(x, z, when, hard);
  next = (next + 1) % GUSTS;
}

/** The number for a point `below` tiles under its nail (1.55 at most): on a wall that looks towards `turn`, in quarters of a circle, or in the air if there is none. */
export const hangs = (below, turn) => Math.max(0, Math.min(31, Math.round(below * STEP))) + (turn === undefined ? 0 : 32 * (1 + (((Math.round(turn / (Math.PI / 2)) % 4) + 4) % 4)));

// How the air pushes what is at a place of the floor, `late` seconds after what hangs higher. It needs `time`.
export const GUST = `uniform vec4 gusts[${GUSTS}];
  vec2 gust(vec2 at, float late) {
    vec2 push = vec2(0.);
    for (int i = 0; i < ${GUSTS}; i++) {
      vec2 d = at - gusts[i].xy; float a = time - gusts[i].z - late, r = dot(d, d);
      if (a > 0. && a < 4.) push += d / (sqrt(r) + .3) * gusts[i].w * exp(-r * .8 - a * 1.5) * sin(a * 5.5);
    }
    return push;
  }\n`;
// How far a point that hangs is moved, and how much it looks up (w) because its lower part is farther out
export const SWAY = `uniform float air; ${GUST}
  vec4 sway(vec3 at, float code) {
    float k = floor(code * 255. + .5), below = mod(k, 32.) / ${STEP}.;
    if (below == 0. || k >= 160.) return vec4(0.); // 255 is what a mesh without \`pal\` says
    vec2 push = gust(at.xz, below * .16) + air * vec2(sin(time * 1.3 + at.x * 1.7 - below), sin(time * 1.1 + at.z * 1.7 - below));
    float up = 0.;
    if (k >= 32.) { // the wall is behind it: it only comes away from there, and moves less along it
      float turn = (floor(k / 32.) - 1.) * 1.570796; vec2 n = vec2(sin(turn), cos(turn)); float along = dot(push, n);
      up = abs(along); push = n * up + (push - n * along) * .5;
    }
    return vec4(push.x, dot(push, push) * .5, push.y, up / max(below, 1.)) * below;
  }\n`;
