// "Read the tape": invented scenes of order flow, each from a seed. No DOM here, so `npm run check` can read them.
// Who is patient waits in a price row; who is in a hurry takes what waits on the other side. The price moves only when
// nothing is left there. `bid` is the highest row where buyers wait: sellers wait from the next row up.

export const KINDS = ['absorption', 'exhaustion', 'breakout', 'nothing'];
export const [BUY, SELL] = [1, -1];
export const ROWS = 11; // a phone shows the nine in the middle: nobody trades in the first and in the last, and the price stays a row away from them
export const STOP = 16; // seconds: here the tape waits for an answer
export const END = 20.5; // what comes after is seen only then

function createMarket(random) {
  const between = (a, b) => a + Math.floor(random() * (b - a + 1));
  const waiting = Array.from({ length: ROWS }, () => between(3, 5));
  const orders = [];
  const [trades, path] = [[], []];
  let [t, bid, stop] = [0, 0, 0];
  const place = (row, size, late = 0) => {
    waiting[row] = size;
    orders.push({ t: t + late, row, size });
  };
  const touched = (side) => (side === BUY ? bid + 1 : bid); // the row where somebody in a hurry finds the others
  function take(side, size) {
    const row = touched(side);
    t += 0.5 + random() * 0.35;
    trades.push({ t, row, size, side });
    place(row, waiting[row] - size);
    if (waiting[row]) return;
    bid += side;
    path.push({ t, row: bid });
    place(row, between(3, 5), 0.25); // the other side takes the empty place
  }
  return {
    between,
    start(row, wall) {
      bid = row;
      path.push({ t, row });
      if (wall) waiting[wall] = 12;
      waiting.forEach((size, i) => place(i, size));
    },
    /** One after the other they take all that waits: the price moves by a row. */
    eat(side, ...sizes) {
      place(touched(side), sizes.reduce((a, b) => a + b));
      for (const size of sizes) take(side, size);
    },
    /** They take a part of it, and who is patient puts it back up to `full`: the price stays. */
    hit(side, size, full = 5) {
      const row = touched(side);
      if (waiting[row] <= size) place(row, full);
      take(side, size);
      if (waiting[row] < full / 2) place(row, full, 0.25);
    },
    pause: (seconds) => (t += seconds),
    now: () => t,
    stop: () => (stop = t + 0.3), // with what the patient ones put back
    done: () => ({ trades, orders, path, stop, end: t }),
  };
}

