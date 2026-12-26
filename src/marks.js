import * as THREE from 'three';
import { BAYER, LAYER, NOISE, time } from './render.js';

// What is painted on the floor, all of it with one call: the dark mark where something was broken, and the footprints of torches.js.
// It covers the floor instead of adding light to it, so a print is never lighter than the hero who walks on it.

export const STEPS = 96; // the longest trail
const LONG = 0.21; // half a footprint, in tiles
const NEVER = 1e6;
const [ROUND, SQUARE, LEFT, RIGHT] = [0, 1, 2, 3];

/** `spots`: how many things can be broken, each with its own mark. */
export function createMarks(scene, spots) {
  const count = spots + STEPS * 2; // one trail goes out while the next one lights up
  const at = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); // x, z, where it looks, half its size
  const when = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(NEVER), 3); // it begins, it ends, what it is
  const g = new THREE.InstancedBufferGeometry();
  const square = new THREE.PlaneGeometry(2, 2);
  g.index = square.index;
  g.setAttribute('position', square.attributes.position);
  g.setAttribute('at', at);
  g.setAttribute('when', when);
  const wave = { value: 0 };
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      uniforms: { time, wave },
      vertexShader: `attribute vec4 at; attribute vec3 when; uniform float time, wave; out vec2 u; out float light; flat out float what;
      void main() {
        light = smoothstep(0., .3, time - when.x) * (1. - smoothstep(0., 1., time - when.y)); u = position.xy; what = when.z;
        if (light <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        // a wave of light runs along the footprints, the way they go
        if (what > 1.5) light *= 1. - wave * (.3 - .3 * pow(.5 + .5 * sin(float(gl_InstanceID) * .42 - time * 3.2), 3.)) + exp((when.x - time) * 5.) * .5;
        vec2 way = vec2(sin(at.z), cos(at.z)), p = u * at.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(at.x - way.y * p.x + way.x * p.y, what > 1.5 ? .06 : .02, at.y + way.x * p.x + way.y * p.y, 1.);
      }`,
      fragmentShader: `in vec2 u; in float light; flat in float what; layout(location = 0) out highp vec4 o;
      ${BAYER}${NOISE}
      void main() {
        float b = bayer(ivec2(gl_FragCoord.xy));
        if (what > 1.5) { // a boot: the sole, narrower towards the heel, and the heel apart. From near one sees its tread
          vec2 p = vec2(u.x * (what > 2.5 ? 1. : -1.) + .09 * u.y, u.y);
          float sole = length(vec2(p.x / (.46 * mix(.6, 1., smoothstep(-.35, .3, p.y))), (p.y - .33) / .64)), heel = length(vec2(p.x / .34, (p.y + .7) / .27));
          float d = min(sole, heel), fine = 1. - smoothstep(.06, .12, fwidth(u.y));
          float a = d < 1. ? 1. - .45 * fine * step(.62, fract(p.y * 4.2 + abs(p.x) * .8)) * step(d, .8) : floor((1.8 - d) * 1.3 + b * .7) * .22;
          if (a <= 0.) discard;
          o = vec4(d < 1. ? mix(vec3(.62, .86, 1.25), vec3(.3, .58, 1.3), smoothstep(.35, 1., d)) : vec3(.2, .42, 1.1), min(a * light, 1.));
        } else { // where it stood the stone is dark, most of all along the edge
          float r = (what < .5 ? length(u) : max(abs(u.x), abs(u.y))) + (puff(u * 4. + 9.) - .5) * .34;
          float a = floor((smoothstep(1., .74, r) * .55 + smoothstep(.3, .1, abs(r - .72)) * .4) * 4. + b) / 4.;
          if (a <= 0.) discard;
          o = vec4(.018, .01, .04, a * .72 * light);
        }
      }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -1; // under flames, sparks and dust
  m.layers.set(LAYER.effect);
  scene.add(m);
  const changed = () => (at.needsUpdate = when.needsUpdate = true);
  const end = (from, to) => {
    for (let i = from; i < to; i++) when.setY(i, Math.min(when.getY(i), time.value));
    changed();
  };

  let stains = 0;
  let last = 0; // when the footprints are gone
  let trail = spots; // where the ones that are lit begin
  return {
    /** Thing number i has been broken here. */
    stain(i, { x, z, r, turn }, straight) {
      at.setXYZW(i, x, z, turn, r * (straight ? 1.25 : 1.5));
      when.setXYZ(i, time.value, NEVER, straight ? SQUARE : ROUND);
      stains++;
      changed();
    },
    clean(i) {
      stains--;
      end(i, i + 1);
    },
    /** Lights up these footprints ({ x, z, turn, foot }), one every `each` seconds and each for `stay`, instead of the ones that were there. */
    lead(steps, each, stay) {
      end(trail, trail + STEPS);
      trail = trail === spots ? spots + STEPS : spots;
      wave.value = each ? 1 : 0;
      last = time.value + steps.length * each + stay + 1;
      for (let i = 0; i < STEPS; i++) {
        const s = steps[i];
        const from = s ? time.value + i * each : NEVER;
        if (s) at.setXYZW(trail + i, s.x, s.z, s.turn, LONG);
        when.setXYZ(trail + i, from, Math.min(NEVER, from + stay), s?.foot > 0 ? RIGHT : LEFT);
      }
    },
    fade() {
      last = time.value + 1;
      end(trail, trail + STEPS);
    },
    /** Every frame: a floor without marks costs nothing. */
    update: () => (m.visible = stains > 0 || time.value < last),
  };
}
