// The sounds of the game: real recordings for all that happens, and quiet music that is played here, note by note.
// - EVENTS: what each event is made of. A new sound is one more line in it
// - PLACES, AIR, NOW_AND_THEN: what sounds all the time, by place and by room. ECHO: how each room answers
// - the recordings come in packs: one for the hero and the interface, one for each room, one for the quests (scripts/sounds.mjs makes them)
// The title screen is silent until somebody presses start, but the sounds of the hero are loaded there; the others after the first touch. What has not arrived yet is not heard: a late sound is worse than none.

import { store } from './store.js';
import { bytesOf } from './files.js';

// ---------------- what is heard ----------------
// The parts of an event: [takes, how loud, { wait, speed, echo, pan }]. How loud: the loudest fifth of a second, in dB, for who is next to it.
// wait: seconds. speed: 2 is one octave higher. echo: how much of it the room gives back, 0 for the interface, which is in no room.
const DRY = { echo: 0 };
export const EVENTS = {
  // the interface: wood, paper and stone
  ui: [['wood', -25, DRY]],
  near: [['wood', -34, { ...DRY, speed: 1.2 }]],
  close: [['shut', -24, DRY]],
  tick: [['key', -30, DRY]],
  right: [['block', -22, DRY], ['block', -22, { ...DRY, wait: 0.13, speed: 1.5 }], ['paper', -29, { ...DRY, wait: 0.1 }]],
  wrong: [['block', -25, { ...DRY, speed: 0.75 }], ['paper', -29, { ...DRY, wait: 0.08 }]],

  'step-stone': [['step-stone', -22]],
  'step-wood': [['step-wood', -22]],
  'step-rug': [['step-rug', -25]],
  'step-gold': [['step-gold', -22]],
  'step-crystal': [['step-crystal', -23]],
  'step-grass': [['step-grass', -23]],

  // the katana, and what it breaks
  slash: [['swing', -15], ['ring', -31, { wait: 0.04, echo: 1.2 }]],
  clank: [['clank', -18]],
  'smash-barrel': [['barrel', -12.5], ['bits-wood', -18, { wait: 0.22, pan: -0.35 }], ['bits-wood', -21, { wait: 0.41, pan: 0.4 }]],
  'smash-crate': [['crate', -13.5], ['bits-wood', -20, { wait: 0.2, pan: 0.35 }], ['bits-wood', -23, { wait: 0.38, pan: -0.4 }]],
  'smash-vase': [['vase', -15], ['bits-clay', -21, { wait: 0.18, pan: -0.3 }]],
  'smash-urn': [['urn', -16], ['bits-clay', -22, { wait: 0.24, pan: 0.3 }]],
  coin: [['coin', -18, { speed: 0.72, echo: 0.9 }]],
  crack: [['crack', -17], ['rubble', -23, { wait: 0.18 }]],
  collapse: [['crack', -17], ['fall', -13], ['rubble', -22, { wait: 1.7, pan: 0.3 }], ['chimes', -24, { wait: 1.1, echo: 1.5 }]],
  grass: [['mow', -19]],
  cane: [['block', -19, { speed: 1.35 }], ['leaves', -24, { wait: 0.25 }], ['bits-wood', -23, { wait: 0.95, speed: 1.25 }]], // cut, the leaves, the ground
  regrow: [['regrow', -31]],
  snuff: [['steam', -21]],
  kindle: [['light', -20]],

  // the objects
  board: [['paper', -21]],
  book: [['book', -21], ['page', -25, { wait: 0.45 }]],
  shelf: [['shelf', -20], ['page', -25, { wait: 0.5 }]],
  // the lid lifts at 0.42 seconds and the coins come after, under the panel that has opened
  chest: [['lock', -18, { echo: 0.7 }], ['lid', -21, { wait: 0.42 }], ['pour', -17.5, { wait: 1.15, echo: 0.9 }]],
  gold: [['handful', -19], ['bar', -25, { wait: 0.1 }]],
  pile: [['pile', -22, { speed: 0.85 }]],
  pc: [['typing', -23]],
  wake: [['wake', -22]],
  barrel: [['cask', -19], ['slosh', -24, { wait: 0.3 }]],
  crate: [['creak', -23], ['thud', -20, { wait: 0.32 }]],
  crystal: [['glass', -21], ['glass', -26, { wait: 0.12, speed: 1.5 }], ['bowl', -28]],
  portal: [['swell', -19], ['gong', -23, { wait: 0.6 }]],
  sword: [['draw', -18], ['chime', -26, { wait: 0.35, echo: 1.5 }], ['chime', -28, { wait: 0.6, speed: 1.5, echo: 1.5 }]],
  'sword-back': [['sheathe', -19], ['chime', -27, { wait: 0.45, speed: 0.75, echo: 1.5 }]],
  verse: [['page', -23], ['chime', -28, { wait: 0.3, speed: 0.75, echo: 1.5 }]],

  // the creatures
  squeak: [['squeak', -26]],
  flap: [['flap', -26]],
  plop: [['plop', -30]],
  split: [['split', -21]],
  join: [['join', -26]],

  // the quests
  seal: [['charm', -19, { echo: 1.2 }], ['coin', -30, { speed: 1.5 }]],
  'seal-near': [['far', -31, { echo: 1.6 }]],
  trophy: [['honour', -19, { echo: 1.2 }]],
  unveil: [['velvet', -20]],
  statue: [['turned', -17]],
  screen: [['tube', -20]],
  sink: [['sunk', -16], ['rubble', -25, { wait: 1.9, pan: -0.3 }]],
  'round-door': [['wheel', -15], ['rubble', -25, { wait: 2.6, pan: 0.3 }]],
  anvil: [['anvil', -15, { echo: 1.1 }]],
  quench: [['quench', -17]],
  bellows: [['bellows', -23]],
  telescope: [['brass', -23]],
  caw: [['caw', -21, { echo: 1.2 }]],
  wings: [['beats', -22]],
  'gold-hop': [['blob', -25]],
  'gold-burst': [['burst', -16.5]],
  shadow: [['breath', -23, { echo: 1.5 }]],
  whirl: [['turn', -14], ['ring', -30, { wait: 0.12, echo: 1.2 }]],
  raise: [['swing', -24], ['ring', -19, { wait: 0.08, echo: 1.3 }]], // a katana held up: not `sword`, whose takes only who finds the garden has

  // how the hero moves, and what he brushes against
  roll: [['roll', -19.5]],
  skid: [['skid', -23]],
  cloth: [['cloth', -29]],
  chain: [['chain', -31]],
  wobble: [['wobble', -28]],
  scrape: [['scrape', -26]],
  scatter: [['scatter', -25]],
  sheet: [['paper', -29]],
  splinter: [['glass', -26, { speed: 1.5 }]],

  // the hero comes into a room
  'room-entrance': [['bell', -22, { echo: 1.5 }]],
  'room-bio': [['harp', -23, { echo: 1.2 }]],
  'room-treasury': [['chimes', -24, { echo: 1.2 }], ['handful', -28, { wait: 0.25 }]],
  'room-social': [['glass', -25], ['glass', -26, { wait: 0.14, speed: 1.5 }], ['glass', -27, { wait: 0.3, speed: 1.335 }], ['bowl', -29]],
  'room-shrine': [['chime', -25, { echo: 1.5 }], ['chime', -27, { wait: 0.4, echo: 1.5 }], ['leaves', -28, { wait: 0.1 }]],
  'room-trophies': [['bronze', -25, { echo: 1.4 }]],
  'room-forge': [['bellows', -24], ['anvil', -31, { wait: 0.6, echo: 1.6 }], ['anvil', -33, { wait: 1.25, echo: 1.6 }]],
  'room-observatory': [['vault', -25, { echo: 1.3 }], ['deep', -30, { wait: 1.6, echo: 1.6 }]],
};
// What sounds all the time in one place: [how loud next to it, how many tiles away it is still heard, room, place]. The torches are everywhere.
export const PLACES = {
  torch: [-30, 6],
  hearth: [-22, 8, 'bio', { x: 6.5, z: 15 }],
  fan: [-34, 4, 'bio', { x: 4, z: 22.5 }],
  hum: [-24, 9, 'social', { x: 33.5, z: 14.9 }],
  whirl: [-28, 8, 'social', { x: 33.5, z: 14.9 }],
  brook: [-26, 7, 'shrine', { x: 33, z: 10 }],
  furnace: [-25, 14, 'forge', { x: 5.5, z: 2.8 }],
};
// The air of each room, all around the hero: [loop, how loud].
export const AIR = { entrance: ['air', -39], bio: ['air', -46], treasury: ['air', -42], social: ['air', -44], shrine: ['night', -34], trophies: ['air', -46], forge: ['air', -44], observatory: ['shaft', -35] };
// Something near the hero, now and then: [takes, how loud, after so many seconds at least, and at most].
export const NOW_AND_THEN = { entrance: ['drip', -28, 2, 7], treasury: ['settle', -32, 5, 12], shrine: ['leaves', -32, 5, 12], forge: ['cooling', -34, 4, 11], observatory: ['deep', -29, 3, 9] };
// How each room answers: [seconds until it is silent, highest frequency, how much]. The hall is the small stone room that was chosen by ear.
export const ECHO = { entrance: [0.75, 7000, 0.34], bio: [0.45, 4500, 0.28], treasury: [0.95, 9000, 0.34], social: [1.3, 8000, 0.36], shrine: [0.3, 5000, 0.18], trophies: [1.1, 7500, 0.34], forge: [0.6, 6000, 0.3], observatory: [1.8, 8000, 0.4] };
const CRYSTALS = [0.667, 0.749, 0.891, 1, 1.122, 1.335]; // G, A, C, D, E, G: one note for each altar
const TOGETHER = 4; // more of the same sound at once is only noise
const HEARD = 10; // tiles: what is farther makes no sound
const LEAD = 0.1; // seconds that a loop has more on each side, for the silence that some browsers add

