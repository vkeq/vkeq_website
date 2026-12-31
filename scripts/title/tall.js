// The title screen on tall screens: the name, the chest with the V between the bull and the bear, and the ninja large in front.
// It runs in the page of the game, after kit.js. The game gives the shape of the ninja; the light on him, and all the rest, is painted.
// Coordinates: the middle is x = 200, as in the banner; y = 0 is the first free row under the buttons, on a screen without rows to spare.
(() => {
  const { rgb, clamp, smooth, luck, each, step, sheet, LINE, NIGHT, SILVER } = kit;
  const [X0, Y0, W, H] = [20, -116, 360, 468]; // the room
  const HIM = [40, 122, 320, 180]; // his photograph: x, y, w, h
  const HERO = [60, 122, 250, 216]; // what is painted of him: also his scarf, his katana, his shadow
  const UP = 5; // then he goes so many rows higher: his boots were on the words
  const BEASTS = [50, 54, 320, 180]; // and where the bull and the bear are
  const S = 4; // his photograph is so many times larger

  // ---------------- the photograph ----------------
  window.photograph = () => {
    const T = kit.treasury(W, H);
    const { d, his } = T;
    const { camera } = d;
    d.teleport(20, 11);
    pose(T);
    const him = scan(T, his, () => {
      camera.position.set(20, 1.05, 14.6);
      camera.fov = (2 * Math.atan(HIM[3] / 2 / 430) * 180) / Math.PI;
      camera.aspect = HIM[2] / HIM[3];
      camera.updateProjectionMatrix();
      camera.lookAt(20, 0.66, 11);
    });
    return { him };
  };

  /** On guard: his feet apart, the katana in the hand on our left, that rises across him to our right. It is painted later, like the scarf. */
  function pose({ d: { player } }) {
    const [V, Q] = [player.root.position.constructor, player.root.quaternion.constructor];
    const v = (...a) => new V(...a);
    const place = (name) => (player.root.updateMatrixWorld(true), player.bone(name).getWorldPosition(v()));
    /** Turns a bone by `over`, a turn of the world; what hangs from it follows. */
    const turn = (name, over) => {
      const b = player.bone(name);
      player.root.updateMatrixWorld(true);
      const before = b.parent.getWorldQuaternion(new Q());
      b.quaternion.premultiply(before).premultiply(over).premultiply(before.clone().invert());
    };
    const around = (axis, angle) => new Q().setFromAxisAngle(axis, angle);
    /** A hand goes to a point, from where he stands, and the elbow towards `out`. */
    const reach = (side, to, out) => {
      const [arm, fore, hand] = ['upperarm', 'lowerarm', 'hand'].map((b) => place(b + side));
      const [a, b] = [arm.distanceTo(fore), fore.distanceTo(hand)];
      const way = v(...to).add(player.root.position).sub(arm);
      const far = Math.min(way.length(), (a + b) * 0.995);
      const along = (a * a - b * b + far * far) / (2 * far);
      way.normalize();
      const aside = v(...out).addScaledVector(way, -v(...out).dot(way)).normalize();
      const elbow = arm.clone().addScaledVector(way, along).addScaledVector(aside, Math.sqrt(Math.max(0, a * a - along * along)));
      for (const [bone, from, end] of [['upperarm', arm, elbow], ['lowerarm', elbow, arm.clone().addScaledVector(way, far)]]) {
        const b = player.bone(bone + side);
        player.root.updateMatrixWorld(true);
        b.quaternion.copy(b.parent.getWorldQuaternion(new Q()).invert().multiply(new Q().setFromUnitVectors(v(0, 1, 0), end.clone().sub(from).normalize())));
      }
    };
    const TURN = 0.3;
    player.root.position.set(20, 0, 11);
    player.facing = TURN;
    player.play('stroke', 0.25);
    for (let i = 0; i < 168; i++) player.animate(1 / 60, 0, 0, 0);
    // less of a child: a smaller head, longer arms and legs
    player.bone('head').scale.setScalar(0.82);
    for (const [s, k] of [['r', -1], ['l', 1]]) {
      player.bone('upperleg' + s).scale.y = 1.35;
      player.bone('upperarm' + s).scale.setScalar(1.08);
      player.bone('lowerarm' + s).position.multiplyScalar(1.25);
      player.bone('wrist' + s).position.multiplyScalar(1.3);
      turn('upperleg' + s, around(v(0, 0, 1), k * 0.52));
      turn('foot' + s, around(v(0, 0, 1), k * -0.46));
    }
    player.root.children[0].position.y = 0.073;
    turn('chest', around(v(1, 0, 0), 0.12));
    turn('head', around(v(0, 1, 0), -TURN * 0.9)); // he looks at us
    reach('r', [-0.25, 0.45, 0.25], [-1, 0.9, -0.3]);
    reach('l', [0.36, 0.44, 0.1], [1, 0.5, -0.6]);
    for (const o of player.bone('handslotr').children) o.visible = false;
    for (const n of [0, 1]) player.bone(`tail${n}0`).scale.setScalar(0.001);
  }

  /** What the camera sees of these things: for every pixel what it is made of (a strip of the colour table), which way it faces, how far it is. `aim`: points the camera. */
  function scan({ d, all }, list, aim) {
    const { scene, engine, player, camera, renderer } = d;
    const [w, h] = [HIM[2] * S, HIM[3] * S];
    d.photo({ pixelScale: innerWidth / w });
    if (renderer.domElement.height < h) throw new Error('the window is too low for this photograph');
    aim();
    const was = all.map((o) => o.visible);
    for (const o of all) if (o.isMesh || o.isPoints) o.visible &&= list.includes(o);
    // the colours, for a moment, are the numbers of the strips
    const maps = list.filter((o) => o.material?.defines?.PALETTE).map((o) => o.material.uniforms.map);
    const colours = maps.map((m) => m.value);
    const { width, height, data } = colours[0].image;
    const code = colours[0].clone();
    code.image = { width, height, data: new Uint8Array(data.length) };
    each(0, 0, width, height, (x, y) => code.image.data.set([x, 0, 0, 255], (y * width + x) * 4));
    Object.assign(code, { colorSpace: '', needsUpdate: true });
    for (const m of maps) m.value = code;
    engine.render(scene, camera, player.root.position);
    maps.forEach((m, i) => (m.value = colours[i]));
    all.forEach((o, i) => (o.visible = was[i]));
    const [colour, shape] = [0, 1].map((k) => {
      const out = new Uint16Array(w * h * 4);
      renderer.readRenderTargetPixels(engine.look.light.tShape.value.renderTarget, 0, 0, w, h, out, undefined, k);
      return new Float16Array(out.buffer);
    });
    const out = { w, h, strip: new Uint8Array(w * h), face: new Int8Array(w * h * 3), far: new Float32Array(w * h) };
    each(0, 0, w, h, (x, y) => {
      const [i, o] = [((h - 1 - y) * w + x) * 4, y * w + x];
      const far = shape[i + 2] + shape[i + 3];
      if (far <= 0) return;
      const [a, b] = [shape[i], shape[i + 1]];
      const l = Math.hypot(a, b, 1 - Math.abs(a) - Math.abs(b));
      out.strip[o] = colour[i + 3] < 0 ? 255 : Math.round(colour[i] * 255) + 1; // 0: nothing is there. 255: his eyes, that shine
      out.face.set([a / l, b / l, (1 - Math.abs(a) - Math.abs(b)) / l].map((n) => Math.round(n * 127)), o * 3);
      out.far[o] = far;
    });
    return out;
  }

  // ---------------- the painting ----------------
  // What he wears, from dark to light: cloth, scarf, leather, steel. The number is the strip of the colour table, and one more
  const LEATHER = ['#07060f', '#0e0d1e', '#181830', '#242445', '#35365e', '#4c4f7e', '#6e74a6'];
  const STEEL = ['#28264a', '#434672', '#666c9e', '#8d97c6', '#b4c0e4', '#d8e2f8', '#ffffff'];
  const WORN = {
    10: ['#0b0a1c', '#141432', '#1e2049', '#2a2f66', '#3b4486', '#5563ab', '#7d8fd0'], // hood
    9: ['#0b0a1c', '#15153a', '#202354', '#2d3473', '#414d98', '#5e6fc0', '#8a9ce0'], // coat
    41: ['#08081a', '#0f1130', '#171c47', '#222b63', '#324084', '#4a5da8', '#6f86cc'], // scarf
    16: ['#08071a', '#0f0e28', '#17173a', '#20224e', '#2e3268', '#424a88', '#5c68a8'], // trousers
    20: ['#07060f', '#0e0d1c', '#17162b', '#22213c', '#313152', '#464870', '#646893'], // boots
    23: LEATHER, // gloves
    7: LEATHER, // bag
    43: ['#1c1830', '#2f2a4a', '#474366', '#625f88', '#8280aa', '#a6a8cc', '#ccd2ee'], // strap
    6: STEEL, // belt, shoulders
    4: STEEL, // buckle
    55: STEEL,
    42: ['#06050d', '#0c0b18', '#141326', '#1e1d38', '#2d2d50', '#484a74', '#8088b4'], // lacquer
    1: ['#0b0614', '#120a1c', '#1b1026', '#261632', '#321e3c', '#402846', '#503350'], // face, in the shade of the hood
  };
  for (const k in WORN) WORN[k] = WORN[k].map(rgb);

  /** The photograph of him made small: what most of the 16 dots under a pixel are made of, and which way those face. */
  function shrink({ w: ww, h: hh, strip, face, far }) {
    const [w, h] = [ww / S, hh / S];
    const him = { w, h, what: new Uint8Array(w * h), n: new Float32Array(w * h * 3), far: new Float32Array(w * h).fill(99), eyes: [[0, 0, 0], [0, 0, 0]] };
    each(0, 0, w, h, (x, y) => {
      const dots = [];
      each(0, 0, S, S, (a, b) => {
        const i = (y * S + b) * ww + x * S + a;
        if (!strip[i]) return;
        const eye = strip[i] === 255;
        if (eye) [x, y, 1].forEach((v, k) => (him.eyes[x < w / 2 + 4 ? 0 : 1][k] += v)); // they are painted, on the face
        dots.push([eye ? 1 : strip[i], i]);
      });
      if (dots.length < 8) return;
      const count = (s) => dots.filter((d) => d[0] === s).length;
      const what = dots.reduce((a, [s]) => (count(s) > count(a) ? s : a), dots[0][0]);
      const own = dots.filter((d) => d[0] === what);
      const o = y * w + x;
      him.what[o] = what;
      him.n.set([0, 1, 2].map((k) => own.reduce((v, [, i]) => v + face[i * 3 + k], 0) / own.length / 127), o * 3);
      him.far[o] = own.reduce((v, [, i]) => v + far[i], 0) / own.length;
    });
    him.eyes = him.eyes.map(([x, y, n]) => [x / n, y / n]);
    // the hood is cloth, not a few flat faces
    const was = him.n.slice();
    each(0, 0, w, h, (x, y) => {
      const o = y * w + x;
      if (!him.what[o]) return;
      const r = { 10: 5, 9: 2, 41: 1 }[him.what[o]] ?? 1;
      const sum = [0, 0, 0];
      each(Math.max(0, x - r), Math.max(0, y - r), Math.min(w, x + r + 1), Math.min(h, y + r + 1), (a, b) => {
        const q = b * w + a;
        if (him.what[q] === him.what[o] && Math.abs(him.far[q] - him.far[o]) < 0.1) for (const k of [0, 1, 2]) sum[k] += was[q * 3 + k];
      });
      const l = Math.hypot(...sum) || 1;
      him.n.set(sum.map((v) => v / l), o * 3);
    });
    return him;
  }

  /** Flat patches with a clean edge: a pixel does as most of those around it. What has a number in `but` stays as it is. */
  function clean(tone, { w, h, what }, but = []) {
    for (let turn = 0; turn < 2; turn++) {
      const was = tone.slice();
      each(1, 1, w - 1, h - 1, (x, y) => {
        const o = y * w + x;
        if (was[o] < 0 || but[o]) return;
        const count = new Map();
        each(-1, -1, 2, 2, (a, b) => { const q = o + a + b * w; if (what[q] === what[o] && !but[q]) count.set(was[q], (count.get(was[q]) ?? 0) + (a || b ? 1 : 1.5)); });
        tone[o] = [...count].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
      });
    }
  }

  /** Of an edge that shines there are lines, not crumbs: marks (0 or more) in groups smaller than `few` become -1. */
  function lines(marks, w, few) {
    const seen = new Set();
    marks.forEach((mark, start) => {
      if (mark < 0 || seen.has(start)) return;
      const group = [start];
      seen.add(start);
      for (const o of group) for (const q of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) if (marks[o + q] >= 0 && !seen.has(o + q)) group.push(o + q), seen.add(o + q);
      if (group.length < few) for (const o of group) marks[o] = -1;
    });
  }

  const GILT = ['#fff3b8', '#ffd35c', '#f0a63a', '#c9721f', '#8a4419'].map(rgb); // the light of the chest on his edges
  // The folds of what he wears: three points of a bent line, how deep it is
  const FOLDS = [
    [[203, 144], [221, 150], [227, 172], 0.16], [[197, 144], [183, 151], [177, 172], 0.16], // hood
    [[177, 194], [173, 171], [201, 171], 0.22], [[201, 171], [229, 171], [231, 194], 0.18],
    [[182, 195], [201, 202], [226, 193], 0.16], [[186, 203], [205, 208], [222, 201], 0.14], // scarf
    [[182, 240], [189, 242], [194, 246], 0.16], [[221, 238], [218, 242], [213, 246], 0.16], // coat
    [[159, 232], [168, 235], [177, 228], 0.26], [[232, 233], [241, 236], [250, 230], 0.26], // gloves
    [[165, 270], [172, 273], [180, 270], 0.2], [[164, 276], [171, 279], [179, 276], 0.2], [[217, 270], [226, 272], [231, 267], 0.2], // boots
  ];

  /** Him, without katana, scarf and eyes. A cool light in front, up on the left, and behind him the gold of the chest. */
  function figure(him) {
    const { w, h, what, n, far } = him;
    const on = sheet(...HIM.slice(2), HIM[0], HIM[1]);
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x);
    const deep = (x, y) => (at(x, y) < 0 ? 99 : far[at(x, y)]);
    const relief = new Float32Array(w * h);
    for (const [[x0, y0], [x1, y1], [x2, y2], k] of FOLDS) {
      const long = Math.hypot(x2 - x0, y2 - y0) * 1.3;
      for (let i = 0; i <= long; i++) {
        const t = i / long;
        const [x, y] = [[x0, x1, x2], [y0, y1, y2]].map(([a, b, c]) => Math.round(a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t * t));
        const o = at(x - HIM[0], y - HIM[1]);
        relief[o] = -k;
        for (const [a, b] of [[-1, 0], [0, -1]]) if (!relief[o + a + b * w]) relief[o + a + b * w] = k * 0.6;
      }
    }
    const COOL = [-0.5, 0.52, 0.69];
    const tone = new Int8Array(w * h).fill(-1); // which colour of its ramp
    each(0, 0, w, h, (x, y) => {
      const o = at(x, y);
      if (!what[o]) return;
      const [nx, ny, nz] = n.subarray(o * 3, o * 3 + 3);
      let light = Math.max(0, nx * COOL[0] + ny * COOL[1] + nz * COOL[2]);
      // what is nearer to us on the side of the light leaves its shadow
      let shadow = 0;
      for (let t = 1; t <= 7; t++) if (deep(x - Math.round(t * 0.5), y - t) < far[o] - 0.03 - t * 0.008) shadow = Math.max(shadow, 1 - (t - 1) / 9);
      light = 0.04 + 0.7 * light ** 1.15 * (1 - 0.6 * shadow) + relief[o];
      tone[o] = clamp(Math.round(light * 6), 0, 6);
    });
    clean(tone, him, relief);
    // the gold: at his edges, the more the nearer they are to the chest, that is behind his hood
    const gold = new Int8Array(w * h).fill(-1); // which colour of GILT
    const inner = new Uint8Array(w * h);
    each(0, 0, w, h, (x, y) => {
      const o = at(x, y);
      if (!what[o]) return;
      const free = (a, b) => deep(x + a, y + b) > far[o] + 0.12;
      const thick = [1, 2, 3].find((k) => [[0, -1], [-1, 0], [1, 0]].some(([a, b]) => free(a * k, b * k) && free(a * (k + 4), b * (k + 4)))); // not in a crack
      if (thick) {
        let [a, b] = [0, 0];
        each(-4, -4, 5, 5, (i, j) => free(i, j) && ((a += i), (b += j)));
        const up = -b / (Math.hypot(a, b) || 1);
        const k = (0.72 + 0.34 * up) * (0.5 + 0.5 * smooth(150, 40, y)) - (thick - 1) * (up > 0.35 ? 0.2 : 0.33);
        const g = up < -0.4 ? -1 : [0.86, 0.64, 0.44, 0.3, 0.18].findIndex((v) => k > v);
        if (thick === 1 || g < 4) gold[o] = g;
        inner[o] = thick > 1;
      }
    });
    const teeth = gold.map((one, o) => inner[o] && [1, w].some((q) => gold[o - q] < 0 && gold[o + q] < 0)); // a pixel alone on the inner side of the line
    teeth.forEach((tooth, o) => tooth && (gold[o] = -1));
    lines(gold, w, 14);
    each(0, 0, w, h, (x, y) => { const o = at(x, y); if (what[o]) on.put(x + HIM[0], y + HIM[1], gold[o] < 0 ? (WORN[what[o]] ?? WORN[9])[tone[o]] : GILT[gold[o]]); });
    return on;
  }

  /** A small thing drawn by hand: a letter for each colour. */
  const stamp = (on, rows, colours, X, Y, mirror) => rows.forEach((row, y) => [...row].forEach((c, x) => colours[c] && on.put(X + (mirror ? row.length - 1 - x : x), Y + y, rgb(colours[c]))));
  const EYE = ['W........', 'WWWl.....', 'WWWWWl...', 'lWWWWWWl.', '.lWWWWWWl', '..bllllb.'];
  const DIAMOND = ['......s......', '.....sSm.....', '....sSSmm....', '...sSmkdmm...', '..sSmkkkdmm..', '.sSmkkikkdmd.', '..mmdkkkmmd..', '...mmdkmmd...', '....mmdmd....', '.....mdd.....', '......d......'];
  const BUCKLE = ['.sSSSSSSSSSm.', 'sSSSSSSSSSSmd', 'SSkkSSSSSkkmd', 'SSSkkSSSkkSmd', 'SSSSkkSkkSSmd', 'SSSSSkkkSSmmd', 'mSSSSSkSSmmmd', 'mmmmmmmmmmmdd', '.ddddddddddd.'];
  const SILVERS = { s: '#ffffff', S: '#d8e2f8', m: '#8d97c6', d: '#4a4d7c', k: '#0d0c1c', i: '#2a2f5c' };
  const EYES = { W: '#ffffff', l: '#a9dcff', b: '#4a7fd0' };

  /** A finger of his gloves, from one point to another, `r` thick, with a dark line around it. */
  function finger(on, x0, y0, x1, y1, r) {
    each(Math.floor(Math.min(x0, x1) - r - 2), Math.floor(y0 - r - 2), Math.ceil(Math.max(x0, x1) + r + 3), Math.ceil(y1 + r + 3), (x, y) => {
      const t = clamp(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1);
      const [a, b] = [x - x0 - (x1 - x0) * t, y - y0 - (y1 - y0) * t];
      const far = Math.hypot(a, b);
      if (far < r + 1.1) on.put(x, y, far > r ? LINE : WORN[23][clamp(Math.round(3.6 - (a * 0.75 + b * 0.65) * 0.75 - t), 1, 6)]);
    });
  }

  const GUARD = [188, 237];
  const BACK = rgb('#ffe7a8'); // of the blade, in the light of the chest
  /** His katana, from the guard up to our right, and down on the other side of it the handle, with his fingers around it. */
  function katana(on) {
    const [HX, HY] = GUARD;
    // how many pixels it goes aside for each one up: it bends without a broken step
    const RUNS = [...Array(26).fill(2), ...Array(12).fill([2, 1]).flat(), ...Array(8).fill(1)];
    const long = RUNS.reduce((a, b) => a + b);
    const [dim, steel, shine, white, edge] = ['#7c8cc4', '#a3b3e2', '#dbe5fd', '#ffffff', '#c9d7fa'].map(rgb);
    const blade = [];
    let [x, y] = [HX, HY - 4];
    for (const run of RUNS) {
      for (let r = 0; r < run; r++, x++) {
        const i = x - HX;
        const rows = Math.min(i < 52 ? 7 : i < 88 ? 8 : 9, long - i); // at the point its edge bends up to the back
        for (let k = 0; k < rows; k++) {
          const ray = (i + k * 2) % 41; // the light on the flat of it, in slanting patches
          blade.push([x, y + k, k === 0 ? BACK : k === rows - 1 ? edge : k > 3 ? white : i < 6 ? dim : (ray > 22 && ray < 32) || ray === 34 ? shine : steel]);
        }
      }
      y--;
    }
    // its shadow on him
    for (const [x, y, c] of blade) if (c === edge) for (let k = 2; k < 6; k++) if (on.seen(x + 1, y + k)) on.mix(x + 1, y + k, LINE, 0.4);
    on.outlined(blade);
    const grip = [];
    for (let i = 1; i < 38; i++) {
      const [X, Y] = [HX - i, HY + (i >> 1)];
      for (let k = -3; k <= 3; k++) {
        const mesh = i < 8 ? 9 : Math.abs(((i + 2) % 8) - 4) * 0.9 + Math.abs(k); // white skin of ray between the black bands
        const cap = i > 34;
        grip.push([X, Y + k, rgb(cap ? (k < -1 ? '#ffffff' : k < 2 ? '#b4c0e4' : '#5a5f92') : mesh < 2 ? '#dfe7fb' : k === -3 && i > 7 ? '#5a5f92' : k === 3 ? '#0b0a18' : '#1c1c36')]);
      }
    }
    on.outlined(grip);
    for (const i of [27, 21, 15, 9]) finger(on, HX - i - 3.4, HY + i / 2 - 6.8, HX - i + 2.6, HY + i / 2 + 5.2, 2.7);
    const guard = [];
    for (let i = -9; i <= 9; i++) for (let k = -2; k <= 1; k++) guard.push([HX + Math.floor(i / 2) + k, HY + i, rgb(['#ffffff', '#b4c0e4', '#6a74a8', '#3a3d68'][k + 2])]);
    on.outlined(guard);
  }

  /** His scabbard behind the shoulder: black, with a silver ring and a silver end. In the photograph one sees a stub of it. */
  function scabbard(on) {
    const LACQUER = [0, 0, 1, 2, 4, 5, 3, 2, 1, 1, 0].map((k) => WORN[42][k]);
    const METAL = [1, 2, 4, 6, 5, 4, 3, 2, 1, 1, 0].map((k) => rgb(STEEL[k]));
    const list = [];
    each(144, 168, 180, 206, (x, y) => {
      const [along, side] = [(377 - x - y) / 2, x - y + 25]; // how far from his shoulder, and from the middle of it
      if (Math.abs(side) > 5 || along > (Math.abs(side) > 3 ? 23 : 24)) return;
      const silver = along > 19 || (along > 14 && along < 16.5);
      list.push([x, y, side > 3 ? GILT[silver ? 0 : side === 5 ? 1 : 2] : (silver ? METAL : LACQUER)[side + 5]]);
    });
    on.outlined(list);
  }

  /** One of the two ends of his scarf in the wind, from his neck to our left. t: which moment, 0 to 1. */
  function tail(on, { at: [X, Y], long, wide, rise, wave, late }, t) {
    const list = [];
    for (let i = 0; i < long; i++) {
      const u = i / long;
      const turn = (u * wave - t + late) * 2 * Math.PI;
      const w = wide * (0.5 + 0.7 * u ** 0.7) + Math.sin(turn + 2) * 2.2 * u;
      const top = Math.round(Y - rise * u + Math.sin(turn) * 8 * u ** 0.8 - w / 2);
      for (let k = 0; k < w; k++) {
        const f = k / w;
        if (i > long - 2 - f * 11) continue; // cut aslant
        const lit = Math.cos(turn + 0.5 - f * 1.9); // the folds go across it
        let colour = WORN[41][clamp(Math.round(3 + lit * 1.9 - f * 0.7), 1, 6)];
        if (k < 1) colour = GILT[lit > 0.1 ? 1 : 2];
        else if (k < 2 && lit > 0) colour = GILT[3];
        else if (i > long - 8 - f * 11 && i < long - 4 - f * 11) colour = rgb(lit > 0 ? '#a9b9e6' : '#7485bf');
        list.push([X - i, top + k, colour]);
      }
    }
    on.outlined(list);
  }

  // ---- the room
  // The V of the house, as in kit.js but larger: liquid chrome, and a katana. Its guard is only on the outer side: inside it would cross the letter. The gold of the chest is on both
  const V = [
    'lW                                    lWWWl ',
    'WWWl                                 lWWWWmd',
    ' WWWlml                             dmmmmdd ',
    ' WWWlmdl                            mkkkkkd ',
    '  lWWlmfdl                         mkklkkd  ',
    '  lWWlmfdl                         mklWlkd  ',
    '   lWWlmfdl                       mkklkkd   ',
    '   lWWlmfdl                       mkkkkkd   ',
    '    lWWlmfdl                     mkklkkd    ',
    '    lWWWlmfd                     mklWlkd    ',
    '     lWWWWlml                   mkklkkd     ',
    '     lWWWWlml                   mkkkkkd     ',
    '      lWWWlmfd                 mkklkkd      ',
    '      lWWlmfdl                 mklWlkd      ',
    '       lWWlmfdl               mkklkkd       ',
    '       lWWlmfdl             lWmkkkkkd       ',
    '        lWWlmfdl            WWWklkkd        ',
    '        lWWlmfdl            mWWWWmml        ',
    '         lWWlmfag           dmmWWWW         ',
    '         lWWlmfag           WddmmWWWW       ',
    '          lWWlmfag         WWWdddmmWWWW     ',
    '          lWWlmfag         WWWdmmddmmWWWW   ',
    '           lWWlmfag       WWWdmml  ddmmWWWl ',
    '           lWWlmfag       WWWdmml    ddmmWW ',
    '            lWWlmfag     WWWdmml       ddmm ',
    '            lWWWlmag     WWWdmml         dd ',
    '             lWWWlmag   WWWdmml             ',
    '             lWWWlmag   WWWdmml             ',
    '              lWWlmfag WWWdmmg              ',
    '              lWWlmfag WWWdmmg              ',
    '               lWWlmfaWWWdmmg               ',
    '               lWWlmfaWWWdmmg               ',
    '                lWWlmWWWdmmg                ',
    '                lWWlmWWWdmmg                ',
    '                 lWWWWWdmmg                 ',
    '                 lWWWWWdmmg                 ',
    '                  lWWWdmmg                  ',
    '                  lWWWdmmg                  ',
    '                   WWdmmg                   ',
    '                   WWdmmg                   ',
    '                    dmmg                    ',
    '                    dmmg                    ',
    '                     mg                     ',
    '                     mg                     ',
  ];
  const METAL = { W: '#ffffff', l: '#cdc0ea', m: '#9a90b8', d: '#6a6288', f: '#3a2f55', k: '#2b2748', a: '#b8742e', g: '#ffd98a' };
  const letters = (rows, colours, X, Y) => rows.flatMap((row, y) => [...row].flatMap((c, x) => (colours[c] ? [[X + x, Y + y, rgb(colours[c])]] : [])));

  const pick = (ramp, tone) => ramp[clamp(Math.round(tone), 0, ramp.length - 1)];
  /** A tone without half measures: where two of them meet there is a thin chequered line. */
  const flat = (tone, x, y) => Math.round(tone + ((x + y) % 2 ? 0.035 : -0.035));
  const GLOW = ['#4a2a62', '#7a3a5a', '#b4553c', '#e07a28', '#ffa030'].map(rgb);

  const BRICKS = {
    night: ['#05060d', '#0b0d1c', '#141730', '#1d2244', '#2a325c', '#3b4676', '#5a689c'],
    torches: ['#12080f', '#26101a', '#43202a', '#683436', '#934c3c', '#bd6d46', '#e09a5c'],
    gold: ['#160910', '#2c131b', '#4c252b', '#743b38', '#a1553f', '#cc7a4a', '#f0ab66'],
  };
  const FIRES = [120, 280]; // where the two torches are
  /** The wall behind the bull and the bear: bricks, a window with bars, and under each torch a pillar. It is the same on the right, in a mirror. */
  function wall(on, light) {
    const ramp = BRICKS[light];
    const [TOP, LOW] = [89, 151];
    const put = (x, y, c) => [x, 400 - x].forEach((a) => on.put(a, y, rgb(c)));
    each(X0, TOP, 146, LOW, (x, y) => {
      // how lit it is: by the torch, by the open chest, or a little by the night
      let lit = light === 'night' ? 1.9 : 1 + 4 * smooth(62, 4, Math.hypot(x - FIRES[0], (y - 86) * 1.1)) + (light === 'gold' ? 1.4 * smooth(80, 134, x) : 0);
      const pillar = Math.abs(x - FIRES[0]);
      const head = y < 99;
      const [wide, tall, from] = head ? [27, 10, TOP] : pillar < 11 ? [30, 13, 99] : [17, 9, 99];
      const row = Math.floor((y - from) / tall);
      const [a, b] = [(((x + (pillar < 11 && !head ? 135 : 200) + (row % 2) * (head || pillar < 11 ? 0 : 8)) % wide) + wide) % wide, (y - from) % tall]; // where in its stone
      const own = Math.floor((x + 200 + (row % 2) * 8) / wide) * 7 + row * 31;
      lit += (luck(own) - 0.5) * 1.5 + (head ? 0.7 : pillar < 11 ? (x === FIRES[0] - 10 ? 1 : x > FIRES[0] + 8 ? -0.6 : 0.4) : 0);
      if (b === tall - 1 || (a === 0 && !(pillar < 11 && !head))) lit = Math.min(lit - 2.2, 1.4);
      else if (b === 0) lit += 1;
      else if (b === tall - 2 || a === wide - 1) lit -= 0.8;
      if (pillar === 11 && !head) lit = 0.4;
      if (y === 99 || y === 100) lit -= 1.6; // the shadow of the top stones
      const away = smooth(95, 15, x); // and far from the middle it is dark
      const c = rgb(pick(ramp, flat(lit - 0.7 * away, x, y)));
      for (const a of [x, 400 - x]) { on.put(a, y, c); on.mix(a, y, NIGHT, step(away * 0.55, 5, a, y)); }
    });
    // the window: an arch, the night behind, bars
    const [MX, FOOT, R] = [70, 139, 12];
    each(MX - R - 4, 102, MX + R + 5, FOOT + 4, (x, y) => {
      const arch = y < 118 ? Math.hypot(x - MX, y - 118) : Math.abs(x - MX);
      if (y > FOOT) return put(x, y, pick(ramp, y === FOOT + 1 ? 4.6 : y === FOOT + 3 ? 1 : 3.2)); // the sill
      if (arch > R + 3.5) return;
      if (arch > R + 0.5) return put(x, y, pick(ramp, (y < 118 ? Math.floor(Math.atan2(118 - y, x - MX) * 3.2) : y >> 3) % 2 ? 3.4 : 2.5));
      const bar = (x - MX + 40) % 5 === 0 || (y - 104) % 9 === 0;
      const sky = ['#1a2a6e', '#2a48a4', '#416cd0', '#7ba4f2'][clamp(Math.floor(step(smooth(30, -4, Math.hypot(x - MX + 5, y - 110)), 3, x, y) * 3), 0, 3)];
      put(x, y, bar || arch > R - 0.6 ? '#0a0a1a' : sky);
    });
    // the bowl of the torch
    const IRON = light === 'night' ? { k: '#05060d', h: '#5a689c', m: '#2a325c', d: '#141730' } : { k: '#0f0810', h: '#ffc46a', m: '#7a4438', d: '#3a1c24' };
    const BOWL = ['.kkkkkkkkkkkkkkkkkkkkk.', 'khhhhhhhhhhhhhhhhhhhhhk', 'kmmmmmmmmmmmmmmmmmmmddk', '.kmmmmmmmmmmmmmmmmmddk.', '..kkmmmmmmmmmmmmmddkk..', '....kkkmmmmmmmdddkk....', '.......kkkkkkkkk.......'];
    for (const [x, y, c] of letters(BOWL, IRON, FIRES[0] - 11, 87)) for (const a of [x, 400 - x]) on.put(a, y, c);
  }

  const FLOOR = {
    night: ['#06070f', '#0d0f20', '#161a36', '#212849', '#303a63', '#465282', '#6675a6'],
    torches: ['#110a10', '#231418', '#3b2523', '#573829', '#785034', '#9d6f42', '#c79658'],
    gold: ['#180c12', '#321a1b', '#553022', '#81512c', '#b07b36', '#dda84a', '#fbd478'],
  };
  const CARPET = {
    night: { red: ['#120a20', '#1c1130', '#281a42', '#35245a'], gold: ['#2a2c4c', '#4a4f78', '#7a82aa'] },
    torches: { red: ['#2a0712', '#4a0a18', '#76101e', '#9c1a22'], gold: ['#5e3410', '#a06a1c', '#d8a03a'] },
    gold: { red: ['#4c0616', '#780a1c', '#ae0e20', '#d61c22', '#f4482a', '#ff7a34'], gold: ['#8a4a10', '#d8921c', '#ffcf52'] },
  };
  /** The floor: flagstones, and the red carpet that comes from the altar. The lines that go away from us meet in the middle, at row 96. */
  function ground(on, light) {
    const [TOP, LOW] = [151, Y0 + H];
    const at = (x, y) => [(x - 199.5) / (y - 96), 370 / (y - 96)]; // where a pixel is on the floor: to the right, and away from us
    // the slabs: each point of the floor belongs to the nearest of some that are thrown there
    const slab = (x, y) => {
      const [u, v] = at(x, y).map((q) => q / 0.36);
      let [best, name] = [99, 0];
      each(Math.floor(u) - 1, Math.floor(v) - 1, Math.floor(u) + 2, Math.floor(v) + 2, (a, b) => {
        const own = a * 57 + b * 131;
        const far = Math.hypot(u - a - 0.15 - 0.7 * luck(own), v - b - 0.15 - 0.7 * luck(own + 7));
        if (far < best) [best, name] = [far, own];
      });
      return name;
    };
    const names = new Map();
    each(X0, TOP, X0 + W + 1, LOW + 1, (x, y) => names.set(y * 999 + x, slab(x, y)));
    const name = (x, y) => names.get(y * 999 + x);
    const joint = (x, y) => name(x, y) !== name(x, y + 1) || name(x, y) !== name(x + 1, y);
    each(X0, TOP, X0 + W, LOW, (x, y) => {
      const own = name(x, y);
      let lit = { night: 2.6, torches: 2.1 + 1.6 * smooth(80, 10, Math.min(Math.hypot(x - 80, (y - 160) * 1.6), Math.hypot(x - 320, (y - 160) * 1.6))), gold: 5.2 }[light];
      lit -= (light === 'gold' ? 4.4 : 1.8) * smooth(0.25, 1.05, Math.hypot((x - 199.5) / 185, (y - 170) / 190));
      lit += (luck(own + 3) - 0.5) * 1.3 - 2 * smooth(TOP + 9, TOP, y);
      const near = smooth(155, 185, y); // far away the slabs are only a few rows: a softer line
      if (joint(x, y)) lit = Math.min(lit - 1 - 1.4 * near, 4 - 3 * near);
      else if (joint(x, y - 1) || joint(x - 1, y)) lit += 0.9 * near; // the edge that looks at the altar
      on.put(x, y, rgb(pick(FLOOR[light], flat(lit, x, y))));
      on.mix(x, y, NIGHT, step(0.95 * smooth(285, 350, y), 6, x, y));
    });
    // the carpet. `edge`: how far a point is from its border, on the floor
    const { red, gold } = CARPET[light];
    const cloth = [];
    each(76, 190, 324, 306, (x, y) => {
      const [u, v] = at(x, y);
      const sides = 0.575 - Math.abs(u);
      const ends = Math.min(v - 1.8, 3.72 - v);
      const edge = Math.min(sides, ends);
      if (y > 301 && sides > 0) return y < 305 && x % 4 < 2 && cloth.push([x, y, rgb(gold[y < 304 ? 1 : 0])]); // the fringe
      if (edge < 0) return;
      const far = Math.hypot((x - 199.5) / 100, (y - 192) / 90);
      const tone = { night: 2.4 - far, torches: 2.7 - far * 0.8, gold: 4.6 - 2.3 * smooth(0, 0.8, far) - 0.5 * smooth(0.8, 1.5, far) }[light] - (edge < 0.21 ? 1 : 0);
      const along = (((sides < ends ? v : u) + 5) % 0.2) - 0.1;
      const gilt = (edge > 0.075 && edge < 0.109) || (edge > 0.21 && edge < 0.236) || (y > 215 && Math.abs(edge - 0.16) + Math.abs(along) < 0.028); // two lines, and small diamonds between them
      cloth.push([x, y, rgb(gilt ? pick(gold, tone * 0.6) : pick(red, flat(tone, x, y)))]);
    });
    on.outlined(cloth);
    // coins that rolled away
    for (const [x, y] of [[100, 222], [92, 231], [277, 219], [299, 230], [308, 240], [58, 219], [44, 240], [336, 211], [351, 229], [37, 205], [171, 206], [168, 215], [195, 220], [258, 256], [203, 233]]) {
      const [h, g, o, d] = COINS[light][Math.abs(x - 200) < 70 ? 0 : 1];
      on.outlined(letters(y < 215 ? ['..hhhh..', 'hhggggoo', '.oooodd.'] : ['..hhhhhh..', 'hhggggggoo', 'dgoooooogd', '..dddddd..'], { h, g, o, d }, x, y));
    }
  }

  const CAVE = ['#07081a', '#0b0d26', '#111434', '#181d46', '#212a5b', '#2c3a75', '#3b5092', '#516db2'];
  /** The cave behind: blue mist, brighter low down. In it columns, teeth that stand far away and teeth that hang near us. It is the same in every light. */
  function cave(on) {
    const mist = (y) => 1.4 + 3.8 * smooth(-45, 100, y);
    const dot = (x, y, tone) => on.put(x, y, rgb(pick(CAVE, flat(tone, x, y))));
    each(X0, Y0, X0 + W, 92, (x, y) => dot(x, y, mist(y)));
    /** A stone: its middle, its rows, half its width and its light in each of them. The moon is on the left. */
    const stone = (cx, from, to, half, tone) => {
      for (let y = from; y < to; y++) {
        const r = half(y) * (1 + 0.09 * Math.sin(y * 0.42 + cx));
        for (let x = Math.max(X0, Math.ceil(cx - r)); x <= Math.min(X0 + W - 1, cx + r); x++) {
          const u = (x - cx) / r;
          dot(x, y, tone(y) + (u < -0.6 ? 1.1 : u < -0.1 ? 0.45 : u < 0.5 ? 0 : -0.75));
        }
      }
    };
    const column = (cx, r, tone) => stone(cx, Y0, 92, (y) => r * (0.6 + 0.8 * ((y - 25) / 110) ** 2), tone);
    const hangs = (cx, r, tip, tone) => stone(cx, Y0, tip, (y) => 0.6 + r * ((tip - y) / (tip - Y0)) ** 1.5, tone);
    const stands = (cx, r, tip, tone) => stone(cx, tip, 92, (y) => 0.6 + r * ((y - tip) / (92 - tip)) ** 1.3, tone);
    for (const [x, r] of [[62, 11], [128, 8], [178, 6], [236, 9], [292, 7], [344, 12]]) column(x, r, (y) => mist(y) + 0.2);
    for (const [x, r, tip] of [[94, 9, 52], [108, 5, 68], [158, 7, 60], [213, 6, 66], [262, 8, 56], [276, 4, 70], [318, 8, 50]]) stands(x, r, tip, (y) => mist(y) + 0.5);
    for (const [x, r, tip] of [[82, 10, 6], [146, 8, 22], [196, 9, -8], [252, 9, 16], [312, 10, 2], [366, 12, 24]]) hangs(x, r, tip, (y) => mist(y) - 0.3);
    for (const [x, r] of [[30, 20], [104, 13], [302, 14], [376, 18]]) column(x, r, (y) => mist(y) * 0.7);
    for (const [x, r, tip] of [[52, 17, -22], [122, 14, -44], [168, 16, -30], [222, 15, -46], [274, 17, -24], [336, 18, -36]]) hangs(x, r, tip, () => 0.6);
    each(X0, Y0, X0 + W, Y0 + 24, (x, y) => on.mix(x, y, NIGHT, Math.round(5 * smooth(Y0 + 24, Y0 + 2, y)) / 5)); // on the longest screens there is nothing above it
  }

  const SHINE = ['#2b2a62', '#46306a', '#703862', '#a34a42', '#d3702a', '#f08c26', '#ffae34', '#ffc64c'].map(rgb);
  /** What the gold of the open chest does to the cave: the air behind it is hot, and in it rays open like a fan. They end under the name. */
  function shine(on) {
    each(X0, 30, X0 + W, 89, (x, y) => {
      const [a, b] = [x - 200, y - 104];
      const near = Math.max(0, 1 - Math.hypot(a / 112, b / 70)); // 1 in the chest, 0 where its light ends
      const turn = Math.abs(Math.atan2(a, -b));
      const ray = [0.17, 0.52, 0.87, 1.22].some((t, i) => Math.abs(turn - t) < 0.075 + i * 0.01);
      const k = step(Math.min(1, near * (ray ? 2.05 : 1.25)), 8, x, y) * 8;
      if (k > 0) on.mix(x, y, SHINE[k - 1], 0.45 + k * 0.06);
    });
  }

  /** The room in one of its three lights, without the chest. */
  function place(light) {
    const on = sheet(W, H, X0, Y0);
    cave(on);
    if (light === 'gold') shine(on);
    wall(on, light);
    ground(on, light);
    return on;
  }

  // The bull and the bear, of clay: balls, and what joins each one to another. x, y, z and radius of the first, then of the second, in pixels, from the
  // ground between their feet; z comes towards us. In the game the bear has its paws joined before its face, as if it prayed.
  const both = (list) => list.flatMap((one) => [one, one.map((v, i) => (i % 4 ? v : -v))]); // and the same on its other side
  const BULL = [
    [-14, 28, 0, 8.6, -5, 27, 0, 9.2], [-5, 27, 0, 9.2, 8, 27.5, 0, 12.5], // its rump, its belly, its shoulders
    [4, 34, 0, 9.4, 15, 33, 0, 8.6], [15, 32, 0, 9, 25, 30, 1, 7], [23, 24, 1, 5, 14, 20, 0, 6.5], // the hump, the neck, the skin under it
    [27, 29, 2, 6.5, 35.5, 18.5, 3, 4.6], [26, 23, 2, 6, 33, 17.5, 3, 3.8], [28, 31, 7, 1.4, 33, 26.5, 7, 1.2], // from its forehead to its nose, the jaw, the brow
    [-14, 23, 6, 7, -18, 13, 6, 3.4], [-18, 13, 6, 3.4, -16, 4, 6, 2.4], [-16, 2.2, 6, 2.5, -14, 2, 7, 2.6], // the hind legs
    [-17, 22, -5, 6, -22, 14, -5, 3.2], [-22, 14, -5, 3.2, -21, 6, -5, 2.3], [-21, 4.4, -5, 2.4, -19, 4.2, -4, 2.5],
    [11, 21, 6, 7, 13, 11, 7, 3.6], [13, 11, 7, 3.6, 12.6, 4, 7, 2.5], [12.6, 2.2, 7, 2.6, 14.8, 2, 8, 2.7], // the front ones: it is about to charge
    [18, 20, -5, 5.6, 26, 15, -4, 3.4], [26, 15, -4, 3.4, 22, 8, -4, 2.3], [22, 6, -4, 2.4, 23.5, 5, -3, 2.5],
    [-21, 33, 0, 1.6, -24.4, 38, 0, 1.2], [-24.4, 38, 0, 1.2, -24.6, 44, 0, 1.2], [-24.6, 44, 0, 1.2, -21, 48, 0, 1.2], // the tail
    [-21, 48, 0, 1.3, -17, 47.5, 0, 1.6], [-17, 47.5, 0, 1.8, -14.5, 43.5, 0, 2.6],
  ];
  const BEAR = [
    [0, 23, 1, 12.6, 0, 32, 2, 12.4], [0, 32, 2, 12.4, 0, 41, 1, 12], // the belly, the chest
    ...both([[7.5, 16, 0, 8, 8.6, 6, 0, 5.2], [8.6, 3.6, -1, 3.9, 9.6, 3, 7, 3.6], [8.4, 44, -2, 8, 8.4, 44.1, -2, 8]]), // its legs, feet, shoulders
    [0, 46, 2, 9.5, 0, 54.5, 5, 11.2], ...both([[6.8, 50.5, 7, 6, 6.8, 50.6, 7, 6], [9.6, 65, 0, 4, 9.6, 65.1, 0, 4]]), // the head, its cheeks, its ears
    [0, 56, 12, 5.6, 0, 56, 15.5, 4.8], [0, 43.5, 9, 5.4, 0, 42, 13, 4], // the snout, the jaw
    [-12, 43, 1, 6.6, -17.5, 40, 4, 5.8], [-17.5, 40, 4, 5.4, -18, 52, 9, 5], [-18, 52, 9, 5, -18.4, 55, 11, 5.8], // an arm
    [12, 42, 1, 6.6, 18, 34, 4, 5.6], [18, 34, 4, 5.4, 18.6, 44, 11, 5], [18.6, 44, 11, 5, 18.8, 47.5, 12.5, 5.8], // the other one
  ];
  /** The two statues: which pixels are theirs, where each one looks (n) and how far from us it is, in pixels. */
  function herd() {
    const [w, h] = BEASTS.slice(2);
    const all = { w, h, what: new Uint8Array(w * h), n: new Float32Array(w * h * 3), far: new Float32Array(w * h).fill(99) };
    model(all, BULL, [120, 164], 0, 0.05);
    model(all, BEAR, [285, 166], -0.36, 0.1); // turned to the chest
    return all;
  }
  /** On each pixel, the clay that you meet going from us to the wall. */
  function model({ w, what, n, far }, list, [X, Y], turn = 0, tilt = 0) {
    const [s, c, u, v] = [Math.sin(turn), Math.cos(turn), Math.sin(tilt), Math.cos(tilt)];
    const at = (x, y, z) => [x * c + z * s, y * v - (z * c - x * s) * u, (z * c - x * s) * v + y * u];
    const drops = list.map(([a, b, d, r, e, f, g, q]) => [at(a, b, d), r, at(e, f, g), q]);
    const clay = (x, y, z) => drops.reduce((all, [a, r, b, q]) => {
      const [p, l] = [[x - a[0], y - a[1], z - a[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]]];
      const t = clamp((p[0] * l[0] + p[1] * l[1] + p[2] * l[2]) / (l[0] ** 2 + l[1] ** 2 + l[2] ** 2), 0, 1);
      const one = Math.hypot(p[0] - l[0] * t, p[1] - l[1] * t, p[2] - l[2] * t) - r - (q - r) * t;
      return Math.min(all, one) - Math.max(0, 3 - Math.abs(all - one)) ** 2 / 12; // they melt where they meet
    }, 99);
    const ends = drops.flatMap(([a, r, b, q]) => [[...a, r], [...b, q]]);
    const [left, right] = [Math.min(...ends.map((e) => e[0] - e[3])), Math.max(...ends.map((e) => e[0] + e[3]))];
    const [low, high] = [Math.min(...ends.map((e) => e[1] - e[3])), Math.max(...ends.map((e) => e[1] + e[3]))];
    each(Math.floor(X + left), Math.floor(Y - high), Math.ceil(X + right), Math.ceil(Y - low), (sx, sy) => {
      const [x, y] = [sx + 0.5 - X, Y - sy - 0.5];
      let [z, d] = [45, 1];
      while (z > -45 && d > 0.03) z -= Math.max(0.05, (d = clay(x, y, z)) * 0.8);
      const o = (sy - BEASTS[1]) * w + sx - BEASTS[0];
      if (z <= -45) return;
      const slope = [clay(x + 0.6, y, z) - clay(x - 0.6, y, z), clay(x, y + 0.6, z) - clay(x, y - 0.6, z), clay(x, y, z + 0.6) - clay(x, y, z - 0.6)];
      what[o] = 1;
      n.set(slope.map((k) => k / Math.hypot(...slope)), o * 3);
      far[o] = -z;
    });
  }
  const FUR = {
    night: { ramp: ['#070716', '#0f1029', '#1b1d40', '#2c3158', '#474d74', '#737a98', '#b2bcd4'], horn: ['#23264a', '#4a5078', '#8a94b8', '#c4cfe6'], mouth: ['#1a1030', '#33204c', '#4a3468'], key: [-0.5, 0.62, 0.6], rim: [-1, '#9fb0dc'] },
    torches: { ramp: ['#13060f', '#2a0e12', '#4a1f12', '#784012', '#ab6a18', '#d9992c', '#ffd268'], horn: ['#4a2a24', '#8a5a3c', '#caa070', '#f0dcb0'], mouth: ['#4a0a16', '#8a1a22', '#b8443c'], key: [-0.55, 0.62, 0.56], rim: [-1, '#ff9a3c'] },
    gold: { ramp: ['#2a0a10', '#5a200e', '#94480f', '#d07e18', '#f8ae2c', '#ffd458', '#fff2ae'], horn: ['#6a3a24', '#b07a4a', '#ecc890', '#fff6dc'], mouth: ['#8a1020', '#e8303a', '#ff7a6a'], key: [0.6, 0.5, 0.62], rim: [1, '#fff6cc'] },
  };
  /** The bull and the bear in metal. The light comes from the chest, or from the other side as long as that is closed. */
  function gild(on, { w, h, what, n, far }, { ramp, horn, mouth, key, rim }) {
    const tone = new Int8Array(w * h).fill(-1);
    each(0, 0, w, h, (x, y) => {
      const o = y * w + x;
      if (!what[o]) return;
      const [nx, ny, nz] = n.subarray(o * 3, o * 3 + 3);
      const to = x < w / 2 ? 1 : -1; // where the chest is
      const lit = nx * key[0] * to + ny * key[1] + nz * key[2];
      const mirror = Math.max(0, 2 * lit * nz - key[2]) ** 6; // the shine of metal, towards us
      tone[o] = clamp(Math.round((0.1 + 0.58 * Math.max(0, lit) + 0.45 * mirror + 0.1 * Math.max(0, -ny)) * 6), 0, 6);
    });
    clean(tone, { w, h, what });
    const dark = Int8Array.from(what, (one, o) => (one && [-1, 1, -w, w].some((q) => what[o + q] && far[o + q] < far[o] - 2.7) ? 0 : -1)); // behind what is nearer
    lines(dark, w, 7); // a short one looks like a scratch
    dark.forEach((mark, o) => mark || (tone[o] = 0));
    // a bright edge where it looks up, or towards the light
    const up = (o) => n[o * 3 + 1] > 0.3;
    const edge = Int8Array.from(what, (one, o) => (one && (!what[o + (o % w < w / 2 ? 1 : -1) * rim[0]] || (up(o) && [-w, -1, 1].some((q) => !what[o + q]))) ? 0 : -1));
    lines(edge, w, 3);
    const list = [];
    each(0, 0, w, h, (x, y) => {
      const o = y * w + x;
      if (!what[o]) return;
      list.push([x + BEASTS[0], y + BEASTS[1], rgb(edge[o] < 0 ? ramp[tone[o]] : up(o) || tone[o] > 1 ? rim[1] : ramp[4])]);
    });
    on.outlined(list);
    // the faces, by hand
    const FACES = [
      [['0......', '000....', '.0000..', '.00600.', '..000..'], 146, 133], [['00', '00'], 158, 145], [['000000'], 152, 148], // the bull: its brow and its eye, its nose, its mouth
      [['...................00.', '...0............00000.', '...000........00000...', '....0000....00000.....', '....6d000..000d6......', '....0500000000500......', '......50000005........', '.....540060043........', '...5544.0000.4433.....', '...54000000000043.....', '...40000000000003.....', '...40dc0rrrr0dc0......', '....0dcrrRRrrdc0......', '....0c0rRRRRr0c0......', '....0rrRRPPRRrr0......', '....0rrRPPPPRrr0......', '....0d0RPPPPR0d0......', '....0dc0rPPr0dc0......', '.....0000000000.......', '......344443..........'], 270, 103], // the bear: it roars
      [['.11.', '1001', '1000', '.00.'], 273, 98], [['.11.', '1001', '1000', '1000', '.00.'], 292, 99], // its ears
    ];
    const colours = { ...ramp, r: mouth[0], R: mouth[1], P: mouth[2], c: horn[2], d: horn[3] };
    for (const [rows, X, Y] of FACES) for (const pixel of letters(rows, colours, X, Y)) on.put(...pixel);
    const CLAWS = [[['...3....', '3..32..3', '32.32.32', '32.32.32', '.2.....2'], 258, 102], [['....3...', '3..32..3', '32.32.32', '32.32.32', '2.....2.'], 295, 110]];
    for (const [rows, X, Y] of CLAWS) on.outlined(letters(rows, horn, X, Y));
    const HORNS = ['1.................3', '12...............33', '12...............33', '122.............332', '.122...........332.', '.1222.........3322.', '..122222....33322..', '...1222222223322...', '....11222222221....', '......1111111......'];
    on.outlined(letters(HORNS, horn, 138, 120));
  }

  const STONE = {
    night: ['#07070f', '#0e0f22', '#191c38', '#272c50', '#3a426c', '#56608e', '#7f8bb6'],
    torches: ['#140b18', '#2a1726', '#452a38', '#674246', '#8c6054', '#b18466', '#d2a880'],
    gold: ['#1c0f22', '#3a2030', '#613a48', '#8f5f52', '#c08c64', '#ecbe84', '#ffe8b4'],
  };
  /** A round block, seen from a little above: the middle of its top, how wide, how round and how tall it is. `paint` gives the colour from where it is, -1 to 1, and how far under the edge: less than 0 is the top. */
  function block(cx, cy, rx, ry, tall, paint) {
    const list = [];
    each(cx - rx, Math.floor(cy - ry), cx + rx + 1, Math.ceil(cy + ry) + tall + 1, (x, y) => {
      const u = (x - cx) / (rx + 0.5);
      const down = Math.floor(y - cy - ry * Math.sqrt(1 - u * u));
      if (y - cy + ry * Math.sqrt(1 - u * u) < 0.3 || down > tall) return;
      const c = paint(u, down, y);
      if (c) list.push([x, y, rgb(c)]);
    });
    return list;
  }
  /** Grooves, or the joints between the stones, all around it. */
  const carved = (u, wide) => { const at = ((Math.asin(u) + 2) / wide) % 1; return at * wide < 0.055 ? -1.6 : at * wide < 0.11 ? 0.9 : 0; };
  /** What the bull and the bear stand on: stone, and a band of gold. `to`: where its light is, 1 on the right, -1 on the left. */
  function plinth(on, cx, to, stone, gold) {
    const lit = (u, down) => (down < 0 ? 4.6 + u * to * 1.2 : 0.8 + 4.4 * Math.max(0, 0.75 * u * to + 0.5 * Math.sqrt(1 - u * u)));
    on.outlined(block(cx, 188, 36, 7, 7, (u, down) => pick(stone, lit(u, down) + (down === 0 ? 1.4 : down > 5 ? -1 : 0))));
    on.outlined(block(cx, 174, 29, 6, 12, (u, down) => pick(stone, lit(u, down) + (down < 3 ? -2 : 0) + carved(u, 0.27))));
    on.outlined(block(cx, 165, 35, 7, 6, (u, down, y) => {
      const feet = down < 0 && Math.hypot(u / 0.7, (y - 165) / 4) < 1; // their shadow
      return down > 1 && down < 4 ? pick(gold, lit(u, down) + 1) : pick(stone, lit(u, down) + (down === 0 ? 1.6 : down > 4 ? -1.2 : feet ? -1.4 : 0));
    }));
  }
  const CLOTH = { night: ['#1e1230', '#2c1a42'], torches: ['#5a0e1c', '#8a1826'], gold: ['#b83416', '#e8601a', '#ff8e28', '#ffb844'] };
  /** The two steps under the chest, and the red cloth on top of them. */
  function altar(on, light) {
    const [stone, gold] = [STONE[light], FUR[light].ramp];
    const lit = { night: (u) => 2.4 - 1.4 * u, torches: (u) => 1.9 + 1.3 * Math.abs(u), gold: (u) => 6 - 3 * Math.abs(u) }[light];
    const side = (u, down) => (down < 8 ? pick(gold, lit(u) + (down === 0 ? 1.6 : down === 7 ? -2.4 : down > 4 ? -0.8 : 0) + (down > 1 && down < 6 ? carved(u, 0.2) : 0)) : pick(stone, lit(u) * 0.62 + (down === 8 ? -2 : down < 11 ? -0.7 : 0) + carved(u, 0.33)));
    for (const pixel of block(200, 158, 80, 13, 23, (u, down) => (down < 0 ? pick(stone, lit(u) * 0.8) : side(u, down)))) on.put(...pixel);
    for (const pixel of block(200, 137, 53, 8.5, 23, (u, down) => (down < -1 ? CLOTH[light][clamp(Math.floor((1 - Math.abs(u)) * 1.3 * CLOTH[light].length), 0, CLOTH[light].length - 1)] : down < 0 ? pick(gold, lit(u) - 1.5) : side(u, down)))) on.put(...pixel);
  }

  // Dark wood, then brass, from dark to light
  const CHESTS = {
    night: [['#05060f', '#0c0e20', '#14172f', '#1f2444'], ['#0a0c1e', '#1e2344', '#39426c', '#6a769f', '#b4c0e0']],
    torches: [['#120809', '#26110d', '#3b1d12', '#563019'], ['#241007', '#4a290d', '#7a4c14', '#ab7622', '#e0ac4c']],
    gold: [['#1c0c0a', '#2e150e', '#432012', '#5a2c16'], ['#4a2408', '#8a4a10', '#c8801c', '#ffbf3a', '#fff0a6']],
  };
  const FIRE = ['#a8400c', '#d4660f', '#f39222', '#ffc038', '#ffe27a', '#fffbd8'];
  /** The chest. `top`, `low`: the rows of the front of its lid, `half`: half its width. While it opens it goes up and away from us: under it there is nothing but light, and a heap of coins. */
  function chest(on, light, top, low, half) {
    const [wood, brass] = CHESTS[light];
    const closed = low === 117;
    let list = [];
    /** A row of planks with two bands of brass. `lit`: more or less light. */
    const row = (y, half, lit, plank) => { for (let x = 200 - half; x < 200 + half; x++) {
      const band = Math.abs(x - 199.5) - 14;
      const c = band > 0 && band < 13 ? brass[clamp((band < 1.5 || band > 11.5 ? 1 : x < 200 === band > 9 ? 3 : 2) + lit, 0, 4)] : wood[clamp((plank === 7 ? 0 : plank === 0 ? 3 : luck(Math.floor(x / 9) + (y >> 3) * 7) > 0.6 ? 2 : 1) + lit, 0, 3)];
      list.push([x, y, rgb(c)]);
    } };
    for (let y = top; y < low; y++) {
      const t = (y - top) / (low - top); // the lid is round
      row(y, half - (y === top ? 5 : y < top + 3 ? 2 : 0), t < 0.08 || (t > 0.18 && t < 0.33) ? 1 : t > 0.82 ? -1 : 0, (y - top) % 8);
    }
    if (!closed) {
      each(200 - half, low, 200 + half, 118, (x, y) => {
        const side = Math.min(x - 200 + half, 199 + half - x);
        const deep = clamp(Math.floor(step(smooth(42, 2, Math.hypot(x - 200, (y - 112) * 1.1)), 6, x, y) * 6), 0, 5);
        list.push([x, y, rgb(side < 4 ? [wood[2], brass[1], wood[1], wood[0]][side] : FIRE[y < low + 2 ? 0 : deep])]);
      });
    }
    on.outlined(list);
    if (!closed) for (let y = 105; y < 117; y += 3) for (let x = 174 + (y % 2) * 4; x < 222; x += 8) {
      const Y = y + Math.round(luck(x * 3 + y) * 2 + (Math.abs(x - 197) / 24) ** 2 * 5);
      for (const [a, b, c] of letters(['.dddddd.', 'dhhhgggd', 'dggggood', '.dddddd.'], { h: FIRE[5], g: '#ffc53d', o: '#e08a1e', d: '#8a3f0c' }, x + Math.round(luck(x + y * 7) * 2 - 1), Y)) if (b >= low && b < 118 && Math.abs(a - 199.5) < 28) on.put(a, b, c);
    }
    list = [];
    for (let y = 118; y < 142; y++) row(y, 33, y > 139 ? -2 : y < 120 ? 2 : 0, (y - 117) % 8);
    on.outlined(list);
    for (const x of [178, 218]) for (const y of low - top > 20 ? [129, low - 13] : [129]) for (const pixel of letters(['.hg.', 'hggd', 'ggdd', '.dd.'], { h: brass[4], g: brass[3], d: brass[0] }, x, y)) on.put(...pixel);
    // closed, it cannot keep all its light inside
    if (closed) each(170, 116, 230, 119, (x, y) => {
      const far = Math.abs(x - 199.5) / 30;
      if (y === 117) on.put(x, y, rgb(far < 0.35 ? '#ffe27a' : far < 0.7 ? '#ffb02e' : '#c8600e'));
      else on.mix(x, y, rgb('#ff8a1e'), far < 0.7 ? 0.42 : 0.2);
    });
    // the lock, and what shuts it: on the edge of the lid, that is on top when the chest is open
    const front = low > 90;
    on.outlined(letters(front ? ['hhhhhhh', 'hgggggd', 'hgggggd', 'hgggggd', 'hgggggd', 'hgggggd', 'ddddddd'] : ['...hhh...', '.hhgggoo.', '.hgkkkgo.', '.hgkkkgo.', 'hhgggggoo', 'hgggggggd', 'oddddddd'], { h: brass[4], g: brass[3], o: brass[2], d: brass[1], k: wood[0] }, front ? 197 : 196, front ? low - 6 : top - 5));
    on.outlined(letters(['.hhhhhhh.', 'hgggggggd', 'hggkkkggd', 'hggkkkggd', 'hgggkgggd', 'hgggkgggd', 'dgggkggdd', '.dgggggd.', '..ddddd..'], { h: brass[4], g: brass[3], d: brass[2], k: closed ? '#ffc038' : wood[0] }, 196, 119));
  }
  /** The chart behind the chest. Its frame is gold, with a red line inside and a stone in each corner. */
  function frame(on, light) {
    const gold = FUR[light].ramp;
    const [red, deep] = { night: ['#2a1c40', '#1a1230'], torches: ['#8a1024', '#4a0a1a'], gold: ['#e01c34', '#8a1020'] }[light];
    const board = { night: ['#0c0f28', '#151a3a'], torches: ['#171230', '#241c42'], gold: ['#2a1a2a', '#45242a', '#6e3322', '#a04a1c', '#d06a18', '#f08c20'] }[light];
    const bar = [5, 4, 4, 3, 1]; // its section, from the outside
    each(138, 84, 263, 138, (x, y) => {
      const inner = Math.min(x - 138, 262 - x, y - 84);
      const line = (x - 145) % 9 === 8 || (y - 92) % 9 === 8;
      const near = light === 'gold' ? step(smooth(66, 28, Math.hypot(x - 200, (y - 122) * 0.7)), 4, x, y) * 4 : 0;
      on.put(x, y, rgb(inner < 5 ? gold[bar[inner]] : inner === 5 ? red : board[Math.min(board.length - 1, near + line)]));
    });
    const JEWEL = ['..hhhgg..', '.hgggggd.', 'hggrrrggd', 'hgrwrrrgd', 'ggrrrrrdd', 'ggrrrkrdd', 'dggrrrddd', '.dgggddd.', '..ddddd..'];
    for (const [X, Y] of [[136, 82], [256, 82], [136, 131], [256, 131]]) {
      on.outlined(letters(JEWEL, Y < 90 ? { h: gold[6], g: gold[4], d: gold[2], r: red, k: deep, w: gold[6] } : { h: gold[6], g: gold[4], d: gold[2], r: light === 'gold' ? '#5aa8f0' : '#2a3c80', k: '#1c2c70', w: '#c8e4ff' }, X, Y));
    }
    // its candles: down on the left, up on the right
    if (light === 'gold') for (const [X, Y, tall, up] of [[146, 97, 13, 0], [153, 105, 14, 0], [160, 113, 10, 1], [235, 113, 10, 0], [242, 105, 14, 1], [249, 97, 13, 1]]) {
      const [color, edge, dark] = (up ? ['#2fd27a', '#b4ffd0', '#128a52'] : ['#ff4a62', '#ffc0c6', '#a81c3c']).map(rgb);
      each(X, Y - 4, X + 5, Y + tall + 4, (x, y) => (y >= Y && y < Y + tall ? on.put(x, y, x === X ? edge : x === X + 4 || y === Y + tall - 1 ? dark : color) : x === X + 2 && on.put(x, y, color)));
    }
  }
  /** In the night a beam of the moon comes in from above, on the chest and on the carpet where he stands. */
  function beam(on) {
    each(X0, Y0, X0 + W, 300, (x, y) => {
      const k = flat(3 * smooth(0.36, 0.06, Math.abs(x - 199.5) / (y + 170)), x, y);
      if (k) on.mix(x, y, rgb('#86a4ff'), k * (0.045 + 0.05 * smooth(180, -60, y)));
    });
  }

  const COLD = ['#ffffff', '#d3dffa', '#93a3d8', '#5f6cab', '#3b4580', '#ffffff'].map(rgb); // for GILT, and for the back of the blade
  const DIM = ['#090820', '#10102f', '#1b1e4c', '#30397a', '#5a69ae', '#a5b6e8'].map(rgb); // for the rest, by how bright it was
  /** Him in the night: the same picture in other colours. The gold at his edges is silver, the rest a dark shape, his eyes are as they were. */
  function moonlit(day, eyes) {
    const on = sheet(HERO[2], HERO[3], HERO[0], HERO[1]);
    shadow(on, 3 / 6);
    each(HERO[0], HERO[1], HERO[0] + HERO[2], HERO[1] + HERO[3], (x, y) => {
      if (day.data[day.at(x, y) + 3] < 255) return; // nothing, or his shadow
      const c = day.get(x, y);
      const edge = [...GILT, BACK].findIndex((gold) => gold.every((v, i) => v === c[i]));
      const eye = eyes.some(([a, b]) => x >= a && x < a + 9 && y >= b && y < b + 6);
      on.put(x, y, eye ? c : edge < 0 ? pick(DIM, kit.sum(c) / 135) : COLD[edge]);
    });
    return on;
  }

  /** He stands between us and the chest: his shadow comes towards us, over what is written there. It is in his pictures, not in the room: when he goes it goes too. */
  function shadow(on, deep) {
    each(120, 276, 285, 338, (x, y) => {
      const k = step(deep * smooth(1.08, 0.72, Math.hypot((x - 202) / (47 + (y - 284) * 0.5), Math.min(0, y - 290) / 13, Math.max(0, y - 312) / 24)), 6, x, y);
      if (k > 0) on.put(x, y, NIGHT, k * 255);
    });
  }
  function hoard(on, shades, gems = []) {
    const LIES = ['...hhhhhh...', '.hhggggggoo.', 'hggoooooohgo', 'hogggggghgod', 'dohhhhhhgood', '.ddoooooodd.', '...dddddd...'];
    const GEM = ['..ggggo..', '.ghhgood.', 'gghggoodd', 'oggggoddd', '.ogggodd.', '..ogodd..', '...odd...', '....d....'];
    const GEMS = [['#ff6a7c', '#d8203c', '#8a1030'], ['#6af0a4', '#1fae64', '#0c6a48'], ['#7cc8ff', '#2f7ee0', '#1c4a9c']];
    const LEANS = ['...hhhh..', '.hhggggo.', '.hgoooggo', 'hggoggggo', 'hgoggghgo', 'hgogghggd', 'hgggghgod', '.ohhhgod.', '.dooood..', '...ddd...'];
    const top = (far) => 250 + 0.0125 * Math.max(0, 148 - far) ** 2 - Math.sin(far / 6) * 2; // how high it is, so far from the middle
    for (const s of [-1, 1]) for (let y = 236, i = s; y < 372; y += 5) for (let far = 70 + ((y % 2) * 6); far < 188; far += 11) {
      const [X, Y] = [Math.round(far + luck(++i) * 5), Math.round(y + luck(i + 500) * 4)];
      const under = Y - top(X + 6);
      if (under < 0) continue;
      const [h, g, o, d] = shades[clamp(Math.floor((under / 30 + luck(i + 300) * 0.7 - 0.1) / 0.38), 0, 3)];
      const rows = luck(i + 900) > 0.8 ? LEANS : LIES;
      on.outlined(letters(rows, { h, g, o, d }, s < 0 ? 200 - X - rows[0].length : 200 + X, Y));
    }
    for (const [X, Y, i] of gems) on.outlined(letters(GEM, { h: '#ffffff', g: GEMS[i][0], o: GEMS[i][1], d: GEMS[i][2] }, X, Y));
  }
  const COINS = {
    night: [['#aab4d4', '#5c668e', '#3a4068', '#1b1d40'], ['#6a7298', '#343a62', '#23264a', '#14152f'], ['#3c4268', '#23264a', '#191b38', '#0f1029'], ['#262a50', '#191b3a', '#121430', '#0b0b20']],
    torches: [['#ffd680', '#cf8826', '#98581a', '#5e2c10'], ['#dca044', '#9c5f1c', '#6e3e14', '#431f10'], ['#98641f', '#6a3d15', '#4a2a10', '#2e150e'], ['#5e3a16', '#40240f', '#2e180c', '#1f0f0c']],
    gold: [['#fff6c4', '#ffcb45', '#e8921c', '#96440c'], ['#ffd666', '#e8a02a', '#b86a18', '#73340e'], ['#d8922a', '#ab661b', '#7e4614', '#4c230e'], ['#96591c', '#744414', '#522c10', '#331609']],
  };

  /** The room in its three lights. In the last one there is no chest: its lid opens, it is a piece of its own. */
  function room() {
    const animals = herd();
    const layers = { night: 0, torches: 0, gold: 0 };
    for (const light in layers) {
      const on = (layers[light] = place(light));
      frame(on, light);
      altar(on, light);
      for (const [x, to] of [[117, 1], [289, -1]]) plinth(on, x, light === 'gold' ? to : -to, STONE[light], FUR[light].ramp);
      gild(on, animals, FUR[light]);
      hoard(on, COINS[light], light === 'gold' ? [[92, 297, 0], [57, 281, 1], [296, 305, 2], [329, 280, 0]] : []);
      each(X0, 326, X0 + W, Y0 + H, (x, y) => on.mix(x, y, NIGHT, Math.round(smooth(326, 350, y) * 6) / 6)); // the painter leaves little of what is below the floor
      if (light !== 'gold') chest(on, light, 90, 117, 36);
    }
    beam(layers.night);
    return layers;
  }

  // ---- the pieces. A piece: where it is, how much of the free rows is above it, and its pictures, all as large as the first
  const piece = (sheets, x, y, w, h, give) => ({
    x: x - 200, y, give, w, h,
    pictures: sheets.map((on) => {
      const out = sheet(w, h, x, y);
      each(x, y, x + w, y + h, (a, b) => on.seen(a, b) && out.put(a, b, on.get(a, b), on.data[on.at(a, b) + 3]));
      return out.data;
    }),
  });

  // Where something shines, now and then: silver in the moonlight, then the gold, the letters, the blade
  const GLINTS = {
    cold: [[-20, 91], [21, 91], [-59, 85], [60, 85], [-82, 129], [84, 125], [-111, 281], [99, 289], [62, 257]],
    room: [[-14, 110], [11, 108], [-43, 121], [-63, 131], [87, 104], [91, 147], [-61, 84], [60, 84], [-103, 299], [100, 307], [-139, 283], [133, 282], [-95, 281], [111, 276], [-30, 150], [44, 148]],
    hero: [[83, 172], [43, 204], [-13, 224], [-5, 211]],
    name: [[-91, 13], [-65, 11], [-31, 10], [37, 11], [90, 13], [-90, 40], [-6, 37], [91, 40]],
  };

  window.paint = async ({ him }) => {
    const small = shrink(him);
    const eyes = small.eyes.map(([x, y], i) => [Math.round(x) + HIM[0] - (i ? 3 : 5), Math.round(y) + HIM[1] - 3]);
    // what is painted over him is in its place only if he stands as he did
    if (Math.abs(small.what.filter(Boolean).length - 8644) > 500 || Math.hypot(eyes[0][0] - 189, eyes[0][1] - 183) > 2) throw new Error('he is not the ninja these pixels were painted for');
    const wear = (x0, y0, x1, y1, these, one) => each(x0 - HIM[0], y0 - HIM[1], x1 - HIM[0], y1 - HIM[1], (x, y) => these.includes(small.what[y * HIM[2] + x]) && (small.what[y * HIM[2] + x] = one));
    wear(199, 214, 217, 236, [42, 55], 43); // the diamond of his strap goes up: the blade would hide it
    wear(150, 178, 178, 200, [42, 55], 0); // there is a longer scabbard
    wear(182, 248, 190, 254, [4], 7); // a buckle that looks like a block on his thumb
    wear(170, 178, 171, 179, [10], 0); // a pixel out of line on his hood
    const body = figure(small);
    eyes.forEach(([x, y], i) => stamp(body, EYE, EYES, x, y, i));
    stamp(body, DIAMOND, SILVERS, 190, 211);
    stamp(body, BUCKLE, SILVERS, 198, 245);
    finger(body, 251, 239, 252, 246, 2.6); // his other fist
    finger(body, 244.5, 238, 248, 247, 2.6);
    each(226, 217, 240, 249, (x, y) => x + y < 482 && !body.seen(x, y) && body.put(x, y, LINE)); // no strip of carpet between his arm and his side
    each(244, 214, 247, 217, (x, y) => body.put(x, y, WORN[9][2])); // the line of light on that arm begins under the blade: not with a dot
    const own = [];
    each(HIM[0], HIM[1], HIM[0] + HIM[2], HIM[1] + HIM[3], (x, y) => body.seen(x, y) && own.push([x, y, body.get(x, y)]));
    const heroes = [0, 1, 2, 3, 4, 5].map((i) => {
      const on = sheet(HERO[2], HERO[3], HERO[0], HERO[1]);
      shadow(on, 4 / 6);
      scabbard(on);
      tail(on, { at: [180, 212], long: 74, wide: 15, rise: -3, wave: 1.1, late: 0.1 }, i / 6);
      tail(on, { at: [180, 205], long: 90, wide: 17, rise: 16, wave: 1.2, late: 0 }, i / 6);
      on.outlined(own);
      katana(on);
      return on;
    });

    const layers = room();
    const CHEST = [164, 66, 72, 76];
    const opening = [[87, 108, 35], [81, 96, 34], [77, 88, 33], [74, 82, 32], [74, 81, 32], [76, 83, 32]].map((lid) => { // the chest opens
      const on = sheet(W, H, X0, Y0);
      chest(on, 'gold', ...lid);
      return on;
    });
    const GIVE = 0.5; // the room, and he in it
    // each picture is drawn over the one before: what they share is left out
    for (const [on, under] of [[layers.gold, layers.torches], [layers.torches, layers.night]])
      each(X0, Y0, X0 + W, Y0 + H, (x, y) => on.get(x, y).every((v, i) => v === under.get(x, y)[i]) && on.put(x, y, [0, 0, 0], 0));
    const flames = kit.flames();
    const text = async (words) => { const on = sheet(100, 16, 150, 182); await kit.write(on, words, 156, 187, '#6a4a3c', SILVER); return on; };
    const name = sheet(200, 78, 100, 10);
    kit.writeName(name);
    await kit.writeTop(name);
    const v = sheet(46, 46, 177, 71);
    v.outlined(letters(V, METAL, 178, 72));
    // the lantern on the left, off and on: its chain comes from above the screen
    const [MID, LOW] = [12, 22];
    const sides = [false, true].map((lit) => {
      const on = sheet(44, 116 - Y0, 0, Y0);
      if (lit) each(0, 40, 44, 116, (x, y) => {
        const k = step(smooth(1.1, -0.1, Math.hypot(x - MID, y - LOW - 57) / 32) ** 1.3, 5, x, y) * 5;
        if (k > 0) on.put(x, y, GLOW[k - 1], 40 + k * 18);
      });
      kit.lantern(on, MID, LOW, lit);
      each(MID - 2, Y0, MID + 2, LOW, (x, y) => { const from = LOW + (((y - LOW) % 8) + 8) % 8; if (on.seen(x, from)) on.put(x, y, on.get(x, from)); });
      return on;
    });
    const words = [await text('PRESS START'), await text('PREMI START')];
    return {
      core: 296,
      room: { ...piece([layers.night, layers.torches, layers.gold], X0, Y0, W, H, GIVE), cold: GLINTS.cold, glints: GLINTS.room, embers: [0, 100, 34] },
      torch: { x: 0, y: 0, give: GIVE, w: flames[0].W, h: flames[0].H, pictures: flames.map((f) => f.data), at: [[-84, 78], [76, 78]] },
      chest: piece(opening, ...CHEST, GIVE), // nothing but the chest: behind it there is the third picture of the room
      v: { ...piece([v], 177, 71, 46, 46, GIVE), y: 75, edge: 117 }, // its point is in the coins
      side: { ...piece(sides, 0, Y0, 44, 116 - Y0, GIVE), x: 0 },
      hero: { ...piece(heroes, ...HERO, GIVE), y: HERO[1] - UP, eyes: [14, 183 - UP], glints: GLINTS.hero },
      dusk: { ...piece(heroes.map((on) => moonlit(on, eyes)), ...HERO, GIVE), y: HERO[1] - UP },
      name: { ...piece([name], 100, 10, 200, 78, 0.2), y: -7, glints: GLINTS.name },
      silver: { ...piece([kit.silver(name)], 100, 10, 200, 78, 0.2), y: -7 },
      start: { ...piece(words, 150, 182, 100, 16, 1), y: 279 },
    };
  };
  window.draw = async () => paint(photograph());
})();
