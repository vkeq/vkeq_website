// Dungeon layout on a tile grid. x = column (west→east), z = row (north→south).
// Cell (x, z) is centred at world position (x, 0, z).

export const W = 41;
export const H = 40;

// The ones with `secret` are not on the map until somebody finds the way in (see grid.open).
export const ROOMS = [
  { id: 'entrance', name: "Sala d'Ingresso", x0: 15, z0: 15, x1: 25, z1: 24, floor: 'floorStone', color: '#6b6688' },
  { id: 'treasury', name: 'Sala del Tesoro', x0: 13, z0: 2, x1: 27, z1: 11, floor: 'floorGold', color: '#c9a24a' },
  { id: 'bio', name: 'Biblioteca', x0: 2, z0: 15, x1: 11, z1: 24, floor: 'floorWood', color: '#a8703f' },
  { id: 'social', name: 'Sala dei Portali', x0: 29, z0: 15, x1: 38, z1: 24, floor: 'floorCrystal', color: '#8a5cff' },
  { id: 'trophies', name: 'Sala dei Trofei', x0: 15, z0: 28, x1: 25, z1: 37, floor: 'floorStone', color: '#b8566c' },
  { id: 'shrine', name: 'Giardino segreto', x0: 31, z0: 2, x1: 38, z1: 11, floor: 'own', color: '#ff9ec4', secret: true },
  { id: 'forge', name: 'Fucina delle lame', x0: 2, z0: 2, x1: 9, z1: 11, floor: 'floorStone', color: '#e0703a', secret: true },
  { id: 'observatory', name: 'Osservatorio', x0: 29, z0: 28, x1: 38, z1: 37, floor: 'own', color: '#5a86d8', secret: true },
];

export const CORRIDORS = [
  { x0: 19, z0: 12, x1: 21, z1: 14 }, // ingresso ↔ tesoro
  { x0: 12, z0: 19, x1: 14, z1: 20 }, // ingresso ↔ biblioteca
  { x0: 26, z0: 19, x1: 28, z1: 20 }, // ingresso ↔ portali
  { x0: 19, z0: 25, x1: 21, z1: 27 }, // ingresso ↔ trofei
  { x0: 28, z0: 6, x1: 30, z1: 7, to: 'shrine' }, // tesoro ↔ giardino, behind a wall that the katana can break
  { x0: 10, z0: 6, x1: 12, z1: 7, to: 'forge' }, // tesoro ↔ fucina, behind a wall that sinks
  { x0: 26, z0: 32, x1: 28, z1: 33, to: 'observatory' }, // trofei ↔ osservatorio, behind a round door
];

/** The secret room a room or a passage belongs to, or undefined. */
export const secretOf = (r) => r.to ?? (r.secret ? r.id : undefined);
export const SECRETS = ROOMS.map(secretOf).filter(Boolean);

export const SPAWN = { x: 20, z: 21 };

export const EMPTY = 0;
export const FLOOR = 1;
export const WALL = 2;

/** What is on each tile. A secret room that is not in `found` is not there: solid rock. */
export function layout(found = SECRETS) {
  const cells = Array.from({ length: H }, () => new Array(W).fill(EMPTY));
  const room = Array.from({ length: H }, () => new Array(W).fill(null));
  for (const r of [...ROOMS, ...CORRIDORS].filter((r) => !secretOf(r) || found.includes(secretOf(r))))
    for (let z = r.z0; z <= r.z1; z++)
      for (let x = r.x0; x <= r.x1; x++) {
        cells[z][x] = FLOOR;
        room[z][x] = r.id ?? null;
      }
  const near = [-1, 0, 1];
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++)
      if (cells[z][x] === EMPTY && near.some((dz) => near.some((dx) => cells[z + dz]?.[x + dx] === FLOOR))) cells[z][x] = WALL;
  return { cells, room };
}

