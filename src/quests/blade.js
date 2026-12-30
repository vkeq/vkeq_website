import * as THREE from 'three';
import { BLADES, BLOWS, createWork, heat } from '../forging.js';
import { ANVIL, TROUGH } from '../rooms/forge.js';
import { LOOKS, boxesOf } from '../player.js';
import { reaches } from '../stroke.js';
import { make } from '../fx.js';
import { LAYER, adopt } from '../render.js';
import { VoxBatch } from '../voxel.js';
import { iconHTML } from '../icons.js';
import { onLangChange, t as T } from '../i18n.js';
import { toast } from '../ui.js';
import { sfx } from '../audio.js';
import { haptic } from '../device.js';

// The forged blade. A at the anvil asks which katana to make, then the visitor's own lies on it and breathes light: three blows
// when it is bright, the water of the trough, and he raises it. Whoever walks away has his old one back.

const LEAVES = 2.4; // tiles from the anvil: farther than this he has gone
const SCALE = 0.74; // of the katana on the anvil
const DARK = new THREE.Color('#5a130c');
const HOT = new THREE.Color(2.7, 1.55, 0.5);
const EMBERS = ['#ffb84a', '#ff6a1c'];
// What happens after the last blow, in seconds
const DIP = 0.45; // it leaves the anvil
const WET = 0.95; // it is in the water
const UP = 1.95; // it comes out
const HIS = 2.4; // it is in his hand
const END = 4.2;

