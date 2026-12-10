// Where the app keeps its profile (Electron `userData`) on each platform. The terminal CLI finds `cli.json` here, so it
// must land on the very same folder the app uses. Pure: nothing here reads the disk or the real process, and the
// platform, environment and home folder are arguments, so each platform can be tested from any machine.
import { posix, win32 } from 'node:path';

/**
 * Electron names the profile folder after the app: `<appData>/<app name>`. The app name is the `name` field of
 * apps/desktop/package.json (`@teamhouse/desktop`), not the `productName` of the installer ("TeamHouse"). A test pins
 * this to the file.
 */
export const APP_NAME = '@teamhouse/desktop';

/** TEAMHOUSE_USER_DATA, then the variable names of the older versions (newest first), like `applyLegacyEnv` in the app. */
export const USER_DATA_ENV_NAMES = ['TEAMHOUSE_USER_DATA', 'AGENTLOUNGE_USER_DATA', 'OLAM_USER_DATA'] as const;

export interface ProfileEnv {
  env: Record<string, string | undefined>;
  platform: NodeJS.Platform;
  home: string;
}

/** Electron's `appData`: the folder that holds every app's profile. */
export function appDataDir(e: ProfileEnv): string {
  if (e.platform === 'darwin') return posix.join(e.home, 'Library', 'Application Support');
  if (e.platform === 'win32') return e.env['APPDATA'] || win32.join(e.home, 'AppData', 'Roaming');
  return e.env['XDG_CONFIG_HOME'] || posix.join(e.home, '.config');
}

/**
 * The app's profile folder. An explicit TEAMHOUSE_USER_DATA (or, for one more version, AGENTLOUNGE_USER_DATA or
 * OLAM_USER_DATA) wins; otherwise `<appData>/@teamhouse/desktop` for the platform.
 */
export function userDataDir(e: ProfileEnv): string {
  for (const name of USER_DATA_ENV_NAMES) {
    const v = e.env[name];
    if (v) return v;
  }
  const join = e.platform === 'win32' ? win32.join : posix.join;
  return join(appDataDir(e), APP_NAME);
}
