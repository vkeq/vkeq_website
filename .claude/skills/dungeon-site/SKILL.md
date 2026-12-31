---
name: dungeon-site
description: How the vkeq 3D pixel dungeon website is built and how to change it safely - adding rooms, props, interactables, content, and taking verification screenshots. Use before editing anything under src/ in this repo.
---

# vkeq dungeon site

Vite + Three.js, no framework. "Pixel art 3D": KayKit models drawn on a small canvas (`image-rendering: pixelated`, about 540 pixels on
its short side: `pixelSize` in render.js) with outlines, steps of light, real shadows and glow. The camera turns all around, so nothing may look good from one side only.

## Files
- `src/content.json` – ALL user content (bio, stats, equity array, payouts, socials). Text fields are `{ "en": ..., "it": ... }`.
  Edited by the owner through `/admin.html` (`src/admin.js`): Preview stores a draft in localStorage and opens `/?draft=1`;
  Save (dev only) POSTs to the `/__admin/save` middleware in `vite.config.js`; Publish commits the file through the GitHub contents API.
- Admin login on the static site: `src/adminkey.js`. The GitHub token is committed only encrypted with the admin password
  (`public/admin-key.json`, PBKDF2 600k + AES-GCM). "Admin", the last line of the Menu (`showAdminLogin` in ui.js), decrypts it,
  puts it in sessionStorage and opens admin.html. Never commit a key file made with a test password.
- Hosting: GitHub Pages via `.github/workflows/deploy.yml` on every push to `main`; domain `play.vkeq.trade` from `public/CNAME`
  (base path `/`; without CNAME the build uses `/<repo>/`). Pushes to `main` are authorised by the owner.
- `src/config.js` – loads content (or the draft), money/month formatting, `auto:payouts` / `auto:payoutsTotal` stat values.
- `src/i18n.js` – UI strings (`t('key')`), content picker `tr(field)`, `setLang`/`onLangChange`. English default, Italian alternative.
  Every visible string must exist in BOTH `en` and `it`; panels re-render on language change via `panel()` in ui.js.
- `src/store.js` – the only way to remember something for a visitor: `store.get/set(key)`. Nothing reaches localStorage before a yes
  to the question on the title screen (`#ask`), except the answer. A new key goes in `KEYS` and in the Cookies text of `legal.js`.
- `src/legal.js` – Privacy, Terms, Cookies, Contacts in both languages (`showLegal(page)` in ui.js; opened by any `<a href="#privacy">`,
  by the MENU entry and by the address `/#privacy`). Mailbox and profiles are written there too, not read from content.json.
- `src/title.js` + `src/title/` – the title screen and the entry of the page: it draws the treasury in the dark, then asks for the game (`import('./main.js')`,
  `boot(title)`). The game says how far it is: `title.light(n)` (two lanterns, two torches, the chest), then `title.is('ready')`, or `'broken'` (something did not
  arrive: a key or a touch anywhere loads the page again), or `'unable'` (no WebGL 2). PRESS START comes when the walls and the hero are there; the rooms are made behind it, with `await rest()` in `boot()` after each
  long piece of work: a finger is heard, and the graphics card begins with the programs of what is new (`engine.prepare`), many at once. No room is made later than
  that: while one plays nothing stops. Who presses before the end is heard at once (`title.pressed()`, the words blink) and comes in when all is there. A touch from before
  one could read PRESS START (`title.asked`) starts nothing: it brings all the lights at once (`title.hurry()`), and the words. Then the next one opens the title:
  `title.leave()`, the ninja cuts the picture in two (`CUT` = the moments of the stroke) and the 3D is behind it,
  which is not drawn while `title.covers`. `painter.js` draws, one canvas pixel for each pixel of the picture, in a worker (`worker.js`): the page is stuck for seconds
  while the game gets ready, the flames are not. A browser that cannot do that draws on the page. `fit()` chooses the set for the screen, `wide` or `tall`, and how large
  its pixels are: what matters stays under the flags and over the strip with the question and the links, whose height (`--strip` in style.css) is known before its words
  come. PRESS START is in the picture, in both languages, and `#start` lies over it. The name of the game stays in English.
