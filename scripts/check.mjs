// npm run check : what the browser may remember, the two languages of the legal texts, the camera and what it hides,
// the title screen, the hero and the katana, the creatures, the secret garden, the verses, the panels, the sounds, the tape on the PC, the torches (no browser needed)
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CatmullRomCurve3, Color, Group, Matrix4, PerspectiveCamera, PointLight, Scene, Vector3 } from 'three';
import { AIR, ECHO, EVENTS, NOW_AND_THEN, PACKS, PLACES, SECRET, heard, pick, sfx, takesOf } from '../src/audio.js';
import { LEGAL, PAGES } from '../src/legal.js';
import { createStore } from '../src/store.js';
import { SIDE, createCloth } from '../src/cloth.js';
import { breakFacts, createBreakables } from '../src/breakables.js';
import { BEST, PITCH, TITLE, createRide, enter, glide, heading, place, snap, turn } from '../src/camera.js';
import { falling, wayDown } from '../src/bamboo.js';
import { moveBat, moveMouse, moveSlime, newBat, newMouse, newSlime } from '../src/creatures.js';
import { CAVE, TALL_FROM, cave, ground, outside } from '../src/cave.js';
import { castFloor, covers, createCutaway, stands, wallSides } from '../src/cutaway.js';
import { byFirm, columns, ends } from '../src/figures.js';
import { BLADES, BLOWS, createWork, heat, ready } from '../src/forging.js';
import { nextGoal } from '../src/hoard.js';
import { clearOf, createHints } from '../src/hud.js';
import { STAMPS } from '../src/icons.js';
import { createFlick, forThumb } from '../src/joystick.js';
import { KitBatch, block, madeOf, unpackKit } from '../src/kit.js';
import { CORRIDORS, H, ROOMS, SPAWN, W, buildGrid, findPath, sees } from '../src/map.js';
import { BACK, BOX, GROWS, createMeadow, sow } from '../src/meadow.js';
import { STEPS } from '../src/marks.js';
import { LOOKS, boxesOf, createPlayer } from '../src/player.js';
import { QUESTS, among, createQuests, listed } from '../src/quests/index.js';
import { LEVEL, createTrial, pixelSize, solid, time } from '../src/render.js';
import { LONG, broken } from '../src/sea.js';
import * as SKINS from '../src/skins.js';
import { createSky } from '../src/sky.js';
import { tube } from '../src/shapes.js';
import { createStir } from '../src/stir.js';
import { hangs } from '../src/sway.js';
import { MOST, ROLL, arriving, createPosture, createWalk, turnTo } from '../src/walk.js';
import { REACH, aim, createShake, reaches } from '../src/stroke.js';
import { END, KINDS, ROWS, STOP, WORDS, createScene, replay, signOf, tell } from '../src/tape.js';
import { rng } from '../src/textures.js';
import { createPainter, fit, rowOf } from '../src/title/painter.js';
import { createTorches, torchFacts } from '../src/torches.js';
import { VERSES, createDeck } from '../src/verses.js';
import { WICKS, buildWorld } from '../src/world.js';

globalThis.location ??= { search: '' }; // the texts ask the page for its language
globalThis.document ??= { documentElement: {} };
const { STRINGS } = await import('../src/i18n.js');

// nothing is saved without a yes, except the answer
const box = (saved = {}) => ({ saved, getItem: (k) => saved[k] ?? null, setItem: (k, v) => (saved[k] = v), removeItem: (k) => delete saved[k] });
const b = box();
let store = createStore(() => b);
assert.equal(store.answer(), null);
store.set('vkeq-lang', 'it');
assert.equal(store.get('vkeq-lang'), 'it', 'remembered for this visit');
assert.deepEqual(b.saved, {}, 'nothing before the answer');
store.choose(true);
assert.deepEqual(b.saved, { 'vkeq-cookies': 'yes', 'vkeq-lang': 'it' });
store.set('vkeq-audio', '{}');
store = createStore(() => b); // the next visit
assert.deepEqual([store.answer(), store.get('vkeq-lang'), store.get('vkeq-audio')], ['yes', 'it', '{}']);
store.choose(false);
store.set('vkeq-lang', 'en');
assert.deepEqual(b.saved, { 'vkeq-cookies': 'no' }, 'a no cancels what was saved');
assert.equal(createStore(() => box({ 'vkeq-lang': 'it' })).get('vkeq-lang'), null, 'what an older version saved is not read without a yes');
const closed = createStore(() => {
  throw new Error('blocked');
});
closed.choose(true);
closed.set('vkeq-lang', 'it');
assert.equal(closed.get('vkeq-lang'), 'it', 'a browser that refuses does not break the game');

// both languages say the same things: same sections, same links, same number of paragraphs
const count = (text, tag) => text.split(`<${tag}`).length;
const linksIn = (text) => [...text.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
for (const page of PAGES) {
  const [en, it] = [LEGAL.en[page], LEGAL.it[page]];
  assert.ok(LEGAL.en.names[page] && LEGAL.it.names[page] && en && it, page);
  for (const tag of ['p', 'h3', 'li', 'b>', 'button']) assert.equal(count(en, tag), count(it, tag), `${page}: <${tag}`);
  assert.deepEqual(linksIn(en), linksIn(it), page);
  for (const url of linksIn(en)) assert.ok(/^(https:\/\/|mailto:)/.test(url) || PAGES.includes(url.slice(1)), url);
}

// the admin page can change the mailbox and the profiles: the legal texts must follow
const content = JSON.parse(readFileSync(new URL('../src/content.json', import.meta.url)));
const links = linksIn(PAGES.map((page) => LEGAL.en[page]).join(''));
assert.ok(links.includes(`mailto:${content.contactEmail}`), `legal.js does not have the mailbox of content.json: ${content.contactEmail}`);
for (const icon of ['discord', 'tiktok']) {
  const url = content.socials.find((s) => s.icon === icon)?.url;
  assert.ok(links.includes(url), `legal.js does not have the ${icon} link of content.json: ${url}`);
}

// the camera: up is where it looks, the limits hold, it glides to a stop
const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-6, `${text}: ${a} is not ${b}`);
near(heading(0, -1, 0).z, -1, 'up is north');
near(heading(0, -1, Math.PI / 2).x, -1, 'from the east, up is west');
near(heading(1, 0, Math.PI).x, -1, 'from the north, right is west');
const view = { yaw: 0, pitch: 0.4, zoom: 1 };
assert.ok(place(view, 20, 20).eye.z > 25 && place(view, 20, 20).eye.y > 3, 'it starts behind the hero and above');
for (let i = 0; i < 500; i++) {
  turn(view, Math.sin(i * 7.3) * 4, Math.cos(i * 3.1));
  assert.ok(Math.abs(view.yaw) <= Math.PI && view.pitch >= PITCH[0] && view.pitch <= PITCH[1], 'the view keeps its limits');
}
let speed = 7;
for (let i = 0; i < 240; i++) speed = glide(speed, 1 / 60);
assert.equal(speed, 0, 'the glide ends');
const s = snap(20.13, 18.77, view, 0.02);
assert.ok(Math.hypot(s.x - 20.13, s.z - 18.77) < 0.06, 'snapping moves less than two pixels');
near(snap(s.x, s.z, view, 0.02).x, s.x, 'and only once');

for (const title of Object.values(TITLE)) {
  assert.deepEqual(place(enter(title, view, 1), 20, 20), place(view, 20, 20), 'from the title screen the camera arrives where the game wants it');
  assert.deepEqual(enter(title, view, 0), title);
}

// in a new room the view turns to the best side of it: once, when nobody walks the hero by hand, and the first touch ends it
const ride = createRide();
const after = (yaw, seconds, hands, still) => {
  for (let i = 0; i < seconds * 60; i++) yaw += ride.step(1 / 60, yaw, hands, still);
  return yaw;
};
ride.begin('bio');
assert.equal(after(3, 2, true), 3, 'it waits while he is walked by hand');
const half = after(3, 0.65, false);
assert.ok(half !== 3 && Math.abs(half - BEST.bio) > 0.2, 'it turns gently');
near(Math.cos(after(half, 1, false)), Math.cos(BEST.bio), 'it arrives');
ride.begin('social');
const begun = after(3, 0.65, false);
assert.deepEqual([after(begun, 0.1, true), after(2, 2, false)], [begun, 2], 'moving the hero ends it');
ride.begin('bio');
assert.equal(after(1, 2, false), 1, 'only the first time');
ride.begin('treasury');
near(after(1, 0.01, false, true), BEST.treasury, 'at once for who wants no movement');

// the quests: each is done once, it is remembered only with a yes, and rubbish in the browser breaks nothing
{
  const saved = createStore(() => box({ 'vkeq-cookies': 'yes', 'vkeq-quests': '{"done":["garden","no such quest",7],"seals":[1]}' }));
  const quests = createQuests(saved);
  assert.deepEqual([quests.has('garden'), quests.has('no such quest'), quests.kept('seals')], [true, false, [1]]);
  const heard = [];
  quests.on('done', ({ id }) => heard.push(id));
  for (const id of ['garden', 'crow', 'crow']) quests.finish(id);
  quests.keep('blade', 'red');
  assert.deepEqual(heard, ['crow'], 'once, and not again what was done in another visit');
  assert.deepEqual(JSON.parse(saved.get('vkeq-quests')), { done: ['garden', 'crow'], seals: [1], blade: 'red' });
  for (const rubbish of [null, '', '{', 'null', '3', '{"done":3}']) assert.ok(!createQuests(createStore(() => box({ 'vkeq-cookies': 'yes', 'vkeq-quests': rubbish }))).has('garden'), `${rubbish}`);
  for (const [lang, { quests: texts, rooms, menuItems }] of Object.entries(STRINGS)) {
    assert.deepEqual(Object.keys(texts), QUESTS.map((q) => q.id), lang);
    for (const { id, hidden } of QUESTS) assert.ok(texts[id].length === 3 && texts[id][0] && texts[id][2] && !texts[id][1] === !!hidden, `${lang} ${id}`);
    for (const r of ROOMS) assert.ok(rooms[r.id] && menuItems[r.id], `${lang} ${r.id}`);
  }
}

