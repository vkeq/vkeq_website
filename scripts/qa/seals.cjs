// The five golden seals, one of them in a vase, the round door, the telescope and the way back, with keyboard, with finger and with "reduce motion".
// Needs the dev server (npm run dev). Usage: node scripts/qa/seals.cjs [outDir] [keys,finger,calm]
const { chromium, devices } = require('playwright');
const start = require('../start.cjs');
const OUT = process.argv[2] || 'qa-shots';
const ONLY = (process.argv[3] || '').split(',').filter(Boolean);
const URL = process.env.SITE_URL || 'http://localhost:5173/';
require('fs').mkdirSync(OUT, { recursive: true });
const D = {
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
    const touch = !!dev.hasTouch;
    const p = await (await b.newContext(dev)).newPage();
    await p.addInitScript(() => localStorage.setItem('vkeq-cookies', 'yes'));
    p.on('pageerror', (e) => ok(false, e.message));
    p.on('console', (m) => m.type() === 'error' && ok(false, m.text()));
    const until = (what, test, arg) => p.waitForFunction(test, arg, { timeout: 45000 }).catch(() => ok(false, what));
    const ask = (test) => p.evaluate((test) => new Function('d', `return ${test}`)(window.__dungeon), test);
    const stand = (x, z) => p.evaluate(([x, z]) => window.__dungeon.teleport(x, z), [x, z]).then(() => p.waitForTimeout(500));

    await p.goto(URL);
    await start(p, { touch });
    let n = 0;
    for (const [room, x, z] of [['entrance', 19.6, 15.9], ['treasury', 22.2, 10.2], ['bio', 8.3, 16], ['social', 29.7, 22.8], ['trophies', 23.6, 33.2]]) {
      await stand(x, z);
      if (room === 'treasury') {
        ok(!(await ask(`d.items.some((i) => i.id === 'seal-treasury')`)), 'nobody sees the seal that is in the vase');
        await p.evaluate(() => (window.__dungeon.player.facing = 0));
        await (touch ? p.tap('#btn-strike') : p.keyboard.press(' '));
        await until('the seal comes out of the broken vase', () => window.__dungeon.items.some((i) => i.id === 'seal-treasury'));
        await p.waitForTimeout(900);
      }
      await p.evaluate((id) => window.__dungeon.goTo(id), 'seal-' + room);
      await until(`the seal of ${room} is taken`, (want) => window.__dungeon.quests.kept('seals')?.length === want, n + 1);
      n++;
    }
    await stand(23.6, 32.5);
    await until('the door opens', () => window.__dungeon.quests.has('seals') && window.__dungeon.world.hidden.observatory.visible);
    await until('and one can go through', () => window.__dungeon.grid.isFloor(27, 32) && !window.__dungeon.grid.hitsProp(25.4, 32.5, 0.2));
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `${OUT}/seals-${name}-1-door.png` });
    await p.evaluate(() => window.__dungeon.goTo('telescope'));
    await until('the sky', () => document.querySelector('#panel').dataset.skin === 'sky' && !document.querySelector('#panel').hidden);
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${OUT}/seals-${name}-2-sky.png` });
    await (touch ? p.tap('#panel-close') : p.keyboard.press('Escape'));
    await until('the telescope closes, and nothing of it is left', () => getComputedStyle(document.querySelector('#panel')).display === 'none');

    await p.reload();
    await start(p, { touch });
    ok(await ask(`d.quests.has('seals') && d.world.hidden.observatory.visible && d.world.hidden.observatory.position.y === 0`), 'the next visit finds the door open');
    console.log(name, 'done');
    await p.close();
  }
  await b.close();
  console.log(bad ? `${bad} problems` : 'seals ok');
  process.exit(bad ? 1 : 0);
})();
