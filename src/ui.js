import { CONFIG, money, payoutsTotal, monthLabel, statValue } from './config.js';
import { W, H, ROOMS, CORRIDORS, FLOOR, WALL } from './map.js';
import { sfx } from './audio.js';
import { t, tr, getLang, setLang, onLangChange } from './i18n.js';
import { FACTS, randomFact } from './facts.js';
import { logoDataURL } from './logos.js';
import { loadKey, decryptToken, setSessionToken } from './adminkey.js';
import { device, onDeviceChange } from './device.js';
import { iconHTML, STAMPS } from './icons.js';
import { clearOf } from './hud.js';
import { byFirm, ends } from './figures.js';
import { LEGAL, PAGES } from './legal.js';
import { store } from './store.js';

const logoHTML = (s, cls) => {
  const url = logoDataURL(s.icon || s.id);
  return url ? `<img class="${cls}" src="${url}" alt="" />` : cls === 'logo-big' ? '<div class="gem"></div>' : '<i></i>';
};

const $ = (s) => document.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------------- Panels ----------------
let onCloseCb = null;
let lastFocus = null;
let rerender = null; // re-draws the open panel when the language changes

export function isPanelOpen() {
  return !$('#panel').hidden;
}

/** `skin`: 'paper' for what is written, 'screen' for the PC, 'stone' for the rest. Their colours are at "Panel" in style.css. */
export function openPanel(title, html, { onClose, wide = false, icon, skin = 'stone', accent = '', after } = {}) {
  const p = $('#panel');
  const box = p.querySelector('.panel-box');
  if (p.hidden) lastFocus = document.activeElement;
  $('#panel-title').textContent = title;
  $('#panel-icon').innerHTML = iconHTML(icon);
  $('#panel-body').innerHTML = html;
  box.classList.toggle('wide', wide);
  p.dataset.skin = skin;
  p.style.setProperty('--accent', accent); // none: the one of the skin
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
export function panel(render) {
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
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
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
export function controlsHTML(whirl) {
  if (device.touch) return `<div class="controls">${[...t('controlsTouch'), ...(whirl ? [t('whirl')[0]] : [])].map((l) => `<div>\u25B8 ${l}</div>`).join('')}</div>`;
  const c = t('controls');
  return `<div class="controls">
      <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> <kbd>←</kbd><kbd>→</kbd> ${c[0]}</div>
      <div><kbd>SHIFT</kbd> ${c[3]}</div>
      <div><kbd>D</kbd><kbd>D</kbd> ${c[11]}</div>
      <div><kbd>M</kbd> ${c[4]}</div>
      <div><kbd>CLICK</kbd> ${c[1]}</div>
      <div><kbd>E</kbd> ${c[2]}</div>
      <div><kbd>${c[10]}</kbd> ${c[9]}</div>
      ${whirl ? `<div><kbd>${c[10]}</kbd> ${t('whirl')[1]}</div>` : ''}
      <div><kbd>${c[7]}</kbd> <kbd>Q</kbd><kbd>R</kbd> ${c[5]}</div>
      <div><kbd>${c[8]}</kbd> ${c[6]}</div>
    </div>`;
}

// each room: the object a visitor is taken to, and its icon
const PLACES = { entrance: ['welcome', 'scroll'], treasury: ['chest', 'chest'], bio: ['bio', 'book'], social: ['portal', 'portal'], trophies: ['trophies', 'trophy'], shrine: ['sword', 'cherry'], forge: ['anvil', 'anvil'], observatory: ['telescope', 'telescope'] };
const roomButton = (id, small, attributes = '') =>
  `<button data-go="${PLACES[id][0]}"${attributes}>${iconHTML(PLACES[id][1])}<span>${t('rooms')[id]}<small>${small}</small></span></button>`;
/** The buttons of the open panel that lead somewhere: to another panel, or on foot to an object. */
const leads = (go) =>
  $('#panel-body')
    .querySelectorAll('[data-go]')
    .forEach((b) =>
      b.addEventListener('click', () => {
        if (b.dataset.go === 'legal') return showLegal(PAGES[0]);
        if (b.dataset.go === 'admin') return showAdminLogin();
        closePanel();
        go(b.dataset.go);
      }),
    );

/** `whirl`: the visitor has learnt the spinning stroke. */
export const showWelcome = panel((go, whirl) => {
  openPanel(
    t('welcomeTitle'),
    `<p class="lead">${t('welcomeLead')(esc(CONFIG.name))}</p>
     <div class="menu rooms">${Object.entries(t('welcomeRooms'))
       .map(([id, what]) => roomButton(id, what))
       .join('')}</div>
     <p class="rumour">${iconHTML('katana')}${t('welcomeRumour')}</p>
     ${controlsHTML(whirl)}`,
    { icon: 'scroll', skin: 'paper', after: () => leads(go) },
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
    { icon: 'book', skin: 'paper' },
  );
});

export const showPerformance = panel((onClose) => {
  const p = CONFIG.performance;
  const curve = p.equity || [];
  const hasCurve = curve.length > 1;
  const [from, to] = ends(tr(p.period));
  const payouts = p.payouts || [];
  openPanel(
    t('performanceTitle'),
    `${payouts.length ? `<div class="sum">${iconHTML('coin')}<div>${t('payoutsTotal')}<b>${esc(money(payoutsTotal()))}</b></div></div>` : ''}
     <div class="stats" style="--cols:${p.stats.length % 3 === 0 || p.stats.length > 4 ? 3 : Math.min(p.stats.length, 2)}">${p.stats
       .map((s) => `<div class="stat ${esc(s.tone || '')}"><span>${esc(tr(s.label))}</span><b>${esc(statValue(s.value))}</b></div>`)
       .join('')}</div>
     <figure class="curve">${
       hasCurve
         ? `<div class="drawn"><canvas class="equity" width="300" height="110" role="img" aria-label="${t('equityAria')}"></canvas></div>`
         : ''
     }<figcaption><span>${esc(from)}</span><span>${esc(to)}</span></figcaption></figure>
     <h3>${t('payoutsTitle')}</h3>
     ${
       payouts.length
         ? byFirm(payouts)
             .map(
               ([firm, rows]) =>
                 `<h4>${esc(firm)}</h4><ul class="payouts">${rows
                   .map((x) => `<li><span>${esc(monthLabel(x.date))}</span><b>${esc(money(x.amount))}</b></li>`)
                   .join('')}</ul>`,
             )
             .join('')
         : `<p class="muted empty">${t('payoutsEmpty')}</p>`
     }
     <p class="disclaimer">${esc(tr(p.disclaimer))}</p>`,
    { onClose, wide: true, icon: 'chest', after: () => hasCurve && drawEquity($('#panel-body canvas.equity'), curve) },
  );
});

// Random market anecdote from an object in the world
const FACT_SKIN = { books: 'paper', trading: 'screen' };
export const showFact = (cat, onAnother) => drawFact(cat, randomFact(cat), onAnother);
const drawFact = panel((cat, fact, onAnother) => {
  const c = FACTS[cat];
  openPanel(
    tr(c.title),
    `<div class="fact"><p>${esc(tr(fact))}</p></div>
     <button class="btn-row" id="fact-next">${t('another')} &raquo;</button>`,
    {
      icon: c.icon,
      skin: FACT_SKIN[cat],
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
      icon: 'book',
      skin: 'paper',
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
    { icon: 'portal', accent: s.color },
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
    { icon: 'portal', accent: '#b48cff' },
  );
});

// The map as buttons: a tap on a room walks there. `knows(room)`: is it on the map? The secret ones are there once they are found.
const plan = ROOMS.reduce((a, r) => ({ x0: Math.min(a.x0, r.x0), z0: Math.min(a.z0, r.z0), x1: Math.max(a.x1, r.x1), z1: Math.max(a.z1, r.z1) }));
const onPlan = ({ x0, z0, x1, z1 }) => {
  const [w, h] = [plan.x1 - plan.x0 + 1, plan.z1 - plan.z0 + 1].map((n) => 100 / n);
  return `left:${(x0 - plan.x0) * w}%;top:${(z0 - plan.z0) * h}%;width:${(x1 - x0 + 1) * w}%;height:${(z1 - z0 + 1) * h}%`;
};
export const showMenu = panel((go, knows) => {
  const m = t('menuItems');
  openPanel(
    t('menuTitle'),
    `<div class="menu">
       <p>${t('menuBody')}</p>
       <div class="map" style="aspect-ratio:${plan.x1 - plan.x0 + 1}/${plan.z1 - plan.z0 + 1}">
         ${CORRIDORS.filter(knows).map((c) => `<i style="${onPlan(c)}"></i>`).join('')}
         ${ROOMS.filter(knows)
           .map((r) => roomButton(r.id, m[r.id], ` class="${visited.has(r.id) ? '' : 'new'}"${r.id === currentRoomId ? ' aria-current="location"' : ''} style="${onPlan(r)};--c:${r.color}"`))
           .join('')}
       </div>
       <button data-go="legal">${iconHTML('shield')}${m.legal}</button>
       <button data-go="admin" class="quiet">${m.admin}</button>
     </div>`,
    { icon: 'map', after: () => leads(go) },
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
    { wide: true, icon: 'shield', after: showAnswer },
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
      icon: 'shield',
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
const visited = new Set();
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
const news = []; // the lines that wait for their moment
let speaking = false;
/** A line in large letters that goes away by itself. Two never cover each other: it waits for the one before, and for an open panel to close. */
export function toast(text, seconds = 1.6) {
  news.push([text, seconds]);
  if (!speaking) tellNews();
}
function tellNews() {
  speaking = news.length > 0;
  if (!speaking) return;
  if (isPanelOpen()) return setTimeout(tellNews, 300);
  const [text, seconds] = news.shift();
  inTheAir(text, seconds);
  setTimeout(tellNews, seconds * 1000 + 100);
}
function inTheAir(text, seconds = 1.6) {
  const el = $('#room-toast');
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth;
  el.style.setProperty('animation-duration', `${seconds}s`, 'important'); // also over the one of prefers-reduced-motion
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), seconds * 1000);
}
export function roomToast(id) {
  currentRoomId = id;
  if (visited.size && !speaking) inTheAir(t('rooms.' + id)); // not the first room: its name is on the plate, and the sign of the house is there
  visited.add(id);
  $('#hud-room').textContent = t('rooms.' + id);
}

/**
 * A coin flies from a point of the screen to the counter, which counts it when it arrives. Nothing is shown before the first one.
 * `goal`: how many make the heap of gold grow, or null when it cannot grow any more.
 */
export function takeCoin(n, from, goal, calm, what = 'coin') {
  const el = $(`#hud-${what}s`);
  if (el.hidden) el.innerHTML = `${iconHTML(what)}<b>0</b><span></span>`;
  el.hidden = false;
  const count = () => {
    el.querySelector('img').alt = t(what + 's');
    el.querySelector('b').textContent = n;
    el.querySelector('span').textContent = goal ? `/ ${goal}` : '';
  };
  if (calm) return count();
  const to = el.querySelector('.px-ico').getBoundingClientRect();
  const coin = document.createElement('div');
  coin.className = 'coin-fly';
  coin.innerHTML = iconHTML(what);
  document.body.append(coin);
  const at = ({ x, y }) => ({ transform: `translate(${x}px, ${y}px)` });
  coin.animate([at({ x: from.x - 9, y: from.y - 9 }), at(to)], { duration: 380, easing: 'cubic-bezier(0.55, 0, 0.8, 0.6)' }).onfinish = () => {
    coin.remove();
    count();
    el.animate([{ translate: '0 0' }, { translate: '0 -2px' }, { translate: '0 0' }], 130);
  };
}

/** The parts of the screen that the HUD takes now. */
export const hudBoxes = () =>
  ['.hud-id', '.hud-right', '#lang', '#stick', '#btn-strike', '#btn-action', '#room-toast.show'].map((s) => $(s)?.getBoundingClientRect()).filter((b) => b?.width);

const sizes = new Map(); // measured only when the words change
/** Writes a small sign near a point of the screen: always whole, and never over the keys (`taken`, from hudBoxes). */
function hang(el, words, text, at, taken) {
  if (el.hidden || words.textContent !== text) {
    el.hidden = false;
    words.textContent = text;
    sizes.set(el, [el.offsetWidth, el.offsetHeight]);
  }
  const [w, h] = sizes.get(el);
  const [x, y] = clearOf(taken, at.x - w / 2, at.y - h, w, h, window.innerWidth, window.innerHeight);
  const tr = `translate(${x}px, ${y}px)`;
  if (el.style.transform !== tr) el.style.transform = tr;
}

export function setPrompt(text, at, touch, taken) {
  const p = $('#prompt');
  if (!text) {
    p.hidden = true;
    return;
  }
  const kbd = p.querySelector('kbd');
  const key = touch ? 'A' : 'E';
  if (kbd.textContent !== key) kbd.textContent = key;
  hang(p, p.querySelector('span'), text, at, taken);
}

/** Shows one of the hints for fingers: beside its key (style.css), or over a point of the screen. */
export function setHint(name, at, taken) {
  const el = $('#hint');
  if (!name) {
    el.hidden = true;
    return;
  }
  const text = t('hints.' + name);
  if (el.dataset.hint !== name) {
    el.dataset.hint = name;
    el.style.transform = '';
    el.hidden = true; // to be measured again: each has its own shape
  }
  if (at) return hang(el, el, text, at, taken);
  el.hidden = false;
  if (el.textContent !== text) el.textContent = text;
}

// ---------------- Minimap (fog of war) ----------------
const FACE = ['DDHHHHDD', 'DHHHHHHD', 'HHDDDDHH', 'HDSSSSDH', 'HDWSSWDH', 'HDCCCCDH', 'HHCCCCHH', 'WWHHHHWW'];
const FACE_COLORS = { H: '#5d60a0', D: '#23254c', S: '#80594f', C: '#363c72', W: '#e6ecff' };
export function createMinimap(grid, items) {
  const c = $('#minimap');
  const S = 4;
  const ROWS = 27; // of the map in sight: the others come as the hero goes there
  c.width = W * S;
  c.height = ROWS * S;
  const g = c.getContext('2d');
  // explored map is drawn once into an offscreen layer and only redrawn when it changes
  const base = document.createElement('canvas');
  base.width = c.width;
  base.height = H * S;
  const bg = base.getContext('2d');
  const roomColor = Object.fromEntries(ROOMS.map((r) => [r.id, r.color]));
  const seen = Array.from({ length: H }, () => new Array(W).fill(false));
  let dirty = true;
  let drawn; // what the last picture showed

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
    dirty = true; // its stamp
  }
  /** One of the 8x8 stamps in the middle of a room. */
  function stamp(name, r, colour) {
    const [left, top] = [((r.x0 + r.x1 + 1) * S) / 2 - 8, ((r.z0 + r.z1 + 1) * S) / 2 - 8];
    bg.fillStyle = colour;
    STAMPS[name].forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && bg.fillRect(left + x * 2, top + y * 2, 2, 2)));
  }
  function redrawBase() {
    bg.clearRect(0, 0, base.width, base.height);
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        if (!seen[z][x]) continue;
        const v = grid.cells[z][x];
        if (v === FLOOR) {
          const rid = grid.room[z][x];
          bg.fillStyle = rid ? roomColor[rid] : '#7a7394';
          bg.fillRect(x * S, z * S, S, S);
        } else if (v === WALL) {
          bg.fillStyle = '#3a3157';
          bg.fillRect(x * S, z * S, S, S);
        }
      }
    for (const r of ROOMS) {
      if (!grid.knows(r)) continue; // nobody hears of a secret room before it is found
      if (visited.has(r.id)) {
        stamp(PLACES[r.id][1], r, '#1d1236');
        continue;
      }
      stamp('unknown', r, '#c9bdea');
      bg.strokeStyle = '#8f7dc9';
      bg.lineWidth = 2;
      bg.setLineDash([2, 2]);
      bg.strokeRect(r.x0 * S + 1, r.z0 * S + 1, (r.x1 - r.x0 + 1) * S - 2, (r.z1 - r.z0 + 1) * S - 2);
    }
    bg.fillStyle = '#ffe9a8';
    for (const it of items) if (!it.secret && seen[Math.round(it.z)]?.[Math.round(it.x)]) bg.fillRect(Math.round(it.x * S + 1), Math.round(it.z * S + 1), 2, 2);
    dirty = false;
  }
  function draw(px, pz, t, yaw) {
    const all = ((Math.round(px * S) * 512 + Math.round(pz * S)) * 512 + Math.round(yaw * 40)) * 2 + (device.phone ? 0 : Math.floor(t * 2) % 2);
    if (all === drawn && !dirty) return; // the hero stands still
    drawn = all;
    if (dirty) redrawBase();
    const up = Math.round(Math.min(H - ROWS, Math.max(0, pz + 0.5 - ROWS / 2)) * S);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.translate(0, -up);
    g.drawImage(base, 0, 0);
    // what the camera sees
    const [ex, ez] = [px * S + S / 2, pz * S + S / 2];
    const way = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
    g.fillStyle = 'rgba(255, 233, 168, 0.3)';
    g.beginPath();
    g.moveTo(ex, ez);
    g.arc(ex, ez, 34, way - 0.55, way + 0.55);
    g.fill();
    // on a phone a face would be one millimetre wide: an arrow says more
    if (device.phone) {
      g.save();
      g.translate(ex, ez);
      g.rotate(way);
      g.beginPath();
      for (const [x, z] of [[9, 0], [-6, 7], [-3, 0], [-6, -7]]) g.lineTo(x, z);
      g.closePath();
      g.lineWidth = 4;
      g.strokeStyle = '#150a2b';
      g.stroke();
      g.fillStyle = '#ffd257';
      g.fill();
      return g.restore();
    }
    // player marker: the hero's face in the hood, seen from the front
    const P = 2; // canvas pixels per face pixel
    const fx = Math.round(px * S + S / 2 - 4 * P);
    const fy = Math.round(pz * S + S / 2 - 4 * P) + (Math.floor(t * 2) % 2 ? 0 : -1);
    for (const [colour, line] of [['#150a2b', 4], ['#ffd257', 2]]) {
      g.fillStyle = colour;
      g.fillRect(fx - line, fy - line, 8 * P + line * 2, 8 * P + line * 2);
    }
    FACE.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        g.fillStyle = FACE_COLORS[ch];
        g.fillRect(fx + x * P, fy + y * P, P, P);
      }),
    );
  }
  return { reveal, revealRoom, draw, refresh: () => (dirty = true) };
}
