// The work at the anvil: which moment counts and how much is done. Nothing here draws, so scripts/check.mjs can test it.

/** The katanas one can forge, looks of player.js. */
export const BLADES = ['silver', 'red', 'white', 'green'];
export const BLOWS = 3;
const BREATH = 1.3; // seconds in which the steel lights up and goes dark again
const LATE = 0.12; // the hammer comes down this long after the key: what one saw when one pressed counts too

/** How bright the steel is, 0 to 1, t seconds after it began to breathe. */
export const heat = (t) => 0.5 - 0.5 * Math.cos((t / BREATH) * Math.PI * 2);
/** Is it the moment? More than half of each breath is. */
export const ready = (t) => Math.max(heat(t), heat(t - LATE)) > 0.5;

/** One katana on the anvil at a time. */
export function createWork() {
  const work = {
    blade: null, // which one is being made, null when the anvil is free
    done: 0, // good blows so far
    t: 0,
    begin: (blade) => Object.assign(work, { blade, done: 0, t: 0 }),
    stop: () => (work.blade = null),
    /** The hammer falls: true if the steel was bright. A wrong blow takes nothing away. */
    blow() {
      if (!work.blade || work.done === BLOWS || !ready(work.t)) return false;
      work.done++;
      work.t = 0;
      return true;
    },
  };
  return work;
}
