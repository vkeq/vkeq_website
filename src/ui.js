import { CONFIG, money, payoutsTotal, monthLabel, statValue } from './config.js';
import { W, H, ROOMS, FLOOR, WALL } from './map.js';
import { sfx } from './audio.js';
import { t, tr, getLang, setLang, onLangChange } from './i18n.js';
import { FACTS, randomFact } from './facts.js';
import { logoDataURL } from './logos.js';
import { loadKey, decryptToken, setSessionToken } from './adminkey.js';
import { device, onDeviceChange } from './device.js';
import { iconHTML } from './icons.js';
import { LEGAL, PAGES } from './legal.js';
import { store } from './store.js';

const logoHTML = (s, cls) => {
  const url = logoDataURL(s.icon || s.id);
  return url ? `<img class="${cls}" src="${url}" alt="" />` : cls === 'logo-big' ? '<div class="gem"></div>' : '<i></i>';
};

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------------- Panels ----------------
let onCloseCb = null;
let lastFocus = null;
let rerender = null; // re-draws the open panel when the language changes

export function isPanelOpen() {
  return !$('#panel').hidden;
}

function openPanel(title, html, { onClose, wide = false, accent = '#f5c542', after } = {}) {
  const p = $('#panel');
  const box = p.querySelector('.panel-box');
  if (p.hidden) lastFocus = document.activeElement;
  $('#panel-title').textContent = title;
  $('#panel-body').innerHTML = html;
  box.classList.toggle('wide', wide);
  p.style.setProperty('--accent', accent);
  if (p.hidden) resetSheet();
  $('#panel-close').setAttribute('aria-label', t('close'));
  if (p.hidden) {
    p.hidden = false;
    $('#intro').inert = $('#hud').inert = true; // Tab and Enter stay in the panel
    onCloseCb = onClose || null;
    requestAnimationFrame(() => box.focus({ preventScroll: true })); // the dialog itself takes focus; Tab reaches its controls
  } else if (document.activeElement === document.body) box.focus({ preventScroll: true }); // the focused control went away with the old content
  $('#panel-body').scrollTop = 0;
  after?.();
}

// Wrap a panel renderer so it re-renders itself on language change.
function panel(render) {
  return (...args) => {
    rerender = () => render(...args);
    render(...args);
  };
}

export function closePanel() {
  const p = $('#panel');
  if (p.hidden) return;
  p.hidden = true;
  $('#intro').inert = $('#hud').inert = false;
  rerender = null;
  sfx.close();
  const cb = onCloseCb;
  onCloseCb = null;
  cb?.();
  lastFocus?.focus?.();
}

// draws the open panel again, at the same point of the text
function redraw() {
  const at = $('#panel-body').scrollTop;
  rerender?.();
  $('#panel-body').scrollTop = at;
}

export function initPanel() {
  $('#panel-close').addEventListener('click', closePanel);
  // Outside the box, on the click: closed when the finger comes down, the click would press what is below.
  let outside = false;
  $('#panel').addEventListener('pointerdown', (e) => (outside = e.target.id === 'panel'));
  $('#panel').addEventListener('click', (e) => outside && e.target.id === 'panel' && closePanel());
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePanel();
  });
  onLangChange(redraw);
  // switching between touch and mouse redraws the open panel (controls help differs);
  // rotating the phone does not, so a half-typed password is never lost
  let input = device.input;
  onDeviceChange(() => {
    if (device.input === input) return;
    input = device.input;
    if (!$('#admin-login')) redraw();
  });
  initSheetSwipe();
}

