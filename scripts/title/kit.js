// What the pictures of the title screen share: the treasury made ready for a photograph, pixels to paint one by one, the letters of the name and the V.
// It runs in the page of the game, not in Node: ../title.cjs and ../banner.cjs put it there.
(() => {
  // ---------------- the place ----------------
  /** The treasury as the title screen shows it. Returns what a picture needs: its things, its lamps, and picture() and alone() to photograph them. */
  function treasury(W, H) {
    const d = window.__dungeon;
    const { scene, engine, player, camera } = d;
    const { glows } = d.world;
    d.photo({ pixelScale: innerWidth / W, hideUI: true });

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
          if (!test(...at, pal.array[i * 4 + 2])) continue; // the last one: the wall it goes away with
          p.setXYZ(i, ...to(...at, pal.array[i * 4]));
          p.needsUpdate = true;
          moved++;
        }
      }
      if (!moved) throw new Error(`the game has no ${what} where this script looks for it`);
    };
    /** What the katana can break is many things in one mesh: the one that stands at x, z goes somewhere else. */
    const move = (what, [x, z], [toX, toZ]) => {
      for (const { instanceMatrix: m } of all.filter((o) => o.isInstancedMesh)) for (let i = 0; i < m.array.length; i += 16) {
        if (!near(m.array[i + 12], x) || !near(m.array[i + 14], z)) continue;
        [m.array[i + 12], m.array[i + 14], m.needsUpdate] = [toX, toZ, true];
        return;
      }
      throw new Error(`the game has no ${what} where this script looks for it`);
    };

    // ---- what stays out: the animals, the white glints, the beams, most of the moonlight in the air, what the chart says
    for (const o of all) if ((o.isInstancedMesh && o.layers.mask === 4 && !his.includes(o)) || (o.isPoints && o.geometry.attributes.seed)) o.visible = false;
    glows.beams.forEach((_, i) => glows.beamAt.setW(i, 0));
    glows.beamAt.needsUpdate = true;
    const { tint } = glows.shaftsDrawn.geometry.attributes;
    tint.array.forEach((v, i) => i % 4 < 3 && (tint.array[i] = v * 0.3)); // the fourth number is the wall they sink with
    tint.needsUpdate = true;
    const chart = uniforms(find('chart', (o) => uniforms(o).map?.value?.image?.width === 112)[0]).map.value;
    const ink = chart.image.getContext('2d');
    ink.fillStyle = '#081226';
    ink.fillRect(0, 0, 112, 44); // bigger candles are painted in it
    chart.needsUpdate = true;
    uniforms(find('windows', (o) => o.isMesh && o.layers.mask === 8 && o.material.side === 2 && uniforms(o).paint?.value.b > 1)[0]).paint.value.set('#1f3478');

    // ---- the steps of the altar higher, the chest open, the bull and the bear nearer to it
    const STEPS = 2.55;
    reshape('plates of the columns', (x, y, z) => near(z, 3.88, 0.5) && near(x, 20, 3.2) && y < 0.12, (x, y, z) => [x, -1, z]);
    reshape('altar', (x, y, z) => inside(20, 6, 1.72)(x, z) && y < 0.36, (x, y, z) => [x, y * STEPS, z]);
    const box = find('chest', (o) => o.isMesh && near(o.position.x, 20, 0.01) && near(o.position.z, 5.5, 0.51) && o.position.y > 0.2);
    for (const o of box) o.position.y += 0.335 * (STEPS - 1);
    const lid = box.reduce((a, b) => (b.position.y > a.position.y ? b : a)); // the highest
    lid.rotation.x = -2;
    const statues = {};
    for (const [name, x, z, to, turn] of [['bull', 15.9, 6.2, 17.35, 0], ['bear', 24.05, 6.2, 22.65, Math.PI]]) {
      const [statue] = find(name, (o) => o.isMesh && near(o.position.x, x) && near(o.position.z, z));
      reshape(`plinth of the ${name}`, (a, b, c) => inside(x, z, 0.76)(a, c) && b < 1.2, (a, b, c) => [a + to - x, b, c + 7.6 - z]);
      statue.position.set(to, 0.5, 7.6);
      statue.rotation.y = turn;
      statues[name] = statue;
    }

    // ---- the carpet: without its small pattern, and sharp also where it is far. Behind his legs that was a smear
    const rug = uniforms(find('carpet', (o) => o.isMesh && near(o.position.x, 20) && near(o.position.y, 0.045, 0.002) && near(o.position.z, 9.5))[0]).map.value;
    const cloth = rug.image.getContext('2d');
    cloth.fillStyle = '#c4243c';
    cloth.fillRect(7, 7, rug.image.width - 14, rug.image.height - 14); // inside its borders
    Object.assign(rug, { minFilter: 1003, needsUpdate: true }); // NearestFilter

    // ---- the lamps. `gold`: the one of the chest. `own`: the one that follows the hero. `spare`: of rooms we do not see, to put where one wants
    const lamps = find('lamps', (o) => o.isPointLight);
    const spare = lamps.filter((l) => l.position.z > 27);
    const own = lamps.find((l) => l.userData.own);
    const [gold] = find('lamp of the chest', (o) => o.isPointLight && near(o.position.x, 20) && near(o.position.z, 7.3));

    /** The hero there, as if he had just drawn the katana, and his scarf in the wind. `t`: which moment of it, 0 to 1. */
    const strike = (x, z, t = null) => {
      d.teleport(x, z);
      player.root.position.set(x, 0, z);
      player.facing = Math.PI - 0.35;
      player.play('stroke', 0.25); // slowly: until then he may be looking around
      for (let i = 0; i < 168; i++) player.animate(1 / 60, 0, 0, 0);
      wind(t);
      for (const n of [0, 1]) player.bone(`tail${n}0`).scale.y = 1.7;
      const head = player.bone('head');
      head.rotateY(-2.0); // over his shoulder, he looks at us
      for (const o of head.children) if (o.isMesh) o.scale.y = 1; // with open eyes
    };
    const wind = (t) => [[1.66, 0.2, -0.75], [1.15, 0.3, -0.7]].forEach((turns, n) => turns.forEach((turn, k) => player.bone(`tail${n}${k}`).rotation.set(0, 0, turn + (t === null ? 0 : 0.16 * (k + 0.6) * Math.sin((t - k * 0.17 - n * 0.12) * 2 * Math.PI)))));

    /** What the camera sees now. The lamps that have moved need engine.settle(scene, () => true) first. */
    const picture = (lantern, golden) => {
      [own.intensity, gold.intensity] = [lantern, golden];
      engine.render(scene, camera, player.root.position);
      const g = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d');
      g.drawImage(d.renderer.domElement, 0, 0);
      return g.getImageData(0, 0, W, H).data;
    };
    /**
     * A thing alone and in its own light: next to so much gold the chest would melt into it, and the hero has to be dark.
     * Its edges are taken without the gold, because light goes past them. `least` and `most`: how many pixels it may have.
     */
    const alone = (list, golden, [least, most]) => {
      const things = all.filter((o) => (o.isMesh || o.isPoints) && o.visible);
      const show = (these) => things.forEach((o) => (o.visible = these.includes(o)));
      show([]);
      const without = picture(2, 0);
      show(list);
      const edges = picture(2, 0);
      const out = picture(2, golden);
      show(things);
      let n = 0;
      for (let i = 0; i < out.length; i += 4) n += (out[i + 3] = [0, 1, 2].some((k) => Math.abs(edges[i + k] - without[i + k]) > 4) ? 255 : 0) / 255;
      if (n < least || n > most) throw new Error(`cut out of ${n} pixels: something is missing, or in the way`);
      return out;
    };
    /**
     * What the last picture() was made of (see src/render.js, 1. shapes): nine numbers for each pixel, where it is (x, y, z), which way it faces
     * and the colour of the thing without any light. All 0 where there is only the cave.
     */
    const shapes = () => {
      const { tShape, tColour, lens, back } = engine.look.light;
      const gl = d.renderer.getContext();
      const { width, height } = d.renderer.domElement;
      const read = ({ value }) => {
        const out = new Float32Array(width * height * 4);
        const [was, mine] = [gl.getParameter(gl.FRAMEBUFFER_BINDING), gl.createFramebuffer()];
        gl.bindFramebuffer(gl.FRAMEBUFFER, mine);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, d.renderer.properties.get(value).__webglTexture, 0);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, out);
        gl.bindFramebuffer(gl.FRAMEBUFFER, was);
        gl.deleteFramebuffer(mine);
        return out;
      };
      const [shape, colour] = [read(tShape), read(tColour)];
      const m = back.value.elements;
      const turn = (x, y, z, w) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i] * w); // from the camera to the room
      const out = new Float32Array(W * H * 9);
      each(0, 0, W, H, (x, y) => {
        const i = ((height - 1 - y) * width + x) * 4; // the first row is the lowest
        const deep = shape[i + 2] + shape[i + 3];
        if (deep <= 0) return;
        let [a, b] = [shape[i], shape[i + 1]];
        const c = 1 - Math.abs(a) - Math.abs(b);
        if (c < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
        const long = Math.hypot(a, b, c);
        const place = turn((((x + 0.5) / width) * 2 - 1) * lens.value.x * deep, (1 - ((y + 0.5) / height) * 2) * lens.value.y * deep, -deep, 1);
        out.set([...place, ...turn(a / long, b / long, c / long, 0), colour[i], colour[i + 1], colour[i + 2]], (y * W + x) * 9);
      });
      if (!out.some((v) => v)) throw new Error('the engine does not say what the picture is made of');
      return out;
    };
    return { d, all, his, near, inside, find, rooms, reshape, move, glows, box, lid, statues, lamps, spare, own, gold, picture, alone, shapes, strike, wind };
  }

  // ---------------- pixels ----------------
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const sum = (c) => c[0] + c[1] + c[2];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => ((v = clamp((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v));
  const middle = (list) => list.sort((a, b) => sum(a) - sum(b))[list.length >> 1];
  const luck = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const each = (x0, y0, x1, y1, f) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) f(x, y); };
  // light and dark go in `n` flat steps, with a chequered line where two of them meet
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const grain = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
  const step = (v, n, x, y) => Math.floor(v * n + 0.5 + grain(x, y) * 0.45) / n;
  const LINE = rgb('#14061c');
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });

  /** A picture to paint one pixel at a time. x0, y0: what the first pixel is called. `data`: RGBA, empty if there is none. */
  function sheet(W, H, x0 = 0, y0 = 0, data = new Uint8ClampedArray(W * H * 4)) {
    const at = (x, y) => ((y - y0) * W + x - x0) * 4;
    const has = (x, y) => x >= x0 && y >= y0 && x < x0 + W && y < y0 + H;
    const get = (x, y) => [...data.subarray(at(x, y), at(x, y) + 3)];
    const seen = (x, y) => has(x, y) && data[at(x, y) + 3] > 0;
    const put = (x, y, [r, g, b], a = 255) => has(x, y) && data.set([r, g, b, a], at(x, y));
    const mix = (x, y, c, k) => put(x, y, get(x, y).map((v, i) => v + (c[i] - v) * k));
    /** The colours around a pixel, `r` steps away at most, itself included. */
    const around = (x, y, r) => { const list = []; each(Math.max(x0, x - r), Math.max(y0, y - r), Math.min(x0 + W, x + r + 1), Math.min(y0 + H, y + r + 1), (a, b) => list.push(get(a, b))); return list; };
    /** Pixels, [x, y, colour], with a dark line around them. */
    const outlined = (list) => {
      for (const [x, y] of list) each(x - 1, y - 1, x + 2, y + 2, (a, b) => put(a, b, LINE));
      const line = (x, y) => has(x, y) && get(x, y).every((v, i) => v === LINE[i]);
      for (const [x, y] of list) each(x - 2, y - 2, x + 3, y + 3, (a, b) => line(a - 1, b) + line(a + 1, b) + line(a, b - 1) + line(a, b + 1) > 2 && put(a, b, LINE)); // no speck of wall shut inside
      for (const [x, y, c] of list) put(x, y, c);
    };
    return { W, H, x0, y0, data, at, has, get, seen, put, mix, around, outlined };
  }

  // ---------------- the letters ----------------
  // 24 pixels tall, as the line around them. What goes round the other way is a hole.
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
  // Where they stand, on two lines that bend a little: [letter, x, y]. The middle is x = 200
  const NAME = [
    [['T', 109, 29], ['R', 135, 27], ['A', 161, 26], ['D', 188, 26], ['E', 214, 26], ['R', 237, 27], ['S', 270, 29]], // between R and S a green candle
    [['D', 110, 57], ['U', 136, 55], ['N', 162, 54], ['G', 190, 54], ['E', 216, 54], ['O', 239, 55], ['N', 265, 57]],
  ];
  const GOLD = ['#fffbe0', '#fff0a6', '#ffdc5e', '#ffbf33', '#fb9a1e', '#dd7012', '#a9470f'].map(rgb);
  const SILVER = ['#ffffff', '#ffffff', '#e4dcf6', '#cdc0ea', '#9a90b8', '#6a6288', '#3a2f55'].map(rgb);
  const UNDER = ['#d2601a', '#8f3214', '#5e1d18', '#3a1020'].map(rgb);

  /**
   * Letters in metal: light from the top left, `deep` pixels of side under them. `list`: pixels, [x, y, how far down in the letter, from 0 to 1].
   * `side(b, x, y)`: the colour of the side, b pixels under the letter. `gleam`: where the ray of light crosses the first row, if there is one.
   */
  function carve(on, list, ramp, deep, side, gleam) {
    const filled = new Set(list.map(([x, y]) => on.at(x, y)));
    const has = (x, y) => filled.has(on.at(x, y));
    const sides = [];
    for (const [x, y] of list) for (let b = deep; b; b--) sides.push([x, y + b, side(b, x, y)]);
    const front = list.map(([x, y, t]) => {
      const v = 1 + t * 3.4;
      let k = Math.floor(v) + (v % 1 > 0.75 ? 1 : v % 1 > 0.4 ? (x + y) & 1 : 0); // whole rows, and chequered ones between two colours
      const ray = x + y * 0.7 - gleam;
      if ((ray > 0 && ray < 7) || (ray > 9 && ray < 11)) k -= 1;
      if (!has(x, y - 1) || !has(x - 1, y)) k -= 2;
      else if (!has(x, y + 1) || !has(x + 1, y)) k += 1;
      return [x, y, ramp[clamp(k, 0, 6)]];
    });
    on.outlined([...sides, ...front]);
  }
  /** The name on two lines, and the candle that is its apostrophe. */
  function writeName(on, gleam) {
    const pen = canvas(26, 24);
    NAME.forEach((line, row) => {
      const list = line.flatMap(([letter, X, Y]) => {
        const shape = new Path2D(LETTERS[letter]);
        const pixels = [];
        each(0, 0, 26, 24, (x, y) => pen.isPointInPath(shape, x + 0.5, y + 0.5) && pixels.push([x + X, y + Y, y / 23]));
        return pixels;
      });
      // the undersides look at the chest: more light in the middle
      carve(on, list, GOLD, 3 - row, (b, x, y) => UNDER[clamp(Math.floor(Math.abs(x - 200) / 42 + b * 0.55 + grain(x, y)), 0, 3)], gleam);
    });
    const CANDLE = ['..w..', '..w..', 'wwwww', ...Array(6).fill('wgggd'), 'ddddd', '..w..', '..w..'];
    on.outlined(CANDLE.flatMap((line, y) => [...line].flatMap((c, x) => (c === '.' ? [] : [[263 + x, 26 + y, rgb({ w: '#c8ffdc', g: '#35dd86', d: '#128a52' }[c])]]))));
  }
  /** Small words, in the font of the game: a dot of its letters is one pixel. */
  async function write(on, text, X, Y, side, ramp, gleam) {
    const pen = canvas(on.W, 12);
    pen.font = '8px "Press Start 2P"';
    await document.fonts.load(pen.font);
    pen.textBaseline = 'top';
    pen.fillText(text, 0, 0);
    if (text === 'VKEQ') for (const [x, y] of [[2, 3], [4, 3], [3, 4]]) pen.clearRect(x, y, 1, 1); // its V is half full, and small it looks like a Y
    const { data } = pen.getImageData(0, 0, on.W, 12);
    if (data.some((v, i) => i % 4 === 3 && v % 255)) throw new Error(`soft edges: "${text}" is off the grid`);
    const list = [];
    each(0, 0, on.W, 12, (x, y) => data[(y * on.W + x) * 4 + 3] && list.push([x + X, y + Y, y / 6]));
    carve(on, list, ramp, 1, () => rgb(side), gleam);
  }
  /** The first line, VKEQ · THE, and a thin blade on each side of it. */
  async function writeTop(on, gleam) {
    for (const [text, X, side, ramp] of [['VKEQ', 166, '#8f3214', GOLD], ['·', 201, '#3a2f55', SILVER], ['THE', 212, '#3a2f55', SILVER]]) await write(on, text, X, 16, side, ramp, gleam);
    for (const s of [-1, 1]) {
      const rule = [];
      each(0, 0, 44, 3, (x, y) => (x < 3 || (x < 26 && y) || y === 1) && rule.push([s < 0 ? 160 - x : 239 + x, 18 + y, rgb(y === (x < 3 ? 0 : 1) ? (x < 26 ? '#fff0a6' : '#ffbf33') : '#dd7012')]));
      on.outlined(rule);
    }
  }
  /** The same words in the moonlight: each colour of the metal has one of silver. */
  function silver(day) {
    const on = sheet(day.W, day.H, day.x0, day.y0, day.data.slice());
    const COLD = ['#d3dffa', '#b3c2f0', '#94a5de', '#7989c8', '#6170b0', '#4b5894', '#394376'].map(rgb);
    const DEEP = ['#303872', '#242a5a', '#1a1e44', '#121331'].map(rgb);
    const CANDLE = ['#c8ffdc', '#35dd86', '#128a52'].map(rgb);
    const to = new Map([[GOLD, COLD], [SILVER, COLD], [UNDER, DEEP], [CANDLE, [COLD[0], COLD[3], COLD[5]]]].flatMap(([from, cold]) => from.map((c, i) => [String(c), cold[i]])));
    each(day.x0, day.y0, day.x0 + day.W, day.y0 + day.H, (x, y) => on.seen(x, y) && on.put(x, y, to.get(String(on.get(x, y))) ?? LINE));
    return on;
  }

  // ---------------- the V ----------------
  // The two blades of the logo in scripts/icons.mjs, and its colours, but straight. When it is this small the bent ones read as a U
  const PAL = { W: '#ffffff', l: '#cdc0ea', m: '#9a90b8', d: '#6a6288', f: '#3a2f55', k: '#07050d' };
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
  const drawV = (on, X, Y) => on.outlined(V.flatMap((row, y) => [...row].flatMap((letter, x) => (letter === ' ' ? [] : [[x + X, y + Y, rgb(PAL[letter])]]))));
  /** A small star. `far`: the colour of its points. */
  const star = (on, X, Y, r, far) => { for (let i = -r; i <= r; i++) for (const [x, y] of [[i, 0], [0, i]]) on.put(X + x, Y + y, rgb(Math.abs(i) > r * 0.6 ? far : '#ffffff')); };

  // ---------------- the treasury, painted over its photograph ----------------
  // Everything is where the banner has it, 400 x 210 pixels with the middle at x = 200: a larger sheet has more around it.
  const NIGHT = rgb('#0b0926');
  const hall = {
    /** No dust: a pixel unlike all those around it. `raw`: the photograph as it was, down to row `y1`. `almost`: how far two colours are still alike. */
    dust(on, raw, y1, almost = 40) {
      const { put } = on;
      each(raw.x0, raw.y0, raw.x0 + raw.W, y1, (x, y) => {
        const c = raw.get(x, y);
        const list = raw.around(x, y, 1);
        if (list.filter((b) => Math.max(...b.map((v, i) => Math.abs(v - c[i]))) < almost).length < 2) put(x, y, middle(list));
      });
    },
    /** Flat areas: a pixel takes the mean of those around it that are almost like it. The noise of a photograph goes, its lines stay. */
    flat(on, almost = 18, times = 2) {
      for (let n = 0; n < times; n++) {
        const from = on.data.slice();
        each(1, 1, on.W - 1, on.H - 1, (x, y) => {
          const i = (y * on.W + x) * 4;
          let [r, g, b, many] = [0, 0, 0, 0];
          for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) {
            const j = i + (v * on.W + u) * 4;
            if (Math.abs(from[j] - from[i]) + Math.abs(from[j + 1] - from[i + 1]) + Math.abs(from[j + 2] - from[i + 2]) > almost) continue;
            (r += from[j]), (g += from[j + 1]), (b += from[j + 2]), many++;
          }
          on.data.set([Math.round(r / many), Math.round(g / many), Math.round(b / many)], i);
        });
      }
    },
    /** The top of the back wall is worn: [from, to, how much higher that stone is]. */
    worn(on) {
      const { get, put } = on;
      const WORN = [[82, 101, 3], [101, 106, -2], [106, 113, -4], [113, 120, -1], [128, 138, 2], [262, 270, 2], [276, 285, -2], [285, 292, -4], [292, 298, -3], [298, 318, 3]];
      for (const [a, b, up] of WORN) for (let x = a; x < b; x++) {
        const stone = [91, 92, 93, 94, 95, 96].map((y) => get(x, y)); // a dark line, and five pixels under it
        for (let y = Math.min(91, 91 - up); y < 97; y++) {
          const k = y - 91 + up;
          put(x, y, k < 0 ? get(x, 90) : stone[y < 91 && (x === a || x === b - 1) ? 0 : Math.min(k, 5)]);
        }
      }
    },
    /** The chest lights the altar and the floor, and its gold is that of the letters. `but(x, y)`: pixels that have this light already. */
    glow(on, but) {
      const { get, put } = on;
      each(90, 91, 310, 186, (x, y) => {
        if (but?.(x, y)) return;
        const k = step(smooth(1, 0.25, Math.hypot((x - 200) / 100, (y - 136) / 44)), 5, x, y);
        const [r, g, b] = get(x, y).map((v, i) => v * (1 + k * [0.24, 0.13, 0.05][i]));
        put(x, y, [r, g, Math.max(b, (g - 110) * 0.55)]);
      });
    },
    /** The heaps far away: calm and dark, their photograph is all noise. `places`: others, [from x, to x, from y, to y]. */
    calm(on, places = [[63, 94], [301, 336]], dark = 0.85) {
      const { put, around } = on;
      for (const [x0, x1, y0 = 116, y1 = 143] of places) {
        const calm = [];
        each(x0, y0, x1, y1, (x, y) => calm.push([x, y, middle(around(x, y, 2)).map((v) => v * dark)]));
        for (const pixel of calm) put(...pixel);
      }
    },
    /** The heap in front, coin by coin. `top(x)`: where it ends. */
    coins(on, top) {
      const { put } = on;
      each(44, 170, 115, on.y0 + on.H, (x, y) => y > top(x) && put(x, y, rgb('#3f1d14')));
      const SHADES = [['#fff0a6', '#ffc53d', '#a3500f'], ['#fdc84e', '#dc9226', '#7a3a10'], ['#d28a24', '#a2601a', '#542810'], ['#96591c', '#744414', '#38190e']];
      for (let y = 170, i = 0; y < on.y0 + on.H; y += 3) for (let x = 40 + (y % 2) * 4; x < 115; x += 8) {
        const [X, Y] = [x + Math.round(luck(++i) * 2), y + Math.round(luck(i + 500) * 1.6)];
        if (top(X + 3) > Y + 1.5 || luck(i + 900) < 0.1) continue;
        const [h, g, d] = SHADES[clamp(Math.floor(((Y - top(X + 3)) / 20 + luck(i + 300) * 0.75 - 0.12) / 0.38), 0, 3)]; // the light comes from above
        ['.hhhhh..', 'hggggghg', 'dggggggd', '.dddddd.'].forEach((row, b) => [...row].forEach((c, a) => c !== '.' && put(X + a, Y + b, rgb({ h, g, d }[c]))));
      }
    },
    /**
     * A heap of coins to paint in many lights. `line`: [x, y]... its outline from left to right, `foot(x)`: where it ends in front, `size`: 0 the coins of a heap far away, 1 of one near us.
     * Returns its pixels, [x, y, part, how far right it is on the heap (-1 to 1), how far down (0 to 1), a number of its coin (0 to 1)]. The parts: h the light of a coin, g its gold, m its mark, d its shade, k what is between them.
     */
    heap(line, foot, size) {
      const top = (x) => { const i = Math.max(1, line.findIndex(([a]) => a > x)); const [[a, b], [c, d]] = [line[i - 1], line[i]]; return b + ((d - b) * (x - a)) / (c - a); };
      const [x0, x1] = [line[0][0], line.at(-1)[0]];
      const COINS = size ? [
        ['..hhhhhh..', 'hhgggggggh', 'hggggggggd', 'ddggggggdd', '..dddddd..'], // flat
        ['..hhhhhh..', 'hhggggghgh', 'hggmmgghgd', 'ddggggggdd', '..dddddd..'],
        ['.hhhhh....', 'hggggghhh.', 'hgggmmgggh', 'ddggggggdd', '..ddddddd.'], // it leans
        ['....hhhhh.', '.hhhgggggh', 'hgggmmgggd', 'ddggggggdd', '.ddddddd..'],
        ['..hhhh..', '.hggggh.', 'hggmmggd', 'hgmhhmgd', 'hgmhgmgd', 'dggmmggd', '.dggggd.', '..dddd..'], // it stands
      ] : [['.hhh.', 'hgggd', '.ddd.'], ['.hhh.', 'hgggd', '.ddd.'], ['.hh..', 'hgghd', 'dgggd', '.dd..'], ['hhhh', 'dggd', '.dd.']];
      const [wide, tall] = size ? [9, 4] : [5, 2];
      const pixels = new Map();
      const put = (x, y, part, own) => {
        const [a, b] = [top(clamp(x, x0, x1 - 1)), foot(x)];
        const half = (x1 - x0) / 2;
        pixels.set(`${x},${y}`, [x, y, part, clamp((x - x0 - half) / half, -1, 1), clamp((y - a) / Math.max(1, b - a), 0, 1), own]);
      };
      for (let x = x0; x < x1; x++) for (let y = Math.round(top(x)) + 1; y < foot(x) - 1; y++) put(x, y, 'k', 0.5);
      let i = 0;
      for (let y = Math.min(...line.map(([, b]) => b)) - 1, row = 0; y < Math.max(foot(x0), foot(x1), foot((x0 + x1) / 2)); y += tall, row++) for (let x = x0 - 3 + (row % 2) * (wide >> 1); x < x1; x += wide) {
        const [X, Y] = [x + Math.round((luck(++i) - 0.5) * wide * 0.5), y + Math.round((luck(i + 500) - 0.5) * tall * 0.7)];
        const mid = X + (wide >> 1);
        if (mid < x0 || mid >= x1 || top(mid) > Y + 2 || foot(mid) < Y + 2) continue;
        const coin = COINS[Math.floor(luck(i + 700) ** 1.4 * COINS.length)];
        coin.forEach((r, b) => [...r].forEach((c, a) => c !== '.' && put(X + a, Y + b, c, luck(i + 300))));
      }
      return [...pixels.values()];
    },
    /** What lies among the coins, in the light of gold: pixels, [x, y, colour]. `kind`: crown, cup, ruby, emerald, sapphire or stack, which is as many coins as `tall` says. */
    jewel(kind, X, Y, tall = 1) {
      const INK = { w: '#fffbe0', h: '#ffe68a', g: '#ffbf33', m: '#dd8420', d: '#9a4a16', k: '#4a2010' };
      const GEMS = { ruby: ['#ffd0d0', '#ff5a68', '#d01c3c', '#7a0f30'], emerald: ['#e0ffe8', '#5cf0a0', '#1fa866', '#0c5a48'], sapphire: ['#e0f0ff', '#6cb0ff', '#2f63d8', '#1b2c86'] };
      const CROWN = [
        '........w.........',
        '.......hgm........',
        '.w.....hgm.....w..',
        'hgm...hhgmd...hgm.',
        'hgm...hggmd...hgm.',
        '.hhm..hggmd..hgd..',
        '.hggm.hggmd.hgmd..',
        '.hgggmhggmdhggmd..',
        '.hgg01gg01gg01md..',
        '.hgg23gg23gg23md..',
        '.hhhhhhhhhhhhgmd..',
        '..mmmmmmmmmmmdd...',
        '...kkkkkkkkkkk....',
      ];
      const CUP = ['whhhhhhhm', 'hkkkkkkmd', 'hhggggmmd', '.hg01gmd.', '.hg23gmd.', '..hggmd..', '...hgd...', '....g....', '...hgd...', '....g....', '..hhgmd..', '.mmmmmdd.'];
      const GEM = ['..011..', '.01112.', '0111223', '1122233', '.12233.', '..233..', '...3...'];
      const STACK = ['.hhhhhh.', 'hggggggm', 'hgggggmm', ...Array(tall - 1).fill(['dmmmmmdd', 'hggggmmm']).flat(), 'dmmmmddd', '.dddddd.'];
      const rows = { crown: CROWN, cup: CUP, stack: STACK }[kind] ?? GEM;
      const stones = kind === 'crown' ? [GEMS.ruby, GEMS.sapphire, GEMS.emerald] : [GEMS[kind] ?? GEMS.ruby];
      const at = (x, y) => (rows[y]?.[x] ?? '.') !== '.';
      const list = [];
      each(-1, -1, 19, rows.length + 1, (x, y) => {
        const c = rows[y]?.[x];
        if (at(x, y)) list.push([X + x, Y + y - rows.length, rgb(INK[c] ?? (stones[Math.min(stones.length - 1, Math.floor((x - 3) / 4))]?.[c] ?? stones[0][c]))]);
        else if (kind !== 'stack' && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) list.push([X + x, Y + y - rows.length, rgb('#54230f')]); // a dark line around it
      });
      return list;
    },
    /**
     * Something round, made as on a lathe: altar, pedestal, vase, barrel. It stands at X, Z in the room. `rings`, from its foot up: [how high, how wide from its middle, what it is made of from there on].
     * `see`: where a point of the room is in the picture. Returns what one sees of it: pixels, [x, y, what it is made of, where in the room (x, y, z), which way it faces (x, y, z)].
     */
    turned([X, Z], rings, see) {
      const pixels = new Map();
      rings.forEach(([low, wide, stuff], i) => {
        const [high, narrow] = rings[i + 1] ?? [low, 0];
        const long = Math.hypot(high - low, wide - narrow);
        const [out, up] = [(high - low) / long, (wide - narrow) / long]; // how much it faces out, and how much up
        const steps = Math.ceil(Math.abs(see(X, high, Z)[1] - see(X, low, Z)[1]) * 3) || 1;
        for (let k = 0; k < steps; k++) { // discs, each a little higher: what shows of one is its front
          const [y, r] = [low + ((high - low) * k) / steps, wide + ((narrow - wide) * k) / steps];
          const [[middle], [edge], [, back], [, front]] = [see(X, y, Z), see(X + r, y, Z), see(X, y, Z - r), see(X, y, Z + r)];
          const [cx, cy, w, h] = [Math.round(middle * 2) / 2, (back + front) / 2, edge - middle, (front - back) / 2];
          each(Math.floor(cx - w), Math.floor(cy - h), Math.ceil(cx + w), Math.ceil(cy + h), (x, b) => {
            const [u, v] = [(x + 0.5 - cx) / w, (b + 0.5 - cy) / h];
            const off = Math.hypot(u, v);
            if (off < 1) pixels.set(`${x},${b}`, [x, b, stuff, [X + r * u, y, Z + r * v], [(out * u) / off, up, (out * v) / off]]);
          });
        }
      });
      return [...pixels.values()];
    },
    /** The horns of the bull. */
    horns(on) {
      const { outlined } = on;
      outlined(['o..........i', 'o..........i', 'oo........ii', '.oo......oi.', '..ioo..ooi..', '....oooo....'].flatMap((row, y) => [...row].flatMap((c, x) => (c === '.' ? [] : [[127 + x, 115 + y, rgb(c === 'i' ? '#fff6dc' : '#d9b27c')]]))));
    },
    /** A pillar in front, on the left or on the right. `lit`: by its lantern, or else only the night is on it. */
    pillar(on, right, lit = true) {
      const { get, put } = on;
      const STONE = (lit ? ['#0d0b27', '#17122f', '#271c39', '#3b2940', '#573c46', '#7a5148', '#a56b4a', '#d08a52'] : ['#0a0820', '#0f0c2a', '#151233', '#1b183e', '#232049', '#2b2954', '#34335f', '#3d3e6b']).map(rgb);
      each(0, on.y0, 53, on.y0 + on.H, (x, y) => {
        const X = right ? 399 - x : x;
        if (x > 38 && y > 73 && y < 93 && on.seen(X, y) && sum(get(X, y)) < 75) return; // the bracket of the lantern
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
          k = (front ? (lit ? [2, 3, 4, 5, 3] : [2, 3, 4, 3, 2]) : lit ? [1, 1, 2, 3, 2] : [1, 1, 2, 1, 1])[stone];
          const far = Math.hypot(x - 59, y - 145);
          if (lit && front && far < (stone === 3 ? 19 : 30)) k++;
          if (line.includes(0)) k -= 2;
          else if (line.includes(1)) k++;
          if (x >= edge - 1 && y > 100) k++;
        }
        if (x === edge) k = 1;
        put(X, y, STONE[clamp(k, 0, 7)]);
      });
      if (lit) each(47, 81, 62, 82, (x, y) => put(right ? 399 - x : x, y, rgb('#8a4c2a'))); // the light of the lantern under its bracket
    },
    /**
     * A pillar in front, on the left, and the arch that starts from it: the picture is seen through them. It goes on over and under the banner.
     * `lit`: by the lantern that hangs at `lamp`, or else only the night is on it.
     */
    arch(on, lit, lamp = [59, 145]) {
      const STONE = (lit ? ['#0a0820', '#120e29', '#1d1633', '#2c203d', '#432d44', '#643f47', '#8d5748', '#ba7a4a', '#e6a558', '#ffd588'] : ['#070618', '#0b0a22', '#100f2d', '#171639', '#1f2047', '#2a2e5b', '#384274', '#4c5c92', '#6b82b6', '#9ab6dc']).map(rgb);
      const [SPRING, MIDDLE, WIDE, HIGH] = [20, 230, 197, 88]; // the row where the arch starts, its middle, and from there to its edge
      const [FAR, HORIZON] = [0.933, 85]; // how much smaller its far edge is, and the row all lines run to
      const CAPITAL = [6, 7, 7, 7, 7, 6, 5, 4, 3, 3, 2, 2, 1, 3, 3, 1]; // how much it comes out, from the spring down
      const COURSES = [16, 45, 74, 118, 154, 196, 238, 280]; // the joints of the pillar, from the spring down
      // what time has done to it, darker and lighter: [x, y, rows]
      const worn = new Map();
      for (const [X, Y, rows] of [[29, 62, ['d.', 'dd', 'ld']], [17, 75, ['d...', '.dd.', '..ld', '...d']], [33, 96, ['ddd', 'ld.', '.l.']], [12, 117, ['.dd', 'dl.', 'l..']], [28, 131, ['.d', 'dd', '.l']], [20, 151, ['d....', 'ddd..', '.lldd', '....l']], [38, 168, ['dd.', '.dd', '.ll']], [14, 190, ['..d', '.dl', 'dd.', 'l..']], [30, 205, ['dd', 'ld', '.l']], [22, 4, ['d...', 'dd..', 'l.dd', '...l']], [44, -12, ['.d.', 'ddd', 'l.l']], [70, -34, ['dd..', '.ldd', '...l']]])
        rows.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && worn.set(`${X + x},${Y + y}`, c === 'd' ? -1.6 : 1)));
      /** Where the face that looks at us ends, on each row. */
      const edge = (y) => (y < SPRING ? MIDDLE - WIDE * Math.sqrt(1 - Math.min(1, (SPRING - y) / HIGH) ** 2) : 31 + (y - 34) * 0.02 + (CAPITAL[Math.floor(y) - SPRING] ?? 0));
      each(0, on.y0, on.W, on.y0 + on.H, (x, y) => {
        // the side that looks into the room: it runs from that edge towards the middle of the picture. `k`: how far
        const nearer = (k) => [MIDDLE + (x - MIDDLE) / k, HORIZON + (y - HORIZON) / k];
        const covers = (k) => { const [a, b] = nearer(k); return a <= edge(b); };
        const face = covers(1);
        if (!face && !covers(FAR)) return;
        let [out, far] = [1, face ? 1 : FAR];
        for (let i = 0; i < 9 && !face; i++) { const k = (out + far) / 2; if (covers(k)) far = k; else out = k; }
        const [a, b] = nearer(far);
        const pillar = b >= SPRING + 16;
        if (pillar && x < 9 + (y - 34) * 0.03) return on.put(x, y, STONE[0]);

        // which stone it is, and how far it is from its joint: dark in it, light under it
        let [k, joint, id] = [0, 9, 0];
        if (pillar) {
          id = COURSES.findLastIndex((c) => b - SPRING >= c);
          joint = b - SPRING - COURSES[id];
        } else if (b < SPRING) {
          const [u, v] = [(MIDDLE - a) / WIDE, (SPRING - b) / HIGH];
          const r = Math.hypot(u, v);
          const over = (r * (r - 1)) / Math.hypot(u / WIDE, v / HIGH); // how far from the edge of the arch
          const t = Math.atan2(v, u) * 130;
          id = 20 + Math.floor(t / 24);
          joint = 24 - (t % 24);
          const tall = 23 + (id % 2) * 5;
          if (over > tall + 1) { // over the wedges, the wall
            const row = Math.floor((y + 400) / 17);
            [id, joint] = [40 + row * 9 + Math.floor((x + (row % 2) * 14) / 28), Math.min((y + 400) % 17, (x + (row % 2) * 14) % 28)];
            k -= 0.9;
          } else if (over > tall) joint = 0;
        }
        const [dx, dy] = [(x - lamp[0]) * 1.6, y - lamp[1]];
        const near = lit ? Math.max(0, 1.12 / (1 + (dx * dx + dy * dy) / 1000) - 0.12) : 0; // to the lantern
        const line = face && edge(b) - a < 1.2; // its edge
        if (face) k += 1.8 + luck(id * 7 + 3) * 0.8 + (line ? 1.2 : 0);
        else k += (lit ? 3.4 : 2.7) + luck(id * 5 + 1) * 0.7 - (b < 0 ? 0.6 : 0);
        if (joint < 1) k -= 2;
        else if (joint < 2) k += 1;
        if (!pillar && b >= SPRING) { // the capital. What looks down has the light of the lantern, what looks up that of the night
          const [here, under] = [CAPITAL[Math.floor(b) - SPRING], CAPITAL[Math.floor(b) - SPRING + 1] ?? 0];
          k += Math.sign(here - under) * (lit ? 1.6 : -1);
        }
        if (!face && !covers(FAR + 0.0045)) k -= 1.4; // its far edge
        const glow = near * (face ? 1 + line * 2.5 : 5.6);
        on.put(x, y, STONE[clamp(Math.floor(Math.round(k + (worn.get(`${x},${y}`) ?? 0)) + glow + 0.5 + grain(x, y) * 0.5), 0, 9)]);
      });
      // the bracket: an iron plate on the stone, an arm, and what holds it up. `u` looks down at the lantern
      const IRON = lit ? { k: '#0a0713', i: '#241c36', I: '#4d3d56', o: '#ffc06a', u: '#c8641c' } : { k: '#060512', i: '#17153a', I: '#46588e', o: '#7f97cc', u: '#201f4a' };
      [
        '..kk',
        '.kIik',
        'kIiiik',
        'kIiiik.................kkkk',
        'kIooik................kIIIik',
        'kIiiik...............kIikkiik',
        'kIiiikkkkkkkkkkkkkkkkkIk..kik',
        'kIiiiIIIIIIIIIIIIIIIIIIkkkiik',
        'kIiiiiiiiiiiiiiiiiiiiiiiiiik',
        'kIiiikuuuuuuuukkkuuukIkuukk',
        'kIiiikkkkkkkkkIiuk.kkikkk',
        'kIiiik......kIiuk..kiuik',
        'kIiiik.....kIiuk....kkk',
        'kIiiik...kkIiuk',
        'kIiiik.kkIiiuk',
        'kIiiikkIiiuuk',
        'kIiiiiiiuukk',
        'kIiiiuukkk',
        'kIooik',
        'kIiiik',
        'kIiiik',
        '.kiuk',
        '..kk',
      ].forEach((row, y) => [...row].forEach((c, x) => IRON[c] && on.put(lamp[0] - 22 + x, lamp[1] - 74 + y, rgb(IRON[c]))));
    },
    /** The light of a lantern in the air around it and on the floor, half transparent: it goes over whatever is behind. It ends in dots, not in a circle. */
    halo(on, [X, Y] = [59, 141], [FX, FY, wide, high] = [68, 214, 70, 33]) {
      each(0, on.y0, on.W, on.y0 + on.H, (x, y) => {
        const far = Math.hypot(x - X, y - Y);
        const air = Math.max(0, 0.8 / (1 + (far / 13) ** 2) - 0.03) + 0.12 * Math.max(0, 1 - far / 60) ** 1.5; // it ends: without, a dot here and there as far as the name
        const floor = 0.14 * Math.max(0, 1 - Math.hypot((x - FX) / wide, (y - FY) / high)) ** 0.9;
        const k = Math.floor((1 - (1 - air) * (1 - floor)) * 18 + 0.5 + grain(x, y)) / 18;
        if (k > 0) on.put(x, y, rgb(k > 0.5 ? '#ffa040' : k > 0.2 ? '#ff7a1c' : '#ff5a10'), k * 255);
      });
    },
    /** The candles of the chart: [x, y, how tall, up or down]. */
    candles(on) {
      const { mix } = on;
      for (const [X, Y, tall, up] of [[163, 98, 8, 0], [169, 103, 9, 0], [174, 108, 6, 1], [222, 108, 6, 0], [227, 102, 10, 1], [233, 98, 8, 1]]) {
        const [color, edge] = (up ? ['#2fd27a', '#b4ffd0'] : ['#ff4a62', '#ffc0c6']).map(rgb);
        each(X, Y - 3, X + 4, Y + tall + 3, (x, y) => (y >= Y && y < Y + tall ? mix(x, y, x === X ? edge : color, 0.85) : x === X + 1 && mix(x, y, color, 0.85)));
      }
    },
    /** The chest cut out, `gold`, with what shines out of it and the light of its gold. `rays`: more of it, far up, in rays. */
    chest(on, gold, rays) {
      const { put, mix } = on;
      const GLOW = ['#4a2a62', '#7a3a5a', '#b4553c', '#e07a28', '#ffa030'].map(rgb);
      if (rays) hall.rays(on);
      else each(140, 50, 260, 93, (x, y) => {
        const k = step(smooth(1.05, 0, Math.hypot((x - 200) / 52, (y - 94) / 38)), 5, x, y) * 5;
        if (k) mix(x, y, GLOW[k - 1], 0.3 + k * 0.09);
      });
      each(gold.x0, gold.y0, gold.x0 + gold.W, gold.y0 + gold.H, (x, y) => {
        if (!gold.seen(x, y)) return;
        const c = gold.get(x, y);
        put(x, y, y > 113 && c[0] > 64 && c[2] < 6 ? c.map((v) => v * 1.7) : c); // its brass is brighter
      });
      const LOCK = { O: '#170a08', h: '#ffdc5e', g: '#f09a28', d: '#a9470f', k: '#2a1008' };
      ['.OOOOO.', 'OhhhhhO', 'OgggggO', 'OggkggO', 'OggkggO', 'OddkddO', '.OdddO.', '..OOO..'].forEach((row, y) => [...row].forEach((c, x) => LOCK[c] && put(197 + x, 114 + y, rgb(LOCK[c]))));
      each(184, 88, 217, 112, (x, y) => mix(x, y, rgb(y + ((x + y) & 1) > 105 ? '#ffdc6e' : '#ffbe46'), step(0.95 * smooth(80, 102, y) * smooth(18, 12, Math.abs(x - 200.5)), 6, x, y)));
    },
    /** What shines out of the chest, in the air: rays, brighter and closer the nearer to it. They end in dots, not in a circle. */
    rays(on) {
      const GLOW = ['#3d2a68', '#6a3364', '#a04848', '#d4702c', '#ffa030', '#ffd060', '#fff0a8'].map(rgb);
      const RAYS = [[0.2, 0.1, 0.6], [0.48, 0.08, 0.75], [0.74, 0.1, 0.95], [1.02, 0.07, 0.7], [1.27, 0.09, 1], [1.56, 0.07, 0.8], [1.83, 0.1, 1], [2.1, 0.07, 0.7], [2.38, 0.1, 0.95], [2.66, 0.08, 0.75], [2.95, 0.1, 0.6]]; // [where, how wide, how strong], where and how wide in radians
      each(50, -40, 350, 113, (x, y) => {
        const [dx, dy] = [x - 200, 112 - y];
        const far = Math.hypot(dx, dy);
        const at = Math.atan2(dy, dx);
        const ray = Math.max(...RAYS.map(([a, wide, k]) => k * smooth(wide * 1.25, wide * 0.55, Math.abs(at - a))));
        const light = (0.95 * Math.max(0, 1 - far / 78) ** 1.3 + ray * 0.42 * Math.max(0, 1 - far / 150) ** 1.2) * (y < 90 ? 1 : 0.4); // less on the wall: the chart is there, with its frame
        const k = Math.floor(Math.min(1, light) * 14 + 0.5 + grain(x, y) * 0.9) / 14;
        if (k > 0) on.mix(x, y, GLOW[Math.min(6, Math.floor(k * 7))], Math.min(0.9, 0.18 + k * 0.85));
      });
    },
    /** The hero cut out, two pixels lower than in the photograph: light passes between his hood and the chest. Gold on what looks at it (`gilt`), and a bright blade. */
    hero(on, hero, gilt = true) {
      const { put, outlined } = on;
      const him = hero.seen;
      each(150, 100, 260, 185, (x, y) => {
        if (!him(x, y)) return;
        const free = (a, b) => [1, 2, 3].every((k) => !him(x + a * k, y + b * k));
        const hood = [-2, 0, 2].every((a) => [-2, 0, 2].every((b) => him(x + a, y + b))) && y < 143;
        let c = hero.get(x, y);
        if (hood) c = middle(hero.around(x, y, 2)); // without the dark seam on its top
        if (gilt && free(0, -1) && y < 158) c = rgb(y < 134 ? '#fff0a6' : '#f0a63a');
        else if (gilt && (free(1, 0) || free(-1, 0)) && y < 145) c = rgb(y < 139 ? '#e2952b' : '#a4591c');
        put(x, y, c);
      });
      const blade = []; // two pixels of steel along the whole blade, and a dark line around it
      for (let x = 224; x < 254; x++) {
        let y = 184;
        while (y > 158 && !(him(x, y) && sum(hero.get(x, y)) > 190)) y--;
        if (y > 158) blade.push([x, y, rgb('#cfe2ff')], ...(x < 252 ? [[x, y - 1, rgb('#ffffff')]] : []));
      }
      outlined(blade);
    },
  };

  // ---------------- fire ----------------
  /** A lantern on its chain, drawn by hand. x: its middle, y: where the chain begins. */
  function lantern(on, X, Y, lit) {
    const COLOURS = { k: '#080611', i: lit ? '#201b3e' : '#15122e', I: lit ? '#3a3054' : '#23214a', g: lit ? '#c8641c' : '#141a3c', G: lit ? '#ff9335' : '#1b2450', F: lit ? '#fff27a' : '#22305f', W: lit ? '#fffbd0' : '#2c3d74', b: lit ? '#7d4519' : '#1b183e' };
    const draw = (rows, x, y) => rows.forEach((row, b) => [...row].forEach((c, a) => c !== '.' && on.put(x + a, y + b, rgb(COLOURS[c]))));
    for (let y = Y; y < Y + 44; y += 8) draw(['.kk.', 'kiIk', 'k..k', 'kiik', '.kk.', '.Ik.', '.ik.', '.ik.'], X - 2, y); // links seen from the front, then from the side
    draw([
      '......kkkk......',
      '.....kiIIik.....',
      '....kiiIIiik....',
      '...kiiiIIiiik...',
      '..kkkkkkkkkkkk..',
      '...igGGGGGGgi...',
      '...iGFFFFFFGi...',
      '...iGFFWWFFGi...',
      '...iGFFWWFFGi...',
      '...iGFWWWWFGi...',
      '...iGFWWWWFGi...',
      '...iGFWWWWFGi...',
      '...iGFFWWFFGi...',
      '...iGFFFFFFGi...',
      '...igGGGGGGgi...',
      '..kkkkkkkkkkkk..',
      '.kbbbbbbbbbbbbk.',
      '..kkkkkkkkkkkk..',
    ], X - 8, Y + 48);
  }
  /** A small fire in four pictures, from the bottom up: red, orange, yellow, white. */
  function flames(colours = ['#c8401c', '#ff8a24', '#ffd24a', '#fff8c8']) {
    const SHAPES = [
      ['....r....', '....o....', '...oo....', '...oyo...', '..oyyo...', '..oyyyo..', '.royywyo.', '.oyywwyo.', '.oywwwyo.', '.oyywwyo.', '..oyyyo..', '...ooo...'],
      ['.........', '...r.....', '...oo....', '...oyo.r.', '..oyyoo..', '..oyyyo..', '.oyyyyyo.', '.oyywwyo.', '.oywwwyo.', '.oyywwyo.', '..oyyyo..', '...ooo...'],
      ['.....r...', '....oo...', '....oo...', '...oyyo..', '...oyyo..', '..oyyyoo.', '..oywyyo.', '.oywwyyo.', '.oywwwyo.', '.oyywwyo.', '..oyyyo..', '...ooo...'],
      ['.........', '....r....', '..r.oo...', '...ooyo..', '..oyyyo..', '..oyyyyo.', '.oyywyyo.', '.oywwyyo.', '.oywwwyo.', '.oyywwyo.', '..oyyyo..', '...ooo...'],
    ];
    return SHAPES.map((rows) => {
      const on = sheet(9, 12);
      rows.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && on.put(x, y, rgb(colours['royw'.indexOf(c)]))));
      return on;
    });
  }

  // ---------------- few colours ----------------
  /** Changes the pixels so that they have `n` colours at most, the ones that serve them best. What is almost empty becomes empty. */
  function reduce(data, n, rounds = 0) {
    const count = new Map();
    const px = new Uint32Array(data.buffer, data.byteOffset, data.length >> 2);
    px.forEach((v, i) => {
      if (v >>> 24 < 8) return (px[i] = 0);
      count.set(v, (count.get(v) ?? 0) + 1);
    });
    // median cut: the box with the most spread is cut in two, until there are enough. The eye sees green better than red, and red better than blue
    const EYE = [0.55, 0.77, 0.4, 0.6];
    const measure = (list) => {
      const box = { list, spread: 0, axis: 0 };
      for (let k = 0; k < 4; k++) {
        let [w, s, q] = [0, 0, 0];
        for (const [c, m] of list) ((w += m ** 0.6), (s += c[k] * m ** 0.6), (q += c[k] * c[k] * m ** 0.6)); // small things count too: a flame is few pixels
        const spread = (q - (s * s) / w) * EYE[k] ** 2;
        if (spread > box.spread) Object.assign(box, { spread, axis: k, at: s / w });
      }
      return box;
    };
    const split = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, v >>> 24];
    const boxes = [measure([...count].map(([v, m]) => [split(v), m, v]))];
    while (boxes.length < n) {
      const widest = boxes.reduce((a, b) => (b.spread > a.spread ? b : a));
      if (!widest.spread) break;
      const { list, axis, at } = widest;
      boxes.splice(boxes.indexOf(widest), 1, measure(list.filter(([c]) => c[axis] <= at)), measure(list.filter(([c]) => c[axis] > at)));
    }
    let mean = boxes.map(({ list }) => {
      const w = list.reduce((a, [, m]) => a + m, 0);
      return [0, 1, 2, 3].map((k) => Math.round(list.reduce((a, [c, m]) => a + c[k] * m, 0) / w));
    });
    const to = new Map();
    for (let round = 0; round <= rounds; round++) { // each round moves the colours to the middle of what they stand for
      const total = mean.map(() => [0, 0, 0, 0, 0]);
      for (const [v, m] of count) {
        const c = split(v);
        let [best, near] = [0, Infinity];
        for (let i = 0; i < mean.length; i++) {
          let far = 0;
          for (let k = 0; k < 4; k++) far += ((mean[i][k] - c[k]) * EYE[k]) ** 2;
          if (far < near) [best, near] = [i, far];
        }
        to.set(v, best);
        const w = m ** 0.6;
        for (let k = 0; k < 4; k++) total[best][k] += c[k] * w;
        total[best][4] += w;
      }
      if (round < rounds) mean = mean.map((c, i) => (total[i][4] ? c.map((_, k) => Math.round(total[i][k] / total[i][4])) : c));
    }
    for (const [v, i] of to) to.set(v, ((mean[i][3] << 24) | (mean[i][2] << 16) | (mean[i][1] << 8) | mean[i][0]) >>> 0);
    px.forEach((v, i) => v && (px[i] = to.get(v)));
  }

  window.kit = { reduce, hall, NIGHT, lantern, flames, treasury, rgb, sum, clamp, smooth, middle, luck, each, grain, step, LINE, canvas, sheet, GOLD, SILVER, UNDER, carve, writeName, writeTop, silver, write, drawV, star };
})();
