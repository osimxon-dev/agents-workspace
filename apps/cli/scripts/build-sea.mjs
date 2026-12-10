// Builds the standalone `teamhouse` binary with Node's single executable application (SEA) feature: the bundled CLI is
// baked into a copy of the running `node`, so the user needs no Node install. Runs on the platform it builds for:
//   dist-sea/teamhouse-<platform>-<arch>[.exe]      (linux-x64, darwin-arm64, win32-x64, ...)
// Needs Node 22+. Nothing is signed or notarized; see docs/reports/cli-platforms.md.
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { arch, platform } from 'node:os';
import { fileURLToPath } from 'node:url';
import { inject } from 'postject';
import { bundle } from './bundle.mjs';

const outDir = fileURLToPath(new URL('../dist-sea/', import.meta.url));
const work = `${outDir}work/`;
const exe = `${outDir}teamhouse-${platform()}-${arch()}${platform() === 'win32' ? '.exe' : ''}`;
// Fixed by Node: the sentinel string that marks the place in the `node` binary where the blob is switched on.
const FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

if (Number(process.versions.node.split('.')[0]) < 22)
  throw new Error(`Node 22 or newer is needed, this is ${process.version}`);

rmSync(outDir, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

await bundle({ format: 'cjs', outfile: `${work}teamhouse.cjs` });
writeFileSync(
  `${work}sea-config.json`,
  JSON.stringify({ main: `${work}teamhouse.cjs`, output: `${work}sea-prep.blob`, disableExperimentalSEAWarning: true }),
);
execFileSync(process.execPath, ['--experimental-sea-config', `${work}sea-config.json`], { stdio: 'inherit' });

copyFileSync(process.execPath, exe);
if (platform() !== 'win32') chmodSync(exe, 0o755);
// macOS: the copied `node` is signed, and injecting breaks that signature. Remove it first, sign ad hoc after.
if (platform() === 'darwin') execFileSync('codesign', ['--remove-signature', exe], { stdio: 'inherit' });

await inject(exe, 'NODE_SEA_BLOB', readFileSync(`${work}sea-prep.blob`), {
  sentinelFuse: FUSE,
  ...(platform() === 'darwin' ? { machoSegmentName: 'NODE_SEA' } : {}),
});
if (platform() === 'darwin') execFileSync('codesign', ['--sign', '-', exe], { stdio: 'inherit' });

rmSync(work, { recursive: true, force: true });
console.log(`built ${exe}`);