// Each script is written for one side and mirrored for the other. It gives back where the sign is.
const SCRIPTS = {
  // Sellers in a hurry hit the same row again and again, and it does not give way: somebody patient keeps buying there.
  absorption(m) {
    const level = m.between(2, 5);
    if (m.between(0, 1)) {
      m.start(level + 3); // at the bottom of a fall...
      m.eat(SELL, m.between(3, 4));
      m.hit(BUY, 1);
      m.eat(SELL, 2, m.between(2, 3));
      m.eat(SELL, m.between(3, 5));
    } else {
      m.start(level - 1); // ...or halfway up a climb
      for (const size of [3, 4, 5]) m.eat(BUY, size);
      m.hit(SELL, 1);
      m.eat(SELL, m.between(3, 4));
      m.eat(SELL, m.between(2, 4));
    }
    const from = m.now();
    const hits = m.between(8, 10);
    for (let i = 1; i <= hits; i++) {
      m.hit(SELL, m.between(3, 5), 7);
      if (i % 3 === 0 && i < hits) m.hit(BUY, m.between(1, 2));
    }
    const to = m.now();
    const lift = m.between(0, 1);
    if (lift) m.eat(BUY, m.between(2, 3));
    m.stop();
    m.hit(SELL, 1, 7);
    m.eat(BUY, 2, 3);
    for (let i = lift; i < 2; i++) m.eat(BUY, m.between(3, 5));
    return { from, to, low: level, high: level };
  },

  // The price climbs in small steps, but each push has fewer and smaller buyers. They stop, and the first sellers arrive.
  exhaustion(m) {
    const foot = m.between(2, 4);
    if (m.between(0, 1)) {
      m.start(foot + 3); // a weak answer to a fall...
      m.eat(SELL, 4, m.between(2, 3));
      m.eat(SELL, m.between(4, 5));
      m.eat(SELL, m.between(3, 5));
    } else {
      m.start(foot - 1); // ...or the end of a climb
      m.eat(BUY, 5, m.between(4, 5));
      m.hit(SELL, 1);
    }
    m.eat(BUY, 4, m.between(4, 5), m.between(3, 4));
    m.hit(SELL, m.between(1, 2));
    const from = m.now(); // three pushes: three buyers, then two, then one
    m.eat(BUY, m.between(3, 4), 3, 3);
    m.hit(SELL, m.between(1, 2));
    m.hit(SELL, 1);
    m.pause(0.3);
    m.eat(BUY, 2, 2);
    m.hit(SELL, m.between(1, 2));
    m.pause(0.5);
    m.eat(BUY, 1);
    m.pause(0.8);
    m.hit(SELL, m.between(2, 3), 6);
    if (m.between(0, 1)) m.eat(SELL, m.between(3, 4));
    else m.hit(SELL, m.between(2, 3), 6);
    const to = m.now();
    if (m.between(0, 1)) m.hit(BUY, 1);
    m.stop();
    m.eat(SELL, m.between(2, 3), 2);
    for (let i = 0; i < 2; i++) m.eat(SELL, m.between(3, 5));
    return { from, to, low: foot + 2, high: foot + 4 };
  },

  // A row full of sellers holds twice, then buyers eat all of it and keep paying more. Back on that row, the price stays up.
  breakout(m) {
    const wall = m.between(4, 5);
    if (m.between(0, 1)) {
      m.start(wall - 1, wall); // it was already there...
      m.eat(SELL, m.between(3, 4), 2);
      m.eat(SELL, m.between(3, 4));
      m.eat(BUY, m.between(2, 3));
    } else {
      m.start(wall - 3, wall); // ...or it gets there now
      m.eat(BUY, m.between(3, 4));
      m.hit(SELL, 1);
    }
    for (let i = 0; i < 2; i++) {
      m.eat(BUY, m.between(2, 4));
      m.hit(BUY, m.between(2, 3), 12);
      m.hit(BUY, m.between(2, 4), 12);
      m.eat(SELL, m.between(2, 4));
    }
    m.eat(BUY, m.between(2, 4));
    const from = m.now();
    m.eat(BUY, 5, m.between(4, 5), m.between(4, 5));
    m.eat(BUY, 4);
    m.eat(BUY, 5);
    m.pause(0.4);
    m.eat(SELL, m.between(1, 3));
    m.eat(SELL, m.between(2, 3));
    m.hit(SELL, m.between(1, 2), 8);
    m.hit(SELL, m.between(1, 2), 8);
    const to = m.now();
    const lift = m.between(0, 1);
    if (lift) m.eat(BUY, m.between(2, 3));
    m.stop();
    for (let i = lift; i < 3; i++) m.eat(BUY, m.between(2, 3), 3);
    return { from, to, low: wall, high: wall + 2 };
  },

  // Small trades on both sides, the price turns around the same rows, nobody insists.
  nothing(m) {
    const middle = m.between(3, 6);
    let off = 0; // rows from the middle
    m.start(middle);
    const legs = (n) => {
      for (let i = 0; i < n; i++) {
        const side = off ? -off : m.between(0, 1) ? BUY : SELL;
        if (i % 3) m.hit(-side, m.between(1, 2), 4);
        m.eat(side, ...[[2], [3], [1, 2], [2, 1]][m.between(0, 3)]);
        off += side;
      }
      return m.now();
    };
    const from = legs(4);
    const to = legs(5);
    m.stop();
    legs(3);
    return { from, to, low: middle, high: middle + 1 };
  },
};

/**
 * A scene: `trades` { t, row, size, side }, `orders` { t, row, size } (from then on so many wait in that row),
 * `path` { t, row } (the bid), `winner` 'buyers', 'sellers' or 'none', `sign` { from, to, low, high }, `price` of the row 0.
 */
