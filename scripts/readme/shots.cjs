// Captures the README images (banner + highlights) from the running dev server.
// Usage: npm run dev   (in another terminal)   then   node scripts/readme/shots.cjs [outDir] [only]
const { chromium } = require('playwright');
const path = require('path');
const start = require('../start.cjs');
const OUT = process.argv[2] || path.join(__dirname, '../../docs/readme');
const ONLY = process.argv[3] || '';
const URL = process.env.SITE_URL || 'http://localhost:5173/';

// `photo` = what window.__dungeon.photo() takes. The pixels are as fine as on a good computer: a slow one would draw bigger ones by itself.
const PIXEL = 4 / 3;
const SHOTS = [
  // banner: no UI, no text — the portal room, wide and low
  { name: 'banner', w: 1920, h: 640, dsf: 2, player: [33.5, 20.6], photo: { pixelScale: 1.5, hideUI: true, facing: 3.14, fov: 30, camera: { pos: [33.5, 4.4, 29.6], target: [33.5, 1.6, 17.6] } } },
  // highlights: the real site with its UI, 1280x720 at 3x = 3840x2160 (4K)
  { name: 'shot-intro', w: 1280, h: 720, dsf: 3, intro: true },
  { name: 'shot-welcome', w: 1280, h: 720, dsf: 3, keepWelcome: true },
  { name: 'shot-portal', w: 1280, h: 720, dsf: 3, player: [33.5, 20.4] },
  { name: 'shot-treasury', w: 1280, h: 720, dsf: 3, player: [20, 8.4] },
  { name: 'shot-performance', w: 1280, h: 720, dsf: 3, player: [20, 8.6], act: 'chest' },
  { name: 'shot-library', w: 1280, h: 720, dsf: 3, player: [6.5, 20.4], act: 'bio' },
  { name: 'shot-tape', w: 1280, h: 720, dsf: 3, player: [4.4, 21], act: 'pc' },
  { name: 'shot-trophies', w: 1280, h: 720, dsf: 3, player: [20, 34.4] },
  { name: 'shot-oil', w: 1280, h: 720, dsf: 3, player: [16.6, 22.6], act: 'oil' },
];

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const s of SHOTS) {
    if (ONLY && !s.name.startsWith(ONLY)) continue;
    const p = await b.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dsf || 2, reducedMotion: s.intro ? 'reduce' : 'no-preference' }); // the title at rest: its words are never half gone
    await p.addInitScript(() => localStorage.setItem('vkeq-cookies', 'no')); // no question in the pictures
    p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.goto(URL);
    await p.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
    if (s.intro) {
      await p.waitForTimeout(1000);
      await p.screenshot({ path: path.join(OUT, s.name + '.png') });
      console.log('saved', s.name);
      await p.close();
      continue;
    }
    await start(p, { leave: !s.keepWelcome });
    await p.evaluate(([s, pixelScale]) => {
      const d = window.__dungeon;
      if (s.player) d.teleport(s.player[0], s.player[1]);
      d.photo({ pixelScale, ...s.photo });
    }, [s, PIXEL]);
    if (s.act) {
      await p.waitForTimeout(1500);
      await p.evaluate((id) => {
        const it = window.__dungeon.items.find((i) => i.id === id);
        it.action();
      }, s.act);
      await p.waitForFunction(() => !document.querySelector('#panel').hidden); // the first time the chest shows its columns before
    }
    await p.waitForTimeout(2500);
    await p.screenshot({ path: path.join(OUT, s.name + '.png') });
    console.log('saved', s.name);
    await p.close();
  }
  await b.close();
})();
