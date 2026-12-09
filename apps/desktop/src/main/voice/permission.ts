// Microphone permission for the app's own window, and nothing else. Everything the app does not need stays refused
// (camera, screen capture, location, notifications, ...). Both Electron handlers ask the same pure function, so the
// "request" and the "check" can never disagree.
import { pathToFileURL } from 'node:url';

export interface OwnPage {
  /** file: URL of the packaged index.html (compared without `#` and `?`). */
  file: string;
  /** Dev only: exact origin of the Vite dev server. */
  devOrigin?: string;
}

export interface MicAsk {
  permission: string;
  /** Request handler: the kinds asked for. */
  mediaTypes?: readonly string[];
  /** Check handler: the one kind asked about. */
  mediaType?: string;
  isMainFrame?: boolean;
  requestingUrl?: string;
  /** Who asks, and the id of the app's own window; they must be the same. */
  webContentsId?: number;
  mainWebContentsId?: number;
}

export const ownPageFor = (indexHtmlPath: string, devUrl: string | undefined, packaged: boolean): OwnPage => {
  const page: OwnPage = { file: pathToFileURL(indexHtmlPath).href };
  if (!packaged && devUrl) {
    try {
      page.devOrigin = new URL(devUrl).origin;
    } catch {
      /* a broken dev URL grants nothing */
    }
  }
  return page;
};

function isOwnPage(url: string | undefined, own: OwnPage): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol === 'file:') {
      u.hash = '';
      u.search = '';
      return u.href === own.file;
    }
    return !!own.devOrigin && u.origin === own.devOrigin;
  } catch {
    return false;
  }
}

/** true only for: an audio-only `media` ask, from the main frame of the app's own window, on the app's own page. */
export function isAppMicRequest(ask: MicAsk, own: OwnPage): boolean {
  if (ask.permission !== 'media') return false;
  if (ask.mediaTypes !== undefined) {
    if (ask.mediaTypes.length !== 1 || ask.mediaTypes[0] !== 'audio') return false;
  } else if (ask.mediaType !== 'audio') return false;
  if (ask.isMainFrame !== true) return false;
  if (ask.webContentsId === undefined || ask.webContentsId !== ask.mainWebContentsId) return false;
  return isOwnPage(ask.requestingUrl, own);
}

/** The slice of Electron's Session we use (so a test can pass a fake). */
export interface SessionLike {
  setPermissionRequestHandler(
    handler: (
      webContents: { id: number },
      permission: string,
      callback: (granted: boolean) => void,
      details: { mediaTypes?: string[]; isMainFrame?: boolean; requestingUrl?: string },
    ) => void,
  ): void;
  setPermissionCheckHandler(
    handler: (
      webContents: { id: number } | null,
      permission: string,
      requestingOrigin: string,
      details: { mediaType?: string; isMainFrame?: boolean; requestingUrl?: string },
    ) => boolean,
  ): void;
}

export function installMicPermission(
  session: SessionLike,
  mainWebContentsId: () => number | undefined,
  own: OwnPage,
): void {
  session.setPermissionRequestHandler((wc, permission, callback, details) =>
    callback(
      isAppMicRequest(
        {
          permission,
          ...(details.mediaTypes ? { mediaTypes: details.mediaTypes } : {}),
          ...(details.isMainFrame !== undefined ? { isMainFrame: details.isMainFrame } : {}),
          ...(details.requestingUrl ? { requestingUrl: details.requestingUrl } : {}),
          webContentsId: wc.id,
          ...(mainWebContentsId() !== undefined ? { mainWebContentsId: mainWebContentsId() as number } : {}),
        },
        own,
      ),
    ),
  );
  session.setPermissionCheckHandler((wc, permission, _origin, details) =>
    isAppMicRequest(
      {
        permission,
        ...(details.mediaType ? { mediaType: details.mediaType } : {}),
        ...(details.isMainFrame !== undefined ? { isMainFrame: details.isMainFrame } : {}),
        ...(details.requestingUrl ? { requestingUrl: details.requestingUrl } : {}),
        ...(wc ? { webContentsId: wc.id } : {}),
        ...(mainWebContentsId() !== undefined ? { mainWebContentsId: mainWebContentsId() as number } : {}),
      },
      own,
    ),
  );
}
