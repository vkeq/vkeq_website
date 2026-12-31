// Draws the title screen of the game (src/title): one picture for each shape of screen, with all its pieces, and sets.json, that says where they go.
// The places are photographs of the game, painted over pixel by pixel: title/wide.js and title/tall.js say how, title/kit.js has what they share.
// Usage: npm run dev   (in another terminal)   then   npm run title [wide | tall]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const start = require('./start.cjs');
const OUT = process.env.OUT || path.join(__dirname, '../src/title');
const URL = process.env.SITE_URL || 'http://localhost:5173/';
const COLOURS = 255; // and one for what is empty: with no more than 256 the file is a third of what it would be

/** In the page: puts the pieces of a set one next to the other on a sheet of few colours. Returns the sheet, as a data: address, and the set without its pixels. */
function pack(set, COLOURS) {
  const pieces = Object.values(set).filter((p) => p.pictures);
  const boxes = pieces.flatMap((p) => p.pictures.map((picture) => ({ p, picture })));
  boxes.sort((a, b) => b.p.h - a.p.h);
  const W = Math.max(1024, ...pieces.map((p) => p.w));
  let [x, y, tall] = [0, 0, 0];
  for (const box of boxes) {
    if (x + box.p.w > W) [x, y, tall] = [0, y + tall, 0];
    Object.assign(box, { x, y });
    x += box.p.w;
    tall = Math.max(tall, box.p.h);
  }
  const H = y + tall;
  const c = kit.canvas(W, H);
  for (const { p, picture, x, y } of boxes) c.putImageData(new ImageData(picture, p.w), x, y);
  const all = c.getImageData(0, 0, W, H);
  kit.reduce(all.data, COLOURS);
  c.putImageData(all, 0, 0);
  for (const p of pieces) {
    p.frames = p.pictures.map((picture) => boxes.find((b) => b.p === p && b.picture === picture)).map((b) => [b.x, b.y]);
    delete p.pictures;
  }
  return [c.canvas.toDataURL('image/webp', 1), set]; // 1: nothing is lost
}

(async () => {
  const names = process.argv.slice(2);
  const sets = path.join(OUT, 'sets.json');
  const all = fs.existsSync(sets) ? JSON.parse(fs.readFileSync(sets)) : {};
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const name of names.length ? names : ['wide', 'tall']) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', (e) => console.error(e));
    await p.addInitScript(() => localStorage.setItem('vkeq-cookies', 'yes')); // no question in the picture
    await p.goto(URL);
    await start(p);
    for (const file of ['kit.js', `${name}.js`]) await p.addScriptTag({ path: path.join(process.env.FROM || path.join(__dirname, 'title'), file) });
    const [url, set] = await p.evaluate(`draw().then((set) => (${pack})(set, ${COLOURS}))`);
    assert.ok(url.startsWith('data:image/webp'), 'this browser cannot write WebP');
    const picture = Buffer.from(url.split(',')[1], 'base64');
    assert.ok(picture.length < 200e3, `${picture.length} bytes: too heavy for a loading screen`);
    fs.writeFileSync(path.join(OUT, `${name}.webp`), picture);
    all[name] = set;
    fs.writeFileSync(sets, `${JSON.stringify(all).replace(/("\w+":\{"\w+")/g, '\n$1')}\n`);
    console.log(`saved ${name}.webp, ${picture.length} bytes`);
    await p.close();
  }
  await b.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
