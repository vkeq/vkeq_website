import * as THREE from 'three';

// Floating label rendered as crisp HTML text, anchored to this Object3D.
export const labels = [];
// `text` is a literal string or { key } for a translated UI string. With `arrow` it is a sign: an arrow points where it is.
export function label(text, { color = '#ffe9a8', size = 'sm' } = {}) {
  const o = new THREE.Object3D();
  o.userData.label = { text: typeof text === 'string' ? text : null, key: text?.key ?? null, arrow: !!text?.arrow, color, size };
  labels.push(o);
  return o;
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