- `scripts/title.cjs` + `scripts/title/` – make the pictures of the title screen and of the link previews from photographs of the real dungeon, painted over pixel by
  pixel: `npm run title` writes `src/title/{wide,tall}.webp` and `sets.json` (where each piece is; `dusk` and `silver` are the ninja and the name as they are in the
  dark), `npm run banner` writes `public/banner.png`. Both take the room, the letters and the V from `scripts/title/kit.js`: whoever changes it runs both, and raises
  `?v=` in `index.html` only if the banner came out different. The browser packs the two sets loosely: `convert x.webp -define webp:lossless=true -define webp:method=6
  -quality 100 x.webp` takes a quarter off and loses no pixel.
- `src/sea.js` – who taps "Dungeon" on the home (vkeq-home, another site) goes under its sea and arrives at `/#sea`. A few lines at the top of `<body>`
  in `index.html` draw the same squares before anything else is loaded; `openSea()` breaks them into smaller ones when the title screen is drawn (0.6 s),
  and a timer takes them away after five seconds if the game does not come. The stylesheet stays under those lines (`styleAfterSea` in vite.config.js):
  before them it would hold the first paint back. The rule of the squares must be the same in the two sites (`src/squares.js` there): 8 across for every
  500 points of the window, 24 at most, from its top left corner (only the width counts, the bars of a phone come and go); six blues, one for each square
  from its column and its row, the light ones above, two dark ones in the deep; a few lights that rise by one square at a time, by the clock; `#0f3f66` behind everything and in
  `theme-color`. Six of their rows are written in the `check.mjs` of both sites.
- `src/fonts/` – the two typefaces, complete and with their licences; nothing is asked to Google Fonts (the privacy text says so).
- `src/map.js` – tile grid. `ROOMS` / `CORRIDORS` rectangles (x = column, z = row, cell (x,z) centred at world (x,0,z)). Walls are generated around floor. `findPath` = 8-dir BFS.
- `src/render.js` – the engine: 1 shapes (colour, way it faces, distance) → 2 one light pass (moon, lamps, shadows, corner shade, outlines)
  → 3 effects → 4 glow and final colours. `LAYER` says who draws an object: `solid` (still, shadow drawn once), `flat` (still, no shadow:
  floors, shining things), `mover` (hero, creatures: shadow every frame, only within 3 tiles of the hero), `effect` (transparent, made of light).
  `solid({...})` makes a material; Lambert/Basic ones are converted by `adopt(root)`: call it on anything added after the start.
  `engine.recast(scene)` draws the still shadows again when something still goes away. Bright colours (> 1) glow.
  `solid({ hero: 1 })` is only for the hero and what he holds: a line of moonlight inside his outline, on the side of the moon. His soft
  shadow is in the same pass (`heroSpot`).
  A lamp is a normal `PointLight` (at most `LIGHTS`, 8 per tile, placed once at the start: it cannot move, its intensity can change).
- `src/kit.js` + `scripts/models.mjs` – the KayKit models (CC0) in one 141 KB file, `public/models/kaykit.bin`, and the table `COLOURS` that
  paints them. `new KitBatch(kit).add('barrel_large', x, y, z, { turn, lean, scale, slot, strips })`, then `world.put(batch)`: one draw call.
  `madeOf(faces)` makes a piece of ours. New models: add the name in models.mjs and run it on a KayKit download.
  `MADE` says what each strip is made of and `src/skins.js` draws it once at the start: bricks, cracks, grain, weave, moss, in squares of 1/32 of a tile
  (three pixels next to the hero). `KitBatch` lays it along each face. A strip that is not in `MADE` stays clean, as faces, logos and texts must be; a skin
  is as light as its colour on average, so it never changes the light of a room. A picture gets threads with `solid({ map, woven: true })`.
- `src/cutaway.js` – what stands between the camera and the hero sinks: walls by side, pillars and the walls of a passage when in the way.
  What is cut away takes the dark of the night and keeps a thin light on its outline (`gone` in render.js). Whatever hangs on a wall must
  carry its slot (`ctx.on(side.slot, () => …)`, `{ slot: side.slot }`, `cut.follow(object, slot)`), or it stays in the air when the wall goes.
  `cut.add(x, z, r, h)` for tall things inside a room, `cut.like([side], depth)` for what goes with a wall. `castFloor` = where a tap falls.