export function createScene(seed) {
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const m = createMarket(random);
  const kind = KINDS[m.between(0, 3)];
  const flipped = m.between(0, 1) === 1;
  const price = m.between(21, 78);
  const sign = SCRIPTS[kind](m);
  const { trades, orders, path, stop, end } = m.done();

  // every scene lasts the same, or its length would give the answer away
  const at = (t) => (t <= stop ? (t / stop) * (STOP - 0.3) : STOP + ((t - stop) / (end - stop)) * (END - 0.6 - STOP));
  const flip = (row, top = ROWS - 1) => (flipped ? top - row : row);
  const level = flip(sign.low); // the row that the explanation names
  const [low, high] = [level, flip(sign.high)].sort((a, b) => a - b);
  const up = kind !== 'exhaustion' ? !flipped : flipped;
  return {
    kind,
    winner: kind === 'nothing' ? 'none' : up ? 'buyers' : 'sellers',
    price,
    trades: trades.map((x) => ({ ...x, t: at(x.t), row: flip(x.row), side: flipped ? -x.side : x.side })),
    orders: orders.map((x) => ({ ...x, t: at(x.t), row: flip(x.row) })).sort((a, b) => a.t - b.t),
    path: path.map((x) => ({ t: at(x.t), row: flip(x.row, ROWS - 2) })),
    sign: { from: at(sign.from), to: at(sign.to), low, high, level },
  };
}

/**
 * After the answer, `s` seconds later: in half a second from `left`, where the tape was, back to the sign (or on to it,
 * for who answered before it), then through it again, faster, and on to see what the price did.
 */
export function replay(left, { from, to }, s) {
  if (s < 0.5) return left + (from - left) * Math.sin(s * Math.PI);
  if (s < 3) return from + ((to - from) * (s - 0.5)) / 2.5;
  return Math.min(END, to + (s - 3) * 2);
}

const volume = (trades) => trades.reduce((sum, x) => sum + x.size, 0);

/** The scene in numbers up to `t`, for who does not see it: one step for each price, with who took and who waited there. */
export function tell({ price, trades, orders, path }, t) {
  return path
    .filter((x) => x.t < t)
    .map(({ t: from, row }, i) => {
      const until = Math.min(t, path[i + 1]?.t ?? t);
      const here = trades.filter((x) => x.t > from && x.t <= until);
      const most = (r) => Math.max(...orders.filter((x) => x.row === r && x.t > from && x.t <= until).map((x) => x.size), orders.findLast((x) => x.row === r && x.t <= from).size);
      const [buys, sells] = [BUY, SELL].map((side) => here.filter((x) => x.side === side));
      return {
        bid: price + row, ask: price + row + 1, bids: most(row), asks: most(row + 1),
        buys: buys.length, bought: volume(buys), sells: sells.length, sold: volume(sells),
      };
    });
}

/** What the explanation says of a scene: the price of the level, and how many hit it in a hurry. */
export function signOf({ price, trades, winner, sign: { from, to, level } }) {
  const side = winner === 'buyers' ? SELL : BUY;
  return { p: price + level, n: trades.filter((x) => x.row === level && x.side === side && x.t > from && x.t <= to).length };
}

