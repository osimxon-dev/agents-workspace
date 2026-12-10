import { afterEach, describe, expect, it, vi } from 'vitest';
import { APP_NAME, appDataDir, userDataDir } from '../src/profile.js';

afterEach(() => vi.unstubAllGlobals());

// Every case passes the platform, environment and home folder in: the real ~/.config, ~/Library and %APPDATA% are never read.
describe('userDataDir on each platform', () => {
  it('linux: $XDG_CONFIG_HOME, else ~/.config', () => {
    expect(userDataDir({ env: {}, platform: 'linux', home: '/h' })).toBe('/h/.config/@teamhouse/desktop');
    expect(userDataDir({ env: { XDG_CONFIG_HOME: '' }, platform: 'linux', home: '/h' })).toBe(
      '/h/.config/@teamhouse/desktop',
    );
    expect(userDataDir({ env: { XDG_CONFIG_HOME: '/x' }, platform: 'linux', home: '/h' })).toBe(
      '/x/@teamhouse/desktop',
    );
  });

  it('darwin: ~/Library/Application Support, whatever XDG_CONFIG_HOME says', () => {
    const want = '/Users/dilnoza/Library/Application Support/@teamhouse/desktop';
    expect(userDataDir({ env: {}, platform: 'darwin', home: '/Users/dilnoza' })).toBe(want);
    expect(userDataDir({ env: { XDG_CONFIG_HOME: '/x' }, platform: 'darwin', home: '/Users/dilnoza' })).toBe(want);
  });

  it('win32: %APPDATA%, else <home>\\AppData\\Roaming, with backslashes', () => {
    expect(
      userDataDir({ env: { APPDATA: 'C:\\Users\\dilnoza\\AppData\\Roaming' }, platform: 'win32', home: 'C:\\h' }),
    ).toBe('C:\\Users\\dilnoza\\AppData\\Roaming\\@teamhouse\\desktop');
    expect(userDataDir({ env: {}, platform: 'win32', home: 'C:\\Users\\dilnoza' })).toBe(
      'C:\\Users\\dilnoza\\AppData\\Roaming\\@teamhouse\\desktop',
    );
  });

  it('an unknown platform falls back to the linux layout', () => {
    expect(userDataDir({ env: {}, platform: 'freebsd', home: '/h' })).toBe('/h/.config/@teamhouse/desktop');
  });

  it('appDataDir is the folder that holds every app profile', () => {
    expect(appDataDir({ env: {}, platform: 'linux', home: '/h' })).toBe('/h/.config');
    expect(appDataDir({ env: {}, platform: 'darwin', home: '/h' })).toBe('/h/Library/Application Support');
    expect(appDataDir({ env: {}, platform: 'win32', home: 'C:\\h' })).toBe('C:\\h\\AppData\\Roaming');
  });

  it('the app folder name is the package name of the desktop app', () => {
    expect(APP_NAME).toBe('@teamhouse/desktop');
  });
});

describe('explicit profile folder wins on every platform', () => {
  const all = { XDG_CONFIG_HOME: '/x', APPDATA: '/a' };
  for (const platform of ['linux', 'darwin', 'win32'] as const) {
    it(`${platform}: TEAMHOUSE_USER_DATA, then AGENTLOUNGE_USER_DATA, then OLAM_USER_DATA`, () => {
      const at = (extra: Record<string, string>): string =>
        userDataDir({ env: { ...all, ...extra }, platform, home: '/h' });
      expect(at({ TEAMHOUSE_USER_DATA: '/t', AGENTLOUNGE_USER_DATA: '/al', OLAM_USER_DATA: '/o' })).toBe('/t');
      expect(at({ AGENTLOUNGE_USER_DATA: '/al', OLAM_USER_DATA: '/o' })).toBe('/al');
      expect(at({ OLAM_USER_DATA: '/o' })).toBe('/o');
      expect(at({ TEAMHOUSE_USER_DATA: '' })).not.toBe('');
    });
  }
});

describe('process.platform is what the CLI passes in', () => {
  // bin.ts hands `process.platform` to the function. Stubbing it proves each branch is reachable from the real value.
  for (const [platform, want] of [
    ['linux', '/h/.config/@teamhouse/desktop'],
    ['darwin', '/h/Library/Application Support/@teamhouse/desktop'],
    ['win32', 'C:\\h\\AppData\\Roaming\\@teamhouse\\desktop'],
  ] as const) {
    it(`${platform}`, () => {
      vi.stubGlobal('process', { ...process, platform, env: {} });
      expect(
        userDataDir({ env: process.env, platform: process.platform, home: platform === 'win32' ? 'C:\\h' : '/h' }),
      ).toBe(want);
    });
  }
});
