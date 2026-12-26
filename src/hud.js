// What the HUD works out without a page: where the prompt can stand and which hint comes next. scripts/check.mjs tests it.

const AIR = 18; // between two boxes: 8 are the frame of the prompt, 4 the one of a key
const EDGE = 12;

/** Where a box of w x h goes, as near as it can to (x, y): whole on the screen and clear of `taken`, the parts that the HUD uses. */
export function clearOf(taken, x, y, w, h, width, height) {
  x = Math.max(EDGE, Math.min(width - w - EDGE, x));
  y = Math.max(EDGE, Math.min(height - h - EDGE, y));
  const low = (b) => b.top > height / 2;
  // under what is at the top, over what is at the bottom: from the edge inwards, so that it does not leave one to end on the next
  for (const b of [...taken].sort((a, b) => low(a) - low(b) || (low(a) ? b.top - a.top : a.top - b.top)))
    if (x + w + AIR > b.left && x < b.right + AIR && y + h + AIR > b.top && y < b.bottom + AIR) y = low(b) ? b.top - h - AIR : b.bottom + AIR;
  return [Math.round(x), Math.round(y)];
}

const STAY = 9; // seconds
const PAUSE = 0.8;

/**
 * The first steps of somebody who plays with a finger: one hint at a time, beside the thing it explains.
 * Each goes away when it has been done, or after a while, and does not come back in the same visit.
 */
export function createHints() {
  const todo = new Set(['walk', 'board', 'strike']);
  let now = null;
  let left = PAUSE; // until this one goes, or until the next may come
  return {
    done: (name) => todo.delete(name),
    /** Call every frame. `here`: which of the things they speak of are near. Returns the hint to show, or null. */
    update(dt, here) {
      left -= dt;
      if (now && (left < 0 || !todo.has(now) || !here[now])) {
        if (left < 0) todo.delete(now);
        [now, left] = [null, PAUSE];
      } else if (!now && left < 0) {
        now = [...todo].find((name) => here[name]) ?? null;
        left = now ? STAY : 0;
      }
      return now;
    },
  };
}
