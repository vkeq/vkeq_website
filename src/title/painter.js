// Draws the title screen on a small canvas, each pixel of it a pixel of the drawing. ../title.js tells it what to do, from a worker if it can:
// the page is busy while the game loads, and there the flames would stop. The pictures, and where they go, come from scripts/title.cjs.

// The lights, in the order they come on: the two lanterns, the two torches, the gold of the chest.
const GOLD = 4;
const PACE = 0.17; // seconds between two of them, if the game loads faster than that
const TICK = 1 / 24; // seconds between two pictures: things move by whole pixels
const NIGHT = '#0b0926';

// The stroke, in seconds from the touch: a flash in his eyes, he is gone and leaves a line, the line stays a moment, then the picture opens.
export const CUT = { line: 0.1, hold: 0.18, open: 0.3, end: 0.9 };

const luck = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
const clamp = (v) => Math.min(1, Math.max(0, v));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 0 to 1 in n flat steps, with a chequered line where two of them meet. */
const step = (v, n, x, y) => clamp(Math.floor(v * n + 0.5 + ((BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * 0.45) / n);

/**
 * How the picture sits on a screen of w x h dots, with `above` and `below` taken by something else: which of the two sets, how many dots
 * a pixel of the drawing is wide, and the size of the canvas in those pixels. What matters is drawn between roof and floor.
 */
export function fit(w, h, above, below) {
  const name = w < h * 1.1 ? 'tall' : 'wide';
  if (name === 'wide') above = 0; // there it is beside the name
  const [cols, rows, most, high] = name === 'tall' ? [212, 296, 360, 524] : [400, 196, 730, 350]; // the ends of the wide room are behind the pillars
  let k = Math.max(1, Math.floor(Math.min(w / cols, (h - above - below) / rows)));
  while ((w / k > most || h / k > high) && w / (k + 1) >= Math.max(187, cols * 0.82) && (h - above - below) / (k + 1) >= rows * 0.86) k++; // the picture ends there: larger, with less around it. The name needs 187
  const [W, H] = [Math.ceil(w / k), Math.ceil(h / k)];
  return { name, k, W, H, roof: Math.ceil(above / k), floor: H - Math.ceil(below / k) };
}

/** The row where a piece begins, if it is `y` rows under the roof on the smallest screen: `give` is its share of the rows there are to spare. */
export const rowOf = (p, y, core, roof, floor) => roof + y + Math.round(p.give * (floor - roof - core));

/**
 * `blank(w, h)` makes a canvas nobody sees, `still` is for who wants no movement. `tell` hears 'shown' when the picture is there, also after
 * every change of its size, { asked } the first time one can read PRESS START (when that was, in the clock of all the threads), and 'gone' when
 * the stroke is over.
 */
export function createPainter(canvas, blank, still, tell) {
  const c = canvas.getContext('2d');
  const paper = (w, h) => blank(w, h).getContext('2d');
  let [sheet, set, shade] = []; // all the pieces, where each one is (see sets.json), the dark strip under the words
  let [W, H, roof, floor, goal] = [1, 1, 0, 1, 1]; // what matters is between roof and floor. `goal`: where the floor is going, since the strip has changed
  let [wanted, words] = [0, -1]; // how many lights the game has asked for, and in which language it says to press start
  let asked = false; // it has said so
  let heard = NaN; // when somebody has pressed it
  const born = []; // when each light came on
  let [t, last, cutAt, halves, ray] = [0, -1, 0, null, null];
  let [fresh, cutting] = [false, false]; // nobody has seen it in this size yet, somebody has pressed start

  const age = (i) => (i < born.length ? t - born[i] : -1);
  /** How strong a light is, 0 to 1: it grows in a moment, then it trembles. */
  function level(i) {
    if (age(i) < 0) return 0;
    const tremble = still ? 0 : luck(Math.floor(t * 9) + i * 31) * (i === GOLD ? 0.06 : 0.16);
    return (Math.ceil(clamp(age(i) / (i === GOLD ? 0.5 : 0.25)) * 6) / 6) * (1 - tremble);
  }

  // every piece says where it is: x from the middle of the screen, y from the roof
  const X = (x) => Math.floor(W / 2) + x;
  const Y = (p, y) => rowOf(p, y, set.core, roof, floor);
  /** Draws a picture of a piece, k = 0 to 1 of it. */
  function put(p, frame, k = 1, x = X(p.x), y = Y(p, p.y)) {
    c.globalAlpha = k;
    c.drawImage(sheet, ...p.frames[frame % p.frames.length], p.w, p.h, x, y, p.w, p.h);
    c.globalAlpha = 1;
  }
  /** `night`: the same piece as it is in the dark. */
  function lit(p, frame, k, night) {
    if (k < 1) put(night, frame);
    if (k) put(p, frame, k);
  }
  const dot = (x, y, colour, w = 1, h = 1) => ((c.fillStyle = colour), c.fillRect(Math.round(x), Math.round(y), w, h));
  function star(x, y, r, tint = '#ffd35c') {
    for (const [colour, s] of r > 1 ? [[tint, r], ['#fff', r - 1]] : [[tint, r]]) (dot(x - s, y, colour, s * 2 + 1), dot(x, y - s, colour, 1, s * 2 + 1));
  }

  /** The whole picture. `without`: he is not in it any more. */
  function paint(without) {
    dot(0, 0, NIGHT, W, H);
    const { room, torch, chest, v, side, hero, dusk, name, silver, start } = set;
    const gold = level(GOLD);
    const walls = () => (put(room, 0), put(room, 1, (level(2) + level(3)) / 2), put(room, 2, gold));
    walls();
    if (X(room.x) > 0) {
      for (const edge of [X(room.x), X(room.x) + room.w]) c.setTransform(-1, 0, 0, 1, 2 * edge, 0), walls(); // a wider window: the room goes on as in a mirror
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    torch.at.forEach(([x, y], i) => level(2 + i) && put(torch, still ? 0 : Math.floor(t * 10) + i * 3, 1, X(x), Y(torch, y)));

    // the chest is not in the third picture of the room: its lid opens. Then the V comes up from inside
    const open = age(GOLD) / 0.5;
    const last = chest.frames.length - 1;
    if (gold) put(chest, still ? last : Math.min(last, Math.floor(open * chest.frames.length)));
    if (gold && !still) embers(room);
    const up = still ? Number(open >= 0) : clamp((open - 0.5) / 1.1);
    if (up) {
      const low = Math.round((1 - up) ** 2 * (v.edge - v.y) + (up === 1 && !still ? Math.sin(age(GOLD) * 1.6) * 0.8 : 0));
      const seen = Math.min(v.h, v.edge - v.y - low); // the front of the chest hides the rest
      if (seen > 0) c.drawImage(sheet, ...v.frames[0], v.w, seen, X(v.x), Y(v, v.y + low), v.w, seen);
    }
    gold ? glints(room, gold) : glints(room, 1, room.cold ?? [], '#7fb4ff');

    // the sides stay at the edges of the screen, however wide it is: one is the other in a mirror
    for (const i of [0, 1]) {
      c.setTransform(i ? -1 : 1, 0, 0, 1, i ? W : 0, 0);
      put(side, 0, 1, side.x);
      c.globalCompositeOperation = 'lighten'; // the light of a lantern darkens nothing
      put(side, 1, level(i), side.x);
      c.globalCompositeOperation = 'source-over';
    }
    c.setTransform(1, 0, 0, 1, 0, 0);

    if (!without) {
      lit(hero, still ? 0 : Math.floor(t * 7), Math.max(gold, (level(2) + level(3)) * 0.2), dusk);
      glints(hero, gold);
    }
    c.drawImage(shade, 0, 0); // over him too: nothing bright is under the words of the strip
    lit(name, 0, Math.max(gold, (level(0) + level(1) + level(2) + level(3)) * 0.05), silver); // silver, until there is the gold
    gleam(name);
    glints(name, gold);
    if (words < 0 || age(GOLD) <= 0.6) return;
    put(start, words, (t - heard) % 0.4 < 0.2 || (still && heard) ? 0.3 : still || heard || t % 1.2 < 0.75 ? 1 : 0.55);
    if (!asked) (asked = true), tell({ asked: performance.timeOrigin + performance.now() });
  }

  /** Every five seconds a ray of light goes over the name. */
  function gleam(p) {
    const far = still ? -1 : ((age(GOLD) - 0.6) % 5) * 330 - p.h; // the first when the V is up
    if (age(GOLD) < 0.6 || far > p.w + p.h) return;
    ray ??= paper(p.w, p.h);
    const own = () => ray.drawImage(sheet, ...p.frames[0], p.w, p.h, 0, 0, p.w, p.h);
    ray.globalCompositeOperation = 'copy';
    own();
    ray.globalCompositeOperation = 'color-dodge'; // what is dark stays dark
    ray.fillStyle = '#5a5a5a';
    for (let y = 0; y < p.h; y++) for (const [x, w] of [[0, 8], [11, 3]]) ray.fillRect(Math.round(far - y * 0.7) + x, y, w, 1);
    ray.globalCompositeOperation = 'destination-in';
    own();
    c.drawImage(ray.canvas, X(p.x), Y(p, p.y));
  }
  /** Something shines here, then there: `cold` is in the moonlight, before the gold. */
  function glints(p, k, places = p.glints, tint) {
    places?.forEach(([x, y], i) => {
      const turn = 2.6 + luck(i + x) * 3;
      const now = still ? (i % 3 ? 9 : 0.2) : (t + luck(i + 50) * turn) % turn;
      if (k > 0.5 && now < 0.42) star(X(x), Y(p, y), [1, 2, 3, 2, 1][Math.floor(now / 0.085)], tint);
    });
  }
  /** Specks of gold go up from the chest. */
  function embers(p) {
    const [x, y, wide] = p.embers;
    for (let i = 0; i < 16; i++) {
      const life = 1.4 + luck(i) * 1.4;
      const s = t + luck(i + 20) * life;
      const k = (s % life) / life;
      if (k * life > age(GOLD)) continue;
      const own = Math.floor(s / life) * 16 + i;
      dot(X(x) + (luck(own) - 0.5) * wide * (1 + k) + Math.sin(k * 7 + i) * 2, Y(p, y) - k * (34 + luck(own + 9) * 30), k < 0.4 ? '#fff0a6' : k < 0.75 ? '#ffbf33' : '#b4553c');
    }
  }

  // ---------------- he cuts it in two ----------------
  const slope = () => (W > H ? 1 / 3 : 1); // the line goes up to the right, and passes where he was
  const edge = (x) => halves.y - Math.round((x - halves.x) * slope());
  function split() {
    const { hero } = set;
    halves = { x: X(hero.x + (hero.w >> 1)), y: Y(hero, hero.y + Math.round(hero.h * 0.45)) };
    paint(true);
    for (const half of ['above', 'under']) {
      const g = paper(W, H);
      g.drawImage(canvas, 0, 0);
      g.fillStyle = '#fff'; // the edges are still hot
      for (let x = 0; x < W; x++) half === 'above' ? (g.clearRect(x, edge(x), 1, H * 2), g.fillRect(x, edge(x) - 2, 1, 2)) : (g.clearRect(x, -H, 1, H + edge(x)), g.fillRect(x, edge(x), 1, 2));
      halves[half] = g.canvas;
    }
  }
  function stroke(s) {
    if (s < CUT.line) {
      paint();
      const [x, y] = set.hero.eyes;
      return star(X(x), Y(set.hero, y), s < CUT.line / 2 ? 4 : 7);
    }
    if (!halves) split();
    const k = clamp((s - CUT.open) / (CUT.end - CUT.open)) ** 2;
    const far = Math.round(k * (H + (W / 2) * slope()));
    const aside = Math.round(far * slope() * 0.4);
    if (k) return c.clearRect(0, 0, W, H), c.drawImage(halves.above, -aside, -far), c.drawImage(halves.under, aside, far);
    paint(true); // still whole: the hot edges come with the halves
    const to = clamp((s - CUT.line) / (CUT.hold - CUT.line)) * W;
    for (let x = 0; x < to; x++) {
      const thick = 1 + Math.round((s < CUT.hold ? 4 : 2) * Math.sin((Math.PI * x) / W));
      dot(x, edge(x) - thick - 1, '#7fb4ff', 1, thick * 2 + 2);
      dot(x, edge(x) - thick, '#fff', 1, thick * 2);
    }
  }

  return {
    /** `now`: seconds. */
    draw(now) {
      if (!set || !shade) return; // the pictures and their size come in two messages
      t = now;
      if (cutting) {
        cutAt ||= t; // the stroke begins with the first picture after the touch
        if (t - cutAt < CUT.end) return stroke(t - cutAt);
        set = null;
        return tell('gone');
      }
      while (born.length < wanted && (still || !born.length || t - born.at(-1) >= PACE)) born.push(still ? -9 : t);
      const tick = Math.floor(t / TICK);
      if (tick === last) return;
      last = tick;
      floor += Math.sign(goal - floor) * Math.ceil(Math.abs(goal - floor) / 3);
      paint();
      if (fresh) (fresh = false), tell('shown');
    },
    /** The pictures: others, when the screen is turned. */
    dress: (newSheet, newSet) => ([sheet, set, ray, last] = [newSheet, newSet, null, -1]),
    resize(w, h, up, down) {
      if (still || w !== W || h !== H) floor = down;
      [W, H, roof, goal] = [w, h, up, down];
      [canvas.width, canvas.height] = [W, H];
      const g = paper(W, H);
      const pixels = g.createImageData(W, H);
      const most = W > H ? 1 : 5 / 6; // in the wide picture the fringe of the carpet is behind the words
      for (let y = Math.max(0, down - 12); y < H; y++) for (let x = 0; x < W; x++) pixels.data.set([11, 9, 38, 255 * step(clamp((y - down + 12) / 15) * most, 6, x, y)], (y * W + x) * 4);
      g.putImageData(pixels, 0, 0);
      shade = g.canvas;
      [last, fresh] = [-1, true];
      if (set) paint(); // now: a new size has emptied the canvas, and like that it would be seen
    },
    /** The game has come this far: n lights are on. */
    light: (n) => (wanted = Math.max(wanted, n)),
    /** Which words to show: 0 PRESS START, 1 PREMI START, -1 none. */
    say: (n) => ((words = n), (last = -1)),
    /** Somebody has touched the dark: all the lights at once, and the words. */
    hurry: () => asked || (born.splice(0, wanted, ...Array(wanted).fill(-9)), (last = -1)),
    /** They blink fast, twice and a half a second: it was heard. */
    press: () => cutting || (heard ||= t),
    /** They shine again under the blade: a blink would be in its way. */
    cut: () => ((cutting = true), (heard = NaN)),
  };
}

/** A painter that goes on by itself, until the stroke is over. */
export function setUp(canvas, blank, still, tell) {
  let going = true;
  const painter = createPainter(canvas, blank, still, (news) => ((going = news !== 'gone'), tell(news)));
  requestAnimationFrame(function draw(now) {
    painter.draw(now / 1000);
    if (going && canvas.isConnected !== false) requestAnimationFrame(draw); // without the stroke only the page says that it is over: it takes the canvas away
  });
  return painter;
}
