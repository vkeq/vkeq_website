// Build a single-file version of the game page for publishing as a claude.ai artifact.
import { build } from 'vite';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const root = process.cwd(), out = process.argv[2] || root + '/dist-single';
const outDir = out + '/single-dist';
await build({ root, configFile: false, logLevel: 'error', build: { outDir, emptyOutDir: true, modulePreload: false, assetsInlineLimit: 100000000, rollupOptions: { input: root + '/index.html', output: { codeSplitting: false } } } });
const html = readFileSync(outDir + '/index.html', 'utf8');
const assets = readdirSync(outDir + '/assets');
const sounds = readdirSync(root + '/public/sounds').filter((f) => f.endsWith('.bin')).map((f) => [f.slice(0, -4), readFileSync(root + '/public/sounds/' + f, 'base64')]);
// what index.html asks for early (fonts, pictures of the title) stays a file for Vite, whatever its size
const TYPES = { woff2: 'font/woff2', webp: 'image/webp' };
const read = (kind) => assets.filter((f) => f.endsWith(kind)).map((f) => readFileSync(outDir + '/assets/' + f, 'utf8')
  .replace(/\/assets\/([\w-]+\.(woff2|webp))/g, (_, name, type) => `data:${TYPES[type]};base64,${readFileSync(outDir + '/assets/' + name, 'base64')}`));
const js = read('.js');
const css = read('.css').join('\n');
if ((css + js).includes('/assets/')) throw new Error('a file is missing from the single page');
if (js.length !== 1) throw new Error('expected one js chunk, got ' + js.length);
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')).replace(/<script[^>]*src=[^>]*><\/script>/g, '');
const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content" />
<title>vkeq's Dungeon</title>
<meta name="claude:search" content="A 3D pixel art game in the browser: a hooded hero with a katana explores a dungeon seen from above. Five rooms, an entrance hall, a library, a treasure room, a portal room and a trophy hall, open panels about a trader, the results and the social profiles. Barrels break, coins jump out, quests win trophies, and three more rooms are hidden." />
<meta name="description" content="vkeq, day trader. A 3D pixel dungeon to explore." />
<style>
:root { color-scheme: dark; }
${css}
</style>
</head>
<body>
${body}
<script>window.__models = '${readFileSync(root + '/public/models/kaykit.bin', 'base64')}'; window.__sounds = ${JSON.stringify(Object.fromEntries(sounds))}</script>
<script type="module">
${js[0].replace(/<\/script/g, '<\\/script')}
</script>
</body>
</html>
`;
writeFileSync(out + '/vkeq-dungeon.html', page);
console.log('written', (page.length / 1024).toFixed(0) + ' KB');
