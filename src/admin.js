// Admin page: edit src/content.json with a form, preview it in the dungeon, then save
// (dev server) or publish (GitHub commit → automatic redeploy).
import './admin.css';
import original from './content.json';
import { drawEquity, flagCanvas } from './ui.js';
import { LOGO_IDS } from './logos.js';
import { encryptToken, decryptToken, loadKey, KEY_PATH, getSessionToken, setSessionToken } from './adminkey.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DRAFT_KEY = 'vkeq-admin-draft';
const GH_KEY = 'vkeq-gh';
const MAX_SOCIALS = 6;

const load = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch {
    return null;
  }
};
const store = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

// A draft is only reused if it was started from the content that is live now.
const hash = (str) => {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return h;
};
const baseOf = () => hash(JSON.stringify(original));
const savedDraft = load(DRAFT_KEY);
let state = savedDraft?.base === baseOf() && savedDraft.data ? savedDraft.data : structuredClone(original);
const saveDraft = () => store(DRAFT_KEY, { base: baseOf(), data: state });
let dirty = JSON.stringify(state) !== JSON.stringify(original);

// ---------- path helpers ----------
const get = (path) => path.split('.').reduce((o, k) => o?.[k], state);
function set(path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const obj = keys.reduce((o, k) => (o[k] ??= {}), state);
  obj[last] = value;
}

// ---------- field builders ----------
const flag = (code) => `<span class="a-flag" data-flag="${code}"></span>`;
function field(label, path, { type = 'text', kind = '', rows = 0, ph = '', hint = '' } = {}) {
  let v = get(path);
  if (kind === 'paras') v = (v || []).join('\n\n');
  if (kind === 'numbers') v = (v || []).join(', ');
  const attrs = `data-path="${path}" data-kind="${kind}" data-type="${type}" placeholder="${esc(ph)}"`;
  const input = rows
    ? `<textarea rows="${rows}" ${attrs}>${esc(v)}</textarea>`
    : `<input type="${type}" value="${esc(v)}" ${attrs} ${type === 'number' ? 'step="any"' : ''}/>`;
  return `<label class="a-field"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ''}</label>`;
}
function bi(label, path, opts = {}) {
  return `<div class="a-bi">
    ${field(`${flag('en')} ${label}`, path + '.en', opts)}
    ${field(`${flag('it')} ${label}`, path + '.it', opts)}
  </div>`;
}
function listTools(path, i, n) {
  return `<div class="a-tools">
    <button data-up="${path}" data-i="${i}" ${i === 0 ? 'disabled' : ''} title="Su">&#9650;</button>
    <button data-down="${path}" data-i="${i}" ${i === n - 1 ? 'disabled' : ''} title="Giù">&#9660;</button>
    <button data-del="${path}" data-i="${i}" class="del" title="Elimina">&#10005;</button>
  </div>`;
}
const section = (id, title, body, open = false) =>
  `<details class="a-sec" id="sec-${id}" ${open ? 'open' : ''}><summary>${title}</summary><div class="a-body">${body}</div></details>`;

const TEMPLATES = {
  'bio.facts': () => ({ label: { en: '', it: '' }, value: { en: '', it: '' } }),
  'performance.stats': () => ({ label: { en: '', it: '' }, value: '', tone: '' }),
  'performance.payouts': () => ({ firm: '', amount: 0, date: new Date().toISOString().slice(0, 7) }),
  'home.tracks': () => ({ title: '', artist: '', url: '' }),
  socials: () => ({ id: 'link' + Date.now().toString(36), icon: 'instagram', label: '', handle: '', url: 'https://', color: '#ffffff' }),
};

