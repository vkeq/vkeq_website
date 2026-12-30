// The camera: low and close to the hero, the visitor turns it with a finger, the mouse or Q and R.
// The first half is plain maths (scripts/check.mjs tests it), the second half listens to fingers and wheel.

export const PITCH = [0.3, 1.05]; // 17 to 60 degrees above the ground
export const ZOOM = [0.7, 1.4];
const START = { pitch: 0.36, zoom: 1 };
// The best side of each room, from its door and from its middle: the view turns there by itself the first time the hero
// walks in. In the hall he starts: straight on the carpet, a bit from the side where the screen is wide.
export const BEST = { treasury: 0, bio: 0.5, social: -0.5, shrine: -1.3, trophies: Math.PI, forge: 0.45, observatory: -1.3, sinking: 1.45, anvil: -0.2 }; // sinking: the wall in the west of the treasury
const RIDE = 0.8; // seconds that turn takes
const REST = 0.25; // and how long nobody has moved the hero before it begins
// The first screen: low and close, the hero looks at the visitor. On wide screens he stands left of the words.
export const TITLE = {
  wide: { yaw: 1.15, pitch: 0.12, zoom: 0.4, ahead: 0, aside: 1.2, high: 0.9 },
  tall: { yaw: 1.15, pitch: 0.14, zoom: 0.48, ahead: 0, aside: 0, high: 0.66 },
};
const DISTANCE = 10.1;
const AHEAD = 2; // it looks a bit past the hero, who stays in the lower part of the picture
const TAP = 10; // pixels a finger may move and still be a tap
const TOGETHER = 180; // milliseconds between the two fingers of a pinch

const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));

/** What the visitor calls right and down, in the world. yaw 0 looks north, and grows as the camera goes east. */
export const heading = (right, down, yaw) => ({ x: right * Math.cos(yaw) + down * Math.sin(yaw), z: down * Math.cos(yaw) - right * Math.sin(yaw) });

/** Where the camera is and where it looks, for a hero at (x, z). `far` pulls it back on narrow screens. */
export function place({ yaw, pitch, zoom, ahead = AHEAD, aside = 0, high = 0.5 }, x, z, far = 1) {
  const f = heading(0, -1, yaw);
  const to = heading(aside, -ahead, yaw);
  const d = DISTANCE * far * zoom;
  const flat = d * Math.cos(pitch);
  const target = { x: x + to.x, y: high, z: z + to.z };
  return { eye: { x: target.x - f.x * flat, y: target.y + d * Math.sin(pitch), z: target.z - f.z * flat }, target, distance: d };
}

/** The way from the first screen (k = 0) to the game (k = 1). */
export function enter(title, view, k) {
  const game = { ahead: AHEAD, aside: 0, high: 0.5, ...view };
  return Object.fromEntries(Object.keys(title).map((name) => [name, title[name] + (game[name] - title[name]) * k]));
}

/** Turns the view. Nothing here can leave the limits or grow without end. */
export function turn(view, yaw, pitch) {
  view.yaw = Math.atan2(Math.sin(view.yaw + yaw), Math.cos(view.yaw + yaw));
  view.pitch = clamp(view.pitch + pitch, PITCH);
}

/**
 * The turn towards the best side of a room, once for each room. Up is where the camera looks: while somebody walks the hero
 * by hand it waits, or he would go in a curve.
 */
export function createRide() {
  const seen = new Set();
  const ease = (s) => ((s = clamp(s / RIDE, [0, 1])), s * s * (3 - 2 * s));
  let to = null; // the yaw it wants, null when there is nothing to do
  let by = 0;
  let t = 0; // seconds, it waits until zero
  const wait = () => (t = -REST);
  return {
    begin(room) {
      to = seen.has(room) ? null : (BEST[room] ?? null);
      seen.add(room);
      wait();
    },
    end: () => (to = null),
    /** How much to turn in this frame. `hands`: the hero is walked by hand. `still`: no movement, the view is there at once. */
    step(dt, yaw, hands, still) {
      if (hands && t > 0) to = null;
      if (hands) wait();
      if (hands || to === null) return 0;
      const was = ease(t);
      if (!was) by = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw));
      t = still ? RIDE : t + dt;
      if (t >= RIDE) to = null;
      return by * (ease(t) - was);
    },
  };
}

/** Speed left after dt seconds of gliding. */
export const glide = (speed, dt) => (Math.abs(speed) < 0.03 ? 0 : speed * Math.exp(-dt / 0.26));

/** Moves a point so that it falls on whole pixels, as the camera sees them: the ground does not swim while you walk. */
export function snap(x, z, view, pixel) {
  const r = heading(1, 0, view.yaw);
  const f = heading(0, 1, view.yaw);
  const deep = pixel / Math.sin(view.pitch);
  const a = Math.round((x * r.x + z * r.z) / pixel) * pixel;
  const b = Math.round((x * f.x + z * f.z) / deep) * deep;
  return { x: r.x * a + f.x * b, z: r.z * a + f.z * b };
}