const prefs = { music: true, sfx: true };
try {
  Object.assign(prefs, JSON.parse(store.get('vkeq-audio')));
} catch {}
const savePrefs = () => store.set('vkeq-audio', JSON.stringify(prefs));

let ctx = null;
let out, musicBus, reverb; // everything, the music, the cave where it plays
let sfxBus, send; // the effects, and what of them the room gives back
const amp = (db) => 10 ** (db / 20);
const clamp = (v) => Math.min(1, Math.max(-1, v));
function gain(value, to) {
  const g = ctx.createGain();
  g.gain.value = value;
  g.connect(to);
  return g;
}
function lowpass(frequency, to) {
  const f = ctx.createBiquadFilter();
  f.frequency.value = frequency;
  f.connect(to);
  return f;
}

/** Call it at a touch: the browser lets sounds begin only then. What it returns is ready when they can be heard. */
export function wakeAudio() {
  prepareAudio();
  return ctx && ctx.state !== 'running' && ctx.resume(); // an iPhone also says "interrupted", after a call
}

/** The same, and from the first time on there are the music and the sounds of the place. Call it at every touch in the game. */
export function initAudio() {
  const on = wakeAudio();
  if (ctx && !here) {
    document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
    enter('entrance');
    startMusic();
  }
  return on;
}

