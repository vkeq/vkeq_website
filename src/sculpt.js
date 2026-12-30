// Round shapes for statues: balls and bones that melt into each other, then turned into triangles.

// The edges of a cube: the corner where each begins (1 = x, 2 = y, 4 = z) and its axis
const EDGES = [0, 1, 2].flatMap((axis) => [0, 1, 2, 3].map((e) => [((e & 1) << ((axis + 1) % 3)) | ((e >> 1) << ((axis + 2) % 3)), axis]));

/**
 * bones: [[ax, ay, az, ra, bx, by, bz, rb], ...], from a to b with a radius at each end, in tiles.
 * One with `z` different from 0 is there twice, on both sides (z and -z), unless `alone` says its number.
 * Returns a piece for a KitBatch, painted light above and dark below.
 */
export function sculpt(bones, strip, { step = 0.04, melt = 0.06, alone = [] } = {}) {
  const all = bones.flatMap((b, i) => (Math.max(Math.abs(b[2]), Math.abs(b[6])) < 1e-6 || alone.includes(i) ? [b] : [b, b.map((v, k) => (k === 2 || k === 6 ? -v : v))]));
  const B = all.map(([ax, ay, az, ra, bx, by, bz, rb]) => {
    const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
    const long = ux * ux + uy * uy + uz * uz;
    // `mx, my, mz`: its middle. Farther than `reach` from there it cannot be nearer than what is known already, nor melt into it
    return { ax, ay, az, ra, ux, uy, uz, grow: rb - ra, long: long || 1, mx: ax + ux / 2, my: ay + uy / 2, mz: az + uz / 2, reach: Math.sqrt(long) / 2 + Math.max(ra, rb) + melt };
  });
  /** How far a point is from the skin, negative inside. */
  const far = (x, y, z) => {
    let d = 1e3;
    for (const b of B) {
      const [qx, qy, qz] = [x - b.mx, y - b.my, z - b.mz];
      if (qx * qx + qy * qy + qz * qz > Math.max(0, d + b.reach) ** 2) continue;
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
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => id(c & 1, (c >> 1) & 1, c >> 2));
  const piece = { position: [], normal: [], strip: [], shade: [], index: [] };
  const point = new Int32Array(field.length).fill(-1);
  const top = hi[1] - lo[1];
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const here = id(i, j, k);
        let inside = 0;
        for (const c of corners) if (field[here + c] < 0) inside++;
        if (!inside || inside === 8) continue; // nearly all of them: nothing of the skin is here
        let [x, y, z, crossed] = [0, 0, 0, 0];
        for (const [c, axis] of EDGES) {
          const f = field[here + corners[c]];
          const g = field[here + corners[c | (1 << axis)]];
          if (f < 0 === g < 0) continue;
          const k = f / (f - g);
          x += axis === 0 ? k : c & 1;
          y += axis === 1 ? k : (c >> 1) & 1;
          z += axis === 2 ? k : c >> 2;
          crossed++;
        }
        x = lo[0] + (i + x / crossed) * step;
        y = lo[1] + (j + y / crossed) * step;
        z = lo[2] + (k + z / crossed) * step;
        const s = step * 0.5;
        const nx = far(x + s, y, z) - far(x - s, y, z);
        const ny = far(x, y + s, z) - far(x, y - s, z);
        const nz = far(x, y, z + s) - far(x, y, z - s);
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        point[here] = piece.strip.length;
        piece.position.push(x * 2, y * 2, z * 2); // a unit of the models is half a tile
        piece.normal.push(nx / l, ny / l, nz / l);
        piece.strip.push(strip);
        piece.shade.push(Math.max(0, Math.min(255, Math.round(135 - (ny / l) * 85 - ((y - lo[1]) / top - 0.5) * 50))));
      }
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++)
        for (let axis = 0; axis < 3; axis++) {
          const here = id(i, j, k);
          const inside = field[here] < 0;
          if (inside === field[here + corners[1 << axis]] < 0) continue;
          const [u, v] = [corners[1 << ((axis + 1) % 3)], corners[1 << ((axis + 2) % 3)]];
          const [a, b, c, d] = [point[here], point[here - u], point[here - u - v], point[here - v]];
          piece.index.push(...(inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
        }
  return piece;
}
