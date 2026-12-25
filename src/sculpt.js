// Round shapes for statues: balls and bones that melt into each other, then turned into triangles.

/**
 * bones: [[ax, ay, az, ra, bx, by, bz, rb], ...], from a to b with a radius at each end, in tiles.
 * One with `z` different from 0 is there twice, on both sides (z and -z), unless `alone` says its number.
 * Returns a piece for a KitBatch, painted light above and dark below.
 */
export function sculpt(bones, strip, { step = 0.04, melt = 0.06, alone = [] } = {}) {
  const all = bones.flatMap((b, i) => (Math.max(Math.abs(b[2]), Math.abs(b[6])) < 1e-6 || alone.includes(i) ? [b] : [b, b.map((v, k) => (k === 2 || k === 6 ? -v : v))]));
  const B = all.map(([ax, ay, az, ra, bx, by, bz, rb]) => {
    const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
    return { ax, ay, az, ra, ux, uy, uz, grow: rb - ra, long: ux * ux + uy * uy + uz * uz || 1 };
  });
  /** How far a point is from the skin, negative inside. */
  const far = (x, y, z) => {
    let d = 1e3;
    for (const b of B) {
      const [px, py, pz] = [x - b.ax, y - b.ay, z - b.az];
      const t = Math.max(0, Math.min(1, (px * b.ux + py * b.uy + pz * b.uz) / b.long));
      const e = Math.sqrt((px - b.ux * t) ** 2 + (py - b.uy * t) ** 2 + (pz - b.uz * t) ** 2) - b.ra - b.grow * t;
      const h = Math.max(0, melt - Math.abs(d - e)) / melt;
      d = Math.min(d, e) - h * h * melt * 0.25;
    }
    return d;
  };
  const lo = [0, 1, 2].map((c) => Math.min(...all.map((b) => Math.min(b[c] - b[3], b[4 + c] - b[7]))) - step * 1.5);
  const hi = [0, 1, 2].map((c) => Math.max(...all.map((b) => Math.max(b[c] + b[3], b[4 + c] + b[7]))) + step * 1.5);
  const n = lo.map((l, c) => Math.ceil((hi[c] - l) / step) + 1);
  const id = (i, j, k) => (k * n[1] + j) * n[0] + i;
  const field = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) field[id(i, j, k)] = far(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);

  // surface nets: one point in every cell the skin passes through, one square for every edge it crosses
  const piece = { position: [], normal: [], strip: [], shade: [], index: [] };
  const point = new Int32Array(field.length).fill(-1);
  const top = hi[1] - lo[1];
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const at = [0, 0, 0];
        let crossed = 0;
        for (let axis = 0; axis < 3; axis++)
          for (let e = 0; e < 4; e++) {
            const a = [0, 0, 0];
            a[(axis + 1) % 3] = e & 1;
            a[(axis + 2) % 3] = e >> 1;
            const b = [...a];
            b[axis] = 1;
            const [f, g] = [field[id(i + a[0], j + a[1], k + a[2])], field[id(i + b[0], j + b[1], k + b[2])]];
            if (f < 0 === g < 0) continue;
            a[axis] = f / (f - g);
            for (let c = 0; c < 3; c++) at[c] += a[c];
            crossed++;
          }
        if (!crossed) continue;
        const p = at.map((v, c) => lo[c] + ([i, j, k][c] + v / crossed) * step);
        const s = step * 0.5;
        const m = [0, 1, 2].map((c) => far(...p.map((v, q) => (q === c ? v + s : v))) - far(...p.map((v, q) => (q === c ? v - s : v))));
        const l = Math.hypot(...m) || 1;
        point[id(i, j, k)] = piece.strip.length;
        piece.position.push(...p.map((v) => v * 2)); // a unit of the models is half a tile
        piece.normal.push(...m.map((v) => v / l));
        piece.strip.push(strip);
        piece.shade.push(Math.max(0, Math.min(255, Math.round(135 - (m[1] / l) * 85 - ((p[1] - lo[1]) / top - 0.5) * 50))));
      }
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++)
        for (let axis = 0; axis < 3; axis++) {
          const inside = field[id(i, j, k)] < 0;
          const o = [i, j, k];
          o[axis]++;
          if (inside === field[id(...o)] < 0) continue;
          const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
          const [a, b, c, d] = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([p, q]) => {
            const w = [i, j, k];
            w[u] -= p;
            w[v] -= q;
            return point[id(...w)];
          });
          piece.index.push(...(inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
        }
  return piece;
}
