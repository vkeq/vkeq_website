// The title screen, the first file that runs. It shows the treasury of the banner in the dark, then asks for the game: the lights come on while that
// gets ready. Who presses start sees the ninja cut the picture in two, and the game is behind it.
// How it is drawn: title/painter.js. The pictures are made by scripts/title.cjs.

import './style.css';
import { device } from './device.js'; // it also writes on <html> what device this is: the stylesheet asks
import SETS from './title/sets.json';
import wide from './title/wide.webp';
import tall from './title/tall.webp';
import Away from './title/worker.js?worker&inline';
import { CUT, fit, rowOf, setUp } from './title/painter.js';
import { LANGS, getLang, onLangChange, t } from './i18n.js';
import { openSea } from './sea.js';
import { store } from './store.js';

const $ = (s) => document.querySelector(s);
const [intro, start, foot] = [$('#intro'), $('#start'), $('.intro-foot')];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('#ask').hidden = store.answer() !== null; // before the strip is measured

// ---------------- who draws ----------------
let canvas = $('#title');
let painter; // called with what to do, then with what
const said = new Map(); // what it knows, for another one that takes its place
const tell = (what, ...more) => (said.set(what, more), painter(what, ...more));

function drawHere() {
  const own = canvas.cloneNode(); // the other one is the worker's for ever
  canvas.replaceWith(own);
  canvas = own;
  const mine = setUp(own, (width, height) => Object.assign(document.createElement('canvas'), { width, height }), still, hear);
  painter = (what, ...more) => mine[what](...more);
  for (const [what, more] of said) painter(what, ...more);
}
let worker;
try {
  worker = new Away();
  const paper = canvas.transferControlToOffscreen();
  worker.onmessage = ({ data }) => hear(data);
  worker.onerror = () => ((worker.onerror = null), worker.terminate(), intro.classList.contains('gone') ? end() : drawHere());
  worker.postMessage(['begin', paper, still], [paper]);
  painter = (...words) => worker.postMessage(words);
} catch {
  worker?.terminate();
  drawHere(); // a browser that cannot, or a page that must not
}

let shown = false;
let leaving = false;
let arrived;
let asks;
const asked = new Promise((ok) => (asks = ok));
function hear(news) {
  if (news === 'gone') return end();
  if (news.asked) return asks(Math.min(news.asked - performance.timeOrigin, performance.now())); // the page may have been stuck since then
  const turn = turns;
  requestAnimationFrame(() => requestAnimationFrame(() => turn === turns && see(true))); // before that the browser may still have the old picture, in the new size
}
/** Is the picture there? Without it the screen says the same in plain words, over the game. */
function see(yes) {
  shown = yes;
  canvas.style.visibility = yes ? '' : 'hidden';
  speak();
  if (yes) open.then(() => requestAnimationFrame(() => setTimeout(arrived)));
}
function end() {
  worker?.terminate();
  canvas.remove();
  said.clear(); // the pictures are 5 MB
  painter = () => {}; // and who drew them here keeps them too
}

// ---------------- where it goes ----------------
let dressed; // the set on the screen: 'wide' or 'tall'
let turns = 0;
let kept = 0; // the height of the strip under the picture
async function lay() {
  const turn = ++turns;
  if (!innerWidth || !innerHeight) return; // a frame that has no size yet
  const dots = window.devicePixelRatio || 1;
  // the language switch above, on narrow screens, and the strip below, whose words come later: style.css keeps their place
  const above = parseFloat(getComputedStyle($('#lang')).top) + (device.phone ? 34 : 24);
  kept = foot.getBoundingClientRect().height;
  const { name, k, W, H, roof, floor } = fit(innerWidth * dots, innerHeight * dots, above * dots, kept * dots);
  const { core, start: words } = SETS[name];
  const size = k / dots; // of a pixel of the drawing
  Object.assign(start.style, { top: `${rowOf(words, words.y, core, roof, floor) * size}px`, height: `${words.h * size}px`, minWidth: `${words.w * size}px` }); // before the picture: it says that it is loading
  if (name !== dressed) {
    if (dressed) see(false); // the screen has been turned, and the picture that fits it is not here yet
    const picture = new Image();
    picture.src = { wide, tall }[name];
    await new Promise((ok, no) => Object.assign(picture, { onload: ok, onerror: no })); // not decode(): in a tab behind another one it does not answer
    const sheet = await createImageBitmap(picture);
    if (turn !== turns) return; // turned again meanwhile
    tell('dress', sheet, SETS[(dressed = name)]);
  }
  tell('resize', W, H, roof, floor);
  Object.assign(canvas.style, { width: `${W * size}px`, height: `${H * size}px` });
}
const lost = (e) => console.error(e); // without its picture the screen says the same in plain words
const layAgain = () => lay().catch(lost);
addEventListener('resize', layAgain);
layAgain();
const strip = new ResizeObserver(() => foot.getBoundingClientRect().height !== kept && layAgain()); // the question is answered, or its letters are larger than style.css thinks
strip.observe(foot);

