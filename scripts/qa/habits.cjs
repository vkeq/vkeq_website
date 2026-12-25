// Habits of real people that broke something once: a tap that closes a panel, a key held down, a trackpad, a window that
// changes size, Tab inside a panel, the language changed while reading, a tap beside a wall.
// Needs the dev server (npm run dev). Usage: node scripts/qa/habits.cjs [phone,desk]
const { chromium, devices } = require('playwright');
const start = require('../start.cjs');
const ONLY = (process.argv[2] || 'phone,desk').split(',');
const URL = process.env.SITE_URL || 'http://localhost:5173/';
let bad = 0;
const ok = (test, what) => (test ? 0 : (bad++, console.log('FAIL ' + what)));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async (dev) => {
    const ctx = await b.newContext(dev);
    await ctx.addInitScript(() => localStorage.setItem('vkeq-cookies', 'no'));
    const p = await ctx.newPage();
    p.on('pageerror', (e) => ok(false, e.message));
    p.on('console', (m) => m.type() === 'error' && ok(false, m.text()));
    await p.goto(URL);
    await p.waitForSelector('#start.ready', { timeout: 45000 });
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

  if (ONLY.includes('phone')) {
    const p = await open({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
    const menu = await middle(p, '#btn-menu');
    await p.touchscreen.tap(...(await middle(p, '#btn-sfx'))); // where the menu will be, the first screen has a flag
    await p.waitForTimeout(350);
    ok(!(await p.$('#btn-sfx.off')), 'the tap that enters the game also presses the key below it');
    await opened(p);
    await p.tap('#panel-close');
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
    const p = await open({ viewport: { width: 1000, height: 640 } });
    await start(p);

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
      await p.waitForTimeout(1500);
      if (await p.evaluate(() => window.__dungeon.walking)) tired.push(`${x.toFixed(2)},${z.toFixed(2)}`);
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
