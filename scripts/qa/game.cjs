// The katana and what it breaks, with mouse, keyboard and finger: barrels, coins, the wall of the garden, the golden katana, grass, bamboo, the book.
// Needs the dev server (npm run dev). Usage: node scripts/qa/game.cjs [outDir] [mouse,keys,finger,calm]
const { chromium, devices } = require('playwright');
const start = require('../start.cjs');
const OUT = process.argv[2] || 'qa-shots';
const ONLY = (process.argv[3] || '').split(',').filter(Boolean);
const URL = process.env.SITE_URL || 'http://localhost:5173/';
require('fs').mkdirSync(OUT, { recursive: true });
const D = {
  mouse: { viewport: { width: 1200, height: 760 } },
  keys: { viewport: { width: 1000, height: 640 } },
  finger: { ...devices['iPhone 13'], deviceScaleFactor: 1 },
  calm: { viewport: { width: 1000, height: 640 }, reducedMotion: 'reduce' },
};
let bad = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [name, dev] of Object.entries(D)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const ok = (test, what) => (test ? 0 : (bad++, console.log(`${name} FAIL ${what}`)));
    const ctx = await b.newContext(dev);
    await ctx.addInitScript(() => localStorage.setItem('vkeq-cookies', 'no'));
    const p = await ctx.newPage();
    p.on('pageerror', (e) => ok(false, e.message));
    p.on('console', (m) => m.type() === 'error' && ok(false, m.text()));
    await p.goto(URL);
    const touch = !!dev.hasTouch;
    await start(p, { touch });
    const until = (what, test, arg) => p.waitForFunction(test, arg, { timeout: 12000 }).catch(() => ok(false, what));
    const broken = () => p.evaluate(() => window.__dungeon.action.things.filter((t) => t.gone).length);
    const coins = () => p.evaluate(() => Number(document.querySelector('#hud-coins b')?.textContent ?? 0));
    /** Where a point of the dungeon is on the screen. */
    const at = (x, y, z) =>
      p.evaluate(([x, y, z]) => {
        const v = window.__dungeon.player.root.position.clone().set(x, y, z).project(window.__dungeon.camera);
        return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight];
      }, [x, y, z]);
    const stand = async (x, z, yaw, facing) => {
      await p.evaluate(([x, z, yaw]) => (window.__dungeon.teleport(x, z), (window.__dungeon.view.yaw = yaw)), [x, z, yaw]);
      if (facing) await p.evaluate((to) => (window.__dungeon.player.facing = to), facing);
      await p.waitForTimeout(500);
      // where to click is read from the camera: it must have arrived
      for (let i = 0, was; i < 20 && was !== (was = await p.evaluate(() => window.__dungeon.camera.matrixWorld.elements.join())); i++) await p.waitForTimeout(200);
    };

    // on the layer of the lights what has a shape (see render.js) would have neither light nor shadow
    const pale = await p.evaluate(() => {
      let n = 0;
      window.__dungeon.scene.traverse((o) => (n += /gShape/.test(o.material?.fragmentShader) && o.layers.mask === 2));
      return n;
    });
    ok(!pale, `${pale} solid things are drawn as lights`);

    // he can walk up to every object, and strike everything that breaks
    const { lost, t, from } = await p.evaluate((dist) => {
      const { grid, items, action, pos, shrine } = window.__dungeon;
      const seen = new Set();
      for (const todo = [[Math.round(pos.x), Math.round(pos.z)]]; todo.length; ) {
        const [x, z] = todo.pop();
        if (seen.has(`${x},${z}`) || grid.isBlocked(x, z)) continue;
        seen.add(`${x},${z}`);
        todo.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
      }
      const cells = [...seen].map((s) => s.split(',').map(Number));
      const near = (o, r) => cells.some(([x, z]) => Math.hypot(x - o.x, z - o.z) < r);
      // something to break near the start, and a free place at that distance from it
      const t = action.things.find((t) => t.kind === 'barrel') ?? action.things[0];
      const off = ([x, z]) => Math.abs(Math.hypot(x - t.x, z - t.z) - dist);
      const from = cells.sort((a, b) => off(a) - off(b))[0];
      const lost = [
        ...items.filter((i) => !near(i, i.radius - 0.15) && (shrine.open || grid.roomAt(Math.round(i.x), Math.round(i.z)) !== 'shrine')).map((i) => i.id),
        ...action.things.filter((t) => !near(t, 1.5)).map((t) => `${t.kind} ${t.x},${t.z}`),
      ];
      return { lost, t: { x: t.x, z: t.z, kind: t.kind }, from };
    }, touch || name === 'mouse' ? 2.8 : 1.2);
    ok(!lost.length, `out of reach: ${lost.join(' / ')}`);

    await stand(...from, Math.atan2(from[0] - t.x, from[1] - t.z));
    if (name === 'mouse') await p.mouse.click(...(await at(t.x, 0.35, t.z)));
    else if (touch) await p.touchscreen.tap(...(await at(t.x, 0.35, t.z)));
    else await p.keyboard.press(' ');
    await until(`the ${t.kind} breaks`, () => window.__dungeon.action.things.some((t) => t.gone));
    await p.screenshot({ path: `${OUT}/game-${name}-1-broken.png` });
    await until('coins jump out and are counted', () => Number(document.querySelector('#hud-coins b')?.textContent) > 0);
    ok((await broken()) > 0 && (await p.isVisible('#hud-coins')), `the coins are shown (${await broken()}, ${await coins()})`);

    // a torch goes out, and burns again
    await stand(16, 17.5, 0.5, -Math.PI / 2);
    for (const out of [true, false]) {
      const flame = await p.evaluate(() => (({ x, z, top }) => [x, top - 0.25, z])(window.__dungeon.world.torches[2]));
      if (name === 'mouse') await p.mouse.click(...(await at(...flame)));
      else if (touch) await p.touchscreen.tap(...(await at(...flame)));
      else await p.keyboard.press(' ');
      await until(`the torch ${out ? 'goes out' : 'burns again'}`, (out) => window.__dungeon.world.torches[2].out === out && !window.__dungeon.action.busy, out);
    }

    // the hollow wall: three strokes, the last one opens the garden
    await stand(26.4, 6.5, -1.2, Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      ok(!(await p.evaluate(() => window.__dungeon.shrine.open)), `the wall is up after ${i} strokes`);
      if (name === 'mouse') await p.mouse.click(...(await at(27.4, 0.6, 6.5)));
      else if (touch) await p.tap('#btn-strike');
      else await p.keyboard.press(' ');
      if (name === 'mouse') await p.keyboard.press(' '); // a click on a wall is not a stroke
      await until('the stroke ends', () => !window.__dungeon.action.busy);
      await p.waitForTimeout(150);
    }
    ok(await p.evaluate(() => window.__dungeon.shrine.open && window.__dungeon.grid.isFloor(29, 6)), 'the garden is open');
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${OUT}/game-${name}-2-open.png` });

    // golden katana, then the book: another verse each time
    await p.evaluate(() => window.__dungeon.goTo('sword'));
    await until('the hero has the golden katana', () => window.__dungeon.grid.roomAt(Math.round(window.__dungeon.pos.x), Math.round(window.__dungeon.pos.z)) === 'shrine' && /back|rimetti/i.test(document.querySelector('#prompt').textContent));
    await p.evaluate(() => window.__dungeon.action.swing());
    await p.waitForTimeout(260);
    await p.screenshot({ path: `${OUT}/game-${name}-3-gold.png` });
    // grass and bamboo fall
    await stand(36.9, 8.4, -1.2);
    await p.evaluate(() => window.__dungeon.action.swing());
    await until('the katana cuts grass and bamboo', () => window.__dungeon.shrine.facts.mown && window.__dungeon.shrine.facts.canes);
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${OUT}/game-${name}-3-bamboo.png` });
    await p.evaluate(() => window.__dungeon.goTo('bible'));
    await until('the book opens', () => document.querySelector('.verse') && !document.querySelector('.panel-box').getAnimations().length); // while the sheet comes up a tap misses the button
    const verses = new Set();
    for (let i = 0; i < 5; i++) {
      verses.add(await p.textContent('.verse'));
      await (touch ? p.tap('#verse-next') : p.click('#verse-next'));
    }
    ok(verses.size === 5, `five different verses (${verses.size})`);
    await p.screenshot({ path: `${OUT}/game-${name}-4-verse.png` });
    await p.keyboard.press('Escape');

    if (name === 'keys') {
      // the space bar belongs to the katana, except on a button chosen with the keyboard
      await p.click('#btn-sfx');
      await p.keyboard.press(' ');
      ok(await p.evaluate(() => window.__dungeon.action.busy && document.querySelector('#btn-sfx').classList.contains('off')), 'after a click on a button the space bar still strikes');
      await p.focus('#btn-menu');
      await p.keyboard.press(' ');
      ok(await p.isVisible('.menu'), 'the space bar presses a button chosen with the keyboard');
      await p.click('.menu [data-go="sword"]');
      ok(!(await p.isVisible('#panel')), 'the menu leads to the garden');
    }
    if (name === 'mouse') {
      // what is broken comes back when the hero is elsewhere for a while
      await stand(20, 20, 0);
      await p.waitForTimeout(25500);
      await stand(20, 8, 0);
      await until('the barrel and the bamboo are back', () => window.__dungeon.action.things.every((t) => !t.gone));
    }
    console.log(name, `coins ${await coins()}`);
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `${bad} problems` : 'game ok');
  process.exit(bad ? 1 : 0);
})();
