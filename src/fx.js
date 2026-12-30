import * as THREE from 'three';
import { BAYER, LAYER, drops, heroSpot, speck, time } from './render.js';
import { GUST, gusts, stirred } from './sway.js';

// Lights you can see. All of them move in the shader, so they cost nothing to the processor,
// and all of them sink with the wall they hang on (`slot`, see cutaway.js).

// how deep a thing is: with its wall, or with its room while that comes out of the lake
const SINK = `uniform float drops[${drops.value.length}]; uniform float time, speck;
  float sunk(float slot) { return drops[int(slot + .5)] - modelMatrix[3].y; }\n`;
// Light in the air gets thinner between the hero and the camera, so he is always the clearest shape
export const CLEAR = `uniform vec3 hero;
  float clear(vec3 w) {
    vec3 way = cameraPosition - hero, d = w - hero; float t = dot(d, way) / max(dot(way, way), 1e-3);
    return mix(1., mix(.12, 1., smoothstep(.45, 1.5, length(d - way * clamp(t, 0., 1.)))), smoothstep(-.06, .04, t));
  }\n`;
/** A material for the effects pass. The two shaders get `drops`, `time`, `speck`, `hero` (declare what you use), bayer() and the output `o`. */
export const make = (vertexShader, fragmentShader, blending = THREE.AdditiveBlending, extra = {}) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending, uniforms: { drops, time, speck, hero: heroSpot }, vertexShader: SINK + vertexShader, fragmentShader: 'layout(location = 0) out highp vec4 o;\n' + BAYER + fragmentShader, ...extra });

// Squares that always look at the camera: `at` = place and size, `tint` = colour and slot, `seed` = so they do not move together
const BOARD = `${GUST}
  attribute vec4 at, tint; attribute float seed;
  out vec2 u; out vec3 c, w; out float s;
  uniform vec2 shape; uniform float tall;
  void main() {
    float d = sunk(tint.w);
    vec4 v = viewMatrix * vec4(at.x, at.y - d, at.z, 1.);
    c = tint.rgb * (1. - smoothstep(.4, 1.5, d)) * (tall > 0. ? 1. : smoothstep(2.5, 7.5, -v.z)); // halos: none in our face
    if (dot(c, vec3(1.)) < 1e-3) { gl_Position = vec4(2., 2., 2., 1.); return; } // out, or gone with its wall
    vec2 p = position.xy * (tall > 0. ? 1. : .825); // the outer ring of a halo is always dark
    u = p * 2.; s = seed;
    vec2 q = p * at.w * shape + vec2(0., tall * at.w);
    if (tall > 0.) { vec2 g = gust(at.xz, 0.) * (position.y + .5) * at.w * 3.; q += vec2(dot(g, vec2(viewMatrix[0].x, viewMatrix[2].x)), -length(g) * .3); } // a flame leans in the wind
    v.xy += q; w = at.xyz - vec3(0., d, 0.) + q * mat3x2(viewMatrix[0].xy, viewMatrix[1].xy, viewMatrix[2].xy);
    v.z += .06; // a little towards us, so it does not cut into the torch
    gl_Position = projectionMatrix * v;
  }`;
const HALO = CLEAR + 'in vec2 u; in vec3 c, w; in float s; uniform float time; void main(){ float d = max(0., 1. - length(u)); o = vec4(c * clear(w) * (.93 + .07 * sin(time * 9. + s * 40.)) * floor(d * d * 7. + bayer(ivec2(gl_FragCoord.xy)) * .8) / 7., 1.); }';
const FLAME = `in vec2 u; in vec3 c; in float s; uniform float time;
  void main() {
    vec2 q = u; float y = (q.y + 1.) * .5, t = time + s * 50.;
    q.x += sin(y * 7. - t * 9.) * .16 * y + sin(y * 13. - t * 14.) * .08 * y;
    float w = .62 * sqrt(max(0., 1. - y)) * smoothstep(-.05, .22, y), d = 1. - abs(q.x) / max(w, 1e-3);
    if (d < 0. || c.g <= 0.) discard;
    int part = d > .62 && y < .62 ? 0 : d > .28 && y < .82 ? 1 : 2;
    o = vec4(c.r > 0. ? vec3[3](vec3(2.6, 2.3, 1.1), vec3(2.1, .95, .06), vec3(1.7, .18, .02))[part] : vec3[3](vec3(2.1, 2.4, 2.8), vec3(.36, 1.05, 2.6), vec3(.07, .26, 1.7))[part], 1.);
  }`;

