// The trading PC of the library: the game "Read the tape", the setup, the anecdotes. Loaded when somebody uses the PC.
// The scenes and the words are in tape.js, the look in pc.css.
import './pc.css';
import { CONFIG } from './config.js';
import { device, haptic } from './device.js';
import { randomFact } from './facts.js';
import { getLang, t, tr } from './i18n.js';
import { BUY, END, ROWS, SELL, STOP, WORDS, createScene, replay, signOf, tell } from './tape.js';
import { esc, openPanel, panel, reducedMotion } from './ui.js';

const $ = (s) => document.querySelector(s);
const words = () => WORDS[getLang()];

// ---------------- the picture ----------------
const ROOM = 12; // the smallest row in which every arrow is whole
const SCALE = 20; // the column of the prices
const AHEAD = 28; // room for the orders that wait, beside the last trade
const [BACK, NEXT, GRID, EDGE, GOLD] = ['#081226', '#0c1a35', '#1c3354', '#050b18', '#ffd257'];

// One arrow for each trade: up for who buys, down for who sells, larger for more. [width, height, stem]
const SHAPES = [[5, 3, 5], [5, 5, 3], [5, 7, 3], [7, 8, 5], [7, 10, 5]];
const arrows = new Map();
function arrow(side, size) {
  const key = side * size;
  if (arrows.has(key)) return arrows.get(key);
  const [w, h, stem] = SHAPES[size - 1];
  const middle = (w - 1) / 2;
  const c = document.createElement('canvas');
  c.width = w + 2; // the dark line around it
  c.height = h + 2;
  const g = c.getContext('2d');
  const paint = (color, dx, dy, edge) => {
    g.fillStyle = color;
    for (let i = 0; i < h; i++) {
      const half = i <= middle ? i : (stem - 1) / 2; // from the point
      g.fillRect(1 + middle - half + dx, 1 + (side === BUY ? i : h - 1 - i) + dy, edge ? 1 : half * 2 + 1, 1);
    }
  };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) paint(EDGE, dx, dy);
  paint(side === BUY ? '#2fd27a' : '#ff4a62', 0, 0);
  paint(side === BUY ? '#b4ffd0' : '#ffc0c6', 0, 0, true);
  arrows.set(key, c);
  return c;
}

