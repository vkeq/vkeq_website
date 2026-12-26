// What the Performance panel works out from the lists in content.json. scripts/check.mjs tests it.

/** The payouts of each firm, firms and payouts in the order of the list: [[firm, payouts], ...]. */
export function byFirm(payouts) {
  const firms = new Map();
  for (const p of payouts) {
    const firm = String(p.firm ?? '').trim();
    if (!firms.has(firm)) firms.set(firm, []);
    firms.get(firm).push(p);
  }
  return [...firms];
}

/** "Jan 2024 – Oct 2026" → the two ends of the curve. Any other text stays whole, at the start. */
export function ends(period) {
  const text = String(period ?? '');
  const two = text.split(/\s*[–—]\s*|\s+-\s+/);
  return two.length === 2 ? two : [text, ''];
}

const MOST = 12; // columns at most: the last payouts
const TALL = 1.9; // tiles, the column of the largest one
const BESIDE = 1.45; // from the middle of the chest to the first column on each side

/**
 * The payouts as a row of columns on the two sides of the chest, the oldest on the left. One scale for all, from zero.
 * [{ payout, x: tiles from the chest, wide, tall, note: 0 .. 12, higher for a larger amount }]
 */
export function columns(payouts) {
  const list = [...(payouts ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-MOST);
  const amounts = list.map((p) => Math.max(0, Number(p.amount) || 0));
  const largest = Math.max(1, ...amounts);
  const left = Math.ceil(list.length / 2);
  const step = Math.min(0.72, 0.36 + 0.72 / (left - 1)); // closer together when they are many
  return list.map((payout, i) => ({
    payout,
    x: i < left ? -BESIDE - (left - 1 - i) * step : BESIDE + (i - left) * step,
    wide: step - 0.12,
    tall: (TALL * amounts[i]) / largest,
    note: Math.round((12 * amounts[i]) / largest),
  }));
}
