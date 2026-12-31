// The title screen on wide screens: the banner, with more of the room around it. It runs in the page of the game, after kit.js.
// Coordinates are those of the banner, 400 x 210 pixels with the middle at x = 200.
window.draw = async () => {
  const { rgb, smooth, each, step, sheet, hall, luck, NIGHT, SILVER } = kit;
  const [X0, Y0, W, H] = [-120, -60, 640, 350];
  const { d, near, box, lid, lamps, own, gold, glows, picture, alone, strike, wind, his, rooms } = kit.treasury(W, H);
  const { scene, engine, player, camera, cut } = d;

  // ---- the camera of the banner, that sees more
  strike(20, 9.45, 0);
  camera.position.set(20, 2.2, 16.2);
  camera.fov = 40;
  camera.aspect = 400 / 210;
  camera.setViewOffset(400, 210, X0, Y0, W, H);
  camera.updateProjectionMatrix();
  camera.lookAt(20, 1.51, 5);
  cut.update(0.1, d.pos, camera.position, true);
  const { drops, time } = rooms[0].material.uniforms;
  for (const wall of cut.sides) if (wall.axis === 'z' && wall.at > 11 && wall.at < 17) for (const slot of [wall.slot, wall.over]) if (slot != null) drops.value[slot] = 9;
  time.value = 14.2;

  // ---- the same room in three lights
  const { moon, above, below } = engine.look.light;
  const day = [moon, above, below].map((l) => l.value.clone());
  const halos = glows.halosDrawn;
  gold.position.set(20, 2.4, 5.9);
  own.position.set(20, 2.6, 11.15);
  glows.flamesDrawn.visible = false;
  const shoot = (sky, torches, lantern, golden) => {
    [moon, above, below].forEach((l, i) => l.value.copy(day[i]).multiplyScalar(sky[i]));
    for (const l of lamps) l.intensity = l.position.z < 12 && near(l.position.x, 20, 8) ? torches : 0;
    halos.visible = torches > 0;
    engine.settle(scene, () => true);
    return sheet(W, H, X0, Y0, picture(lantern, golden));
  };
  const lights = { night: [[0.62, 0.34, 0.4], 0, 0, 0], torches: [[0.6, 0.3, 0.35], 1.8, 3, 0], gold: [[0.6, 0.3, 0.35], 1.8, 5, 46] };
  player.root.visible = false;
  lid.rotation.x = 0;
  const raw = { night: shoot(...lights.night), torches: shoot(...lights.torches) };
  const lids = [-0.5, -1.1, -1.6, -2].map((turn) => ((lid.rotation.x = turn), shoot(...lights.gold)));
  const chests = [-0.5, -1.1, -1.6, -2].map((turn) => ((lid.rotation.x = turn), sheet(W, H, X0, Y0, alone(box, 10, [500, 2500]))));
  raw.gold = lids.at(-1);
  player.root.visible = true;
  const heroes = [0, 1, 2, 3, 4, 5].map((i) => (wind(i / 6), sheet(W, H, X0, Y0 + 2, alone(his, 0, [900, 2700]))));

  // ---- what is painted over all three
  const top = (x) => 176 + 46 * Math.abs((x - 30) / 66) ** 1.7 - Math.sin(x / 6) - Math.sin(x / 2.3) * 0.6; // the heap in front
  function base(raw, dark) {
    const on = sheet(W, H, X0, Y0, raw.data.slice());
    hall.dust(on, raw, Y0 + H - 1);
    each(X0, Y0, X0 + W, Y0 + H, (x, y) => {
      const side = Math.abs(x - 199.5);
      const k = Math.max(
        dark * smooth(150, 330, side + Math.max(0, y - 150) * 0.35),
        y < 91 ? 0.3 + 0.3 * smooth(70, -10, y) : 0.4 * smooth(90, 150, side) * smooth(152, 122, y),
        smooth(300, 320, side), // the picture ends: nothing to see there
        smooth(-20, -60, y),
        y > 210 ? 0.5 + 0.5 * smooth(214, 270, y) : 0,
      );
      on.mix(x, y, NIGHT, step(k, 6, x, y));
    });
    each(137, 100, 264, 126, (x, y) => { // the V on the two shields is not the one to look at
      const c = on.get(x, y);
      if ((x < 153 || x > 247) && Math.min(...c) > 95) on.put(x, y, c.map((v) => v * 0.68));
    });
    return on;
  }
  const layers = { night: base(raw.night, 0.7), torches: base(raw.torches, 0.55), gold: base(raw.gold, 0.5) };
  for (const on of Object.values(layers)) hall.worn(on), hall.horns(on);
  hall.glow(layers.gold);
  hall.candles(layers.gold);
  hall.chest(layers.gold, chests.at(-1));

  // ---- the shadow of the hero comes towards us
  const FOOT = 180;
  for (const [name, on] of Object.entries(layers)) {
    each(196, 175, 202, 179, (x, y) => on.get(x, y)[1] > 30 && on.put(x, y, on.get(x + 12, y)));
    each(120, FOOT, 248, 212, (x, y) => {
      const up = (y - FOOT) / 0.62;
      if (heroes[0].seen(Math.round(202 + (x - 202) / (1 + (y - FOOT) * 0.012)), Math.round(FOOT - up))) on.mix(x, y, NIGHT, step((name === 'gold' ? 0.62 : 0.4) - up * 0.006, 6, x, y));
    });
  }

  // ---- the pieces. A piece: where it is, how much of the free rows is above it, and its pictures, all as large as the first
  const TOP = 6; // the first row of the picture on the smallest screen
  const piece = (sheets, x, y, w, h, give, more) => ({
    x: x - 200, y: y - TOP, give, w, h, ...more,
    pictures: sheets.map((on) => {
      const out = sheet(w, h, x, y);
      each(x, y, x + w, y + h, (a, b) => on.seen(a, b) && out.put(a, b, on.get(a, b), on.data[on.at(a, b) + 3]));
      return out.data;
    }),
  });
  const ROOM = 0.5;

  // the chest opens: four pictures of the place around it
  const opening = lids.map((raw, i) => {
    if (i === 3) return layers.gold;
    const on = base(raw, 0.5);
    hall.worn(on), hall.glow(on), hall.candles(on), hall.chest(on, chests[i]);
    return on;
  });
  const CHEST = [170, 74, 62, 62];
  const chest = piece(opening, ...CHEST, ROOM);
  each(CHEST[0], CHEST[1], CHEST[0] + CHEST[2], CHEST[1] + CHEST[3], (x, y) => layers.gold.put(x, y, [0, 0, 0], 0));

  // the pillar on the left, with its lantern: off, then on. The one on the right is its mirror
  const sides = [false, true].map((lit) => {
    const on = sheet(128, H, 0, Y0);
    if (lit) each(0, 90, 128, 205, (x, y) => {
      const k = step(smooth(1, 0.12, Math.hypot(x - 59, y - 145) / 48), 5, x, y);
      if (k) on.put(x, y, rgb('#ff8a34'), k * 118);
    });
    hall.pillar(on, false, lit);
    kit.lantern(on, 59, 82, lit);
    return on;
  });

  const flames = kit.flames();
  const eye = [221, 145];
  const text = async (words) => { const on = sheet(100, 16, 150, 182); await kit.write(on, words, 156, 187, '#6a4a3c', SILVER); return on; };
  const name = sheet(200, 78, 100, 10);
  kit.writeName(name);
  await kit.writeTop(name);
  const v = sheet(36, 32, 183, 82);
  kit.drawV(v, 186, 84);
  return {
    core: 196,
    room: piece([layers.night, layers.torches, layers.gold], X0, Y0, W, H, ROOM, {
      glints: [[-154, 176], [-172, 190], [-133, 196], [-77, 118], [47, 116], [-50, 128], [-30, 143], [35, 143], [96, 122], [120, 170]],
      embers: [0, 92, 34],
    }),
    torch: { x: 0, y: 0, give: ROOM, w: flames[0].W, h: flames[0].H, pictures: flames.map((f) => f.data), at: [[138 - 200 - 4, 90 - TOP], [262 - 200 - 5, 90 - TOP]] },
    chest,
    v: piece([v], 183, 82, 36, 32, ROOM, { edge: 113 - TOP }),
    side: { ...piece(sides, 0, Y0, 128, H, ROOM), x: 0 },
    hero: piece(heroes.map((cut) => { const on = sheet(W, H, X0, Y0); hall.hero(on, cut); return on; }), 160, 126, 100, 62, ROOM, { eyes: [eye[0] - 200, eye[1] - TOP], glints: [[51, 177 - TOP]] }),
    name: piece([name], 100, 10, 200, 78, 0.2, { glints: [[-89, 30 - TOP], [88, 57 - TOP]] }),
    start: piece([await text('PRESS START'), await text('PREMI START')], 150, 182, 100, 16, ROOM),
  };
};
