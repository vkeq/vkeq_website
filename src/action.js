import { aim, createShake, createStroke } from './stroke.js';
import { createBreakables } from './breakables.js';
import { createCreatures } from './creatures.js';
import { rng } from './textures.js';
import { sfx } from './audio.js';
import { haptic } from './device.js';

// What happens when the katana cuts, and how much of it the visitor feels: sound, a jolt of the picture,
// a moment in which the game stands still. The only place that slows the game down.

/** `changed`: still things are gone or back. `coins(n)`: how many the hero has now. `opened()`: the wall of the garden has fallen. */
export function createAction({ scene, kit, grid, cut, player, hero, props, shrine, bursts, calm, changed, coins, opened }) {
  const shake = createShake();
  const random = rng(Math.floor(Math.random() * 1e6) + 1);
  let still = 0; // until when the game stands still, in real milliseconds
  const feel = (jolt, stop = 0) => {
    shake.add(jolt);
    still = Math.max(still, performance.now() + stop * 1000);
  };

  let purse = 0;
  let row = 0; // coins taken one after the other sound higher and higher
  let last = 0;
  const breakables = createBreakables(scene, kit, grid, bursts, {
    changed,
    coin(at) {
      row = performance.now() - last < 900 ? row + 1 : 0;
      last = performance.now();
      sfx.coin(row, at);
      bursts.sparks(at.x, at.y, at.z, ['#fff6c0', '#ffd257'], 3, { force: 0.4, up: 0.5, spread: 0.05, long: 0.4 });
      coins(++purse);
    },
  });
  breakables.build(props.breakables);
  const all = [...breakables.things, ...shrine.canes];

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

  let goal = null; // what the visitor has touched
  const stroke = createStroke(scene, player, {
    start() {
      const to = goal ? Math.atan2(goal.x - hero.x, goal.z - hero.z) : aim(hero, player.facing, [...(shrine.open ? all : [...breakables.things, shrine.target(hero)]).filter((t) => !t.gone), ...creatures.around()]);
      goal = null;
      player.face(Math.sin(to), Math.cos(to));
      sfx.slash();
    },
    cut: strike,
  });
  stroke.colour('silver');

  function strike(lean) {
    const { facing } = player;
    const now = performance.now() / 1000;
    const broken = breakables.strike(hero, facing, now);
    const felt = creatures.strike(hero, facing);
    const blow = shrine.strike(hero, facing);
    const canes = shrine.mow(hero, facing, lean, now);
    if (blow) {
      sfx[shrine.open ? 'collapse' : 'crack'](shrine.target(hero));
      haptic(shrine.open ? 60 : 25);
      feel(shrine.open ? 0.9 : 0.5, shrine.open ? 0.13 : 0.06);
      if (shrine.open) opened();
    } else if (broken.length) {
      for (const [kind, b] of new Map(broken.map((b) => [b.kind, b]))) sfx.smash(kind, b); // two barrels at once make one sound
      haptic(18);
      feel(0.38, 0.045);
    } else if (canes.length) {
      changed();
      sfx.cane(canes[0]);
      haptic(18);
      feel(0.25, 0.045);
    } else if (felt) feel(0.15);
    else {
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
    get things() {
      return shrine.open ? all : breakables.things;
    },
    /** 1, or almost 0 for the moment of a blow. */
    pace: () => (performance.now() < still ? 0.04 : 1),
    get busy() {
      return stroke.busy;
    },
    get rising() {
      return stroke.rising;
    },
    /** Towards `at`, or else towards the nearest thing he can reach. */
    swing(at = null) {
      goal = at;
      stroke.swing();
    },
    gild(on) {
      stroke.colour(on ? 'gold' : 'silver');
      player.gild(on);
    },
    /** The hero is in another room: what he broke elsewhere comes back. */
    moved(room) {
      breakables.restore(room, performance.now() / 1000);
      if (shrine.restore(room, performance.now() / 1000)) changed();
    },
    rehearse(on) {
      stroke.rehearse(on);
      shrine.rehearse(on);
    },
    /** dt: seconds of the game, real: seconds of the visitor. Returns how many pixels to shift the picture, [right, up]. */
    update(dt, real, time) {
      stroke.update(dt);
      creatures.update(dt, hero, time);
      breakables.update(dt, hero);
      bursts.update(dt);
      shrine.update(time, dt, hero);
      const jolt = shake.update(real);
      return calm.matches ? [0, 0] : jolt;
    },
  };
}