// Two lines for each kind: what happened, and why it is a sign. An order flow trader reads them: no promises in them.
export const WORDS = {
  en: {
    pc: 'Trading PC',
    pages: { tape: ['Tape', 'Read the tape'], setup: ['Setup', 'Setup'], facts: ['Did you know', 'Did you know?'] },
    canvas: 'A tape of invented trades',
    step: (s) => `Price between ${s.bid} and ${s.ask}. Buying now: ${s.buys}, volume ${s.bought}. Selling now: ${s.sells}, volume ${s.sold}. Waiting: up to ${s.asks} at ${s.ask}, up to ${s.bids} at ${s.bid}.`,
    key: ['buys now', 'sells now', 'waits'],
    question: 'Who is in control?',
    hint: 'Watch who insists, and if the price moves.',
    answers: { buyers: 'Buyers', sellers: 'Sellers', none: 'Not clear' },
    right: { buyers: 'Right, the buyers.', sellers: 'Right, the sellers.', none: 'Right, it is not clear.' },
    wrong: { buyers: 'Not yet: it is the buyers.', sellers: 'Not yet: it is the sellers.', none: 'Not yet: here it is not clear.' },
    score: (right, all, row) => `Read right: ${right} of ${all}${row > 1 ? `, ${row} in a row` : ''}`,
    another: 'Another one',
    note: 'Invented data, not advice.',
    why: {
      absorption: {
        buyers: ({ n, p }) => [`Absorption: ${n} sells hit ${p}, but the price did not fall.`, 'Somebody there kept buying, patiently. It is a sign, not a certainty.'],
        sellers: ({ n, p }) => [`Absorption: ${n} buys hit ${p}, but the price did not rise.`, 'Somebody there kept selling, patiently. It is a sign, not a certainty.'],
      },
      exhaustion: {
        buyers: () => ['Exhaustion: the price was falling, but each push had fewer and smaller sells.', 'Then the sellers stopped and the buyers came in: the fall may turn.'],
        sellers: () => ['Exhaustion: the price was rising, but each push had fewer and smaller buys.', 'Then the buyers stopped and the sellers came in: the climb may turn.'],
      },
      breakout: {
        buyers: ({ p }) => [`A real break: at the third try the buyers took all the orders waiting at ${p}.`, `Back at ${p}, the price did not fall below: the old ceiling is now a floor.`],
        sellers: ({ p }) => [`A real break: at the third try the sellers took all the orders waiting at ${p}.`, `Back at ${p}, the price did not rise above: the old floor is now a ceiling.`],
      },
      nothing: {
        none: ({ p }) => [`Nothing to read: small orders on both sides, and the price always around ${p}.`, 'Nobody insists. Saying so is as good a reading as the others.'],
      },
    },
  },
  it: {
    pc: 'PC di trading',
    pages: { tape: ['Nastro', 'Leggi il nastro'], setup: ['Setup', 'Setup'], facts: ['Lo sapevi', 'Lo sapevi?'] },
    canvas: 'Un nastro di scambi inventati',
    step: (s) => `Prezzo tra ${s.bid} e ${s.ask}. Comprano subito: ${s.buys}, volume ${s.bought}. Vendono subito: ${s.sells}, volume ${s.sold}. In attesa: fino a ${s.asks} a ${s.ask}, fino a ${s.bids} a ${s.bid}.`,
    key: ['compra subito', 'vende subito', 'aspetta'],
    question: 'Chi ha il controllo?',
    hint: 'Guarda chi insiste, e se il prezzo si muove.',
    answers: { buyers: 'Compratori', sellers: 'Venditori', none: 'Non si capisce' },
    right: { buyers: 'Esatto, i compratori.', sellers: 'Esatto, i venditori.', none: 'Esatto, non si capisce.' },
    wrong: { buyers: 'Non ancora: sono i compratori.', sellers: 'Non ancora: sono i venditori.', none: 'Non ancora: qui non si capisce.' },
    score: (right, all, row) => `Letture giuste: ${right} su ${all}${row > 1 ? `, ${row} di fila` : ''}`,
    another: 'Un’altra',
    note: 'Dati inventati, non è consulenza.',
    why: {
      absorption: {
        buyers: ({ n, p }) => [`Assorbimento: ${n} vendite hanno colpito ${p}, ma il prezzo non è sceso.`, 'Lì qualcuno comprava con pazienza. È un segno, non una certezza.'],
        sellers: ({ n, p }) => [`Assorbimento: ${n} acquisti hanno colpito ${p}, ma il prezzo non è salito.`, 'Lì qualcuno vendeva con pazienza. È un segno, non una certezza.'],
      },
      exhaustion: {
        buyers: () => ['Esaurimento: il prezzo scendeva, ma ogni spinta aveva meno vendite, e più piccole.', 'Poi i venditori si sono fermati e sono arrivati i compratori: la discesa può girare.'],
        sellers: () => ['Esaurimento: il prezzo saliva, ma ogni spinta aveva meno acquisti, e più piccoli.', 'Poi i compratori si sono fermati e sono arrivati i venditori: la salita può girare.'],
      },
      breakout: {
        buyers: ({ p }) => [`Rottura vera: al terzo tentativo i compratori hanno preso tutti gli ordini fermi a ${p}.`, `Tornato a ${p}, il prezzo non è sceso sotto: il vecchio tetto ora fa da pavimento.`],
        sellers: ({ p }) => [`Rottura vera: al terzo tentativo i venditori hanno preso tutti gli ordini fermi a ${p}.`, `Tornato a ${p}, il prezzo non è salito sopra: il vecchio pavimento ora fa da tetto.`],
      },
      nothing: {
        none: ({ p }) => [`Niente da leggere: ordini piccoli dalle due parti, e il prezzo sempre intorno a ${p}.`, 'Nessuno insiste. Dirlo è una buona lettura quanto le altre.'],
      },
    },
  },
};
