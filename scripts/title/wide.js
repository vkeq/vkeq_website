// The title screen on wide screens (PC, tablets and phones sideways): the banner, with more of the room around it. It runs in the page of the game, after kit.js.
// Coordinates are those of the banner, 400 x 210 pixels with the middle at x = 200. The room is photographed in three lights, then the light is painted again
// over the photographs, pixel by pixel: shapes() in kit.js knows where each of them is in the room.
window.draw = async () => {
  const { rgb, smooth, each, step, grain, sheet, hall, clamp, NIGHT, SILVER } = kit;
  const [X0, Y0, W, H] = [-120, -75, 640, 360]; // as many rows over the middle of the banner as under it: the light of the game needs a straight camera
  const { d, all, near, inside, box, lid, statues, lamps, own: follow, gold, glows, picture, alone, shapes, strike, wind, his, rooms, reshape, move, find } = kit.treasury(W, H);
  const { scene, engine, player, camera, cut } = d;

  // ---- the camera of the banner, that sees more
  strike(20, 9.45, 0);
  const [EYE, AIM] = [[20, 2.2, 16.2], [20, 1.51, 5]];
  camera.position.set(...EYE);
  camera.fov = (Math.atan((Math.tan(Math.PI / 9) * H) / 210) * 360) / Math.PI;
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  camera.lookAt(...AIM);
  cut.update(0.1, d.pos, camera.position, true);
  const { drops, time } = rooms[0].material.uniforms;
  time.value = 14.2;

  // ---- nothing between us and the room: no wall, no corridor, and the floor goes on until it is under our feet
  const front = cut.sides.filter((wall) => (wall.axis === 'z' ? near(wall.at, 14, 3) : near(wall.at, 20, 3) && wall.from === 12));
  for (const wall of front) for (const slot of [wall.slot, wall.over]) if (slot != null) drops.value[slot] = 9;
  reshape('front wall', (x, y, z, slot) => drops.value[slot] === 9, (x, y, z) => [x, y - 9, z]); // or it would still make a shadow
  const reach = (o) => (o.geometry.computeBoundingBox(), o.geometry.boundingBox);
  const floor = (what, x, z) => find(what, (o) => o.isMesh && o.layers.mask === 8 && o.geometry.attributes.pal && near(reach(o).min.x, x, 0.1) && near(reach(o).min.z, z, 0.1))[0];
  const more = floor('floor', 12.5, 1.5).clone();
  more.position.z = 10;
  scene.add(more);
  floor('corridor', 11.5, 11.5).visible = false;
  reshape('heaps of coins', (x, y, z) => [[16.7, 10.6, 1.25], [14.2, 3.2, 1.35], [26, 3.1, 1.3]].some(([a, b, r]) => inside(a, b, r)(x, z)), (x, y, z) => [x, y - 9, z]); // painted by hand: so small, their coins are only noise
  const rug = find('carpet', (o) => o.isMesh && near(o.position.x, 20) && near(o.position.y, 0.045, 0.002) && near(o.position.z, 9.5))[0];
  rug.scale.y = 1.19; // longer: he and the words are on it
  rug.position.z = 9.85;
  for (const o of all) if (o.isPoints && !his.includes(o)) o.visible = false; // sparks and dust: noise too

  statues.bear.rotation.y += 1; // towards us: from its side the arms hide the head

  // the vase and the barrel stand where the pillar never cuts them, the chests behind them where it hides them until there is room for more than a strip
  move('vase', [22.35, 11.05], [21.93, 11.2]);
  move('barrel', [23.1, 11], [22.62, 10.55]);
  reshape('chests on the right', (x, y, z) => near(x, 25.05, 0.62) && near(z, 10.75, 0.62) && y < 1.3, (x, y, z) => [x + 0.25, y, z]);

  // his scarf ends in two points: cut square, from here its tails would look like planks
  const { geometry: skin, skeleton } = find('hero', (o) => o.isSkinnedMesh && his.includes(o))[0];
  const { position: cloth, skinIndex: pulls, pal: dye } = skin.attributes;
  for (const n of [0, 1]) {
    const end = skeleton.bones.indexOf(player.bone(`tail${n}2`));
    const points = [...Array(cloth.count).keys()].filter((i) => pulls.getX(i) === end);
    if (!points.length) throw new Error('the scarf has no end');
    const [X, Y] = [0, 1].map((k) => points.map((i) => cloth.array[i * 3 + k]));
    const [left, right, low, high] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)];
    points.forEach((i, k) => {
      cloth.setY(i, Math.max(Y[k], low + ((high - low) * (right - X[k])) / (right - left)));
      dye.array[i * 4] = dye.array[points[0] * 4]; // and no silver hem
    });
  }
  cloth.needsUpdate = dye.needsUpdate = true;

  // ---- the same room in three lights
  const { moon, above, below, moonWay } = engine.look.light;
  const day = [moon, above, below].map((l) => l.value.clone());
  gold.position.set(20, 2.4, 5.9);
  follow.position.set(20, 2.6, 11.15);
  glows.flamesDrawn.visible = glows.shaftsDrawn.visible = glows.halosDrawn.visible = false; // painted by hand
  const torches = lamps.filter((l) => l.position.z < 12 && near(l.position.x, 20, 8) && l !== follow && l !== gold);
  for (const l of lamps) if (l !== follow && l !== gold && !torches.includes(l)) l.distance = 0; // each tile has room for eight lamps: these would push others out
  const shoot = (sky, [north, side, south], lantern, golden) => {
    [moon, above, below].forEach((l, i) => l.value.copy(day[i]).multiplyScalar(sky[i]));
    for (const l of torches) l.intensity = l.position.z < 3 ? north : l.position.z > 10.8 ? south : side;
    engine.settle(scene, () => true);
    return sheet(W, H, X0, Y0, picture(lantern, golden));
  };
  player.root.visible = false;
  lid.rotation.x = 0;
  const before = moonWay.value.clone();
  moonWay.value.set(-6, 14, -14).normalize(); // in the dark it is behind the room: it draws the edges of things, and shadows that come towards us
  const raw = { night: shoot([1, 0.3, 0.4], [0, 0, 0], 0, 0) };
  const shape = shapes(); // with the chest shut
  moonWay.value.copy(before);
  raw.torches = shoot([0.6, 0.3, 0.35], [2.2, 0.7, 0.9], 3, 0);
  const TURNS = [-0.2, -0.5, -0.8, -1.1, -1.6, -2]; // of the lid, while it opens
  const lids = TURNS.map((turn) => ((lid.rotation.x = turn), shoot([0.6, 0.3, 0.35], [1.8, 0.7, 0.9], 5, 50)));
  const chests = TURNS.map((turn) => ((lid.rotation.x = turn), sheet(W, H, X0, Y0, alone(box, 10, [500, 2500]))));
  player.root.visible = true;
  const heroes = [0, 1, 2, 3, 4, 5].map((i) => (wind(i / 6), sheet(W, H, X0, Y0 + 2, alone(his, 0, [900, 2700]))));

  // ---------------- what the photographs are made of ----------------
  const pixel = (x, y) => (y - Y0) * W + x - X0;
  /** Of a pixel: where it is in the room, which way it faces, its own colour. */
  const of = (x, y) => { const i = pixel(x, y) * 9; return shape.subarray(i, i + 9); };
  const facing = (s) => s.subarray(3, 6);
  const own = (s) => [s[6], s[7], s[8]].map((v) => 255 * v ** 0.45); // as a screen shows it
  const flank = (s) => s[1] > 0.04 && s[2] > 1 && Math.abs(s[0] - 20) > 7.3; // the walls at our sides
  const bare = (s, light) => own(s).map((v, i) => v * light[i]); // for them: in the photographs there is the light of lamps that we do not see
  const cave = (s) => !s[2] || s[2] < 1; // behind the room, or nothing at all
  const thing = (s) => s[1] > 0.05 && s[2] > 3 && Math.abs(s[0] - 20) < 7; // not the floor, nor a wall
  const statue = (s) => s[1] > 0.575 && near(s[2], 7.6, 0.7) && near(Math.abs(s[0] - 20), 2.65, 0.95);
  /** Does it end here on that side, with something else far behind? */
  const ends = (x, y, a, b) => { const o = of(x + a, y + b); return cave(o) || of(x, y)[2] - o[2] > 0.3; };

  /** The line that the pixels make where `test` is not 0. Less than four together are no line, only crumbs: they go. */
  const line = (test) => {
    const on = new Map();
    everywhere((x, y) => { const v = test(x, y, of(x, y)); if (v) on.set(pixel(x, y), v); });
    const seen = new Set();
    for (const first of on.keys()) {
      if (seen.has(first)) continue;
      const all = new Set([first]); // it grows while we read it
      for (const i of all) for (const d of [1, W - 1, W, W + 1]) for (const j of [i + d, i - d]) if (on.has(j)) all.add(j);
      for (const i of all) (seen.add(i), all.size < 4 && on.delete(i));
    }
    return (x, y) => on.get(pixel(x, y));
  };

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const towards = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  /** A colour of a ramp, 0 to 1. */
  const between = (ramp, v) => { const k = clamp(v, 0, 0.999) * (ramp.length - 1); return towards(ramp[Math.floor(k)], ramp[Math.floor(k) + 1], k % 1); };

  const ROOM = [-100, -85, 600, 357]; // the picture of the room: first column, first row, how wide, how tall
  const everywhere = (f, from = Y0) => each(ROOM[0], from, ROOM[0] + ROOM[2], ROOM[1] + ROOM[3], f);
  /** All of it. It begins ten rows over the photographs: up there it is only the dark of the vault, and the first rows in a mirror will do. */
  const whole = (paint) => {
    const on = sheet(W, H + Y0 - ROOM[1], X0, ROOM[1]);
    everywhere((x, y) => { const b = Math.abs(y - Y0) + Y0; on.put(x, y, paint(x, b, of(x, b))); }, ROOM[1]);
    return on;
  };

  const photos = [raw.night, raw.torches, ...lids];
  /** What is at x, y goes: there is what one sees at a, y instead. */
  const cover = (x, y, a) => { of(x, y).set(of(a, y)); for (const on of photos) on.put(x, y, on.get(a, y)); };
  // no coin between his feet, nor under the words: there is carpet, as a little on the right
  for (const [X, Y] of [[189, 173], [184, 191]]) each(X, Y, X + 14, Y + 8, (x, y) => cover(x, y, x + 17));
  each(138, 188, 262, 212, (x, y) => near(of(x, y)[1], 0.04, 0.002) && cover(x, y, x + Math.sign(200 - x))); // nor the gold under the carpet: less than a pixel of it, here and there
  each(-24, 89, -19, 93, (x, y) => raw.night.put(x, y, raw.night.get(x + (y > 89 ? 1 : 0), 88))); // nor the tip of a pink crystal far behind the wall on the left
  each(372, 118, 474, 156, (x, y) => { const [r, g, b] = own(of(x, y)); if (flank(of(x, y)) && (r - b > 60 || g - r > 40 || b < 30)) of(x, y).set(of(x - 1, y)); }); // nor a twig and leaves on the wall on the right
  for (const on of photos) {
    hall.flat(on, 20, 2);
    hall.calm(on, [[372, 474, 118, 156]], 1); // and petals
  }
  /** The pixels unlike all those around them go: they are dust. Only where `where` says so. */
  const dust = (on, almost, where) => {
    const clean = sheet(W, H, on.x0, on.y0, on.data.slice());
    hall.dust(clean, on, on.y0 + H, almost);
    everywhere((x, y) => on.seen(x, y) && where(x, y) && on.put(x, y, clean.get(x, y)));
  };
  for (const on of photos) dust(on, 14, (x, y) => of(x, y)[1] < 0.05); // on the floor
  for (const on of heroes) dust(on, 40, (x, y) => y > 150); // and on him, not on his eyes

  // ---------------- moonlight ----------------
  /** The way we look through a pixel. */
  const [FAR, TILT] = [105 / Math.tan(Math.PI / 9), Math.atan((EYE[1] - AIM[1]) / (EYE[2] - AIM[2]))];
  const look = (x, y) => { const [a, b] = [(x + 0.5 - 200) / FAR, (104.5 - y) / FAR]; return [a, b * Math.cos(TILT) - Math.sin(TILT), -Math.cos(TILT) - b * Math.sin(TILT)]; };
  /** The other way round: where a point of the room is in the picture. */
  const see = (x, y, z) => {
    const [up, far] = [y - EYE[1], EYE[2] - z];
    const deep = far * Math.cos(TILT) - up * Math.sin(TILT);
    return [200 + ((x - EYE[0]) * FAR) / deep, 105 - ((up * Math.cos(TILT) + far * Math.sin(TILT)) * FAR) / deep];
  };

  // ---------------- what is round, made again as on a lathe ----------------
  // In the photographs it is all corners and stains. Here it is smooth, and the light falls on it as on the rest.
  const STUFF = Object.fromEntries(Object.entries({ // from dark to light, near the gold
    stone: ['#1d1633', '#2c203d', '#432d44', '#643f47', '#8d5748', '#ba7a4a', '#e6a558', '#ffd588'],
    step: ['#2c1024', '#4a1720', '#6e261c', '#9a3e18', '#c8601a', '#ee9028', '#fdb83c', '#ffd450'],
    gilt: ['#6a2a14', '#a24c16', '#d8801e', '#f6a832', '#fdc040', '#ffd450', '#ffe88a', '#fff6cc'],
    glaze: ['#1a0c36', '#2e1560', '#4a2190', '#6a35c0', '#9a62e6', '#e4ccff'],
    brass: ['#4a2010', '#7e4212', '#b46c1a', '#e09a2a', '#ffc53d', '#ffe68a', '#fff6cc'],
    wood: ['#1e0c0a', '#3a180e', '#5e2c12', '#86441c', '#b0642a', '#dc9440', '#ffc870'],
    lid: ['#1e0c0a', '#2c120c', '#3a180e', '#4c220f', '#5e2c12', '#72381a', '#86441c'],
    iron: ['#141232', '#2a2a56', '#4a4e80', '#7a84b2', '#b2bee2', '#f0f6ff'],
    hole: ['#0b0616', '#12081a', '#22100f', '#3a1a12'],
  }).map(([stuff, ramp]) => [stuff, ramp.map(rgb)]));
  const made = []; // what each pixel of them is made of
  const PLINTH = [[0, 0.7, 'stone'], [0.13, 0.7, 'stone'], [0.17, 0.65, 'stone'], [0.17, 0.55, 'stone'], [0.35, 0.55, 'stone'], [0.38, 0.62, 'stone'], [0.42, 0.68, 'stone'], [0.46, 0.68, 'gilt'], [0.5, 0.62, 'stone'], [0.5, 0.6, 'stone'], [0.57, 0.59, 'stone']];
  const ROUND = [ // where it stands, its rings, what is not part of it there: it stands on it
    [[20, 6], [[0, 1.69, 'step'], [0.28, 1.69, 'gilt'], [0.41, 1.57, 'step'], [0.41, 1.27, 'step'], [0.7, 1.27, 'gilt'], [0.85, 1.12, 'step']], (s) => s[1] > 0.87 && near(s[0], 20, 0.9) && s[2] > 4.8],
    ...[17.35, 22.65].map((x) => [[x, 7.6], PLINTH, statue]),
    [[22.62, 10.55], [[0, 0.255, 'wood'], [0.05, 0.27, 'iron'], [0.13, 0.29, 'wood'], [0.29, 0.31, 'wood'], [0.44, 0.29, 'iron'], [0.52, 0.27, 'wood'], [0.57, 0.255, 'wood'], [0.57, 0.2, 'lid']], () => false],
    [[21.93, 11.2], [[0, 0.14, 'brass'], [0.045, 0.12, 'glaze'], [0.12, 0.18, 'glaze'], [0.2, 0.225, 'brass'], [0.3, 0.238, 'glaze'], [0.39, 0.2, 'glaze'], [0.45, 0.12, 'glaze'], [0.47, 0.12, 'brass'], [0.52, 0.145, 'brass'], [0.52, 0.11, 'hole']], () => false],
  ];
  for (const [[X, Z], rings, stands] of ROUND) {
    const old = [];
    const wide = Math.max(...rings.map((r) => r[1])) + 0.05;
    everywhere((x, y) => { const s = of(x, y); if (s[1] > 0.02 && s[1] < rings.at(-1)[0] + 0.03 && Math.hypot(s[0] - X, s[2] - Z) < wide && !stands(s) && !made[pixel(x, y)]) old.push([x, y]); });
    const staves = [];
    for (const [x, y, stuff, place, way] of hall.turned([X, Z], rings, see)) {
      const s = of(x, y);
      if (stands(s)) continue;
      const turn = Math.atan2(way[0], way[2]); // around it, from the side that looks at us
      if (stuff === 'lid') staves[pixel(x, y)] = Math.floor((place[0] - X) * 9 + 0.5);
      else if (stuff === 'wood' && way[1] < 0.9) { // boards, each of them flat
        const stave = Math.floor(turn * 2.1 + 0.5);
        staves[pixel(x, y)] = stave;
        way.splice(0, 3, Math.sin(stave / 2.1), way[1], Math.cos(stave / 2.1));
      }
      const colour = STUFF[stuff][STUFF[stuff].length >> 1];
      s.set([...place, ...way, ...colour.map((v) => (v / 255) ** (1 / 0.45))]);
      made[pixel(x, y)] = stuff;
    }
    staves.forEach((n, i) => staves[i - 1] !== undefined && staves[i - 1] !== n && (made[i] = 'hole')); // dark between them
    // its corners looked out from behind this one: there is what is beside them
    const left = old.filter(([x, y]) => !made[pixel(x, y)]);
    if (old.length < 500 || left.length > 60) throw new Error(`what is round at ${X}, ${Z} is not where it is drawn`);
    const [middle] = see(X, 0, Z);
    for (const [x, y] of left) {
      let a = x;
      do a += x < middle ? -1 : 1; while (made[pixel(a, y)] || left.some((p) => p[0] === a && p[1] === y));
      cover(x, y, a);
    }
  }
  /** How straight the light of a place falls on a point, 0 to 1. */
  const falls = (from, s) => { const way = from.map((v, i) => v - s[i]); return Math.max(0, dot(way, facing(s))) / Math.hypot(...way); };

  // it comes through the windows of the walls at our sides: [where the glass is, how far along the wall, the way the light goes]
  const WINDOWS = [-1, 1].flatMap((side) => [4.5, 8.5].map((z) => [20 + side * 7.74, z, [side * -3.4, -1.05, 0.9]]));
  if ([[-88, 130], [487, 130]].some(([x, y]) => raw.night.get(x, y)[2] < 100)) throw new Error('no sky where WINDOWS says that there is one');
  /** What a point of a window is, from how far along the wall it is and how high: 0 stone, 1 sky, 2 an iron bar, as thick as `bar`. */
  function glass(z, y, bar) {
    const [u, v] = [Math.abs(z), y - 0.94];
    if (u > 0.35 || v < -0.4 || (v > 0.06 && u * u + (v - 0.06) ** 2 > 0.1225)) return 0;
    return Math.abs(u - 0.117) < bar || Math.abs(((v + 0.5) % 0.2) - 0.1) < bar ? 2 : 1;
  }
  /** What one sees of the windows at a pixel, as in glass(). */
  function pane(x, y, s) {
    if (cave(s) || Math.abs(s[0] - 20) < 7.55) return 0; // there is something before them
    const e = look(x, y);
    return Math.max(...WINDOWS.map(([wall, along]) => {
      const t = (wall - EYE[0]) / e[0];
      return t > 0 ? glass(EYE[2] + e[2] * t - along, EYE[1] + e[1] * t, 0.02) : 0;
    }));
  }
  /** How much of the light of a window passes at a point, 0 to 1. `bar`: with the shadow of its bars. */
  function through([wall, along, way], p, bar) {
    const t = (p[0] - wall) / way[0];
    return t > 0.1 && t < 1.15 && glass(p[2] - way[2] * t - along, p[1] - way[1] * t, bar) === 1 ? 1 - 0.55 * t : 0;
  }
  /** How much of it is in the air between us and a point. */
  function air(w, p) {
    const end = w[0] + w[2][0] * 1.15;
    if ((p[0] - end) * w[2][0] > 0) return 0;
    const from = clamp((end - EYE[0]) / (p[0] - EYE[0]), 0, 1);
    let total = 0;
    for (let i = 0.5; i < 48; i++) total += through(w, towards(EYE, p, from + (i / 48) * (1 - from)), 0);
    return (total / 48) * Math.hypot(...p.map((v, i) => v - EYE[i])) * (1 - from);
  }

  // and through a hole in the vault, on the chest: where it falls, the way back to the moon, how wide it is
  const [SPOT, UP, WIDE] = [[20, 0.5, 5.7], [-5, 13, 6].map((v) => v / Math.hypot(5, 13, 6)), 1.35];
  /** [how much of it is in the air, how much falls on the thing that is there, also a little around the beam]. */
  function vault(x, y, s) {
    const e = look(x, y).map((v, i, way) => v / Math.hypot(...way));
    const w = EYE.map((v, i) => v - SPOT[i]);
    const [k, l, m] = [dot(e, UP), dot(e, w), dot(UP, w)];
    const t = (k * m - l) / (1 - k * k); // how far from us our look is nearest to the beam
    const up = (m - k * l) / (1 - k * k); // and how far up the beam that is
    const n = [e[1] * UP[2] - e[2] * UP[1], e[2] * UP[0] - e[0] * UP[2], e[0] * UP[1] - e[1] * UP[0]];
    const off = dot(w, n) / Math.hypot(...n) / WIDE; // -1 to 1 from one edge of it to the other
    const deep = s[2] ? Math.hypot(...EYE.map((v, i) => s[i] - v)) : 99;
    const haze = Math.abs(off) < 1 && up > -0.2 && t < deep + 0.6 ? Math.sqrt(1 - off * off) * (0.75 + 0.25 * Math.sin(off * 8 + 0.6)) * smooth(11, 0, up) : 0;
    const p = SPOT.map((v, i) => s[i] - v);
    const aside = Math.hypot(...p.map((v, i) => v - UP[i] * dot(p, UP)));
    return [haze, s[2] ? Math.max(0, dot(facing(s), UP)) * smooth(2.5, 1.3, aside) : 0];
  }

  // ---------------- the room in the night ----------------
  const MOON = ['#06051a', '#0b0a2a', '#13133d', '#1c2356', '#293874', '#3b5698', '#5c86c0', '#90bbe4', '#d0ecff', '#ffffff'].map(rgb);
  const silver = line((x, y, s) => { // along the edges of things: from above, and from the nearest windows. The statues have it on both sides
    const side = x < 200 ? -1 : 1;
    if (thing(s) && ends(x, y, 0, -1)) return ends(x - 1, y, 0, -1) || ends(x + 1, y, 0, -1) ? 0.8 : 0.55; // where it goes down, all of the line is alike
    return thing(s) && (ends(x, y, side, 0) || (statue(s) && ends(x, y, -side, 0))) ? 0.55 : 0;
  });
  const night = whole((x, y, s) => {
    const c = made[pixel(x, y)] ? own(s).map((v) => v * 0.2) : raw.night.get(x, y);
    const [haze, spot] = vault(x, y, s);
    if (cave(s)) return towards(towards(c, NIGHT, 0.46), rgb('#8fb4ea'), step(haze * 0.42, 9, x, y));
    const side = x < 200 ? -1 : 1; // the nearest windows are there
    const sky = pane(x, y, s);
    if (sky) return MOON[sky > 1 ? 1 : y < 92 + Math.abs(x - 200) * 0.12 ? 7 : 6];
    if (s[2] < 3 && s[1] > 0.6 && near(Math.abs(x - 200), 88, 13) && c[2] > 80 && c[0] < c[2] * 0.45) return MOON[s[1] > 1.25 ? 7 : 6]; // the windows of the wall in front of us
    const pale = lum(own(s)) / 255;
    let v = (lum(c) / 255) ** 0.8;
    if (s[1] > 0.05 && !thing(s)) v = clamp(v, 0.07 + pale * 0.3, 0.34); // walls: some stones, and no sparkling
    const flat = thing(s) ? (k, n) => Math.round(k * n) / n : (k, n) => step(k, n, x, y); // no grain on things: a face of stone would look like metal with holes
    v += flat(spot * 0.62, 8) * (0.45 + pale * 0.6);
    let fog = haze * 0.45;
    for (const w of WINDOWS) {
      const hit = through(w, s, 0.03);
      if (hit) v += flat(hit * 0.95 * clamp(-dot(facing(s), w[2]) / 2, 0, 1), 8);
      fog += air(w, [s[0], s[1], s[2]]) * 0.8;
    }
    if (made[pixel(x, y)] === 'hole') v = 0.06;
    else if (thing(s)) {
      const faint = Math.max(0, dot(facing(s), [side * 0.55, 0.6, 0.58])) * (0.6 + pale * 0.6);
      v = Math.max(v, (statue(s) ? 0.25 : made[pixel(x, y)] ? 0.15 : 0.1) + flat(faint * 0.42, 9), silver(x, y) ?? 0);
    } else if (cave(of(x, y - 1))) v = Math.max(v, 0.36);
    const stage = near(s[1], 0.04, 0.01) ? step(smooth(1.36, 0.96, Math.hypot(s[0] - 20, s[2] - 9.35)), 1, x, y) : 0; // on the carpet too, around his feet: black on dark he would be lost
    v += flat(clamp(fog, 0, 1) * 0.6, 14) + stage * 0.32;
    return towards(between(MOON, Math.min(v, 0.88)), spot ? own(s).map((k) => k * v) : c, stage ? 0.46 : spot ? 0.14 : 0.2);
  });

  // ---------------- the torches ----------------
  const rim = line((x, y, s) => statue(s) && (!statue(of(x, y - 1)) ? 1 : !statue(of(x + Math.sign(200 - x), y)) ? 2 : 0)); // the statues are gold: they shine along the edges that look at the middle of the room
  const [TORCHES, FLAMES] = [[[17.08, 2.07, 2.6], [22.92, 2.07, 2.6]], [138, 261]]; // where they are in the room, and in the picture
  const EDGE = ['#f0a050', '#c07a40', '#94523a'].map(rgb); // the lower, the farther from the flames
  const torchlit = whole((x, y, s) => {
    const under = night.get(x, y);
    if (cave(s) || pane(x, y, s)) return under;
    if (rim(x, y)) return rim(x, y) > 1 ? EDGE[Math.round(2 * smooth(114, 140, y))] : EDGE[1];
    if (rim(x + Math.sign(200 - x), y) > 1) return towards(under, EDGE[2], 0.75); // and a little of it goes around the body: alone, that line would look like a stick
    const round = made[pixel(x, y)];
    const light = Math.max(...TORCHES.map((t) => smooth(8.5, 1.5, Math.hypot(...t.map((v, i) => v - s[i]))) * (round ? falls(t, s) : 1)));
    const c = round || flank(s) ? bare(s, round ? [1.1, 0.7, 0.6] : [0.5, 0.3, 0.28]) : raw.torches.get(x, y);
    return towards(under, c.map((v, i) => Math.max(v, under[i] * 0.8)), step(light, 8, x, y));
  });

  // ---------------- the gold ----------------
  const HEART = [20, 1.15, 5.7]; // where its light comes from
  const far = (s) => Math.hypot(s[0] - HEART[0], (s[1] - HEART[1]) * 0.6, s[2] - HEART[2]);
  const [SHINE, NEARER] = [[20, 1.9, 5.9], [20, 2.6, 13.2]]; // what falls on the round things: the light of the open chest, and that of a lantern on our side of it
  const warm = line((x, y, s) => thing(s) && !statue(s) && far(s) > 2.2 && (ends(x, y, x < 200 ? 1 : -1, 0) ? 1 : ends(x, y, 0, -1) ? 0.7 : 0)); // the edges that look at it
  const BRIGHT = { stone: 0.16, gilt: 0.42, brass: 0.2 }; // some of it shines more
  const golden = (photo) => whole((x, y, s) => {
    const under = torchlit.get(x, y);
    if (cave(s)) return under;
    if (pane(x, y, s)) return under.map((v) => v * 0.62);
    if (rim(x, y)) return rgb(rim(x, y) > 1 ? '#fff0a6' : '#ffd766');
    if (warm(x, y)) return towards(under, rgb('#ffc053'), warm(x, y) * (0.25 + 0.6 * smooth(10, 3, far(s))));
    const close = step(statue(s) ? 0.6 : smooth(5, 1.5, far(s)) ** 2, 8, x, y);
    let c = photo.get(x, y).map((v, i) => v * (1 + close * [0.2, 0.05, 0][i]));
    const round = made[pixel(x, y)];
    if (round) {
      const light = (BRIGHT[round] ?? 0.1) + falls(SHINE, s) * smooth(10, 0, far(s)) * 0.9 + falls(NEARER, s) * 0.5;
      c = between(STUFF[round], Math.round(light * 9) / 9);
    } else if (flank(s)) c = bare(s, [0.9, 0.58, 0.46]);
    else if (!thing(s)) c = c.map((v, i) => Math.max(v, own(s)[i] * [0.44, 0.31, 0.3][i])); // no wall and no floor is black, with so much light around
    let k = smooth(10, 4.6, far(s));
    if (s[1] < 0.04) k = Math.max(k + (1 - k) * Math.min(1, lum(under) / 160), 0.6 * smooth(40, 20, lum(under))); // on the floor the pools of moonlight go, and the black shadows it had
    return towards(under, c, Math.round(k * 24) / 24);
  });

  // something shines in the closed chest: along its lid, and through the keyhole
  const LEAK = ['#ffe68a', '#ffc53d', '#f0862a', '#a8441e', '#5e2430'].map(rgb);
  for (const on of [night, torchlit]) {
    each(172, 98, 230, 122, (x, y) => on.mix(x, y, rgb('#d8601c'), step(0.45 * smooth(27, 5, Math.abs(x - 200)) * smooth(7, 1, Math.abs(y - 108)), 6, x, y)));
    each(179, 108, 222, 109, (x, y) => on.put(x, y, LEAK[Math.min(4, Math.floor(Math.abs(x - 200) / 5))]));
    each(199, 114, 201, 117, (x, y) => on.put(x, y, LEAK[y - 114]));
  }
  const layers = { night, torches: torchlit, gold: golden(lids.at(-1)) };
  each(274, 100, 298, 118, (x, y) => { // the window behind the bear is walled up: beside his head its glass would look like blue ears
    const c = raw.night.get(x, y);
    if (c[2] > 80 && c[0] < c[2] * 0.45 && !statue(of(x, y))) for (const on of Object.values(layers)) on.put(x, y, on.get(x + 22, y));
  });

  // ---------------- the treasure, coin by coin, in the three lights ----------------
  // a coin in five lights, from the brightest: its light, its gold, its mark, its shade, and what is between the coins
  const SHADES = [
    ['#fff3b4', '#ffd052', '#f0a836', '#b8621a', '#6a3210'],
    ['#ffd766', '#f0a430', '#d4841f', '#964a14', '#5a280f'],
    ['#eca83a', '#c2741f', '#a25c1a', '#743612', '#451d10'],
    ['#b8701f', '#8c4e18', '#744016', '#542511', '#31140f'],
    ['#7c4619', '#5e3115', '#4e2814', '#3a1a12', '#22100f'],
  ].map((row) => row.map(rgb));
  const cold = (c, k = 0.7) => towards(between(MOON, (lum(c) / 255) ** 1.15 * k), c, 0.1); // a golden thing in the moonlight
  const red = (c, k = 1) => c.map((v, i) => v * k * [0.8, 0.66, 0.62][i]); // and in that of the torches
  /** A pixel in the three pictures: its colour by the chest, by the moon, by the torches. */
  const paint = (x, y, gold, moon = cold(gold), torch = moon) => [moon, torch, gold].forEach((c, i) => Object.values(layers)[i].put(x, y, c));
  // the heaps: `line` and `foot` where they begin and end (see hall.heap), `size` of their coins, `behind`: only things farther than that (z in the room) are covered, `side`: of the chest
  const HEAPS = [
    { line: [[-46, 226], [-34, 214], [-24, 202], [-12, 190], [2, 176], [16, 168], [26, 163], [36, 159], [50, 160], [60, 166], [68, 176], [80, 184], [90, 195], [102, 205], [112, 217], [118, 223]], foot: (x) => 230 - ((x - 36) / 82) ** 2 * 7, size: 1, behind: 99, side: 1 },
    { line: [[38, 139], [46, 131], [54, 123], [61, 115], [68, 110], [75, 109], [81, 113], [88, 121], [95, 129], [104, 138]], foot: (x) => 141 - ((x - 71) / 33) ** 2 * 4, size: 0, behind: 5, side: 1 },
    { line: [[296, 139], [303, 131], [311, 126], [318, 119], [326, 115], [334, 118], [342, 126], [351, 131], [360, 139]], foot: (x) => 141 - ((x - 328) / 32) ** 2 * 4, size: 0, behind: 5, side: -1 },
  ];
  for (const { line, foot, size, behind, side } of HEAPS) {
    const lit = (dark, luck, part) => SHADES[clamp(Math.floor((dark + luck * 0.42 - 0.2) * 4.4), 0, 4)]['hgmdk'.indexOf(part)];
    for (const [x, y, part, u, v, luck] of hall.heap(line, foot, size)) {
      if (of(x, y)[2] > behind) continue;
      const c = lit(0.46 - side * u * 0.4 + v * 0.55, luck, part);
      paint(x, y, c, cold(lit(0.45 + side * u * 0.35 + v * 0.7, luck, part), 1), red(c, size ? 0.6 : 1)); // the chest is on one side of it, the windows on the other
    }
  }
  for (const [kind, X, Y, tall] of [['crown', 40, 166], ['cup', 69, 185], ['ruby', 62, 182], ['emerald', 32, 194], ['sapphire', 82, 204], ['ruby', 40, 208], ['stack', 109, 222, 5], ['stack', 117, 226, 3], ['stack', 101, 227, 2]])
    for (const [x, y, c] of hall.jewel(kind, X, Y, tall)) paint(x, y, c, cold(c), red(c, 0.6));
  ['.ll', 'lw.', 'lw.', 'l..'].forEach((row, y) => [...row].forEach((c, x) => c !== '.' && layers.gold.put(301 + x, 189 + y, rgb(c === 'w' ? '#e4ccff' : '#9a62e6')))); // the vase is polished
  const horns = sheet(20, 12, 124, 112);
  hall.horns(horns);
  each(124, 112, 144, 124, (x, y) => { const c = horns.get(x, y); if (horns.seen(x, y)) paint(x, y, c, cold(c), red(c)); });
  // the bear roars, and the bull has an eye and a nostril: in the photograph they have no face
  const FUR = { h: '#ffe88a', g: '#e9a52c', m: '#b8701a', s: '#7a3c0e', d: '#4a2010', k: '#2a1008', w: '#fff6dc', r: '#c8341c' };
  const WARM = { h: 0.6, g: 0.35, m: 0.15 }; // the torches are behind him, on the side of the chest
  const face = (X, Y, rows) => rows.forEach((row, y) => [...row].forEach((part, x) => {
    if (part === '.') return;
    const c = rgb(FUR[part]);
    paint(X + x, Y + y, c, cold(c), towards(cold(c), red(c), WARM[part] ?? 0));
  }));
  if (![[287, 110], [132, 126]].every(([x, y]) => statue(of(x, y)))) throw new Error('the statues are not where their faces are drawn');
  face(280, 99, [
    '..hgg....mms..',
    '.hgddm..gmdds.',
    '.hgdgggggmdds.',
    '..hgggggmmms..',
    '.hggggggmmmss.',
    '.hgkkggmmkkss.',
    'hgggkkgmkkmsss',
    'hggghhkkgmmssd',
    'hgghhkkkkgmssd',
    '.hghkkkkkkmsd.',
    '.hgkwkrrkwksd.',
    '..gkkrrrrkksd.',
    '..mkwkrrkwks..',
    '...mkkkkkksd..',
    '....mmmmssd...',
  ]);
  face(130, 124, ['kkk.....', 'khk.....', '.kk.....', '........', '.......k', '......k.']);
  each(131, 223, 269, 227, (x, y) => x % 2 && paint(x, y, rgb(y < 224 ? '#ffd766' : y < 226 ? '#d4841f' : '#6a3210'))); // the fringe of the carpet

  // under each flame an iron cup and a stick
  const CUP = { night: ['#060512', '#46588e', '#17153a', '#1c2356'], torches: ['#0a0713', '#ff9335', '#4d3d56', '#6a3210'], gold: ['#0a0713', '#ffc06a', '#5a4660', '#8c4e18'] };
  const TORCH = ['kkkkkkk', 'kIiiiik', '.kIiik.', ...Array(5).fill('..kwk..'), '...k...'];
  for (const [light, colours] of Object.entries(CUP)) for (const X of FLAMES) TORCH.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && layers[light].put(X - 3 + x, 101 + y, rgb(colours['kIiw'.indexOf(c)]))));

  // ---------------- the pieces ----------------
  const TOP = 6; // the first row of the picture on the smallest screen
  const GIVE = 0.5; // of the room and what is in it: half of the free rows are above it
  /** A piece: where it is, how much of the free rows is above it, and its pictures, all as large as the first. */
  const piece = (sheets, [x, y, w, h], give, more) => ({
    x: x - 200, y: y - TOP, give, w, h, ...more,
    pictures: sheets.map((on) => {
      const out = sheet(w, h, x, y);
      each(x, y, x + w, y + h, (a, b) => on.seen(a, b) && out.put(a, b, on.get(a, b), on.data[on.at(a, b) + 3]));
      return out.data;
    }),
  });
  const CHEST = [177, 80, 47, 47];
  const HERO = [160, 126, 100, 82];
  for (const [what, sheets, [x, y, w, h]] of [['chest', chests, CHEST], ['hero', heroes, HERO]])
    for (const on of sheets) each(X0, Y0, X0 + W, Y0 + H, (a, b) => { if (on.seen(a, b) && (a < x || b < y || a >= x + w || b >= y + h)) throw new Error(`the ${what} is larger than its piece`); });

  const finish = (on, i) => { hall.worn(on); hall.glow(on, (x, y) => made[pixel(x, y)]); hall.chest(on, chests[i], true); hall.candles(on); return on; };
  hall.worn(layers.night);
  hall.worn(layers.torches);
  finish(layers.gold, chests.length - 1);
  const opening = lids.map((photo, i) => (photo === lids.at(-1) ? layers.gold : finish(golden(photo), i))); // the chest opens
  const chest = piece(opening.map((on, i) => ({ ...on, seen: chests[i].seen })), CHEST, GIVE); // nothing but the chest
  each(CHEST[0], CHEST[1], CHEST[0] + CHEST[2], CHEST[1] + CHEST[3], (x, y) => { // where its lid is only while it opens there is the room behind it
    const i = chests.findIndex((c) => !c.seen(x, y));
    if (i >= 0 && chests.at(-1).seen(x, y)) layers.gold.put(x, y, opening[i].get(x, y));
  });

  // up and down it goes into the dark. Not at its sides: on a wider window painter.js goes on with it as in a mirror
  const left = (y) => smooth(272, 246, y) * smooth(ROOM[1] - 2, ROOM[1] + 16, y);
  for (const on of Object.values(layers)) everywhere((x, y) => on.mix(x, y, NIGHT, step(1 - left(y), 8, x, y)), ROOM[1]);
  // each picture is drawn over the one before: what they share is left out
  for (const [on, under] of [[layers.gold, layers.torches], [layers.torches, layers.night]])
    everywhere((x, y) => { const c = under.get(x, y); if (on.get(x, y).every((v, i) => Math.abs(v - c[i]) < 6)) on.put(x, y, [0, 0, 0], 0); }, ROOM[1]);
  for (const [on, n] of [[layers.night, 56], [layers.torches, 64], [layers.gold, 140]]) kit.reduce(on.data, n, 6);
  // a browser writes more than 4096 equal pixels in a row badly, one by one: a mark every three rows, of the colour that is under it, saves 30 KB
  for (const [on, under] of [[layers.torches, layers.night], [layers.gold, layers.torches]])
    for (let y = ROOM[1]; y < ROOM[1] + ROOM[3]; y += 3) if (!on.seen(ROOM[0], y)) on.put(ROOM[0], y, under.get(ROOM[0], y));
  each(CHEST[0], CHEST[1], CHEST[0] + CHEST[2], CHEST[1] + CHEST[3], (x, y) => chests.every((c) => c.seen(x, y)) && layers.gold.put(x, y, [0, 0, 0], 0)); // always behind the chest

  // the pillar on the left with its arch and the lantern: off, then on. The one on the right is its mirror
  const SIDE = [0, -85, 160, 385];
  const sides = [false, true].map((lit) => {
    const on = sheet(SIDE[2], SIDE[3], SIDE[0], SIDE[1]);
    if (lit) hall.halo(on);
    hall.arch(on, lit);
    kit.lantern(on, 59, 82, lit);
    each(SIDE[0], SIDE[1], SIDE[0] + SIDE[2], -40, (x, y) => { // up there it is lost in the dark, before it ends
      if (!on.seen(x, y)) return;
      on.mix(x, y, NIGHT, step(smooth(16, -2, y - SIDE[1]), 8, x, y));
      if (x > 124 + 34 * (0.5 - grain(x, y))) on.put(x, y, NIGHT, 0);
    });
    return on;
  });

  // the ninja, by day and in the moonlight: there he would be lost, black on black
  const DUSK = [[235, '#ffffff'], [150, '#d0ecff'], [95, '#5c86c0']]; // from this light on, this colour
  /** His shadow comes towards us, always paler. It is only that of his body: with the scarf and the blade it would be a stain. It is in his pictures, so it goes when he goes. */
  const BODY = [0, 0, 0, 0, 12, 14, 15, 16, 16, 16, 16, 16, 15, 14, 14, 15, 17, 18, 19, 19, 19, 19, 19, 18, 17, 15, 12, 8]; // half of it, row by row from his feet: the legs come first
  const shadow = (on, k) => each(150, 180, 260, 180 + BODY.length, (x, y) => {
    const legs = y < 185 && (near(x, 195, 4) || near(x, 206, 4));
    if (legs || Math.abs(x - 200.5) < BODY[y - 180]) on.put(x, y, NIGHT, 255 * k * (1 - 0.6 * step((y - 180) / BODY.length, 3, x, y)));
  });
  const ninja = (dark, moonlit) => heroes.map((his) => {
    const on = sheet(W, H, X0, Y0);
    shadow(on, dark);
    hall.hero(on, his, false);
    if (moonlit) each(HERO[0], HERO[1], HERO[0] + HERO[2], HERO[1] + HERO[3], (x, y) => {
      if (on.data[on.at(x, y) + 3] < 255) return;
      const c = on.get(x, y);
      const shine = DUSK.find(([from]) => lum(c) > from)?.[1];
      const blade = x > 222 && y > 169;
      on.put(x, y, shine ? rgb(blade || shine === '#5c86c0' ? shine : '#90bbe4') : towards(c, MOON[1], 0.45));
    });
    return on;
  });

  const [NAME, V, START] = [[100, 10, 200, 78], [183, 82, 36, 32], [150, 182, 100, 16]];
  const name = sheet(NAME[2], NAME[3], NAME[0], NAME[1]);
  kit.writeName(name);
  await kit.writeTop(name);
  const v = sheet(V[2], V[3], V[0], V[1]);
  kit.drawV(v, 186, 84);
  const text = async (words) => { const on = sheet(START[2], START[3], START[0], START[1]); await kit.write(on, words, 156, 187, '#6a4a3c', SILVER); return on; };
  const flames = kit.flames();
  return {
    core: 196,
    room: piece([layers.night, layers.torches, layers.gold], ROOM, GIVE, {
      glints: [[-152, 147], [-136, 171], [-126, 173], [-86, 210], [-165, 184], [-94, 113], [-62, 110], [77, 104], [-30, 143], [35, 136], [139, 118], [102, 184]],
      cold: [[-13, 88], [-152, 147], [-61, 109], [139, 161], [153, 125], [-161, 165]], // in the moonlight
      embers: [0, 92, 34],
    }),
    torch: { x: 0, y: 0, give: GIVE, w: flames[0].W, h: flames[0].H, pictures: flames.map((f) => f.data), at: FLAMES.map((x) => [x - 200 - 4, 90 - TOP]) },
    chest,
    v: piece([v], V, GIVE, { edge: 113 - TOP }),
    side: { ...piece(sides, SIDE, GIVE), x: 0 },
    hero: piece(ninja(0.4), HERO, GIVE, { eyes: [212 - 200, 144 - TOP], glints: [[51, 177 - TOP]] }),
    dusk: piece(ninja(0.3, true), HERO, GIVE),
    name: piece([name], NAME, 0.2, { glints: [[-89, 30 - TOP], [88, 57 - TOP]] }),
    silver: piece([kit.silver(name)], NAME, 0.2),
    start: piece([await text('PRESS START'), await text('PREMI START')], START, 0.61), // lower than the hero: there is more air between his feet and the words
  };
};
