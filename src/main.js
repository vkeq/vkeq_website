import * as THREE from 'three';
import { buildGrid, findPath, sees, SPAWN } from './map.js';
import { createEngine, createTrial, pixelSize, speck, time as clock } from './render.js';
import { loadKit } from './kit.js';
import { createCutaway, castFloor } from './cutaway.js';
import { createCamera, heading, place, snap, enter, TITLE } from './camera.js';
import { buildWorld } from './world.js';
import { buildProps } from './props.js';
import { createPlayer } from './player.js';
import { createHints } from './hud.js';
import { SHOW } from './rooms/columns.js';
import { buildShrine } from './rooms/shrine.js';
import { createBursts } from './burst.js';
import { createAction } from './action.js';
import { REACH } from './stroke.js';
import { createDeck } from './verses.js';
import { askSounds, initAudio, prepareAudio, wakeAudio, sfx, ambient, expect, toggleMusic, toggleSfx, audioPrefs } from './audio.js';
import * as UI from './ui.js';
import { labels } from './voxel.js';
import { t, onLangChange } from './i18n.js';
import { IS_DRAFT } from './config.js';
import { device, onDeviceChange, haptic } from './device.js';
import { createJoystick } from './joystick.js';
import { ROLL, arriving, createWalk } from './walk.js';
import { createQuests } from './quests/index.js';
import { createSeals } from './quests/seals.js';
import { createSlime } from './quests/slime.js';
import { createCrow } from './quests/crow.js';
import { createShadow } from './quests/shadow.js';
import { createBlade } from './quests/blade.js';
import { createStir } from './stir.js';
import { showSky } from './telescope.js';
import { showPlaque, showQuests } from './questbook.js';
import { CUT } from './title/painter.js';

const $ = (s) => document.querySelector(s);

const WALK_SPEED = 4.2;
const RUN_SPEED = 5.6;
const ENTER = 1.6; // seconds from the title screen to the game, once the picture opens
const LUNGE = 1.6; // tiles a second, until the blade passes: a small step into each stroke
const LABEL_FAR = 7.5; // tiles: farther than this a label is not shown
const LEAN = 0.15; // how much closer the camera comes while something opens
// which sound a category of anecdotes makes when you ask for "another one"
const FACT_SOUND = { oil: 'barrel', futures: 'crate', gold: 'gold', books: 'shelf', trading: 'pc' };
const WHITE = new THREE.Color('#ffffff');
const [UP, DOWN, LEFT, RIGHT] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const WAYS = { w: UP, arrowup: UP, s: DOWN, arrowdown: DOWN, a: LEFT, arrowleft: LEFT, d: RIGHT, arrowright: RIGHT };
const TWICE = 250; // milliseconds between two presses of the same direction: a roll
const FLOOR_SOUND = { entrance: 'stone', bio: 'wood', treasury: 'gold', social: 'crystal', shrine: 'grass' }; // the others are of stone

const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
/** Between two long pieces of work: the title screen is drawn, a finger is heard (it takes some milliseconds to come through; not after the press that starts the game). A page that nobody looks at has no frames to wait for. */
const breathe = () => Promise.race([new Promise((done) => requestAnimationFrame(() => setTimeout(done, $('#start').ariaBusy ? 8 : 24))), wait(0.1)]);

