import * as THREE from 'three';
import { UNIT, paint, palette } from './kit.js';
import { LAYER, adopt, solid } from './render.js';
import { VoxBatch } from './voxel.js';

// The hero: black hood, black and silver katana on the back, like the one of vkeq.com.
// Body, bones and moves are KayKit's (see kit.js), the colours and the katana are ours.

const INK = ['#5f63aa', '#3c3f80', '#232552'];
const COAL = ['#4a4d88', '#2e305e', '#1a1c3e'];
const STEEL = ['#f2f7ff', '#b4c0e0', '#6a72a0'];
const BLACK = ['#3a3a52', '#1c1c2c', '#0c0c16'];
const SKIN = ['#f6c9a0', '#dc9c70', '#a86a48'];
const RED = ['#e23a4c', '#a81c3a', '#661030'];
const DARK = ['#6a6c92', '#4a4b70', '#2e2e4c'];
const CLOTHES = { 0: SKIN, 1: BLACK, 2: BLACK, 3: STEEL, 4: DARK, 5: STEEL, 6: RED, 7: COAL, 8: INK, 9: COAL, 10: STEEL, 11: STEEL, 12: DARK, 13: BLACK, 14: BLACK, 15: COAL, 16: ['#ffffff', '#eef2ff', '#c2cbe8'], 17: DARK, 18: BLACK, 19: BLACK, 20: BLACK, 21: BLACK, 22: DARK, 23: BLACK };

// Speed of the ground under the feet when the clips play at their own pace, in tiles per second.
const PACE = { walk: 1.35, run: 2.75 };

const LOOKS = {
  steel: { edge: '#dfe7fb', tip: '#dfe7fb', blade: '#17172a', collar: '#c9d4f2', back: '#4a4d78', guard: '#e6ecff', wrap: ['#e2e9ff', '#15152a'], end: '#dfe7fb' },
  gold: { edge: '#fff6c0', tip: '#fffbe6', blade: '#ffc93c', collar: '#fff3b0', back: '#ffe27a', guard: '#ffb32e', wrap: ['#fff0a8', '#c47a12'], end: '#ffe27a' },
};
/**
 * The katana, about one tile and a half long in the units of the models: along y with the tip down, the edge towards +x,
 * the hand at the origin. `look` 'steel' or 'gold': the golden blade shines by itself.
 */
export function katana(look = 'steel') {
  const c = LOOKS[look];
  const g = new THREE.Group();
  const lit = new VoxBatch(3);
  const blade = look === 'gold' ? new VoxBatch(3, { glow: true }) : lit;
  const curve = (t) => 0.64 * (t - 0.5) ** 2;
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    blade.add(curve(t), -1.42 + t * 1.42, 0, 0.105, 0.105, 0.07, i === 0 ? c.tip : i === 15 ? c.edge : i === 14 ? c.collar : c.blade, 0, 0, -Math.atan((1.28 * (t - 0.5)) / 1.42));
  }
  blade.add(0.095, -0.72, 0, 0.03, 1.2, 0.075, c.back, 0);
  lit.add(0.165, 0.055, 0, 0.26, 0.05, 0.22, c.guard, 0, 0, -0.22);
  for (let i = 0; i < 7; i++) lit.add(0.18 + i * 0.014, 0.12 + i * 0.066, 0, 0.095, 0.075, 0.09, c.wrap[(i + 1) % 2], 0, 0, -0.2);
  lit.add(0.278, 0.575, 0, 0.105, 0.055, 0.1, c.end, 0, 0, -0.2);
  lit.build(g);
  if (blade !== lit) blade.build(g);
  adopt(g);
  return g;
}

