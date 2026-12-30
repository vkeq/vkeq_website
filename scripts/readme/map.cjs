// The map of the README, docs/readme/map.png: the real dungeon photographed from above, with the names of the rooms.
// Usage: npm run dev   then   node scripts/readme/map.cjs [outFile]
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || path.join(__dirname, '../../docs/readme/map.png');
const URL = process.env.SITE_URL || 'http://localhost:5173/';
const NAMES = [['Treasure Room', 20, -1.8], ['Library', 6.5, 26.6], ['Portal Room', 33.5, 26.6], ['Trophy Hall', 20, 38.7], ['Entrance Hall', 20, 12.45]];

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 1480 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  // from this high the haze of the night would cover everything
  await p.route(/\/src\/render\.js/, async (route) => {
    const res = await route.fetch();
    const code = await res.text();
    const clear = code.replace('smoothstep(17., 38., deep)', 'smoothstep(170., 380., deep)');
    if (clear === code) throw new Error('the haze is written in another way in src/render.js');
    await route.fulfill({ response: res, body: clear });
  });
  await p.goto(URL);
  await p.waitForFunction(() => window.__dungeon, null, { timeout: 60000 });
  await p.evaluate(async (names) => {
    const d = window.__dungeon;
    d.teleport(20, 20.5);
    d.photo({ pixelScale: 1, hideUI: true, facing: 0, fov: 26, camera: { pos: [20, 77, 58], target: [20, 0, 20.5] } });
    await document.fonts.load('16px "Press Start 2P"');
    await new Promise((r) => setTimeout(r, 2500)); // things that were sinking for the first view come back
    for (const [name, x, z] of names) {
      const at = d.player.root.position.clone().set(x, 0, z).project(d.camera);
      const el = document.body.appendChild(document.createElement('div'));
      el.textContent = name;
      el.style.cssText = `position:fixed;z-index:99;left:${(at.x / 2 + 0.5) * 100}%;top:${(0.5 - at.y / 2) * 100}%;translate:-50% -50%;font:16px/1 "Press Start 2P";color:#ffd257;text-shadow:2px 2px #150a2b,-2px 2px #150a2b,2px -2px #150a2b,-2px -2px #150a2b`;
    }
  }, NAMES);
  await p.waitForTimeout(600);
  await p.screenshot({ path: OUT });
  console.log('saved', OUT);
  await b.close();
})();
