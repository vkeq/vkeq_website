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