// ---------- render ----------
const openSecs = new Set(['payouts', 'socials']);
function render() {
  document.querySelectorAll('details.a-sec').forEach((d) => (d.open ? openSecs.add(d.id.slice(4)) : openSecs.delete(d.id.slice(4))));
  const p = state.performance;
  const total = p.payouts.reduce((a, x) => a + (Number(x.amount) || 0), 0);
  const cur = state.currency || 'USD';
  const fmt = money;

  const payouts = p.payouts
    .map(
      (x, i) => `<div class="a-item a-payout">
        ${field('Mese', `performance.payouts.${i}.date`, { type: 'month' })}
        ${field('Prop firm / broker', `performance.payouts.${i}.firm`, { ph: 'es. Prop Firm' })}
        ${field(`Importo (${cur})`, `performance.payouts.${i}.amount`, { type: 'number' })}
        ${listTools('performance.payouts', i, p.payouts.length)}
      </div>`,
    )
    .join('');

  const stats = p.stats
    .map(
      (s, i) => `<div class="a-item">
        ${bi('Etichetta', `performance.stats.${i}.label`)}
        <div class="a-bi">
          ${field('Valore', `performance.stats.${i}.value`, { ph: '+$48,250', hint: '<code>auto:payouts</code> = numero payout · <code>auto:payoutsTotal</code> = totale payout' })}
          <label class="a-field"><span>Colore</span>
            <select data-path="performance.stats.${i}.tone">
              ${[['', 'Normale'], ['good', 'Verde (positivo)'], ['bad', 'Rosso (negativo)']]
                .map(([v, l]) => `<option value="${v}" ${s.tone === v ? 'selected' : ''}>${l}</option>`)
                .join('')}
            </select></label>
        </div>
        ${listTools('performance.stats', i, p.stats.length)}
      </div>`,
    )
    .join('');

  const facts = state.bio.facts
    .map(
      (f, i) => `<div class="a-item">
        ${bi('Etichetta', `bio.facts.${i}.label`)}
        ${bi('Valore', `bio.facts.${i}.value`)}
        ${listTools('bio.facts', i, state.bio.facts.length)}
      </div>`,
    )
    .join('');

  const socials = state.socials
    .map(
      (s, i) => `<div class="a-item">
        <div class="a-bi three">
          ${field('Nome', `socials.${i}.label`, { ph: 'YouTube' })}
          ${field('Handle', `socials.${i}.handle`, { ph: '@vkeq' })}
          ${field('Colore cristallo', `socials.${i}.color`, { type: 'color' })}
        </div>
        <div class="a-bi">
          ${field('Link', `socials.${i}.url`, { type: 'url', ph: 'https://' })}
          <label class="a-field"><span>Logo 3D</span>
            <select data-path="socials.${i}.icon">${LOGO_IDS.map((id) => `<option value="${id}" ${s.icon === id ? 'selected' : ''}>${id}</option>`).join('')}
              <option value="" ${!s.icon ? 'selected' : ''}>cristallo semplice</option>
            </select></label>
        </div>
        ${listTools('socials', i, state.socials.length)}
      </div>`,
    )
    .join('');

  // the tracklist in the car stereo of the new front page (vkeq-home)
  const tracks = (state.home?.tracks || [])
    .map(
      (t, i, all) => `<div class="a-item">
        <div class="a-bi">${field('Titolo', `home.tracks.${i}.title`)}${field('Artista', `home.tracks.${i}.artist`)}</div>
        ${field('Link del brano', `home.tracks.${i}.url`, { ph: 'https://open.spotify.com/track/…' })}
        ${listTools('home.tracks', i, all.length)}
      </div>`,
    )
    .join('');

  $('#a-main').innerHTML = [
    section(
      'payouts',
      `Payout <em>${p.payouts.length} · ${fmt(total)}</em>`,
      `${payouts}<button class="a-add" data-add="performance.payouts">+ Aggiungi payout</button>`,
    ),
    section(
      'socials',
      `Social <em>${state.socials.length}/${MAX_SOCIALS}</em>`,
      `${socials}${state.socials.length < MAX_SOCIALS ? '<button class="a-add" data-add="socials">+ Aggiungi social</button>' : '<p class="muted">Massimo 6 social (uno per piedistallo).</p>'}`,
    ),
    section(
      'home',
      'Nuovo sito',
      `${bi('Scritta sotto il nome', 'home.subtitle', { ph: 'Orderflow trader' })}
       <h3>Tracklist</h3>
       <p class="muted">Brani fissi nell’autoradio, prima di quelli più ascoltati su Last.fm. Se ne vedono al massimo 8.</p>
       ${tracks}<button class="a-add" data-add="home.tracks">+ Aggiungi brano</button>`,
    ),
    section(
      'stats',
      'Statistiche',
      `${bi('Periodo', 'performance.period', { ph: 'Jan 2025 – Oct 2025' })}${stats}<button class="a-add" data-add="performance.stats">+ Aggiungi statistica</button>`,
    ),
    section('bio', 'Chi sono', `${field('Iniziale avatar', 'bio.avatarInitial')}${bi('Paragrafi (riga vuota = nuovo paragrafo)', 'bio.paragraphs', { kind: 'paras', rows: 7 })}<h3>Info rapide</h3>${facts}<button class="a-add" data-add="bio.facts">+ Aggiungi info</button>`),
    section(
      'general',
      'Generale',
      `<div class="a-bi">${field('Nome', 'name')}${field('Email contatti', 'contactEmail', { type: 'email' })}</div>
       <p class="muted">Email, Discord e TikTok sono scritti a parte anche nelle pagine Privacy e Contatti (<code>src/legal.js</code>): se li cambi qui, vanno cambiati anche lì.</p>
       ${bi('Sottotitolo', 'tagline')}
       <label class="a-field"><span>Valuta</span><select data-path="currency">${['USD', 'EUR', 'GBP']
         .map((c) => `<option ${cur === c ? 'selected' : ''}>${c}</option>`)
         .join('')}</select></label>
       ${bi('Disclaimer', 'performance.disclaimer', { rows: 3 })}`,
    ),
    section(
      'equity',
      'Equity curve',
      `${field('Saldo cumulativo, un valore per giorno (separati da virgola o a capo)', 'performance.equity', { kind: 'numbers', rows: 5 })}
       <canvas id="a-eq" width="300" height="90"></canvas>
       <p class="muted">Puoi incollare direttamente una colonna da Excel / Google Sheets.</p>
       <p class="muted">Sul nuovo sito gli importi giorno per giorno compaiono solo se l'ultimo valore è uguale al P&amp;L netto.</p>`,
    ),
  ].join('');

  document.querySelectorAll('details.a-sec').forEach((d) => {
    if (openSecs.has(d.id.slice(4))) d.open = true;
  });
  document.querySelectorAll('.a-flag').forEach((el) => el.appendChild(flagCanvas(el.dataset.flag)));
  drawEquity($('#a-eq'), (state.performance.equity || []).map(Number).filter((n) => !Number.isNaN(n)));
  updateStatus();
}

