// npm run check : what the browser may remember, the two languages of the legal texts, the camera and what it hides (no browser needed)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEGAL, PAGES } from '../src/legal.js';
import { createStore } from '../src/store.js';
import { PITCH, glide, heading, place, snap, turn } from '../src/camera.js';
import { castFloor, covers, createCutaway, stands, wallSides } from '../src/cutaway.js';
import { buildGrid, sees } from '../src/map.js';
import { createPace } from '../src/render.js';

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

// no wall that stands is ever between the camera and the hero
const grid = buildGrid();
assert.equal(wallSides().length, 22);
for (let z = 0; z < 27; z++)
  for (let x = 0; x < 41; x++)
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

// lamps do not shine through walls
assert.ok(sees(grid, 17.75, 15.05, 17, 18) && sees(grid, 17.75, 15.05, 17, 14), 'the floor and the wall it hangs on');
assert.ok(!sees(grid, 17.75, 15.05, 17, 11) && !sees(grid, 17.75, 15.05, 9, 16), 'not the rooms behind');

// slow machines: bigger pixels if they help, else as before
const run = (seconds) => {
  const pace = createPace();
  for (let i = 0; i < 2000; i++) pace.watch(seconds(pace.extra));
  return pace.extra;
};
assert.deepEqual([run(() => 1 / 60), run((extra) => 0.05 / (extra + 1)), run((extra) => 0.09 / (extra * 0.3 + 1)), run(() => 1 / 30)], [0, 1, 2, 0]);

console.log('check ok');
