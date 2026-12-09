// Where the speech library (libvosk) is. It ships inside the app as a resource (Linux x64 only for now); in a development
// build it is fetched by `pnpm --filter @agentlounge/desktop fetch:libvosk`. If the file is absent the voice button says so.
import { join, sep } from 'node:path';

/** `mainDir` is the folder of the built main script (out/main). Null: no library exists for this platform. */
export function enginePathFor(mainDir: string, platform: string, arch: string): string | null {
  if (platform !== 'linux' || arch !== 'x64') return null;
  // A file inside app.asar cannot be loaded as a library; the build unpacks resources/vosk next to the archive.
  const dir = join(mainDir, '..', '..', 'resources', 'vosk').replace(`app.asar${sep}`, `app.asar.unpacked${sep}`);
  return join(dir, 'libvosk.so');
}