// ---------------- what it says ----------------
let state = 'loading';
let open; // the sea: a promise, done when it has gone
function speak() {
  start.className = state;
  start.textContent = t({ loading: 'introLoading', ready: 'introStart', broken: 'introBroken', unable: 'introUnable' }[state]);
  tell('say', shown && state === 'ready' ? LANGS.indexOf(getLang()) : -1); // or it would say that one can read them, where nobody sees them
  intro.classList.toggle('plain', !shown && state !== 'loading');
  if (shown || state !== 'loading') open ??= openSea();
}
speak();
onLangChange(speak);
addEventListener('keydown', (e) => e.key === 'Tab' && intro.classList.add('keys')); // only then a frame around the words says where one is
intro.addEventListener('click', (e) => ['broken', 'unable'].includes(state) && !e.target.closest('.intro-foot') && location.reload());
start.addEventListener('animationend', () => asks(performance.now())); // the plain words can be read: for a second style.css has kept them dark

/** What the game knows of the title. */
const title = {
  /** Its first picture is on the screen, with no sea over it. */
  drawn: new Promise((ok) => (arrived = ok)),
  /** The picture hides all that is behind it: until the line of the blade has passed. */
  get covers() {
    return shown && !leaving;
  },
  /** So many lights are on: two lanterns, two torches, the gold in the chest. */
  light: (n) => tell('light', n),
  /** When one could read PRESS START for the first time, in the clock of the page. */
  asked,
  /** Somebody touches it, or presses a key: all the lights come on at once, and the words. If it says to try again, it does, and answers true. */
  hurry() {
    if (state === 'broken') return location.reload(), true;
    tell('hurry');
    const now = performance.now();
    setTimeout(() => asks(now), 1000); // whatever happens to who draws it
  },
  /** 'ready', 'broken' if something did not arrive, 'unable' if this browser has no WebGL 2. */
  is(now) {
    state = now;
    start.ariaBusy = null;
    speak();
    if (document.activeElement === document.body) start.focus(); // a key works at once, unless somebody is about to answer the question with the keyboard
    if (device.touch) setTimeout(() => [wide, tall].forEach((src) => (new Image().src = src)), 2000); // for who turns the phone: after the sounds of the stroke, which are on their way
  },
  /** Somebody has pressed start: the words say that it was heard, until the game is all there. */
  pressed() {
    start.ariaBusy = 'true';
    tell('press');
  },
  /** The game is behind it: it opens. */
  leave() {
    removeEventListener('resize', layAgain);
    strip.disconnect();
    intro.classList.add('gone');
    const cuts = shown && !still;
    if (cuts) painter('cut');
    else canvas.animate({ opacity: 0 }, 200).onfinish = end;
    setTimeout(() => (leaving = true), cuts ? CUT.hold * 1000 : 0);
    setTimeout(end, 2000); // whatever happens to who draws it
  },
};

import('./main.js')
  .then(({ boot }) => {
    title.light(2);
    return boot(title);
  })
  .catch((e) => {
    console.error(e);
    title.is('broken');
  });
