// Takes the picture of the link previews (Discord, Telegram, X...): the logo in the ring of the portal, and the name, public/banner.png, 1200x630.
// Usage: npm run dev   (in another terminal)   then   npm run banner
const { chromium } = require('playwright');
const path = require('path');
const start = require('./start.cjs');
const OUT = path.join(__dirname, '../public/banner.png');
const URL = process.env.SITE_URL || 'http://localhost:5173/';

(async () => {
  const { LOGO, PAL } = await import('./icons.mjs');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.addInitScript(() => localStorage.setItem('vkeq-cookies', 'no')); // no question in the picture
  await p.goto(URL);
  await start(p);
  await p.evaluate(async ({ LOGO, PAL }) => {
    const d = window.__dungeon;
    d.teleport(31.6, 17.7); // beside the portal, clear of the name
    d.photo({ pixelScale: 3, hideUI: true, camera: { pos: [33.5, 2.85, 25.5], target: [33.5, 1.55, 14.85] }, fov: 28.4, facing: 0.5 });

    // the logo and the name are drawn on the same grid as the game: 400x210, three times bigger on the page
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 210;
    c.style.cssText = 'position: fixed; inset: 0; width: 1200px; height: 630px; image-rendering: pixelated; z-index: 99';
    document.body.append(c);
    const g = c.getContext('2d');
    const logo = (dx, dy, color) =>
      LOGO.forEach((row, y) =>
        [...row].forEach((letter, x) => {
          if (' .:'.includes(letter)) return; // the night stays out: the portal is behind
          g.fillStyle = color || PAL[letter];
          g.fillRect(154 + (x + dx) * 3, 41 + (y + dy) * 3, 3, 3);
        })
      );
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) logo(dx, dy, '#0b0814');
    logo(0, 0);

    g.font = '40px "Press Start 2P"'; // 5 x 8
    await document.fonts.load(g.font);
    g.textBaseline = 'top';
    const name = (dx, dy, color) => {
      g.fillStyle = color;
      g.fillText('vkeq', 123 + dx, 144 + dy);
    };
    for (const dx of [-2, 0, 2, 4]) for (const dy of [-2, 0, 2, 4]) name(dx, dy, '#000000');
    name(2, 2, '#a8761c');
    name(0, 0, '#f5c542');
    if (g.getImageData(0, 0, 400, 210).data.some((v, i) => i % 4 === 3 && v % 255)) throw new Error('soft edges: the name is off the grid');
  }, { LOGO, PAL });
  await p.waitForTimeout(2500);
  // the logos on the altars swing: wait for the moment when the two at the sides look towards the middle
  await p.waitForFunction(() => {
    const [left, right] = window.__dungeon.scene.children.filter((o) => o.name.startsWith('logo-')).map((o) => o.userData.swing);
    return left > 0.38 && right < -0.38;
  });
  await p.screenshot({ path: OUT });
  console.log('saved public/banner.png');
  await b.close();
})();