// a secret room does not exist until it is found: no floor, no way in, no light that shows it, and the others stay as they were
const grid = buildGrid();
grid.seal();
const toGarden = () => findPath(grid, SPAWN.x, SPAWN.z, (x, z) => x === 34 && z === 6);
assert.ok(!grid.isFloor(34, 6) && grid.isWall(28, 6) && !grid.roomAt(34, 6) && !toGarden(), 'sealed');
grid.open('forge');
assert.ok(grid.isFloor(5, 6) && !grid.isFloor(34, 6) && grid.knows({ to: 'forge' }) && !grid.knows({ to: 'shrine' }), 'one at a time');
grid.open('shrine');
grid.open('observatory');
assert.ok(grid.isFloor(34, 6) && grid.isFloor(5, 6) && grid.roomAt(34, 6) === 'shrine' && toGarden(), 'open');
for (const r of ROOMS) assert.ok(findPath(grid, SPAWN.x, SPAWN.z, (x, z) => grid.roomAt(x, z) === r.id), `a way to ${r.id}`);
// a barrel on another one: the tile is free only when both are gone
const [one, two] = [grid.addCollider(18, 17, 0.3), grid.addCollider(18.2, 17, 0.3)];
grid.removeCollider(one);
grid.removeCollider(one);
assert.ok(grid.isBlocked(18, 17) && grid.hitsProp(18, 17, 0.2), 'one is still there');
grid.removeCollider(two);
assert.ok(!grid.isBlocked(18, 17) && !grid.hitsProp(18, 17, 0.2), 'both gone');

// no wall that stands is ever between the camera and the hero
assert.equal(wallSides().length, ROOMS.length * 4 + CORRIDORS.length * 2);
for (let z = 0; z < H; z++)
  for (let x = 0; x < W; x++)
    for (let yaw = 0; grid.isFloor(x, z) && yaw < 6.28; yaw += 0.3) {
      const { eye } = place({ yaw, pitch: 0.36, zoom: 1 }, x, z);
      for (const w of wallSides()) {
        const cut = (w.at - [x, z][w.axis === 'x' ? 0 : 1]) / (eye[w.axis] - [x, z][w.axis === 'x' ? 0 : 1]);
        const along = w.axis === 'x' ? z + (eye.z - z) * cut : x + (eye.x - x) * cut;
        if (cut > 0 && cut < 1 && along > w.from && along < w.to) assert.ok(!stands(w, { x, z }, eye), `${w.room} ${w.name} hides the hero at ${x},${z}`);
      }
    }
const hero = { x: 20, z: 20 };
const eye = { x: 20, y: 4, z: 30 };
const pillar = (x, z) => ({ x, z, r: 0.46, h: 2 });
assert.deepEqual([[20.3, 22], [20, 17], [25.5, 21], [22, 25]].map(([x, z]) => covers(pillar(x, z), hero, eye)), [true, false, false, true], 'in front, behind, aside, in the foreground');

// a tap on a wall that stands means the floor in front of it, not the room behind
const from = { x: 17, y: 5, z: 21 };
const down = { x: 0, y: -0.4, z: -0.9 };
const [up, low] = [() => 2, () => 0.3].map((tall) => castFloor(from, down, grid, tall));
assert.ok(up.wall && up.z > 14.4 && up.z < 15.6, 'the floor in front of the wall');
assert.ok(!low.wall && low.z < 11, 'behind it when it has sunk');
assert.equal(castFloor(from, { x: 0, y: 0.1, z: -1 }, grid, () => 2), null, 'the sky is not the floor');
const cut = createCutaway();
cut.update(0.016, { x: 20, y: 0, z: 21 }, { x: 14, y: 4, z: 28 }, true);
assert.deepEqual([[17, 14], [17, 25], [14, 17], [26, 17]].map(([x, z]) => cut.tall(x, z) > 1), [true, false, false, true], 'seen from the south-west the north and east walls stand');
// the walls of a passage: up beyond the hero and around him, down when it lies between him and the camera
const passage = (hero, eye) => (cut.update(0.016, { x: 20, y: 0, z: hero }, { x: 20, y: 4, z: eye }, true), [18, 22].map((x) => cut.tall(x, 13) > 1));
assert.deepEqual([passage(18, 25), passage(13, 20), passage(10, 17), passage(16, 9)], [[true, true], [true, true], [false, false], [false, false]], 'from the hall, inside, from the treasury, from the hall looking back');

// lamps do not shine through walls
assert.ok(sees(grid, 17.75, 15.05, 17, 18) && sees(grid, 17.75, 15.05, 17, 14), 'the floor and the wall it hangs on');
assert.ok(!sees(grid, 17.75, 15.05, 17, 11) && !sees(grid, 17.75, 15.05, 9, 16), 'not the rooms behind');

// the katana reaches what is in front, turns a little towards it, and the camera comes back to rest
const o = { x: 0, z: 0 };
assert.deepEqual([reaches(o, 0, 0, 1.2), reaches(o, 0, 0, -1.2), reaches(o, Math.PI, 0, -1.2), reaches(o, 0, 0, REACH + 0.5)], [true, false, true, false]);
near(aim(o, 0, [{ x: 1, z: 0.2 }]), Math.atan2(1, 0.2), 'towards the barrel');
assert.equal(aim(o, 0, [{ x: 0, z: -1.2 }]), 0, 'not towards the one behind');
// in every move the katana stays off the ground and out of the hood, on the back and in the hand, and his eyes blink
const ninja = createPlayer(unpackKit(new Uint8Array(readFileSync(new URL('../public/models/kaykit.bin', import.meta.url)))));
const clear = (what) => {
  ninja.root.updateMatrixWorld(true);
  const head = ninja.bone('head');
  const sword = [...ninja.bone('chest').children, ...ninja.bone('handslotr').children].find((o) => o.isGroup);
  for (const mesh of sword.children)
    for (let i = 0; i < mesh.count * 8; i++) {
      // every corner of every box
      const p = new Vector3(i & 1, (i >> 1) & 1, (i >> 2) & 1).subScalar(0.5).applyMatrix4(mesh.getMatrixAt(i >> 3, new Matrix4()).premultiply(mesh.matrixWorld));
      assert.ok(p.y > 0, `${what}: the katana is in the ground, ${p.y}`);
      head.worldToLocal(p).sub(new Vector3(0, 0.48, 0));
      assert.ok(p.length() > 0.5, `${what}: the katana goes through the hood`);
    }
};
for (const held of [false, true]) {
  for (const pace of [0, 1.5, 4.2]) for (let i = 0; i < 80; i++) ninja.hold(held), ninja.animate(1 / 30, pace, 0, 1), clear(`${held ? 'hand' : 'back'}, speed ${pace}`);
  for (const move of ['stroke', 'stroke2', 'use', 'cheer']) for (let i = 60 * ninja.play(move); i > 0; i--) ninja.animate(1 / 60, 0, 0, 1), clear(move);
}
const eyes = ninja.bone('head').children.find((o) => o.isMesh);
let blinks = 0;
for (let i = 0, shut = false; i < 3600; i++) {
  ninja.animate(1 / 60, 0, 0, 1);
  if (eyes.scale.y < 1 && !shut) blinks++;
  shut = eyes.scale.y < 1;
}
assert.ok(blinks > 9 && blinks < 16, `a blink every 4 to 6 seconds, not ${blinks} in a minute`);

const shake = createShake();
shake.add(1);
let jolt;
for (let i = 0; i < 90; i++) jolt = shake.update(1 / 60);
assert.deepEqual(jolt.map(Math.abs), [0, 0], 'the shake ends');

// the creatures run away from the hero and never into walls or barrels
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
grid.addCollider(18, 20, 0.5);
const free = (x, z, r) => ![-r, r].some((a) => [-r, r].some((c) => grid.isWall(Math.round(x + a), Math.round(z + c)))) && !grid.hitsProp(x, z, r);
let [walked, hopped] = [0, 0];
for (let k = 0; k < 12; k++) {
  const m = newMouse(17 + random() * 6, 22.5 + random(), random);
  const slime = newSlime(17 + random() * 6, 16.5 + random(), random);
  for (let i = 0; i < 1800; i++) {
    const at = { x: 20 + Math.cos(i / 200) * 4, z: 19.5 + Math.sin(i / 150) * 3.5 };
    const was = [m.x, slime.x];
    moveMouse(m, 1 / 60, at, free, random);
    moveSlime(slime, 1 / 60, at, free, random);
    walked += Math.abs(m.x - was[0]);
    hopped += Math.abs(slime.x - was[1]);
    assert.ok(free(m.x, m.z, m.r - 0.02) && free(slime.x, slime.z, slime.r - 0.02), 'in a wall');
  }
}
assert.ok(walked > 20 && hopped > 5, `they move: ${walked}, ${hopped}`);
const perches = Array.from({ length: 8 }, (_, i) => ({ x: 16 + i, y: 1.8, z: 15.3 }));
const bat = newBat(perches, 0, random);
let flights = 0;
for (let i = 0; i < 7200; i++) {
  flights += moveBat(bat, 1 / 60, { x: 20 + Math.sin(i / 300) * 4, z: 17 }, perches, new Set([bat.at]), random) ? 1 : 0;
  assert.ok(bat.y > 1.2 && Number.isFinite(bat.x + bat.z + bat.facing), 'over the heads');
}
assert.ok(flights > 2, 'the bat flies');

// the book: thirty verses, all different before one comes back, in both languages
const deck = createDeck();
assert.equal(new Set(Array.from({ length: VERSES.length }, deck)).size, 30);
for (const [where, ...texts] of VERSES) assert.ok(/^\d+:\d+(-\d+)?$/.test(where) && texts.length === 4 && texts.every((x) => x.trim() === x && x), where);

