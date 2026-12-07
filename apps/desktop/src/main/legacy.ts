// Old-name compatibility (the app was called "Olam" before it became AgentLounge). Everything that still says "olam"
// lives here and in the renderer's legacy.ts: it carries a user's existing data and settings over to the new names.
// The old files, folders and keys are never deleted or changed: they stay where they were.
import { cpSync, copyFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** Folder names Electron used under appData before the rename (package name `@olam/desktop`, then the product name). */
export const LEGACY_USER_DATA_NAMES = ['@olam/desktop', 'Olam'] as const;
export const DB_FILE = 'agentlounge.db';
export const LEGACY_DB_FILE = 'olam.db';
export const LOG_FILE = join('logs', 'agentlounge.log');
export const LEGACY_LOG_FILE = join('logs', 'olam.log');

/**
 * OLAM_FOO still works for one more version: if AGENTLOUNGE_FOO is not set, it takes the value of OLAM_FOO.
 * Returns the old names that were taken over. The old variables are left in place.
 */
export function applyLegacyEnv(env: NodeJS.ProcessEnv): string[] {
  const taken: string[] = [];
  for (const key of Object.keys(env)) {
    if (!key.startsWith('OLAM_')) continue;
    const next = `AGENTLOUNGE_${key.slice('OLAM_'.length)}`;
    if (env[next] === undefined && env[key] !== undefined) {
      env[next] = env[key];
      taken.push(key);
    }
  }
  return taken;
}

export interface MigrateResult {
  /** The old profile folder that was copied into the new one, if any. */
  copiedFrom: string | null;
  /** Files that got their new name, relative to userData (`olam.db`, `olam.db-wal`, `olam.db-shm`, `logs/olam.log`). */
  renamed: string[];
}

/** Chromium's single-instance guard files: never copy them. */
const notLock = (src: string): boolean => !/(^|[\\/])(Singleton(Lock|Cookie|Socket)|lockfile)$/.test(src);

/**
 * Brings an old profile into `userData`. Safe to run on every start:
 *  1. If the new database does not exist yet and an old profile folder does, that folder is copied into `userData`
 *     (files already in `userData` are never overwritten; the old folder is left untouched).
 *  2. `olam.db` (with `-wal`/`-shm`) and `logs/olam.log` get their new names when the new file is missing. After a folder
 *     copy the copied file is moved; in an explicit userData folder that already holds old files it is copied, so the
 *     original stays. The `-wal`/`-shm` files only follow the database in the same call, so they never pair with a
 *     different database.
 */
export function migrateUserData(userData: string, legacyDirs: readonly string[]): MigrateResult {
  const result: MigrateResult = { copiedFrom: null, renamed: [] };
  const target = resolve(userData);
  if (!existsSync(join(target, DB_FILE))) {
    const from = legacyDirs.map((d) => resolve(d)).find((d) => d !== target && existsSync(d));
    if (from) {
      mkdirSync(target, { recursive: true });
      cpSync(from, target, { recursive: true, force: false, errorOnExist: false, filter: notLock });
      result.copiedFrom = from;
    }
  }
  const take = (oldName: string, newName: string): boolean => {
    const oldPath = join(target, oldName);
    const newPath = join(target, newName);
    if (!existsSync(oldPath) || existsSync(newPath)) return false;
    mkdirSync(dirname(newPath), { recursive: true });
    if (result.copiedFrom) renameSync(oldPath, newPath);
    else copyFileSync(oldPath, newPath);
    result.renamed.push(oldName);
    return true;
  };
  if (take(LEGACY_DB_FILE, DB_FILE)) {
    take(`${LEGACY_DB_FILE}-wal`, `${DB_FILE}-wal`);
    take(`${LEGACY_DB_FILE}-shm`, `${DB_FILE}-shm`);
  }
  take(LEGACY_LOG_FILE, LOG_FILE);
  return result;
}
