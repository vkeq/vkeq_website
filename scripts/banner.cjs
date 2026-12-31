// Takes the picture of the link previews (Discord, Telegram, X...), public/banner.png, 1200x630: the title screen of the game.
// The place is the treasury of the game, seen from its door. The name, the V and the last line are drawn over it on the same grid: 400x210, three times bigger.
// Usage: npm run dev   (in another terminal)   then   npm run banner
// Chats remember a picture by its address: after a change, one more in the ?v= of index.html.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const start = require('./start.cjs');
const OUT = path.join(__dirname, '../public/banner.png');
const URL = process.env.SITE_URL || 'http://localhost:5173/';

/** In the page: sets the scene and leaves three pictures of it in window.__shots, RGBA: all of it, the chest cut out, the hero cut out. */
function stage() {
  const { d, near, inside, his, rooms, reshape, glows, box, lamps, spare, own, gold, picture, alone, strike } = kit.treasury(400, 210);
  const { scene, engine, player, camera, cut } = d;

  // ---- in front, one on each side, the two pillars of the hall that carry a lantern: taller, and with the lantern towards the middle
  const halo = glows.halosDrawn.geometry.attributes.at;
  [-1, 1].forEach((s, n) => {
    const [from, to, front] = [20 + s * 3, 20 + s * 2.05, 13];
    reshape('pillar', (x, y, z) => inside(from, 22, 0.75)(x, z) && y > 0.02, (x, y, z, strip) => {
      const [a, b] = [x - from, z - 22];
      if (strip > 60) return [to - s * b, y + 0.4, front + s * a]; // iron: the arm, the chain and the lantern
      return [to + a, y > 1.5 ? y + 1.15 : Math.max(y, 0.3 + ((y - 0.3) * 2.35) / 1.2), front + b];
    });
    halo.setXYZ(glows.halos.findIndex((h) => near(h.x, from) && near(h.z, 22.49)), to - s * 0.49, 1.56, front);
    spare[n].position.set(to - s * 0.73, 1.6, front + 0.1);
    spare[n].color.set('#ff9a3a');
  });
  halo.needsUpdate = true;

  const spot = 9.45;
  strike(20, spot);

  // ---- the camera at the door, without the wall it looks through
  camera.position.set(20, 2.2, 16.2);
  camera.fov = 40;
  camera.updateProjectionMatrix();
  camera.lookAt(20, 1.51, 5);
  cut.update(0.1, d.pos, camera.position, true);
  const { drops, time } = rooms[0].material.uniforms;
  for (const wall of cut.sides) if (wall.axis === 'z' && wall.at > 11 && wall.at < 17) for (const slot of [wall.slot, wall.over]) if (slot != null) drops.value[slot] = 9;
  time.value = 14.2; // what sways and burns is caught always in the same moment

  // ---- the light: little from the moon, the torches low, and the gold of the chest
  const { moon, above, below } = engine.look.light;
  for (const [light, k] of [[moon, 0.6], [above, 0.3], [below, 0.35]]) light.value.multiplyScalar(k);
  for (const l of lamps) l.intensity = l.position.z < 12 && near(l.position.x, 20, 8) ? 1.8 : 0;
  for (const l of spare.slice(0, 2)) [l.intensity, l.distance] = [1.5, 3.2];
  gold.position.set(20, 2.4, 5.9);
  own.position.set(20, 2.6, spot + 1.7);
  engine.settle(scene, () => true); // the lamps have moved: which tile each one reaches, and the shadows

  player.root.visible = false; // paint() puts him a little lower: here he would leave a ghost
  const whole = picture(5, 46);
  player.root.visible = true;
  window.__shots = { whole, chest: alone(box, 10, [900, 2500]), hero: alone(his, 0, [900, 2500]) };
}

