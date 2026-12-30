import { aim, createHold, createShake, createStroke } from './stroke.js';
import { bumps } from './walk.js';
import { createBreakables } from './breakables.js';
import { createCreatures } from './creatures.js';
import { coinFacts, createHoard, nextGoal } from './hoard.js';
import { createMarks } from './marks.js';
import { createTorches } from './torches.js';
import { rng } from './textures.js';
import { BLADES } from './forging.js';
import { sfx } from './audio.js';
import { haptic } from './device.js';

// What happens when the katana cuts, and how much of it the visitor feels: sound, a jolt of the picture,
// a moment in which the game stands still. The only place that slows the game down.

/**
 * `changed`: still things are gone or back. `coins(n, at, goal, grown)`: how many the hero has now, where he took the last one, the next
 * goal, and if the heap has just grown. `opened()`: the wall of the garden has fallen.
 */
export function createAction({ scene, camera, world, kit, grid, cut, player, hero, props, shrine, bursts, look, lantern, calm, life, quests, changed, coins, opened }) {
  const shake = createShake();
  const random = rng(Math.floor(Math.random() * 1e6) + 1);
  let still = 0; // until when the game stands still, in real milliseconds
  const feel = (jolt, stop = 0) => {
    shake.add(jolt);
    still = Math.max(still, performance.now() + stop * 1000);
  };

  const hoard = createHoard(scene, kit);
  let row = 0; // coins taken one after the other sound higher and higher
  let last = 0;
  const marks = createMarks(scene, props.breakables.length);
  const torches = createTorches({ camera, world, grid, hero, shrine, bursts, marks, look, lantern, calm });
  const breakables = createBreakables(scene, kit, grid, bursts, marks, {
    changed,
    coin(at) {
      row = performance.now() - last < 900 ? row + 1 : 0;
      last = performance.now();
      sfx.coin(row, at);
      bursts.sparks(at.x, at.y, at.z, ['#fff6c0', '#ffd257'], 3, { force: 0.4, up: 0.5, spread: 0.05, long: 0.4 });
      const grown = hoard.add();
      if (grown) changed(), sfx.pile(0, hoard);
      coins(coinFacts.coins, at, nextGoal(coinFacts.coins), grown);
    },
  });
  breakables.build(props.breakables);
  quests.on('whirl', () => stroke.whirl()); // his shadow has just taught it to him
  quests.on('coins', ({ x, y, z, n }) => breakables.toss(x, y, z, n)); // what a quest pays, { x, y, z, n }
  const things = [...breakables.things, ...world.torches]; // what a tap leads to, to strike it
  const all = [...things, ...shrine.canes];

  // creatures live on tiles that nothing takes, far from the door where the hero starts
  const homes = (room, n) => {
    const free = [];
    grid.room.forEach((line, z) => line.forEach((id, x) => id === room && !grid.isBlocked(x, z) && Math.hypot(x - hero.x, z - hero.z) > 3 && free.push([x, z])));
    return Array.from({ length: Math.min(n, free.length) }, () => free.splice(Math.floor(random() * free.length), 1)[0]);
  };
  const creatures = createCreatures(
    scene,
    grid,
    { mice: [...homes('bio', 2), ...homes('entrance', 2), ...homes('treasury', 1)], slimes: [...homes('entrance', 1), ...homes('social', 1)], perches: cut.tops().filter((p) => p.x < 30 || p.z > 13), bats: 5 },
    (name, c) => Math.hypot(c.x - hero.x, c.z - hero.z) < 5 && sfx[name](c), // tiles: farther ones are behind a wall
    random,
  );

  quests.on('jolt', (much) => feel(much)); // something heavy moves somewhere else

  let goal = null; // what the visitor has touched
  const hold = createHold();
  const stroke = createStroke(scene, player, {
    start(around) {
      if (around) {
        sfx.whirl();
        return bursts.dust(hero.x, 0.05, hero.z, '#8d86a8', 8, { size: 0.26, spread: 0.5, force: 1.5, up: 0.2, long: 0.6 });
      }
      const to = goal ? Math.atan2(goal.x - hero.x, goal.z - hero.z) : aim(hero, player.facing, [...(shrine.open ? all : [...things, shrine.target(hero)]).filter((t) => !t.gone), ...creatures.around(), ...life.flatMap((l) => l.around?.() ?? [])]);
      goal = null;
      player.face(Math.sin(to), Math.cos(to));
      sfx.slash();
    },
    cut: strike,
  });
  let forged = BLADES.includes(quests.kept('blade')) ? quests.kept('blade') : 'silver'; // his own katana, as it came out of the forge
  let golden = false; // he carries the one of the garden, and his own waits
  function wear(look = golden ? 'gold' : forged) {
    stroke.colour(look);
    player.wear(look);
  }
  wear();

  function strike(lean, around) {
    const { facing } = player;
    const now = performance.now() / 1000;
    const from = around ? { x: hero.x, z: hero.z, around } : hero; // with `around` reaches() answers for every side
    const broken = breakables.strike(from, facing, now);
    const felt = creatures.strike(from, facing);
    const touched = Math.max(...life.map((l) => l.strike?.(from, facing) ?? 0)); // how much of it the visitor feels, 0 to 1
    quests.tell('strike', { x: hero.x, z: hero.z, facing, around });
    const blow = shrine.strike(hero, around ? Math.PI / 2 : facing); // spinning, he meets the wall on whatever side it is
    const canes = shrine.mow(from, facing, lean, now);
    if (around) {
      feel(0.5, 0.05);
      haptic(25);
      for (let a = 0; a < 6.2; a += 0.52) bursts.sparks(hero.x + Math.sin(a) * around, 0.5, hero.z + Math.cos(a) * around, ['#ffffff', '#dfe7fb'], 1, { force: 0.35, up: 0.3, long: 0.7 });
    }
    if (blow) {
      sfx[shrine.open ? 'collapse' : 'crack'](shrine.target(hero));
      haptic(shrine.open ? 60 : 25);
      feel(shrine.open ? 0.9 : 0.5, shrine.open ? 0.13 : 0.06);
      if (shrine.open) {
        opened();
        torches.opened();
      }
    } else if (broken.length) {
      for (const [like, b] of new Map(broken.map((b) => [b.like, b]))) sfx.smash(like, b); // two barrels at once make one sound
      haptic(18);
      feel(0.38, 0.045);
      torches.strike(facing, from); // the one that burns over it
    } else if (canes.length) {
      changed();
      sfx.cane(canes[0]);
      haptic(18);
      feel(0.25, 0.045);
    } else if (touched) feel(touched, touched * 0.13);
    else if (felt) feel(0.15);
    else if (torches.strike(facing, from)) haptic(14);
    else if (!around) {
      // steel on a wall, or on something that does not break
      for (let d = 0.5; d < 1.25; d += 0.15) {
        const [x, z] = [hero.x + Math.sin(facing) * d, hero.z + Math.cos(facing) * d];
        if (!grid.isWall(Math.round(x), Math.round(z)) && !grid.hitsProp(x, z, 0.05)) continue;
        bursts.sparks(x, 0.6, z, ['#fff0c0', '#9fc4ff'], 6, { force: 0.6, up: 0.7, long: 0.5 });
        sfx.clank({ x, z });
        haptic(8);
        return feel(0.18);
      }
    }
  }

  return {
    breakables,
    get things() {
      return shrine.open ? all : things;
    },
    feel,
    /** 1, or almost 0 for the moment of a blow. */
    pace: () => (performance.now() < still ? 0.04 : 1),
    get busy() {
      return stroke.busy;
    },
    get rising() {
      return stroke.rising;
    },
    /** Towards `at`, or else towards the nearest thing he can reach. `held`: until release() the key is down, and who knows how to will spin. */
    swing(at = null, held = false) {
      goal = at;
      stroke.swing();
      if (held && quests.has('shadow')) hold.press();
    },
    /** He rolls towards `facing`: what stands in his way and can break does. */
    ram(facing) {
      creatures.dodge(hero);
      const [b] = breakables.strike(hero, facing, performance.now() / 1000, bumps);
      if (!b) return;
      sfx.smash(b.like, b);
      haptic(12);
      feel(0.2, 0.03);
    },
    release: hold.release,
    gild(on) {
      golden = on;
      wear();
    },
    /** His own katana has a new look, one of BLADES. He shows it even if he carries the golden one, until the next wear(). */
    forge(look) {
      forged = look;
      wear(look);
    },
    wear: () => wear(),
    /** Something else in his hand, until the next wear(). */
    wield(tool) {
      stroke.colour('red');
      player.wield(tool);
    },
    /** The hero is in another room: what he broke elsewhere comes back. */
    moved(room) {
      breakables.restore(room, performance.now() / 1000);
      if (shrine.restore(room, performance.now() / 1000)) changed();
      torches.moved(room);
    },
    rehearse(on) {
      stroke.rehearse(on);
      shrine.rehearse(on);
      for (const l of life) l.rehearse?.(on);
    },
    /** dt: seconds of the game, real: seconds of the visitor. Returns how many pixels to shift the picture, [right, up]. */
    update(dt, real, time) {
      if (hold.update(real) && player.look) stroke.whirl(); // not with a hammer in his hand
      stroke.update(dt);
      creatures.update(dt, hero, time);
      breakables.update(dt, hero);
      torches.update(dt);
      marks.update();
      bursts.update(dt);
      shrine.update(time, dt, hero);
      const jolt = shake.update(real);
      return calm.matches ? [0, 0] : jolt;
    },
  };
}