export function createBlade({ world, bursts, player, hero, props, actions, quests }) {
  const { anvil, work: steel, flare, light, shine } = props.made.forge;
  const work = createWork();
  const fan = sparks(world.hidden.forge);
  const hammer = mallet();
  const colour = new THREE.Color();
  const old = boxesOf('silver');
  let made = old; // the boxes of the katana that is being made
  let after = -1; // seconds since the last blow, under 0 while there is still work to do
  let puff = 0;
  let ember = 0;

  // ---------- where the katana is: lying on the anvil, on its way, in the water. The points are where its guard is
  const [at, his, place, turn, size] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
  turn.setFromRotationMatrix(place.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0))); // the handle to the east, the edge to who strikes
  const lie = (p, scale = SCALE) => steel.put(place.compose(p, turn, size.setScalar(scale)));
  /** From one point to another in an arc, k from 0 to 1. */
  function fly(from, to, k) {
    at.lerpVectors(from, to, k * k * (3 - 2 * k)).y += Math.sin(k * Math.PI) * 0.55;
    lie(at);
  }
  const onAnvil = new THREE.Vector3(ANVIL.x + 0.35, ANVIL.top + 0.03, ANVIL.z);
  const inWater = new THREE.Vector3(TROUGH.x + 0.31, 0.46, TROUGH.z);
  const under = inWater.clone().setY(0.26);

  // ---------- which one: four real buttons under the hero
  const menu = document.createElement('div');
  menu.id = 'blades';
  menu.hidden = true;
  menu.setAttribute('role', 'group');
  menu.innerHTML = BLADES.map((id) => `<button type="button" data-blade="${id}">${iconHTML('katana-' + id)}<span></span></button>`).join('');
  document.body.append(menu);
  const buttons = [...menu.children];
  const words = () => {
    menu.setAttribute('aria-label', `${T('blades.which')} ${T('prompts.blow')}.`); // a screen reader does not hear the prompt at the anvil
    for (const button of buttons) button.lastChild.textContent = T('blades.' + button.dataset.blade);
  };
  words();
  onLangChange(words);
  function close() {
    menu.hidden = true;
    BLADES.forEach((_, k) => shine(k, 1));
  }
  function choose() {
    menu.hidden = false;
    flare();
    actions.show('anvil'); // from here one sees the steel, the fire and the blades on the wall
    (buttons.find((button) => button.dataset.blade === quests.kept('blade')) ?? buttons[0]).focus({ preventScroll: true });
  }
  // the one that is being looked at shines on the wall too
  menu.addEventListener('focusin', (e) => BLADES.forEach((id, k) => shine(k, id === e.target.dataset.blade ? 2.2 : 0.55)));
  menu.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: 3, ArrowUp: 3 }[e.key];
    if (step) {
      e.preventDefault();
      e.stopPropagation(); // here the arrows choose, they do not walk
      buttons[(buttons.indexOf(document.activeElement) + step) % 4].focus();
    } else if (e.key === 'Escape') close();
  });
  for (const button of buttons) {
    button.addEventListener('click', () => begin(button.dataset.blade));
    // with a thumb on the joystick the browser sends no click to the other finger
    button.addEventListener('touchend', (e) => {
      if (e.cancelable) e.preventDefault();
      const f = e.changedTouches[0];
      if (button.contains(document.elementFromPoint(f.clientX, f.clientY))) button.click();
    });
  }

  // ---------- the work
  function begin(id) {
    close();
    work.begin(id);
    made = boxesOf(id);
    after = -1;
    anvil.breaks = true; // from now on A strikes, like the key of the katana
    player.face(ANVIL.x - hero.x, ANVIL.z - hero.z);
    actions.wield(hammer);
    old.forEach(([sharp, , , , , , , c], i) => sharp || steel.paint(i, colour.set(c)));
    lie(onAnvil);
    flare();
    sfx.bellows(anvil);
    toast(T('blades.' + id));
  }
  function stop() {
    work.stop();
    anvil.breaks = false;
    anvil.radius = radius;
    light(0);
    lie(onAnvil, 1e-4); // out of sight
  }
  const { radius } = anvil;
  Object.assign(anvil, {
    sound: 'bellows',
    prompt: () => (work.blade ? T('prompts.blow') : menu.hidden ? T('prompts.anvil') : ''),
    action() {
      if (menu.hidden) choose();
      else (buttons.includes(document.activeElement) ? document.activeElement : buttons[0]).click();
    },
  });

  return {
    around: () => (anvil.breaks ? [{ x: ANVIL.x, z: ANVIL.z, r: 0.4 }] : []),
    strike(from, facing) {
      if (!anvil.breaks || !reaches(from, facing, ANVIL.x, ANVIL.z, 0.45)) return 0;
      const x = ANVIL.x + 0.12 - work.done * 0.36; // from the guard to the tip
      if (!work.blow()) {
        sfx.anvil(0, anvil);
        bursts.sparks(x, ANVIL.top + 0.05, ANVIL.z, ['#b05a2a', '#7a3a2a'], 4, { force: 0.3, up: 0.35, spread: 0.03, long: 0.4 });
        return 0.14;
      }
      sfx.anvil(work.done, anvil);
      haptic(14 + work.done * 8);
      flare();
      fan.fly(x, ANVIL.top + 0.06, ANVIL.z, LOOKS[work.blade].arc);
      bursts.dust(x, ANVIL.top + 0.1, ANVIL.z, '#6a5a60', 3, { size: 0.2, spread: 0.1, up: 1.2, long: 0.9 });
      if (work.done === BLOWS) {
        anvil.breaks = false;
        anvil.radius = 0; // nothing to press until it is in his hand
        after = 0;
      }
      return 0.4 + work.done * 0.12;
    },
    rehearse: (on) => fan.show(on),
    update(t, dt, now) {
      fan.update(dt);
      // the red one is still hot: embers fall from it when he runs
      if (player.look === 'red' && now.speed > 3 && (ember -= dt) < 0) {
        ember = 0.05;
        const [s, c] = [Math.sin(now.facing), Math.cos(now.facing)];
        bursts.sparks(now.x - s * 0.3 + c * 0.16, 0.42, now.z - c * 0.3 - s * 0.16, EMBERS, 1, { force: 0.14, up: 0.16, spread: 0.12, long: 1.1 });
      }
      const far = Math.hypot(now.x - ANVIL.x, now.z - ANVIL.z) > LEAVES;
      if (!menu.hidden && (far || !now.playing)) close();
      if (!work.blade) return;
      if (after < 0) {
        if (far) return stop(), actions.wear();
        work.t += dt;
      }
      const hot = after < 0 ? heat(work.t) : Math.max(0, 1 - after * 0.8);
      light(after < WET ? 0.25 + 0.75 * hot : after < HIS ? 0 : 1 - (after - HIS) / (END - HIS), after < WET ? '#ffb060' : LOOKS[work.blade].arc);
      made.forEach(([sharp, , , , , , , c], i) => {
        if (steel.parts[i] >= work.done) colour.copy(DARK).lerp(HOT, hot * hot);
        else if (sharp) colour.set(c).multiplyScalar(1 + 0.5 * hot);
        else if (after >= WET) colour.set(c); // the handle is wrapped again
        else return;
        steel.paint(i, colour);
      });
      if (after < 0) return;
      const before = after;
      after += dt;
      const passes = (second) => before < second && after >= second;
      if (after < WET) fly(onAnvil, inWater, Math.max(0, after - DIP) / (WET - DIP));
      else if (after < UP) lie(under);
      else if (after < HIS) fly(inWater, his.set(hero.x + 0.2, 1.15, hero.z), (after - UP) / (HIS - UP));
      if (passes(WET)) {
        sfx.quench(TROUGH);
        haptic(30);
        bursts.sparks(TROUGH.x, 0.5, TROUGH.z, ['#bfe6ff', '#ffffff'], 16, { force: 0.5, up: 0.7, spread: 0.4, long: 0.6 });
      }
      if (after > WET && after < UP - 0.1 && (puff -= dt) < 0) {
        puff = 0.07;
        bursts.dust(TROUGH.x, 0.5, TROUGH.z, '#c8d2e4', 2, { size: 0.62, spread: 0.45, force: 0.25, up: 4.2, long: 1.7 });
      }
      if (passes(HIS)) {
        lie(onAnvil, 1e-4);
        const { blade } = work;
        actions.forge(blade);
        player.face(now.camera.position.x - hero.x, now.camera.position.z - hero.z); // he shows it to the visitor
        player.play('cheer', 1);
        sfx.sword(false, hero);
        bursts.sparks(hero.x, 1.1, hero.z, [LOOKS[blade].arc, '#ffffff'], 24, { spread: 0.25, up: 0.8, force: 0.6 });
        toast(T('blades.' + blade));
        quests.keep('blade', blade);
        quests.finish('blade', { x: hero.x, z: hero.z });
      }
      if (after > END) {
        stop();
        actions.wear(); // the golden one, if he carries it: his own waits
      }
    },
  };
}

