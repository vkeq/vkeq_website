import * as THREE from 'three';

const matCache = new Map();

export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, ...opts }));
  return matCache.get(key);
}

// Floating label rendered as crisp HTML text, anchored to this Object3D.
export const labels = [];
// `text` is a literal string or { key } for a translated UI string. With `arrow` it is a sign: an arrow points where it is.
export function label(text, { color = '#ffe9a8', size = 'sm' } = {}) {
  const o = new THREE.Object3D();
  o.userData.label = { text: typeof text === 'string' ? text : null, key: text?.key ?? null, arrow: !!text?.arrow, color, size };
  labels.push(o);
  return o;
}

// Build voxel letters from a pixel font rendered to a tiny canvas.
export function voxelText(text, { voxel = 0.12, depth = 0.12, color = '#f5c542', side = '#a8761c' } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = '8px "Press Start 2P", monospace';
  const w = Math.ceil(g.measureText(text).width) + 2;
  c.width = w;
  c.height = 10;
  g.font = '8px "Press Start 2P", monospace';
  g.textBaseline = 'top';
  g.fillStyle = '#fff';
  g.fillText(text, 1, 1);
  const data = g.getImageData(0, 0, w, 10).data;
  const pts = [];
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 200) pts.push([x, y]);

  const group = new THREE.Group();
  const geom = new THREE.BoxGeometry(voxel, voxel, depth);
  const mats = [mat(side), mat(side), mat(color, { emissive: color, emissiveIntensity: 0.25 }), mat(side), mat(color, { emissive: color, emissiveIntensity: 0.35 }), mat(side)];
  const inst = new THREE.InstancedMesh(geom, mats, Math.max(1, pts.length));
  const m4 = new THREE.Matrix4();
  pts.forEach(([x, y], i) => {
    m4.makeTranslation((x - w / 2) * voxel, (10 - y) * voxel, 0);
    inst.setMatrixAt(i, m4);
  });
  inst.count = pts.length;
  group.add(inst);
  return group;
}

// Collects many coloured boxes and renders them as ONE InstancedMesh (one draw call).
// Each box gets a slight random brightness so surfaces read as pixel art.
export class VoxBatch {
  constructor(seed = 1, { glow = false } = {}) {
    this.items = [];
    this.glow = glow;
    this.slot = 0; // what is added from now on sinks with this wall (see cutaway.js)
    let s = seed >>> 0;
    this.rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }
  add(x, y, z, w, h, d, color, jitter = 0.12, rotY = 0, rotZ = 0, rotX = 0) {
    this.items.push({ x, y, z, w, h, d, color, jitter, rotY, rotZ, rotX, slot: this.slot });
  }
  build(parent) {
    if (!this.items.length) return null;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mtl = this.glow ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial();
    const inst = new THREE.InstancedMesh(geo, mtl, this.items.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const c = new THREE.Color();
    this.items.forEach((it, i) => {
      q.setFromEuler(e.set(it.rotX, it.rotY, it.rotZ, 'YXZ'));
      m.compose(p.set(it.x, it.y, it.z), q, sc.set(it.w, it.h, it.d));
      inst.setMatrixAt(i, m);
      c.set(it.color).multiplyScalar(1 - it.jitter / 2 + this.rand() * it.jitter);
      inst.setColorAt(i, c);
    });
    if (this.items.some((it) => it.slot)) geo.setAttribute('pal', new THREE.InstancedBufferAttribute(Uint8Array.from(this.items.flatMap((it) => [0, 0, it.slot, 0])), 4, true));
    parent.add(inst);
    return inst;
  }
}
