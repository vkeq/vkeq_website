import * as THREE from 'three';
import { BAYER, LAYER } from './render.js';
import { LOOKS } from './player.js';

// The stroke of the katana: what it reaches, when it cuts, the light it leaves in the air, the jolt of the picture.

export const REACH = 1.5; // tiles in front of the hero
const SIDE = 1.35; // how far on each side of where he looks, in radians
const SPEED = 1.5;
// Seconds of KayKit's clips: we start with the arm already up, cut, and leave before the arm comes slowly back.
const MOVES = [
  { name: 'stroke', from: 0.24, cut: 0.41, to: 0.78, lean: 0.5 },
  { name: 'stroke2', from: 0.1, cut: 0.28, to: 0.66, lean: 0.07 },
];
const AGAIN = 0.27; // the next stroke can start this long after the last one
const SHEATHE = 1.1; // the katana goes back on his back this long after the last one

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Does a stroke of a hero who looks towards `facing` reach a round thing of radius r at (x, z)? */
export function reaches(hero, facing, x, z, r = 0.3) {
  const [dx, dz] = [x - hero.x, z - hero.z];
  const d = Math.hypot(dx, dz);
  if (d > REACH + r) return false;
  return d < r + 0.4 || Math.abs(wrap(Math.atan2(dx, dz) - facing)) < SIDE + Math.asin(r / d);
}

/** Where he turns before he strikes: towards the nearest thing he can reach, unless it is behind him. */
export function aim(hero, facing, things) {
  let best = facing;
  let least = Infinity;
  for (const { x, z, r = 0.3 } of things) {
    const [dx, dz] = [x - hero.x, z - hero.z];
    const d = Math.hypot(dx, dz) - r;
    const off = Math.abs(wrap(Math.atan2(dx, dz) - facing));
    if (d > REACH - 0.1 || off > 2.3 || d + off * 0.6 > least) continue;
    least = d + off * 0.6;
    best = Math.atan2(dx, dz);
  }
  return best;
}

/** Jolts of the camera, counted in whole pixels of the small picture so that nothing blurs. It always comes back to rest. */
export function createShake() {
  let force = 0;
  let t = 0;
  return {
    add: (much) => (force = Math.min(1, force + much)),
    /** dt in real seconds, also while the game stands still for a blow. */
    update(dt) {
      force = Math.max(0, force - dt * 2.4);
      t += dt * 34;
      const k = force * force * 7;
      return [Math.round(Math.sin(t * 1.7) * k), Math.round(Math.sin(t * 2.3 + 1) * k)];
    },
  };
}

// A crescent around the hero. u: along the stroke, from his left to his right; v: from the inner to the outer edge.
function crescent(R = 1.42, wide = 0.62, steps = 28) {
  const g = new THREE.BufferGeometry();
  const p = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = SIDE * 1.12 * (1 - 2 * u);
    const r = R - wide * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)) ** 0.7;
    for (const [q, v] of [[r, 0], [R, 1]]) p.push(Math.sin(a) * q, 0, Math.cos(a) * q), uv.push(u, v);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/**
 * `start()` is called when a stroke begins, `cut(lean)` at the moment the blade passes: up on his left, down on his right by so much.
 * Ask with swing(): a stroke asked for too early waits for its turn.
 */
export function createStroke(scene, player, { start, cut }) {
  const life = { value: 1 };
  const hue = { value: new THREE.Color() };
  const arc = new THREE.Mesh(
    crescent(),
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { life, hue },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: 'out vec2 w; void main(){ w = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // the blade runs along the crescent in the first half, then what it left goes out from the tail
      fragmentShader: `in vec2 w; uniform float life; uniform vec3 hue; layout(location = 0) out highp vec4 o;
        ${BAYER}
        void main() {
          float head = min(1.06, life * 2.6), behind = head - w.x;
          if (behind < 0.) discard;
          float b = max(0., 1. - behind * (.7 + life * 1.6)) * (1. - smoothstep(.5, 1., life)) * (.25 + w.y * w.y * 1.15);
          b = floor(b * 5. + bayer(ivec2(gl_FragCoord.xy)) * .9) / 5.;
          if (b <= 0.) discard;
          o = vec4(mix(hue, vec3(1.), step(.75, b)) * b * 2.4, 1.);
        }`,
    }),
  );
  arc.layers.set(LAYER.effect);
  arc.frustumCulled = false;
  arc.visible = false;
  arc.rotation.order = 'YXZ';
  scene.add(arc);

  let t = Infinity; // since the last stroke began
  let next = 0;
  let move = MOVES[0];
  let waits = false;

  function begin() {
    move = MOVES[next];
    next = 1 - next;
    waits = false;
    t = 0;
    start();
    player.hold(true);
    player.play(move.name, SPEED, move.from);
  }
  return {
    /** True while the arm is moving: he walks slower. */
    get busy() {
      return t < (move.to - move.from) / SPEED;
    },
    /** True until the blade passes: he steps into the stroke. */
    get rising() {
      return t < (move.cut - move.from) / SPEED;
    },
    swing() {
      if (t < AGAIN) waits = true;
      else begin();
    },
    /** One of LOOKS in player.js. */
    colour: (look) => hue.value.set(LOOKS[look].arc),
    /** At the origin before the first stroke: it only has to be drawn once while the game loads. */
    rehearse: (on) => (arc.visible = on),
    update(dt) {
      const at = (move.cut - move.from) / SPEED;
      const before = t;
      t += dt;
      if (before < at && t >= at) {
        arc.position.set(player.root.position.x, 0.52, player.root.position.z);
        arc.rotation.set(0, player.root.rotation.y, move.lean);
        life.value = 0;
        arc.visible = !!player.look; // a hammer leaves no light in the air
        cut(move.lean);
      }
      if (arc.visible && (life.value += dt / 0.24) >= 1) arc.visible = false;
      if (waits && t >= AGAIN) begin();
      if (before < SHEATHE && t >= SHEATHE) player.hold(false);
    },
  };
}