// Phones show panels as a bottom sheet: drag the header down to close it.
// The sheet follows the finger 1:1, the backdrop fades with it, and on release it either
// leaves (dragged past 30% of its height, at most 140px, or flicked down) or snaps back fast.
const SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'; // steep start, gentle settle (iOS sheet curve)
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function initSheetSwipe() {
  const p = $('#panel');
  const box = p.querySelector('.panel-box');
  const head = p.querySelector('.panel-head');
  let y0 = null;
  let dy = 0;
  let lastY = 0;
  let lastT = 0;
  let speed = 0; // px per ms, downwards positive
  const setDrag = (y) => {
    box.style.transform = y ? `translateY(${Math.round(y)}px)` : '';
    // backdrop fades as the sheet leaves
    const k = Math.max(0, 1 - y / (box.offsetHeight || 1));
    p.style.backgroundColor = y ? `rgba(5, 3, 10, ${(0.55 * k).toFixed(3)})` : '';
  };
  head.addEventListener('pointerdown', (e) => {
    if (!device.phone || device.orient !== 'portrait' || e.target.closest('button')) return;
    y0 = e.clientY;
    dy = 0;
    speed = 0;
    lastY = e.clientY;
    lastT = e.timeStamp;
    box.style.transition = 'none'; // catch the sheet even mid-animation
    head.setPointerCapture?.(e.pointerId);
  });
  head.addEventListener('pointermove', (e) => {
    if (y0 === null) return;
    const raw = e.clientY - y0;
    // past the top it resists instead of moving freely
    dy = raw >= 0 ? raw : raw * 0.15;
    const dt = e.timeStamp - lastT;
    if (dt > 0) speed = 0.7 * ((e.clientY - lastY) / dt) + 0.3 * speed;
    lastY = e.clientY;
    lastT = e.timeStamp;
    setDrag(dy);
  });
  const end = (e) => {
    if (y0 === null) return;
    y0 = null;
    // a finger that stopped before lifting is not a flick
    if (e.timeStamp - lastT > 100) speed = 0;
    const leave = dy > Math.min(box.offsetHeight * 0.3, 140) || (speed > 0.5 && dy > 16);
    if (reducedMotion()) {
      box.style.transition = '';
      setDrag(0);
      if (leave) closePanel();
      return;
    }
    if (leave) {
      box.style.transition = `transform 200ms ${SHEET_EASE}`;
      p.style.transition = 'background-color 200ms linear';
      box.style.transform = 'translateY(100%)';
      p.style.backgroundColor = 'rgba(5, 3, 10, 0)';
      setTimeout(() => {
        closePanel();
        resetSheet();
      }, 200);
    } else {
      box.style.transition = `transform 240ms ${SHEET_EASE}`;
      p.style.transition = 'background-color 240ms linear';
      setDrag(0);
    }
  };
  head.addEventListener('pointerup', end);
  head.addEventListener('pointercancel', end);
}
// clears whatever a swipe left on the panel (called when a panel opens or closes)
function resetSheet() {
  const p = $('#panel');
  const box = p.querySelector('.panel-box');
  box.style.transform = '';
  box.style.transition = '';
  p.style.transition = '';
  p.style.backgroundColor = '';
}

// ---------------- Content panels ----------------
export function controlsHTML() {
  if (device.touch) return `<div class="controls">${t('controlsTouch').map((l) => `<div>\u25B8 ${l}</div>`).join('')}</div>`;
  const c = t('controls');
  return `<div class="controls">
      <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> <kbd>←</kbd><kbd>→</kbd> ${c[0]}</div>
      <div><kbd>CLICK</kbd> ${c[1]}</div>
      <div><kbd>E</kbd> ${c[2]} &nbsp; <kbd>${c[10]}</kbd> ${c[9]}</div>
      <div><kbd>SHIFT</kbd> ${c[3]} &nbsp; <kbd>M</kbd> ${c[4]}</div>
      <div><kbd>${c[7]}</kbd> <kbd>Q</kbd><kbd>R</kbd> ${c[5]} &nbsp; <kbd>${c[8]}</kbd> ${c[6]}</div>
    </div>`;
}

export const showWelcome = panel(() => {
  openPanel(
    t('welcomeTitle'),
    `<p class="lead">${t('welcomeLead')(esc(CONFIG.name))}</p>
     <p>${t('welcomeBody')}</p>
     <ul class="rooms">${t('welcomeRooms')
       .map(([c, name, d]) => `<li><span style="color:${c}">${name}</span> ${d}</li>`)
       .join('')}</ul>
     <p class="muted">${t('welcomeRumour')}</p>
     ${controlsHTML()}`,
  );
});