// A glint on gold or on a crystal: a small square that grows and shrinks, then sleeps. It has no arms, or it would be a star
const GLINT_AT = `
  attribute vec4 tint; attribute float seed; out vec3 c;
  void main() {
    float on = 1. - abs(fract(time * (.22 + .16 * fract(seed * 7.3)) + seed) - .5) * 7.;
    c = tint.rgb * (1.1 + 1.7 * on);
    vec4 v = viewMatrix * vec4(position.x, position.y - sunk(tint.w), position.z, 1.);
    v.z += .12; gl_Position = on > 0. ? projectionMatrix * v : vec4(0., 0., -9., 1.); gl_PointSize = speck * (on > .7 ? 3. : on > .25 ? 2. : 1.);
  }`;
// Pixels that rise and go out, each on its own way
const SPARK_AT = `
  attribute vec4 tint; attribute vec3 way; out vec3 c;
  void main() {
    float s = way.z * 97., l = fract(time * (.16 + .2 * fract(s * 3.7)) + s), a = s * 5. + time * .5;
    vec3 w = position + vec3(cos(a), 0., sin(a)) * way.x * (.35 + .65 * fract(s * 1.9)) + vec3(0., l * way.y - sunk(tint.w), 0.);
    c = tint.rgb * (1. - l) * 2.2 * smoothstep(0., .1, l);
    vec4 v = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * v; gl_PointSize = speck * (fract(s * 7.1) > .7 && -v.z < 11. ? 2. : 1.);
  }`;
const PLAIN = 'in vec3 c; void main(){ o = vec4(c, 1.); }';
// Light that rises from something: a cone without ends, bright below
const BEAM_AT = `
  attribute vec4 at, tint; attribute vec3 size; out vec3 c, w, u; out float s, side;
  void main() {
    float up = position.y; vec3 p = vec3(at.x, at.y - sunk(tint.w), at.z);
    vec3 round = vec3(position.x, 0., position.z);
    p += round * mix(size.x, size.y, up) + vec3(0., up * size.z, 0.);
    w = p; c = tint.rgb * at.w; u = vec3(round.xz, up); s = at.x + at.z;
    side = abs(dot(round, normalize(vec3(cameraPosition.x - at.x, 0., cameraPosition.z - at.z) + 1e-4)));
    gl_Position = at.w > .01 ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(0., 0., -9., 1.);
  }`;
