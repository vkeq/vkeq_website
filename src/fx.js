import * as THREE from 'three';
import { LAYER, drops, time } from './render.js';

// Lights you can see. All of them move in the shader, so they cost nothing to the processor,
// and all of them sink with the wall they hang on (`slot`, see cutaway.js).

const BAYER = 'float bayer(ivec2 p){ int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[(p.x&3)+(p.y&3)*4])+.5)/16.; }\n';
const SINK = `uniform float drops[${drops.value.length}]; uniform float time;\n`;
const make = (vertexShader, fragmentShader, blending = THREE.AdditiveBlending, extra = {}) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending, uniforms: { drops, time }, vertexShader: SINK + vertexShader, fragmentShader: 'layout(location = 0) out highp vec4 o;\n' + BAYER + fragmentShader, ...extra });

// Squares that always look at the camera: `at` = place and size, `tint` = colour and slot, `seed` = so they do not move together
const BOARD = `
  attribute vec4 at, tint; attribute float seed;
  out vec2 u; out vec3 c; out float s;
  uniform vec2 shape; uniform float tall;
  void main() {
    float d = drops[int(tint.w + .5)];
    u = position.xy * 2.; c = tint.rgb * (1. - smoothstep(.4, 1.5, d)); s = seed;
    vec4 v = viewMatrix * vec4(at.x, at.y - d, at.z, 1.);
    v.xy += position.xy * at.w * shape + vec2(0., tall * at.w);
    v.z += .06; // a little towards us, so it does not cut into the torch
    gl_Position = projectionMatrix * v;
  }`;
const HALO = 'in vec2 u; in vec3 c; in float s; uniform float time; void main(){ float d = max(0., 1. - length(u)); o = vec4(c * (.93 + .07 * sin(time * 9. + s * 40.)) * floor(d * d * 7. + bayer(ivec2(gl_FragCoord.xy)) * .8) / 7., 1.); }';
const FLAME = `in vec2 u; in vec3 c; in float s; uniform float time;
  void main() {
    vec2 q = u; float y = (q.y + 1.) * .5, t = time + s * 50.;
    q.x += sin(y * 7. - t * 9.) * .16 * y + sin(y * 13. - t * 14.) * .08 * y;
    float w = .62 * sqrt(max(0., 1. - y)) * smoothstep(-.05, .22, y), d = 1. - abs(q.x) / max(w, 1e-3);
    if (d < 0. || c.r <= 0.) discard;
    o = vec4(d > .62 && y < .62 ? vec3(2.6, 2.3, 1.1) : d > .28 && y < .82 ? vec3(2.1, .95, .06) : vec3(1.7, .18, .02), 1.);
  }`;

function boards(list, material) {
  const g = new THREE.InstancedBufferGeometry();
  const square = new THREE.PlaneGeometry(1, 1);
  g.index = square.index;
  g.setAttribute('position', square.attributes.position);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l.x, l.y, l.z, l.size])), 4));
  g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l.color.r, l.color.g, l.color.b, l.slot])), 4));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(list.map((l) => (Math.sin(l.x * 12.9 + l.z * 78.2) * 43758.5) % 1)), 1));
  const m = new THREE.Mesh(g, material);
  m.frustumCulled = false;
  return m;
}

// Collects flames, halos and shafts of light, then draws each kind with one call.
export class Glows {
  constructor() {
    this.halos = [];
    this.flames = [];
    this.shafts = [];
    this.embers = [];
  }
  halo(x, y, z, size, color, power = 0.3, slot = 0) {
    this.halos.push({ x, y, z, size, slot, color: new THREE.Color(color).multiplyScalar(power) });
  }
  flame(x, y, z, size, slot = 0) {
    this.flames.push({ x, y, z, size, slot, color: new THREE.Color(1, 1, 1) });
  }
  /** From a window (centre, half width along x or z, half height) for `way` metres into the room. */
  shaft(x, y, z, w, h, along, way, color, power, slot = 0) {
    this.shafts.push({ x, y, z, w, h, along, way, slot, color: new THREE.Color(color).multiplyScalar(power / 5) });
  }
  build(scene) {
    const shape = (x, y, tall) => ({ shape: { value: new THREE.Vector2(x, y) }, tall: { value: tall }, drops, time });
    if (this.halos.length) scene.add(boards(this.halos, make(BOARD, HALO, THREE.AdditiveBlending, { uniforms: shape(1, 1, 0) })));
    if (this.flames.length) scene.add(boards(this.flames, make(BOARD, FLAME, THREE.NormalBlending, { uniforms: shape(1, 1.7, 0.4) })));
    if (this.shafts.length) {
      const P = [];
      const U = [];
      const C = [];
      const I = [];
      for (const s of this.shafts)
        for (let i = 0; i < 5; i++) {
          const k = (i / 4 - 0.5) * 2 * s.w;
          const [x, z] = s.along === 'x' ? [s.x + k, s.z] : [s.x, s.z + k];
          const n = P.length / 3;
          for (const far of [0, 1]) for (const up of [1, -1]) P.push(x + s.way[0] * far, s.y + up * s.h + s.way[1] * far, z + s.way[2] * far), U.push(far, up * 0.5 + 0.5), C.push(s.color.r, s.color.g, s.color.b, s.slot);
          I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 4));
      g.setIndex(I);
      scene.add(
        new THREE.Mesh(
          g,
          make(
            'attribute vec4 tint; out vec2 u; out vec3 c; void main(){ u = uv; float d = drops[int(tint.w + .5)]; c = tint.rgb * (1. - smoothstep(.2, 1.2, d)); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
            'in vec2 u; in vec3 c; void main(){ float d = (1. - u.x) * (1. - u.x * .4) * smoothstep(0., .2, u.y) * smoothstep(1., .8, u.y); o = vec4(c * floor(d * 6. + bayer(ivec2(gl_FragCoord.xy))) / 6., 1.); }',
            THREE.AdditiveBlending,
            { side: THREE.DoubleSide },
          ),
        ),
      );
    }
    scene.children.forEach((o) => o.material?.uniforms?.time === time && o.layers.set(LAYER.effect));
  }
}

/** Single pixels that drift in the air of the rooms, and sparks that rise from the torches. */
export function motes(scene, places, torches, random) {
  const at = [];
  const kind = [];
  for (let i = 0; i < 260; i++) {
    const [x, z] = places[Math.floor(random() * places.length)];
    at.push(x + random() - 0.5, 0.2 + random() * 2, z + random() - 0.5);
    kind.push(random(), 0, 0);
  }
  for (const t of torches) for (let i = 0; i < 4; i++) at.push(t.x, t.y, t.z), kind.push(random(), 1, t.slot);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3));
  const p = new THREE.Points(
    g,
    make(
      `attribute vec3 kind; out vec3 c;
      void main() {
        float s = kind.x * 90., k = .25 + .75 * fract(kind.x * 57.); vec3 w = position;
        if (kind.y < .5) { w += vec3(sin(time * .3 + s), sin(time * .5 + s * 2.), cos(time * .27 + s)) * vec3(.35, .18, .35); c = vec3(1., .62, .29) * k * .7; }
        else { float l = fract(time * (.45 + .35 * k) + s); w += vec3(sin(s + l * 5.) * .12, l * .95, cos(s * 3. + l * 4.) * .12); w.y -= drops[int(kind.z + .5)]; c = vec3(2.2, .8, .12) * (1. - l); }
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); gl_PointSize = 1.;
      }`,
      'in vec3 c; void main(){ o = vec4(c, 1.); }',
    ),
  );
  p.frustumCulled = false;
  p.layers.set(LAYER.effect);
  scene.add(p);
}