export const showBio = panel(() => {
  const b = CONFIG.bio;
  openPanel(
    t('aboutTitle'),
    `<div class="bio-head">
       <div class="avatar">${esc(b.avatarInitial)}</div>
       <div><div class="big">${esc(CONFIG.name)}</div><div class="muted">${esc(tr(CONFIG.tagline))}</div></div>
     </div>
     ${(tr(b.paragraphs) || []).map((p) => `<p>${esc(p)}</p>`).join('')}
     <div class="facts">${b.facts.map((f) => `<div><span>${esc(tr(f.label))}</span><b>${esc(tr(f.value))}</b></div>`).join('')}</div>`,
    { accent: '#e0a96d' },
  );
});

export const showPerformance = panel((onClose) => {
  const p = CONFIG.performance;
  const hasCurve = (p.equity || []).length > 1;
  const payouts = p.payouts || [];
  openPanel(
    t('performanceTitle'),
    `<div class="muted period">${esc(tr(p.period))}</div>
     <div class="stats" style="--cols:${p.stats.length % 3 === 0 || p.stats.length > 4 ? 3 : Math.min(p.stats.length, 2)}">${p.stats
       .map((s) => `<div class="stat ${esc(s.tone || '')}"><span>${esc(tr(s.label))}</span><b>${esc(statValue(s.value))}</b></div>`)
       .join('')}</div>
     ${hasCurve ? `<canvas class="equity" width="300" height="110" role="img" aria-label="${t('equityAria')}"></canvas>` : ''}
     <h3>${t('payoutsTitle')}</h3>
     ${
       payouts.length
         ? `<div class="payouts">${payouts
       .map(
         (x) =>
           `<div>${iconHTML('coin')}<span class="p-date">${esc(monthLabel(x.date))}</span><span class="p-firm">${esc(x.firm)}</span><b class="p-amt">${esc(money(x.amount))}</b></div>`,
       )
       .join('')}
       <div class="total">${iconHTML('chest')}<span class="p-date"></span><span class="p-firm">${t('payoutsTotal')}</span><b class="p-amt">${esc(money(payoutsTotal()))}</b></div>
     </div>`
         : `<p class="muted empty">${t('payoutsEmpty')}</p>`
     }
     <p class="disclaimer">${esc(tr(p.disclaimer))}</p>`,
    { onClose, wide: true, after: () => hasCurve && drawEquity($('#panel-body canvas.equity'), p.equity) },
  );
});

// Random market anecdote from an object in the world
const FACT_TINT = { gold: '#ffd257', oil: '#ff9a5c', books: '#e8b478' };
export const showFact = (cat, onAnother) => drawFact(cat, randomFact(cat), onAnother);
const drawFact = panel((cat, fact, onAnother) => {
  const c = FACTS[cat];
  openPanel(
    tr(c.title),
    `<div class="fact">
       <div class="fact-ico">${iconHTML(c.icon)}</div>
       <p>${esc(tr(fact))}</p>
     </div>
     <button class="btn-row" id="fact-next">${t('another')} &raquo;</button>`,
    {
      accent: FACT_TINT[cat] ?? '#5ad1ff',
      after: () =>
        $('#fact-next').addEventListener('click', () => {
          onAnother?.();
          showFact(cat, onAnother);
        }),
    },
  );
});

// The book of the secret garden. `another()` gives the next verse.
export const showVerse = panel(([where, en, it, textEn, textIt], another) => {
  const italian = getLang() === 'it';
  openPanel(
    t('verseTitle'),
    `<blockquote class="verse">
       <p>${esc(italian ? textIt : textEn)}</p>
       <footer>${esc(italian ? it : en)} ${where} <span>${italian ? 'Riveduta 1927' : 'World English Bible'}</span></footer>
     </blockquote>
     <button class="btn-row" id="verse-next">${t('anotherVerse')} &raquo;</button>`,
    {
      accent: '#ffd257',
      after: () =>
        $('#verse-next').addEventListener('click', () => {
          sfx.verse();
          showVerse(another(), another);
        }),
    },
  );
});