/** The hammer, made like a katana: the hand at the origin, the head where the blade would be. */
function mallet() {
  const g = new THREE.Group();
  const v = new VoxBatch(4);
  v.add(0.21, 0.02, 0, 0.09, 1.2, 0.09, '#8a5a3a', 0.1);
  v.add(0.21, 0.5, 0, 0.12, 0.24, 0.12, '#3a2430', 0.1);
  v.add(0.21, -0.62, 0, 0.62, 0.27, 0.27, '#565e80', 0.06);
  for (const s of [-1, 1]) v.add(0.21 + s * 0.29, -0.62, 0, 0.1, 0.32, 0.32, '#98a3c6', 0.06);
  v.build(g);
  adopt(g);
  return g;
}

/** A fan of hot scales that jump on the floor. The graphics card moves them: only their beginning is written here. */
function sparks(parent, N = 120) {
  const g = new THREE.BufferGeometry();
  const way = [];
  const end = [];
  for (let i = 0; i < N; i++) {
    // most of them towards the one who strikes and to the sides, flat and fast, the others high
    const side = Math.random() * Math.PI * 2;
    const out = 1.2 + Math.random() ** 0.7 * 3.4;
    const up = 0.6 + Math.random() ** 2 * 4.2;
    for (const k of [0, 1]) way.push(Math.cos(side) * out, up, Math.sin(side) * out * 0.9, 0.7 + ((i * 0.618) % 1) * 0.85), end.push(k);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 6), 3));
  g.setAttribute('way', new THREE.Float32BufferAttribute(way, 4));
  g.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
  const [age, from, hue] = [{ value: 9 }, { value: new THREE.Vector3() }, { value: new THREE.Color() }];
  const lines = new THREE.LineSegments(
    g,
    make(
      `attribute vec4 way; attribute float end; uniform float age; uniform vec3 from, hue; out vec3 c;
      void main() {
        float k = age / way.w;
        if (k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float t = max(0., age - end * .05), y = from.y, v = way.y, far = 0., slow = 1.;
        for (int i = 0; i < 3; i++) { // each time it falls it gives back less than half
          float hit = (v + sqrt(v * v + 22. * y)) / 11.;
          if (t < hit) break;
          t -= hit; far += hit * slow; slow *= .6; v = (11. * hit - v) * .45; y = .02;
        }
        vec3 w = vec3(from.x, y + v * t - 5.5 * t * t, from.z); w.xz += way.xz * (far + t * slow);
        c = mix(mix(vec3(1.6, 1.4, .9), vec3(1., .42, .06), min(1., k * 2.5)), hue, .35 * step(.7, fract(way.w * 31.))) * (1. - k * k) * 2.;
        gl_Position = projectionMatrix * viewMatrix * vec4(w.x, max(w.y, .03), w.z, 1.);
      }`,
      'in vec3 c; void main(){ o = vec4(c, 1.); }',
      THREE.AdditiveBlending,
      { uniforms: { age, from, hue } },
    ),
  );
  lines.layers.set(LAYER.effect);
  lines.frustumCulled = false;
  lines.visible = false;
  parent.add(lines);
  return {
    show: (on) => (lines.visible = on),
    fly(x, y, z, colour) {
      from.value.set(x, y, z);
      hue.value.set(colour).multiplyScalar(1.4);
      age.value = 0;
      lines.visible = true;
    },
    update(dt) {
      if (lines.visible && (age.value += dt) > 1.6) lines.visible = false;
    },
  };
}