// the prompt over an object: always whole, never over a key, and where it wants to be when it can
const phoneHud = [[12, 12, 170, 61], [214, 16, 28, 26], [290, 16, 86, 96], [16, 528, 116, 116], [298, 556, 68, 68], [298, 464, 68, 68]];
const sidewaysHud = [[12, 12, 170, 61], [574, 16, 28, 26], [618, 16, 116, 96], [16, 222, 100, 100], [666, 242, 60, 60], [586, 242, 60, 60]];
const deskHud = [[16, 16, 210, 92], [1100, 16, 164, 30], [1100, 64, 170, 152]];
for (const [hud, w, h] of [[phoneHud, 390, 664], [sidewaysHud, 750, 342], [deskHud, 1280, 800]]) {
  const taken = hud.map(([left, top, width, height]) => ({ left, top, right: left + width, bottom: top + height }));
  for (let x = -200; x < w + 200; x += 13)
    for (let y = -200; y < h + 200; y += 11) {
      const [i, j] = clearOf(taken, x, y, 160, 32, w, h);
      const over = taken.find((b) => i + 160 > b.left && i < b.right && j + 32 > b.top && j < b.bottom);
      assert.ok(!over && i >= 0 && j >= 0 && i + 160 <= w && j + 32 <= h, `the prompt for ${x},${y} ends at ${i},${j}`);
    }
  assert.deepEqual(clearOf(taken, 100, h / 2, 160, 32, w, h), [100, h / 2], 'nothing in the way, nothing moves');
}

// three hints, one at a time: each until it is done or for a while, then never again
const hints = createHints();
const wait = (seconds, here) => {
  let name;
  for (let i = 0; i < seconds * 60; i++) name = hints.update(1 / 60, here);
  return name;
};
assert.deepEqual([wait(0.5, { walk: true }), wait(1, { walk: true, board: true }), wait(5, { walk: true, board: true })], [null, 'walk', 'walk']);
hints.done('walk');
assert.deepEqual([wait(0.1, { walk: true, board: true }), wait(1, { walk: true, board: true })], [null, 'board'], 'done: the next one, after a breath');
assert.deepEqual([wait(1, { walk: true }), wait(1.5, { walk: true, board: true })], [null, 'board'], 'it goes when the board is far, and comes back with it');
assert.equal(wait(12, { walk: true, board: true, strike: false }), null, 'nobody read it: it does not insist');
assert.equal(wait(1, { board: true, strike: true }), 'strike');
assert.equal(wait(30, { walk: true, board: true, strike: true }), null, 'none is said twice');

// the payouts by firm lose nothing, and the two ends of the curve are in the text of the period
const { payouts } = content.performance;
const groups = byFirm(payouts);
assert.equal(new Set(groups.map(([firm]) => firm)).size, groups.length);
assert.deepEqual(groups.flatMap(([, list]) => list).sort((a, b) => payouts.indexOf(a) - payouts.indexOf(b)), payouts);
const odd = [{ firm: ' Topstep ' }, { firm: 'Topstep', amount: 5 }]; // a space too many, no amount
assert.deepEqual(byFirm(odd), [['Topstep', odd]]);
assert.deepEqual([ends('Jan 2024 – Oct 2026'), ends('Jan 2025 - Oct 2025'), ends('since 2024-01'), ends()], [['Jan 2024', 'Oct 2026'], ['Jan 2025', 'Oct 2025'], ['since 2024-01', ''], ['', '']]);

