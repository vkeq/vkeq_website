// Photos of the game for a person, or an agent, who has to judge it by eye. Development server or built copy running:
//   SITE_URL=http://localhost:5173/ node scripts/qa/photo.cjs <phone|desk|small|land|tablet> <folder> '<shots>' [en|it]
// shots: [{ "name": "hall", "at": [20, 25], "facing": 0, "view": { "yaw": 0, "pitch": 0.9, "zoom": 1 }, "ui": false, "go": "chest", "js": "...", "wait": 300, "scale": 3 }]
// at: where the hero stands. go: he walks to that object. view: the camera around him. ui: with buttons and words.
// scale: page points for each pixel of the game (0.667 on a phone is what visitors see). small: a quick 960 x 600 window.
// PX = real pixels for each page point: 3 for a phone that somebody else will look at.
const { chromium, devices } = require('playwright');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const [dev, out, shots, lang = 'en'] = process.argv.slice(2);
const px = +(process.env.PX || 1);
const CTX = {
  phone: { ...devices['iPhone 13'], deviceScaleFactor: px },
  land: { ...devices['iPhone 13 landscape'], deviceScaleFactor: px },
  tablet: { ...devices['iPad (gen 7)'], deviceScaleFactor: px },
  desk: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: px },
  small: { viewport: { width: 960, height: 600 }, deviceScaleFactor: px },
};
(async () => {
  mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext(CTX[dev])).newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 600)));
  await p.addInitScript((l) => {
    localStorage.setItem('vkeq-cookies', 'yes');
    localStorage.setItem('vkeq-lang', l);
  }, lang);
  await p.goto(process.env.SITE_URL || 'http://localhost:5173/');
  await p.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
  for (const s of JSON.parse(shots)) {
    const started = await p.evaluate(() => !document.querySelector('#hud').hidden);
    if (!s.first && !started) {
      await (CTX[dev].hasTouch ? p.tap('#start') : p.keyboard.press('Enter'));
      await p.waitForTimeout(3300); // the notice board opens by itself when the camera has arrived
      await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
    }
    await p.evaluate((s) => {
      const d = window.__dungeon;
      d.photo({ pixelScale: s.scale ?? 3, hideUI: !s.ui && !s.first, camera: s.camera ?? null, ...(s.view && { view: s.view }), ...(s.facing !== undefined && { facing: s.facing }) });
      if (s.at) d.teleport(...s.at);
      if (s.go) d.goTo(s.go);
      if (s.js) new Function('d', s.js)(d);
    }, s);
    await p.waitForTimeout(s.wait ?? 900);
    if (s.view) await p.evaluate((v) => window.__dungeon.photo({ view: v }), s.view);
    await p.waitForTimeout(250);
    await p.screenshot({ path: join(out, `${dev}-${s.name}.png`) });
    console.log(join(out, `${dev}-${s.name}.png`));
  }
  await b.close();
})().catch((e) => (console.error(String(e).slice(0, 800)), process.exit(1)));