function draw() {
  const { scene, t, answer, since } = round;
  const canvas = $('.tape canvas');
  const { width: w, height: h } = canvas;
  const g = canvas.getContext('2d');
  const f = (color, x, y, ww, hh) => ((g.fillStyle = color), g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(hh)));
  const rows = device.phone ? ROWS - 2 : ROWS; // a phone goes without the first and the last, where nobody trades
  const tall = Math.floor(h / rows);
  const above = (h - rows * tall) >> 1;
  const last = (ROWS + rows) / 2 - 1;
  const Y = (row) => above + (last - row) * tall; // its upper edge
  const X = (time) => Math.round(SCALE + 4 + (time / END) * (w - SCALE - 4 - AHEAD));
  const now = X(t);

  f(BACK, 0, 0, w, h);
  f(NEXT, X(STOP), 0, w, h); // what comes after is not known yet
  for (let row = ROWS - 1 - last; row < last; row++) for (let x = SCALE + 2; x < w; x += 4) f(GRID, x, Y(row) - 1, 2, 1);

  // who waits, in front of the last trade
  for (let row = ROWS - 1 - last; row <= last; row++) {
    const size = scene.orders.findLast((x) => x.row === row && x.t <= t).size;
    f('#456fa6', now + 4, Y(row) + (tall >> 1) - 2, size * 2, 4);
  }
  // the price: above it one buys, below it one sells
  const path = scene.path.filter((x) => x.t <= t);
  path.forEach((x, i) => {
    const [a, b, y] = [X(x.t), i + 1 < path.length ? X(path[i + 1].t) : now, Y(x.row) - 1];
    f('#ffffff', a, y, b - a + 1, 1);
    if (i) f('#ffffff', a, Math.min(y, Y(path[i - 1].row) - 1), 1, Math.abs(x.row - path[i - 1].row) * tall);
  });
  const y = Y(path.at(-1).row) - 1;
  for (let x = now + 4; x < w; x += 4) f('#ffffff', x, y, 2, 1);
  f('#ffffff', now, y - 2, 2, 5);
  f('#ffffff', now + 2, y - 1, 1, 3);

  const { from, to, low, high } = scene.sign;
  if (answer) {
    // a loop drawn by hand around the sign: a bit more than a turn, so that its two ends cross
    const [cx, rx] = [(X(from) + X(to)) / 2, (X(to) - X(from)) / 2 + 9];
    const [cy, ry] = [(Y(high) + Y(low) + tall) / 2 - 1, (Y(low) + tall - Y(high)) / 2 + 5];
    const soft = (v) => Math.sign(v) * Math.abs(v) ** 0.6; // between an ellipse and a box
    const point = (i) => {
      const [a, wide] = [i / 15 - 2.3, 0.94 + i / 1000 + Math.sin(i / 5) * 0.015];
      return [cx + soft(Math.cos(a)) * rx * wide, cy + soft(Math.sin(a)) * ry * wide].map(Math.round);
    };
    for (const [color, d] of [[EDGE, 1], [GOLD, 0]])
      for (let i = 1; i < Math.min(1, (since - 0.5) / 0.6) * 100; i++) {
        const [[x0, y0], [x1, y1]] = [point(i - 1), point(i)];
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let k = 0; k < steps; k++) f(color, x0 + ((x1 - x0) * k) / steps - d, y0 + ((y1 - y0) * k) / steps - d, 2 + d * 2, 1 + d * 2);
      }
  }
  for (const x of scene.trades) {
    if (x.t > t) break;
    const c = arrow(x.side, x.size);
    const late = Math.max(0, 1 - (t - x.t) / 0.15); // it comes from its own side, and stays
    g.globalAlpha = answer && (x.t <= from || (x.t > to && x.t < STOP)) ? 0.5 : 1; // after the answer the sign stands out
    g.drawImage(c, X(x.t) - (c.width >> 1), Y(x.row) + ((tall - c.height) >> 1) + Math.round(late * 4) * x.side);
  }
  g.globalAlpha = 1;

  f('#0d1c38', 0, 0, SCALE - 2, h);
  g.font = '8px "Press Start 2P", monospace';
  g.textBaseline = 'top';
  const named = answer && scene.kind !== 'exhaustion' ? scene.sign.level : null; // the price that the explanation speaks of
  for (let row = ROWS - 1 - last; row <= last; row++) {
    if (row % 2 && row !== named) continue;
    g.fillStyle = row === named ? GOLD : '#9fb6dc';
    g.fillText(scene.price + row, 1, Y(row) + ((tall - 7) >> 1));
  }
}

// ---------------- the round ----------------
let play; // the sounds that main.js lets it use
let flawless; // and what it wants to know
let round = null; // the scene on the screen, how far it is (`t`), the answer and the seconds `since` then
let frame = 0;
let eye = null;
export const score = { right: 0, all: 0, row: 0 }; // the readings of this visit, kept nowhere else. `row`: how many right ones since the last mistake
const FLAWLESS = 5; // so many in a row are a trophy

const deal = () => (round = { scene: createScene(Math.floor(Math.random() * 2 ** 32)), t: reducedMotion() ? STOP : 0 });

function run() {
  cancelAnimationFrame(frame);
  let last = performance.now();
  const next = () => round.t < (round.answer ? END : STOP) && (frame = requestAnimationFrame(step));
  const step = (now) => {
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000); // who comes back to the page finds the tape where it was
    last = now;
    if (round.answer) round.t = replay(round.left, round.scene.sign, (round.since += dt));
    else if ((round.t = Math.min(STOP, round.t + dt)) === STOP) play.tick(); // it waits for an answer
    draw();
    next();
  };
  next();
}

function stop() {
  cancelAnimationFrame(frame);
  eye?.disconnect();
}

function answer(side) {
  const { scene, t } = round;
  const right = side === scene.winner;
  Object.assign(round, { answer: side, left: t, since: reducedMotion() ? Infinity : 0 });
  score.all++;
  score.right += right;
  score.row = right ? score.row + 1 : 0;
  if (score.row === FLAWLESS) flawless();
  right ? play.right() : play.wrong();
  haptic(12);
  if (reducedMotion()) round.t = END;
  talk();
  $('.keys button').focus({ preventScroll: true });
  draw();
  run();
}

function another() {
  play.tick();
  deal();
  talk();
  $('.keys').focus({ preventScroll: true });
  draw();
  run();
}

