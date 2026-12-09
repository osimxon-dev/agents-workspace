// Where the downloaded speech models live and whether one is usable: <root>/models/<name>/ with a `.ok` marker that holds the
// sha256 of the archive it came from. A folder without the marker (interrupted unpack, hand edit) counts as not installed.
import { access, readFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { VoiceModel } from './catalog.js';

export const modelsDir = (root: string): string => join(root, 'models');
export const tmpDir = (root: string): string => join(root, 'tmp');
export const modelPath = (root: string, m: VoiceModel): string => join(modelsDir(root), m.name);

export async function isInstalled(root: string, m: VoiceModel): Promise<boolean> {
  try {
    const marker = (await readFile(join(modelPath(root, m), '.ok'), 'utf8')).trim();
    if (marker !== m.sha256) return false;
    await access(join(modelPath(root, m), 'am', 'final.mdl'));
    return true;
  } catch {
    return false;
  }
}

/** Deletes the model folder we created. Only ever touches <root>/models/<name>. */
export async function removeModel(root: string, m: VoiceModel): Promise<void> {
  await rm(modelPath(root, m), { recursive: true, force: true });
}

/** Leftovers of a download that was interrupted (crash, quit): partial archives and half-unpacked folders. Our own folders only. */
export async function cleanStale(root: string): Promise<void> {
  await rm(tmpDir(root), { recursive: true, force: true });
  let names: string[];
  try {
    names = await readdir(modelsDir(root));
  } catch {
    return;
  }
  for (const n of names) if (n.endsWith('.tmp')) await rm(join(modelsDir(root), n), { recursive: true, force: true });
}
