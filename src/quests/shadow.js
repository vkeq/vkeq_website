import * as THREE from 'three';
import { Glows, make } from '../fx.js';
import { BAYER, LAYER, drops, time } from '../render.js';
import { createPlayer } from '../player.js';
import { sfx } from '../audio.js';

// The shadow of the hero. Who stands still in a ray of light feels that something is about to happen, and after ten seconds his shadow lets
// go of his feet: it steps aside, bows to him, draws its katana and shows him the spinning stroke (stroke.js). Who moves calls it back.
// The first part is plain numbers, so scripts/check.mjs can test it.

export const FEEL = 4; // seconds of stillness: from here the light grows and the dust slows down,
export const WAIT = 10; // and here the shadow lets go
const RUN = 8; // tiles a second, when he calls it back
const ASIDE = 1.35; // tiles from his feet
const MOON = [Math.atan2(0.615, -0.538), Math.hypot(0.615, 0.538)]; // which way a shadow falls, and how long for each tile of height: see moonWay in render.js

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (k) => ((k = Math.max(0, Math.min(1, k))), k * k * (3 - 2 * k));

/** Is this place in a ray? From the window to where it ends, a hand wider than what one sees of it. */
export function under({ x, z, w, along, way }, px, pz) {
  const [far, side, drift] = along === 'x' ? [(pz - z) / way[2], px - x, way[0]] : [(px - x) / way[0], pz - z, way[2]];
  return far > 0.05 && far < 1.05 && Math.abs(side - drift * far) < w + 0.3;
}

// second by second, from when it lets go
const STEPS = { step: 0.5, bow: 2.4, draw: 4.4, slow: 5.7, fast: 8, back: 9, end: 10.1 };
export const LONG = STEPS.end;
/** Where the dance is after t seconds: how far from him it is (0 to 1), how deep it bows (0 to 1), how many times it has turned. */
export function dance(t) {
  const part = (from, to) => ease((t - from) / (to - from));
  return {
    away: part(STEPS.step, STEPS.step + 1.4) - part(STEPS.back, STEPS.end),
    bow: part(STEPS.bow, STEPS.bow + 0.6) - part(STEPS.bow + 1.1, STEPS.bow + 1.7),
    turns: part(STEPS.slow, STEPS.slow + 1.9) + part(STEPS.fast, STEPS.fast + 0.55),
  };
}

// A dark figure painted on the floor, and up the wall when there is one behind. At his feet it falls like every other shadow; when it is free
// it stretches away from who looks (`run`), or it would be a dark spot: so one sees a man who bows, and not his hood from above.
const INK = `
  #include <skinning_pars_vertex>
  uniform float time, wild; uniform vec2 wall, run; out vec3 n, at; out float deep;
  void main() {
    #include <skinbase_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = m * instanceMatrix;
    #endif
    vec3 w = (m * vec4(transformed, 1.)).xyz; float high = max(w.y, 0.);
    vec2 far = max((wall - w.xz) / run, 0.); float t = min(high, min(far.x, far.y));
    w.xz += run * t; w.y = high - t; n = t == high ? vec3(0., 1., 0.) : far.x < far.y ? vec3(-sign(run.x), 0., 0.) : vec3(0., 0., -sign(run.y));
    w.x += sin(time * 11. + w.z * 9.) * wild; w.z += sin(time * 9. + w.x * 8.) * wild;
    w += n * (n.y > 0. ? .06 : .1); at = vec3(w.y, far); n = mat3(viewMatrix) * n;
    vec4 v = viewMatrix * vec4(w, 1.); deep = -v.z; gl_Position = projectionMatrix * v;
  }`;
const PAINT = `
  layout(location = 0) out highp vec4 gColour; layout(location = 1) out highp vec4 gShape;
  uniform float much; uniform vec2 top; in vec3 n, at; in float deep;
  ${BAYER}
  void main() {
    if (much < bayer(ivec2(gl_FragCoord.xy)) || at.x > (at.y < at.z ? top.x : top.y)) discard;
    vec3 f = normalize(n); f /= abs(f.x) + abs(f.y) + abs(f.z); float near = floor(deep * 32.) / 32.;
    gColour = vec4(.012, .008, .05, 0.); gShape = vec4(f.xy, near, deep - near);
  }`;

