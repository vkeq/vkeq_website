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

// The letters of the name, 24 pixels tall, as the line around them. What goes round the other way is a hole.
const LETTERS = {
  T: 'M0 0H24V10L20 6H16V20L18 24H6L8 20V6H4L0 10Z',
  R: 'M0 0H18L23 4V11L19 15H2V3Z M2 0H10V21L12 24H0L2 21Z M11 14L18 13L25 24H16Z M10 5V11H14L16 9V7L14 5Z',
  A: 'M8 0H18L24 20L26 24H15L17 21L16.5 19H9.5L9 21L11 24H0L2 20Z M13 5L10.6 14H15.4Z',
  D: 'M0 0H16L24 7V17L16 24H0L2 21V3Z M10 6V18H14L16 15.5V8.5L14 6Z',
  E: 'M0 0H20V9L17 6H10V9H16V15H10V18H18L21 15V24H0L2 21V3Z',
  S: 'M6 0H20V9L17 6H9L8 7V8.5L9 9.5H16L21 14V19L16 24H1V15L4 18H12L13 17V15.5L12 14.5H5L0 10.5V5Z',
  U: 'M0 0H12L10 3V16L12 18L14 16V3L12 0H24L22 3V18L16 24H8L2 18V3Z',
  N: 'M0 0H9L16 11V3L14 0H26L24 3V24H17L10 13V21L12 24H0L2 21V3Z',
  G: 'M7 0H22V9L19 6H10L8 8.5V15.5L10 18H15V15H12V10H24V20L20 24H7L0 17V7Z',
  O: 'M7 0H17L24 7V17L17 24H7L0 17V7Z M10 6L8 8.5V15.5L10 18H14L16 15.5V8.5L14 6Z',
};
// Where they stand, on two lines that bend a little: [letter, x, y]
const NAME = [
  [['T', 109, 29], ['R', 135, 27], ['A', 161, 26], ['D', 188, 26], ['E', 214, 26], ['R', 237, 27], ['S', 270, 29]], // between R and S a green candle
  [['D', 110, 57], ['U', 136, 55], ['N', 162, 54], ['G', 190, 54], ['E', 216, 54], ['O', 239, 55], ['N', 265, 57]],
];

// The V: the two blades of the logo in scripts/icons.mjs, and its colours, but straight. When it is this small the bent ones read as a U
const V = [
  '                          WW ',
  'Wl                       lWWm',
  'WWdl                    mkkkd',
  'WWdfl                   mklkd',
  ' WWdfl                 mkkkd ',
  ' WWdfl                 mklkd ',
  '  WWdfl               mkkkd  ',
  '  WWdfl              lmklkd  ',
  '   WWdfl            lWWWkd   ',
  '   WWdfl            dmmWWWl  ',
  '    WWdfl          WWddmmWWWl',
  '    WWdfl          WWdmlddmmd',
  '     WWdfl        WWdml   dd ',
  '     WWdfl        WWdml      ',
  '      WWdfl      WWdml       ',
  '      WWdfl      WWdml       ',
  '       WWdfl    WWdml        ',
  '       WWdfl    WWdml        ',
  '        WWdfl  WWdml         ',
  '        WWdfl  WWdml         ',
  '         WWdflWWdml          ',
  '         WWdfWWdml           ',
  '          WWdWWdl            ',
  '           WWWdm             ',
  '            Wdl              ',
  '             l               ',
];