/** All that can be done before the first touch: the stroke that opens the game must be heard at once. */
export function prepareAudio() {
  if (ctx) return;
  try {
    ctx = new AudioContext();
  } catch {
    return;
  }

  // Many sounds at once: only their highest points are rounded (over half of the range), nothing else changes.
  const soft = ctx.createWaveShaper();
  soft.oversample = '2x'; // the points between two samples too
  soft.curve = Float32Array.from({ length: 8001 }, (_, i) => {
    const v = i / 1000 - 4;
    const over = Math.abs(v) - 0.5;
    return over < 0 ? v : Math.sign(v) * (0.5 + 0.28 * Math.tanh(over / 0.28));
  });
  soft.connect(ctx.destination);
  out = gain(1 / 4, soft); // the curve goes from -4 to 4

  const music = gain(MUSIC, out);
  musicBus = gain(prefs.music ? 0.55 : 0, music);
  const long = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
  for (const side of [0, 1]) long.getChannelData(side).forEach((_, i, d) => (d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.6));
  reverb = ctx.createConvolver();
  reverb.buffer = long;
  reverb.connect(lowpass(3200, gain(0.6 / 0.55, musicBus))); // stone absorbs the highs. The button silences the echo too

  sfxBus = gain(prefs.sfx ? 1 : 0, out);
  send = ctx.createGain();
  gateOf('entrance');
  load();
}

