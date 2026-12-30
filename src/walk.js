// How the hero moves: he gathers speed, brakes, plants his feet before he turns back, rolls, and leans like somebody with a weight.
// Only numbers. main.js says where he should go and moves him, so walls and props stay its business; player.js bends the body.

const KICK = 0.35; // this part of the speed is there in the first frame: he answers at once, the rest comes in a tenth of a second
const GAIN = 36; // tiles a second, every second
const BRAKE = 35; // 0.12 seconds from a walk, 0.16 from a run
const RUN = 4.9; // faster than this it is a run: who wants to turn back must stop first
const RAN = 0.2; // seconds it still counts as one: a thumb that crosses the joystick slows him down on its way
/** The roll: seconds, how fast it begins and ends (2.6 tiles in all), and how long he rests before the next one. */
export const ROLL = { time: 0.45, from: 7.2, to: 4.36, again: 0.25 };

const clamp = (v, most) => Math.min(most, Math.max(-most, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** How far he turns towards `goal` in dt seconds: the shortest way, faster the farther it is, and he gets there instead of creeping up to it. */
export function turnTo(angle, goal, dt) {
  const left = wrap(goal - angle);
  return clamp(left, (5 + 11 * Math.abs(left)) * dt);
}

/** Is a round thing at (x, z), `r` tiles thick, right before who rolls towards `facing`? */
export const bumps = (hero, facing, x, z, r) => Math.hypot(x - hero.x, z - hero.z) < r + 0.5 && (x - hero.x) * Math.sin(facing) + (z - hero.z) * Math.cos(facing) > 0;

/** So fast at most, `d` tiles before the place where he has to stop. */
export const arriving = (d) => 1.5 + 8 * d;

export function createWalk() {
  const v = { x: 0, z: 0 }; // tiles a second
  let pace = 0; // how fast he was told to go in the last frame of a path, walls or not
  let on = false; // he was led by a path: exact turns, no weight
  let was = 0; // how fast he wanted to go in the last frame
  let ran = Infinity; // seconds since he last ran
  let skid = false;
  let t = Infinity; // since the last roll began
  const walk = {
    /** How fast he really goes: 0 also when he pushes against a wall. */
    speed: 0,
    /** Where he looks while he goes. */
    way: { x: 0, z: 1 },
    /** What began in this frame, for dust and sounds: 'start', 'stop', 'skid', 'roll' or 'up'. */
    event: null,
    get rolling() {
      return t < ROLL.time;
    },
    /**
     * He wants to go with `speed` towards (x, z), one tile long; `exact`: along a path, which has corners and a place where to stop.
     * Returns the speed for the next dt seconds, went() must hear what the walls have left of it.
     */
    step(dt, speed, x, z, exact = false) {
      walk.event = null;
      const now = Math.hypot(v.x, v.z);
      if (walk.rolling) {
        on = skid = false;
        const s = ROLL.from + (ROLL.to - ROLL.from) * Math.min(1, (t + dt / 2) / ROLL.time);
        [v.x, v.z] = [walk.way.x * s, walk.way.z * s];
        if (!t) walk.event = 'roll';
        t += dt;
        if (!walk.rolling) walk.event = 'up';
        was = speed;
        return v;
      }
      t += dt;
      ran = now > RUN ? 0 : ran + dt;
      const same = speed && now ? (v.x * x + v.z * z) / now : 1; // 1: he goes on, -1: he turns back
      const held = skid;
      skid = !exact && same < -0.5 && ran < RAN + (held ? 1 : 0) && now > (held ? 0.4 : 1.2);
      if (skid && !held) walk.event = 'skid';
      const first = speed && !skid && (held || (!was && now < speed * KICK));
      if (first && !held) walk.event = 'start';
      if (!speed && was > 4 && now > 3.4) walk.event = 'stop';
      was = speed;
      if (speed && !skid) walk.way = { x, z };
      if (exact) {
        const from = on ? pace : now;
        pace = Math.max(Math.min(speed, Math.max(from, speed * KICK) + GAIN * dt), from - BRAKE * dt);
        [v.x, v.z] = [x * pace, z * pace];
      } else {
        const want = skid ? 0 : speed;
        if (first) [v.x, v.z] = [x * want * KICK, z * want * KICK];
        const [dx, dz] = [x * want - v.x, z * want - v.z];
        // to turn is quicker than to gather speed: he has to follow the thumb through a door
        const most = (want ? GAIN * (2.8 - 1.8 * same) : BRAKE) * dt;
        const k = Math.min(1, most / (Math.hypot(dx, dz) || 1));
        v.x += dx * k;
        v.z += dz * k;
      }
      on = exact;
      return v;
    },
    /** He has moved by (dx, dz) in dt seconds. */
    went(dx, dz, dt) {
      if (!dt) return;
      walk.speed = Math.hypot(dx, dz) / dt;
      if (!on) [v.x, v.z] = [dx / dt, dz / dt];
    },
    /** He stands still at once: he touches something, or he is suddenly elsewhere. */
    stop() {
      v.x = v.z = pace = walk.speed = was = 0;
      t = Infinity;
      skid = false;
    },
    /** Head over heels towards (x, z). Returns false when it is too early for another one. */
    roll(x, z) {
      if (t < ROLL.time + ROLL.again) return false;
      walk.way = { x, z };
      t = 0;
      return true;
    },
  };
  return walk;
}

const STIFF = 14; // how quickly the body answers its weight: it is back in place after a quarter of a second
const DAMP = 0.75; // it swings past it once, by a hair
/** 12 degrees: more than this and he falls. */
export const MOST = 0.21;

/** What his weight does to the body, in radians: `lean` into the curve (more than 0: to his left), `bend` forward when he starts, back when he brakes. */
export function createPosture() {
  let was = 0;
  const spring = { lean: 0, bend: 0 }; // how fast they move
  const posture = {
    lean: 0,
    bend: 0,
    /** `speed` in tiles a second, `turned` how much he has turned in these dt seconds. */
    update(dt, speed, turned) {
      if (!dt) return;
      const to = { lean: MOST * Math.tanh((speed * turned) / dt / 16), bend: 0.24 * clamp((speed - was) / dt / BRAKE, 1) };
      was = speed;
      for (const name of ['lean', 'bend']) {
        spring[name] += ((to[name] - posture[name]) * STIFF - 2 * DAMP * spring[name]) * STIFF * dt;
        posture[name] = clamp(posture[name] + spring[name] * dt, MOST);
      }
    },
  };
  return posture;
}
