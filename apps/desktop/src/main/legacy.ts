// Old-name compatibility. The app was called "Olam", then "AgentLounge", and is now "TeamHouse". Everything that still
// says "olam" or "agentlounge" lives here and in the renderer's legacy.ts: it carries a user's existing data and
// settings over to the new names. The old files, folders and keys are never deleted or changed: they stay where they were.
import { cpSync, copyFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/**
 * Folder names Electron used under appData before the rename, newest first (the first one that exists is copied):
 * `@agentlounge/desktop` (the package name of the AgentLounge version), then `@olam/desktop` and `Olam`.
 */
export const LEGACY_USER_DATA_NAMES = ['@agentlounge/desktop', '@olam/desktop', 'Olam'] as const;
export const DB_FILE = 'teamhouse.db';
/** Database names of the older versions, newest first. */
export const LEGACY_DB_FILES = ['agentlounge.db', 'olam.db'] as const;
export const LOG_FILE = join('logs', 'teamhouse.log');
/** Log names of the older versions, newest first. */
export const LEGACY_LOG_FILES = [join('logs', 'agentlounge.log'), join('logs', 'olam.log')] as const;
/** Env prefixes of the older versions, newest first: AGENTLOUNGE_FOO and OLAM_FOO both become TEAMHOUSE_FOO. */
export const LEGACY_ENV_PREFIXES = ['AGENTLOUNGE_', 'OLAM_'] as const;

/** The old profile folders under `appData`, newest first (`<appData>/@agentlounge/desktop`, ...). */
export function legacyProfileDirs(appData: string): string[] {
  return LEGACY_USER_DATA_NAMES.map((n) => join(appData, n));
}

/**
 * AGENTLOUNGE_FOO and OLAM_FOO still work for one more version: if TEAMHOUSE_FOO is not set, it takes the value of
 * AGENTLOUNGE_FOO, else of OLAM_FOO. Returns the old names that were taken over. The old variables are left in place.
 */
export function applyLegacyEnv(env: NodeJS.ProcessEnv): string[] {
  const taken: string[] = [];
  for (const prefix of LEGACY_ENV_PREFIXES) {
    for (const key of Object.keys(env)) {
      if (!key.startsWith(prefix)) continue;
      const next = `TEAMHOUSE_${key.slice(prefix.length)}`;
      if (env[next] === undefined && env[key] !== undefined) {
        env[next] = env[key];
        taken.push(key);
      }
    }
  }
  return taken;
}

export interface MigrateResult {
  /** The old profile folder that was copied into the new one, if any. */
  copiedFrom: string | null;
  /**
   * Files that got their new name, relative to userData (`agentlounge.db`, `agentlounge.db-wal`, `agentlounge.db-shm`,
   * `logs/agentlounge.log`, or the `olam.*` ones of the oldest versions).
   */
  renamed: string[];
}

/** Chromium's single-instance guard files: never copy them. */
const notLock = (src: string): boolean => !/(^|[\\/])(Singleton(Lock|Cookie|Socket)|lockfile)$/.test(src);

/**
 * Brings an old profile into `userData`. Safe to run on every start:
 *  1. If the new database does not exist yet and an old profile folder does, that folder is copied into `userData`
 *     (files already in `userData` are never overwritten; the old folder is left untouched). The marker is the missing
 *     database, not the missing folder: Electron creates `userData` (with its Singleton* files) before this runs, so the
 *     folder itself always exists by then.
 *  2. `agentlounge.db` or `olam.db` (with `-wal`/`-shm`) and the old log get their new names when the new file is
 *     missing. After a folder copy the copied file is moved; in an explicit userData folder that already holds old files
 *     it is copied, so the original stays. The `-wal`/`-shm` files only follow the database in the same call, so they
 *     never pair with a different database. When both old databases are present the newer name wins.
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
  for (const oldDb of LEGACY_DB_FILES) {
    if (take(oldDb, DB_FILE)) {
      take(`${oldDb}-wal`, `${DB_FILE}-wal`);
      take(`${oldDb}-shm`, `${DB_FILE}-shm`);
    }
  }
  for (const oldLog of LEGACY_LOG_FILES) take(oldLog, LOG_FILE);
  return result;
}

/**
 * The first-start step of the app: brings the profile of an older version (AgentLounge, then Olam) from
 * `<appData>/@agentlounge/desktop` into `userData` (`<appData>/@teamhouse/desktop`). Takes both folders as arguments, so
 * it never touches the real `~/.config` unless the caller passes it. Never throws: a failure comes back as `error`.
 */
export function migrateProfile(appData: string, userData: string): MigrateResult & { error?: string } {
  try {
    return migrateUserData(userData, legacyProfileDirs(appData));
  } catch (e) {
    return { copiedFrom: null, renamed: [], error: e instanceof Error ? e.message : String(e) };
  }
}
