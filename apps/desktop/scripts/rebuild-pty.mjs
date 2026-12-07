// Builds node-pty for Electron's ABI. @electron/rebuild is not used: pnpm blocks its git sub-dependency.
// Note the header URL has no "www.": www.electronjs.org redirects and node-gyp's download failed on it (spike).
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const require = createRequire(import.meta.url);
const electronVersion = require('electron/package.json').version;
const ptyDir = dirname(require.resolve('node-pty/package.json'));
const gyp = require.resolve('node-gyp/bin/node-gyp.js');
console.log(`rebuild-pty: node-pty for electron ${electronVersion}`);
const r = spawnSync(
  process.execPath,
  [
    gyp,
    'rebuild',
    `--target=${electronVersion}`,
    `--arch=${process.arch}`,
    '--dist-url=https://electronjs.org/headers',
  ],
  { cwd: ptyDir, stdio: 'inherit' },
);
if (r.status !== 0 && process.argv.includes('--soft')) {
  console.warn(
    'rebuild-pty: failed, run "pnpm --filter @agentlounge/desktop rebuild:pty" later (needs a C++ toolchain and network)',
  );
  process.exit(0);
}
process.exit(r.status ?? 1);