- `src/camera.js` – one finger or the mouse turns, two fingers or the wheel zoom, Q and R; `heading()` makes joystick and WASD follow it.
  `BEST` is the best side of each room: `show(room)` turns the view there by itself, once for each room, when nobody walks the hero by hand and
  no panel is open. The first touch ends it, and so does a script that writes `view.yaw`.
- `src/fx.js` – `world.glows.halo / flame / shaft / glint`: light you can see, one draw call per kind. A glint is a small square, never a star.
  `halo` and `flame` return `set(k)`: 1 as it was made, 0 out.
- `src/world.js` – floors, walls (`WALLS` says what stands along each wall), torches (`TORCHES`). Around it `src/cave.js`: the cave with the lake, its pillars and crystals,
  and the rock that hides a secret room until `world.reveal(id)`.
  `world.torches[i].burn(k)` is the only way to change how strong a torch burns: flame, halo, sparks, lamp and crackle go together.
  `world.put` also lights the candles: every `candle_triple` gets a flame on its wicks (`WICKS`).
- `src/props.js` – builds the shared `ctx` and calls one module per room in `src/rooms/` (a secret one is built at the start too, and hidden).
  `ctx.kit` = models, `ctx.vb` = lit boxes, `ctx.lit` = shining boxes, each drawn with one call per room.
  `src/rooms/decor.js` has reusable props (rug, banner, candles, `candlestick`, `arms` = the shield of the house on a wall, `pillar`). Pieces of ours go in `kit.pieces.name ??= …` before `add`, made with `block`,
  `turned`, `tube`, `clump` (shapes.js), `sculpt` (sculpt.js) or `frozen` (the hero as a statue); a name is used once in the whole dungeon.
  Register interactables with `ctx.item({ id, x, z, radius, prompt: () => T('prompts.x'), hitBox: [x,y,z,w,h,d], sound: 'sfxName', action })`.
  With `stand: { x, z }` a tap on it leads to that exact place, for things that stand close together.
  Call `ctx.solid(x, z, halfWidth, halfDepth)` for what a prop occupies.
- `src/facts.js` – market anecdotes (EN/IT) by category; objects open them with `actions.fact('gold' | 'oil' | 'futures' | 'books')`, the PC has its own page for them.
- `src/pc.js` + `pc.css` + `src/tape.js` – the trading PC: the game "Read the tape", the setup (from `bio.facts`), the anecdotes. Loaded by `actions.pc`
  when somebody uses it. tape.js has no DOM: `createScene(seed)` gives trades, waiting orders, price, answer and place of the sign; `WORDS` the texts
  in both languages. Every number is invented: no market, no money, no promise. `npm run check` reads 300 scenes with the definitions only, and fails
  if a short cut (more volume, last move, their opposite) becomes a good reader. A new kind of scene needs its script, its two lines and its definition there.
- `src/rooms/columns.js` – the payouts as columns of coins on the two sides of the chest, the oldest on the left. How tall each is comes from
  `columns()` in figures.js: one scale for all, from zero, the last twelve payouts. They rise the first time the chest opens (`rise()`, then
  `actions.payouts`: the panel after `SHOW` ms, the camera a step back, a tap anywhere opens it now) and stay up for the whole visit. Their plates
  are solid from the start. Each column is an item: month and amount are its prompt, its key plays its note. `visited` = what was done here.
- `src/logos.js` – pixel maps of social logos → floating voxel logos and panel icons (`icon` field of a social). Over the altars
  `userData.swing` is their turn. A sixth social would stand at (33.5, 23), where the slime walks.
- `src/audio.js` + `scripts/sounds.mjs` – real recordings in ten packs, `public/sounds/<name>.bin`: the hero and the interface, the quests, one for
  each room, loaded only after the press that starts the game; the hero's own pack while the title screen gets ready. The ones in `SECRET` wait for `expect(room)`: what can be heard elsewhere must not need a take of theirs. `EVENTS` says what an event is made of: takes, level in dB, wait, speed, echo.
  `sfx.name(…, at)` plays it at `{ x, z }` (far = quieter, duller, more echo), without `at` where the hero is. `PLACES`, `AIR`, `NOW_AND_THEN` =
  what sounds all the time (move a fireplace, move it there too), `ECHO` = how a room answers. The music is still played note by note.
  New takes: one line in `PACKS` of sounds.mjs, run on a folder of recordings (not in the repo). Who made a CC BY one goes in `legal.js` too.
  `radius` must be reachable: some free cell centre must be closer than `radius - 0.15`, or click-to-walk fails.