export const audioPrefs = () => ({ ...prefs });
export function toggleMusic() {
  prefs.music = !prefs.music;
  savePrefs();
  if (ctx) musicBus.gain.setTargetAtTime(prefs.music ? 0.55 : 0, ctx.currentTime, 0.4);
  return prefs.music;
}
export function toggleSfx() {
  prefs.sfx = !prefs.sfx;
  savePrefs();
  if (ctx) {
    sfxBus.gain.setTargetAtTime(prefs.sfx ? 1 : 0, ctx.currentTime, 0.05);
    load();
  }
  return prefs.sfx;
}

// ---------------- the recordings ----------------
export const PACKS = ['hero', 'entrance', 'bio', 'treasury', 'social', 'trophies', 'quests'];
export const SECRET = ['shrine', 'forge', 'observatory']; // rooms that many never find: their packs wait for who does
const missing = new Set(PACKS);
const secret = new Set(SECRET);
const shelf = {}; // name: { takes: [{ sound, start, db, loop }], last, until }
let loading = false;
const bytes = (pack) => bytesOf(`sounds/${pack}.bin`, window.__sounds?.[pack]);
let hero; // what the hero needs, if somebody has asked for it already

/** The first recordings, as soon as nothing else is on the line: the stroke that opens the game must be heard, also by who presses start at once. */
export const askSounds = () => prefs.sfx && (hero = bytes('hero')).catch(() => (hero = null));

/** The takes inside a pack: the length of the index, the index, then one MP3 after the other. */
export function takesOf(pack) {
  const size = new DataView(pack.buffer, pack.byteOffset).getUint32(0, true);
  let from = 4 + size;
  return Object.entries(JSON.parse(new TextDecoder().decode(pack.subarray(4, from)))).flatMap(([name, takes]) =>
    takes.map(([length, db, loop]) => ({ name, db, loop, mp3: pack.slice(from, (from += length)).buffer })),
  );
}

/** What the hero needs, then the room where the hero is, then the others, one at a time. One that got lost is asked for again in the next room. */
async function load() {
  if (loading || !prefs.sfx) return;
  loading = true;
  const lost = [];
  while (here ? missing.size : missing.has('hero')) {
    const pack = ['hero', here, ...missing].find((name) => missing.has(name));
    missing.delete(pack);
    try {
      const takes = takesOf(await ((pack === 'hero' && hero) || bytes(pack)));
      const sounds = await Promise.all(takes.map(({ mp3 }) => ctx.decodeAudioData(mp3)));
      takes.forEach(({ name, db, loop }, i) => {
        // an MP3 begins with a silence, not the same in every browser
        const start = loop ? LEAD : sounds[i].getChannelData(0).findIndex((v) => Math.abs(v) > 0.003) / sounds[i].sampleRate;
        (shelf[name] ??= { takes: [], last: -1, until: [] }).takes.push({ sound: sounds[i], start, db, loop });
      });
    } catch {
      lost.push(pack);
    }
    hero = null; // a third of a megabyte that nobody needs any more; and if it got lost, it is asked for again
  }
  lost.forEach((pack) => missing.add(pack));
  loading = false;
}

/** Somebody will be in this room soon: the way into a secret one is open. */
export function expect(room) {
  if (secret.delete(room)) missing.add(room);
  if (ctx) load();
}

// ---------------- the player ----------------
const ear = { x: 0, z: 0, yaw: 0 }; // where the hero is and how the camera is turned