/** What stands under the picture: the question with its three answers, or the explanation. */
function talk() {
  const w = words();
  const { scene, answer: given } = round;
  const { kind, winner } = scene;
  const count = score.all ? w.score(score.right, score.all, score.row) : w.hint;
  $('#tape-facts').innerHTML = tell(scene, given ? END : STOP).map((x) => `<li>${w.step(x)}</li>`).join('');
  $('.said').innerHTML = given
    ? `<p class="big-line">${w[given === winner ? 'right' : 'wrong'][winner]}</p>${w.why[kind][winner](signOf(scene)).map((x) => `<p>${x}</p>`).join('')}`
    : `<p class="big-line">${w.question}</p><p class="muted">${count}</p>`;
  $('.keys').innerHTML = given
    ? `<span class="muted">${count}</span><button class="btn-row">${w.another} &raquo;</button>`
    : Object.entries(w.answers).map(([side, name]) => `<button class="btn-row" data-side="${side}">${name}</button>`).join('');
  const drawn = performance.now();
  for (const b of $('.keys').querySelectorAll('button'))
    b.addEventListener('click', () => {
      if (performance.now() - drawn < 400) return; // the second half of a double tap, meant for the key that was here
      given ? another() : answer(b.dataset.side);
    });
}

// ---------------- the three pages ----------------
const PAGES = {
  tape() {
    const w = words();
    const signs = [arrow(BUY, 3).toDataURL(), arrow(SELL, 3).toDataURL()].map((url) => `<img src="${url}" alt="" />`);
    return [
      `<div class="tape">
         <div class="glass"><canvas role="img" aria-label="${w.canvas}"></canvas></div>
         <ol id="tape-facts"></ol>
         <p class="legend">${[...signs, '<i></i>'].map((sign, i) => `<span>${sign}${w.key[i]}</span>`).join('')}</p>
         <div class="said" aria-live="polite"></div>
         <div class="keys" role="group" aria-label="${w.question}" tabindex="-1"></div>
         <p class="muted invented">${w.note}</p>
       </div>`,
      () => {
        if (!round) deal();
        talk();
        const canvas = $('.tape canvas');
        eye = new ResizeObserver(([{ contentRect: box }]) => {
          const pixel = Math.max(2, Math.floor(box.height / ROWS / ROOM)); // so many of the page make one of the picture
          canvas.width = box.width / pixel;
          canvas.height = box.height / pixel;
          draw();
        });
        eye.observe(canvas.parentElement);
        run();
      },
    ];
  },
  // the lines of "About me" that say how one trades
  setup: () => [
    `<dl class="setup">${CONFIG.bio.facts
      .filter((x) => !/experience/i.test(x.label.en))
      .map((x) => `<div><dt>${esc(tr(x.label))}</dt><dd>${esc(tr(x.value)).split(' · ').map((v) => `<span>${v}</span>`).join('')}</dd></div>`)
      .join('')}</dl>`,
  ],
  facts: (fact) => [
    `<div class="glass fact"><p>${esc(tr(fact))}</p></div><button class="btn-row" id="fact-next">${t('another')} &raquo;</button>`,
    () =>
      $('#fact-next').addEventListener('click', () => {
        play.pc();
        show('facts', randomFact('trading'));
      }),
  ],
};

const show = panel((page, fact) => {
  stop();
  const w = words();
  const [html, after] = PAGES[page](fact);
  openPanel(
    w.pages[page][1],
    `<nav class="tabs pc-pages" aria-label="${w.pc}">${Object.keys(PAGES)
      .map((id) => `<button class="btn-row" data-page="${id}"${id === page ? ' aria-current="page"' : ''}>${w.pages[id][0]}</button>`)
      .join('')}</nav>${html}`,
    {
      icon: 'pc',
      skin: 'screen',
      wide: true,
      onClose() {
        stop();
        round = null;
      },
      after() {
        for (const b of $('.pc-pages').children)
          b.addEventListener('click', () => {
            play.tick();
            show(b.dataset.page, randomFact('trading'));
            $('.pc-pages [aria-current]').focus({ preventScroll: true });
          });
        after?.();
      },
    },
  );
});

/** Opens the PC, on the game. `sounds`: tick, right, wrong and pc (keys that are pressed). `won`: what happens after five right answers in a row. */
export function showPC(sounds, won) {
  play = sounds;
  flawless = won;
  show('tape');
}