- `src/ui.js` – HTML panels (`openPanel`), HUD, minimap, pixel equity chart. A panel has an `icon` and a `skin`: `paper` (what is written: notice
  board, books, verses), `screen` (the trading PC) or `stone` (the rest). A skin is only a set of CSS variables on `#panel[data-skin]` in style.css.
  `src/hud.js` (where the prompt can stand, which hint comes next) and `src/figures.js` (payouts by firm and as columns) are the plain maths
  that check.mjs tests.
- `src/voxel.js` – `VoxBatch` (many boxes, one draw call), `label()` (HTML labels anchored to 3D objects).
- `src/device.js` – device detection: sets `<html data-device="phone|tablet|desktop" data-input="touch|mouse" data-orient>`
  (UA + pointer/hover media + screen short side; `?device=phone` forces one). Input switches live on hybrids.
  All device layouts are CSS rules on those attributes at the end of `style.css`; JS reads `device.touch/phone/tablet`.
  Never use `matchMedia('(pointer: coarse)')` directly in game code — use `device`.
- `src/joystick.js` – on-screen joystick (touch input only), read in the main loop; full push = run. It comes under the thumb anywhere in the lower
  left (`forThumb`), and at rest `#stick` is only a faint mark: the owner wants to see the rooms, so what a finger holds is small and half
  invisible (`--stick`, `--key`), while the area that answers stays 44px or more. camera.js decides whose finger it is: a pinch is never a walk.
  The floating `#prompt` is clickable (interacts with the nearest object); it shows `A` on touch, `E` with a keyboard, and stays clear of
  keys and minimap (`clearOf`). On touch the notice board does not open by itself: three hints, one at a time, say how to walk, read and strike.
  Phone portrait panels are bottom sheets (drag the header down to close, `initSheetSwipe` in ui.js).
  In the game a phone shows one row of small keys at the top right (28 x 26, `::after` gives a finger 44px) with the map under it;
  its only flag is the language in use, and a tap on it goes to the other one. Tablets and computers keep the larger keys under the map.
- An object answers in two steps: sound, gesture and the object itself at once, the panel a moment later (`after(ms, show)` in main.js), with the camera a
  little closer. A second press opens it now, Escape or a step away cancels it (`letGo`), reduced motion has no wait.
- `src/walk.js` – how the hero goes, only maths: he gathers speed, brakes, plants his feet before he turns back, rolls (`ROLL`), and how much his body leans
  (`createPosture`, never over `MOST`). main.js moves him by it, player.js bends him; `now.speed` is how fast he really goes, `now.will` how fast he wants to,
  `now.event` what has just happened ('start', 'stop', 'skid', 'roll', 'up'). A roll: the same direction twice in `TWICE` ms, or a flick of the thumb
  (`createFlick` in joystick.js: who only begins to run must never roll, check.mjs tries both). It breaks what stands in its way (`action.ram`).
- What answers when he passes: `src/stir.js` (dust, vases that wobble, stools and crates that slide a hand's width and go home when he is elsewhere, the coins,
  sheets and splinters of `LITTER`) and `src/sway.js` (cloths, chains and flames, moved in the shader: no draw call, their shadow stays still). What hangs is
  added with `ctx.kit.add(piece, x, y, z, { hang: 'wall' })`, or `'free'`, and `nail` if it hangs from higher than `y`; `hanger()` in decor.js is a chain with a
  lantern or a hook. Something new that stands loose is a kind of `ctx.breakable` and a line of `LOOSE`.
