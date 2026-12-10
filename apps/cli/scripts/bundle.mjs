// Bundles the CLI (and the profile function it takes from packages/shared) into one file.
// `build` uses the ESM bundle (dist/bin.js, run by node); build-sea.mjs uses the CommonJS one (a SEA main script must be CJS).
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const cliDir = new URL('..', import.meta.url);
export const version = JSON.parse(readFileSync(new URL('package.json', cliDir), 'utf8')).version;

/** @param {{ format: 'esm' | 'cjs', outfile: string }} o */
export async function bundle({ format, outfile }) {
  await build({
    entryPoints: [fileURLToPath(new URL('src/bin.ts', cliDir))],
    outfile,
    bundle: true,
    platform: 'node',
    target: 'node22',
    format,
    // The first line of src/bin.ts is already the shebang: esbuild keeps it.
    define: format === 'cjs' ? { __TEAMHOUSE_VERSION__: JSON.stringify(version) } : {},
    // `import.meta.url` only runs in the ESM build (the CJS one takes the baked-in version instead).
    logOverride: { 'empty-import-meta': 'silent' },
    legalComments: 'none',
    logLevel: 'warning',
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await bundle({ format: 'esm', outfile: fileURLToPath(new URL('dist/bin.js', cliDir)) });