export function createPlayer(kit) {
  const { body, bones, joint, weight, clips } = kit.hero;
  const root = new THREE.Group();
  const model = new THREE.Group();
  model.scale.setScalar(UNIT);
  root.add(model);

  const skeleton = new THREE.Skeleton(
    bones.map((b) => {
      const bone = new THREE.Bone();
      bone.name = THREE.PropertyBinding.sanitizeNodeName(b.name);
      bone.position.fromArray(b.t);
      bone.quaternion.fromArray(b.r);
      bone.scale.fromArray(b.s);
      return bone;
    }),
    bones.map((b) => new THREE.Matrix4().fromArray(b.inverse)),
  );
  bones.forEach((b, i) => (b.parent < 0 ? model : skeleton.bones[b.parent]).add(skeleton.bones[i]));
  const bone = (name) => skeleton.bones.find((b) => b.name === name);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(body.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(body.normal, 3));
  g.setAttribute('pal', new THREE.BufferAttribute(paint(body), 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(joint, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  g.setIndex(new THREE.BufferAttribute(body.index, 1));
  const skin = (material) => {
    const mesh = new THREE.SkinnedMesh(g, material);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false; // its box does not follow the bones, and it is always in the picture anyway
    model.add(mesh);
    return mesh;
  };
  skin(solid({ map: palette(CLOTHES), palette: true })).layers.set(LAYER.mover);

  // where something hides him, his shape shows through. Pushed towards us by more than his own size,
  // so that an arm behind his back does not count as hidden
  const ghost = skin(
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      depthFunc: THREE.GreaterDepth,
      vertexShader: `#include <skinning_pars_vertex>
        void main() {
          #include <skinbase_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec4 v = modelViewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * v;
          v.z += 1.; vec4 near = projectionMatrix * v; gl_Position.z = near.z / near.w * gl_Position.w;
        }`,
      fragmentShader: 'layout(location = 0) out highp vec4 o; void main() { ivec2 p = ivec2(gl_FragCoord.xy); if (((p.x + p.y) & 1) == 0) discard; o = vec4(.35, .5, 1.25, 1.); }',
    }),
  );
  ghost.layers.set(LAYER.effect);
  ghost.renderOrder = -1;

  // ---- katana: on the back, or in the right hand for the strokes
  const swords = {};
  let sword;
  let held = false;
  function hold(inHand) {
    held = inHand;
    if (inHand) {
      bone('handslotr').add(sword);
      sword.position.set(-0.2, -0.32, 0);
      sword.rotation.set(0, 0, Math.PI);
      sword.scale.set(1.06, 1.06, 1.06);
    } else {
      bone('chest').add(sword);
      sword.position.set(-0.24, 0.42, -0.5);
      sword.rotation.set(0.05, 0, 0.66);
      sword.scale.set(-1.06, 1.06, 1.06);
    }
  }
  /** Steel or gold. */
  function gild(on) {
    const look = on ? 'gold' : 'steel';
    sword?.removeFromParent();
    sword = swords[look] ??= katana(look);
    sword.traverse((o) => o.layers.set(LAYER.mover));
    hold(held);
  }
  gild(false);

  // ---- moves
  const mixer = new THREE.AnimationMixer(model);
  const actions = Object.fromEntries(clips.map((c) => [c.name, mixer.clipAction(c)]));
  for (const name of ['idle', 'walk', 'run']) actions[name].play().setEffectiveWeight(name === 'idle' ? 1 : 0);
  let once = null; // a move played one time over the others
  let started = 0; // the second of the clip it started from
  let moving = 0; // 0 still, 1 walking, 2 running: eased, so clips blend
  let goal = Math.PI; // where he turns to: he starts looking north, towards the treasure

  /** Plays 'use', 'cheer', 'stroke' or 'stroke2' one time, from second `from` of the clip. Returns how many seconds it takes. */
  function play(name, speed = 1, from = 0) {
    if (once) once.stop();
    once = actions[name].reset().setLoop(THREE.LoopOnce).setEffectiveTimeScale(speed).play();
    once.time = started = from;
    return (once.getClip().duration - from) / speed;
  }

  /** Call every frame. speed in tiles per second, (dirX, dirZ) where he goes. */
  function animate(dt, speed, dirX, dirZ) {
    if (speed > 0) goal = Math.atan2(dirX, dirZ);
    const left = Math.atan2(Math.sin(goal - root.rotation.y), Math.cos(goal - root.rotation.y));
    root.rotation.y += left * (1 - Math.exp(-dt * 13));
    const pace = speed <= 0 ? 0 : speed < 3 ? 1 : 2;
    moving += (pace - moving) * (1 - Math.exp(-dt * 12));
    if (Math.abs(pace - moving) < 0.01) moving = pace;

    let own = 0;
    if (once) {
      const left = once.getClip().duration - once.time;
      own = Math.min(1, (once.time - started) * 8 + 0.1, left * 6 + 0.02);
      if (!once.isRunning() || left <= 0.001) {
        once.stop();
        once = null;
        own = 0;
      } else once.setEffectiveWeight(own);
    }
    actions.idle.setEffectiveWeight((1 - own) * Math.max(0, 1 - moving));
    actions.walk.setEffectiveWeight((1 - own) * Math.max(0, 1 - Math.abs(moving - 1)));
    actions.run.setEffectiveWeight((1 - own) * Math.max(0, moving - 1));
    if (speed > 0) {
      actions.walk.setEffectiveTimeScale(speed / PACE.walk);
      actions.run.setEffectiveTimeScale(speed / PACE.run);
    }
    mixer.update(dt);
  }
  root.rotation.y = goal;
  animate(0, 0, 0, 0);

  return {
    root,
    animate,
    play,
    hold,
    gild,
    bone,
    /** Turns him towards something, dx and dz from where he is. */
    face: (dx, dz) => (goal = Math.atan2(dx, dz)),
    /** The way he looks: 0 south, a quarter of a turn is east. Set it to turn him at once. */
    get facing() {
      return root.rotation.y;
    },
    set facing(angle) {
      root.rotation.y = goal = angle;
    },
  };
}
