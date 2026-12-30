// What one sees in the telescope of the observatory: the katana that falls towards the Earth, and the way to the main site, where that fall is.
// The picture is made in sky.js, loaded when somebody looks in: without a connection the words and the link are there all the same. The look of the
// screen is in telescope.css. It is a panel like the others: focus, Escape and the tap outside are of ui.js.
import './telescope.css';
import { getLang, t } from './i18n.js';
import { closePanel, openPanel, panel, reducedMotion } from './ui.js';

/** The main site. shortcut: until the domains are changed it lives at its first address, then this is only https://vkeq.trade/. */
export const HOME = location.hostname === 'play.vkeq.trade' ? 'https://vkeq.trade/' : 'https://vkeq-home.vercel.app/';

const WORDS = {
  en: { says: 'A katana is falling towards the Earth.', go: 'Follow it', picture: 'The night sky. Below, the Earth at dawn under a great storm; above it a black and silver katana that falls point down and turns.' },
  it: { says: 'Una katana sta cadendo verso la Terra.', go: 'Seguila', picture: 'Il cielo di notte. In basso la Terra all’alba, sotto una grande tempesta; sopra, una katana nera e argento che cade a punta in giù e gira.' },
};
const $ = (s) => document.querySelector(s);
const FALL = 620; // milliseconds, as in telescope.css
let stop = null; // what is drawing now

export const showSky = panel(() => {
  const words = WORDS[getLang()];
  openPanel(
    t('menuItems.observatory'),
    `<canvas class="sky" role="img" aria-label="${words.picture}"></canvas>
    <div class="eyepiece"></div>
    <div class="sky-words"><p>${words.says}</p><a class="btn" href="${HOME}">${words.go}</a></div>`,
    { skin: 'sky', after: look, onClose: leave },
  );
});

function leave() {
  stop();
  stop = null;
  $('#panel').classList.remove('falls');
}

function look() {
  stop?.(); // the language has changed: the words and the canvas are new
  const canvas = $('.sky');
  const g = canvas.getContext('2d');
  const calm = reducedMotion();
  let made; // sky.js
  let sky;
  let whole; // the tube and the picture in it
  let corner; // of the picture on the canvas
  let began = 0;
  let last = 0;
  let going = 0; // since when somebody follows the katana

  function draw(now) {
    const time = calm ? 10 : (now - began) / 1000;
    sky.paint(time, calm ? 1 : Math.min(1, time / 1.1), going && Math.min(1, (now - going) / FALL) ** 2);
    const { size, wide, bytes } = sky;
    for (let j = 0; j < size; j++) {
      const from = (j * size + (size - 1) / 2 - wide[j]) * 4;
      const at = corner[1] + j;
      if (at >= 0 && at < whole.height) whole.data.set(bytes.subarray(from, from + (wide[j] * 2 + 1) * 4), (at * whole.width + corner[0] + (size - 1) / 2 - wide[j]) * 4);
    }
    g.putImageData(whole, 0, 0, corner[0], corner[1], size, size);
  }

  function measure() {
    const box = $('.eyepiece').getBoundingClientRect();
    const density = devicePixelRatio || 1;
    const px = Math.max(1, Math.round(Math.max(1, box.width / 360) * density)) / density; // one pixel of the picture, in those of the page
    const [w, h] = [Math.ceil(innerWidth / px), Math.ceil(innerHeight / px)];
    const r = Math.floor(box.width / 2 / px / 1.05); // the ring of brass has to stay in too
    const [cx, cy] = [Math.round((box.left + box.width / 2) / px), Math.round((box.top + box.height / 2) / px)];
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * px}px`;
    canvas.style.height = `${h * px}px`;
    canvas.style.transformOrigin = `${(cx - r * 0.13) * px}px ${(cy + r * 0.68) * px}px`; // the eye of the storm
    whole = g.createImageData(w, h);
    made.paintTube(whole.data, w, h, cx, cy, r);
    g.putImageData(whole, 0, 0);
    sky = made.createSky(r);
    corner = [cx - r, cy - r];
    if (calm) draw(0);
  }

  let next = 0;
  function frame(now) {
    next = requestAnimationFrame(frame);
    began ||= now;
    if (now - last < 30) return; // thirty times a second are enough
    last = now;
    draw(now);
  }

  const follow = (e) => {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || calm) return; // the link does it by itself
    e.preventDefault();
    if (going) return;
    going = performance.now();
    $('#panel').classList.add('falls');
    setTimeout(() => going && location.assign(HOME), FALL);
  };
  $('.sky-words a').addEventListener('click', follow);
  // whoever comes back with the button of the browser finds the game, not the dark into which the view has fallen
  const back = (e) => e.persisted && closePanel();
  window.addEventListener('pageshow', back);
  import('./sky.js').then((module) => {
    if (!canvas.isConnected || $('#panel').hidden) return; // closed in the meantime
    made = module;
    measure();
    window.addEventListener('resize', measure);
    if (!calm) next = requestAnimationFrame(frame);
  }, () => {});

  stop = () => {
    going = 0;
    cancelAnimationFrame(next);
    window.removeEventListener('pageshow', back);
    window.removeEventListener('resize', measure);
  };
}