// ---------- events ----------
$('#a-main').addEventListener('input', (e) => {
  const el = e.target.closest('[data-path]');
  if (!el) return;
  let v = el.value;
  const kind = el.dataset.kind;
  if (kind === 'paras') v = v.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  else if (kind === 'numbers')
    v = v
      .split(/[\s,;]+/)
      .map((s) => s.replace(/[^0-9.\-]/g, ''))
      .filter((s) => s !== '' && s !== '-')
      .map(Number);
  else if (el.dataset.type === 'number') v = v === '' ? 0 : Number(v);
  set(el.dataset.path, v);
  changed();
  if (el.dataset.path === 'currency') render();
  if (kind === 'numbers') drawEquity($('#a-eq'), v);
});
$('#a-main').addEventListener('change', (e) => {
  if (e.target.closest('[data-path]')) summaries();
});

// Update section headers (payout count / total) without rebuilding the form.
function summaries() {
  const p = state.performance;
  const total = p.payouts.reduce((a, x) => a + (Number(x.amount) || 0), 0);
  const em = document.querySelector('#sec-payouts summary em');
  if (em) em.textContent = `${p.payouts.length} · ${money(total)}`;
}
const money = (n) =>
  (Number(n) || 0).toLocaleString('it-IT', { style: 'currency', currency: state.currency || 'USD', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
$('#a-main').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const i = Number(b.dataset.i);
  if (b.dataset.add) {
    const path = b.dataset.add;
    if (!get(path)) set(path, []);
    get(path).push(TEMPLATES[path]());
    openSecs.add(b.closest('details').id.slice(4));
  } else if (b.dataset.del) {
    if (!confirm('Eliminare questa voce?')) return;
    get(b.dataset.del).splice(i, 1);
  } else if (b.dataset.up || b.dataset.down) {
    const list = get(b.dataset.up || b.dataset.down);
    const j = b.dataset.up ? i - 1 : i + 1;
    [list[i], list[j]] = [list[j], list[i]];
  } else return;
  changed();
  render();
});

