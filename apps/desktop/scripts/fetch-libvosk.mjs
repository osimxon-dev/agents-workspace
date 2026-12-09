// Fetches libvosk (Alpha Cephei, Apache-2.0) for Linux x64 into apps/desktop/resources/vosk/ and checks it against a pinned
// sha256. The file is not committed (resources/vosk is in .gitignore); the release build and developers run this first:
//   pnpm --filter @agentlounge/desktop fetch:libvosk
// Without the library the app still runs: the voice button just says the speech engine is missing.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractOne } from '../src/main/voice/unzip.ts'; // Node strips the types; the file uses only erasable syntax

const URL_ZIP = 'https://github.com/alphacep/vosk-api/releases/download/v0.3.45/vosk-linux-x86_64-0.3.45.zip';
const ZIP_BYTES = 7_185_065;
const ZIP_SHA256 = 'bbdc8ed85c43979f6443142889770ea95cbfbc56cffb5c5dcd73afa875c5fbb2';
const ENTRY = 'vosk-linux-x86_64-0.3.45/libvosk.so';

if (process.platform !== 'linux' || process.arch !== 'x64') {
  console.log('fetch-libvosk: only Linux x64 has a library for now; nothing to do on this platform');
  process.exit(0);
}

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'resources', 'vosk');
const lib = join(outDir, 'libvosk.so');
const marker = join(outDir, 'libvosk.sha256');

if (existsSync(lib) && existsSync(marker) && (await readFile(marker, 'utf8')).trim() === ZIP_SHA256) {
  console.log('fetch-libvosk: libvosk.so is already there');
  process.exit(0);
}

await mkdir(outDir, { recursive: true });
const zip = join(outDir, 'libvosk.zip.part');
try {
  const res = await fetch(URL_ZIP, { redirect: 'follow' });
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length !== ZIP_BYTES) throw new Error(`unexpected size ${buf.length}, expected ${ZIP_BYTES}`);
  const sum = createHash('sha256').update(buf).digest('hex');
  if (sum !== ZIP_SHA256) throw new Error('sha256 does not match the pinned value; refusing to use this file');
  await writeFile(zip, buf);
  await extractOne(zip, ENTRY, lib, {
    topDir: 'vosk-linux-x86_64-0.3.45',
    maxEntries: 8,
    maxTotalBytes: 64 * 1024 * 1024,
    maxFileBytes: 64 * 1024 * 1024,
    maxRatio: 20,
  });
  await chmod(lib, 0o755); // a shared library, not a secret: readable by whoever runs the packaged app
  await writeFile(marker, `${ZIP_SHA256}\n`);
  console.log(`fetch-libvosk: ok (${lib})`);
} catch (e) {
  console.error(`fetch-libvosk: ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
} finally {
  await rm(zip, { force: true });
}
