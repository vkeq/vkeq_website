import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

// Dev-only endpoint used by the admin page to save src/content.json on disk.
function adminSave() {
  return {
    name: 'admin-save',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__admin/save', (req, res) => {
        if (req.method === 'GET') {
          res.statusCode = 204;
          return res.end();
        }
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end();
        }
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', async () => {
          try {
            const data = JSON.parse(body);
            if (!data || typeof data !== 'object' || !data.performance || !data.bio) throw new Error('invalid content');
            await writeFile(resolve(import.meta.dirname, 'src/content.json'), JSON.stringify(data, null, 2) + '\n');
            res.setHeader('content-type', 'application/json');
            res.end('{"ok":true}');
          } catch (e) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
          }
        });
      });
    },
  };
}

// The stylesheet comes after the first lines of the page: before them it would keep the squares of the sea from being there at once (see index.html).
// The empty script makes every browser wait for it at that point.
function styleAfterSea() {
  return {
    name: 'style-after-sea',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const [link] = html.match(/<link rel="stylesheet"[^>]*>/) || [];
        return link && html.includes('<!-- style -->') ? html.replace(link, '').replace('<!-- style -->', `${link}<script> </script>`) : html;
      },
    },
  };
}

// src/title.js asks for the game when it runs: the browser is told before, so that the files come while the title is drawn.
function gameSoon() {
  return {
    name: 'game-soon',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle = {} }) {
        const game = Object.values(bundle).find((f) => f.facadeModuleId?.endsWith('/src/main.js'));
        if (!game || !html.includes('id="title"')) return;
        const files = new Set([game.fileName]);
        for (const file of files) bundle[file].imports.forEach((f) => files.add(f));
        const there = [...files].filter((file) => !html.includes(file));
        return there.map((file) => ({ tag: 'link', injectTo: 'head', attrs: { rel: 'modulepreload', crossorigin: true, fetchpriority: 'low', href: (process.env.VITE_BASE || '/') + file } }));
      },
    },
  };
}

export default defineConfig({
  // GitHub Pages serves the site from /<repo>/ unless a custom domain is set (see .github/workflows/deploy.yml)
  base: process.env.VITE_BASE || '/',
  plugins: [adminSave(), styleAfterSea(), gameSoon()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
      },
    },
  },
});
