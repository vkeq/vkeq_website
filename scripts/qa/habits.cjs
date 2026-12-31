// Habits of real people that broke something once: a tap that closes a panel, a key held down, a trackpad, a window that
// changes size, Tab inside a panel, the language changed while reading, a tap beside a wall, a chest pressed twice or left at once, a tap before PRESS START, one as soon as it is there, a legal page after that, and two on it, coming from the home.
// Needs the dev server (npm run dev). Usage: node scripts/qa/habits.cjs [phone,desk]
const { chromium, devices } = require('playwright');
const start = require('../start.cjs');
const ONLY = (process.argv[2] || 'phone,desk').split(',');
const URL = process.env.SITE_URL || 'http://localhost:5173/';
let bad = 0;
const ok = (test, what) => (test ? 0 : (bad++, console.log('FAIL ' + what)));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async (dev, from = '') => {
    const ctx = await b.newContext(dev);
    await ctx.addInitScript(() => {
      localStorage.setItem('vkeq-cookies', 'no');
      window.__taps = [];
      addEventListener('pointerup', (e) => window.__taps.push(e.timeStamp), true);
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
        if (/webgl/.test(kind)) window.__under ??= !!document.querySelector('#sea');
        return get.call(this, kind, ...more);
      };
    });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => ok(false, e.message));
    p.on('console', (m) => m.type() === 'error' && ok(false, m.text()));
    await p.goto(URL + from);
    await p.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
    return p;
  };
  const middle = (p, what) =>
    p.evaluate((what) => {
      const hud = document.querySelector('#hud');
      const was = hud.hidden;
      hud.hidden = false;
      const r = document.querySelector(what).getBoundingClientRect();
      hud.hidden = was;
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, what);
  const shut = (p) => p.evaluate(() => document.querySelector('#panel').hidden);
  const opened = (p) => p.waitForFunction(() => !document.querySelector('#panel').hidden && !document.querySelector('.panel-box').getAnimations().length, null, { timeout: 15000 });
  const oil = async (p) => {
    await p.evaluate(() => window.__dungeon.items.find((i) => /oil/.test(i.id)).action());
    await opened(p);
  };

  // the second tap comes when the title no longer takes it, and the picture is still opening
  const enterTwice = async (p, ...first) => {
    await p.touchscreen.tap(...first);
    await p.waitForFunction(() => getComputedStyle(document.querySelector('#intro')).visibility === 'hidden', null, { polling: 5 });
    await p.touchscreen.tap(195, 330);
    await p.waitForTimeout(1200);
    const [walked, between] = await p.evaluate(() => [Math.hypot(window.__dungeon.pos.x - 20, window.__dungeon.pos.z - 21), window.__taps[1] - window.__taps[0]]);
    if (between > 850) console.log(`too slow to tap twice: ${Math.round(between)} ms`);
    else ok(walked < 0.1, `who taps twice on the title sends the hero for a walk: ${walked.toFixed(2)} tiles`);
  };

  if (ONLY.includes('phone')) {
    const quiet = await open({ ...devices['iPhone 13'], deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await enterTwice(quiet, 195, 330);
    await quiet.context().close();
    const p = await open({ ...devices['iPhone 13'], deviceScaleFactor: 1 }, '#sea');
    ok(await p.evaluate(() => !location.hash && window.__under === false), 'the 3D starts while the sea of the home is opening, and stops it halfway');
    const menu = await middle(p, '#btn-menu');
    await enterTwice(p, ...(await middle(p, '#btn-sfx'))); // where the menu will be, the title screen has a flag
    ok(!(await p.$('#btn-sfx.off')), 'the tap that enters the game also presses the key below it');

    // for fingers the board stays shut: three hints, one at a time, each until it is done
    const hint = (name) =>
      p.waitForFunction((name) => { const h = document.querySelector('#hint'); return h.hidden ? !name : h.dataset.hint === name; }, name, { timeout: 15000 }).catch(() => ok(false, `the hint "${name}" does not come`));
    const stand = async (x, z) => {
      await p.evaluate(([x, z]) => { window.__dungeon.teleport(x, z); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); }, [x, z]); // on a slow machine a picture can take longer than the wait
      await p.waitForTimeout(500);
    };
    await hint('walk');
    ok(await shut(p), 'the notice board opens by itself over the hints');
    const names = () => p.evaluate(() => [...document.querySelectorAll('.wlabel')].filter((l) => l.style.opacity === '1').map((l) => [l.textContent, l.getBoundingClientRect().x + l.offsetWidth / 2, l.getBoundingClientRect().y + l.offsetHeight / 2]));
    await stand(20, 17); // on the carpet: the board is out of the picture
    ok(await p.isHidden('#hint'), 'the gold sign points at a board that cannot be seen');
    await stand(18, 19);
    await hint('board');
    ok(!(await names()).some(([name]) => /board/i.test(name)), 'the name of the board lies on the gold sign');
    await p.touchscreen.tap(...(await middle(p, '#hint'))); // it says "Tap to read"
    await opened(p).catch(() => ok(false, 'a tap on the gold sign does not open the board'));
    ok(await p.isHidden('#hint'), 'a hint under a panel');
    await p.tap('.menu [data-go="chest"]');
    ok(await shut(p), 'the board leads to the rooms');
    const barrel = await p.evaluate(() => {
      const { action, grid } = window.__dungeon;
      const t = action.things.find((t) => grid.roomAt(Math.round(t.x), Math.round(t.z)) === 'entrance');
      return [[0, 1.4], [1.4, 0], [0, -1.4], [-1.4, 0]].map(([a, b]) => [t.x + a, t.z + b]).find(([x, z]) => !grid.isBlocked(Math.round(x), Math.round(z)));
    });
    await stand(...barrel);
    await hint('strike');
    await p.tap('#btn-strike');
    await hint(null);

    // the prompt never covers a key, whatever the object and wherever the visitor looks
    const covered = await p.evaluate(async () => {
      const d = window.__dungeon;
      const bad = [];
      for (const it of d.items.filter((i) => d.grid.roomAt(Math.round(i.x), Math.round(i.z)) !== 'shrine'))
        for (const [yaw, pitch] of [[0, 0.36], [0, 0.9], [1.2, 0.6]]) {
          const spot = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [it.x + Math.cos(k * 0.785) * it.radius * 0.8, it.z + Math.sin(k * 0.785) * it.radius * 0.8]).find(([x, z]) => !d.grid.isBlocked(Math.round(x), Math.round(z)));
          if (!spot) continue;
          d.teleport(...spot);
          Object.assign(d.view, { yaw, pitch });
          for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
          const box = (q) => document.querySelector(q).getBoundingClientRect();
          const a = box('#prompt');
          for (const q of ['.hud-id', '#lang', '.hud-buttons', '#minimap', '#btn-strike', '#btn-action', '#stick']) {
            const b = box(q);
            if (a.width && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom) bad.push(`${it.id} ${q}`);
          }
        }
      Object.assign(d.view, { yaw: 0, pitch: 0.36 });
      return [...new Set(bad)];
    });
    ok(!covered.length, `the prompt covers a key: ${covered}`);

    // a name in the air leads to its own thing, not to what is behind the word
    await stand(20, 12);
    const [name] = (await names()).filter(([name]) => name === 'Performance');
    ok(name, 'the name of the chest is not in the picture');
    if (name) {
      await p.touchscreen.tap(...name.slice(1));
      await opened(p).catch(() => ok(false, 'a tap on the name of the chest does not open it'));
      ok((await p.textContent('#panel-title')) === 'Performance', `the name of the chest opens ${await p.textContent('#panel-title')}`);
      await p.keyboard.press('Escape');
    }

    // a thumb rests on the joystick: the other one can still press the keys
    const cdp = await p.context().newCDPSession(p);
    for (const key of ['#btn-action', '#prompt', '#btn-menu']) {
      await stand(20, 8.4);
      const [thumb, finger] = [await middle(p, '#stick'), await middle(p, key)].map(([x, y], id) => ({ x, y, id }));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb, finger] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [finger] }); // this one leaves
      await opened(p).catch(() => ok(false, `${key} does not answer while a thumb is on the joystick`));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      if (!(await shut(p))) await p.keyboard.press('Escape');
    }

    // the joystick comes under the thumb, anywhere in the lower left; a quick touch there is still a tap, two fingers are still a pinch
    const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const now = () => p.evaluate(() => ({ x: window.__dungeon.pos.x, z: window.__dungeon.pos.z, zoom: window.__dungeon.view.zoom, walking: window.__dungeon.walking }));
    const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const thumb = { x: 130, y: 540 };
    const rest = await middle(p, '#stick');
    await stand(20, 19);
    let was = await now();
    await touch('touchStart', thumb);
    const ring = await middle(p, '#stick');
    ok(Math.hypot(ring[0] - thumb.x, ring[1] - thumb.y) < 2, `the joystick is at ${ring}, the thumb at ${thumb.x},${thumb.y}`);
    await touch('touchMove', { ...thumb, y: thumb.y - 60 });
    await p.waitForTimeout(700);
    await touch('touchEnd');
    ok(far(was, await now()) > 0.6, 'the thumb does not walk the hero');
    const back = await p.waitForFunction((rest) => { const r = document.querySelector('#stick').getBoundingClientRect(); return Math.abs(r.x + r.width / 2 - rest[0]) < 1 && Math.abs(r.y + r.height / 2 - rest[1]) < 1; }, rest, { timeout: 5000 }).catch(() => null);
    ok(back, 'the joystick does not go back to its corner');
    await stand(20, 19);
    await p.touchscreen.tap(thumb.x, thumb.y);
    ok((await now()).walking, 'a tap in the lower left does not walk there');
    await stand(20, 19);
    was = await now();
    await touch('touchStart', { ...thumb, id: 0 }, { x: 260, y: 400, id: 1 });
    await touch('touchMove', { x: 100, y: 590, id: 0 }, { x: 300, y: 340, id: 1 });
    await touch('touchEnd');
    const then = await now();
    ok(then.zoom < was.zoom - 0.05 && far(was, then) < 0.01, `a pinch that begins in the lower left: zoom ${was.zoom} to ${then.zoom}, ${far(was, then)} tiles walked`);
    await p.evaluate(() => (window.__dungeon.view.zoom = 1));

    // nothing one plays with may enlarge the page: for Safari two quick strokes with a thumb on the joystick are a double tap, unless it reads `none`
    const loose = await p.$$eval('#game, #hud button, #lang button, #prompt', (all) => all.filter((el) => getComputedStyle(el).touchAction !== 'none').map((el) => el.id || el.outerHTML));
    ok(!loose.length, `a double tap can enlarge the page from ${loose}`);

    // the chest opens before its panel: a second press is for who is in a hurry, and who leaves gets no panel.
    // The two things happen within one picture: on a slow machine the panel is there before a second finger of the test.
    const chest = () => stand(20, 8.4);
    const quick = (...keys) =>
      p.evaluate((keys) => {
        const panel = document.querySelector('#panel');
        return keys.map((key) => {
          if (key === 'Escape') window.dispatchEvent(new KeyboardEvent('keydown', { key }));
          else if (key === '#btn-strike') document.querySelector(key).dispatchEvent(new PointerEvent('pointerdown'));
          else if (key[0] === '#') document.querySelector(key).click();
          else window.__dungeon.goTo(key);
          return panel.hidden;
        });
      }, keys);
    await chest();
    const [once, twice] = await quick('#btn-action', '#btn-action');
    ok(once, 'the panel hides the chest that opens');
    ok(!twice, 'a second press does not open the panel at once');
    await opened(p);
    await p.keyboard.press('Escape');
    for (const [what, leave] of [['Escape', 'Escape'], ['walking away', 'gold-bars-e'], ['a stroke', '#btn-strike']]) {
      await chest();
      await quick('#btn-action', leave);
      await p.waitForTimeout(900);
      ok(await shut(p), `${what} does not stop the panel of the chest`);
      if (!(await shut(p))) await p.keyboard.press('Escape');
    }
    await chest();
    await quick('#btn-action', '#btn-menu');
    await p.waitForTimeout(900);
    ok(await p.isVisible('.map'), 'the panel of the chest opens over the menu');
    await p.tap('.menu [data-go="admin"]');
    ok(await p.isVisible('#admin-login'), 'the last line of the menu does not open the admin form');
    await p.tap('#panel-close');
    ok(await shut(p), 'the admin form does not close');

    await oil(p); // a short sheet: the menu button is behind the dark part above it
    await p.touchscreen.tap(...menu);
    await p.waitForTimeout(350);
    ok(await shut(p), 'the tap that closes a panel also presses what is below it');
    await p.focus('#btn-strike');
    await p.keyboard.press('Enter');
    ok(await p.evaluate(() => window.__dungeon.action.busy), 'the katana button answers a finger only, not a key');

    // the keys in the corner are small, but a finger has 44px for each; the only flag leads to the other language
    if (!(await shut(p))) await p.tap('#panel-close');
    await p.waitForTimeout(400);
    const missed = await p.evaluate(() =>
      ['#lang .on', '#btn-sfx', '#btn-music', '#btn-menu'].filter((q) => {
        const key = document.querySelector(q);
        const r = key.getBoundingClientRect();
        const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
        return r.width > 30 || r.height > 30 || [[-21, -21], [21, -21], [-21, 21], [21, 21]].some(([i, j]) => document.elementFromPoint(x + i, y + j)?.closest('button') !== key);
      }),
    );
    ok(!missed.length, `keys too large, or too small for a finger: ${missed}`);
    const tongue = () => p.getAttribute('html', 'lang');
    const [first, second, third] = [await tongue(), await p.tap('#lang .on').then(tongue), await p.tap('#lang .on').then(tongue)];
    ok(first !== second && first === third, `the flag does not change the language (${first}, ${second}, ${third})`);
    await p.context().close();
  }

  if (ONLY.includes('desk')) {
    const pictures = (p) => p.evaluate(async () => { for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame); }); // not a time: the first one of the game can take seconds here
    // PRESS START works once one can read it. A click from before only brings the lights and the words; the next one starts
    const hasty = await b.newPage();
    hasty.on('pageerror', (e) => ok(false, e.message));
    await hasty.addInitScript(() => {
      window.notes = 0;
      for (const { prototype } of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
        const own = prototype.start;
        prototype.start = function (...how) { return window.notes++, own.apply(this, how); };
      }
      addEventListener('click', (e) => (e.isTrusted && e.timeStamp > window.readyAt && !window.__dungeon ? e.stopPropagation() : (window.last = e.timeStamp)), true); // the mouse stops too late
      window.Worker = class extends Worker {
        constructor(...how) {
          super(...how).addEventListener('message', ({ data }) => data.asked && (window.words = data.asked - performance.timeOrigin));
        }
      };
      new MutationObserver((_, me) => {
        if (!document.querySelector('#start.ready')) return;
        me.disconnect();
        window.readyAt = performance.now();
        setTimeout(() => document.querySelector('#start').click());
      }).observe(document, { subtree: true, attributes: true, childList: true });
    });
    await hasty.goto(URL);
    let loading = true;
    const loaded = hasty.waitForFunction(() => window.readyAt, null, { timeout: 45000 }).then(() => (loading = false));
    while (loading) {
      hasty.mouse.click(300, 300).catch(() => {}); // nobody waits for an answer
      await new Promise((r) => setTimeout(r, 120));
    }
    await loaded;
    await hasty.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
    await pictures(hasty);
    if (await hasty.evaluate(() => window.last < window.words)) {
      ok(!(await hasty.$('#start[aria-busy]')), 'a click in the dark starts the game');
      ok(!(await hasty.evaluate(() => window.notes)), 'a click in the dark starts the music');
    } else console.log('this machine is too slow to click in the dark'); // the words came with the last light
    await hasty.mouse.click(300, 300);
    ok(await hasty.$('#start[aria-busy]'), 'after a click in the dark the next one does not start the game');
    await hasty.waitForFunction(() => window.notes, null, { timeout: 5000 }).catch(() => ok(false, 'the game starts without its music'));
    await hasty.close();

    // who presses as soon as one can read it is heard at once, and comes in by himself when the rooms are there
    const early = await b.newPage();
    early.on('pageerror', (e) => ok(false, e.message));
    await early.addInitScript(() => {
      Object.defineProperty(Event.prototype, 'timeStamp', { get: () => 0 }); // whatever the clock says, the second press counts
      window.__seen = [];
      const again = setInterval(() => {
        const [button, title] = [document.querySelector('#start.ready'), document.querySelector('#intro')];
        if (!button) return;
        window.__seen[0] ??= ['ready', !!window.__dungeon];
        document.activeElement.blur();
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
        if (button.ariaBusy) clearInterval(again), window.__seen.push(['heard', !!window.__dungeon, title.className]);
      }, 50);
      new MutationObserver(() => {
        if (document.querySelector('#intro.gone') && window.__seen.length === 2) window.__seen.push(['open', !!window.__dungeon, window.__dungeon?.action.busy]);
      }).observe(document, { subtree: true, attributes: true, childList: true });
    });
    await early.goto(URL);
    await early.waitForFunction(() => window.__seen.length > 2, null, { timeout: 45000 });
    const seen = JSON.stringify(await early.evaluate(() => window.__seen));
    ok(seen === '[["ready",false],["heard",false,""],["open",true,false]]', `an early press: ${seen}`);
    await early.waitForFunction(() => !document.querySelector('#title') && window.__dungeon.renderer.info.render.frame > 9, null, { timeout: 30000 });
    await early.close();

    // twice nothing arrives, then a room cannot be made: every time the title says to try again, and a key does, or a click anywhere
    const broken = await b.newPage();
    await broken.addInitScript(() => {
      window.visit = sessionStorage.visit = +(sessionStorage.visit ?? 0) + 1;
      if (window.visit < 3) window.fetch = () => Promise.reject(new Error('no connection'));
      if (window.visit === 3) Object.defineProperty(window, '__dungeon', { set() { throw new Error('a room cannot be made'); } });
    });
    await broken.goto(URL);
    const [enter, click] = [() => broken.keyboard.press('Enter'), () => broken.mouse.click(300, 300)];
    for (const [n, what, again] of [[1, 'nothing arrives: Enter', enter], [2, 'nothing arrives: a click', click], [3, 'a room is not made: Enter', enter]]) {
      await broken.waitForFunction((n) => window.visit === n && document.querySelector('#start.broken'), n, { timeout: 45000 }).catch(() => ok(false, `visit ${n}: the title does not say to try again`));
      await again();
      await broken.waitForFunction((n) => window.visit > n, n, { timeout: 5000 }).catch(() => ok(false, `${what} does not try again`));
    }
    await broken.waitForFunction(() => window.__dungeon, null, { timeout: 45000 }).catch(() => ok(false, 'the page is loaded again, and the game does not come'));
    await broken.close();

    // and who reads a legal page after that finds the title where it was: the game waits until the page is closed
    const reader = await b.newPage();
    reader.on('pageerror', (e) => ok(false, e.message));
    await reader.addInitScript(() => {
      const again = setInterval(() => {
        const button = document.querySelector('#start.ready');
        if (!button?.ariaBusy) return button?.click();
        clearInterval(again);
        document.querySelector('#legal a').click();
      }, 50);
    });
    await reader.goto(URL);
    await reader.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
    await pictures(reader);
    ok(!(await shut(reader)) && !(await reader.$('#intro.gone')), 'the game opens under the legal page one is reading');
    await reader.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, value: true })); // he has gone to another tab
    await reader.click('#panel-close');
    await pictures(reader);
    ok(!(await reader.$('#intro.gone')), 'the game opens in a tab nobody is looking at');
    await reader.evaluate(() => delete document.hidden);
    await reader.waitForSelector('#intro.gone', { state: 'attached', timeout: 5000 }).catch(() => ok(false, 'the legal page is closed, and the game does not open'));
    await reader.close();

    // when all is there the space bar opens the title, and is not the first stroke of the game too
    const p = await open({ viewport: { width: 1000, height: 640 } });
    await p.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
    await p.evaluate(() => {
      document.activeElement.blur();
      const { action } = window.__dungeon;
      const own = action.swing;
      window.strokes = 0;
      action.swing = (...how) => (window.strokes++, own(...how));
    });
    await start(p, { key: ' ' });
    const strokes = await p.evaluate(() => window.strokes);
    ok(strokes === 1, `the space bar that opens the title strikes ${strokes - 1} times in the game too`);

    // a trackpad sends many small steps, a wheel few large ones
    const zoom = () => p.evaluate(() => window.__dungeon.view.zoom);
    const roll = (deltaY, times, deltaMode = 0) => p.evaluate(([deltaY, times, deltaMode]) => {
      for (let i = 0; i < times; i++) document.querySelector('#game').dispatchEvent(new WheelEvent('wheel', { deltaY, deltaMode }));
    }, [deltaY, times, deltaMode]);
    let was = await zoom();
    await roll(1, 5);
    ok(Math.abs((await zoom()) - was) < 0.02, 'five pixels of a trackpad change the zoom a lot');
    for (const [step, mode, what] of [[100, 0, 'a notch of the wheel'], [3, 1, 'a notch counted in lines']]) {
      was = await zoom();
      await roll(-step, 1, mode);
      ok(Math.abs(was - (await zoom()) - 0.08) < 0.005, `${what} is one step of the zoom`);
    }

    // beside walls and furniture he stops, he does not walk on the spot
    const spots = await p.evaluate(() => {
      const { grid } = window.__dungeon;
      const out = [];
      // places of the floor that he can only get close to
      for (let i = 0; i < 900 && out.length < 16; i += 3) {
        const [x, z] = [15.6 + ((i * 0.37) % 8.8), 14.6 + ((i * 0.83) % 8.8)];
        if (!grid.isBlocked(Math.round(x), Math.round(z)) && grid.hitsProp(x, z, 0.27) && !grid.hitsProp(x, z, 0.02)) out.push([x, z]);
      }
      return out;
    });
    const tired = [];
    for (const [x, z] of spots) {
      const where = await p.evaluate(async ([x, z]) => {
        const d = window.__dungeon;
        const away = [[0, 1.6], [1.6, 0], [0, -1.6], [-1.6, 0]].map(([a, b]) => [x + a, z + b]).find(([a, b]) => !d.grid.hitsProp(a, b, 0.4) && !d.grid.isBlocked(Math.round(a), Math.round(b)));
        if (!away) return null;
        d.teleport(...away);
        await new Promise((r) => setTimeout(r, 450));
        const v = d.player.root.position.clone().set(x, 0, z).project(d.camera);
        return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight];
      }, [x, z]);
      if (!where) continue;
      await p.mouse.click(...where);
      await p.waitForTimeout(100);
      // a short way, but slow machines draw few frames: only who never stops walks on the spot
      const stops = await p.waitForFunction(() => !window.__dungeon.walking, null, { timeout: 5000 }).then(() => true, () => false);
      if (!stops) tired.push(`${x.toFixed(2)},${z.toFixed(2)}`);
      if (!(await shut(p))) await p.keyboard.press('Escape');
    }
    ok(spots.length > 5 && !tired.length, `he walks on the spot at ${tired.join(' ')} (${tired.length} of ${spots.length})`);

    // Tab stays in the open panel, and the anecdote stays the same in the other language
    await oil(p);
    const text = () => p.textContent('.fact p');
    const [first, other] = [await text(), []];
    for (let i = 0; i < 3; i++) for (const lang of ['it', 'en']) {
      await p.click(`#lang [data-lang="${lang}"]`);
      if (lang === 'en') other.push(await text());
    }
    ok(other.every((x) => x === first), 'another anecdote when the language changes');
    const outside = [];
    for (let i = 0; i < 12; i++) {
      await p.keyboard.press('Tab');
      outside.push(await p.evaluate(() => document.activeElement.closest('#hud')?.id && document.activeElement.id));
    }
    ok(!outside.some(Boolean), `Tab goes behind the panel: ${outside.filter(Boolean).join(' ')}`);

    // the picture behind a panel is drawn again as soon as the window changes size
    const blank = await p.evaluate(async () => {
      const { engine } = window.__dungeon;
      const { render } = engine;
      let drawn = false;
      engine.render = (...a) => ((drawn = true), render(...a));
      let blank = 0;
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        drawn = false;
        window.dispatchEvent(new Event('resize'));
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
        blank += !drawn;
      }
      engine.render = render;
      return blank;
    });
    ok(!blank, `behind a panel the picture is empty after ${blank} of 8 changes of size`);
    await p.keyboard.press('Escape');

    // a key held down takes the golden katana once
    await p.evaluate(() => document.activeElement.blur()); // the space bar is for the katana again
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => (window.__dungeon.teleport(26.4, 6.5), (window.__dungeon.player.facing = Math.PI / 2)));
      await p.keyboard.press(' ');
      await p.waitForFunction(() => !window.__dungeon.action.busy);
      await p.waitForTimeout(150);
    }
    await p.evaluate(() => {
      const d = window.__dungeon;
      const { gild } = d.action;
      window.swaps = 0;
      d.action.gild = (on) => (window.swaps++, gild(on));
      const it = d.items.find((i) => i.id === 'sword');
      d.teleport(it.x - 1.3, it.z + 0.6);
    });
    await p.waitForFunction(() => /katana/i.test(document.querySelector('#prompt').textContent) && !document.querySelector('#prompt').hidden, null, { timeout: 8000 });
    for (let i = 0; i < 12; i++) {
      await p.keyboard.down('e');
      await p.waitForTimeout(40);
    }
    await p.keyboard.up('e');
    ok((await p.evaluate(() => window.swaps)) === 1, `a key held down takes the golden katana ${await p.evaluate(() => window.swaps)} times`);
    const things = () => p.evaluate(() => window.__dungeon.renderer.info.memory.geometries);
    const before = await things();
    for (let i = 0; i < 6; i++) {
      await p.keyboard.press('e');
      await p.waitForTimeout(120);
    }
    ok((await things()) - before < 4, `every change of katana leaves ${((await things()) - before) / 6} things in memory`);

    // the names for screen readers follow the language
    await p.click('#lang [data-lang="it"]');
    const names = await p.evaluate(() => ['#game', '#minimap', '#btn-action', '#lang', '#btn-strike'].map((q) => document.querySelector(q).getAttribute('aria-label')));
    ok(!names.some((n) => /dungeon$|^Minimap$|Interact$|Language/.test(n)), `names in English: ${names.join(' / ')}`);
    await p.context().close();
  }
  await b.close();
  console.log(bad ? `${bad} problems` : 'habits ok');
  process.exit(bad ? 1 : 0);
})();
