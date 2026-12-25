// npm run icons : draws the pixel logo and writes the icons of the site in public/ (browser tab, home screens).
// The logo is a V: the left stroke is liquid chrome that breaks into drops, the right one a black and silver katana with the point down.
// It is the pixel version of the logo of vkeq-home. The light comes from the top left.
// To change it, change the two maps: every letter is one pixel and a colour of PAL, a space is a cut corner.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

export const PAL = {
  '.': '#1d1534', // night
  ':': '#30245a', // its glow behind the logo
  W: '#ffffff', // chrome and steel, from light to dark
  l: '#cdc0ea',
  m: '#9a90b8',
  d: '#6a6288',
  f: '#3a2f55',
  k: '#07050d', // silk of the hilt
};

// browser tab
const SMALL = [
  ' :::::::::::::: ',
  ':::l::::::::WW::',
  ':Wl:::::::::kl::',
  ':lm:::::::::lk::',
  ':::::::::::kl:::',
  ':lWl:::::::lk:::',
  ':WWdl::::WWWW:::',
  ':WWdl:::::mmWWW:',
  '::WWdl::::Wlm:::',
  '::WWdl::::Wlm:::',
  ':::WWdl::Wlm::::',
  '::::WWl::Wlm::::',
  ':::::WWlWlm:::::',
  '::::::WWWm::::::',
  ':::::::Wm:::::::',
  ' :::::::::::::: ',
];

// home screens, and the banner of the link previews (scripts/banner.cjs)
export const LOGO = [
  '   ..........................   ',
  '  ............................  ',
  ' ........l..................... ',
  '......Wl.................lWl....',
  '......lm....::::::::....lWWlm...',
  '...lWl....::::::::::::..mkkkd...',
  '...WWm...::::::::::::::mklkd....',
  '...lmd.::::::::::::::::mkkkd....',
  '.......::::::::::::::::mklkd....',
  '....lWl::::::::::::::::mkkkd....',
  '...lWWWl::::::::::::::mklkd.....',
  '...WWWdl::::::::::::::mkkkd.....',
  '...WWdfl::::::::::::::mklkd:....',
  '...WWdfl::::::::::::::mkkkd:....',
  '...WWdfl:::::::::::lWWWl::::....',
  '...WWdfl:::::::::::dmmmlWWWWl...',
  '....WWdfl::::::::::::Wlmmmmmd...',
  '....WWdfl::::::::::::WWdml::....',
  '....WWdfl::::::::::::WWdml::....',
  '....:WWdfl::::::::::WWdml:::....',
  '.....WWdfl::::::::::WWdml::.....',
  '.....WWdfl::::::::::WWdml::.....',
  '......WWdfl::::::::WWdml::......',
  '......WWdfl::::::::WWdml:.......',
  '.......WWdfl::::::WWdml::.......',
  '........WWfl::::::Wdml:.........',
  '.........WWfl::::WWdl:..........',
  '..........WWml::WWdl............',
  '...........lWl..Wdl.............',
  ' ............lWWm.............. ',
  '  ............................  ',
  '   ..........................   ',
];

for (const [map, n] of [[SMALL, 16], [LOGO, 32]]) {
  assert.equal(map.length, n, 'rows');
  map.forEach((row, y) => assert.ok(row.length === n && [...row].every((c) => c === ' ' || PAL[c]), `row ${y} of the ${n}x${n} map: "${row}"`));
}

// the night goes under everything, then one path for each colour, where equal neighbours are one rectangle
function svg(map) {
  const path = (letters, color) => {
    const runs = map.flatMap((row, y) => [...row.matchAll(new RegExp(`[${letters}]+`, 'g'))].map(({ 0: run, index: x }) => `M${x} ${y}h${run.length}v1h-${run.length}z`));
    return runs.length ? `<path fill="${color}" d="${runs.join('')}"/>` : '';
  };
  const { ':': night, ...rest } = PAL;
  const paths = path('^ ', night) + Object.entries(rest).map(([c, color]) => path(c, color)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${map.length} ${map.length}" shape-rendering="crispEdges">${paths}</svg>\n`;
}

// `scale` pixels for each letter, in the middle of `size`; `back` fills the corners and the margin, without it they are transparent
function png(map, scale, size = map.length * scale, back) {
  const margin = (size - map.length * scale) / 2;
  const bytes = back ? 3 : 4;
  const line = 1 + size * bytes; // every line starts with its filter: 0, none
  const raw = Buffer.alloc(size * line);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const color = PAL[map[Math.floor((y - margin) / scale)]?.[Math.floor((x - margin) / scale)]] ?? back;
      if (color) raw.write(color.slice(1) + (back ? '' : 'ff'), y * line + 1 + x * bytes, 'hex');
    }
  const u32 = (n) => Buffer.from(n.toString(16).padStart(8, '0'), 'hex');
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    return Buffer.concat([u32(data.length), body, u32(crc32(body))]);
  };
  const head = Buffer.concat([u32(size), u32(size), Buffer.from([8, back ? 2 : 6, 0, 0, 0])]);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// a list of sizes and addresses, then the PNG images one after the other
function ico(images) {
  const list = Buffer.alloc(6 + 16 * images.length);
  list.writeUInt16LE(1, 2); // icon
  list.writeUInt16LE(images.length, 4);
  images.reduce((address, image, i) => {
    const at = 6 + 16 * i;
    list[at] = list[at + 1] = image.readUInt32BE(16); // width and height, from the PNG
    list.writeUInt16LE(1, at + 4); // planes
    list.writeUInt16LE(32, at + 6); // bits
    list.writeUInt32LE(image.length, at + 8);
    list.writeUInt32LE(address, at + 12);
    return address + image.length;
  }, list.length);
  return Buffer.concat([list, ...images]);
}

// not when the banner borrows the drawing
if (process.argv[1].endsWith('icons.mjs')) {
  const files = {
    'favicon.svg': svg(SMALL),
    'favicon.ico': ico([png(SMALL, 1), png(LOGO, 1), png(SMALL, 3)]), // 16, 32, 48
    'apple-touch-icon.png': png(LOGO, 5, 180, PAL['.']),
    'icon-512.png': png(LOGO, 14, 512, PAL['.']), // not 16: a round crop would cut the hilt
  };
  for (const [name, data] of Object.entries(files)) {
    writeFileSync(new URL(`../public/${name}`, import.meta.url), data);
    console.log('saved', name, data.length + ' bytes');
  }
}
