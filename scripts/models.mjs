// Packs the free 3D models the game uses into public/models/kaykit.bin, read by src/kit.js.
// They are by Kay Lousberg (www.kaylousberg.com), licence CC0: free for any use, credit not required (we give it anyway).
//
//   git clone --depth 1 https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0 <dir>/dungeon
//   git clone --depth 1 https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 <dir>/heroes
//   node scripts/models.mjs <dir>
//
// To use one more model, add its name to PIECES and run it again.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

const PIECES = `
  wall wall_half wall_archedwindow_gated wall_arched wall_broken wall_cracked wall_shelves wall_doorway
  pillar pillar_decorated column barrier barrier_column
  floor_tile_large floor_tile_small floor_tile_small_broken_A floor_tile_small_broken_B floor_tile_small_weeds_A floor_tile_small_weeds_B
  floor_tile_big_grate floor_wood_large floor_dirt_large floor_dirt_large_rocky rubble_half rubble_large
  torch_mounted candle_lit candle_thin_lit candle_melted candle_triple banner_shield_red banner_patternA_blue sword_shield
  barrel_large barrel_large_decorated barrel_small barrel_small_stack keg box_large box_small box_small_decorated crates_stacked
  trunk_large_A trunk_medium_B trunk_small_A chest_gold coin coin_stack_large coin_stack_medium coin_stack_small
  table_long table_medium_tablecloth table_small table_small_decorated_B stool chair shelves shelf_small_candles
  bottle_A_green bottle_B_brown key`.trim().split(/\s+/);
const HERO = { file: 'Rogue_Hooded', skip: /Knife|Crossbow|Throwable|Cape/ };
// our name: theirs. The strokes are for the katana, the hand that holds it is the bone "handslot.r".
const CLIPS = { idle: 'Idle', walk: 'Walking_A', run: 'Running_A', stroke: '1H_Melee_Attack_Slice_Diagonal', stroke2: '1H_Melee_Attack_Slice_Horizontal', use: 'Interact', cheer: 'Cheer' };
const FPS = 24;
const GRID = 256; // steps in one unit of the models: their positions are rounded to this
const FLAME = 25; // colour strip of the flames of our candles, see COLOURS in src/kit.js

const dir = process.argv[2];
if (!dir) throw new Error('usage: node scripts/models.mjs <folder with the two KayKit repositories>');
const dungeon = `${dir}/dungeon/addons/kaykit_dungeon_remastered/Assets/gltf/`;
const heroes = `${dir}/heroes/addons/kaykit_character_pack_adventures/Characters/gltf/`;

// ---------- reading a .glb
function glb(file) {
  const b = readFileSync(file);
  const n = b.readUInt32LE(12);
  const json = JSON.parse(b.toString('utf8', 20, 20 + n));
  const bin = b.subarray(20 + n + 8);
  const read = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView];
    const k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const [size, get] = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] }[a.componentType];
    const at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), step = v.byteStride ?? size * k;
    const out = [];
    for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) out.push(bin[get](at + q * step + c * size) / (a.normalized ? 2 ** (8 * size) - 1 : 1));
    return out;
  };
  return { json, read };
}
const openPiece = (name) => {
  for (const end of ['.gltf.glb', '.glb']) try { return glb(dungeon + name + end); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  throw new Error('no model called ' + name);
};

// ---------- writing: one plane per kind of number, so that equal things are near each other and compress well
const planes = Array.from({ length: 13 }, () => []);
const [XL, XH, YL, YH, ZL, ZH, NU, NV, STRIP, SHADE, INDEX, JOINT, WEIGHT] = planes;
const int16 = (lo, hi, v) => { if (Math.abs(v) > 32767) throw new Error('step too big for 16 bits'); lo.push(v & 255); hi.push((v >> 8) & 255); };
const sign = (v) => (v < 0 ? -1 : 1);
function normalToOct(x, y, z) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / s, v = y / s;
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * sign(u), (1 - Math.abs(u)) * sign(v)];
  return [Math.round(u * 127), Math.round(v * 127)];
}