export function buildGrid() {
  // Props register exact boxes, so the player can walk right next to them. `taken` counts the ones on each tile:
  // path finding goes around those tiles.
  const taken = Array.from({ length: H }, () => new Array(W).fill(0));
  const colliders = new Set();
  const count = (c, n) => {
    for (let z = Math.floor(c.z0 - c.pad); z <= Math.ceil(c.z1 + c.pad); z++)
      for (let x = Math.floor(c.x0 - c.pad); x <= Math.ceil(c.x1 + c.pad); x++) if (x > c.x0 - c.pad && x < c.x1 + c.pad && z > c.z0 - c.pad && z < c.z1 + c.pad && taken[z]) taken[z][x] += n;
  };

  let found = SECRETS;
  const grid = {
    ...layout(),
    /** From now on the secret rooms do not exist, until each is opened. */
    seal: () => Object.assign(grid, layout((found = []))),
    open: (id) => Object.assign(grid, layout((found = [...found, id]))),
    /** Is this room, or this passage, on the map? */
    knows: (r) => !secretOf(r) || found.includes(secretOf(r)),
    isFloor: (x, z) => grid.cells[z]?.[x] === FLOOR,
    isWall: (x, z) => (grid.cells[z]?.[x] ?? WALL) !== FLOOR,
    isBlocked: (x, z) => grid.isWall(x, z) || taken[z][x] > 0,
    // Box collider centred on (x, z) with half sizes hw, hd. Tiles whose centre the player
    // could not stand on (box grown by `pad`, a hair more than the hero) are blocked for path finding. Returns the box, to take it away later.
    addCollider(x, z, hw, hd = hw, pad = 0.28) {
      const c = { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, pad };
      colliders.add(c);
      count(c, 1);
      return c;
    },
    removeCollider(c) {
      if (colliders.delete(c)) count(c, -1);
    },
    // Does a circle of radius r at (x, z) touch any prop collider?
    hitsProp(x, z, r) {
      for (const c of colliders) {
        const dx = x - Math.max(c.x0, Math.min(x, c.x1));
        const dz = z - Math.max(c.z0, Math.min(z, c.z1));
        if (dx * dx + dz * dz < r * r) return true;
      }
      return false;
    },
    roomAt: (x, z) => grid.room[z]?.[x] ?? null,
  };
  return grid;
}

// Can light go straight from (ax, az) to the tile (x, z), at least to one of its corners? Walls stop it.
export function sees(grid, ax, az, x, z) {
  return [[0, 0], [0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]].some(([dx, dz]) => {
    const n = Math.ceil(Math.hypot(x + dx - ax, z + dz - az) * 8);
    for (let i = 1; i < n; i++) {
      const cx = Math.round(ax + ((x + dx - ax) * i) / n);
      const cz = Math.round(az + ((z + dz - az) * i) / n);
      if ((cx !== x || cz !== z) && grid.cells[cz]?.[cx] === WALL) return false;
    }
    return true;
  });
}

// 8-directional BFS with no corner cutting. goal(x, z) → boolean.
export function findPath(grid, sx, sz, goal) {
  const key = (x, z) => z * W + x;
  const prev = new Map();
  const q = [[sx, sz]];
  prev.set(key(sx, sz), null);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  let found = null;
  while (q.length) {
    const [x, z] = q.shift();
    if (goal(x, z)) {
      found = [x, z];
      break;
    }
    for (const [dx, dz] of dirs) {
      const nx = x + dx;
      const nz = z + dz;
      if (grid.isBlocked(nx, nz) || prev.has(key(nx, nz))) continue;
      if (dx && dz && (grid.isBlocked(x + dx, z) || grid.isBlocked(x, z + dz))) continue;
      prev.set(key(nx, nz), [x, z]);
      q.push([nx, nz]);
    }
  }
  if (!found) return null;
  const path = [];
  let cur = found;
  while (cur) {
    path.unshift({ x: cur[0], z: cur[1] });
    cur = prev.get(key(cur[0], cur[1]));
  }
  return path;
}