/** Makes the game, behind the title screen: see `title` in title.js. */
export async function boot(title) {
  // none of this needs the 3D world: the legal sections open even where the game cannot start
  UI.initPanel();
  UI.initLangSwitch();
  UI.initLegal();

  // Pixel font must be ready before we rasterise the voxel title and canvas text.
  const [kit] = await Promise.all([
    loadKit().catch((e) => console.error(e)),
    Promise.race([Promise.all([document.fonts.load('8px "Press Start 2P"'), document.fonts.load('600 16px "Pixelify Sans"')]), wait(2.5)]).catch(() => {}),
    Promise.race([title.drawn, wait(2)]), // the 3D keeps the whole browser busy: nobody would see the lights come on, and the sea would stay half open
  ]);
  const canvas = $('#game');
  let engine = null;
  try {
    engine = kit && createEngine(canvas);
  } catch (e) {
    console.error(e);
  }
  if (!engine) return title.is(kit ? 'unable' : 'broken');
  title.light(4);
  askSounds();
  await breathe();

  // ---------------- Renderer ----------------
  const { renderer } = engine;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.04, 0.058, 0.18); // the mist on the lake at the horizon: the rest of the cave follows from it

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 140);
  let farther = 1; // narrow screens see the hero from farther away
  let renderHeight = 1;
  let [wide, tall] = [1, 1]; // the window, kept here: some browsers lay the whole page out again to answer
  const trial = createTrial();

  // Photo mode (used only by the scripts that make README images): fixed camera, no UI.
  const photo = { pixelScale: 0, camera: null, hideUI: false };

  let resized = false; // the canvas is empty since then
  function resize() {
    resized = true;
    const w = (wide = window.innerWidth);
    const h = (tall = window.innerHeight);
    const density = window.devicePixelRatio || 1;
    const size = photo.pixelScale || pixelSize(w, h, density, trial.coarser) / density; // of a game pixel, in CSS pixels
    const renderWidth = Math.ceil(w / size);
    renderHeight = Math.ceil(h / size);
    engine.resize(renderWidth, renderHeight);
    canvas.style.width = `${renderWidth * size}px`; // a hair over the edge of the window, so that every pixel is whole
    canvas.style.height = `${renderHeight * size}px`;
    camera.aspect = renderWidth / renderHeight;
    // portrait screens: wider lens + camera pulled back so the room still fits
    const portrait = camera.aspect < 1;
    camera.fov = portrait ? 50 : 36;
    farther = portrait ? 0.62 / Math.max(0.5, camera.aspect) : 1;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  onDeviceChange(resize);
  resize();
  engine.quality(device.phone ? 'low' : 'high');

  // ---------------- World ----------------
  const grid = buildGrid();
  const cut = createCutaway();
  const world = buildWorld(scene, grid, kit, cut);
  title.light(5);
  /** Between two long pieces of work: the card begins to make the programs of what is new, draws a few things for the first time, and see breathe() */
  const rest = () => (engine.prepare(scene), engine.rehearse(scene, camera), breathe());
  /** The same, until `all` says that it is done, but not for ever: some cards take their time. Meanwhile the title goes on, and who presses start is heard. */
  const ready = async (all) => {
    await rest();
    for (let n = 0; n < 200 && !all(); n++) await breathe();
  };
  await rest();

  const player = createPlayer(kit);
  player.root.scale.setScalar(1.12);
  scene.add(player.root);
  // a warm light that follows the hero on the side we see, so every corner stays readable
  const lantern = new THREE.PointLight('#ffe2b8', 6.5, 5.5);
  lantern.userData.own = true;
  scene.add(lantern);
  const pos = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
  player.root.position.copy(pos);

  // First the gesture, the sound and the lid that lifts, then the panel. One at most is on its way: { it, at, open, drop, lean }.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let coming = null;
  const after = (ms, show, lean = 1) => (...args) => {
    if (calm.matches) return show(...args);
    coming = { at: performance.now() + ms, open: () => show(...args), drop: args[0], lean };
  };
  function openNow() {
    const { open } = coming;
    coming = null;
    open();
  }
  /** Whoever walks away wants no panel. The chest hears it as if its panel had been closed. */
  function letGo() {
    if (typeof coming?.drop === 'function') coming.drop();
    coming = null;
  }

  const verse = createDeck();
  const quests = createQuests();
  const actions = {
    welcome() {
      hints.done('board');
      UI.showWelcome(goTo, quests.has('shadow'));
    },
    bio: after(250, UI.showBio),
    performance: after(650, UI.showPerformance),
    payouts: after(SHOW, UI.showPerformance, -1), // the first time: the columns of coins rise, and the camera steps back to show them all
    recast: () => engine.recast(scene),
    social: after(250, UI.showSocial),
    allSocials: after(250, UI.showAllSocials),
    fact: (cat) => UI.showFact(cat, () => sfx[FACT_SOUND[cat]]?.()),
    verse: after(250, () => UI.showVerse(verse(), verse)),
    // the game on the PC is loaded when somebody uses it; without a connection the PC tells an anecdote, like the shelves
    pc() {
      const load = import('./pc.js').then(({ showPC }) => () => showPC(sfx, () => quests.finish('tape', nearest)), () => () => actions.fact('trading'));
      after(250, async () => {
        const show = await load;
        if (nearest?.id === 'pc' && !UI.isPanelOpen()) show(); // not if it took long and the visitor went elsewhere
      })();
    },
    // the golden katana: taken, or put back
    gild(on) {
      action.gild(on);
      player.play('cheer', 1.3);
    },
    gaze: after(250, showSky),
    /** For something heavy that moves in a room: what flies from it (burst.js), a jolt of the picture, the view that turns to it (BEST in camera.js). */
    get bursts() {
      return bursts;
    },
    feel: (jolt) => action.feel(jolt),
    // at the anvil: a tool in his hand, the katana he has made, and what he carried before
    wield: (tool) => action.wield(tool),
    forge: (look) => action.forge(look),
    wear: () => action.wear(),
    show: (side) => view.show(side),
    plaque: after(250, (id) => showPlaque(id, quests)),
    questbook: after(250, () => showQuests(quests)),
    /** Somebody has found the way into a secret room (its id). `silent`: it was open already in another visit. */
    open(id, silent) {
      if (grid.knows({ to: id })) return;
      grid.open(id);
      if (!silent) expect(id);
      world.reveal(id, silent);
      items.push(...(props.secret[id] ?? shrine.items));
      engine.recast(scene);
      minimap.refresh();
      if (!silent) UI.toast(t('secretFound'));
    },
  };
  const bursts = createBursts(scene);

  // ---------------- PRESS START ----------------
  // The rooms are made behind the title, while one reads it. Who presses before they are all there is heard at once, and comes in as soon as they are.
  await rest();
  title.is('ready');
  let started = false;
  let dark = true;
  let press;
  const wanted = new Promise((ok) => {
    press = async (e) => {
      if (title.hurry()) return; // first: making the sounds can take a moment
      wakeAudio(); // now: a browser lets sounds begin only while it hears a finger
      if (dark && e.timeStamp < (await title.asked)) return void (dark = false); // nobody could read PRESS START yet: it has brought the lights, the next one starts
      title.pressed();
      initAudio();
      ok();
    };
  });
  $('#intro').addEventListener('click', (e) => e.target.closest('.intro-foot') || press(e));
  window.addEventListener('keydown', (e) => {
    // unless a panel is open or the focus is on another control, which wants the key for itself
    if (started || !['Enter', ' '].includes(e.key) || UI.isPanelOpen() || e.target.closest?.('a, button:not(#start)')) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // or the same key is the first one of the game too
    if (!e.repeat) press(e); // held down since the dark it is no new one
  });
  await breathe(); // the page takes its own words away: the picture has them now
  prepareAudio();
  await breathe();

  // ---------------- Rooms ----------------
  const props = await buildProps(scene, grid, world, kit, actions, quests, bursts, rest);
  world.finish();
  await rest();
  const items = props.items;
  const shrine = buildShrine({ scene, world, grid, kit, bursts, actions });
  await rest();
  // whoever comes and goes for a quest. Each has update(seconds, dt, now), and strike(hero, facing) and around() if the katana can touch it
  const life = [createSeals, createSlime, createCrow, createShadow, createBlade].map((make) => make({ scene, world, grid, kit, cut, bursts, player, hero: pos, props, actions, quests, calm }));
  const action = createAction({
    scene, camera, world, kit, grid, cut, player, hero: pos, props, shrine, bursts, look: engine.look.light, lantern, calm, life, quests,
    changed: () => engine.recast(scene),
    coins(n, at, goal, grown) {
      UI.takeCoin(n, onScreen(at.x, at.y, at.z), goal, calm.matches);
      if (grown) UI.toast(t('hoard'));
    },
    opened() {
      actions.open('shrine');
      quests.finish('garden', shrine.target(pos));
    },
  });
  life.push(createStir({ scene, kit, grid, props, bursts, breakables: action.breakables, calm, changed: actions.recast }));
  quests.on('done', ({ id }) =>
    setTimeout(() => {
      sfx.trophy();
      haptic(30);
      UI.toast(t('trophyWon')(t('quests')[id][0]));
      if (id === 'shadow') UI.toast(t('whirl')[device.touch ? 0 : 2], 3.6); // how to do what he has just learnt
    }, 1700), // after the name of the passage it has opened
  );

  // Click marker
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.3, 4),
    new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.9, depthWrite: false }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.rotation.z = Math.PI / 4;
  marker.visible = false;
  scene.add(marker);
  await ready(() => (engine.rehearse(scene, camera), engine.ready())); // it tries those that are made, while it makes the others

  engine.settle(scene, (lamp, x, z) => sees(grid, lamp.x, lamp.z, x, z));
  // phones take the graphics away from a page left in the background: three.js brings all back but what is drawn only once
  canvas.addEventListener('webglcontextrestored', () => (engine.recast(scene), engine.warm(scene, camera, player.root.position)));
  grid.seal();

  UI.initHUD();
  $('#draft-badge').hidden = !IS_DRAFT;
  const minimap = UI.createMinimap(grid, items);
  // what was found in another visit stays found
  for (const [quest, room] of Object.entries({ garden: 'shrine', statues: 'forge', seals: 'observatory' })) if (quests.has(quest)) actions.open(room, true);
  // and its sounds are loaded when he is next door
  quests.on('room', (id) => ({ treasury: ['shrine', 'forge'], trophies: ['observatory'] })[id]?.forEach((to) => grid.knows({ to }) && expect(to)));

  // ---------------- World labels (HTML, anchored to 3D objects) ----------------
  const labelLayer = document.createElement('div');
  labelLayer.id = 'labels';
  document.body.appendChild(labelLayer);
  const labelEls = labels.map((o) => {
    const d = document.createElement('div');
    d.className = 'wlabel';
    // the colour of the brand, lighter if it is too dark for a word: at least 7 to 1 on the line around the letters
    const color = new THREE.Color(o.userData.label.color);
    while (color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722 < 0.36) color.lerp(WHITE, 0.1);
    d.style.color = color.getStyle();
    labelLayer.appendChild(d);
    return d;
  });
  const LEADS = { 'labels.toTreasury': 'treasury', 'labels.toLibrary': 'bio', 'labels.toPortals': 'social', 'labels.toTrophies': 'trophies' };
  const labelSizes = [];
  let inside = null; // the room the hero is in
  const labelText = (o, i) => {
    const l = o.userData.label;
    // a sign over a door says the room behind it: seen from there, the way back
    const to = LEADS[l.key];
    const text = to ? t('rooms')[to === inside ? 'entrance' : to] : l.key ? t(l.key) : l.text;
    labelEls[i].textContent = l.way === '→' ? `${text} →` : l.way ? `${l.way} ${text}` : text;
    labelSizes[i] = [labelEls[i].offsetWidth / 2, labelEls[i].offsetHeight / 2];
  };
  const labelTexts = () => labels.forEach(labelText);
  labelTexts();
  onLangChange(labelTexts);
  const lv = new THREE.Vector3();
  let taken = []; // where buttons and minimap are: no label and no prompt goes there
  const sign = $('#hint');
  const onBoard = () => !sign.hidden && sign.dataset.hint === 'board';
  function updateLabels() {
    labelLayer.hidden = !started || photo.hideUI;
    if (!started) return;
    const room = grid.roomAt(Math.round(pos.x), Math.round(pos.z)) ?? inside;
    if (room !== inside) {
      inside = room;
      labelTexts();
    }
    lv.set(pos.x, 0.8, pos.z).project(camera);
    const [heroX, heroY] = [lv.x * camera.aspect, lv.y];
    labels.forEach((o, i) => {
      const el = labelEls[i];
      lv.setFromMatrixPosition(o.matrixWorld);
      const dist = Math.hypot(lv.x - pos.x, lv.z - pos.z);
      lv.project(camera);
      let shown = lv.z < 1 && dist < LABEL_FAR;
      // the "press E" prompt replaces the label of the object you are standing at
      if (nearest && !UI.isPanelOpen() && Math.hypot(o.position.x - nearest.x, o.position.z - nearest.z) < 1.3) shown = false;
      if (o.userData.label.key === 'labels.welcome' && onBoard()) shown = false; // the gold sign is over the board, in place of its name
      const [w, h] = labelSizes[i];
      const y = Math.round((-lv.y * 0.5 + 0.5) * tall);
      const there = (lv.x * 0.5 + 0.5) * wide;
      const x = Math.round(THREE.MathUtils.clamp(there, w + 8, wide - w - 8)); // whole at the edge of the screen
      if (Math.abs(there - x) > w || taken.some((b) => x + w > b.left - 8 && x - w < b.right + 8 && y + h > b.top - 8 && y - h < b.bottom + 8)) shown = false;
      // A sign that is there can be read: it comes and goes (style.css), but does not get paler with the distance.
      // Only touch the DOM when something actually changed.
      const op = shown ? '1' : '0';
      if (el.style.opacity !== op) el.style.opacity = op;
      if (!shown) return;
      // signs: the arrow says where the passage is on the screen now
      const { label } = o.userData;
      if (label.arrow) {
        const [dx, dy] = [lv.x * camera.aspect - heroX, lv.y - heroY];
        const way = Math.abs(dx) > Math.abs(dy) * 1.3 ? (dx > 0 ? '→' : '←') : dy > 0 ? '↑' : '↓';
        if (way !== label.way) {
          label.way = way;
          labelText(o, i);
        }
      }
      const tr = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      if (el.style.transform !== tr) el.style.transform = tr;
    });
  }

  // ---------------- Movement helpers ----------------
  const R = 0.27;
  // walls are whole tiles; props use their exact box footprint (so you can brush past them)
  const collides = (x, z) =>
    grid.isWall(Math.round(x - R), Math.round(z - R)) ||
    grid.isWall(Math.round(x + R), Math.round(z - R)) ||
    grid.isWall(Math.round(x - R), Math.round(z + R)) ||
    grid.isWall(Math.round(x + R), Math.round(z + R)) ||
    grid.hitsProp(x, z, R);

  function lineClear(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 4);
    for (let i = 0; i <= n; i++) if (collides(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
    return true;
  }
  // Line-of-sight smoothing of a grid path (string pulling)
  function smooth(route) {
    const out = [];
    let i = 0;
    let from = { x: pos.x, z: pos.z };
    while (i < route.length - 1) {
      let j = route.length - 1;
      while (j > i + 1 && !lineClear(from.x, from.z, route[j].x, route[j].z)) j--;
      out.push({ ...route[j] });
      from = route[j];
      i = j;
    }
    if (!out.length) out.push({ ...route[route.length - 1] });
    return out;
  }

  const walk = createWalk();
  let path = null;
  let pendingItem = null;
  function showMarker(x, z) {
    marker.position.set(x, 0.06, z);
    marker.visible = true;
    marker.userData.t = 0;
  }
  function stopPath() {
    path = null;
    pendingItem = null;
    marker.visible = false;
  }
  function goToItem(it) {
    const route = findPath(grid, Math.round(pos.x), Math.round(pos.z), (x, z) => Math.hypot(x - it.x, z - it.z) < it.radius - 0.15);
    if (!route) return;
    path = smooth(it.stand ? [...route, it.stand] : route); // `stand`: the exact place in front of it
    pendingItem = it;
    const last = path[path.length - 1];
    showMarker(last.x, last.z);
    if (route.length <= 1 && !it.stand) arrive();
  }
  function goTo(id) {
    const it = items.find((i) => i.id === id);
    if (!it) return;
    if (Math.hypot(pos.x - it.x, pos.z - it.z) < it.radius) interact(it);
    else goToItem(it);
  }
  function playItemSound(it) {
    const [name, ...more] = typeof it.sound === 'function' ? it.sound() : [it.sound];
    sfx[name]?.(...more, it);
  }
  /** Head over heels, `right` and `down` as the visitor sees them. */
  function roll(right, down) {
    const { x, z } = heading(right, down, view.view.yaw);
    if (UI.isPanelOpen() || action.busy || !walk.roll(x, z)) return;
    stopPath();
    letGo();
    action.release();
    if (!calm.matches) player.roll(ROLL.time); // or else it is a quick step
    sfx.roll(pos);
    quests.tell('roll', { x: pos.x, z: pos.z });
  }
  let later = null; // what was asked for during a roll waits until he is on his feet
  function swing(at, held) {
    if (walk.rolling) return void (later = () => swing(at));
    initAudio();
    stopPath();
    action.swing(at, held);
    hints.done('strike');
  }
  function interact(it) {
    if (it.breaks) return swing(it);
    if (walk.rolling) return void (later = () => (Math.hypot(pos.x - it.x, pos.z - it.z) < it.radius ? interact(it) : goToItem(it)));
    if (coming?.it === it) return openNow(); // a second press is for who is in a hurry
    letGo();
    initAudio();
    haptic(12);
    keys.clear();
    joystick.reset();
    view.drop();
    stopPath();
    walk.stop();
    player.face(it.x - pos.x, it.z - pos.z);
    player.play('use', 1.4);
    playItemSound(it);
    it.action();
    if (coming) coming.it = it;
  }
  function arrive() {
    const it = pendingItem;
    stopPath();
    if (it) interact(it);
  }

  // ---------------- Input ----------------
  const keys = new Set();
  let opened = 0; // when the title is out of the way
  let pressed = { t: -TWICE }; // the last direction, and when
  const joystick = createJoystick($('#stick'), canvas, { onStart: () => (initAudio(), stopPath()), tap, flick: roll });

  window.addEventListener('keydown', (e) => {
    if (!started || UI.isPanelOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if ((k === ' ' || k === 'enter') && e.target.closest?.('a, button')) return; // that button is chosen with the keyboard
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (k === ' ') return (e.repeat && quests.has('shadow')) || swing(null, true); // who knows the spinning stroke holds it down
    if (k === 'e' || k === 'enter') {
      if (nearest && !e.repeat) interact(nearest);
      return;
    }
    if (k === 'm') {
      UI.showMenu(goTo, grid.knows);
      return;
    }
    if (k === 'escape') return letGo();
    keys.add(k);
    const way = WAYS[k];
    if (!way) return;
    stopPath();
    if (e.repeat) return;
    if (way === pressed.way && e.timeStamp - pressed.t < TWICE) roll(...way);
    pressed = { way, t: e.timeStamp };
  });
  window.addEventListener('keyup', (e) => (keys.delete(e.key.toLowerCase()), e.key === ' ' && action.release()));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('click', (e) => {
    if (!started) return;
    initAudio(); // also after a call that has stopped the sound
    if (e.detail) e.target.closest('#hud button, #lang button')?.blur(); // used with the mouse, a button does not keep the space bar for itself
  }, true);

  const raycaster = new THREE.Raycaster();
  raycaster.layers.enableAll();
  const ndc = new THREE.Vector2();
  const view = createCamera(canvas, { busy: () => !started || UI.isPanelOpen(), tap, stick: joystick });
  canvas.addEventListener('pointerdown', () => started && initAudio());

  // How far from the camera does a ray touch a barrel, a vase or the flame of a torch? Something may be allowed around it: fingers are wide.
  // `finger`: half of what they need, one tile from the camera.
  function reach({ x, z, r, top = 0.6 }, o, d, finger) {
    for (let y = top; y >= top - 0.6; y -= 0.1) {
      const k = (y - o.y) / d.y;
      if (k > 0 && Math.hypot(o.x + d.x * k - x, o.z + d.z * k - z) < (finger ? Math.max(r + 0.08, finger * k) : r)) return k;
    }
    return Infinity;
  }
  // A tap (or a click) goes there, or to the object under the finger. Turning the view is in camera.js.
  function tap(x, y) {
    if (performance.now() < opened) return; // the picture is still opening: start was pressed twice
    if (coming?.lean < 0) return openNow(); // the columns rise only once, but not everybody wants to look at them
    // a word leads to its own thing, not to what is behind it: the gold sign over the board, and the names in the air
    const on = (el) => ((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom)(el.getBoundingClientRect());
    const word = onBoard() && on(sign) ? board : labels.find((_, i) => labelEls[i].style.opacity === '1' && on(labelEls[i]))?.position;
    const named = word && items.find((i) => Math.hypot(i.x - word.x, i.z - word.z) < 1.5);
    if (named) return goTo(named.id);
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const { origin, direction } = raycaster.ray;
    const floor = castFloor(origin, direction, grid, cut.tall);
    for (const h of raycaster.intersectObjects(items.map((i) => i.hit), true)) {
      if (floor?.wall && h.distance > floor.t) break; // it is behind a wall that stands
      const it = items.find((i) => {
        for (let o = h.object; o; o = o.parent) if (o === i.hit) return true;
        return false;
      });
      if (it) return goToItem(it);
    }
    let thing = null;
    for (const finger of [0, (44 / window.innerHeight) * Math.tan((camera.fov * Math.PI) / 360)]) { // exactly there, or else a bit beside: 44 pixels
      let near = floor?.wall ? floor.t : Infinity; // not what is behind a wall that stands
      for (const o of action.things) {
        const k = o.gone ? Infinity : reach(o, origin, direction, finger);
        if (k < near) [thing, near] = [o, k];
      }
      if (thing) break;
    }
    if (thing) {
      const it = { x: thing.x, z: thing.z, radius: REACH + 0.15, breaks: true };
      return Math.hypot(pos.x - it.x, pos.z - it.z) < it.radius ? interact(it) : goToItem(it);
    }
    if (!floor) return;
    const cx = Math.round(floor.x);
    const cz = Math.round(floor.z);
    if (grid.isBlocked(cx, cz)) return;
    const route = findPath(grid, Math.round(pos.x), Math.round(pos.z), (x, z) => x === cx && z === cz);
    if (route) {
      path = smooth([...route, { x: floor.x, z: floor.z }]); // with the exact point: smooth() looks if the way to it is clear
      pendingItem = null;
      showMarker(floor.x, floor.z);
    }
  }

  // Nothing enlarges the page: Safari did it while one played, all the pixels grew and there was no way back.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.touches.length > 1 && e.cancelable && e.preventDefault(), { passive: false });

  // ---------------- HUD buttons ----------------
  const btnAction = $('#btn-action');
  btnAction.addEventListener('click', () => nearest && interact(nearest));
  // the floating "press E" prompt is a button too (handy on touch screens)
  const prompt = $('#prompt');
  prompt.addEventListener('click', () => nearest && !UI.isPanelOpen() && interact(nearest));
  // The browser sends no click to a second finger, and here a thumb is often on the joystick: they answer when the finger leaves them.
  for (const b of [btnAction, prompt, $('#btn-menu')])
    b.addEventListener('touchend', (e) => {
      if (e.cancelable) e.preventDefault();
      if ([...e.changedTouches].some((t) => b.contains(document.elementFromPoint(t.clientX, t.clientY)))) b.click();
    });
  // the stroke answers when the finger comes down, not when it leaves
  const btnStrike = $('#btn-strike');
  btnStrike.addEventListener('pointerdown', (e) => {
    if (UI.isPanelOpen()) return;
    swing(null, true);
    btnStrike.setPointerCapture?.(e.pointerId); // wherever the finger goes, the button hears when it leaves
    btnStrike.animate?.({ scale: [0.84, 1] }, 160);
  });
  btnStrike.addEventListener('lostpointercapture', action.release);
  btnStrike.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // two quick strokes are not a double tap
  btnStrike.addEventListener('click', (e) => !e.detail && swing()); // chosen with a key or a screen reader
  $('#btn-menu').addEventListener('click', () => {
    sfx.ui();
    UI.showMenu(goTo, grid.knows);
  });
  const btnMusic = $('#btn-music');
  const btnSfx = $('#btn-sfx');
  const lit = (button, on) => (button.classList.toggle('off', !on), button.setAttribute('aria-pressed', on));
  lit(btnMusic, audioPrefs().music);
  lit(btnSfx, audioPrefs().sfx);
  btnMusic.addEventListener('click', () => lit(btnMusic, toggleMusic()));
  btnSfx.addEventListener('click', () => {
    lit(btnSfx, toggleSfx());
    sfx.ui();
  });

  // ---------------- Start ----------------
  async function start() {
    started = true;
    title.leave();
    opened = performance.now() + CUT.end * 1000;
    const [line, open] = [wait(CUT.line), wait(CUT.open)]; // from now, like the picture
    $('#hud').hidden = false; // behind the title, like all the game
    taken = UI.hudBoxes();
    UI.roomToast('entrance');
    minimap.revealRoom('entrance');
    const heard = initAudio();
    setTimeout(() => sfx.room('entrance'), ENTER * 900); // while the camera comes down: by then the recording is here
    if (!calm.matches) {
      // the blade rings when its line crosses the title. Then he strikes: that opens the picture, and there he is. A device may be late with its first sound
      let struck = 0;
      Promise.all([heard, line]).then(() => (struck ? performance.now() - struck < 300 && sfx.slash() : sfx.raise()));
      await open;
      struck = performance.now();
      action.swing();
      await wait(CUT.end - CUT.open);
    }
    player.face(-Math.sin(view.view.yaw), -Math.cos(view.view.yaw)); // from the visitor to the dungeon
    // when the camera is there the notice board opens by itself, where there is room for it; fingers get the hints, one at a time
    if (device.touch) return;
    await wait(calm.matches ? 0.3 : 1.2);
    if (UI.isPanelOpen() || coming) return;
    sfx.board();
    actions.welcome();
  }

  // ---------------- Loop ----------------
  let nearest = null;
  let currentRoom = 'entrance';
  const camTarget = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let entering = (CUT.hold - CUT.open) / ENTER; // from 0, the view behind the title, to 1, the one of the game. It waits until the picture opens
  let lean = 0; // 1 = as close as it comes to what is opening
  const hints = createHints();
  const board = items.find((it) => it.id === 'welcome');
  let shown = { x: pos.x, z: pos.z }; // where the hero is drawn
  let frames = 0;
  const timer = new THREE.Timer();
  let stuckFrames = 0;

  /** Where a point of the dungeon is on the screen. `tmp.z` over 1: behind the camera. */
  function onScreen(x, y, z) {
    tmp.set(x, y, z).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * wide, y: (-tmp.y * 0.5 + 0.5) * tall };
  }

  function surfaceAt(x, z) {
    const cx = Math.round(x);
    const cz = Math.round(z);
    if (props.rugCells.has(`${cx},${cz}`)) return 'rug';
    return FLOOR_SOUND[grid.roomAt(cx, cz)] || 'stone';
  }

  function frame() {
    requestAnimationFrame(frame);
    timer.update();
    const real = Math.min(timer.getDelta(), 0.05);
    const dt = real * action.pace(); // the game almost stops for the moment of a blow
    const time = timer.getElapsed();
    clock.value = time;
    if (title.covers && trial.over && frames) return; // nobody would see it
    // once the camera is down and the hero has taken a step, the picture never changes
    const trying = (entering < 1 || (pos.x === SPAWN.x && pos.z === SPAWN.z)) && !photo.pixelScale && !trial.over && !$('#sea');
    if (trying && trial.watch(timer.getDelta(), title.covers ? 1 / 38 : 1 / 28)) resize(); // who is in the game already sees the picture change: only a slow one is worth it

    // ---- movement (keyboard has priority over click-to-walk) ----
    let mx = 0;
    let mz = 0;
    let top = RUN_SPEED;
    const striking = action.busy;
    if (striking) {
      if (action.rising && entering === 1) [mx, mz] = [Math.sin(player.facing), Math.cos(player.facing)]; // the stroke that opens the game takes him nowhere: on a phone the sign of the board would be out of sight
    } else if (started && !UI.isPanelOpen()) {
      if (keys.has('w') || keys.has('arrowup')) mz -= 1;
      if (keys.has('s') || keys.has('arrowdown')) mz += 1;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      const stick = joystick.read();
      if (!mx && !mz && stick.mag > 0) {
        mx = stick.x;
        mz = stick.y;
        if (path) stopPath();
      }
      if (mx || mz) ({ x: mx, z: mz } = heading(mx, mz, view.view.yaw)); // up is where the camera looks
      if (!mx && !mz && path) {
        if (Math.hypot(path[0].x - pos.x, path[0].z - pos.z) < 0.12) {
          path.shift();
          if (!path.length) arrive();
        }
        if (path) {
          mx = path[0].x - pos.x;
          mz = path[0].z - pos.z;
          if (path.length === 1) top = arriving(Math.hypot(mx, mz));
        }
      }
    }
    let speed = 0; // as fast as he wants to go: how fast he goes is walk.speed
    if (mx || mz) {
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;
      const stickMag = joystick.read().mag;
      if (striking) speed = LUNGE;
      else if (stickMag > 0 && !keys.size) {
        // analog stick: gentle push walks slower, pushing all the way runs
        speed = stickMag > 0.92 ? RUN_SPEED : WALK_SPEED * Math.max(0.55, stickMag / 0.92);
      } else speed = Math.min(top, keys.has('shift') ? RUN_SPEED : WALK_SPEED);
      if (!striking) player.face(mx, mz); // also towards a wall that stops him
    }
    const go = walk.step(dt, speed, mx, mz, !!path);
    if (walk.rolling) action.ram(Math.atan2(walk.way.x, walk.way.z));
    const ox = pos.x;
    const oz = pos.z;
    // small sub-steps so the player slides right up to walls and props
    const steps = Math.max(1, Math.ceil((Math.hypot(go.x, go.z) * dt) / 0.04));
    for (let k = 0; k < steps; k++) {
      const nx = pos.x + (go.x * dt) / steps;
      const nz = pos.z + (go.z * dt) / steps;
      if (!collides(nx, pos.z)) pos.x = nx;
      if (!collides(pos.x, nz)) pos.z = nz;
    }
    walk.went(pos.x - ox, pos.z - oz, dt);
    if (walk.event === 'up' && later) {
      later();
      later = null;
    }
    // stuck while following a path, or sliding along a wall by less and less → give up
    if (path && speed && dt > 0 && Math.hypot(pos.x - ox, pos.z - oz) < speed * dt * 0.1) {
      if (++stuckFrames > 12) stopPath();
    } else stuckFrames = 0;
    if (player.animate(dt, striking ? 0 : walk.speed, walk.way.x, walk.way.z)) sfx.step(surfaceAt(pos.x, pos.z));
    const jolt = action.update(dt, real, time);

    // ---- rooms ----
    const rid = grid.roomAt(Math.round(pos.x), Math.round(pos.z));
    if (rid && rid !== currentRoom) {
      currentRoom = rid;
      UI.roomToast(rid);
      minimap.revealRoom(rid);
      sfx.room(rid);
      action.moved(rid);
      view.show(rid);
      quests.tell('room', rid);
    }
    minimap.reveal(Math.round(pos.x), Math.round(pos.z), 4);

    // ---- the panel on its way ----
    if (coming && (speed || striking || UI.isPanelOpen())) letGo();
    else if (coming && performance.now() >= coming.at) openNow();

    // ---- nearest interactable + prompt ----
    let best = null;
    let bestD = Infinity;
    for (const it of items) {
      const d = Math.hypot(pos.x - it.x, pos.z - it.z);
      if (d < it.radius && d < bestD) {
        best = it;
        bestD = d;
      }
    }
    if (best !== nearest) {
      nearest = best;
      if (nearest && started) sfx.near();
    }
    // ---- camera ----
    view.update(real, started && !UI.isPanelOpen() ? keys.has('q') - keys.has('r') : 0, speed > 0 && !path);
    if (started) entering = calm.matches ? 1 : Math.min(1, entering + real / ENTER);
    let v = view.view;
    if (entering < 1) {
      const near = TITLE[camera.aspect > 1 ? 'wide' : 'tall'];
      const sway = calm.matches ? 0 : Math.sin(time * 0.3) * 0.09;
      const k = Math.max(0, entering);
      v = enter({ ...near, yaw: near.yaw + sway }, v, k * k * (3 - 2 * k));
      if (!started) player.facing = near.yaw + 0.25;
    }
    lean += ((coming?.lean ?? (lean > 0.5 && UI.isPanelOpen() ? 1 : 0)) - lean) * (1 - Math.exp(-real * 6));
    const { eye, target, distance } = place({ ...v, zoom: v.zoom * (1 - LEAN * lean) }, shown.x, shown.z, farther);
    const pixel = (2 * (distance - 2) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / renderHeight; // its size where the hero is
    // While he walks the hero moves by whole pixels, and the camera with him: what is near him does not shimmer.
    if (walk.speed || Math.hypot(shown.x - pos.x, shown.z - pos.z) > 0.2) {
      const s = snap(pos.x, pos.z, v, pixel);
      for (const p of [eye, target]) (p.x += s.x - shown.x), (p.z += s.z - shown.z);
      shown = s;
    }
    player.root.position.set(shown.x, 0, shown.z);
    camera.position.copy(eye);
    camTarget.copy(target);
    if (photo.camera) {
      camera.position.set(...photo.camera.pos);
      camTarget.set(...photo.camera.target);
    }
    camera.lookAt(camTarget);
    camera.translateX(jolt[0] * pixel * speck.value);
    camera.translateY(jolt[1] * pixel * speck.value);
    camera.updateMatrixWorld();
    tmp.subVectors(camera.position, player.root.position).setY(0).setLength(1.7);
    lantern.position.set(shown.x + tmp.x, 2.6, shown.z + tmp.z);
    cut.update(real, pos, camera.position, calm.matches || !!photo.camera || !frames);

    // prompt and hints are placed after the camera moved, so they never lag one frame behind
    if (started && frames % 20 === 0) taken = UI.hudBoxes();
    const playing = started && !UI.isPanelOpen();
    if (playing && nearest) {
      const text = typeof nearest.prompt === 'function' ? nearest.prompt() : nearest.prompt;
      UI.setPrompt(text, onScreen(nearest.x, nearest.high ?? 2.1, nearest.z), device.touch, taken);
      prompt.classList.toggle('spent', !!coming); // out of sight, but a second press still finds it
      btnAction.hidden = !device.touch;
    } else {
      UI.setPrompt(null);
      btnAction.hidden = true;
    }
    if (playing && device.touch && entering === 1 && !coming) {
      if (Math.hypot(pos.x - SPAWN.x, pos.z - SPAWN.z) > 1) hints.done('walk');
      const over = onScreen(board.x, 2.7, board.z);
      const hint = hints.update(real, {
        walk: true,
        board: currentRoom === 'entrance' && tmp.z < 1 && over.x > 40 && over.x < wide - 40, // in the picture, and not behind the visitor
        strike: action.things.some((o) => !o.gone && Math.hypot(o.x - pos.x, o.z - pos.z) < 2.2),
      });
      UI.setHint(hint, hint === 'board' && over, taken);
    } else UI.setHint(null);

    if (marker.visible) {
      marker.userData.t += dt;
      marker.scale.setScalar(1 + Math.sin(marker.userData.t * 10) * 0.15);
    }

    if (started) ambient(pos, view.view.yaw, currentRoom, world.torches);

    // what everybody may want to know of this moment: where the hero is and what he does. `playing`: the visitor is in the game, no panel is open
    // `speed` and `way`: how he goes; `will`: how fast he wants to, also against a wall; `event`: see walk.js
    const now = { x: pos.x, z: pos.z, speed: walk.speed, will: speed, way: walk.way, event: walk.event, room: currentRoom, facing: player.facing, striking: action.busy, playing, camera };
    world.update(time, dt);
    props.update(time, dt, now);
    for (const l of life) l.update(time, dt, now);
    if (started) minimap.draw(pos.x, pos.z, time, view.view.yaw);
    updateLabels();
    // behind an open panel one frame in three is enough
    if (frames++ % 3 === 0 || resized || trying || !UI.isPanelOpen()) engine.render(scene, camera, player.root.position, trying);
    resized = false;
  }
  // everything is drawn once now, also what is not in sight: nothing will have to stop later to prepare it
  const secrets = Object.entries(world.hidden);
  action.rehearse(true);
  for (const [, room] of secrets) room.visible = true;
  await ready(() => !engine.rehearse(scene, camera));
  engine.warm(scene, camera, player.root.position);
  action.rehearse(false);
  for (const [id, room] of secrets) room.visible = grid.knows({ to: id });

  // Debug / automated screenshot hooks
  window.__dungeon = {
    world,
    // photo({ pixelScale, camera: { pos: [x,y,z], target: [x,y,z] }, view: { yaw, pitch, zoom }, fov, facing, hideUI })
    photo(opts = {}) {
      if (opts.pixelScale !== undefined) photo.pixelScale = opts.pixelScale;
      if (opts.camera !== undefined) photo.camera = opts.camera;
      if (opts.hideUI !== undefined) {
        photo.hideUI = opts.hideUI;
        document.body.classList.toggle('photo', !!opts.hideUI);
      }
      if (opts.facing !== undefined) player.facing = opts.facing;
      if (opts.view) Object.assign(view.view, opts.view);
      resize();
      if (opts.fov) {
        camera.fov = opts.fov;
        camera.updateProjectionMatrix();
      }
    },
    pos,
    device,
    joystick,
    scene,
    camera,
    renderer,
    engine,
    view: view.view,
    player,
    goTo,
    items,
    grid,
    cut,
    action,
    shrine,
    quests,
    actions,
    life: { seals: life[0], slime: life[1], crow: life[2], shadow: life[3] },
    get walking() {
      return !!path;
    },
    teleport(x, z) {
      pos.set(x, 0, z);
      stopPath();
      walk.stop();
    },
  };
  await breathe();
  frame();
  await breathe(); // the first picture of the game can hold all the others for a moment: the stroke begins after it
  await wanted;
  while (document.hidden || UI.isPanelOpen()) await wait(0.2); // in another tab, or reading a legal page: it opens, and sounds, when somebody looks
  start();
}