for (const [name, rows] of Object.entries(STAMPS)) assert.ok(rows.length === 8 && rows.every((row) => /^[.#]{8}$/.test(row)), `the stamp ${name} is not 8x8`);

// the sounds: every take that is asked for is in one pack, with a real MP3, and none is there for nothing
const packs = [...PACKS, ...SECRET].map((name) => new Uint8Array(readFileSync(`public/sounds/${name}.bin`)));
const takes = packs.flatMap(takesOf);
const index = (pack) => 4 + new DataView(pack.buffer).getUint32(0, true);
for (const pack of packs) assert.equal(takesOf(pack).reduce((sum, t) => sum + t.mp3.byteLength, index(pack)), pack.length, 'a pack ends with its last take');
const asked = [...Object.values(EVENTS).flat().map(([name]) => name), ...Object.keys(PLACES), ...[AIR, NOW_AND_THEN].flatMap(Object.values).map(([name]) => name)];
assert.deepEqual([...new Set(takes.map((t) => t.name))].sort(), [...new Set(asked)].sort());
for (const { name, db, mp3 } of takes) assert.ok(db < 0 && new DataView(mp3).getUint16(0) >> 5 === 0x7ff, `${name} is not an MP3`);
const always = new Set(packs.slice(0, PACKS.length).flatMap(takesOf).map((t) => t.name));
assert.ok(EVENTS.raise.every(([name]) => always.has(name)), 'a katana held up is heard also by who has not found the garden');
const loops = [...Object.keys(PLACES), ...new Set(Object.values(AIR).map(([name]) => name))];
assert.deepEqual(takes.filter((t) => t.loop).map((t) => t.name).sort(), loops.sort(), 'only what sounds all the time turns around');
assert.ok(takes.every((t) => !t.loop || t.loop >= 12), 'a short loop is heard turning');
for (const name in EVENTS) if (name.startsWith('step-')) assert.ok(takes.filter((t) => t.name === name).length >= 6, name);
for (const room in AIR) assert.ok(EVENTS['room-' + room] && ECHO[room] && [...PACKS, ...SECRET].includes(room), room);
const kb = packs.map((pack) => pack.length / 1024);
const common = kb.slice(0, PACKS.length).reduce((a, b) => a + b); // what everybody downloads, also who finds no secret room
assert.ok(kb[0] <= 350 && Math.max(...kb) <= 400 && common <= 2048, `light enough for a phone: ${kb.map(Math.round)}`);
// never the same take twice in a row, and all of them have their turn
for (const n of [2, 3, 7]) {
  const picked = [0];
  for (let i = 0; i < 300; i++) picked.push(pick(n, picked.at(-1), random));
  assert.ok(picked.every((k, i) => k !== picked[i - 1]) && new Set(picked).size === n, `${n} takes`);
}
// what is on the right of the picture is heard on the right, and it turns with the camera
const ear = { x: 10, z: 10, yaw: 0 };
assert.ok(heard({ x: 13, z: 10 }, ear).pan > 0.4 && heard({ x: 7, z: 10 }, ear).pan < -0.4);
assert.ok(heard({ x: 10, z: 7 }, { ...ear, yaw: Math.PI / 2 }).pan > 0.4, 'from the east, right is north');
near(heard({ x: 10, z: 6 }, ear).pan, 0, 'in front');
near(heard({ x: 13, z: 14 }, ear).far, 5, 'how far');
assert.deepEqual(heard(undefined, ear), { far: 0, pan: 0 }, 'without a place it is right here');

// the pixels: whole ones, two of the screen at least, about 540 on the short side of the picture
const screens = [[390, 844, 3], [844, 390, 3], [667, 375, 2], [412, 915, 2.625], [820, 1180, 2], [1440, 900, 1], [1728, 1000, 2], [3840, 2000, 1]];
assert.deepEqual(screens.map((s) => pixelSize(...s)), [2, 2, 2, 2, 3, 2, 4, 4]);
// slow machines get bigger ones, if they help; a hiccup or a battery saver changes nothing, and after the first screen nobody asks again
const tried = (seconds) => {
  const trial = createTrial();
  for (let i = 0; i < 2000; i++) trial.watch(seconds(trial.coarser, i));
  assert.ok(trial.over);
  return trial.coarser;
};
assert.deepEqual([() => 1 / 60, (c) => 0.05 / (c + 1), (c) => 0.09 / (c * 0.3 + 1), () => 1 / 30, (c, i) => (i % 10 ? 1 / 60 : 0.4)].map(tried), [0, 1, 2, 0, 0]);
// who is in the game already sees it change: once for a slow machine, never for a battery saver
const inFront = (seconds) => {
  const trial = createTrial();
  let changes = 0;
  for (let i = 0; i < 2000; i++) changes += trial.watch(seconds(trial.coarser), 1 / 28);
  return changes;
};
assert.deepEqual([() => 1 / 30, (c) => 0.05 / (c + 1)].map(inFront), [0, 1]);
// and who presses in the middle of a try: the first picture he sees is the fine one for a battery saver, the one that helps for a slow machine
const inTheMiddle = (seconds) => {
  const trial = createTrial();
  for (let i = 0; i < 30; i++) trial.watch(seconds(trial.coarser));
  trial.watch(seconds(trial.coarser), 1 / 28);
  return trial.coarser;
};
assert.deepEqual([() => 1 / 30, (c) => 0.05 / (c + 1)].map(inTheMiddle), [0, 1]);

// the thumb that walks: the lower left part of the picture, on a phone held in both ways
assert.deepEqual([[60, 760, 390, 844], [300, 760, 390, 844], [60, 300, 390, 844], [90, 250, 844, 390], [500, 250, 844, 390], [90, 60, 844, 390]].map((p) => forThumb(...p)), [true, false, false, true, false, false]);

// the pieces of all the rooms share one list: with the same name twice, the second room gets the thing of the first
const names = new Map();
for (const file of readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js'))) {
  const code = readFileSync(`src/${file}`, 'utf8');
  for (const [, name] of code.matchAll(/pieces\.(\w+) \?\?=/g)) {
    assert.ok(!names.has(name), `the piece "${name}" is in ${names.get(name)} and in ${file}`);
    names.set(name, file);
  }
  for (const [, name] of code.matchAll(/\bsfx\.(\w+)/g)) assert.ok(sfx[name], `${file} asks for a sound that does not exist: ${name}`);
}
assert.ok(names.size > 20, 'they are found');

// the flames of world.js stand on the wicks (strip 7) of the model
const { position, strip } = unpackKit(readFileSync('public/models/kaykit.bin')).pieces.candle_triple;
for (const [x, y, z] of WICKS) {
  const wick = [...strip.keys()].filter((i) => strip[i] === 7 && Math.hypot(position[i * 3] - x, position[i * 3 + 2] - z) < 0.1);
  assert.ok(Math.abs(Math.max(...wick.map((i) => position[i * 3 + 1])) - y) < 0.03, `no wick ends at ${[x, y, z]}`);
}

// the marks on the ring of the portal: a row with a letter too many would bend them
const marks = readFileSync('src/rooms/portals.js', 'utf8').match(/MARKS = `\n([^`]+)`/)[1].split('\n');
assert.ok(marks.length === 9 && marks.every((row) => /^([.\-+#]{8} ){4}[.\-+#]{8}$/.test(row)), 'five marks of 8 x 9');

// "Read the tape". A reader who knows only what the words mean, and not how the scenes are made, finds the answer of every scene.
const scenes = Array.from({ length: 300 }, (_, seed) => createScene(seed));
const size = (trades) => trades.reduce((sum, x) => sum + x.size, 0);
/** Do the buyers win? With d = -1 the scene is upside down, and the question is: do the sellers win? */
function wins({ trades, path, orders }, d) {
  const up = (row, top) => (d > 0 ? row : top - row);
  const seen = trades.filter((x) => x.t < STOP).map((x) => ({ ...x, row: up(x.row, ROWS - 1), buyer: x.side * d > 0 }));
  const price = path.filter((x) => x.t < STOP).map((x) => ({ t: x.t, row: up(x.row, ROWS - 2) })); // the highest row where buyers wait
  const waited = (row) => Math.max(...orders.filter((x) => x.t < STOP && up(x.row, ROWS - 1) === row).map((x) => x.size));
  const at = (row, buyer, from = 0, to = STOP) => seen.filter((x) => x.row === row && x.buyer === buyer && x.t > from && x.t <= to);
  const holds = (row, from) => price.every((x) => x.t <= from || x.row >= row);
  const rows = [...Array(ROWS).keys()];

  // absorption: sellers hit a row again and again, for far more than ever waited there, and the price does not go below it
  const absorbed = rows.some((row) => {
    const hits = at(row, false);
    return hits.length > 6 && size(hits) > 3 * waited(row) && holds(row, hits[0].t);
  });

  // exhaustion: from its top the price goes down, each step with fewer and smaller sellers; then they stop, and buyers arrive
  const top = price.findLast((x) => x.row === Math.max(...price.map((y) => y.row)));
  const lows = price.filter((x, i) => x.t > top.t && price.slice(0, i).every((y) => y.t < top.t || y.row > x.row));
  const [a, b, c] = lows.map((x, i) => at(x.row + 1, false, lows[i - 1]?.t ?? top.t, x.t)).slice(-3);
  const after = seen.filter((x) => x.t > lows.at(-1)?.t);
  const tired = !!c && a.length > b.length && b.length > c.length && size(a) > size(b) && size(b) > size(c) && size(c) * 3 <= size(a)
    && size(after.filter((x) => !x.buyer)) < 2 && size(after.filter((x) => x.buyer)) > 3;

  // a real break: a row holds twice, then buyers take all that waits there and pay two rows more; the price comes back on it, and stays up
  const broken = rows.some((row) => {
    const held = price.filter((x, i) => price[i - 1]?.row === row - 1 && x.row === row - 2 && at(row, true, price[i - 1].t, x.t).length);
    const through = price.find((x, i) => x.row === row && price[i - 1]?.row === row - 1);
    const back = through && price.find((x) => x.t > through.t && x.row === row);
    return !!back && held.length > 1 && held[1].t < through.t && size(at(row, true, held.at(-1).t, through.t)) > 12
      && [1, 2].every((n) => at(row + n, true, through.t).length) && at(row, false, back.t).length > 0 && holds(row, through.t);
  });
  return [absorbed && 'absorption', tired && 'exhaustion', broken && 'breakout'].filter(Boolean);
}
scenes.forEach((s, seed) => {
  const read = { buyers: wins(s, 1), sellers: wins(s, -1) };
  assert.deepEqual(read, { buyers: [], sellers: [], ...(s.winner !== 'none' && { [s.winner]: [s.kind] }) }, `the scene ${seed} is not what it says`);
  assert.ok(s.trades.every((x, i) => x.row > 0 && x.row < ROWS - 1 && x.size > 0 && x.size < 6 && x.t > (s.trades[i - 1]?.t ?? 0) && x.t < END), `trades out of the picture: ${seed}`);
  assert.ok(s.path.every((x) => x.row > 0 && x.row < ROWS - 2) && s.orders.every((x) => x.size >= 0 && x.size < 16), `price or orders out of the picture: ${seed}`);
  const { from, to, low, high, level } = s.sign;
  assert.ok(from > 2 && from < to && to < STOP && low > 0 && high < ROWS - 1 && [low, high].includes(level), `the sign of ${seed}`);
  assert.equal(size(s.trades), tell(s, END).reduce((sum, x) => sum + x.bought + x.sold, 0), 'the picture in numbers tells every trade');
  for (const w of Object.values(WORDS)) {
    const lines = w.why[s.kind][s.winner](signOf(s));
    assert.ok(lines.length === 2 && lines.every((x) => x.length < 95 && !/undefined|NaN|·/.test(x)), lines.join());
  }
});
assert.notDeepEqual(scenes[0], scenes[1]);
assert.deepEqual(createScene(7), scenes[7], 'the same seed, the same scene');
// all of them come up, and no short cut is a good reader: neither who trades more, nor where the price goes, nor their opposite
const share = (test) => scenes.filter(test).length / scenes.length;
for (const kind of KINDS) assert.ok(Math.abs(share((s) => s.kind === kind) - 0.25) < 0.08, kind);
assert.ok(Math.abs(share((s) => s.winner === 'buyers') - share((s) => s.winner === 'sellers')) < 0.12, 'as many for each side');
const [seen, line] = [(s, from = 0) => s.trades.filter((x) => x.t > from && x.t < STOP), (s) => s.path.filter((x) => x.t < STOP).map((x) => x.row)];
const more = (trades) => trades.reduce((sum, x) => sum + x.size * x.side, 0);
const shortCuts = {
  'who trades more': (s) => more(seen(s)),
  'who trades more in the last seconds': (s) => more(seen(s, STOP - 6)),
  'who trades more often': (s) => seen(s).reduce((sum, x) => sum + x.side, 0),
  'the largest trades': (s) => more(seen(s).filter((x) => x.size === Math.max(...seen(s).map((y) => y.size)))),
  'the last trade': (s) => seen(s).at(-1).side,
  'the last move': (s) => line(s).at(-1) - line(s).at(-2),
  'where the price went': (s) => line(s).at(-1) - line(s)[0],
  'where the price is': (s) => line(s).at(-1) - (ROWS - 2) / 2,
};
for (const [name, rule] of Object.entries(shortCuts))
  for (const d of [1, -1]) assert.ok(share((s) => s.winner === ({ 1: 'buyers', '-1': 'sellers' }[Math.sign(rule(s) * d)] ?? 'none')) < 0.6, `${name} ${d}`);
// after the answer the tape goes back to the sign, and then only forward, to the end
for (const left of [1, STOP]) {
  const times = Array.from({ length: 80 }, (_, i) => replay(left, scenes[0].sign, i / 10));
  assert.ok(times[0] === left && times.at(-1) === END && times.slice(5).every((x, i, all) => !i || x >= all[i - 1]));
  near(times[5], scenes[0].sign.from, 'half a second to go back');
}
// both languages have the same words
const shape = (w) => JSON.stringify(w, (_, v) => (typeof v === 'function' ? 'f' : typeof v === 'string' ? 's' : v));
assert.equal(shape(WORDS.en), shape(WORDS.it));
// the columns of coins tell the truth: one scale for all, from zero, the oldest on the left, and none inside another
const row = columns(payouts);
assert.deepEqual(row.map((c) => c.payout.date), payouts.map((p) => p.date).sort().slice(-12));
for (const { tall, payout } of row) near(tall, (row[0].tall / row[0].payout.amount) * payout.amount, `the column of ${payout.date}`);
for (let n = 0; n < 15; n++) {
  const many = columns(Array.from({ length: n }, (_, i) => ({ date: `2025-${10 + i}`, amount: i % 4 ? i * 1000 : 'none' })).reverse());
  assert.deepEqual(many.map((c) => c.payout.date), Array.from({ length: Math.min(n, 12) }, (_, i) => `2025-${10 + i + Math.max(0, n - 12)}`), 'the last twelve');
  assert.ok(many.every((c, i) => c.tall >= 0 && c.note >= 0 && c.note <= 12 && Math.abs(c.x) < 4.1 && !(i && c.x - many[i - 1].x < c.wide)), `${n} payouts`);
}

// the living garden
{
  // the grass of the garden stands inside its walls, never in the pond, in a stone or on the path
  const dice = () => rng(5);
  const [things, path] = [[[34, 6, 1.2], [33, 10, 1]], [[31.5, 6.5, 0.4], [32.5, 6.5, 0.4]]];
  const tufts = sow(300, dice(), things, path);
  assert.equal(tufts.length, 300, 'there is room for all');
  assert.ok(tufts.every(([x, z]) => x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1 && [...things, ...path].every(([a, b, r]) => Math.hypot(x - a, z - b) > r)), 'and only where it grows');
  // what the katana has mown is gone until it has grown back
  const meadow = createMeadow({ parent: new Group(), many: 300, random: dice(), things, path, tree: [37, 4], lanterns: [[32, 5], [32, 8]], pond: { x: 33, z: 10, rx: 1, rz: 1 } });
  const mower = { x: 31.6, z: 3.4 };
  time.value = 100;
  const gone = meadow.mow(mower, Math.PI);
  assert.ok(gone > 5 && gone === meadow.tufts.filter(([x, z]) => reaches(mower, Math.PI, x, z, 0)).length, `a stroke mows what it reaches: ${gone}`);
  time.value += BACK / 2;
  assert.equal(meadow.mow(mower, Math.PI), 0, 'nothing is left to mow');
  time.value += BACK / 2 + GROWS; // counted from the first stroke
  assert.equal(meadow.mow(mower, Math.PI), gone, 'it is back');
  // it opens where he passes, and swings back when he has gone: no number may run away
  const [bend] = meadow.tufts.flatMap(([x, z], i) => (Math.hypot(x - mower.x, z - mower.z) < 0.4 ? [i * 3] : []));
  const bent = () => Math.hypot(meadow.bend[bend], meadow.bend[bend + 1]);
  for (let i = 0; i < 100; i++) meadow.update(0.05, mower);
  assert.ok(bent() > 0.2 && bent() < 1.1, `pushed aside: ${bent()}`);
  for (let i = 0; i < 100; i++) meadow.update(0.05, { x: 20, z: 20 });
  assert.ok(bent() < 0.01, 'upright again');
  // a cane that is cut drops, lies down and stays there. It never falls through a wall
  assert.deepEqual(falling(0), { slid: 0, foot: 0.52, lean: 0 });
  const down = falling(20);
  assert.ok(down.slid === 1 && down.foot === 0 && Math.abs(down.lean - Math.PI / 2) < 1e-6, 'on the ground');
  for (let t = 0; t < 3; t += 0.02) assert.ok(falling(t).foot >= 0 && falling(t).lean <= Math.PI / 2 + 1e-9, 'never below it');
  const inside = (x, z) => grid.isFloor(Math.round(x), Math.round(z));
  for (const wish of [0, 1, 2, 3, 4, 5]) assert.ok(inside(38 + Math.sin(wayDown(38, 8, wish, 1.8, inside)) * 1.8, 8 + Math.cos(wayDown(38, 8, wish, 1.8, inside)) * 1.8), 'towards the garden');

  // a mouse sits up when it is alone, not while somebody is near
  for (const [x, up] of [[60, 1], [22, 0]]) {
    const mouse = Object.assign(newMouse(20, 20, dice()), { wait: 1e3 });
    for (let i = 0; i < 60; i++) moveMouse(mouse, 0.05, { x, z: 20 }, () => true, dice());
    assert.equal(Math.round(mouse.up), up, `a hero at ${x}`);
  }
}


// the torches, played in the real walls: a stroke puts out the nearest one, and with the hall and the treasure room dark the way to the
// hollow wall is on the floor
const site = buildGrid();
const models = unpackKit(new Uint8Array(readFileSync('public/models/kaykit.bin')));
{
  const dungeon = buildWorld(new Scene(), site, models, createCutaway());
  dungeon.finish();
  const visitor = { x: SPAWN.x, z: SPAWN.z };
  const moon = { value: new Color(1, 1, 1) };
  const eye = new PerspectiveCamera(60);
  let steps = [];
  const fires = createTorches({
    camera: eye, world: dungeon, grid: site, hero: visitor, shrine: { open: false }, bursts: { sparks() {}, dust() {} }, marks: { lead: (list) => (steps = list), fade: () => (steps = []) },
    look: { moon, above: { value: new Color() }, below: { value: new Color() } }, lantern: new PointLight(), calm: { matches: false },
  });
  const strokeAt = (t) => {
    let best = Infinity;
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - t.x, z - t.z);
        if (site.roomAt(x, z) === t.room && !site.isBlocked(x, z) && d < best) Object.assign(visitor, { x, z }), (best = d);
      }
    assert.equal(fires.strike(Math.atan2(t.x - visitor.x, t.z - visitor.z)), t, `the torch at ${t.x}, ${t.z}`);
    fires.update(3);
  };
  const between = dungeon.torches.filter((t) => ['entrance', 'treasury'].includes(t.room));
  for (const [i, t] of between.entries()) {
    assert.ok(!torchFacts.trail && torchFacts.out === i && t.lit === 1);
    strokeAt(t);
    assert.equal(t.lit, 0, 'out, embers too');
    if (t.room === 'entrance') assert.equal(steps.length, 4 + i, 'one more step for each torch');
  }
  const far = between[6]; // in the corner of the hall that is farthest from the garden
  strokeAt(far);
  assert.ok(!torchFacts.trail && !steps.length && far.lit === 1, 'one that burns again hides the way');
  strokeAt(far);
  assert.ok(torchFacts.trail && steps.length > 40 && steps.length <= STEPS, `${steps.length} footprints`);
  fires.moved('treasury');
  fires.update(1);
  assert.ok(moon.value.r < 0.6, 'the moon is lower where all of them are out');
  for (const [i, s] of steps.entries()) {
    assert.ok(!site.isWall(Math.round(s.x), Math.round(s.z)), `a footprint in the wall: ${s.x}, ${s.z}`);
    if (i) assert.ok(s.foot !== steps[i - 1].foot && Math.hypot(s.x - steps[i - 1].x, s.z - steps[i - 1].z) < 0.75, `step ${i}`);
  }
  for (const s of steps.slice(-2)) assert.ok(Math.hypot(s.x - 27, s.z - 6.5) < 0.2, 'the last two in front of the hollow wall');
  // they come back by themselves: later, far away, and never in the picture
  fires.moved('shrine');
  Object.assign(visitor, { x: 36, z: 6 });
  eye.position.set(36, 5, 6);
  eye.lookAt(20, 0, 20);
  eye.updateMatrixWorld();
  fires.update(121);
  assert.ok(torchFacts.out > 0 && torchFacts.out < between.length, `only what is out of the picture: ${torchFacts.out}`);
  eye.lookAt(36, 5, 0);
  eye.updateMatrixWorld();
  fires.update(1);
  assert.deepEqual([torchFacts.out, between.every((t) => !t.out)], [0, true]);
}

// what the katana breaks leaves parts of itself around, until it is back
{
  const room = new Scene();
  const stains = new Set();
  const fragile = createBreakables(room, models, site, { pieces() {}, dust() {} }, { stain: (i) => stains.add(i), clean: (i) => stains.delete(i) }, { changed() {}, coin() {}, random });
  fragile.build([['barrel', 17], ['crate', 19], ['vase', 21], ['vase', 22]].map(([kind, x]) => ({ kind, x, z: 20, turn: 0 })));
  const rest = room.children.find((m) => m.userData.all);
  assert.ok(!rest.visible && fragile.things.every((t) => t.to > t.from), 'each of the four kinds has its parts');
  for (const t of fragile.things) {
    fragile.strike({ x: t.x, z: 21 }, Math.PI, 100);
    fragile.update(1, SPAWN);
    const { index, attributes, drawRange } = rest.geometry;
    assert.ok(rest.visible && stains.has(t.n) && drawRange.count === fragile.things.filter((o) => o.gone).reduce((n, o) => n + o.to - o.from, 0));
    for (const i of rest.userData.all.subarray(t.from, t.to)) {
      const [x, y, z] = [0, 1, 2].map((k) => attributes.position.array[i * attributes.position.itemSize + k]);
      assert.ok(Math.hypot(x - t.x, z - t.z) < 1.1 && y > -0.1 && y < 0.5, `a piece of the ${t.kind} at ${[x, y, z]}`);
    }
  }
  fragile.restore('treasury', 200);
  assert.ok(!rest.visible && !stains.size && breakFacts.broken === 4, 'and then nothing is left');
}
assert.deepEqual([0, 9, 10, 49, 50].map(nextGoal), [10, 10, 25, 50, null]);

// r-fast: the skins paint details, not light, and lie on a model along its grain
{
  const { data, depth, width } = SKINS.skins().image;
  const layer = (k) => data.subarray(k * width * width * 2, (k + 1) * width * width * 2);
  const light = Array.from({ length: depth }, (_, k) => layer(k).reduce((n, v, i) => (i % 2 ? n : n + v), 0) / width / width / 128);
  assert.ok(light.every((v) => Math.abs(v - 1) < 0.08), `a thing stays as light as it is without its skin: ${light}`);
  assert.ok(layer(0).every((v, i) => v === (i % 2 ? 0 : 128)), 'what has no skin stays clean');
  const plank = new KitBatch({ pieces: { plank: madeOf(block([0, 0, 0], [0.2, 0.1, 2], 4, { edge: 0 })) } }).add('plank', 3, 0, 4).build().attributes;
  for (let i = 0; i < plank.position.count; i++) {
    const end = Math.abs(plank.normal.getZ(i)) > 0.9;
    assert.equal(plank.skin.getZ(i) - 1, end ? SKINS.END : SKINS.WOOD);
    if (!end) assert.ok(Math.abs(plank.skin.getX(i) - plank.skin.getX(0) - (plank.position.getZ(i) - plank.position.getZ(0)) * 256) < 2, 'the grain runs along it');
  }
}

// r-sky: the cave around the building, and what one sees in the telescope
{
  for (let x = 0; x < W; x++) for (let z = 0; z < H; z++) if (site.isFloor(x, z)) assert.ok(outside(x, z) < 0 && ground(x + 0.9, z) > LEVEL + 0.4 && ground(x, z + 0.9) > LEVEL + 0.4, `the rock holds up the tile ${x} ${z}`);
  const { stones, mirrored, covers, crystals } = cave();
  const triangles = (faces) => faces.reduce((n, f) => n + f.points.length - 2, 0);
  const hidden = Object.values(covers).flat();
  assert.ok(triangles(stones) + triangles(mirrored) + triangles(hidden) <= 15000, 'a phone draws all of it');
  for (const f of [...stones, ...hidden]) {
    assert.ok(f.points.length > 2 && f.points.flat().every(Number.isFinite) && f.shade >= 0 && f.shade <= 255);
    assert.ok(f.points.every((p) => p[1] >= LEVEL - 1e-6), 'nothing goes on under the water: there it is the picture of what is over it');
    // nothing tall where the camera could end up behind it
    if (f.points.some((p) => p[1] > 3)) assert.ok(f.points.every(([x, , z]) => outside(x, z) > TALL_FROM - 7), `a pillar at ${f.points[0]}`);
  }
  assert.ok(crystals.length > 20 && Object.keys(CAVE).every((n) => n >= 80 && n < 88), 'the strips of this part');

  const sky = createSky(60);
  const middle = (n) => sky.bytes.slice((sky.size * n + 60 - sky.wide[n]) * 4, (sky.size * n + 61 + sky.wide[n]) * 4);
  const bright = (l) => l.reduce((n, v, i) => n + (i % 4 < 3 ? v : 0), 0) / l.length;
  const rough = (l) => l.reduce((n, v, i) => n + (i > 3 && i % 4 < 3 ? Math.abs(v - l[i - 4]) : 0), 0) / l.length;
  sky.paint(0.1);
  const far = bright(middle(6));
  sky.paint(12);
  assert.ok(bright(middle(6)) > far + 1, 'the trail grows as the katana gets near');
  assert.ok(bright(middle(100)) > bright(middle(30)) * 2, 'the Earth is below');
  const sharp = rough(middle(45));
  sky.paint(12, 0.1);
  assert.ok(rough(middle(45)) < sharp / 3, 'it starts out of focus');
  assert.ok(sky.bytes.every((v, i) => i % 4 < 3 || v === 255), 'nothing of it is transparent');
}

// r-forge: the steel is bright for more than half of each breath, three blows make a katana, a wrong one takes nothing away
{
  const bright = Array.from({ length: 1300 }, (_, i) => ready(i / 1000)).filter(Boolean).length / 1300;
  assert.ok(bright > 0.5 && bright < 0.7 && !ready(0) && ready(0.65) && heat(0) === 0, `${bright}`);
  const work = createWork();
  assert.ok(!work.blow(), 'nothing on the anvil');
  work.begin('red');
  assert.ok(!work.blow() && work.done === 0, 'too early');
  for (let n = 1; n <= BLOWS; n++) {
    work.t += 0.65;
    assert.ok(work.blow() && work.done === n && work.t === 0 && !work.blow() && work.done === n, 'one good, one wrong');
  }
  work.t += 0.65;
  assert.ok(!work.blow() && work.done === BLOWS, 'a fourth is not needed');
  work.stop();
  work.begin('white');
  assert.ok(work.done === 0 && work.blade === 'white', 'the next one begins from the start');
  // the boxes of the one on the anvil are painted one by one with the colours of the one that is being made
  for (const look of BLADES) assert.deepEqual(boxesOf(look).map((b) => [b[0], b[2]]), boxesOf('silver').map((b) => [b[0], b[2]]), look);
  assert.deepEqual(Object.keys(LOOKS), [...BLADES, 'gold']);
  const horn = madeOf(tube([[0, 0, 0], [-1, 0, 0]], [0.2, 0.1], 0));
  assert.ok(horn.normal.every((n, i) => i % 3 === 0 || n * horn.position[i] >= -1e-6), 'a tube is seen from outside');
  for (const lang of ['en', 'it']) assert.ok(BLADES.every((id) => STRINGS[lang].blades[id]) && STRINGS[lang].prompts.blow);
}

// r-trophies: the veils, what is remembered of the seals, and who hears of a hidden quest
{
  const [top, half] = [0.9, 0.47];
  const veil = createCloth({ size: 2.2, balls: [[0, 1.3, 0, 0.3], [0, 1.1, 0, 0.3]], top, half });
  const points = () => Array.from({ length: SIDE * SIDE }, (_, k) => [...veil.at.subarray(k * 3, k * 3 + 3)]);
  const settle = (most) => {
    for (let n = 0; !veil.still; n++) veil.step(assert.ok(n < most, 'a cloth comes to rest'));
  };
  settle(200);
  assert.ok(points().every(([x, y, z]) => y > 0 && (Math.max(Math.abs(x), Math.abs(z)) > half - 0.01 || y > top - 0.01)), 'it never goes through the pedestal');
  assert.ok(points().some(([, y]) => y > 1.55) && points().filter(([, y]) => y < top).length > 100, 'one can guess what is under it, and it hangs over the edge');
  veil.slide(1, -0.4);
  settle(300);
  assert.ok(points().every(([, y]) => y > 0 && y < 0.4), `and it falls to the floor, all of it: ${Math.max(...points().map((p) => p[1])).toFixed(2)}`);

  for (const rubbish of [undefined, null, 3, 'bio', {}, [], ['toString', null, 'forge']]) assert.deepEqual(among(['bio', 'social'], rubbish), [], 'what the browser remembers of the seals may be anything');
  assert.deepEqual(among(['entrance', 'bio', 'social'], ['social', 'bio', 'bio', 7]), ['bio', 'social']);

  const known = (...done) => listed({ has: (id) => done.includes(id) }).map((q) => q.id);
  assert.deepEqual([known().length, known('garden').length, known('crow').length], [5, 5, 6], 'a hidden quest is in the list only when it is done');
  // rooms/trophies.js writes its movement after these two lines of the shader
  const { vertexShader } = solid({});
  for (const line of ['attribute vec4 pal;', '#include <beginnormal_vertex>', '#include <begin_vertex>']) assert.equal(vertexShader.split(line).length, 2, line);
  const theirs = [...vertexShader.matchAll(/uniform \w+ (\w+)/g)].map((m) => m[1]);
  for (const [, name] of readFileSync(new URL('../src/rooms/trophies.js', import.meta.url), 'utf8').matchAll(/uniform \w+ (\w+)/g)) assert(!theirs.includes(name), `${name} is declared twice`);
}

// r-move: how the hero gathers speed, brakes, turns back, rolls, and what he stirs on his way
{
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    const walk = createWalk();
    let x = 0;
    const go = (speed, way = 1, exact = false) => {
      const v = walk.step(dt, speed, way, 0, exact);
      walk.went(v.x * dt, v.z * dt, dt);
      x += v.x * dt;
      return walk.event;
    };
    const until = (done, f) => {
      let t = 0;
      while (!done()) assert.ok((t += dt) < 2, 'it ends'), f();
      return t;
    };
    assert.equal(go(5.6), 'start');
    assert.ok(x > 0.015, `he answers in the first frame, ${x}`);
    assert.ok(until(() => walk.speed > 5.59, () => go(5.6)) < 0.13 + dt, 'and runs after an eighth of a second');
    assert.equal(go(0), 'stop');
    const stops = until(() => !walk.speed, () => go(0));
    assert.ok(stops > 0.09 && stops < 0.17 + dt, `he brakes in a sixth, ${stops}`);
    // who runs and wants to go back plants his feet first, once
    until(() => walk.speed > 5.5, () => go(5.6));
    const told = [];
    until(() => walk.way.x < 0 && walk.speed > 5.5, () => told.push(go(5.6, -1)));
    assert.deepEqual(told.filter(Boolean), ['skid']);
    // along a path he comes to a halt where he should, and not after it
    const stop = x + 3;
    until(() => stop - x < 0.12, () => go(Math.min(5.6, arriving(stop - x)), 1, true));
    until(() => !walk.speed, () => go(0));
    assert.ok(Math.abs(stop - x) < 0.16, `he stops ${stop - x} from there`);
    // the roll: as long on every screen, and not twice at once
    walk.stop();
    assert.ok(walk.roll(1, 0) && !walk.roll(1, 0));
    const from = x;
    const events = [];
    until(() => !walk.rolling, () => events.push(go(0)));
    assert.deepEqual(events.filter(Boolean), ['roll', 'up']);
    assert.ok(Math.abs(x - from - 2.6) < 0.2, `a roll of ${x - from} tiles`);
    until(() => walk.roll(-1, 0), () => go(0));
  }
  assert.ok(turnTo(3, -3, 0.01) > 0 && turnTo(-3, 3, 0.01) < 0 && turnTo(0, 0.001, 0.1) === 0.001, 'he turns the shortest way');
  const body = createPosture();
  for (let i = 0; i < 400; i++) {
    body.update(0.05, i < 200 ? (i % 7) * 0.9 : 0, i < 200 ? Math.sin(i) * 0.5 : 0);
    assert.ok(Math.abs(body.lean) <= MOST && Math.abs(body.bend) <= MOST, 'he never falls');
  }
  assert.ok(Math.abs(body.lean) + Math.abs(body.bend) < 0.01, 'and stands straight again');

  // the thumb: [milliseconds, pixels] of a movement from the middle of the joystick, 60 times a second
  const flicks = (long, far, back = 0) => {
    const feel = createFlick();
    let n = 0;
    for (let t = -50; t < long + 200; t += 1000 / 60) {
      const k = Math.max(0, Math.min(1, t / long));
      if (feel(100 + (k * k * (3 - 2 * k) * (far + back) - back), 100, 1000 + t, [100, 100], 36)) n++;
    }
    return n;
  };
  for (const [long, far] of [[180, 60], [250, 55], [400, 90], [300, 36]]) assert.equal(flicks(long, far), 0, `a push of ${long} ms is not a flick`);
  for (const [long, far] of [[60, 60], [80, 80], [100, 100]]) assert.equal(flicks(long, far), 1, `a flick of ${long} ms is one roll`);
  assert.equal(flicks(80, 45, 45), 0, 'from one side to the other he turns back');

  // head over heels: nothing of him goes under the floor but the cloth he lies on, and then he stands as before
  const height = (name) => ninja.bone(name).getWorldPosition(new Vector3()).y;
  for (let i = 0; i < 60; i++) ninja.animate(1 / 60, 0, 0, 1);
  ninja.root.updateMatrixWorld(true);
  const tall = height('head');
  ninja.roll(ROLL.time);
  let lowest = 9;
  for (let i = 0; i < 30; i++) {
    ninja.animate(1 / 60, 5, 0, 1);
    ninja.root.updateMatrixWorld(true);
    lowest = Math.min(lowest, height('head'));
    for (const name of ['head', 'hips', 'handl', 'handr', 'footl', 'footr']) assert.ok(height(name) > 0, `${name} at ${height(name)}`);
  }
  assert.ok(lowest < tall * 0.6, 'the head goes down');
  for (let i = 0; i < 90; i++) ninja.animate(1 / 60, 0, 0, 1);
  ninja.root.updateMatrixWorld(true);
  assert.ok(Math.abs(height('head') - tall) < 0.04 && Number.isFinite(ninja.bone('tail12').quaternion.x));

  // a stool gives way to him, stays there and goes home when he is elsewhere; a vase only rocks; the coins jump and lie still again
  const quiet = { pieces() {}, dust() {} };
  const loose = createBreakables(new Scene(), models, site, quiet, { stain() {}, clean() {} }, { changed() {}, coin() {}, random });
  loose.build([['stool', 18], ['vase', 22]].map(([kind, x]) => ({ kind, x, z: 20, turn: 0 })));
  let shadows = 0;
  const stir = createStir({ scene: new Scene(), kit: models, grid: site, props: { rugCells: new Set() }, bursts: quiet, breakables: loose, calm: { matches: false }, changed: () => shadows++, random });
  const [stool, vase] = loose.things;
  let seconds = 0;
  const push = (x, z, will, n, room = 'entrance') => {
    for (let i = 0; i < n; i++) stir.update((seconds += 1 / 60), 1 / 60, { x, z, speed: 0, will, way: { x: 1, z: 0 }, event: null, room });
  };
  push(17.5, 20, 5.6, 60);
  push(17.5, 20, 0, 120);
  assert.ok(stool.x > 18.2 && stool.x < 18.41 && !stool.alive && shadows === 1 && site.hitsProp(stool.x + 0.19, 20, 0.01), `the stool stands at ${stool.x}`);
  push(21.55, 20, 4, 6);
  assert.ok(vase.x === 22 && vase.leanX > 0.05, 'the vase leans away');
  push(19, 15, 0, 240);
  assert.ok(!vase.alive && vase.leanX === 0);
  push(33, 20, 0, 2, 'social');
  assert.ok(stool.x === 18 && !site.hitsProp(18.35, 20, 0.01), 'and it is home again');
  const [{ bits }] = stir.litter;
  const [{ x: cx, z: cz }] = bits;
  for (let i = 0; i < 240; i++) stir.update((seconds += 1 / 60), 1 / 60, { x: i < 10 ? cx - 0.3 : 23, z: i < 10 ? cz : 7, speed: i < 10 ? 5 : 0, will: 0, way: { x: 1, z: 0 }, event: null, room: 'treasury' });
  assert.ok(bits.every((o) => !o.flies && o.y >= 0 && !site.isWall(Math.round(o.x), Math.round(o.z))) && Math.hypot(bits[0].x - cx, bits[0].z - cz) > 0.1, 'a coin jumps away and lies still');
  loose.things.forEach((t) => site.removeCollider(t.box));
  // what hangs: how far under its nail, on which wall
  assert.deepEqual([hangs(0), hangs(1.55), hangs(9), hangs(0.5, 0), hangs(0.5, Math.PI / 2), hangs(0.5, -Math.PI / 2)], [0, 31, 31, 42, 74, 138]);
}

// ---- r-life: the golden slime, the crow, the shadow, and the stroke it teaches
{
  const { corners, moveGold, newGold } = await import('../src/quests/slime.js');
  const { WAY, createCrow, createWait, route } = await import('../src/quests/crow.js');
  const { FEEL, LONG, WAIT, createShadow, dance, under } = await import('../src/quests/shadow.js');
  const { createHold } = await import('../src/stroke.js');
  const dt = 1 / 60;
  const news = () => {
    const all = { done: [], told: [] };
    return Object.assign(all, { has: (id) => all.done.includes(id), tell: (what, more) => all.told.push([what, more]), finish: (id) => all.done.push(id) });
  };

  // the slime: always in its room and never in a thing, quicker than who walks and slower than who runs
  const free = (x, z, r) => [-r, r].every((a) => [-r, r].every((b) => site.roomAt(Math.round(x + a), Math.round(z + b)) === 'entrance'));
  let stuck = 0;
  for (let i = 0; i < 12; i++) {
    const c = newGold(16 + random() * 8, 16 + random() * 7);
    const who = { x: 20, z: 20 };
    let [gone, flown] = [0, 0];
    for (let t = 0; t < 20; t += dt) {
      const from = { x: c.x, z: c.z };
      const said = moveGold(c, dt, who, free, random);
      const far = Math.hypot(c.x - who.x, c.z - who.z);
      if (c.hop && far < 3) (gone += Math.hypot(c.x - from.x, c.z - from.z)), (flown += dt);
      if (said === 'stuck') stuck++;
      assert.ok(free(c.x, c.z, 0.2) && c.y >= 0 && c.y < 0.6, `the golden slime at ${c.x}, ${c.z}`);
      if (far > 1) (who.x += ((c.x - who.x) / far) * 4.2 * dt), (who.z += ((c.z - who.z) / far) * 4.2 * dt);
    }
    assert.ok(gone / flown > 4 && gone / flown < 5.6, `it flees at ${gone / flown} tiles a second`);
  }
  assert.ok(stuck > 3, `a corner stops it: ${stuck} times in four minutes`);
  const lonely = newGold(20, 20);
  let alone = 0;
  while (moveGold(lonely, dt, { x: 32, z: 20 }, free, random) !== 'bored') alone += dt;
  assert.ok(alone > 24 && alone < 28, `it waits ${alone} seconds for somebody`);
  const tiles = Array.from({ length: 11 }, (_, i) => ({ x: 15 + i, z: 20 }));
  assert.ok(corners(tiles, { x: 20, z: 20 }, (x) => x > 20).every((p) => p.x < 18), 'it comes where nobody is looking');

  // the key of the katana: held down he spins once, tapped as quickly as one likes he never does
  const hold = createHold();
  const spins = (presses, down, every) => {
    let n = 0;
    for (let i = 0; i < presses; i++)
      for (let t = 0; t < every; t += dt) {
        if (t === 0) hold.press();
        if (t < down && t + dt >= down) hold.release();
        n += hold.update(dt);
      }
    return n;
  };
  assert.deepEqual([spins(20, 0.1, 0.15), spins(8, 0.3, 0.5), spins(1, 0.6, 1), spins(3, 2, 3)], [0, 0, 1, 3]);
  const round = { x: 0, z: 0, around: 1.7 };
  for (let a = 0; a < 6.3; a += 0.3) assert.ok(reaches(round, 1, Math.sin(a) * 1.9, Math.cos(a) * 1.9) && !reaches(round, 1, Math.sin(a) * 2.1, Math.cos(a) * 2.1), 'spinning he reaches all around');

  // the shadow: ten seconds in the light, not one less
  const ray = { x: 20, y: 1.18, z: 14.5, w: 0.42, h: 0.46, along: 'x', way: [0.9, -1.3, 3.4], slot: 0 };
  assert.ok(under(ray, 20.45, 16.2) && under(ray, 20.8, 17.6) && !under(ray, 20.45, 14.3) && !under(ray, 21.8, 16.2) && !under(ray, 20.9, 18.5));
  assert.deepEqual([dance(0), dance(LONG)], [{ away: 0, bow: 0, turns: 0 }, { away: 0, bow: 0, turns: 2 }]);
  assert.ok(dance(3.2).bow === 1 && dance(7).away === 1);
  const quests = news();
  const who = { x: 20.45, z: 16.2 };
  const body = createPlayer(models);
  body.root.position.set(who.x, 0, who.z);
  const stage = new Scene();
  stage.add(body.root);
  const shadow = createShadow({ scene: stage, world: { glows: { shafts: [ray] } }, grid: site, kit: models, cut: createCutaway(), bursts: { sparks() {} }, player: body, hero: who, quests });
  const twin = stage.children.at(-1);
  const stand = (seconds, more = {}) => {
    for (let t = 0; t < seconds; t += dt) shadow.update(0, dt, { playing: true, speed: 0, striking: false, room: 'entrance', camera: { position: { x: 20, y: 6, z: 26 } }, ...more });
  };
  stand(WAIT - 0.1);
  assert.ok(!twin.visible && FEEL < WAIT);
  stand(0.3);
  assert.ok(twin.visible, 'it lets go');
  stand(4);
  assert.ok(Math.hypot(twin.position.x - who.x, twin.position.z - who.z) > 1.2, 'and steps aside');
  stand(0.4, { speed: 4 });
  assert.ok(!twin.visible && !quests.done.length, 'who moves calls it back, and has learnt nothing');
  stand(WAIT - 0.2);
  assert.ok(!twin.visible, 'it starts again from the beginning');
  stand(LONG + 1);
  assert.deepEqual([twin.visible, quests.done, quests.told], [false, ['shadow'], [['whirl', undefined]]]);

  // the crow: it calls less and less often, waits for ever, and leads through the doors to its nest
  for (let i = 1; i < WAY.length; i++) {
    const flight = new CatmullRomCurve3(route(WAY[i - 1], WAY[i]).map((p) => new Vector3(p.x, p.y, p.z)), false, 'centripetal');
    for (const p of flight.getSpacedPoints(60).slice(0, -3)) assert.ok(p.y > 1.2 && site.isFloor(Math.round(p.x), Math.round(p.z)), `the crow flies into a wall at ${p.x}, ${p.z}`);
  }
  const wait = createWait();
  wait.start();
  const calls = [];
  for (let t = 0; t < 600; t += dt) if (wait.update(dt, 5) === 'call') calls.push([t, wait.loud]);
  assert.ok(calls.length < 14 && calls.every(([t, loud], i) => !i || (t - calls[i - 1][0] >= 12 && loud < calls[i - 1][1])), 'never more than one call in 12 seconds, each one quieter');
  assert.deepEqual([wait.update(dt, 2, true), wait.update(dt, 2)], [null, 'go'], 'it flies on when he is near, but not from its nest');

  const hides = createCutaway();
  for (const [x, z] of [[17, 17], [23, 17], [17, 22], [23, 22]]) hides.add(x, z, 0.46, 2);
  const [guest, goals, props] = [{ x: 20, z: 21 }, news(), { items: [] }];
  const crow = createCrow({ scene: new Scene(), world: { hidden: {} }, grid: site, kit: models, cut: hides, bursts: { pieces() {}, sparks() {} }, hero: guest, props, quests: goals, calm: { matches: false } });
  const view = new PerspectiveCamera(36, 1.7, 0.1, 60);
  view.position.set(20, 6, 30);
  view.lookAt(20, 0.5, 19);
  view.updateMatrixWorld();
  const live = (seconds, follows) => {
    for (let t = 0; t < seconds; t += dt) {
      crow.update(t, dt, { camera: view, room: site.roomAt(Math.round(guest.x), Math.round(guest.z)), playing: true });
      const [dx, dz] = [crow.here.x - guest.x, crow.here.z - guest.z];
      const far = Math.hypot(dx, dz);
      if (follows && crow.here.doing === 'stand' && far > 1.5) (guest.x += (dx / far) * 4 * dt), (guest.z += (dz / far) * 4 * dt);
    }
  };
  live(89);
  assert.equal(crow.here.step, -1, 'not before 90 seconds');
  live(200);
  assert.deepEqual([crow.here.step, crow.here.doing], [0, 'stand'], 'who does not follow finds it still there');
  live(60, true);
  assert.deepEqual([crow.here.step, crow.here.doing, props.items.length], [WAY.length - 1, 'stand', 1], 'it waits at the nest');
  props.items[0].action();
  live(3);
  assert.deepEqual([goals.done, goals.told.map(([what, { n }]) => [what, n]), props.items.length], [['crow'], [['coins', 20]], 0]);
}

// ---- the squares of the sea: index.html draws the ones of the home, whose own check has the same numbers, and they open from the bottom up in time
{
  const BLUES = ['#071b33', '#0a2a4a', '#0d3a61', '#124c79', '#1b6193', '#2b7aae'];
  const drawn = [];
  const c = { fillRect: () => drawn.push(BLUES.indexOf(c.fillStyle)) };
  const element = () => ({ style: {}, append() {}, animate() {}, getContext: () => c });
  const page = { documentElement: element(), body: element(), createElement: element, querySelector: element };
  const [, first] = readFileSync('index.html', 'utf8').match(/<script>([^]*?)<\/script>/);
  const run = (hash, reduced) => new Function('location', 'history', 'matchMedia', 'document', 'innerWidth', 'innerHeight', 'setTimeout', first)({ hash }, { replaceState() {} }, () => ({ matches: reduced }), page, 390, 664, () => {});
  run('#privacy', false);
  run('#sea', true);
  assert.equal(drawn.length, 0, 'only for who comes from the home, and not without movement');
  run('#sea', false);
  assert.deepEqual([0, 1, 2, 3, 16, 17].map((y) => drawn.slice(y * 8, y * 8 + 8).join('')), ['54344543', '53545443', '33344444', '24334234', '10010011', '10010010']);
  for (const luck of [0, 0.5, 1]) {
    for (let row = 0; row < 14; row++) {
      assert.ok(broken(0, row, 13.6, luck) <= 0 && broken(LONG, row, 13.6, luck) >= 4, `row ${row} is late`);
      assert.ok(!row || broken(0.3, row, 13.6, luck) >= broken(0.3, row - 1, 13.6, luck), 'the lower ones first');
    }
  }
}

// ---- the title screen: on every screen the name and PRESS START are whole, over the strip with the question
{
  const SETS = JSON.parse(readFileSync('src/title/sets.json', 'utf8'));
  const screens = [[390, 664, 3, 106], [390, 844, 3, 40], [360, 880, 3, 40], [320, 460, 2, 106], [360, 640, 3, 106], [750, 342, 3, 72], [844, 390, 3, 72], [667, 331, 2, 72], [568, 232, 2, 40], [820, 1080, 2, 74], [1024, 698, 2, 74], [1000, 600, 1, 74], [1440, 810, 1, 48], [1920, 1080, 1, 48], [3440, 1300, 1, 48], [1600, 480, 1, 48], [500, 900, 1, 106]];
  for (const [w, h, dots, strip] of screens) {
    const { name, k, W, H, roof, floor } = fit(w * dots, h * dots, 41 * dots, strip * dots);
    const { core, name: title, start } = SETS[name];
    const [top, words] = [title, start].map((p) => rowOf(p, p.y, core, roof, floor));
    const why = `${w}x${h}: ${name} x${k}, ${W}x${H}, ${roof} to ${floor}, name ${top}, words ${words}`;
    assert.ok(k >= 1 && W * k >= w * dots && H * k >= h * dots, why);
    assert.ok(title.w <= W && top + title.h < words && (words + start.h - 2) * k <= (h - strip) * dots, why);
    // the flags, 100 x 41, are in the corner: over the name on a tall screen (its letters begin at the fifth row), beside it on a wide one
    assert.ok(name === 'tall' ? (top + 5) * k >= 41 * dots : (W + title.w) * k <= (w - 100) * dots * 2, why);
  }

  // the lights wait for the game, then it says to press start; the picture opens in two halves
  const [drawn, places] = [[], []]; // which part of the sheet, and the row where the last one of each picture went: that is the one with the words
  let [alpha, strong] = [1, 1]; // how strong the last one is
  const g = new Proxy({}, { get: (_, what) => (what === 'canvas' ? {} : what === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : (...how) => what === 'drawImage' && ((strong = alpha), drawn.push(how.slice(1, 5).join()), places.push(how[6]))), set: (_, what, k) => (what === 'globalAlpha' && (alpha = k), true) });
  for (const [name, set] of Object.entries(SETS)) {
    const enter = (news) => {
      const one = createPainter({ getContext: () => g }, () => ({ getContext: () => g }), false, (what) => news.push(what.asked ? 'asked' : what));
      one.dress({ width: 9, height: 9 }, set);
      return one;
    };
    const news = [];
    const painter = enter(news);
    drawn.length = 0;
    painter.draw(0);
    assert.ok(!drawn.length, `${name}: nobody has said yet how large it is`);
    painter.resize(480, 270, 0, 254);
    const sees = (piece, t) => ((drawn.length = 0), painter.draw(t), set[piece].frames.some((f) => drawn.includes([...f, set[piece].w, set[piece].h].join())));
    painter.light(4);
    painter.say(0);
    painter.draw(0.1);
    assert.ok(!sees('torch', 0.2), `${name}: first the lanterns`);
    for (let t = 0.3; t < 1.9; t += 0.1) painter.draw(t);
    assert.ok(sees('torch', 1.9), `${name}: then the torches`);
    assert.ok(!sees('chest', 2) && !sees('start', 2.1), `${name}: the gold waits for the game`);
    painter.light(5);
    assert.ok(!sees('start', 2.2), `${name}: not before the last light`);
    for (let t = 2.3; t < 4; t += 0.1) painter.draw(t);
    assert.ok(sees('start', 4), `${name}: then it says to press start`);
    // the question is answered: the picture goes down with the strip, a bit at a time
    const at = (t) => ((drawn.length = 0), painter.draw(t), places.at(-1));
    drawn.length = 0;
    painter.resize(480, 270, 0, 264);
    assert.ok(drawn.length, `${name}: a new size empties the canvas, and nobody sees it empty`);
    const way = [4.1, 4.2, 4.3, 4.4, 4.5, 4.6].map(at);
    assert.ok(way[0] < way[1] && way.at(-2) === way.at(-1), `${name}: ${way}`);
    // somebody presses it before the game is all there: the words answer at once, and flash no more than three times a second
    painter.press();
    const answer = Array.from({ length: 24 }, (_, i) => (painter.draw(4.65 + i / 24), strong));
    const flashes = answer.filter((k, i) => k > answer[i - 1]).length;
    assert.ok(answer[0] < 0.5 && flashes > 1 && flashes < 4, `${name}: ${answer}`);
    painter.cut();
    for (const t of [5.7, 6]) painter.draw(t);
    assert.deepEqual(news, ['shown', 'asked', 'shown'], `${name}: once for each size, and once when one can read the words`);
    drawn.length = 0;
    painter.draw(6.4);
    assert.ok(drawn.length === 2 && !drawn.includes('0,0') && drawn[0] !== drawn[1], `${name}: the two halves go away`);
    for (let t = 6.5; t < 6.8; t += 0.1) painter.draw(t);
    assert.equal(news.pop(), 'gone', `${name}: the picture has opened`);
    // somebody touches it in the dark: all the lights at once, and the words
    const told = [];
    const dark = enter(told);
    dark.resize(480, 270, 0, 254);
    dark.light(5);
    dark.say(0);
    dark.draw(7);
    assert.deepEqual(told, ['shown'], `${name}: it is dark`);
    dark.hurry();
    dark.draw(7.001);
    assert.deepEqual(told, ['shown', 'asked'], `${name}: a touch, and one can read the words`);
  }
}

// ---- the link previews: the picture is there, as big as the page says, and no chat finds it too heavy
{
  const page = readFileSync('index.html', 'utf8');
  const says = (name) => page.match(new RegExp(`(?:property|name)="${name}" content="([^"]+)"`))[1];
  assert.equal(says('og:image'), says('twitter:image'));
  const png = readFileSync(says('og:image').match(/\/main\/([^?]+)/)[1]);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [+says('og:image:width'), +says('og:image:height')], 'size of the picture');
  assert.ok(png.length < 400e3, `${png.length} bytes`);
}

console.log('check ok');