- While the hero walks, he and the camera move by whole pixels (`snap()` in camera.js) so the low-res image never swims.
- One pixel of the game is a whole number of pixels of the screen, chosen once (`createTrial` in render.js measures under the title screen and makes it
  bigger only for machines that need it; who pressed start too soon for that is measured while the camera comes down and until the hero's first step, and
  only a really slow machine changes then). While one plays the picture NEVER changes size, and nothing enlarges the page: what one plays with has
  `touch-action: none` (`manipulation` does not stop a double tap in Safari when the other thumb is down) and main.js stops `gesturestart`. Both
  once made the game coarse on the iPhone. Sparks are `speck` pixels wide, so they do not vanish.
- `src/action.js` – what the katana does (`swing()`, Space, `#btn-strike`, or a tap on something that breaks): `src/stroke.js` says when it cuts and
  what it `reaches`, then `breakables.js`, `creatures.js`, `rooms/shrine.js` (the wall, grass, bamboo) and `torches.js` answer. It alone slows the game
  for a blow (`pace()`) and shakes the picture (`feel(trauma, seconds)`, never with reduced motion). `burst.js` = sparks, splinters, coins, all from
  pools made at the start.
  Holding the key (`swing(at, true)`, then `release()`) spins him once, after the shadow has taught it: `createHold()` in stroke.js says when. In that
  stroke `hero.around` is how far he reaches on every side, and everything that asks `reaches()` or a reach of its own must honour it.
- `src/torches.js` – a stroke puts out the nearest torch, another lights it. All out in a room: `NIGHT` (colder, lower lights; `BROWN` on
  brown stone). All 14 of `WAY` (hall, treasure room) out: footprints from the hero to the hollow wall, or into the garden. Torches catch fire
  again after 120 s, out of the picture. Some free cell centre must be closer than 1.5 to a torch.
- `src/marks.js` – what is painted on the floor (dark marks, footprints), one draw call, none when there is nothing: `stain`, `clean`, `lead`, `fade`.
- `ctx.breakable(kind, x, z, turn)` in a room puts a barrel, a crate, a vase, a stool or a bottle that breaks and comes back when the hero has been elsewhere for 25 s.
  Some free cell centre must be closer than 1.5 to it. Things to read and things to break are never the same object. Until it is back, parts of its
  own model lie there (`rest` in `LOOKS`: which angles and heights to cut out), all of them in one mesh whose list of triangles holds only the broken.
  Coins fly to the counter (`takeCoin` in ui.js); at 10, 25 and 50 (`GOALS` in `src/hoard.js`) the heap of gold by the door of the Treasure Room grows.
- What has happened in this visit, for whoever wants to know: `torchFacts` (torches.js), `breakFacts` (breakables.js), `coinFacts` (hoard.js).
- `src/rooms/shrine.js` – the secret garden behind the hollow wall of the Treasure Room (`shrine.open` after three strokes).
  What has been cut there, and if the hero has the golden katana, is in `gardenFacts`.
  The golden katana, and the book: `src/verses.js` holds 30 verses in both languages
  (Riveduta 1927, World English Bible, both public domain; the credits are in legal.js) and `createDeck`, which shuffles without repeating.
- What grows in that garden. `src/meadow.js`: the ground, painted once in cells of 1/16 of a tile together with the pond, and the grass, one draw call
  each. `field` says when each cell was cut and from where, and the shaders do the rest: what flies, the stubble, the growing back after `BACK`
  seconds. Its pixels tell render.js that they lie on the ground (`lie()`): so grass has the light of the ground and no outline. `things` and `path`
  say where none may grow: whoever puts something in the garden adds it there.
  `src/bamboo.js`: canes in two halves, cut at the slant of the stroke (`cut(lean)` in stroke.js), whole again like the vases.
- Secret rooms (`secret: true` in map.js, their passage has `to: id`): `grid.seal()` takes them out of map, minimap and paths, `actions.open(id)` in main.js
  puts one back (`grid.open`, its group in `world.hidden`, its objects, the shadows, the toast). Everything of such a room is in `world.hidden[id]`, out of
  sight until then: in its module use `ctx.parent` and `ctx.glows`, never `scene` and `world.glows`. The letter `x` in `WALLS` is the tile of the
  wall in front of its passage: the module draws it (always there, it goes when the way opens), or there is a hole. A quest opens each: `garden` the
  shrine, `statues` the forge, `seals` the observatory; what is done stays open in the next visit.
