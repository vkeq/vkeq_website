// The joystick for fingers. It has no place of its own: it comes under the thumb, anywhere in the lower left part of the picture,
// and goes away with it. camera.js decides which finger it gets, the main loop reads it.
// read() returns { x, y, mag } in screen space: x right, y down, mag 0..1 (0 when idle or inside the dead zone).
// A quick flick outwards is told with flick(x, y): the hero rolls that way.
const DEAD = 0.18;
const TAP = 10; // pixels a finger may move and still be a tap
const QUICK = 350; // milliseconds: who leaves sooner has tapped the floor, later it was a thumb at rest
const LEASH = 1.6; // how far the thumb can go, in radii, before the joystick comes along

// A thumb that begins to run goes 40 to 70 pixels in 180 to 400 milliseconds: never faster than 730 pixels a second. A flick goes 55 to
// 110 pixels in 50 to 110 milliseconds, faster than 900.
const FAST = 800;
const SLOW = 250; // pixels a second: under this it is at rest
const FRESH = 130; // milliseconds since it was at rest, at most
const WINDOW = 30; // milliseconds over which its speed is measured: at least two moves of a 60 Hz screen

/**
 * Tells a flick of the thumb from a push. Give it every place of the thumb (pixels, milliseconds), the middle of the joystick and its radius:
 * it answers [x, y], where the flick goes, once for each movement and in the moment the thumb is past the edge.
 */
export function createFlick() {
  let seen = [];
  let rest = null; // where this movement began
  let told = false;
  return (x, y, t, [cx, cy], radius) => {
    seen = seen.filter((p, i) => i === seen.length - 1 || t - seen[i + 1].t < WINDOW); // the first one is at least so old
    const from = seen[0];
    const last = seen.at(-1);
    seen.push({ x, y, t });
    rest ??= seen[0];
    if (!from || t <= from.t) return null;
    const speed = (Math.hypot(x - from.x, y - from.y) / (t - from.t)) * 1000;
    if (speed < SLOW) {
      [rest, told] = [seen.at(-1), false];
      return null;
    }
    const [dx, dy] = [x - last.x, y - last.y];
    if (dx * (last.x - rest.x) + dy * (last.y - rest.y) < 0.5 * Math.hypot(dx, dy) * Math.hypot(last.x - rest.x, last.y - rest.y)) rest = last; // it has turned
    const [mx, my] = [x - rest.x, y - rest.y];
    const [ox, oy] = [x - cx, y - cy];
    const [far, off] = [Math.hypot(mx, my) || 1, Math.hypot(ox, oy) || 1];
    const outwards = (mx * ox + my * oy) / far / off > 0.8;
    const across = ((rest.x - cx) * mx + (rest.y - cy) * my) / far < -0.4 * radius; // from one side to the other: he turns back
    if (told || speed < FAST || t - rest.t > FRESH || off < radius || !outwards || across) return null;
    told = true;
    return [mx / far, my / far];
  };
}

/** Is this point of a w x h screen for the left thumb? */
export const forThumb = (x, y, w, h) => (h > w ? x < w * 0.55 && y > h * 0.56 : x < w * 0.42 && y > h * 0.3);

/** `el`: what one sees of it. `pad`: where the fingers are. */
export function createJoystick(el, pad, { onStart, tap, flick }) {
  const knob = el.querySelector('.stick-knob');
  const out = { x: 0, y: 0, mag: 0 };
  let id = null;
  let from = null; // where and when the finger came down
  let centre = [0, 0];
  let radius = 1;
  let moved = false;
  let feel = null; // tells a flick

  function show() {
    el.style.transform = `translate(${Math.round(centre[0] - el.offsetLeft - el.offsetWidth / 2)}px, ${Math.round(centre[1] - el.offsetTop - el.offsetHeight / 2)}px)`;
  }
  function follow(x, y) {
    let [dx, dy] = [x - centre[0], y - centre[1]];
    const d = Math.hypot(dx, dy) || 1;
    [dx, dy] = [dx / d, dy / d];
    if (d > radius * LEASH) {
      centre = [x - dx * radius * LEASH, y - dy * radius * LEASH]; // to turn back is as quick as at the start
      show();
    }
    moved ||= d > TAP;
    const m = Math.min(1, d / radius);
    knob.style.transform = `translate(${Math.round(dx * m * radius)}px, ${Math.round(dy * m * radius)}px)`;
    out.mag = Math.max(0, (m - DEAD) / (1 - DEAD));
    [out.x, out.y] = out.mag ? [dx, dy] : [0, 0];
  }
  function release() {
    if (id === null) return;
    id = null;
    out.x = out.y = out.mag = 0;
    const there = el.style.transform;
    el.style.transform = knob.style.transform = '';
    el.classList.remove('active');
    el.animate?.([{ transform: there, opacity: 0.8 }, { transform: there, opacity: 0 }], 140); // it fades where it was, then the mark is back
  }

  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const way = feel(e.clientX, e.clientY, e.timeStamp, centre, radius);
    follow(e.clientX, e.clientY);
    if (way) flick(...way);
  });
  pad.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return;
    const quick = !moved && e.timeStamp - from.t < QUICK;
    release();
    if (quick) tap(e.clientX, e.clientY);
  });
  for (const name of ['pointercancel', 'lostpointercapture']) pad.addEventListener(name, (e) => e.pointerId === id && release());
  window.addEventListener('blur', release);

  return {
    read: () => out,
    reset: release,
    /** A finger comes down. Returns true when it walks from now on. */
    take(e) {
      if (id !== null || !forThumb(e.clientX, e.clientY, window.innerWidth, window.innerHeight)) return false;
      id = e.pointerId;
      from = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      centre = [from.x, from.y];
      moved = false;
      el.classList.add('active');
      radius = el.offsetWidth * 0.4;
      feel = createFlick();
      feel(from.x, from.y, from.t, centre, radius);
      show();
      onStart();
      return true;
    },
    /** Gives the finger back, if it has not moved yet: a second one has come down and the two are a pinch. */
    yield() {
      if (id === null || moved) return null;
      const finger = { id, x: from.x, y: from.y };
      release();
      return finger;
    },
  };
}