function changed() {
  dirty = JSON.stringify(state) !== JSON.stringify(original);
  saveDraft();
  updateStatus();
}

let statusMsg = '';
function updateStatus(msg) {
  if (msg !== undefined) statusMsg = msg;
  const el = $('#a-status');
  el.innerHTML = statusMsg || (dirty ? 'Modifiche non pubblicate (salvate come bozza in questo browser).' : 'Nessuna modifica. I contenuti sono quelli online.');
  el.className = dirty ? 'dirty' : '';
}
const flash = (msg, ms = 6000) => {
  updateStatus(msg);
  setTimeout(() => updateStatus(''), ms);
};

function validate() {
  const errs = [];
  state.performance.payouts.forEach((p, i) => {
    if (!/^\d{4}-\d{2}$/.test(p.date)) errs.push(`Payout ${i + 1}: mese mancante`);
    if (!(Number(p.amount) >= 0)) errs.push(`Payout ${i + 1}: importo non valido`);
  });
  state.socials.forEach((s, i) => {
    if (!/^(https?:\/\/|mailto:)/.test(s.url)) errs.push(`Social ${i + 1}: il link deve iniziare con https://`);
  });
  (state.home?.tracks || []).forEach((t, i) => {
    if (!t.title?.trim()) errs.push(`Brano ${i + 1}: manca il titolo`);
    if (t.url && !/^https?:\/\//.test(t.url)) errs.push(`Brano ${i + 1}: il link deve iniziare con https://`);
  });
  if (!(state.performance.equity || []).length) errs.push('Equity curve vuota');
  if (errs.length) alert('Da sistemare prima di continuare:\n\n' + errs.join('\n'));
  return !errs.length;
}

// Preview: open the dungeon with the draft
$('#a-preview').addEventListener('click', () => {
  saveDraft();
  window.open('./?draft=1', 'vkeq-preview');
});

$('#a-save').addEventListener('click', async () => {
  if (!validate()) return;
  const r = await fetch('/__admin/save', { method: 'POST', body: JSON.stringify(state) });
  if (r.ok) {
    Object.assign(original, structuredClone(state));
    changed();
    flash('Salvato in <code>src/content.json</code>. Il sito in locale si è aggiornato.');
  } else flash('Errore nel salvataggio: ' + esc(await r.text()));
});

// ---------- GitHub publishing ----------
// Repo settings live in localStorage; the token only in sessionStorage (this tab), unlocked
// either with the admin password (encrypted key in the repo) or by pasting the token.
const ghSettings = () => {
  const saved = load(GH_KEY) || {};
  delete saved.token; // older versions kept the token here
  return { repo: 'vkeq/vkeq_website', branch: 'main', path: 'src/content.json', ...saved, token: getSessionToken() };
};
const saveGh = ({ token, ...rest }) => {
  store(GH_KEY, rest);
  if (token !== undefined) setSessionToken(token);
};
function openGh() {
  const d = $('#a-gh');
  const s = ghSettings();
  for (const k of ['repo', 'branch', 'path', 'token']) d.querySelector(`[name=${k}]`).value = s[k] || '';
  d.showModal();
  return new Promise((res) =>
    d.addEventListener(
      'close',
      () => {
        if (d.returnValue === 'ok') {
          const v = {};
          for (const k of ['repo', 'branch', 'path', 'token']) v[k] = d.querySelector(`[name=${k}]`).value.trim();
          saveGh(v);
          res(true);
        } else res(false);
      },
      { once: true },
    ),
  );
}
const b64 = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};
// Create or update one file in the repository with a commit.
async function putFile(path, text, message) {
  const s = ghSettings();
  const api = `https://api.github.com/repos/${s.repo}/contents/${path}`;
  const headers = { Authorization: `Bearer ${s.token}`, Accept: 'application/vnd.github+json' };
  const cur = await fetch(`${api}?ref=${encodeURIComponent(s.branch)}`, { headers });
  if (!cur.ok && cur.status !== 404) throw new Error(`lettura file: ${cur.status}`);
  const sha = cur.ok ? (await cur.json()).sha : undefined;
  const put = await fetch(api, { method: 'PUT', headers, body: JSON.stringify({ message, content: b64(text), branch: s.branch, sha }) });
  if (put.status === 403 || put.status === 404)
    throw new Error(
      'il token non ha il permesso di scrivere su questo repository. Su GitHub modifica il token: Repository access → "Only select repositories" con ' +
        s.repo +
        ', e in Repository permissions imposta "Contents" su "Read and write". Poi premi di nuovo Pubblica',
    );
  if (!put.ok) throw new Error(`${put.status} ${(await put.json().catch(() => ({}))).message || ''}`);
}

