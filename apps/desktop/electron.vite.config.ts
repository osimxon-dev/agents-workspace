import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import type { Plugin } from 'vite';

// Defaults: src/main, src/preload, src/renderer -> out/. Without `"type": "module"` the
// preload is emitted as CommonJS, which a sandboxed preload requires.

/**
 * Dev only (`apply: 'serve'`): Vite's dev server talks to the page over a websocket, which the production CSP
 * (`connect-src 'none'`) blocks. This loosens exactly that directive for the dev server; the production build never runs
 * this plugin. `style-src 'self' 'unsafe-inline'` is already in index.html for both (owner decision 2026-12-05: xterm's
 * DOM renderer colours text through inline styles, docs/reports/terminal-csp.md).
 */
function devCsp(): Plugin {
  return {
    name: 'agentlounge-dev-csp',
    apply: 'serve',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html.replace("connect-src 'none'", "connect-src 'self' ws://localhost:* http://localhost:*");
      },
    },
  };
}

/**
 * Prototype art (free packs kept OUT of git, in packages/assets/prototype or $AGENTLOUNGE_PROTO_DIR).
 * The renderer asks for `./proto/<name>.png`. Only this whitelist is ever served or copied (never the .rar archives),
 * with spaces removed from the names. Files that are missing are simply absent; the renderer then draws the code-drawn art.
 */
const PROTO: Record<string, string> = {
  'office-tilemap.png': 'office-tilemap.png',
  'body.png': 'metrocity-1/MetroCity/CharacterModel/Character Model.png',
  'shadow.png': 'metrocity-1/MetroCity/CharacterModel/Shadow.png',
  'hairs.png': 'metrocity-1/MetroCity/Hair/Hairs.png',
  'hairs2.png': 'metrocity-2/MetroCity 2.0/Hair.png',
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6].map((n) => [`outfit${n}.png`, `metrocity-1/MetroCity/Outfits/Outfit${n}.png`]),
  ),
};

function protoAssets(): Plugin {
  const dir = (): string =>
    resolve(
      process.env['AGENTLOUNGE_PROTO_DIR'] ??
        process.env['OLAM_PROTO_DIR'] ??
        join(process.cwd(), '../../packages/assets/prototype'),
    );
  let outDir = '';
  return {
    name: 'agentlounge-proto-assets',
    configResolved(cfg) {
      outDir = resolve(cfg.root, cfg.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use('/proto', (req, res, next) => {
        const name = (req.url ?? '').split('?')[0]!.replace(/^\//, '');
        const rel = PROTO[name];
        const file = rel ? join(dir(), rel) : '';
        if (!rel || !existsSync(file)) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'image/png');
        res.end(readFileSync(file));
      });
    },
    closeBundle() {
      if (!outDir || process.env['NODE_ENV'] === 'development') return;
      let n = 0;
      for (const [name, rel] of Object.entries(PROTO)) {
        const src = join(dir(), rel);
        if (!existsSync(src)) continue;
        mkdirSync(join(outDir, 'proto'), { recursive: true });
        copyFileSync(src, join(outDir, 'proto', name));
        n++;
      }
      console.log(`agentlounge-proto-assets: copied ${n}/${Object.keys(PROTO).length} prototype images`);
    },
  };
}

export default defineConfig({
  main: {
    // Two files: the app (index.js) and the speech process it starts (sttWorker.js, voice/sttWorker.ts).
    build: {
      rollupOptions: {
        input: { index: resolve('src/main/index.ts'), sttWorker: resolve('src/main/voice/sttWorker.ts') },
      },
    },
  },
  preload: {},
  renderer: { plugins: [devCsp(), protoAssets()] },
});