// Text colour for a button filled with `hex`: white or near-black, whichever contrasts more (WCAG luminance).
function onColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#0b0814';
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.179 ? '#ffffff' : '#0b0814';
}

export const showSocial = panel((s) => {
  openPanel(
    s.label,
    `<div class="social-one" style="--c:${esc(s.color)};--on:${onColor(s.color)}">
       ${logoHTML(s, 'logo-big')}
       <div class="big">${esc(s.handle)}</div>
       <a class="btn" href="${esc(s.url)}" target="_blank" rel="noopener">${t('open')} ${esc(s.label)} ↗</a>
     </div>`,
    { accent: s.color },
  );
});

export const showAllSocials = panel(() => {
  openPanel(
    t('portalTitle'),
    `<p>${t(CONFIG.socials.length ? 'portalBody' : 'portalEmpty')}</p>
     <div class="social-list">${CONFIG.socials
       .map(
         (s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener" style="--c:${esc(s.color)}">
            ${logoHTML(s, 'logo-small')}<span><b>${esc(s.label)}</b><small>${esc(s.handle)}</small></span><em>↗</em></a>`,
       )
       .join('')}</div>
     ${CONFIG.contactEmail ? `<p class="muted">${t('contact')}: <a href="mailto:${esc(CONFIG.contactEmail)}">${esc(CONFIG.contactEmail)}</a></p>` : ''}`,
    { accent: '#b48cff' },
  );
});

// `garden`: the visitor has found the secret garden
export const showMenu = panel((go, garden) => {
  const m = t('menuItems');
  const icons = { bio: 'book', chest: 'chest', portal: 'portal', welcome: 'scroll', ...(garden && { sword: 'cherry' }), legal: 'shield' };
  openPanel(
    t('menuTitle'),
    `<p>${t('menuBody')}</p>
     <div class="menu">${Object.keys(icons)
       .map((k) => `<button data-go="${k}">${iconHTML(icons[k])}${m[k]}</button>`)
       .join('')}</div>
     <p class="muted">${t('menuHint')}</p>`,
    {
      after: () =>
        $('#panel-body')
          .querySelectorAll('button[data-go]')
          .forEach((b) =>
            b.addEventListener('click', () => {
              if (b.dataset.go === 'legal') return showLegal(PAGES[0]);
              closePanel();
              go(b.dataset.go);
            }),
          ),
    },
  );
});

// ---------------- Privacy, terms, cookies, contacts ----------------
const legalLinks = (current) =>
  PAGES.map((p) => `<a href="#${p}"${p === current ? ' aria-current="page"' : ''}>${LEGAL[getLang()].names[p]}</a>`).join('');

function showAnswer() {
  const el = $('#answer');
  if (el) el.textContent = LEGAL[getLang()].choice[store.answer() ?? 'none'];
}

export const showLegal = panel((page) => {
  const l = LEGAL[getLang()];
  openPanel(
    l.names[page],
    `<nav class="tabs" aria-label="${t('legal')}">${legalLinks(page)}</nav>
     <div class="legal">${l[page]}<p class="muted">${l.updated}</p></div>`,
    { wide: true, after: showAnswer },
  );
});

// after a click with the mouse the focus goes back to the start button, so that Enter still starts the game
// (once the game is on, or under a panel, that button cannot take the focus and nothing happens)
const backToStart = (e) => e.detail && $('#start').focus();

// Bottom of the first screen: the question about what the browser may remember, and the legal links.
// The same links and answers also work inside the panels.
export function initLegal() {
  const render = () => {
    $('#ask-text').textContent = t('ask');
    $('#ask-yes').textContent = t('askYes');
    $('#ask-no').textContent = t('askNo');
    $('#ask-more').textContent = t('askMore');
    $('#legal').setAttribute('aria-label', t('legal'));
    $('#legal').innerHTML = legalLinks();
  };
  render();
  onLangChange(render);
  $('#ask').hidden = store.answer() !== null;
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    const button = e.target.closest('[data-answer]');
    if (link) {
      e.preventDefault();
      backToStart(e);
      showLegal(link.hash.slice(1));
      $('.tabs [aria-current]').focus({ preventScroll: true });
    } else if (button) {
      store.choose(button.dataset.answer === 'yes');
      $('#ask').hidden = true;
      showAnswer();
      $('#start').focus();
    } else return;
    sfx.ui();
  });
  const page = location.hash.slice(1);
  if (PAGES.includes(page)) showLegal(page);
}

// Admin login: the password decrypts the publishing token, then the admin page opens.
export const showAdminLogin = panel(() => {
  const adminUrl = import.meta.env.BASE_URL + 'admin.html';
  openPanel(
    t('adminTitle'),
    `<form class="admin-login" id="admin-login">
       <p>${t('adminBody')}</p>
       <label for="admin-pass">${t('adminPassword')}</label>
       <input id="admin-pass" type="password" autocomplete="current-password" required />
       <p class="admin-msg" id="admin-msg" role="status"></p>
       <button class="btn-row" type="submit">${t('adminEnter')} &raquo;</button>
     </form>`,
    {
      accent: '#f5c542',
      after: () => {
        const input = $('#admin-pass');
        setTimeout(() => input.focus(), 50);
        $('#admin-login').addEventListener('submit', async (e) => {
          e.preventDefault();
          const msg = $('#admin-msg');
          msg.textContent = t('adminChecking');
          const key = await loadKey();
          if (!key) {
            msg.innerHTML = `${t('adminNotSetup')} <a href="${adminUrl}">${t('adminOpen')}</a>`;
            return;
          }
          try {
            setSessionToken(await decryptToken(key, input.value));
            location.href = adminUrl;
          } catch {
            msg.textContent = t('adminWrong');
            input.select();
          }
        });
      },
    },
  );
});

// Pixel-art equity chart
export function drawEquity(canvas, data) {
  if (!canvas || !data?.length) return;
  const g = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  g.fillStyle = '#0b0f14';
  g.fillRect(0, 0, w, h);
  const pad = 8;
  const lo = Math.min(...data);
  const hi = Math.max(...data);
  const Y = (v) => Math.round(h - pad - ((v - lo) / (hi - lo || 1)) * (h - pad * 2));
  g.fillStyle = '#16202a';
  for (let y = pad; y < h; y += 16) g.fillRect(0, y, w, 1);
  for (let x = 0; x < w; x += 25) g.fillRect(x, 0, 1, h);
  let prev = null;
  for (let x = 0; x < w; x++) {
    const f = (x / (w - 1)) * (data.length - 1);
    const i = Math.floor(f);
    const v = data[i] + (data[Math.min(i + 1, data.length - 1)] - data[i]) * (f - i);
    const y = Y(v);
    g.fillStyle = 'rgba(61,220,132,0.18)';
    for (let yy = y + 2; yy < h; yy++) if ((x + yy) % 3 === 0) g.fillRect(x, yy, 1, 1);
    g.fillStyle = '#3ddc84';
    const a = prev === null ? y : Math.min(prev, y);
    const b = prev === null ? y : Math.max(prev, y);
    g.fillRect(x, a, 1, b - a + 2);
    prev = y;
  }
  g.fillStyle = '#ffe9a8';
  g.fillRect(w - 4, Y(data[data.length - 1]) - 1, 4, 4);
}

// ---------------- Pixel flags ----------------
// 12x8 pixel art, drawn into a canvas and scaled with image-rendering: pixelated.
const FLAGS = {
  it: (x) => (x < 4 ? '#009246' : x < 8 ? '#f1f2f1' : '#ce2b37'),
  en: (x, y) => {
    // simplified Union Jack
    const r = '#cf142b';
    const w = '#ffffff';
    const b = '#00247d';
    if (y === 3 || y === 4 || x === 5 || x === 6) return r;
    if (y === 2 || y === 5 || x === 4 || x === 7) return w;
    const d1 = Math.abs(x * (8 / 12) - y);
    const d2 = Math.abs((11 - x) * (8 / 12) - y);
    if (d1 < 0.5 || d2 < 0.5) return r;
    if (d1 < 1.1 || d2 < 1.1) return w;
    return b;
  },
};

export function flagCanvas(code) {
  const c = document.createElement('canvas');
  c.width = 12;
  c.height = 8;
  const g = c.getContext('2d');
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 12; x++) {
      g.fillStyle = FLAGS[code](x, y);
      g.fillRect(x, y, 1, 1);
    }
  c.className = 'flag';
  return c;
}

export function initLangSwitch() {
  const box = $('#lang');
  box.innerHTML = '';
  for (const code of ['en', 'it']) {
    const b = document.createElement('button');
    b.dataset.lang = code;
    b.title = code === 'en' ? 'English' : 'Italiano';
    b.setAttribute('aria-label', b.title);
    b.appendChild(flagCanvas(code));
    const s = document.createElement('span');
    s.textContent = code.toUpperCase();
    b.appendChild(s);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      backToStart(e);
      const other = box.querySelector('button:not(.on)');
      const alone = !other.offsetWidth; // in the game a phone shows only the flag in use: it leads to the other one
      setLang(alone ? other.dataset.lang : code);
      if (alone) other.focus();
      sfx.ui();
    });
    box.appendChild(b);
  }
  const sync = () =>
    box.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.lang === getLang();
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  sync();
  onLangChange(sync);
}

// ---------------- HUD ----------------
let currentRoomId = 'entrance';
export function initHUD() {
  const render = () => {
    $('#hud-name').textContent = CONFIG.name;
    $('#hud-tag').textContent = tr(CONFIG.tagline);
    $('#hud-room').textContent = t('rooms.' + currentRoomId);
    $('#btn-menu').textContent = t('menu');
    $('#btn-music').title = t('music');
    $('#btn-sfx').title = t('effects');
    for (const [what, name] of [['#game', 'gameName'], ['#minimap', 'map'], ['#btn-action', 'interact'], ['#btn-strike', 'strike'], ['#lang', 'language']]) $(what).setAttribute('aria-label', t(name));
  };
  render();
  onLangChange(render);
  $('#btn-strike').innerHTML = iconHTML('katana');
}

let toastTimer = 0;
/** A line in large letters that goes away by itself. */
export function toast(text) {
  const el = $('#room-toast');
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
export function roomToast(id) {
  currentRoomId = id;
  toast(t('rooms.' + id));
  $('#hud-room').textContent = t('rooms.' + id);
}

/** How many coins the hero has found. Nothing is shown before the first one. */
export function setCoins(n) {
  const el = $('#hud-coins');
  if (el.hidden) el.innerHTML = `${iconHTML('coin')}<b></b>`;
  el.hidden = false;
  el.querySelector('b').textContent = n;
}

/** The parts of the screen that the HUD takes now. */
export const hudBoxes = () => ['.hud-id', '.hud-right', '#lang', '#stick', '#btn-strike', '#btn-action'].map((s) => $(s)?.getBoundingClientRect()).filter((b) => b?.width);

let promptSize = [0, 0];
export function setPrompt(text, screen, touch) {
  const p = $('#prompt');
  if (!text) {
    p.hidden = true;
    return;
  }
  const kbd = p.querySelector('kbd');
  const key = touch ? 'A' : 'E';
  if (kbd.textContent !== key) kbd.textContent = key;
  const span = p.querySelector('span');
  if (p.hidden || span.textContent !== text) {
    p.hidden = false;
    span.textContent = text;
    promptSize = [p.offsetWidth, p.offsetHeight]; // measured only when it changes
  }
  // always whole, also when the object is near the edge of the screen
  const [w, h] = promptSize;
  const x = Math.round(Math.max(12, Math.min(window.innerWidth - w - 12, screen.x - w / 2)));
  const y = Math.round(Math.max(12, Math.min(window.innerHeight - h - 12, screen.y - h)));
  const tr = `translate(${x}px, ${y}px)`;
  if (p.style.transform !== tr) p.style.transform = tr;
}

// ---------------- Minimap (fog of war) ----------------
const FACE = ['DDHHHHDD', 'DHHHHHHD', 'HHDDDDHH', 'HDSSSSDH', 'HDWSSWDH', 'HDCCCCDH', 'HHCCCCHH', 'WWHHHHWW'];
const FACE_COLORS = { H: '#5d60a0', D: '#23254c', S: '#80594f', C: '#363c72', W: '#e6ecff' };
export function createMinimap(grid, items) {
  const c = $('#minimap');
  const S = 4;
  c.width = W * S;
  c.height = H * S;
  const g = c.getContext('2d');
  // explored map is drawn once into an offscreen layer and only redrawn when it changes
  const base = document.createElement('canvas');
  base.width = c.width;
  base.height = c.height;
  const bg = base.getContext('2d');
  const roomColor = Object.fromEntries(ROOMS.map((r) => [r.id, r.color]));
  const seen = Array.from({ length: H }, () => new Array(W).fill(false));
  let dirty = true;

  const see = (x, z) => {
    if (seen[z] && x >= 0 && x < W && !seen[z][x]) {
      seen[z][x] = true;
      dirty = true;
    }
  };
  function reveal(px, pz, rad = 5) {
    for (let z = pz - rad; z <= pz + rad; z++) for (let x = px - rad; x <= px + rad; x++) if ((x - px) ** 2 + (z - pz) ** 2 <= rad * rad) see(x, z);
  }
  function revealRoom(id) {
    const r = ROOMS.find((q) => q.id === id);
    if (!r) return;
    for (let z = r.z0 - 1; z <= r.z1 + 1; z++) for (let x = r.x0 - 1; x <= r.x1 + 1; x++) see(x, z);
  }
  function redrawBase() {
    bg.clearRect(0, 0, base.width, base.height);
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        if (!seen[z][x]) continue;
        const v = grid.cells[z][x];
        if (v === FLOOR) {
          const rid = grid.room[z][x];
          bg.fillStyle = rid ? roomColor[rid] : '#55506e';
          bg.globalAlpha = 0.55;
          bg.fillRect(x * S, z * S, S, S);
          bg.globalAlpha = 1;
        } else if (v === WALL) {
          bg.fillStyle = '#211c30';
          bg.fillRect(x * S, z * S, S, S);
        }
      }
    bg.fillStyle = '#ffe9a8';
    for (const it of items) if (seen[Math.round(it.z)]?.[Math.round(it.x)]) bg.fillRect(Math.round(it.x * S + 1), Math.round(it.z * S + 1), 2, 2);
    dirty = false;
  }
  function draw(px, pz, t, yaw) {
    if (dirty) redrawBase();
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(base, 0, 0);
    // what the camera sees
    const [ex, ez] = [px * S + S / 2, pz * S + S / 2];
    const way = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
    g.fillStyle = 'rgba(255, 233, 168, 0.3)';
    g.beginPath();
    g.moveTo(ex, ez);
    g.arc(ex, ez, 34, way - 0.55, way + 0.55);
    g.fill();
    // player marker: the hero's face in the hood, seen from the front
    const P = 2; // canvas pixels per face pixel
    const fx = Math.round(px * S + S / 2 - 4 * P);
    const fy = Math.round(pz * S + S / 2 - 4 * P) + (Math.floor(t * 2) % 2 ? 0 : -1);
    g.fillStyle = '#000';
    g.fillRect(fx - 1, fy - 1, 8 * P + 2, 8 * P + 2);
    FACE.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        g.fillStyle = FACE_COLORS[ch];
        g.fillRect(fx + x * P, fy + y * P, P, P);
      }),
    );
  }
  return { reveal, revealRoom, draw, refresh: () => (dirty = true) };
}