$('#a-publish').addEventListener('click', async () => {
  if (!validate()) return;
  if (!ghSettings().token && !(await openGh())) return;
  const s = ghSettings();
  if (!s.token) return;
  if (!confirm(`Pubblicare le modifiche su ${s.repo} (${s.branch})?`)) return;
  updateStatus('Pubblicazione in corso…');
  try {
    await putFile(s.path, JSON.stringify(state, null, 2) + '\n', 'Update site content from admin');
    Object.assign(original, structuredClone(state));
    changed();
    flash('Pubblicato! Il sito online si aggiornerà tra 1-2 minuti.', 10000);
  } catch (e) {
    flash('Pubblicazione non riuscita: ' + esc(e.message) + '.', 20000);
  }
});

// Set / change the admin password: encrypts the current token and commits public/admin-key.json.
function openPassword() {
  if (!ghSettings().token) {
    alert('Per impostare la password devi prima accedere con il token GitHub.');
    return;
  }
  const d = $('#a-pw');
  d.querySelector('[name=p1]').value = '';
  d.querySelector('[name=p2]').value = '';
  d.querySelector('.a-err').textContent = '';
  d.showModal();
}
$('#a-pw form').addEventListener('submit', async (e) => {
  const d = $('#a-pw');
  if (e.submitter?.value !== 'ok') return;
  e.preventDefault();
  const p1 = d.querySelector('[name=p1]').value;
  const p2 = d.querySelector('[name=p2]').value;
  const err = d.querySelector('.a-err');
  if (p1.length < 12) return (err.textContent = 'Usa almeno 12 caratteri (meglio una frase lunga).');
  if (p1 !== p2) return (err.textContent = 'Le due password non coincidono.');
  err.textContent = 'Salvataggio…';
  try {
    const blob = await encryptToken(ghSettings().token, p1);
    await putFile(KEY_PATH, JSON.stringify(blob, null, 2) + '\n', 'Update admin password');
    d.close();
    flash('Password salvata. Tra 1-2 minuti funzionerà dal lucchetto in basso a destra del sito.', 10000);
  } catch (ex) {
    err.textContent = 'Errore: ' + ex.message;
  }
});