/** How far something is, and on which side of the picture: -1 left, 1 right. Without a place it is right here. */
export function heard(at, { x, z, yaw } = ear) {
  const [dx, dz] = at ? [at.x - x, at.z - z] : [0, 0];
  const far = Math.hypot(dx, dz);
  return { far, pan: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (far + 1.5) };
}

/** One of n takes, never the same twice in a row. */
export const pick = (n, last, random = Math.random) => (n < 2 ? 0 : (last + 1 + Math.floor(random() * (n - 1))) % n);

function play(name, level, at, { wait = 0, speed = 1, echo = 0.8, pan = 0, take } = {}) {
  const found = shelf[name];
  if (!found || !here || !prefs.sfx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const place = heard(at);
  found.until = found.until.filter((end) => end > now);
  if (found.until.length >= TOGETHER || place.far > HEARD) return;
  found.last = take ?? pick(found.takes.length, found.last);
  const { sound, start, db } = found.takes[found.last];
  const source = ctx.createBufferSource();
  source.buffer = sound;
  source.playbackRate.value = speed * 2 ** ((Math.random() - 0.5) / 20); // up to 30 cents higher or lower
  const loud = amp(level - db + Math.random() * 2 - 1) * Math.SQRT2; // the root: a sound in the middle is shared between two sides
  const near = Math.min(1, 2 / place.far);
  const side = ctx.createStereoPanner();
  side.pan.value = clamp(place.pan + pan);
  side.connect(gain(loud * near, sfxBus));
  if (echo) side.connect(gain(loud * Math.sqrt(near) * echo, send)); // far away the room is heard more than the thing
  source.connect(near < 1 ? lowpass(18000 * near ** 0.9, side) : side);
  source.start(now + wait, start);
  found.until.push(now + wait + sound.duration / speed);
}

/** Plays an event. `at`: where, { x, z }. tune: how much higher all of it. take: this one, not any of them. */
const run = (name, at, { tune = 1, pan = 0, take } = {}) =>
  ctx && EVENTS[name]?.forEach(([takes, level, more = {}]) => play(takes, level, at, { ...more, speed: (more.speed ?? 1) * tune, pan: (more.pan ?? 0) + pan, take }));

let foot = 1;
/** Every sound takes the place where it happens as its last argument, { x, z }. Without it, it is where the hero is. */
export const sfx = {
  ...Object.fromEntries(Object.keys(EVENTS).map((name) => [name, (at) => run(name, at)])),
  room: (id) => run('room-' + id),
  step(surface, at) {
    foot = -foot; // the left one is not the right one
    run('step-' + surface, at, { pan: foot * 0.12, tune: 1 + foot * 0.02 });
  },
  smash: (kind, at) => run('smash-' + kind, at),
  crystal: (i = 0, at) => run('crystal', at, { tune: CRYSTALS[i % CRYSTALS.length] }),
  anvil: (i, at) => run('anvil', at, { tune: i ? 1.12 ** (i - 1) : 0.6, take: Math.max(0, i - 1) }), // three good blows, each one brighter; 0 is a dull one
  // higher and higher when they come one after the other
  coin: (i = 0, at) => run('coin', at, { tune: 1.07 ** Math.min(i, 12) }),
  pile: (i = 0, at) => run('pile', at, { tune: 1.05 ** Math.min(i, 12) }),
  sword: (back, at) => run(back ? 'sword-back' : 'sword', at),
};

// ---------------- the rooms ----------------
let here = null; // the room the hero is in
const gates = {}; // what goes into the echo of each room

/** The echo of a room: nine walls near by, then a tail in which the highs die first. */
function impulse(seconds, high) {
  const rate = ctx.sampleRate;
  const echo = ctx.createBuffer(2, (seconds * 1.15 + 0.012) * rate, rate);
  const [a, b] = [high, high * 0.35].map((f) => 1 - Math.exp((-2 * Math.PI * f) / rate));
  let energy = 0;
  for (const side of [0, 1]) {
    const d = echo.getChannelData(side);
    let [w, x, y, z] = [0, 0, 0, 0]; // two filters, twice each: x under `high`, z under a third of it
    for (let i = 0; i < d.length; i++) {
      w += a * (Math.random() * 3.46 - 1.73 - w);
      x += a * (w - x);
      y += b * (x - y);
      z += b * (y - z);
      const t = i / rate;
      d[i] = 0.05 * Math.min(1, Math.max(0, (t - 0.012) / 0.02)) * (1.5 * z * 10 ** ((-3 * t) / seconds) + (x - z) * 10 ** ((-3 * t) / (seconds * 0.55)));
    }
    for (let k = 0; k < 9; k++) d[Math.floor((0.006 + 0.028 * Math.random() + 0.004 * k) * rate)] += 0.55 * 0.8 ** k * (Math.random() > 0.4 ? 1 : -1);
    for (const v of d) energy += v * v;
  }
  for (const side of [0, 1]) echo.getChannelData(side).forEach((v, i, d) => (d[i] = v / Math.sqrt(energy)));
  return echo;
}

function gateOf(room) {
  if (!gates[room]) {
    const [seconds, high, wet] = ECHO[room];
    const echo = ctx.createConvolver();
    echo.normalize = false; // impulse() has done it
    echo.buffer = impulse(seconds, high);
    echo.connect(gain(wet, sfxBus));
    gates[room] = gain(0, echo);
  }
  return gates[room];
}

function enter(room) {
  here = room;
  send.connect(gateOf(room));
  for (const id in gates) gates[id].gain.setTargetAtTime(id === room ? 1 : 0, ctx.currentTime, 0.3);
  setTimeout(() => {
    send.disconnect(); // an echo that has faded away costs as much as one that is heard
    send.connect(gates[here]);
  }, 3000);
  expect(room);
}

const loops = {};
/** How loud a loop is, where it comes from and how wide it is. It runs only while it is heard. */
function setLoop(name, loud, pan, width, seconds) {
  const now = ctx.currentTime;
  if (!loops[name]) {
    if (!loud || !shelf[name]) return;
    const { sound, start, db, loop } = shelf[name].takes[0];
    const level = gain(0, sfxBus);
    level.connect(gain(0.25, send));
    // the same loop twice, half a turn apart: two sides that are not the same can be wide
    const twins = [start, start + loop / 2].map((from) => {
      const source = ctx.createBufferSource();
      Object.assign(source, { buffer: sound, loop: true, loopStart: start, loopEnd: start + loop });
      const side = ctx.createStereoPanner();
      source.connect(side).connect(level);
      source.start(0, from);
      return { source, side };
    });
    loops[name] = { level, twins, db };
  }
  const { level, twins, db } = loops[name];
  level.gain.setTargetAtTime(loud * amp(-db), now, seconds);
  twins.forEach(({ side }, i) => side.pan.setTargetAtTime(clamp(pan + (i ? width : -width)), now, 0.1));
  if (loud) return;
  for (const { source } of twins) source.stop(now + 8 * seconds); // by then it has faded away
  delete loops[name];
}

let look = 0; // when to look around again
let soon = 0; // when something happens near the hero
/** Call it at every frame: where the hero is, how the camera is turned, the room, the torches ({ pos, lit }: the ones that are out are not heard). */
export function ambient({ x, z }, yaw, room, torches) {
  if (!ctx) return;
  Object.assign(ear, { x, z, yaw });
  const now = ctx.currentTime;
  if (now < look) return; // ten times a second is enough
  look = now + 0.1;
  if (room !== here) enter(room);
  for (const [name, [level, reach, home, place]] of Object.entries(PLACES)) {
    // all the torches are one loop, which comes from the middle of those near by
    let [power, side, most] = [0, 0, 0];
    for (const at of place ? (home === room ? [place] : []) : torches.filter((t) => t.lit).map((t) => t.pos)) {
      const { far, pan } = heard(at);
      const near = Math.max(0, 1 - far / reach) ** 2;
      power += near * near;
      side += near * near * pan;
      most = Math.max(most, near);
    }
    setLoop(name, amp(level) * Math.sqrt(power), power && side / power, 0.15 + 0.6 * most, 0.2);
  }
  const [air, level] = AIR[room];
  for (const [other] of Object.values(AIR)) if (other !== air) setLoop(other, 0, 0, 1, 0.8);
  setLoop(air, amp(level), 0, 1, 0.8);
  if (now > soon && NOW_AND_THEN[room]) {
    const [takes, level, least, most] = NOW_AND_THEN[room];
    const [turn, far] = [Math.random() * 2 * Math.PI, 2 + Math.random() * 5];
    play(takes, level, { x: x + Math.cos(turn) * far, z: z + Math.sin(turn) * far }, { echo: 1.5 });
    soon = now + least + Math.random() * (most - least);
  }
}

// ---------------- the music ----------------
// Dark modal pads (D minor / Dorian), a low drone and a sparse echoing piano. Original composition.
const MUSIC = 2.75; // how loud all of it is, next to the recordings
const CHORDS = [
  [50, 57, 62, 65], // Dm
  [46, 53, 58, 62], // Bb
  [48, 55, 60, 64], // C
  [45, 52, 57, 60], // Am
  [50, 57, 62, 69], // Dm(add9)
  [43, 50, 55, 58], // Gm
  [46, 53, 57, 62], // Bbmaj7
  [45, 52, 55, 61], // A(7) - leading back
];
const SCALE = [62, 64, 65, 67, 69, 71, 72, 74]; // D dorian
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const BAR = 9;

let nextBar = 0;
let barIndex = 0;

function oscillator(type, frequency, to, t, end) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = frequency;
  o.connect(to);
  o.start(t);
  if (end) o.stop(end);
}

