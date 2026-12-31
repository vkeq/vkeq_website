// The title screen on wide screens (PC, tablets and phones sideways): the banner, with more of the room around it. It runs in the page of the game, after kit.js.
// Coordinates are those of the banner, 400 x 210 pixels with the middle at x = 200. The room is photographed in three lights, then the light is painted again
// over the photographs, pixel by pixel: shapes() in kit.js knows where each of them is in the room.
window.draw = async () => {
  const { rgb, smooth, each, step, sheet, hall, clamp, NIGHT, SILVER } = kit;
  const [X0, Y0, W, H] = [-120, -75, 640, 360]; // as many rows over the middle of the banner as under it: the light of the game needs a straight camera
  const { d, all, near, inside, box, lid, statues, lamps, own: follow, gold, glows, picture, alone, shapes, strike, wind, his, rooms, reshape, find } = kit.treasury(W, H);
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
  const TURNS = [-0.5, -1.1, -1.6, -2]; // of the lid, while it opens
  const lids = TURNS.map((turn) => ((lid.rotation.x = turn), shoot([0.6, 0.3, 0.35], [1.8, 0.7, 0.9], 5, 50)));
  const chests = TURNS.map((turn) => ((lid.rotation.x = turn), sheet(W, H, X0, Y0, alone(box, 10, [500, 2500]))));
  player.root.visible = true;
  const heroes = [0, 1, 2, 3, 4, 5].map((i) => (wind(i / 6), sheet(W, H, X0, Y0 + 2, alone(his, 0, [900, 2700]))));

  // ---------------- what the photographs are made of ----------------
  /** Of a pixel: where it is in the room, which way it faces, its own colour. */
  const of = (x, y) => { const i = ((y - Y0) * W + x - X0) * 9; return shape.subarray(i, i + 9); };
  const facing = (s) => s.subarray(3, 6);
  const own = (s) => [s[6], s[7], s[8]].map((v) => 255 * v ** 0.45); // as a screen shows it
  const flank = (s) => s[1] > 0.04 && s[2] > 1 && Math.abs(s[0] - 20) > 7.3; // the walls at our sides
  const bare = (s, light) => own(s).map((v, i) => v * light[i]); // for them: in the photographs there is the light of lamps that we do not see
  const cave = (s) => !s[2] || s[2] < 1; // behind the room, or nothing at all
  const thing = (s) => s[1] > 0.05 && s[2] > 3 && Math.abs(s[0] - 20) < 7; // not the floor, nor a wall
  /** Does it end here on that side, with something else far behind? */
  const ends = (x, y, a, b) => { const o = of(x + a, y + b); return cave(o) || of(x, y)[2] - o[2] > 0.3; };

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const towards = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  /** A colour of a ramp, 0 to 1. */
  const between = (ramp, v) => { const k = clamp(v, 0, 0.999) * (ramp.length - 1); return towards(ramp[Math.floor(k)], ramp[Math.floor(k) + 1], k % 1); };

  const ROOM = [-100, -60, 600, 332]; // what we keep of the photographs: first column, first row, how wide, how tall
  const everywhere = (f) => each(ROOM[0], ROOM[1], ROOM[0] + ROOM[2], ROOM[1] + ROOM[3], f);
  const whole = (paint) => { const on = sheet(W, H, X0, Y0); everywhere((x, y) => on.put(x, y, paint(x, y, of(x, y)))); return on; };

  // no coin between his feet, nor under the words: there is carpet, as a little on the right
  const swept = (f) => { for (const [X, Y] of [[189, 173], [184, 191]]) each(X, Y, X + 14, Y + 8, f); };
  swept((x, y) => of(x, y).set(of(x + 17, y)));
  each(372, 118, 474, 156, (x, y) => { const [r, g, b] = own(of(x, y)); if (flank(of(x, y)) && (r - b > 60 || g - r > 40 || b < 30)) of(x, y).set(of(x - 1, y)); }); // nor a twig and leaves on the wall on the right
  for (const on of [raw.night, raw.torches, ...lids]) {
    swept((x, y) => on.put(x, y, on.get(x + 17, y)));
    hall.flat(on, 20, 2);
    hall.calm(on, [[372, 474, 118, 156]], 1); // and petals
  }

  // ---------------- moonlight ----------------
  /** The way we look through a pixel. */
  const [FAR, TILT] = [105 / Math.tan(Math.PI / 9), Math.atan((EYE[1] - AIM[1]) / (EYE[2] - AIM[2]))];
  const look = (x, y) => { const [a, b] = [(x + 0.5 - 200) / FAR, (104.5 - y) / FAR]; return [a, b * Math.cos(TILT) - Math.sin(TILT), -Math.cos(TILT) - b * Math.sin(TILT)]; };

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
  const night = whole((x, y, s) => {
    const c = raw.night.get(x, y);
    const [haze, spot] = vault(x, y, s);
    if (cave(s)) return towards(towards(c, NIGHT, 0.46), rgb('#8fb4ea'), step(haze * 0.42, 9, x, y));
    const side = x < 200 ? -1 : 1; // the nearest windows are there
    const sky = pane(x, y, s);
    if (sky) return MOON[sky > 1 ? 1 : y < 92 + Math.abs(x - 200) * 0.12 ? 7 : 6];
    if (s[2] < 3 && s[1] > 0.6 && near(Math.abs(x - 200), 88, 13) && c[2] > 80 && c[0] < c[2] * 0.45) return MOON[s[1] > 1.25 ? 7 : 6]; // the windows of the wall in front of us
    const pale = lum(own(s)) / 255;
    let v = (lum(c) / 255) ** 0.8;
    if (s[1] > 0.05 && !thing(s)) v = clamp(v, 0.07 + pale * 0.3, 0.34); // walls: some stones, and no sparkling
    v += step(spot * 0.62, 8, x, y) * (0.45 + pale * 0.6);
    let fog = haze * 0.45;
    for (const w of WINDOWS) {
      const hit = through(w, s, 0.03);
      if (hit) v += step(hit * 0.95 * clamp(-dot(facing(s), w[2]) / 2, 0, 1), 8, x, y);
      fog += air(w, [s[0], s[1], s[2]]) * 0.8;
    }
    if (thing(s)) {
      const faint = Math.max(0, dot(facing(s), [side * 0.55, 0.6, 0.58])) * (0.6 + pale * 0.6);
      v = Math.max(v, 0.1 + step(faint * 0.42, 9, x, y), ends(x, y, 0, -1) ? 0.8 : ends(x, y, side, 0) ? 0.55 : 0); // silver edges
    } else if (cave(of(x, y - 1))) v = Math.max(v, 0.36);
    v += step(clamp(fog, 0, 1) * 0.6, 14, x, y);
    return towards(between(MOON, Math.min(v, 0.88)), spot ? own(s).map((k) => k * v) : c, spot ? 0.14 : 0.2);
  });

  // ---------------- the torches ----------------
  // the statues are gold: they shine along the edges that look at the light, in the middle of the room
  const statue = (s) => s[1] > 0.5 && near(s[2], 7.6, 0.7) && near(Math.abs(s[0] - 20), 2.65, 0.95);
  const rim = (x, y) => (!statue(of(x, y - 1)) ? 1 : !statue(of(x + Math.sign(200 - x), y)) ? 2 : 0);
  const TORCHES = [[17.08, 2.07, 2.6], [22.92, 2.07, 2.6]];
  const torchlit = whole((x, y, s) => {
    const under = night.get(x, y);
    if (cave(s) || pane(x, y, s)) return under;
    if (statue(s) && rim(x, y)) return rgb(rim(x, y) > 1 ? '#f0a050' : '#c07a38');
    const light = Math.max(...TORCHES.map((t) => smooth(8.5, 1.5, Math.hypot(...t.map((v, i) => v - s[i])))));
    const c = flank(s) ? bare(s, [0.5, 0.3, 0.28]) : raw.torches.get(x, y);
    return towards(under, c.map((v, i) => Math.max(v, under[i] * 0.8)), step(light, 8, x, y));
  });

  // ---------------- the gold ----------------
  const HEART = [20, 1.15, 5.7]; // where its light comes from
  const altar = (s) => s[1] > 0.02 && s[1] < 0.54 && Math.hypot(s[0] - 20, s[2] - 5.7) < 2.4;
  const TOPS = ['#4c1a18', '#96421a', '#c46c1c', '#dc8f24', '#eeb034', '#f8d060'].map(rgb); // glow() makes them brighter
  const FRONTS = ['#260e1c', '#4a1c20', '#70301f', '#9c461c', '#c8661c', '#ec922c'].map(rgb);
  const golden = (photo) => whole((x, y, s) => {
    const under = torchlit.get(x, y);
    if (cave(s)) return under;
    if (pane(x, y, s)) return under.map((v) => v * 0.62);
    if (statue(s) && rim(x, y)) return rgb(rim(x, y) > 1 ? '#fff0a6' : '#ffd766');
    const far = Math.hypot(s[0] - HEART[0], (s[1] - HEART[1]) * 0.6, s[2] - HEART[2]);
    if (thing(s) && far > 2.2) { // the edges that look at it
      const edge = ends(x, y, x < 200 ? 1 : -1, 0) ? 1 : ends(x, y, 0, -1) ? 0.7 : 0;
      if (edge) return towards(under, rgb('#ffc053'), edge * (0.25 + 0.6 * smooth(10, 3, far)));
    }
    const close = step(statue(s) ? 0.6 : smooth(5, 1.5, far) ** 2, 8, x, y);
    let c = photo.get(x, y).map((v, i) => v * (1 + close * [0.2, 0.05, 0][i]));
    if (altar(s)) c = between(s[4] > 0.6 ? TOPS : FRONTS, step(lum(c) / 262, 10, x, y));
    else if (flank(s)) c = bare(s, [0.9, 0.58, 0.46]);
    else if (s[1] > 0.04 && !thing(s)) c = c.map((v, i) => Math.max(v, own(s)[i] * [0.44, 0.31, 0.3][i])); // no wall is black, with so much light around
    let k = smooth(10, 4.6, far);
    if (s[1] < 0.04) k += (1 - k) * Math.min(1, lum(under) / 160); // the pools of moonlight on the floor go, near so much gold
    return towards(under, c, step(k, 10, x, y));
  });

  // something shines in the closed chest: along its lid, and through the keyhole
  const LEAK = ['#ffe68a', '#ffc53d', '#f0862a', '#a8441e', '#5e2430'].map(rgb);
  for (const on of [night, torchlit]) {
    each(172, 98, 230, 122, (x, y) => on.mix(x, y, rgb('#d8601c'), step(0.45 * smooth(27, 5, Math.abs(x - 200)) * smooth(7, 1, Math.abs(y - 108)), 6, x, y)));
    each(179, 108, 222, 109, (x, y) => on.put(x, y, LEAK[Math.min(4, Math.floor(Math.abs(x - 200) / 5))]));
    each(199, 114, 201, 117, (x, y) => on.put(x, y, LEAK[y - 114]));
  }
  const layers = { night, torches: torchlit, gold: golden(lids.at(-1)) };

  // ---------------- the treasure, coin by coin, in the three lights ----------------
  // a coin in five lights, from the brightest: its light, its gold, its mark, its shade, and what is between the coins
  const SHADES = [
    ['#fff3b4', '#ffd052', '#f0a836', '#b8621a', '#6a3210'],
    ['#ffd766', '#f0a430', '#d4841f', '#964a14', '#5a280f'],
    ['#eca83a', '#c2741f', '#a25c1a', '#743612', '#451d10'],
    ['#b8701f', '#8c4e18', '#744016', '#542511', '#31140f'],
    ['#7c4619', '#5e3115', '#4e2814', '#3a1a12', '#22100f'],
  ].map((row) => row.map(rgb));
  const cold = (c, k) => towards(between(MOON, (lum(c) / 255) ** 1.15 * k), c, 0.1);
  /** A golden pixel in the three pictures. `warm`: its colour by the chest, `moonlit`: the one that the moon turns blue, `torch`: do the torches reach it? */
  const paint = (x, y, warm, moonlit = warm, torch = false, k = 0.7) => {
    layers.night.put(x, y, cold(moonlit, k));
    layers.torches.put(x, y, torch ? warm.map((v, i) => v * [0.8, 0.66, 0.62][i]) : cold(moonlit, k));
    layers.gold.put(x, y, warm);
  };
  // the heaps: `line` and `foot` where they begin and end (see hall.heap), `size` of their coins, `behind`: only things farther than that (z in the room) are covered, `side`: of the chest
  const HEAPS = [
    { line: [[-62, 226], [-50, 214], [-40, 202], [-28, 190], [-14, 176], [0, 168], [10, 163], [20, 159], [34, 160], [44, 166], [52, 176], [64, 184], [74, 195], [86, 205], [96, 217], [102, 223]], foot: (x) => 230 - ((x - 20) / 82) ** 2 * 7, size: 1, behind: 99, side: 1 },
    { line: [[38, 139], [46, 131], [54, 123], [61, 115], [68, 110], [75, 109], [81, 113], [88, 121], [95, 129], [104, 138]], foot: (x) => 141 - ((x - 71) / 33) ** 2 * 4, size: 0, behind: 5, side: 1 },
    { line: [[296, 139], [303, 131], [311, 126], [318, 119], [326, 115], [334, 118], [342, 126], [351, 131], [360, 139]], foot: (x) => 141 - ((x - 328) / 32) ** 2 * 4, size: 0, behind: 5, side: -1 },
  ];
  for (const { line, foot, size, behind, side } of HEAPS) {
    const lit = (dark, luck, part) => SHADES[clamp(Math.floor((dark + luck * 0.42 - 0.2) * 4.4), 0, 4)]['hgmdk'.indexOf(part)];
    for (const [x, y, part, u, v, luck] of hall.heap(line, foot, size)) {
      if (of(x, y)[2] > behind) continue;
      paint(x, y, lit(0.46 - side * u * 0.4 + v * 0.55, luck, part), lit(0.45 + side * u * 0.35 + v * 0.7, luck, part), !size, 1); // the chest is on one side of it, the windows on the other
    }
  }
  for (const [kind, X, Y, tall] of [['crown', 18, 166], ['cup', 53, 185], ['ruby', 38, 182], ['emerald', 16, 194], ['sapphire', 66, 204], ['ruby', 24, 208], ['stack', 97, 222, 5], ['stack', 105, 226, 3], ['stack', 89, 227, 2]])
    for (const pixel of hall.jewel(kind, X, Y, tall)) paint(...pixel);
  const horns = sheet(20, 12, 124, 112);
  hall.horns(horns);
  each(124, 112, 144, 124, (x, y) => horns.seen(x, y) && paint(x, y, horns.get(x, y), horns.get(x, y), true));
  // the bear roars, and the bull has an eye and a nostril: in the photograph they have no face
  const FUR = { h: '#fff0a6', w: '#ffe07a', g: '#f7bd34', m: '#cf8a1e', s: '#87460f', k: '#2a1008' };
  const face = (X, Y, rows) => rows.forEach((row, y) => [...row].forEach((c, x) => FUR[c] && paint(X + x, Y + y, rgb(FUR[c]), rgb(FUR[c]), c === 'h', 0.52)));
  if (![[287, 110], [132, 126]].every(([x, y]) => statue(of(x, y)))) throw new Error('the statues are not where their faces are drawn');
  face(282, 102, ['.hg.....mm.', 'hgsggggmssm', 'hgggggmmmms', 'hkkggkkmmss', 'hgkkgkgmmss', 'hggwwwgmmss', 'hwwkkwwmsss', 'hwkkkkwmsss', 'hwwkkwwmss.', '.hkwwkmsss.', '..mmmsss...']);
  face(130, 124, ['kkk.....', 'khk.....', '.kk.....', '........', '.......k', '......k.']);
  each(131, 223, 269, 227, (x, y) => (x + 4) % 7 < 4 && paint(x, y, rgb(y < 224 ? '#ffd766' : y < 226 ? '#d4841f' : '#6a3210'))); // the fringe of the carpet

  // the shadow of the hero comes towards us, and it is dark under the words
  const FOOT = 181;
  each(120, FOOT, 280, 212, (x, y) => {
    const up = (y - FOOT) / 0.62;
    if (!heroes[0].seen(Math.round(202 + (x - 202) / (1 + (y - FOOT) * 0.012)), Math.round(FOOT - up))) return;
    for (const on of Object.values(layers)) on.mix(x, y, NIGHT, step(0.66 - up * 0.006, 6, x, y));
  });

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
  const HERO = [160, 126, 100, 62];
  for (const [what, sheets, [x, y, w, h]] of [['chest', chests, CHEST], ['hero', heroes, HERO]])
    for (const on of sheets) each(X0, Y0, X0 + W, Y0 + H, (a, b) => { if (on.seen(a, b) && (a < x || b < y || a >= x + w || b >= y + h)) throw new Error(`the ${what} is larger than its piece`); });

  const finish = (on, i) => { hall.worn(on); hall.glow(on); hall.chest(on, chests[i], true); hall.candles(on); return on; };
  hall.worn(layers.night);
  hall.worn(layers.torches);
  finish(layers.gold, 3);
  const chest = piece(lids.map((photo, i) => (i < 3 ? finish(golden(photo), i) : layers.gold)), CHEST, GIVE);

  // near its ends the room goes into the dark: on very wide screens there is nothing beyond them
  const left = (x, y) => smooth(-100, -62, x) * smooth(499, 462, x) * smooth(272, 246, y);
  for (const on of Object.values(layers)) everywhere((x, y) => on.mix(x, y, NIGHT, step(1 - left(x, y), 8, x, y)));
  // each picture is drawn over the one before: what they share is left out
  for (const [on, under] of [[layers.gold, layers.torches], [layers.torches, layers.night]])
    everywhere((x, y) => { const c = under.get(x, y); if (on.get(x, y).every((v, i) => Math.abs(v - c[i]) < 6)) on.put(x, y, [0, 0, 0], 0); });
  for (const [on, n] of [[layers.night, 56], [layers.torches, 64], [layers.gold, 140]]) kit.reduce(on.data, n, 6);
  // a browser writes more than 4096 equal pixels in a row badly, one by one: a mark every three rows, dark on dark, saves 30 KB
  for (const on of [layers.torches, layers.gold]) for (let y = ROOM[1]; y < ROOM[1] + ROOM[3]; y += 3) on.put(ROOM[0], y, NIGHT);
  for (const [x, y, r] of [[187, 94, 3], [26, 153, 2], [139, 115, 1], [387, 183, 2], [353, 131, 1], [23, 171, 1]]) kit.star(layers.night, x, y, r, '#90bbe4'); // cold glints: the first light covers them
  each(CHEST[0], CHEST[1], CHEST[0] + CHEST[2], CHEST[1] + CHEST[3], (x, y) => layers.gold.put(x, y, [0, 0, 0], 0)); // the chest has pictures of its own

  // the pillar on the left with its arch and the lantern: off, then on. The one on the right is its mirror
  const SIDE = [0, -60, 160, 360];
  const sides = [false, true].map((lit) => {
    const on = sheet(SIDE[2], SIDE[3], SIDE[0], SIDE[1]);
    if (lit) hall.halo(on);
    hall.arch(on, lit);
    kit.lantern(on, 59, 82, lit);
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
      glints: [[-174, 147], [-160, 171], [-142, 173], [-98, 210], [-181, 184], [-94, 113], [-62, 110], [77, 101], [-30, 143], [35, 143], [139, 118], [187, 176]],
      embers: [0, 92, 34],
    }),
    torch: { x: 0, y: 0, give: GIVE, w: flames[0].W, h: flames[0].H, pictures: flames.map((f) => f.data), at: [[138 - 200 - 4, 90 - TOP], [262 - 200 - 5, 90 - TOP]] },
    chest,
    v: piece([v], V, GIVE, { edge: 113 - TOP }),
    side: { ...piece(sides, SIDE, GIVE), x: 0 },
    hero: piece(heroes.map((his) => { const on = sheet(W, H, X0, Y0); hall.hero(on, his, false); return on; }), HERO, GIVE, { eyes: [221 - 200, 145 - TOP], glints: [[51, 177 - TOP]] }),
    name: piece([name], NAME, 0.2, { glints: [[-89, 30 - TOP], [88, 57 - TOP]] }),
    start: piece([await text('PRESS START'), await text('PREMI START')], START, 0.61), // lower than the hero: there is more air between his feet and the words
  };
};