/** In the page: sets the scene and leaves three pictures of it in window.__shots, RGBA: all of it, the chest cut out, the hero cut out. */
async function stage() {
  const d = window.__dungeon;
  const { scene, engine, player, camera, cut } = d;
  const { glows } = d.world;
  d.photo({ pixelScale: 3, hideUI: true });
  const nextFrame = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0; // from here on nothing moves by itself
  await new Promise((done) => nextFrame(done));

  const all = [];
  scene.traverse((o) => all.push(o));
  const his = [];
  player.root.traverse((o) => his.push(o));
  const near = (a, b, e = 0.05) => Math.abs(a - b) < e;
  const inside = (x, z, r) => (a, z2) => Math.hypot(a - x, z2 - z) < r;
  const uniforms = (o) => o.material?.uniforms ?? {};
  const find = (what, test) => {
    const list = all.filter(test);
    if (!list.length) throw new Error(`the game has no ${what} where this script looks for it`);
    return list;
  };

  // A room is a few meshes, with every point where it stands: to move a thing, its points are moved. `strip`: the colour of the point
  const rooms = find('rooms', (o) => o.isMesh && o.layers.mask === 1 && !o.position.lengthSq() && o.geometry.attributes.pal);
  const reshape = (what, test, to) => {
    let moved = 0;
    for (const { geometry } of rooms) {
      const { position: p, pal } = geometry.attributes;
      for (let i = 0; i < p.count; i++) {
        const at = [p.getX(i), p.getY(i), p.getZ(i)];
        if (!test(...at)) continue;
        p.setXYZ(i, ...to(...at, pal.array[i * 4]));
        p.needsUpdate = true;
        moved++;
      }
    }
    if (!moved) throw new Error(`the game has no ${what} where this script looks for it`);
  };

  // ---- what stays out: the animals, the white glints, the beams, most of the moonlight in the air, what the chart says
  for (const o of all) if ((o.isInstancedMesh && o.layers.mask === 4 && !his.includes(o)) || (o.isPoints && o.geometry.attributes.seed)) o.visible = false;
  glows.beams.forEach((_, i) => glows.beamAt.setW(i, 0));
  glows.beamAt.needsUpdate = true;
  const { tint } = glows.shaftsDrawn.geometry.attributes;
  tint.array.forEach((v, i) => (tint.array[i] = v * 0.3));
  tint.needsUpdate = true;
  const chart = uniforms(find('chart', (o) => uniforms(o).map?.value?.image?.width === 112)[0]).map.value;
  const ink = chart.image.getContext('2d');
  ink.fillStyle = '#081226';
  ink.fillRect(0, 0, 112, 44); // paint() draws bigger candles in it
  chart.needsUpdate = true;
  uniforms(find('windows', (o) => o.isMesh && o.layers.mask === 8 && o.material.side === 2 && uniforms(o).paint?.value.b > 1)[0]).paint.value.set('#1f3478');

  // ---- the treasury: the steps of the altar higher, the chest open, the bull and the bear nearer to it
  const STEPS = 2.55;
  reshape('plates of the columns', (x, y, z) => near(z, 3.88, 0.5) && near(x, 20, 3.2) && y < 0.12, (x, y, z) => [x, -1, z]);
  reshape('altar', (x, y, z) => inside(20, 6, 1.72)(x, z) && y < 0.36, (x, y, z) => [x, y * STEPS, z]);
  const box = find('chest', (o) => o.isMesh && near(o.position.x, 20, 0.01) && near(o.position.z, 5.5, 0.51) && o.position.y > 0.2);
  for (const o of box) o.position.y += 0.335 * (STEPS - 1);
  box.reduce((a, b) => (b.position.y > a.position.y ? b : a)).rotation.x = -2; // the highest is the lid
  for (const [name, x, z, to, turn] of [['bull', 15.9, 6.2, 17.35, 0], ['bear', 24.05, 6.2, 22.65, Math.PI]]) {
    const [statue] = find(name, (o) => o.isMesh && near(o.position.x, x) && near(o.position.z, z));
    reshape(`plinth of the ${name}`, (a, b, c) => inside(x, z, 0.76)(a, c) && b < 1.2, (a, b, c) => [a + to - x, b, c + 7.6 - z]);
    statue.position.set(to, 0.5, 7.6);
    statue.rotation.y = turn;
  }

  // ---- the carpet: without its small pattern, and sharp also where it is far. Behind his legs that was a smear
  const rug = uniforms(find('carpet', (o) => o.isMesh && near(o.position.x, 20) && near(o.position.y, 0.045, 0.002) && near(o.position.z, 9.5))[0]).map.value;
  const cloth = rug.image.getContext('2d');
  cloth.fillStyle = '#c4243c';
  cloth.fillRect(7, 7, rug.image.width - 14, rug.image.height - 14); // inside its borders
  Object.assign(rug, { minFilter: 1003, needsUpdate: true }); // NearestFilter

  // ---- in front, one on each side, the two pillars of the hall that carry a lantern: taller, and with the lantern towards the middle
  const lamps = find('lamps', (o) => o.isPointLight);
  const spare = lamps.filter((l) => l.position.z > 27); // of rooms we do not see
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

  // ---- the hero has just drawn the katana, and his scarf is in the wind
  const spot = 9.45;
  d.teleport(20, spot);
  player.root.position.set(20, 0, spot);
  player.facing = Math.PI - 0.35;
  player.play('stroke', 0.25); // slowly: until then he may be looking around
  for (let i = 0; i < 168; i++) player.animate(1 / 60, 0, 0, 0);
  [[1.66, 0.2, -0.75], [1.15, 0.3, -0.7]].forEach((turns, n) => turns.forEach((turn, k) => player.bone(`tail${n}${k}`).rotation.set(0, 0, turn)));
  for (const n of [0, 1]) player.bone(`tail${n}0`).scale.y = 1.7;
  const head = player.bone('head');
  head.rotateY(-2.0); // over his shoulder, he looks at us
  for (const o of head.children) if (o.isMesh) o.scale.y = 1; // with open eyes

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
  const own = lamps.find((l) => l.userData.own);
  const [gold] = find('lamp of the chest', (o) => o.isPointLight && near(o.position.x, 20) && near(o.position.z, 7.3));
  for (const l of lamps) l.intensity = l.position.z < 12 && near(l.position.x, 20, 8) ? 1.8 : 0;
  for (const l of spare.slice(0, 2)) [l.intensity, l.distance] = [1.5, 3.2];
  gold.position.set(20, 2.4, 5.9);
  own.position.set(20, 2.6, spot + 1.7);
  engine.settle(scene, () => true); // the lamps have moved: which tile each one reaches, and the shadows

  const picture = (lantern, golden) => {
    [own.intensity, gold.intensity] = [lantern, golden];
    engine.render(scene, camera, player.root.position);
    const g = Object.assign(document.createElement('canvas'), { width: 400, height: 210 }).getContext('2d');
    g.drawImage(d.renderer.domElement, 0, 0);
    return g.getImageData(0, 0, 400, 210).data;
  };
  player.root.visible = false; // paint() puts him a little lower: here he would leave a ghost
  const whole = picture(5, 46);
  player.root.visible = true;
  // A thing alone and in its own light: next to so much gold the chest would melt into it, and he has to be dark.
  // Its edges are taken without the gold, because light goes past them.
  const things = all.filter((o) => (o.isMesh || o.isPoints) && o.visible);
  const alone = (list, golden) => {
    const show = (these) => things.forEach((o) => (o.visible = these.includes(o)));
    show([]);
    const without = picture(2, 0);
    show(list);
    const edges = picture(2, 0);
    const out = picture(2, golden);
    let n = 0;
    for (let i = 0; i < out.length; i += 4) n += (out[i + 3] = [0, 1, 2].some((k) => Math.abs(edges[i + k] - without[i + k]) > 4) ? 255 : 0) / 255;
    if (n < 900 || n > 2500) throw new Error(`cut out of ${n} pixels: something is missing, or in the way`);
    return out;
  };
  window.__shots = { whole, chest: alone(box, 10), hero: alone(his, 0) };
}

