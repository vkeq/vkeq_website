// Who taps "Dungeon" on the home goes under its sea, and arrives here in the same squares: index.html draws them before anything else is loaded.
// When the first picture is ready they break into smaller and smaller ones and go, from the bottom up: what the sea did to the picture there, backwards.

export const LONG = 0.6; // seconds
const FINE = 8; // the smallest squares on a side of a large one

// how many times the square in this row has broken after s seconds: the fourth time nothing is left of it. rows: how many one sees, luck: 0 to 1
export const broken = (s, row, rows, luck) => Math.floor((s - Math.max(1 - (row + 0.5) / rows, 0) * 0.28 - luck * 0.08) / 0.06);

export function openSea() {
  const sea = document.getElementById('sea');
  if (!sea) return;
  clearTimeout(sea.late); // it is not late any more: nothing must fade them while they open
  const { width: wide, height: tall } = sea.firstChild;
  const canvas = Object.assign(document.createElement('canvas'), { width: wide * FINE, height: tall * FINE });
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = false;
  for (const layer of sea.children) (c.globalAlpha = getComputedStyle(layer).opacity), c.drawImage(layer, 0, 0, canvas.width, canvas.height);
  canvas.style.cssText = sea.firstChild.style.cssText;
  sea.replaceChildren(canvas);
  sea.style.background = 'none';
  sea.style.pointerEvents = 'none'; // the start button works already
  document.getElementById('game').style.transition = 'none'; // the picture is there at once: it is the squares that open it
  const squares = Array.from({ length: wide * tall }, (_, i) => ({ x: i % wide, y: Math.floor(i / wide), luck: Math.random(), times: 0 }));
  const rows = (innerHeight * wide) / innerWidth;
  let [s, last] = [0, 0];
  requestAnimationFrame(function open(now) {
    if (!sea.isConnected) return;
    s += Math.min((now - last) / 1000, 0.05); // the first pictures of the game can take long: nothing of this is lost then
    last = now;
    for (const q of squares) {
      while (q.times < Math.min(broken(s, q.y, rows, q.luck), 4)) {
        const side = ++q.times < 4 ? FINE / 2 ** q.times : FINE; // some of its halves go, then some quarters, some eighths, then all that is left
        for (let y = 0; y < FINE; y += side) for (let x = 0; x < FINE; x += side) if (side === FINE || Math.random() < 0.3) c.clearRect(q.x * FINE + x, q.y * FINE + y, side, side);
      }
    }
    if (s < LONG) requestAnimationFrame(open);
    else sea.leave();
  });
  setTimeout(sea.leave, 1500); // also where no picture is drawn, as in a tab that nobody looks at
}
