import { pixels } from './decor.js';

// Small live candlestick chart drawn on a canvas, few big pixels so that it reads from the other side of the room.
export function chartScreen(w, h, { header = '', start = 21000, vol = 40, seed = 1, body = 3, gap = 2 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const texture = pixels(canvas);

  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const top = header ? 12 : 2;
  const step = body + gap;
  const count = Math.floor((w - 4) / step);
  const candles = [];
  let price = start;
  const push = () => {
    const o = price;
    const c = o + (rnd() - 0.46) * vol;
    candles.push({ o, c, h: Math.max(o, c) + rnd() * vol * 0.4, l: Math.min(o, c) - rnd() * vol * 0.4 });
    price = c;
    if (candles.length > count) candles.shift();
  };
  for (let i = 0; i < count; i++) push();

  let n = 0;
  let awake = false; // the mean shines over a slope of light, and the volume is there too
  let wave = w; // while it wakes up: the column the wave of light has come to, and nothing is drawn beyond it
  const f = (color, x, y, ww, hh) => ((g.fillStyle = color), g.fillRect(Math.round(x), Math.round(y), ww, hh));
  function draw() {
    f('#081226', 0, 0, w, h);
    for (let y = top + 5; y < h; y += 10) for (let x = 0; x < w; x += 4) f('#1c3354', x, y, 2, 1);
    const hi = Math.max(...candles.map((c) => c.h));
    const lo = Math.min(...candles.map((c) => c.l));
    const Y = (v) => Math.round(top + 2 + (1 - (v - lo) / (hi - lo || 1)) * (h - top - 5));
    // the mean of the last candles, in gold behind them
    let mean = candles[0].c;
    candles.forEach((c, i) => {
      const before = mean;
      mean += (c.c - mean) * 0.22;
      const [a, b] = [Y(before), Y(mean)].sort((p, q) => p - q);
      if (awake) {
        f('#12406a', 2 + i * step, Y(mean), step, h);
        f('#1c5f94', 2 + i * step, Y(mean), step, 3);
        f('#2f8fd0', 2 + i * step, h - 2 - Math.round((Math.abs(c.c - c.o) / vol) * 9), body, h);
      }
      f(awake ? '#ffd860' : '#f5b93c', 2 + i * step, a, 1, b - a + 1);
      f(awake ? '#ffd860' : '#f5b93c', 2 + i * step, Y(mean), step, 1);
    });
    candles.forEach((c, i) => {
      const x = 2 + i * step;
      const [color, edge] = c.c >= c.o ? ['#2fd27a', '#b4ffd0'] : ['#ff4a62', '#ffc0c6'];
      f(color, x + (body - 1) / 2, Y(c.h), 1, Math.max(1, Y(c.l) - Y(c.h)));
      const y = Y(Math.max(c.o, c.c));
      const tall = Math.max(1, Y(Math.min(c.o, c.c)) - y);
      f(color, x, y, body, tall);
      if (body > 2) f(edge, x, y, 1, tall);
    });
    // where the price is now
    const last = candles[candles.length - 1];
    for (let x = n % 2; x < w; x += 4) f('#ffffff', x, Y(last.c), 1, 1);
    if (wave < w) {
      f('#050c1a', wave, 0, w, h);
      ['#1c5f94', '#2f8fd0', '#8af0ff', '#ffffff'].forEach((c, i) => f(c, wave - 9 + i * 3, 0, 3, h));
    }
    if (header) {
      f('#14254a', 0, 0, w, 11);
      f('#f5b93c', 0, 11, w, 1);
      g.font = '8px "Press Start 2P", monospace';
      g.textBaseline = 'top';
      g.fillStyle = '#dfe8ff';
      g.fillText(header, 3, 2);
      g.fillStyle = last.c >= last.o ? '#5cf0a0' : '#ff7a8a';
      const text = price.toFixed(0);
      g.fillText(text, w - 11 - text.length * 8, 2);
      if (n % 2 === 0) f('#ff4a62', w - 8, 3, 5, 5);
    }
    texture.needsUpdate = true;
  }
  draw();

  let acc = 0;
  function tick(dt) {
    if (wave < w) {
      wave += dt * w * 0.95;
      return draw();
    }
    acc += dt;
    if (acc < 0.35) return;
    acc = 0;
    n++;
    const last = candles[candles.length - 1];
    last.c += (rnd() - 0.47) * vol * 0.3;
    last.h = Math.max(last.h, last.c);
    last.l = Math.min(last.l, last.c);
    price = last.c;
    if (n % 8 === 0) push();
    draw();
  }
  return {
    texture,
    tick,
    /** From now on there is more light in it. A wave draws it again from the left, unless it was awake already in another visit. */
    wake(already) {
      awake = true;
      if (!already) wave = 0;
      draw();
    },
  };
}