/** Adds triangles to the planes. Returns [vertices, indices]. */
function pack(parts, { recolour, skin } = {}) {
  const seen = new Map();
  const last = [0, 0, 0];
  let indices = 0;
  for (const p of parts) for (const i of p.index) {
    const at = [0, 1, 2].map((c) => Math.round(p.position[i * 3 + c] * GRID));
    const normal = normalToOct(...p.normal.slice(i * 3, i * 3 + 3));
    const [u, v] = p.uv.slice(i * 2, i * 2 + 2);
    let strip = Math.floor(v * 4) * 8 + Math.floor(u * 8);
    if (recolour) strip = recolour(strip);
    const shade = Math.round(((v * 4) % 1) * 255);
    const bones = skin ? skin(p, i) : [];
    const key = [at, normal, strip, shade, bones].join();
    let n = seen.get(key);
    const fresh = n === undefined;
    if (fresh) {
      n = seen.size;
      seen.set(key, n);
      at.forEach((value, c) => { int16(planes[c * 2], planes[c * 2 + 1], value - last[c]); last[c] = value; });
      NU.push(normal[0] & 255); NV.push(normal[1] & 255); STRIP.push(strip); SHADE.push(shade);
      if (skin) { JOINT.push(...bones[0]); WEIGHT.push(...bones[1]); }
    }
    // 0 = a vertex never used before, else how far back it is
    let back = fresh ? 0 : seen.size - n;
    do { INDEX.push((back & 127) | (back > 127 ? 128 : 0)); back >>= 7; } while (back);
    indices++;
  }
  return [seen.size, indices];
}

const partsOf = ({ json, read }, node) => json.meshes[node.mesh].primitives.map((p) => ({
  index: read(p.indices), position: read(p.attributes.POSITION), normal: read(p.attributes.NORMAL), uv: read(p.attributes.TEXCOORD_0),
  ...(p.attributes.JOINTS_0 !== undefined && { joints: read(p.attributes.JOINTS_0), weights: read(p.attributes.WEIGHTS_0) }),
}));

const head = { by: 'Kay Lousberg, www.kaylousberg.com, CC0', grid: GRID, pieces: {} };
let triangles = 0;
for (const name of PIECES) {
  const g = openPiece(name);
  const lit = /_lit$|_candles$/.test(name);
  for (const node of g.json.nodes) if (node.mesh !== undefined) {
    const [v, i] = pack(partsOf(g, node), { recolour: lit && ((s) => (s === 23 ? FLAME : s)) });
    // doors and lids are pieces of their own, with the point they turn around
    head.pieces[node.name] = node.translation ? [v, i, ...node.translation.map((n) => +n.toFixed(4))] : [v, i];
    triangles += i / 3;
  }
}