/** In the page: paints the banner from the pictures of stage(). Returns it as a PNG in a data: address. */
async function paint({ V, PAL, LETTERS, NAME }) {
  const [W, H] = [400, 210];
  const { whole, chest, hero: cut } = window.__shots;
  const LOW = 2; // the hero goes down a little: light passes between his hood and the chest
  const hero = new Uint8ClampedArray(cut.length);
  hero.set(cut.subarray(0, -LOW * W * 4), LOW * W * 4);
  const out = whole.slice();
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const sum = (c) => c[0] + c[1] + c[2];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => ((v = clamp((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v));
  const each = (x0, y0, x1, y1, f) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) f(x, y); };
  const at = (x, y) => (y * W + x) * 4;
  const get = (x, y, from = out) => [...from.subarray(at(x, y), at(x, y) + 3)];
  const put = (x, y, c) => x >= 0 && y >= 0 && x < W && y < H && out.set(c, at(x, y));
  const mix = (x, y, c, k) => put(x, y, get(x, y).map((v, i) => v + (c[i] - v) * k));
  /** The colours around a pixel, `r` steps away at most, itself included. */
  const around = (x, y, r, from) => { const list = []; each(Math.max(0, x - r), Math.max(0, y - r), Math.min(W, x + r + 1), Math.min(H, y + r + 1), (a, b) => list.push(get(a, b, from))); return list; };
  const middle = (list) => list.sort((a, b) => sum(a) - sum(b))[list.length >> 1];
  const LINE = rgb('#14061c');
  /** Pixels, [x, y, colour], with a dark line around them. */
  const outlined = (list) => {
    for (const [x, y] of list) each(x - 1, y - 1, x + 2, y + 2, (a, b) => put(a, b, LINE));
    const line = (x, y) => get(x, y).every((v, i) => v === LINE[i]);
    for (let i = 0; i < 4; i++) for (const [x, y] of list) each(x - 2, y - 2, x + 3, y + 3, (a, b) => line(a - 1, b) + line(a + 1, b) + line(a, b - 1) + line(a, b + 1) > 2 && put(a, b, LINE)); // no speck of wall shut inside
    for (const [x, y, c] of list) put(x, y, c);
  };
  // light and dark go in `n` flat steps, with a chequered line where two of them meet
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const grain = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
  const step = (v, n, x, y) => Math.floor(v * n + 0.5 + grain(x, y) * 0.45) / n;

  // ---- dust: a pixel unlike all those around it
  each(0, 0, W, H - 1, (x, y) => {
    const c = get(x, y, whole);
    const list = around(x, y, 1, whole);
    if (list.filter((b) => Math.max(...b.map((v, i) => Math.abs(v - c[i]))) < 40).length < 2) put(x, y, middle(list));
  });
  each(0, H - 1, W, H, (x, y) => put(x, y, get(x, y - 1))); // the wall that is gone leaves a line

  // ---- the night: at the sides, in the far corners, in the cave behind the name, under the last line
  const NIGHT = rgb('#0b0926');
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

  // ---- the top of the back wall is worn: [from, to, how much higher that stone is]
  const WORN = [[82, 101, 3], [101, 106, -2], [106, 113, -4], [113, 120, -1], [128, 138, 2], [262, 270, 2], [276, 285, -2], [285, 292, -4], [292, 298, -3], [298, 318, 3]];
  for (const [a, b, up] of WORN) for (let x = a; x < b; x++) {
    const stone = [91, 92, 93, 94, 95, 96].map((y) => get(x, y)); // a dark line, and five pixels under it
    for (let y = Math.min(91, 91 - up); y < 97; y++) {
      const k = y - 91 + up;
      put(x, y, k < 0 ? get(x, 90) : stone[y < 91 && (x === a || x === b - 1) ? 0 : Math.min(k, 5)]);
    }
  }

  each(90, 91, 310, 186, (x, y) => { // the chest lights the altar and the floor, and its gold is that of the letters
    const k = step(smooth(1, 0.25, Math.hypot((x - 200) / 100, (y - 136) / 44)), 5, x, y);
    const [r, g, b] = get(x, y).map((v, i) => v * (1 + k * [0.24, 0.13, 0.05][i]));
    put(x, y, [r, g, Math.max(b, (g - 110) * 0.55)]);
  });

  // ---- drawn by hand, because the photograph of them is all noise: the heaps of gold, the horns, the two pillars
  for (const [x0, x1] of [[63, 94], [301, 336]]) { // far away: calm and dark
    const calm = [];
    each(x0, 116, x1, 143, (x, y) => calm.push([x, y, middle(around(x, y, 2)).map((v) => v * 0.85)]));
    for (const pixel of calm) put(...pixel);
  }
  const top = (x) => 172 + 24 * Math.max(0, (x - 50) / 44) ** 1.5 - Math.sin(x / 6); // the heap in front, coin by coin
  each(44, 170, 115, H, (x, y) => y > top(x) && put(x, y, rgb('#3f1d14')));
  const luck = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const SHADES = [['#fff0a6', '#ffc53d', '#a3500f'], ['#fdc84e', '#dc9226', '#7a3a10'], ['#d28a24', '#a2601a', '#542810'], ['#96591c', '#744414', '#38190e']];
  for (let y = 170, i = 0; y < H; y += 3) for (let x = 40 + (y % 2) * 4; x < 115; x += 8) {
    const [X, Y] = [x + Math.round(luck(++i) * 2), y + Math.round(luck(i + 500) * 1.6)];
    if (top(X + 3) > Y + 1.5 || luck(i + 900) < 0.1) continue;
    const [h, g, d] = SHADES[clamp(Math.floor(((Y - top(X + 3)) / 20 + luck(i + 300) * 0.75 - 0.12) / 0.38), 0, 3)]; // the light comes from above
    ['.hhhhh..', 'hggggghg', 'dggggggd', '.dddddd.'].forEach((row, b) => [...row].forEach((c, a) => c !== '.' && put(X + a, Y + b, rgb({ h, g, d }[c]))));
  }
  outlined(['o..........i', 'o..........i', 'oo........ii', '.oo......oi.', '..ioo..ooi..', '....oooo....'].flatMap((row, y) => [...row].flatMap((c, x) => (c === '.' ? [] : [[127 + x, 115 + y, rgb(c === 'i' ? '#fff6dc' : '#d9b27c')]]))));

  const STONE = ['#0d0b27', '#17122f', '#271c39', '#3b2940', '#573c46', '#7a5148', '#a56b4a', '#d08a52'].map(rgb);
  for (const right of [false, true]) each(0, 0, 53, H, (x, y) => {
    const X = right ? W - 1 - x : x;
    if (x > 38 && y > 73 && y < 93 && sum(get(X, y)) < 75) return; // the bracket of the lantern
    const edge = Math.round(y < 6 ? 47 + y * 0.8 : y < 28 ? 52 : y < 38 ? 52 - (y - 28) * 0.75 : 44.5 + (y - 38) * 0.027); // where the pillar ends
    if (x > edge) return;
    const turn = 31 + (y - 34) * 0.034; // where its next side begins, and where that one ends
    const front = x >= (y < 24 ? 40 : turn);
    if (x < 9.5 + (y - 34) * 0.037 && y > 33) return put(X, y, STONE[0]);
    const [cap, under] = front ? [Math.max(24, 23 + (x - 40) * 0.35), 34 + (x - 31) * 0.22] : [17 + x * 0.15, 32 + x * 0.06];
    let k;
    if (y < cap) k = front ? 2 : 1;
    else if (y < under) k = front ? 4 : 2; // the light comes from below
    else {
      const line = [62, 92, 137, 173].map((at) => y - Math.round(at + (front ? (x - 39) * (85 - at) * 0.0095 : 0)));
      const stone = line.filter((d) => d >= 0).length;
      k = (front ? [2, 3, 4, 5, 3] : [1, 1, 2, 3, 2])[stone];
      const far = Math.hypot(x - 59, y - 145);
      if (front && far < (stone === 3 ? 19 : 30)) k++;
      if (line.includes(0)) k -= 2;
      else if (line.includes(1)) k++;
      if (x >= edge - 1 && y > 100) k++;
    }
    if (x === edge) k = 1;
    put(X, y, STONE[clamp(k, 0, 7)]);
  });
  for (const right of [false, true]) each(47, 81, 62, 82, (x, y) => put(right ? W - 1 - x : x, y, rgb('#8a4c2a'))); // its light under the bracket

  // ---- the candles of the chart: [x, y, how tall, up or down]
  for (const [X, Y, tall, up] of [[163, 98, 8, 0], [169, 103, 9, 0], [174, 108, 6, 1], [222, 108, 6, 0], [227, 102, 10, 1], [233, 98, 8, 1]]) {
    const [color, edge] = (up ? ['#2fd27a', '#b4ffd0'] : ['#ff4a62', '#ffc0c6']).map(rgb);
    each(X, Y - 3, X + 4, Y + tall + 3, (x, y) => (y >= Y && y < Y + tall ? mix(x, y, x === X ? edge : color, 0.85) : x === X + 1 && mix(x, y, color, 0.85)));
  }

  // ---- the chest, what shines out of it, and the light of its gold
  const GLOW = ['#4a2a62', '#7a3a5a', '#b4553c', '#e07a28', '#ffa030'].map(rgb);
  each(140, 50, 260, 93, (x, y) => {
    const k = step(smooth(1.05, 0, Math.hypot((x - 200) / 52, (y - 94) / 38)), 5, x, y) * 5;
    if (k) mix(x, y, GLOW[k - 1], 0.3 + k * 0.09);
  });
  each(0, 0, W, H, (x, y) => {
    if (!chest[at(x, y) + 3]) return;
    const c = get(x, y, chest);
    put(x, y, y > 113 && c[0] > 64 && c[2] < 6 ? c.map((v) => v * 1.7) : c); // its brass is brighter
  });
  const LOCK = { O: '#170a08', h: '#ffdc5e', g: '#f09a28', d: '#a9470f', k: '#2a1008' };
  ['.OOOOO.', 'OhhhhhO', 'OgggggO', 'OggkggO', 'OggkggO', 'OddkddO', '.OdddO.', '..OOO..'].forEach((row, y) => [...row].forEach((c, x) => LOCK[c] && put(197 + x, 114 + y, rgb(LOCK[c]))));
  each(184, 88, 217, 112, (x, y) => mix(x, y, rgb(y + ((x + y) & 1) > 105 ? '#ffdc6e' : '#ffbe46'), step(0.95 * smooth(80, 102, y) * smooth(18, 12, Math.abs(x - 200.5)), 6, x, y)));

  // ---- the hero. His shadow comes towards us; there is gold on what looks at the chest, and the blade is bright
  const him = (x, y) => x >= 0 && y >= 0 && x < W && y < H && hero[at(x, y) + 3] > 0;
  const FOOT = 178 + LOW;
  each(196, 175, 202, 179, (x, y) => get(x, y)[1] > 30 && put(x, y, get(x + 12, y))); // a coin between his legs looks like a hole in him
  each(243, 171, 251, 177, (x, y) => put(x, y, get(x + 10, y))); // and one at the point of the blade hides it
  each(241, 173, 243, 176, (x, y) => put(x, y, get(240, y))); // its other half, on the carpet
  each(120, FOOT, 248, H, (x, y) => { // no shadow past the carpet: only the stump of the blade's would show there
    const up = (y - FOOT) / 0.62;
    if (him(Math.round(202 + (x - 202) / (1 + (y - FOOT) * 0.012)), Math.round(FOOT - up))) mix(x, y, NIGHT, step(0.62 - up * 0.006, 6, x, y));
  });
  each(150, 100, 260, FOOT + 5, (x, y) => {
    if (!him(x, y)) return;
    const free = (a, b) => [1, 2, 3].every((k) => !him(x + a * k, y + b * k));
    const hood = [-2, 0, 2].every((a) => [-2, 0, 2].every((b) => him(x + a, y + b))) && y < 141 + LOW;
    let c = get(x, y, hero);
    if (hood) c = middle(around(x, y, 2, hero)); // without the dark seam on its top
    if (free(0, -1) && y < 158) c = rgb(y < 134 ? '#fff0a6' : '#f0a63a');
    else if ((free(1, 0) || free(-1, 0)) && y < 145) c = rgb(y < 139 ? '#e2952b' : '#a4591c');
    put(x, y, c);
  });
  const blade = []; // two pixels of steel along the whole blade, and a dark line around it
  for (let x = 224; x < 254; x++) {
    let y = 184;
    while (y > 158 && !(him(x, y) && sum(get(x, y, hero)) > 190)) y--;
    if (y > 158) blade.push([x, y, rgb('#cfe2ff')], ...(x < 252 ? [[x, y - 1, rgb('#ffffff')]] : []));
  }
  outlined(blade);

  // ---- the V of the house, that was in the chest
  outlined(V.flatMap((row, y) => [...row].flatMap((letter, x) => (letter === ' ' ? [] : [[x + 186, y + 84, rgb(PAL[letter])]]))));

  // ---- the name and the two small lines. Light from the top left, `deep` pixels of side under the letters
  const GOLD = ['#fffbe0', '#fff0a6', '#ffdc5e', '#ffbf33', '#fb9a1e', '#dd7012', '#a9470f'].map(rgb);
  const SILVER = ['#ffffff', '#ffffff', '#e4dcf6', '#cdc0ea', '#9a90b8', '#6a6288', '#3a2f55'].map(rgb);
  const UNDER = ['#d2601a', '#8f3214', '#5e1d18', '#3a1020'].map(rgb);
  /** `list`: pixels, [x, y, how far down in the letter, from 0 to 1]. `side(b, x, y)`: the colour of the side, b pixels under the letter. */
  const carve = (list, ramp, deep, side) => {
    const filled = new Set(list.map(([x, y]) => at(x, y)));
    const has = (x, y) => filled.has(at(x, y));
    const sides = [];
    for (const [x, y] of list) for (let b = deep; b; b--) sides.push([x, y + b, side(b, x, y)]);
    const front = list.map(([x, y, t]) => {
      const v = 1 + t * 3.4;
      let k = Math.floor(v) + (v % 1 > 0.75 ? 1 : v % 1 > 0.4 ? (x + y) & 1 : 0); // whole rows, and chequered ones between two colours
      const gleam = x + y * 0.7 - 188;
      if ((gleam > 0 && gleam < 7) || (gleam > 9 && gleam < 11)) k -= 1;
      if (!has(x, y - 1) || !has(x - 1, y)) k -= 2;
      else if (!has(x, y + 1) || !has(x + 1, y)) k += 1;
      return [x, y, ramp[clamp(k, 0, 6)]];
    });
    outlined([...sides, ...front]);
  };
  const pen = canvas(W, H);
  NAME.forEach((line, row) => {
    const list = line.flatMap(([letter, X, Y]) => {
      const shape = new Path2D(LETTERS[letter]);
      const pixels = [];
      each(0, 0, 26, 24, (x, y) => pen.isPointInPath(shape, x + 0.5, y + 0.5) && pixels.push([x + X, y + Y, y / 23]));
      return pixels;
    });
    // the undersides look at the chest: more light in the middle
    carve(list, GOLD, 3 - row, (b, x, y) => UNDER[clamp(Math.floor(Math.abs(x - 200) / 42 + b * 0.55 + grain(x, y)), 0, 3)]);
  });
  const CANDLE = ['..w..', '..w..', 'wwwww', ...Array(6).fill('wgggd'), 'ddddd', '..w..', '..w..'];
  outlined(CANDLE.flatMap((line, y) => [...line].flatMap((c, x) => (c === '.' ? [] : [[263 + x, 26 + y, rgb({ w: '#c8ffdc', g: '#35dd86', d: '#128a52' }[c])]]))));
  pen.font = '8px "Press Start 2P"'; // a dot of these letters is one pixel
  await document.fonts.load(pen.font);
  pen.textBaseline = 'top';
  for (const [text, X, Y, side, ramp] of [['VKEQ', 166, 16, '#8f3214', GOLD], ['·', 201, 16, '#3a2f55', SILVER], ['THE', 212, 16, '#3a2f55', SILVER], ['PRESS START', 156, 187, '#6a4a3c', SILVER]]) {
    pen.clearRect(0, 0, W, H);
    pen.fillText(text, X, Y);
    if (text === 'VKEQ') for (const [x, y] of [[2, 3], [4, 3], [3, 4]]) pen.clearRect(X + x, Y + y, 1, 1); // its V is half full, and small it looks like a Y
    const { data } = pen.getImageData(0, 0, W, H);
    if (data.some((v, i) => i % 4 === 3 && v % 255)) throw new Error(`soft edges: "${text}" is off the grid`);
    const list = [];
    each(0, 0, W, H, (x, y) => data[at(x, y) + 3] && list.push([x, y, (y - Y) / 6]));
    carve(list, ramp, 1, () => rgb(side));
  }

  // ---- a thin blade on each side of the first line, sparks around the V, a star on the name and on the katana
  for (const s of [-1, 1]) {
    const rule = [];
    each(0, 0, 44, 3, (x, y) => (x < 3 || (x < 26 && y) || y === 1) && rule.push([s < 0 ? 160 - x : 239 + x, 18 + y, rgb(y === (x < 3 ? 0 : 1) ? (x < 26 ? '#fff0a6' : '#ffbf33') : '#dd7012')]));
    outlined(rule);
  }
  put(243, 91, get(243, 92)); // a red dot out of the frame
  for (const [x, y] of [[179, 97], [172, 95], [173, 87], [178, 85], [222, 86], [229, 89], [226, 96], [221, 103]]) put(x, y, rgb(y % 2 ? '#ffd35c' : '#f0a63a'));
  for (const [X, Y, r, far] of [[111, 30, 4, '#ffd35c'], [288, 57, 3, '#ffd35c'], [251, 177, 3, '#9cc4ff']]) for (let i = -r; i <= r; i++) for (const [x, y] of [[i, 0], [0, i]]) put(X + x, Y + y, rgb(Math.abs(i) > r * 0.6 ? far : '#ffffff'));

  const small = canvas(W, H);
  small.putImageData(new ImageData(out, W), 0, 0);
  const big = canvas(W * 3, H * 3);
  big.imageSmoothingEnabled = false;
  big.drawImage(small.canvas, 0, 0, W * 3, H * 3);
  return big.canvas.toDataURL('image/png');
}

(async () => {
  const { PAL } = await import('./icons.mjs');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.addInitScript(() => {
    localStorage.setItem('vkeq-cookies', 'yes'); // no question in the picture
    let seed = 7; // and always the same dungeon
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  });
  await p.goto(URL);
  await start(p);
  await p.evaluate(stage);
  const png = Buffer.from((await p.evaluate(paint, { V, PAL, LETTERS, NAME })).split(',')[1], 'base64');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], 'size of the picture');
  assert.ok(png.length < 400e3, `${png.length} bytes: too heavy for a link preview`);
  fs.writeFileSync(OUT, png);
  console.log(`saved public/banner.png, ${png.length} bytes`);
  await b.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