- `src/quests/index.js` – `QUESTS`, and a voice for what happens: `quests.tell(what, more)` / `quests.on(what, f)`, `quests.finish(id, at)`, `quests.keep(key, value)`.
  Their names, hints and endings are `quests` in i18n.js (a hidden one has no hint), their trophies stand in `src/rooms/trophies.js`. Saved in `vkeq-quests`, only after a yes.
  Whoever comes and goes for a quest is a module of `src/quests/` in the list `life` of main.js: `update(t, dt, now)`, and `strike(hero, facing)` (how much one
  feels it, 0 to 1), `around()` (what the katana can aim at), `rehearse(on)` if it needs them. `now` = where the hero is, his speed, room and facing.
- Bull and bear (`statues()` in rooms/treasury.js): a press turns one by a quarter, the bull is one press from the chart, the bear three. Both right: the
  chart wakes up (`wake()` in rooms/screens.js), the wall of `hiding()` in rooms/forge.js sinks, the forge is open.
- The forge: `quests/blade.js` is the work at the anvil, with what rooms/forge.js gives it (`props.made.forge`); `src/forging.js` holds its rules (three
  blows while the steel is bright, a wrong one costs nothing). While one works the anvil has `breaks`, so A strikes like the key of the katana.
  The chosen blade is `quests.kept('blade')`, one of `BLADES`: anything else read from the browser is black and silver.
- The trophy hall: `rooms/trophies.js` (a pedestal for each of `QUESTS`; the one of a hidden quest rises from the floor when it is done, before that nothing may
  show its place), `rooms/sculptures.js` (the trophies, and the `balls` their veil falls over), `src/cloth.js` (the veil: plain maths, laid a little in each
  frame, then it costs nothing). All the trophies are one mesh, all the veils another. `src/questbook.js`: the panel of a plaque, and the list the book opens.
- The five seals: `quests/seals.js` (`PLACES`) and their door `rooms/rounddoor.js`. Under the folded corner of a carpet: `fold` of `rug()`. `npm run qa:game`
  says if one can no longer be reached. What is said in the air waits for its turn and for an open panel to close (`tellNews` in ui.js).
  `quests.tell('coins', { x, y, z, n })` rains coins that reach the counter. The three that come by themselves: `slime.js` (shy, gold, caught in a corner),
  `crow.js` (`WAY` = its perches, from one to the next through the doors, up to the nest on the library shelf), `shadow.js` (ten seconds still in a ray:
  a second body of the hero, its points pushed flat on the floor and up the wall). Asleep they cost no draw call. For photos and tests
  `__dungeon.life.slime.come({ x, z })`, `.crow.come(k)` (perch k, 4 = the nest), `.shadow.come(s)` (second s of its dance, -3 = just before).
- `src/player.js` – the hero (KayKit body and moves, our colours, our katana). `dress()` puts scarf, strap and scabbard in the same skin as the
  body: no draw call more, and `kit.hero` stays as it is for the statues. The eyes are a mesh of their own, they blink. `BACK` and `grip()` say where
  the katana is on the back and in the hand: `npm run check` fails if in some move it enters the ground or the hood.
  `play('use' | 'cheer' | 'stroke' | 'stroke2')`, `hold(true)` puts the katana in his hand. `LOOKS` is the table of the five katanas (four of the forge and the
  golden one: blade, handle, scabbard, light of the stroke), `boxesOf(look)` its boxes, `wear(look)` gives him one, `wield(tool)` puts something else
  in his hand. Which one he carries is decided only in action.js: `gild(on)` the golden one, that wins, `forge(look)` his own, `wear()` whichever is due.
  Where something hides him, his shape shows through.
- Labels over objects (`updateLabels` in main.js) disappear where buttons and minimap are (`hudBoxes` in ui.js), otherwise they are whole and never
  pale; the signs over the doors say the room behind them, taken from `rooms` in i18n.js.
- Minimap and Menu show the rooms not visited yet as a dotted outline, and the secret ones only once they are open. The minimap shows 27 rows of the map
  and follows the hero. In the Menu the map is made of
  buttons that walk there (`roomButton`); its places come from `ROOMS` and `CORRIDORS`, the object a room leads to from `PLACES` in ui.js.

