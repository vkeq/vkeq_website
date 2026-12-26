import * as THREE from 'three';
import { BAYER, LAYER, solid, speck } from './render.js';

// What flies when something breaks: pieces, sparks and dust.
// All the room they need is taken at the start and used in turns, so nothing is created while somebody plays.

const PIECES = 96;
const SPARKS = 160;
const PUFFS = 36;

export function createBursts(scene, random = Math.random) {
  const now = { value: 0 };
  const any = (a, b) => a + (b - a) * random();
  const pick = (list) => list[Math.floor(random() * list.length)];
  const colour = new THREE.Color();

  // ---- pieces: boxes with the light of the room, that fall, bounce and shrink away
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), solid({ grain: 0.2 }), PIECES);
  boxes.layers.set(LAYER.mover);
  boxes.frustumCulled = false;
  boxes.setColorAt(0, colour); // makes the list of colours
  const pieces = Array.from({ length: PIECES }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), size: new THREE.Vector3(), spin: new THREE.Vector3(), turn: new THREE.Euler(), left: 0 }));
  const [m, q, s] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
  let piece = 0;
  scene.add(boxes);

  // ---- sparks: single pixels that the graphics card moves by itself
  const spark = { from: new Float32Array(SPARKS * 4).fill(-99), way: new Float32Array(SPARKS * 4), tint: new Float32Array(SPARKS * 3) };
  const points = new THREE.BufferGeometry();
  points.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  points.setAttribute('from', new THREE.BufferAttribute(spark.from, 4)); // place, birth
  points.setAttribute('way', new THREE.BufferAttribute(spark.way, 4)); // speed, length of life
  points.setAttribute('tint', new THREE.BufferAttribute(spark.tint, 3));
  const effect = (vertexShader, fragmentShader, blending) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending, uniforms: { now, speck }, vertexShader, fragmentShader: 'layout(location = 0) out highp vec4 o;\n' + BAYER + fragmentShader });
  const sparks = new THREE.Points(
    points,
    effect(
      `attribute vec4 from, way; attribute vec3 tint; uniform float now, speck; out vec3 c;
      void main() {
        float a = now - from.w, k = a / way.w;
        if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec3 w = from.xyz + way.xyz * (1. - exp(-a * 3.)) / 3. - vec3(0., 2.6 * a * a, 0.); w.y = max(w.y, .03);
        c = tint * (1. - k * k); gl_PointSize = speck * (k < .4 ? 2. : 1.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
      'in vec3 c; void main(){ o = vec4(c, 1.); }',
      THREE.AdditiveBlending,
    ),
  );
  let nextSpark = 0;

  // ---- dust: soft round puffs that grow and go out in a pattern of holes
  const puff = { from: new Float32Array(PUFFS * 4).fill(-99), way: new Float32Array(PUFFS * 4), tint: new Float32Array(PUFFS * 4) };
  const boards = new THREE.InstancedBufferGeometry();
  const square = new THREE.PlaneGeometry(2, 2);
  boards.index = square.index;
  boards.setAttribute('position', square.attributes.position);
  for (const [name, size] of [['from', 4], ['way', 4], ['tint', 4]]) boards.setAttribute(name, new THREE.InstancedBufferAttribute(puff[name], size));
  const dusts = new THREE.Mesh(
    boards,
    effect(
      `attribute vec4 from, way, tint; uniform float now; out vec2 u; out vec4 c;
      void main() {
        float a = now - from.w, k = a / way.w;
        if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec4 v = viewMatrix * vec4(from.xyz + way.xyz * (1. - exp(-a * 4.)) / 4., 1.);
        v.xy += position.xy * tint.w * (.35 + .65 * sqrt(k)); u = position.xy; c = vec4(tint.rgb, 1. - k);
        gl_Position = projectionMatrix * v;
      }`,
      'in vec2 u; in vec4 c; void main(){ float d = length(u + vec2(sin(u.y * 5.), cos(u.x * 4.)) * .12); if (d > 1. || (1. - d) * 1.8 * c.a < bayer(ivec2(gl_FragCoord.xy))) discard; o = vec4(c.rgb * (d < .55 && u.y > -.1 ? 1.25 : .85), 1.); }',
      THREE.NormalBlending,
    ),
  );
  let nextPuff = 0;
  for (const o of [sparks, dusts]) {
    o.frustumCulled = false;
    o.layers.set(LAYER.effect);
    scene.add(o);
  }

  return {
    /** n boxes of the given colours from (x, y, z), pushed towards `way` ({ x, z }, where the blow goes). `long`: splinters instead of bricks. */
    pieces(x, y, z, colours, n, { way = { x: 0, z: 0 }, size = 0.11, spread = 0.2, force = 1, long = 1 } = {}) {
      for (let i = 0; i < n; i++) {
        const p = pieces[piece];
        const a = random() * Math.PI * 2;
        const out = any(0.4, 1.7) * force;
        p.at.set(x + Math.cos(a) * spread * random(), y + any(-0.5, 0.5) * y, z + Math.sin(a) * spread * random());
        p.v.set(Math.cos(a) * out + way.x * any(0.5, 2) * force, any(1.4, 3.4) * force, Math.sin(a) * out + way.z * any(0.5, 2) * force);
        p.size.set(size * any(0.6, 1.8) * long, (size * any(0.35, 0.9)) / long, size * any(0.5, 1.1));
        p.turn.set(random() * 6, random() * 6, random() * 6);
        p.spin.set(any(-9, 9), any(-9, 9), any(-9, 9));
        p.left = any(0.9, 1.7);
        boxes.setColorAt(piece, colour.set(pick(colours)));
        piece = (piece + 1) % PIECES;
      }
      boxes.instanceColor.needsUpdate = true;
    },
    sparks(x, y, z, colours, n, { force = 1, up = 1, spread = 0.1, long = 0.7 } = {}) {
      for (let i = 0; i < n; i++, nextSpark = (nextSpark + 1) % SPARKS) {
        const a = random() * Math.PI * 2;
        const out = any(0.6, 3.4) * force;
        spark.from.set([x + any(-spread, spread), y + any(-spread, spread), z + any(-spread, spread), now.value], nextSpark * 4);
        spark.way.set([Math.cos(a) * out, any(0.8, 4) * up, Math.sin(a) * out, any(0.5, 1) * long], nextSpark * 4);
        colour.set(pick(colours)).multiplyScalar(2.2).toArray(spark.tint, nextSpark * 3);
      }
      for (const name of ['from', 'way', 'tint']) points.attributes[name].needsUpdate = true;
    },
    dust(x, y, z, tint, n, { size = 0.34, spread = 0.25, force = 1, up = 1, long = 0.8 } = {}) {
      for (let i = 0; i < n; i++, nextPuff = (nextPuff + 1) % PUFFS) {
        const a = random() * Math.PI * 2;
        puff.from.set([x + any(-spread, spread), y + any(0, spread), z + any(-spread, spread), now.value], nextPuff * 4);
        puff.way.set([Math.cos(a) * any(0.4, 1.6) * force, any(0.2, 1) * up, Math.sin(a) * any(0.4, 1.6) * force, any(0.6, 1) * long], nextPuff * 4);
        colour.set(tint).toArray(puff.tint, nextPuff * 4);
        puff.tint[nextPuff * 4 + 3] = size * any(0.6, 1.2);
      }
      for (const name of ['from', 'way', 'tint']) boards.attributes[name].needsUpdate = true;
    },
    update(dt) {
      now.value += dt;
      let alive = false;
      pieces.forEach((p, i) => {
        if (p.left > 0) {
          alive = true;
          p.left -= dt;
          p.v.y -= 11 * dt;
          p.at.addScaledVector(p.v, dt);
          const floor = p.size.y * 0.5;
          if (p.at.y < floor) {
            p.at.y = floor;
            p.v.set(p.v.x * 0.55, Math.abs(p.v.y) * 0.38, p.v.z * 0.55);
            p.spin.multiplyScalar(0.5);
          }
          p.turn.x += p.spin.x * dt;
          p.turn.y += p.spin.y * dt;
          p.turn.z += p.spin.z * dt;
        }
        boxes.setMatrixAt(i, m.compose(p.at, q.setFromEuler(p.turn), s.copy(p.size).multiplyScalar(Math.max(0, Math.min(1, p.left * 4)))));
      });
      if (alive || boxes.visible) boxes.instanceMatrix.needsUpdate = true;
      boxes.visible = alive;
    },
  };
}