// ---------- the hero: one skin, only the bones that move it, clips read again at an even pace
{
  const g = glb(heroes + HERO.file + '.glb');
  const { json, read } = g;
  const { joints, inverseBindMatrices } = json.skins[0];
  const parent = {};
  json.nodes.forEach((n, i) => n.children?.forEach((c) => (parent[c] = i)));
  const bodies = json.nodes.filter((n) => n.skin !== undefined && !HERO.skip.test(n.name));
  const parts = bodies.flatMap((n) => partsOf(g, n));
  const used = new Set();
  for (const p of parts) p.weights.forEach((w, i) => w > 0.004 && used.add(joints[p.joints[i]]));
  used.add(json.nodes.findIndex((n) => n.name === 'handslot.r'));
  for (const b of [...used]) for (let q = parent[b]; joints.includes(q); q = parent[q]) used.add(q);
  const bones = joints.filter((b) => used.has(b)); // parents come before their children
  const inverse = read(inverseBindMatrices);
  const round = (list) => Array.from(list, (n) => +n.toFixed(5));
  const rest = (b) => { const n = json.nodes[b]; return { t: n.translation ?? [0, 0, 0], r: n.rotation ?? [0, 0, 0, 1], s: n.scale ?? [1, 1, 1] }; };
  const [vertices, indices] = pack(parts, { skin: (p, i) => {
    const w = [0, 1, 2, 3].map((k) => Math.round(p.weights[i * 4 + k] * 255));
    w[w.indexOf(Math.max(...w))] += 255 - w.reduce((a, b) => a + b, 0); // they must add up to one
    return [[0, 1, 2, 3].map((k) => (w[k] ? bones.indexOf(joints[p.joints[i * 4 + k]]) : 0)), w];
  } });
  triangles += indices / 3;

  const MOVES = [];
  const clips = {};
  for (const [name, theirs] of Object.entries(CLIPS)) {
    const a = json.animations.find((c) => c.name === theirs);
    if (!a) throw new Error('no clip called ' + theirs);
    const tracks = new Map(a.channels.map((c) => { const s = a.samplers[c.sampler]; return [c.target.node + c.target.path, { time: read(s.input), value: read(s.output) }]; }));
    const length = Math.max(...[...tracks.values()].map((t) => t.time.at(-1)));
    const frames = Math.round(length * FPS) + 1;
    const at = (track, size, f) => {
      const t = (f / (frames - 1)) * length;
      let i = track.time.findIndex((k) => k >= t - 1e-6);
      if (i < 0) i = track.time.length - 1;
      const j = Math.max(0, i - 1), k = i === j ? 0 : (t - track.time[j]) / (track.time[i] - track.time[j]);
      const A = track.value.slice(j * size, j * size + size), B = track.value.slice(i * size, i * size + size);
      const flip = size === 4 && A.reduce((s, v, q) => s + v * B[q], 0) < 0 ? -1 : 1;
      const v = A.map((x, q) => x + (B[q] * flip - x) * k);
      const l = size === 4 ? Math.hypot(...v) : 1;
      return v.map((x) => x / l);
    };
    const list = [];
    bones.forEach((b, n) => [['rotation', 4, 'r', 32767], ['translation', 3, 't', 4096], ['scale', 3, 's', 4096]].forEach(([path, size, key, step], kind) => {
      const track = tracks.get(b + path);
      if (!track) return;
      const values = [];
      for (let f = 0; f < frames; f++) {
        const v = at(track, size, f), last = values.at(-1) ?? rest(b)[key];
        // q and -q are the same rotation: keep the one near the frame before, so the steps are small
        values.push(size === 4 && v.reduce((s, x, c) => s + x * last[c], 0) < 0 ? v.map((x) => -x) : v);
      }
      const off = (list, v) => Math.max(...list.map((q) => Math.max(...q.map((x, c) => Math.abs(x - v[c])))));
      const still = off(values, values[0]) < (kind ? 0.002 : 0.0008);
      if (still && off([values[0]], rest(b)[key]) < (kind ? 0.002 : 0.0008)) return; // same as the pose the hero is born with
      list.push([n, kind, still ? 1 : 0]);
      for (let c = 0; c < size; c++) { let before = 0; for (const v of still ? [values[0]] : values) { const q = Math.round(v[c] * step); MOVES.push(q - before); before = q; } }
    }));
    clips[name] = { length: +length.toFixed(4), frames, tracks: list.flat() };
  }
  head.hero = {
    size: [vertices, indices], moves: MOVES.length, clips,
    bones: bones.map((b) => ({ name: json.nodes[b].name, parent: bones.indexOf(parent[b]), ...Object.fromEntries(Object.entries(rest(b)).map(([k, v]) => [k, round(v)])), inverse: round(inverse.slice(joints.indexOf(b) * 16, joints.indexOf(b) * 16 + 16)) })),
  };
  const lo = [], hi = [];
  for (const v of MOVES) int16(lo, hi, v);
  planes.push(lo, hi);
}

const text = Buffer.from(JSON.stringify({ ...head, planes: planes.map((p) => p.length) }));
const size = Buffer.alloc(4);
size.writeUInt32LE(text.length);
const raw = Buffer.concat([size, text, ...planes.map((p) => Buffer.from(p))]);
const packed = deflateRawSync(raw, { level: 9, memLevel: 9 });
mkdirSync('public/models', { recursive: true });
writeFileSync('public/models/kaykit.bin', packed);
writeFileSync('public/models/LICENSE.txt', `kaykit.bin holds models by Kay Lousberg (www.kaylousberg.com), made smaller by scripts/models.mjs:
KayKit Dungeon Remastered 1.0     https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0
KayKit Character Pack Adventurers https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0

Licence: Creative Commons Zero, CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/
Free for personal and commercial use, credit is not mandatory. Thank you, Kay!
`);
console.log(Object.keys(head.pieces).length, 'pieces,', triangles, 'triangles,', head.hero.bones.length, 'bones,', Object.keys(CLIPS).length, 'clips:', (raw.length / 1024).toFixed(0), 'KB raw,', (packed.length / 1024).toFixed(0), 'KB packed');
console.log(planes.map((p, i) => `${'XL XH YL YH ZL ZH NU NV STRIP SHADE INDEX JOINT WEIGHT MOVElo MOVEhi'.split(' ')[i]} ${(deflateRawSync(Buffer.from(p), { level: 9 }).length / 1024).toFixed(1)}`).join('  '), ' json', (deflateRawSync(text).length / 1024).toFixed(1));