const BEAM = `${CLEAR}in vec3 c, w, u; in float s, side; uniform float time;
  void main() {
    float a = atan(u.y, u.x), rays = .55 + .45 * sin(a * 9. + s + time * .7) * sin(a * 5. - time * .4);
    float d = (1. - u.z) * (1. - u.z) * smoothstep(0., .5, side) * rays * clear(w);
    o = vec4(c * floor(d * 5. + bayer(ivec2(gl_FragCoord.xy)) * .9) / 5., 1.);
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

/** Writes something in one of the lists of numbers of a mesh that is already drawn. */
function change(mesh, name, write) {
  if (!mesh) return;
  write(mesh.geometry.attributes[name]);
  mesh.geometry.attributes[name].needsUpdate = true;
}

// Collects flames, halos and shafts of light, then draws each kind with one call.
export class Glows {
  constructor() {
    this.halos = [];
    this.flames = [];
    this.shafts = [];
    this.glints = [];
    this.beams = [];
    this.rising = [];
  }
  /** Returns set(k), to change it at any time: 1 as it was made, 0 out. */
  halo(x, y, z, size, color, power = 0.3, slot = 0) {
    const c = new THREE.Color(color).multiplyScalar(power);
    const i = this.halos.push({ x, y, z, size, slot, color: c }) - 1;
    return (k) => change(this.halosDrawn, 'tint', (a) => a.setXYZ(i, c.r * k, c.g * k, c.b * k));
  }
  /** `cold`: blue instead of orange. Returns set(k), how large it is: 1 as it was made, 0 out. */
  flame(x, y, z, size, slot = 0, cold = false) {
    const i = this.flames.push({ x, y, z, size, slot, color: new THREE.Color(cold ? 0 : 1, 1, 1) }) - 1;
    stirred.push({ x, z, what: 'flame' });
    return (k) => change(this.flamesDrawn, 'at', (a) => a.setW(i, size * k));
  }
  /** Pixels that rise from a circle (x, z) of radius r at height y, for h tiles, `n` of them. */
  sparks(x, y, z, r, h, n, color, slot = 0) {
    for (let i = 0; i < n; i++) this.rising.push({ x, y, z, r, h, slot, color: new THREE.Color(color) });
  }
  /** From a window (centre, half width along x or z, half height) for `way` metres into the room. Returns set(k), like a halo. */
  shaft(x, y, z, w, h, along, way, color, power, slot = 0) {
    const c = new THREE.Color(color).multiplyScalar(power / 6);
    const i = this.shafts.push({ x, y, z, w, h, along, way, slot, color: c }) - 1;
    return (k) =>
      change(this.shaftsDrawn, 'tint', (a) => {
        for (let j = i * 20; j < i * 20 + 20; j++) a.setXYZ(j, c.r * k, c.g * k, c.b * k); // five sheets of four corners
      });
  }
  /** A small square of light that flashes now and then: on gold, on a crystal. */
  glint(x, y, z, color = '#fff0b0', slot = 0) {
    this.glints.push({ x, y, z, slot, color: new THREE.Color(color) });
  }
  /** Light that rises from (x, y, z): `r` below, `R` above, `h` tall. Returns set(power), to change it at any time. */
  beam(x, y, z, r, R, h, color, power = 1, slot = 0) {
    const i = this.beams.push({ x, y, z, r, R, h, slot, power, color: new THREE.Color(color) }) - 1;
    return (value) => {
      const at = this.beamAt;
      if (!at || at.getW(i) === value) return;
      at.setW(i, value);
      at.needsUpdate = true;
    };
  }
  build(scene) {
    const shape = (x, y, tall) => ({ shape: { value: new THREE.Vector2(x, y) }, tall: { value: tall }, drops, time, gusts, hero: heroSpot });
    if (this.halos.length) scene.add((this.halosDrawn = boards(this.halos, make(BOARD, HALO, THREE.AdditiveBlending, { uniforms: shape(1, 1, 0) }))));
    if (this.flames.length) scene.add((this.flamesDrawn = boards(this.flames, make(BOARD, FLAME, THREE.NormalBlending, { uniforms: shape(1, 1.7, 0.4) }))));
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
        (this.shaftsDrawn = new THREE.Mesh(
          g,
          make(
            'attribute vec4 tint; out vec2 u; out vec3 c, w; void main(){ u = uv; w = position; float d = sunk(tint.w); c = tint.rgb * (1. - smoothstep(.2, 1.2, d)); gl_Position = d < 1.2 ? projectionMatrix * viewMatrix * vec4(position, 1.) : vec4(2., 2., 2., 1.); }',
            // five sheets make a shaft: seen across they lie one on the other and would be milk, seen along there is more air to light
            CLEAR + `in vec2 u; in vec3 c, w; void main(){
              float d = (1. - u.x) * (1. - u.x * .4) * smoothstep(0., .2, u.y) * smoothstep(1., .8, u.y) * clear(w);
              float across = abs(dot(normalize(cross(dFdx(w), dFdy(w)) + 1e-8), normalize(cameraPosition - w)));
              o = vec4(c * min(.5 / max(across, .1), 1.6) * floor(d * 6. + bayer(ivec2(gl_FragCoord.xy))) / 6., 1.); }`,
            THREE.AdditiveBlending,
            { side: THREE.DoubleSide },
          ),
        )),
      );
    }
    if (this.glints.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.glints.flatMap((s) => [s.x, s.y, s.z]), 3));
      g.setAttribute('tint', new THREE.Float32BufferAttribute(this.glints.flatMap((s) => [...s.color, s.slot]), 4));
      g.setAttribute('seed', new THREE.Float32BufferAttribute(this.glints.map((s, i) => (i * 0.618) % 1), 1));
      const p = new THREE.Points(g, make(GLINT_AT, PLAIN));
      p.frustumCulled = false;
      scene.add(p);
    }
    if (this.rising.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.rising.flatMap((s) => [s.x, s.y, s.z]), 3));
      g.setAttribute('tint', new THREE.Float32BufferAttribute(this.rising.flatMap((s) => [...s.color, s.slot]), 4));
      g.setAttribute('way', new THREE.Float32BufferAttribute(this.rising.flatMap((s, i) => [s.r, s.h, (i * 0.618) % 1]), 3));
      const p = new THREE.Points(g, make(SPARK_AT, PLAIN));
      p.frustumCulled = false;
      scene.add(p);
    }
    if (this.beams.length) {
      const g = new THREE.InstancedBufferGeometry();
      const cone = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
      g.index = cone.index;
      g.setAttribute('position', cone.attributes.position);
      this.beamAt = new THREE.InstancedBufferAttribute(new Float32Array(this.beams.flatMap((b) => [b.x, b.y, b.z, b.power])), 4);
      g.setAttribute('at', this.beamAt);
      g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(this.beams.flatMap((b) => [...b.color, b.slot])), 4));
      g.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(this.beams.flatMap((b) => [b.r, b.R, b.h])), 3));
      const m = new THREE.Mesh(g, make(BEAM_AT, BEAM, THREE.AdditiveBlending, { side: THREE.DoubleSide }));
      m.frustumCulled = false;
      scene.add(m);
    }
    scene.children.forEach((o) => o.material?.transparent && o.material.uniforms?.time === time && o.layers.set(LAYER.effect));
  }
}

/** Single pixels that drift in the air of the rooms, and sparks that rise from the torches. Returns set(i, k): how bright are those of torch i. */
export function motes(scene, places, torches, random) {
  const at = [];
  const kind = [];
  for (let i = 0; i < 260; i++) {
    const [x, z] = places[Math.floor(random() * places.length)];
    at.push(x + random() - 0.5, 0.2 + random() * 2, z + random() - 0.5);
    kind.push(random(), 0, 0);
  }
  const [first, EACH] = [kind.length / 3, 4];
  for (const t of torches) for (let i = 0; i < EACH; i++) at.push(t.x, t.y, t.z), kind.push(random(), 2, t.slot); // 1 is out, 2 is alight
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
        else { float l = fract(time * (.45 + .35 * k) + s); w += vec3(sin(s + l * 5.) * .12, l * .95, cos(s * 3. + l * 4.) * .12); w.y -= drops[int(kind.z + .5)]; c = vec3(2.2, .8, .12) * (1. - l) * (kind.y - 1.); }
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); gl_PointSize = speck;
      }`,
      'in vec3 c; void main(){ o = vec4(c, 1.); }',
    ),
  );
  p.frustumCulled = false;
  p.layers.set(LAYER.effect);
  scene.add(p);
  return (i, k) => {
    for (let j = 0; j < EACH; j++) g.attributes.kind.setY(first + i * EACH + j, 1 + k);
    g.attributes.kind.needsUpdate = true;
  };
}