## Adding a room
1. Add a rect to `ROOMS` (with minimap `color`) and a `CORRIDORS` rect joining it; enlarge `W`/`H` if needed. Then its walls, colours and torches
   in the tables at the top of `world.js`, and its best side in `BEST` (camera.js).
2. Its module in `src/rooms/`, in the list `rooms` of `props.js`; a panel function in `ui.js`, wired through `actions` in `main.js`. For the Menu: a line in
   `PLACES` (ui.js), one in `rooms` and one in `menuItems` (i18n.js). Lamps: `ctx.lamp(color, power, reach, x, y, z, flicker)`. Sounds: `ECHO`, `AIR`, `room-<id>` (audio.js).

## Budget
In a frame at most about 90 draw calls and 220k triangles (`engine.stats`, a phone held upright, the hall is the heaviest). Used now: 55 of 64 lamps (`LIGHTS`:
one too many stays dark and warns), 137 of 144 slots (`SLOTS`: one too many throws; six of them are the columns of the payouts, which can become twelve).
A tile keeps its eight strongest lamps: a ninth nearby does nothing.
The dearest thing in a frame is the light pass (`LIGHT` in render.js, every pixel): lamps are a third of it, the shade in the corners a quarter, then shadows
and outlines. Whatever is added there must end early where it changes nothing. Under the title screen it is drawn twice, so that `createTrial` judges the
heaviest room. `forget()` throws away what will not be read again: on a phone it would be written to memory for nothing.
No NaN in shaders: no `pow` of a negative, no division without `max(d, 1e-4)`, `normalize(v + 1e-5)`, `smoothstep` with growing edges, peaks clamped.
Shaders are template strings: no backticks in their comments.
Everything is drawn once under the title screen, so nothing is compiled later: build things at the start, hide them, show them when needed. A first time costs a slow
card much more than the next ones, and the same card draws the title: `rest()` gives it a few new things after each piece of work (`engine.rehearse`), and at the end
comes the whole picture (`engine.warm`). So the card has a thing before `boot()` is over: whoever changes it after that says `needsUpdate`, as in the game.
Whatever else draws while the title is up comes after the first `await ready(…)` in `boot()`: a program used before the card has made it stops the whole page, and PRESS START
does not answer. A new kind of thing that casts a shadow needs its stand-in in `casters` (render.js).

## What keeps it readable
- Light must not cover the hero: paint light on a floor (brightness in alpha, peaks about 1.08) instead of adding it, and multiply light in the
  air by `clear(w)` (`CLEAR` and `make()` in fx.js). Glow starts at 0.85; `shown(color)` in render.js gives a shining thing the exact colour of a brand.
- What can hide the hero needs its own `cut.add`; things in front sink only if taller than 1.3.
- Text or a mark on a floor turns with the camera (`viewMatrix`, like the V of the Portal Room), or it is read upside down.
- Violet belongs to the portal alone: its room is slate and silver. Each altar paints the floor in the colour of its brand (`pool()` in portals.js):
  painted light costs no lamp.
- No real symbols as decoration: no stars, crosses, runes, sun with rays. A flat round top has one shade for the same reason (`turned`).
- A breakable can close a path: after moving one run `npm run qa:game`, `goTo` says "out of reach".

## Verify visually
Start `npm run dev -- --port 5173`, then use Playwright (pre-installed) with
`chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] })`.
Press Enter to leave the title screen; `window.__dungeon.teleport(x, z)` jumps the player, `window.__dungeon.goTo(id)` walks to an interactable,
`window.__dungeon.photo({ pixelScale: 2 / devicePixelRatio, view: { yaw, pitch, zoom }, hideUI: true })` chooses the view (a slow machine
would measure itself and draw bigger pixels: `pixelScale` says the size, in CSS pixels, and stops that). Look at a room from four sides.
`scripts/qa/photo.cjs` takes many such views in one run (its first lines say how). Before publishing something bigger, four reviewers look at it
(`.claude/agents/`: `dungeon-eyes`, `dungeon-hands`, `dungeon-ears`, `dungeon-engine`); the workflow `dungeon-review` calls them all and has every
defect checked by somebody else.
Check desktop 1280x800, a phone in portrait AND landscape, and a tablet: use Playwright `devices['iPhone 13']`,
`devices['iPhone 13 landscape']`, `devices['iPad (gen 7)']` so `isMobile`/`hasTouch`/UA are emulated and device.js
picks the right layout (portrait uses a different camera). Touch drags on the joystick need CDP `Input.dispatchTouchEvent`.
Every script enters with `await start(page, { touch })` from `scripts/start.cjs` (with `leave: false` the notice board stays open: on touch the hero
walks to it) and reads the address from `SITE_URL`. The dev server reloads the page whenever a file changes: for long tests build a copy and use
`vite preview`. `npm run qa:game` plays for real: it breaks, opens, takes, reads. `npm run qa:quests` finishes the long quests: the statues and the forge,
the five seals and the telescope, and comes back for a second visit. Then `scripts/qa/habits.cjs` does what people do: it taps beside a
panel, holds a key down, scrolls with a trackpad, resizes the window, walks against a wall, changes idea while the chest opens. What closes or
starts something listens to `click`, not `pointerdown`: otherwise the click that follows presses what was underneath.
A second finger gets no `click` while a thumb is on the joystick: the keys used while walking also answer to `touchend` (main.js, after `prompt`).