/**
 * Fingers and mouse on the canvas: one turns, two zoom, a quick touch is a tap, and the left thumb walks (`stick`, joystick.js).
 * `busy()` true = leave everything alone (a panel is open, the game has not started).
 */
export function createCamera(el, { busy, tap, stick }) {
  const view = { yaw: innerWidth > innerHeight ? -0.12 : 0, ...START };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fingers = new Map();
  let landed = -1e9; // when the last finger came down
  const speed = { yaw: 0, pitch: 0 };
  const ride = createRide();
  let left = view.yaw; // where the last frame left it
  let moves = []; // last tenth of a second, to know how fast the finger was when it left
  // a full turn is about two widths of a phone, or 1400 pixels of mouse
  const perPixel = () => Math.PI / Math.min(innerWidth, innerHeight * 1.2, 700);

  el.addEventListener('pointerdown', (e) => {
    if (busy() || e.button > 0) return;
    el.setPointerCapture?.(e.pointerId);
    const pinch = e.timeStamp - landed < TOGETHER;
    landed = e.timeStamp;
    const thumb = pinch && stick.yield();
    if (thumb) fingers.set(thumb.id, { x: thumb.x, y: thumb.y, x0: thumb.x, y0: thumb.y });
    else if (e.pointerType !== 'mouse' && !(pinch && fingers.size) && stick.take(e)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, turning: fingers.size > 0 });
    if (fingers.size > 1) for (const f of fingers.values()) f.turning = true; // two fingers are never a tap
    speed.yaw = speed.pitch = 0; // touching stops the glide
    moves = [];
  });
  el.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || busy()) return;
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
    if (!f.turning) {
      if (Math.hypot(e.clientX - f.x0, e.clientY - f.y0) < (e.pointerType === 'mouse' ? 5 : TAP)) return;
      f.turning = true;
      document.body.classList.add('turning');
    }
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      const before = Math.hypot(a.x - b.x, a.y - b.y);
      const other = f === a ? b : a;
      view.zoom = clamp((view.zoom * before) / Math.max(1, Math.hypot(e.clientX - other.x, e.clientY - other.y)), ZOOM);
    }
    f.x = e.clientX;
    f.y = e.clientY;
    const k = perPixel() / fingers.size; // with two fingers each one gives half of the turn
    const [yaw, pitch] = [-dx * k, dy * k * 0.7];
    turn(view, yaw, pitch);
    moves.push({ t: e.timeStamp, yaw, pitch });
    moves = moves.filter((m) => e.timeStamp - m.t < 100);
  });
  const release = (e, cancelled) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (fingers.size) return (moves = []);
    document.body.classList.remove('turning');
    if (!f.turning) return cancelled || busy() || tap(e.clientX, e.clientY);
    moves = moves.filter((m) => e.timeStamp - m.t < 100);
    if (cancelled || still.matches || moves.length < 2) return;
    const seconds = Math.max(0.03, (e.timeStamp - moves[0].t) / 1000);
    for (const axis of ['yaw', 'pitch']) speed[axis] = clamp(moves.reduce((s, m) => s + m[axis], 0) / seconds, [-7, 7]);
  };
  el.addEventListener('pointerup', (e) => release(e, false));
  for (const name of ['pointercancel', 'lostpointercapture']) el.addEventListener(name, (e) => release(e, true));
  // a notch of a wheel (100 pixels, or 3 lines) is one step, the many small moves of a trackpad add up to it
  el.addEventListener('wheel', (e) => busy() || (view.zoom = clamp(view.zoom + clamp(e.deltaY * (e.deltaMode ? 33 : 1) * 0.0008, [-0.08, 0.08]), ZOOM)), { passive: true });
  const drop = () => {
    fingers.clear();
    document.body.classList.remove('turning');
    speed.yaw = speed.pitch = 0;
  };
  addEventListener('blur', drop);

  return {
    view,
    drop,
    /** The hero walks into a room: the first time the view turns by itself to the best side of it, unless somebody touches it. */
    show: ride.begin,
    /** Call every frame. `keys`: -1, 0 or 1, the keys that turn. `hands`: somebody walks the hero with the stick or the keys. */
    update(dt, keys = 0, hands = false) {
      const touched = view.yaw !== left;
      if (keys) speed.yaw += (keys * 2.1 - speed.yaw) * (still.matches ? 1 : 1 - Math.exp(-dt * 12));
      else if (still.matches) speed.yaw = speed.pitch = 0;
      else if (!fingers.size) {
        speed.yaw = glide(speed.yaw, dt);
        speed.pitch = glide(speed.pitch, dt);
      }
      if (!fingers.size || keys) turn(view, speed.yaw * dt, speed.pitch * dt);
      if (touched || fingers.size || speed.yaw) ride.end();
      else if (!busy()) turn(view, ride.step(dt, view.yaw, hands, still.matches), 0);
      left = view.yaw;
    },
  };
}
