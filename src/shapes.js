import * as THREE from 'three';
import { madeOf } from './kit.js';

// Shapes of ours for things KayKit does not have, as pieces for a KitBatch: `kit.pieces.vase = turned([...])`.
// Sizes are in units of the models (half a tile), colours are strips of the table in kit.js.

const tone = (i, j) => 70 + ((i * 37 + j * 11) % 60);

/** Made on a wheel: [radius, height, strip] from the foot to the top. Four sides make square things: posts, roofs, slabs. */
export function turned(profile, sides = 9) {
  const faces = [];
  const start = sides === 4 ? Math.PI / 4 : 0;
  const at = (j, [r, y]) => [Math.sin(start + (j / sides) * Math.PI * 2) * r, y, Math.cos(start + (j / sides) * Math.PI * 2) * r];
  for (let i = 1; i < profile.length; i++)
    for (let j = 0; j < sides; j++) {
      const [a, b] = [profile[i - 1], profile[i]];
      if (a[0] < 1e-3 && b[0] < 1e-3) continue;
      const points = a[0] < 1e-3 ? [at(j, a), at(j + 1, b), at(j, b)] : b[0] < 1e-3 ? [at(j, a), at(j + 1, a), at(j, b)] : [at(j, a), at(j + 1, a), at(j + 1, b), at(j, b)];
      const top = b[0] < 1e-3 && a[1] === b[1]; // a flat round top has one shade: with many it would have rays
      faces.push({ points, strip: b[2], shade: tone(i, top ? 0 : j) });
    }
  const [r, y, strip] = profile.at(-1);
  if (r > 1e-3) faces.push({ points: Array.from({ length: sides }, (_, j) => at(j, [r, y])), strip, shade: 40 });
  return madeOf(faces);
}

/** A round thing that follows a line and gets thinner: trunks, branches, roots. radii: one for each point. */
export function tube(points, radii, strip, sides = 6) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = (points.length - 1) * 3;
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const rings = Array.from({ length: steps + 1 }, (_, i) => {
    const u = i / steps;
    const [k, f] = [Math.min(points.length - 2, Math.floor(u * (points.length - 1))), (u * (points.length - 1)) % 1];
    const r = u === 1 ? radii.at(-1) : radii[k] + (radii[k + 1] - radii[k]) * f;
    const way = line.getTangent(u);
    side.crossVectors(way, Math.abs(way.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    up.crossVectors(side, way);
    const c = line.getPoint(u);
    return Array.from({ length: sides }, (_, j) => {
      const a = (j / sides) * Math.PI * 2;
      return c.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).toArray();
    });
  });
  const faces = [];
  for (let i = 0; i < steps; i++) for (let j = 0; j < sides; j++) faces.push({ points: [rings[i][j], rings[i][(j + 1) % sides], rings[i + 1][(j + 1) % sides], rings[i + 1][j]], strip, shade: 60 + ((i * 53 + j * 29) % 130) });
  return faces;
}

/** A tuft of leaves: a rough ball at [x, y, z], light above and dark below. `middle` and `tall`: the whole crown it belongs to. */
export function clump([x, y, z], r, strip, random, { middle = y, tall = r } = {}) {
  const p = new THREE.IcosahedronGeometry(1, 1).attributes.position;
  const push = new Map();
  const faces = [];
  for (let i = 0; i < p.count; i += 3) {
    let h = 0;
    const points = [0, 1, 2].map((k) => {
      const v = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)];
      const key = v.map((n) => n.toFixed(2)).join();
      if (!push.has(key)) push.set(key, 0.78 + random() * 0.4);
      h += v[1] / 3;
      return [x + v[0] * push.get(key) * r, y + v[1] * push.get(key) * r * 0.82, z + v[2] * push.get(key) * r];
    });
    const light = 0.5 + h * 0.34 + ((y - middle) / tall) * 0.3 + (random() - 0.5) * 0.26;
    faces.push({ points, strip, shade: Math.round(255 * (1 - Math.max(0.02, Math.min(0.98, light)))) });
  }
  return faces;
}

/** A leaf or a petal: two triangles bent in the middle, seen from both sides. */
export function leaf([x, y, z], size, strip, shade, random) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6, random() * 6, random() * 6));
  const [a, b, c, d] = [[-1, 0, 0], [0, 0.35, 0.55], [1, 0, 0], [0, 0.35, -0.55]].map((v) => new THREE.Vector3(...v).multiplyScalar(size).applyQuaternion(q).add(new THREE.Vector3(x, y, z)).toArray());
  return [[a, b, d], [b, c, d], [d, b, a], [d, c, b]].map((points) => ({ points, strip, shade }));
}