## UI polish rules (from the impeccable / mobile-native / review-animations / break-ui passes)
- No emoji as icons: panel icons are 12x12 pixel maps in `src/icons.js` (`iconHTML(name)`); add new ones there.
- Every `:hover` lives in the `@media (hover: hover) and (pointer: fine)` block at the end of `style.css`
  (and `admin.css`), so taps never leave hover stuck. Press feedback is `:active` with the `translate` property.
- One focus ring for everything (`:focus-visible`, gold); don't add `outline: none` to focus styles. Only `#start` waits for the first Tab: it gets the focus by itself when the game is ready.
- Animate only `transform` / `opacity` / `translate`. The prompt bob uses `translate` because JS owns `transform`.
- Gesture-driven motion uses transitions, never keyframes (sheet swipe in ui.js, joystick knob return).
- Panels must survive worst-case content: wrap with `overflow-wrap: anywhere` / `minmax(0, 1fr)`, and every list
  has an empty state (`payoutsEmpty`, `portalEmpty`). Run `npm run check`, `npm run qa:worst`, `npm run qa:devices`, `npm run qa:game`,
  `npm run qa:quests` and `npm run qa:legal` (dev server running) after UI changes; screenshots land in `qa-shots/` (gitignored).
- On the title screen Enter starts the game only when no panel is open and no other control has the focus; after a mouse click
  the focus goes back to `#start` (`backToStart` in ui.js). `#intro` is `inert` under a panel.

## Typography
Press Start 2P only at 8/16/24/32/64 px (otherwise it blurs). Body text uses Pixelify Sans.

## Live preview on claude.ai
`npm run build:single` writes `dist-single/vkeq-dungeon.html` (one self-contained page: JS, CSS, fonts, models and sounds inside).
Publish that file with the Artifact tool to show the owner the site inside Claude; republish the same path to update it.
The admin page is not part of that build (it needs the dev server or GitHub).
The owner follows the work on private pages: a control room with every release, a design session for each site, this single page. Bring them
up to date after a release and before the closing message. Their addresses and the way to do it are in the private repository `vkeq-home`,
`.claude/skills/control-room/SKILL.md`: never write those addresses here, this repository is public.

## README images
`README.md` shows `docs/readme/*.png` (banner 3840x1280, map 3200x2960, highlights 3840x2160).
Regenerate with the dev server running: `npm run readme:images` (or `node scripts/readme/map.cjs`, `node scripts/readme/shots.cjs docs/readme <prefix>`).
The map is a photo of the real dungeon from above, without the haze of the night (map.cjs takes it out of the shader on the fly).
All of them use `window.__dungeon.photo({...})` (fixed camera, no UI), but `shot-intro`, which is the title screen as it is.
The map weighs 3 MB: `convert x.png -dither None -colors 256 PNG8:x.png` takes it under 700 KB.
The page needs `public/models/kaykit.bin` and `public/sounds/*.bin` (`bytesOf` in files.js reads them); the single page has them inside
(`window.__models`, `window.__sounds`).
Development / admin / hosting notes moved to `docs/DEVELOPMENT.md`. README text must not assume vkeq's pronouns.