export function createShadow({ scene, world, grid, kit, cut, bursts, player, hero, quests }) {
  // ---- the signs: more light around him, and dust that slows down until it hangs in the air
  const signs = new Glows();
  signs.beam(0, 0, 0, 0.5, 0.95, 2.6, '#9db8ff', 0);
  signs.build(scene);
  const beam = scene.children.at(-1);
  const clock = { value: 0 };
  const power = { value: 0 };
  const DUST = 48;
  const seeds = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: DUST * 3 }, (_, i) => ((Math.floor(i / 3) + 1) * [0.8192, 0.6711, 0.5497][i % 3]) % 1), 3));
  const dust = new THREE.Points(
    seeds,
    make(
      `uniform vec3 hero; uniform float clock, power; out vec3 c;
      void main() {
        vec3 s = position; float a = s.x * 6.28 + clock * (.3 + s.y * .5), r = .22 + s.y * .95, h = fract(s.z + clock * .11);
        vec3 w = vec3(hero.x + sin(a) * r, h * 2.2 + .05, hero.z + cos(a) * r);
        c = vec3(.8, .9, 1.25) * power * smoothstep(0., .12, h) * smoothstep(1., .75, h);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); gl_PointSize = speck * (s.x > .6 ? 2. : 1.);
      }`,
      'in vec3 c; void main(){ o = vec4(c, 1.); }',
    ),
  );
  Object.assign(dust.material.uniforms, { clock, power });
  dust.layers.set(LAYER.effect);
  dust.frustumCulled = false;
  scene.add(dust);

  // ---- a second body, flat on the floor
  const twin = createPlayer(kit);
  const uniforms = { time, much: { value: 0 }, wild: { value: 0 }, run: { value: new THREE.Vector2(1, 1) }, wall: { value: new THREE.Vector2() }, top: { value: new THREE.Vector2() } };
  const ink = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: INK, fragmentShader: PAINT, side: THREE.DoubleSide });
  const parts = [];
  twin.root.traverse((o) => o.isMesh && parts.push(o));
  for (const o of parts) {
    if (o.layers.mask === 1 << LAYER.mover) (o.material = ink), o.layers.set(LAYER.flat);
    else o.visible = false; // eyes, and the line that shows him behind a wall
  }
  scene.add(twin.root);
  const show = (on) => (twin.root.visible = on);
  const glow = (on) => (beam.visible = dust.visible = on);
  show(false);
  glow(false);

  // while it is away he has none: what throws his shadow becomes something that does not
  const his = [];
  function free(on) {
    show(on);
    if (on) player.root.traverse((o) => o.layers.mask === 1 << LAYER.mover && his.push(o));
    for (const o of his) o.layers.set(on ? LAYER.flat : LAYER.mover);
    if (!on) his.length = 0;
  }

  let t = 0; // seconds since he stands still in the light
  let light = 0; // of the signs
  let bent = 0;
  let last = null; // the moment of the dance in the last frame
  const at = { x: 0, z: 0 }; // where he stood
  const side = { x: 0, z: 0, turn: 0 }; // where it goes, and where it looks from there: at him
  const stretch = [0, 1]; // which way it falls when it is free, and how long: like MOON
  let walls = null; // of this room
  const joints = ['spine', 'chest', 'head'].map(twin.bone);

  const lit = (x, z) =>
    world.glows.shafts.some((s) => drops.value[s.slot] < 0.5 && under(s, x, z)) || (grid.roomAt(Math.round(x), Math.round(z)) === 'shrine' && Math.hypot(x - 36.9, z - 9.9) < 1.3); // the light over the book
  function begin(room, eye) {
    walls = Object.fromEntries(['north', 'south', 'west', 'east'].map((name) => [name, cut.side(room, name)]));
    const [dx, dz] = [hero.x - eye.x, hero.z - eye.z];
    const d = Math.hypot(dx, dz) || 1;
    Object.assign(stretch, [Math.atan2(dx, dz), Math.max(0.8, Math.min(2.1, (1.3 * d) / eye.y))]);
    // beside him for who looks: on the side where fewer things stand on the floor it needs
    const space = (x, z) => [0, 0.8, 1.6].filter((k) => !grid.hitsProp(hero.x + x + (dx / d) * k, hero.z + z + (dz / d) * k, 0.25)).length - 3 * grid.isWall(Math.round(hero.x + x), Math.round(hero.z + z));
    const [right, left] = [-1, 1].map((k) => [((k * dz) / d) * ASIDE, ((k * -dx) / d) * ASIDE]);
    const [x, z] = space(...left) > space(...right) ? left : right;
    Object.assign(side, { x, z, turn: Math.atan2(-x, -z) });
    twin.root.scale.copy(player.root.scale);
    twin.root.position.copy(player.root.position);
    twin.facing = player.facing;
    twin.hold(false);
    free(true);
    sfx.shadow(hero);
  }

  return {
    /** For photos and tests: the last second before it lets go, wherever he is, or this second of the dance. */
    come(second = -1) {
      t = WAIT + second;
      this.forced = true;
      [at.x, at.z] = [hero.x, hero.z];
    },
    rehearse(on) {
      show(on);
      glow(on);
    },
    update(_, dt, now) {
      const still = now.playing && now.speed < 0.1 && !now.striking && Math.hypot(hero.x - at.x, hero.z - at.z) < 0.02;
      [at.x, at.z] = [hero.x, hero.z];
      if (!still) this.forced = false;
      t = still && (this.forced || t > WAIT || lit(hero.x, hero.z)) ? t + dt : 0;
      const step = t - WAIT; // of the dance

      // ---- the signs
      if (t >= FEEL && t - dt < FEEL) sfx.shadow(hero);
      const goal = t < FEEL || step > LONG ? 0 : Math.min(1, 0.25 + (t - FEEL) / (WAIT - FEEL));
      light += (goal - light) * (1 - Math.exp(-dt * 2.5));
      if (light > 0.01 || goal) {
        glow(true);
        clock.value += dt * (1.6 * Math.max(0.04, 1 - light));
        power.value = light;
        const where = signs.beamAt;
        where.setXYZW(0, player.root.position.x, 0, player.root.position.z, light * 0.62);
        where.needsUpdate = true;
      } else glow(false);

      // ---- the dance
      if (step >= 0 && step <= LONG && !twin.root.visible) begin(now.room, now.camera.position);
      if (!twin.root.visible) return;
      for (const b of joints) b.rotateX(-bent);
      bent = 0;
      if (step < 0 || step > LONG) return home(dt, step > LONG);
      const d = dance(step);
      const before = last ?? { ...d, step };
      const moves = Math.abs(d.away - before.away);
      fall(d.away);
      const passed = (second) => before.step < second && step >= second;
      if (passed(STEPS.draw)) twin.play('cheer', 1.25), sfx.raise(hero);
      if (passed(STEPS.slow)) twin.play('stroke2', 0.13, 0.2), sfx.whirl(hero);
      if (passed(STEPS.fast)) {
        twin.play('stroke2', 0.5, 0.2);
        sfx.whirl(hero);
        const p = twin.root.position;
        for (let a = 0; a < 6.2; a += 0.42) bursts.sparks(p.x + Math.sin(a) * 1.2, 0.1, p.z + Math.cos(a) * 1.2, ['#8fa8ff', '#dfe7fb'], 1, { force: 0.3, up: 0.5, long: 1 });
      }
      if (passed(STEPS.back)) twin.hold(false);
      twin.root.position.set(player.root.position.x + side.x * d.away, 0, player.root.position.z + side.z * d.away);
      const way = d.away >= before.away ? 1 : -1;
      twin.animate(dt, moves > 1e-4 ? (moves * ASIDE) / Math.max(dt, 1e-3) : 0, side.x * way, side.z * way);
      if (!moves && !d.turns) twin.face(Math.sin(side.turn), Math.cos(side.turn));
      if (d.turns > before.turns) twin.facing = side.turn - d.turns * Math.PI * 2;
      bent = d.bow * 0.42;
      for (const b of joints) b.rotateX(bent);
      uniforms.much.value = Math.min(1, step / 0.6);
      uniforms.wild.value = 0.01 + 0.04 * Math.max(0, 1 - step / 0.7);
      last = { ...d, step };
    },
  };

  /** How it falls: 0 like every shadow, 1 like a man who stands up. */
  function fall(k) {
    const [way, long] = [MOON[0] + wrap(stretch[0] - MOON[0]) * k, MOON[1] + (stretch[1] - MOON[1]) * k];
    const run = uniforms.run.value.set(Math.sin(way) * long + 1e-4, Math.cos(way) * long + 1e-4);
    [run.x > 0 ? walls.east : walls.west, run.y > 0 ? walls.south : walls.north].forEach((w, i) => {
      uniforms.wall.value.setComponent(i, w?.at ?? 99 * Math.sign(i ? run.y : run.x));
      uniforms.top.value.setComponent(i, w ? 2 - drops.value[w.slot] : 0);
    });
  }
  /** Back under his feet: running, when he has called it. */
  function home(dt, taught) {
    last = null;
    const p = twin.root.position;
    const [dx, dz] = [player.root.position.x - p.x, player.root.position.z - p.z];
    const d = Math.hypot(dx, dz);
    const step = Math.min(d, RUN * dt);
    if (d > 0.12) {
      fall(Math.min(1, d / ASIDE));
      p.x += (dx / d) * step;
      p.z += (dz / d) * step;
      twin.animate(dt, RUN * 0.7, dx, dz);
      return;
    }
    uniforms.much.value = 0;
    free(false);
    if (!taught) return;
    quests.tell('whirl');
    quests.finish('shadow', { x: hero.x, y: 1, z: hero.z });
  }
}