/** In the page: paints the banner from the pictures of stage(). Returns it as a PNG in a data: address. */
async function paint() {
  const { rgb, smooth, each, step, sheet, canvas, hall, NIGHT, SILVER } = kit;
  const [W, H] = [400, 210];
  const { whole, chest, hero: cut } = window.__shots;
  const LOW = 2; // the hero goes down a little: light passes between his hood and the chest
  const raw = sheet(W, H, 0, 0, whole);
  const page = sheet(W, H, 0, 0, whole.slice());
  const hero = sheet(W, H, 0, LOW, cut);
  const gold = sheet(W, H, 0, 0, chest);
  const { get, put, mix } = page;

  hall.dust(page, raw, H - 1);
  each(0, H - 1, W, H, (x, y) => put(x, y, get(x, y - 1))); // the wall that is gone leaves a line

  // ---- the night: at the sides, in the far corners, in the cave behind the name, under the last line
  each(0, 0, W, H, (x, y) => {
    const side = Math.abs(x - 199.5);
    const dark = [
      0.72 * smooth(125, 215, side + Math.max(0, y - 150) * 0.35),
      0.62 * smooth(160, 186, side),
      y > 90 ? 0.5 * smooth(80, 130, side) * smooth(152, 122, y) : side < 158 ? 0.36 + 0.24 * smooth(70, 0, y) : 0,
      0.66 * smooth(1, 0.45, Math.hypot((x - 200) / 82, (y - 193) / 18)),
    ];
    const flame = get(x, y)[1] > 195 && y > 120; // the two lanterns keep their light
    mix(x, y, NIGHT, step(Math.max(...dark) * (flame ? 0.2 : 1), 6, x, y));
  });
  each(137, 100, 264, 126, (x, y) => { // the V on the two shields is not the one to look at
    const c = get(x, y);
    if ((x < 153 || x > 247) && Math.min(...c) > 95) put(x, y, c.map((v) => v * 0.68));
  });

  for (const X of [59, 340]) each(X - 22, 123, X + 23, 168, (x, y) => { // the two lanterns warm what is near
    const k = step(smooth(1, 0.1, Math.hypot(x - X, y - 145) / 22), 5, x, y);
    put(x, y, get(x, y).map((v, i) => v * (1 + k * [0.7, 0.05, -0.4][i])));
  });
  for (const x of [58, 59, 340, 341]) put(x, 82, get(x, 81)); // the hook of the chains: the model has none

  hall.worn(page);
  hall.glow(page);
  hall.calm(page);
  hall.coins(page, (x) => 172 + 24 * Math.max(0, (x - 50) / 44) ** 1.5 - Math.sin(x / 6));
  hall.horns(page);
  for (const right of [false, true]) hall.pillar(page, right);
  hall.candles(page);
  hall.chest(page, gold);

  // ---- the hero. His shadow comes towards us
  const FOOT = 178 + LOW;
  each(196, 175, 202, 179, (x, y) => get(x, y)[1] > 30 && put(x, y, get(x + 12, y))); // a coin between his legs looks like a hole in him
  each(243, 171, 251, 177, (x, y) => put(x, y, get(x + 10, y))); // and one at the point of the blade hides it
  each(241, 173, 243, 176, (x, y) => put(x, y, get(240, y))); // its other half, on the carpet
  each(120, FOOT, 248, H, (x, y) => { // no shadow past the carpet: only the stump of the blade's would show there
    const up = (y - FOOT) / 0.62;
    if (hero.seen(Math.round(202 + (x - 202) / (1 + (y - FOOT) * 0.012)), Math.round(FOOT - up))) mix(x, y, NIGHT, step(0.62 - up * 0.006, 6, x, y));
  });
  hall.hero(page, hero);

  // ---- the V of the house, that was in the chest, the name and the last line
  kit.drawV(page, 186, 84);
  kit.writeName(page, 188);
  await kit.writeTop(page, 188);
  await kit.write(page, 'PRESS START', 156, 187, '#6a4a3c', SILVER);

  // ---- sparks around the V, a star on the name and on the katana
  put(243, 91, get(243, 92)); // a red dot out of the frame
  for (const [x, y] of [[179, 97], [172, 95], [173, 87], [178, 85], [222, 86], [229, 89], [226, 96], [221, 103]]) put(x, y, rgb(y % 2 ? '#ffd35c' : '#f0a63a'));
  for (const [x, y, r, far] of [[111, 30, 4, '#ffd35c'], [288, 57, 3, '#ffd35c'], [251, 177, 3, '#9cc4ff']]) kit.star(page, x, y, r, far);

  const small = canvas(W, H);
  small.putImageData(new ImageData(page.data, W), 0, 0);
  const big = canvas(W * 3, H * 3);
  big.imageSmoothingEnabled = false;
  big.drawImage(small.canvas, 0, 0, W * 3, H * 3);
  return big.canvas.toDataURL('image/png');
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.addInitScript(() => localStorage.setItem('vkeq-cookies', 'yes')); // no question in the picture
  await p.goto(URL);
  await start(p);
  await p.addScriptTag({ path: path.join(__dirname, 'title/kit.js') });
  await p.evaluate(stage);
  const png = Buffer.from((await p.evaluate(paint)).split(',')[1], 'base64');
  assert.ok(png.length < 400e3, `${png.length} bytes: too heavy for a link preview`);
  fs.writeFileSync(OUT, png);
  console.log(`saved public/banner.png, ${png.length} bytes`);
  await b.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
