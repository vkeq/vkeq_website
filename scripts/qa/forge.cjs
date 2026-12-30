// Bull and bear, the wall that sinks, the katana one makes at the anvil, with keyboard and finger. Then the page is loaded again: all of it is remembered.
// Needs the dev server (npm run dev). Usage: node scripts/qa/forge.cjs [outDir] [keys,finger]
const { chromium, devices } = require('playwright');
const start = require('../start.cjs');
const OUT = process.argv[2] || 'qa-shots';
const ONLY = (process.argv[3] || '').split(',').filter(Boolean);
const URL = process.env.SITE_URL || 'http://localhost:5173/';
require('fs').mkdirSync(OUT, { recursive: true });
const D = { keys: { viewport: { width: 1000, height: 640 } }, finger: { ...devices['iPhone 13'], deviceScaleFactor: 1 } };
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
    const until = (what, test, arg) => p.waitForFunction(test, arg, { timeout: 15000 }).catch(() => ok(false, what));
    const ask = (test) => p.evaluate((test) => new Function('d', `return ${test}`)(window.__dungeon), test);
    const stand = (x, z) => p.evaluate(([x, z]) => window.__dungeon.teleport(x, z), [x, z]).then(() => p.waitForTimeout(400));
    const use = () => (touch ? p.tap('#btn-action') : p.keyboard.press('e'));
    const strike = () => (touch ? p.tap('#btn-strike') : p.keyboard.press(' '));
    const shot = (what) => p.screenshot({ path: `${OUT}/forge-${name}-${what}.png` });

    await p.goto(URL);
    await start(p, { touch });
    // each statue turns until it looks at the chart, then there is nothing more to press
    for (const [id, x, z, turns] of [['bear', 24, 7.4, 3], ['bull', 15.9, 7.4, 1]]) {
      const right = `d.items.find((i) => i.id === '${id}').radius === 0`;
      await stand(x, z);
      let n = 0;
      for (; n < 8 && !(await ask(right)); n++) {
        await use();
        await p.waitForTimeout(2200);
      }
      ok(n === turns, `the ${id} looks at the chart after ${n} presses`);
      // the last one is still turning when there is nothing more to press
      if (id === 'bull') await until('both look at the chart', () => window.__dungeon.quests.has('statues'));
      else ok(!(await ask(`d.quests.has('statues')`)), 'both have to look');
    }
    await until('the way to the forge is open', () => window.__dungeon.world.hidden.forge.visible && window.__dungeon.grid.isFloor(11, 6));

    /** Asks for a katana: the four buttons, each large enough, the first press of the arrows and Enter, or a finger. */
    const choose = async (id) => {
      await stand(5.6, 7.45);
      await use();
      await until('the four katanas', () => !document.querySelector('#blades').hidden);
      ok(await p.evaluate(() => document.querySelector('#blades').contains(document.activeElement) && [...document.querySelectorAll('#blades button')].every((b) => b.offsetHeight >= 44 && b.offsetWidth >= 44 && b.textContent)), 'four real buttons, one of them has the focus');
      await shot('1-choice');
      if (touch) return p.tap(`[data-blade="${id}"]`);
      for (let i = 0; i < 4 && (await p.evaluate(() => document.activeElement.dataset.blade)) !== id; i++) await p.keyboard.press('ArrowRight');
      await p.keyboard.press('Enter');
    };
    await choose('green');
    await until('the hammer is in his hand', () => window.__dungeon.player.look === null);
    for (let i = 0; i < 60 && !(await ask(`d.quests.has('blade')`)); i++) {
      await strike();
      await p.waitForTimeout(500);
    }
    ok((await ask(`[d.quests.kept('blade'), d.player.look].join()`)) === 'green,green', 'three blows make the green one');
    await shot('2-made');
    // whoever goes away in the middle has his own back
    await p.waitForTimeout(6000);
    await choose('red');
    await until('the hammer again', () => window.__dungeon.player.look === null);
    await stand(5.6, 10);
    ok((await ask(`[d.quests.kept('blade'), d.player.look].join()`)) === 'green,green', 'leaving gives back the green one');

    await p.reload();
    await start(p, { touch });
    ok(await ask(`d.player.look === 'green' && d.world.hidden.forge.visible && d.items.find((i) => i.id === 'bull').radius === 0`), 'the next visit remembers the katana, the statues and the way');
    await stand(13.6, 6.5);
    await shot('3-next');
    console.log(name, 'done');
    await p.close();
  }
  await b.close();
  console.log(bad ? `${bad} problems` : 'forge ok');
  process.exit(bad ? 1 : 0);
})();