function piano(n, t, vol) {
  for (const [f, loud, long, high] of [[midi(n), vol, 4, 1600], [midi(n) * 2, vol * 0.2, 1.6, 2400]]) {
    const g = gain(0.0001, musicBus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    g.connect(gain(1.2, reverb));
    oscillator('sine', f, lowpass(high, g), t, t + long + 0.05);
  }
}

function pad(notes, t, dur) {
  for (const n of notes) {
    const g = gain(0.0001, musicBus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.016, t + 3);
    g.gain.setValueAtTime(0.016, t + dur - 1);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 3);
    g.connect(gain(0.9, reverb));
    const lp = lowpass(380, g);
    lp.frequency.setValueAtTime(380, t);
    lp.frequency.linearRampToValueAtTime(620, t + dur / 2);
    lp.frequency.linearRampToValueAtTime(380, t + dur);
    oscillator('triangle', midi(n - 12), lp, t, t + dur + 3.2);
    oscillator('sawtooth', midi(n - 12) * 1.004, lp, t, t + dur + 3.2);
  }
}

function scheduleBar(t) {
  const chord = CHORDS[barIndex % CHORDS.length];
  pad(chord, t, BAR);
  if (barIndex % 2 === 0) piano(chord[0], t + 0.2, 0.035);
  // sparse, echoing melody: often silent
  const count = Math.random() < 0.35 ? 0 : 1 + Math.floor(Math.random() * 3);
  let tt = t + 1 + Math.random() * 1.5;
  for (let i = 0; i < count; i++) {
    const pool = Math.random() < 0.6 ? chord.map((n) => n + 12) : SCALE;
    piano(pool[Math.floor(Math.random() * pool.length)], tt, 0.026 + Math.random() * 0.016);
    tt += 1.4 + Math.random() * 2.2;
    if (tt > t + BAR - 1) break;
  }
  barIndex++;
}

function startMusic() {
  oscillator('sawtooth', midi(38), lowpass(160, gain(0.03, musicBus)), 0); // the drone
  nextBar = ctx.currentTime + 0.5;
  setInterval(() => {
    if (ctx.state !== 'running') return;
    nextBar = Math.max(nextBar, ctx.currentTime + (prefs.music ? 0.05 : 0.6)); // whole, also after the page was stuck, and as soon as it is wanted again
    if (!prefs.music) return;
    while (nextBar < ctx.currentTime + 2) {
      scheduleBar(nextBar);
      nextBar += BAR;
    }
  }, 500);
}
