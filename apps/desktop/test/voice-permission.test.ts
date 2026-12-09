// Microphone permission: granted only to an audio-only ask from the main frame of the app's own window on its own page.
// The "request" and "check" Electron handlers use the same predicate.
import { describe, expect, it } from 'vitest';
import { enginePathFor } from '../src/main/voice/engine';
import {
  installMicPermission,
  isAppMicRequest,
  ownPageFor,
  type MicAsk,
  type OwnPage,
  type SessionLike,
} from '../src/main/voice/permission';

const own: OwnPage = ownPageFor('/opt/app/out/renderer/index.html', undefined, true);
const devOwn: OwnPage = ownPageFor('/opt/app/out/renderer/index.html', 'http://localhost:5173/', false);
const ok: MicAsk = {
  permission: 'media',
  mediaTypes: ['audio'],
  isMainFrame: true,
  requestingUrl: 'file:///opt/app/out/renderer/index.html',
  webContentsId: 7,
  mainWebContentsId: 7,
};

describe('isAppMicRequest', () => {
  it('grants audio from the app page in the main window', () => {
    expect(isAppMicRequest(ok, own)).toBe(true);
    expect(isAppMicRequest({ ...ok, requestingUrl: 'file:///opt/app/out/renderer/index.html#/x?y=1' }, own)).toBe(true);
    expect(
      isAppMicRequest(
        {
          permission: 'media',
          mediaType: 'audio',
          isMainFrame: true,
          requestingUrl: ok.requestingUrl as string,
          webContentsId: 7,
          mainWebContentsId: 7,
        },
        own,
      ),
    ).toBe(true);
  });

  it.each([
    ['camera only', { mediaTypes: ['video'] }],
    ['camera and microphone together', { mediaTypes: ['audio', 'video'] }],
    ['no kind given', { mediaTypes: [] }],
    ['an unknown kind in a check', { mediaTypes: undefined, mediaType: 'unknown' }],
    ['screen capture', { permission: 'display-capture' }],
    ['notifications', { permission: 'notifications' }],
    ['geolocation', { permission: 'geolocation' }],
    ['clipboard', { permission: 'clipboard-read' }],
    ['a frame inside the page', { isMainFrame: false }],
    ['an ask without frame information', { isMainFrame: undefined }],
    ['another window', { webContentsId: 8 }],
    ['no window at all', { webContentsId: undefined }],
    ['no main window yet', { mainWebContentsId: undefined }],
    ['another local file', { requestingUrl: 'file:///tmp/evil.html' }],
    ['a sibling file in the same folder', { requestingUrl: 'file:///opt/app/out/renderer/other.html' }],
    ['a web page', { requestingUrl: 'https://example.com/' }],
    ['the dev server in a packaged app', { requestingUrl: 'http://localhost:5173/' }],
    ['a page without a URL', { requestingUrl: undefined }],
    ['a garbage URL', { requestingUrl: 'not a url' }],
  ] as [string, Partial<MicAsk>][])('refuses %s', (_label, change) => {
    expect(isAppMicRequest({ ...ok, ...change } as MicAsk, own)).toBe(false);
  });

  it('the dev server origin counts only in a development build, and only the exact origin', () => {
    const devAsk = { ...ok, requestingUrl: 'http://localhost:5173/index.html' };
    expect(isAppMicRequest(devAsk, devOwn)).toBe(true);
    expect(isAppMicRequest(devAsk, own)).toBe(false);
    expect(isAppMicRequest({ ...ok, requestingUrl: 'http://localhost:5173.evil.test/' }, devOwn)).toBe(false);
    expect(isAppMicRequest({ ...ok, requestingUrl: 'http://localhost:5174/' }, devOwn)).toBe(false);
    expect(ownPageFor('/x/index.html', 'http://localhost:5173/', true).devOrigin).toBeUndefined();
    expect(ownPageFor('/x/index.html', 'garbage', false).devOrigin).toBeUndefined();
  });
});

describe('installMicPermission', () => {
  const fake = (): {
    session: SessionLike;
    request: NonNullable<unknown>;
    ask: (p: string, d: object, id?: number) => boolean;
    check: (p: string, d: object, id?: number | null) => boolean;
  } => {
    let req!: Parameters<SessionLike['setPermissionRequestHandler']>[0];
    let chk!: Parameters<SessionLike['setPermissionCheckHandler']>[0];
    const session: SessionLike = {
      setPermissionRequestHandler: (h) => (req = h),
      setPermissionCheckHandler: (h) => (chk = h),
    };
    installMicPermission(session, () => 7, own);
    return {
      session,
      request: {},
      ask: (permission, details, id = 7) => {
        let granted: boolean | undefined;
        req({ id }, permission, (g) => (granted = g), details);
        return granted === true;
      },
      check: (permission, details, id = 7) => chk(id === null ? null : { id }, permission, 'file://', details),
    };
  };

  it('answers requests and checks with the same rules', () => {
    const f = fake();
    const page = 'file:///opt/app/out/renderer/index.html';
    expect(f.ask('media', { mediaTypes: ['audio'], isMainFrame: true, requestingUrl: page })).toBe(true);
    expect(f.check('media', { mediaType: 'audio', isMainFrame: true, requestingUrl: page })).toBe(true);
    // everything else, including what the app refused before this feature, stays refused
    for (const permission of [
      'notifications',
      'geolocation',
      'display-capture',
      'clipboard-read',
      'midi',
      'fullscreen',
    ]) {
      expect(f.ask(permission, { isMainFrame: true, requestingUrl: page }), permission).toBe(false);
      expect(f.check(permission, { isMainFrame: true, requestingUrl: page }), permission).toBe(false);
    }
    expect(f.ask('media', { mediaTypes: ['video'], isMainFrame: true, requestingUrl: page })).toBe(false);
    expect(f.ask('media', { mediaTypes: ['audio'], isMainFrame: false, requestingUrl: page })).toBe(false);
    expect(f.ask('media', { mediaTypes: ['audio'], isMainFrame: true, requestingUrl: page }, 99)).toBe(false);
    expect(f.check('media', { mediaType: 'audio', isMainFrame: true, requestingUrl: page }, null)).toBe(false);
  });
});

describe('enginePathFor', () => {
  it('points at resources/vosk next to the built main folder; a packaged app uses the unpacked copy', () => {
    expect(enginePathFor('/work/apps/desktop/out/main', 'linux', 'x64')).toBe(
      '/work/apps/desktop/resources/vosk/libvosk.so',
    );
    expect(enginePathFor('/opt/AgentLounge/resources/app.asar/out/main', 'linux', 'x64')).toBe(
      '/opt/AgentLounge/resources/app.asar.unpacked/resources/vosk/libvosk.so',
    );
  });
  it('has no library for other platforms yet', () => {
    expect(enginePathFor('/x/out/main', 'darwin', 'arm64')).toBeNull();
    expect(enginePathFor('/x/out/main', 'win32', 'x64')).toBeNull();
    expect(enginePathFor('/x/out/main', 'linux', 'arm64')).toBeNull();
  });
});