// More menu
$('#a-more').addEventListener('click', (e) => {
  e.stopPropagation();
  $('#a-menu').hidden = !$('#a-menu').hidden;
});
document.addEventListener('click', () => ($('#a-menu').hidden = true));
$('#a-menu').addEventListener('click', async (e) => {
  const act = e.target.dataset.act;
  if (act === 'download') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    a.download = 'content.json';
    a.click();
  } else if (act === 'import') $('#a-file').click();
  else if (act === 'reset') {
    if (!confirm('Annullare tutte le modifiche non pubblicate?')) return;
    state = structuredClone(original);
    changed();
    render();
  } else if (act === 'github') openGh();
  else if (act === 'password') openPassword();
  else if (act === 'logout') {
    setSessionToken('');
    location.href = './';
  }
});
$('#a-file').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data.performance || !data.bio) throw new Error('file non valido');
    state = data;
    changed();
    render();
    flash('JSON importato.');
  } catch (err) {
    alert('Impossibile importare: ' + err.message);
  }
  e.target.value = '';
});
window.addEventListener('beforeunload', (e) => {
  if (dirty) e.preventDefault();
});

// ---------- Login ----------
// Live site: password (decrypts the publishing token) or, the first time, the GitHub token itself.
// Local dev server: no login needed for saving to disk.
async function checkToken(repo, token) {
  const r = await fetch(`https://api.github.com/repos/${repo}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(r.status === 404 ? 'Repository non trovato o token senza accesso.' : `Token non valido (${r.status}).`);
  const info = await r.json();
  if (!info.permissions?.push) throw new Error('Il token può leggere ma non scrivere: dai il permesso "Contents: Read and write".');
  return info;
}

function enter() {
  document.querySelector('.a-actions').hidden = false;
  render();
}

function showLogin({ key = null, mode = key ? 'password' : 'token', error = '' } = {}) {
  document.querySelector('.a-actions').hidden = true;
  const s = ghSettings();
  $('#a-status').textContent = '';
  const pw = mode === 'password';
  $('#a-main').innerHTML = `
    <form class="a-login" id="a-login">
      <h2>Accesso admin</h2>
      ${
        pw
          ? `<label class="a-field"><span>Password</span><input id="l-pass" type="password" autocomplete="current-password" required /></label>`
          : `<p>Prima volta: accedi con il token GitHub. Serve un token <b>fine-grained</b> con permesso
               <b>Contents: Read and write</b> solo su questo repository.
               <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Crea un token</a></p>
             <label class="a-field"><span>Repository</span><input id="l-repo" value="${esc(s.repo)}" /></label>
             <label class="a-field"><span>Token</span><input id="l-token" type="password" autocomplete="off" placeholder="github_pat_..." required /></label>
             <p class="muted">Dopo l'accesso, dal menu <b>&#8942; → Imposta password</b> scegli la password che userai dal lucchetto del sito.</p>`
      }
      ${error ? `<p class="a-err">${esc(error)}</p>` : ''}
      <button class="a-btn gold" type="submit">Accedi</button>
      ${key ? `<p><a href="#" id="l-switch">${pw ? 'Accedi con il token GitHub' : 'Accedi con la password'}</a></p>` : ''}
    </form>`;
  $('#l-switch')?.addEventListener('click', (e) => {
    e.preventDefault();
    showLogin({ key, mode: pw ? 'token' : 'password' });
  });
  $('#a-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      if (pw) {
        let token;
        try {
          token = await decryptToken(key, $('#l-pass').value);
        } catch {
          throw new Error('Password sbagliata.');
        }
        const info = await checkToken(s.repo, token);
        saveGh({ ...ghSettings(), token, branch: info.default_branch || s.branch });
      } else {
        const repo = $('#l-repo').value.trim();
        const token = $('#l-token').value.trim();
        const info = await checkToken(repo, token);
        saveGh({ ...ghSettings(), repo, token, branch: info.default_branch || 'main' });
      }
      enter();
    } catch (err) {
      showLogin({ key, mode, error: err.message });
    }
  });
}

async function boot() {
  let dev = false;
  try {
    dev = (await fetch('/__admin/save')).status === 204;
  } catch {}
  $('#a-save').hidden = !dev;
  if (dev || ghSettings().token) return enter();
  showLogin({ key: await loadKey() });
}
boot();
