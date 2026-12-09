// Model download against a local server: the pinned size and sha256 decide, the host and scheme are fixed, a cancel or a
// failure leaves no partial files, and a good archive ends as <root>/models/<name> with the `.ok` marker.
import { createServer, request, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { VoiceModel } from '../src/main/voice/catalog';
import { defaultDeps, DownloadAborted, downloadModel, type DownloadDeps } from '../src/main/voice/download';
import { VoiceError } from '../src/main/voice/errors';
import { isInstalled, modelPath } from '../src/main/voice/models';
import { fakeModelZip, makeZip, sha256 } from './voiceZip';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;
let server: Server;
let handler: Handler = () => undefined;
let root = '';
const good = fakeModelZip('m1');
const model = (zip = good, over: Partial<VoiceModel> = {}): VoiceModel => ({
  lang: 'uz',
  name: 'm1',
  url: 'https://alphacephei.com/vosk/models/m1.zip',
  zipBytes: zip.length,
  sha256: sha256(zip),
  diskBytes: 1000,
  beta: false,
  ...over,
});

/** The real policy (https, one host) with a transport that talks to the local server whatever the URL says. */
const deps = (over: Partial<DownloadDeps> = {}): DownloadDeps => ({
  ...defaultDeps(),
  get: (url, signal) =>
    new Promise((resolve, reject) => {
      const port = (server.address() as AddressInfo).port;
      const req = request({ host: '127.0.0.1', port, path: url.pathname + url.search, signal }, (res) =>
        resolve({ status: res.statusCode ?? 0, headers: res.headers, body: res }),
      );
      req.on('error', reject);
      req.end();
    }),
  freeBytes: async () => 10 ** 12,
  stallMs: 2000,
  ...over,
});

const serveZip = (zip: Buffer): void => {
  handler = (_req, res) => {
    res.writeHead(200, { 'content-length': zip.length });
    res.end(zip);
  };
};
const reasonOf = async (p: Promise<unknown>): Promise<string> => {
  try {
    await p;
  } catch (e) {
    if (e instanceof VoiceError) return e.voiceReason;
    if (e instanceof DownloadAborted) return 'aborted';
    throw e;
  }
  return 'none';
};
const leftovers = async (): Promise<string[]> => {
  const out: string[] = [];
  for (const d of ['tmp', 'models']) {
    try {
      for (const n of await readdir(join(root, d))) out.push(`${d}/${n}`);
    } catch {
      /* folder not created */
    }
  }
  return out;
};
const run = (
  m: VoiceModel,
  d: DownloadDeps,
  signal = new AbortController().signal,
  onProgress = (_n: number): void => undefined,
) => downloadModel({ model: m, root, signal, onProgress, deps: d });

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'voice-dl-'));
  handler = () => undefined;
  server = createServer((req, res) => handler(req, res));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await rm(root, { recursive: true, force: true });
});

describe('downloadModel', () => {
  it('downloads, checks, unpacks and installs; reports progress up to the full size', async () => {
    serveZip(good);
    const seen: number[] = [];
    const m = model();
    await run(m, deps(), undefined, (n) => seen.push(n));
    expect(await isInstalled(root, m)).toBe(true);
    expect(readFileSync(join(modelPath(root, m), '.ok'), 'utf8')).toBe(m.sha256);
    expect(existsSync(join(modelPath(root, m), 'am', 'final.mdl'))).toBe(true);
    expect(seen.at(-1)).toBe(good.length);
    expect(await leftovers()).toEqual(['models/m1']); // the archive and the temp folder are gone
  });

  it('a wrong sha256: the file is deleted and never unpacked', async () => {
    serveZip(good);
    expect(await reasonOf(run(model(good, { sha256: '0'.repeat(64) }), deps()))).toBe('voice_model_corrupt');
    expect(await leftovers()).toEqual([]);
  });

  it('more bytes than the pinned size are refused (an endless or oversized body)', async () => {
    handler = (_req, res) => {
      res.writeHead(200); // no content-length: only the counter can stop it
      res.end(Buffer.concat([good, Buffer.alloc(5000, 1)]));
    };
    expect(await reasonOf(run(model(), deps()))).toBe('voice_model_corrupt');
    expect(await leftovers()).toEqual([]);
  });

  it('fewer bytes than the pinned size are refused', async () => {
    handler = (_req, res) => {
      res.writeHead(200);
      res.end(good.subarray(0, good.length - 10));
    };
    expect(await reasonOf(run(model(), deps()))).toBe('voice_model_corrupt');
    expect(await leftovers()).toEqual([]);
  });

  it('a Content-Length that is not the pinned size is refused before any data is read', async () => {
    handler = (_req, res) => {
      res.writeHead(200, { 'content-length': good.length + 1000 });
      res.write(good);
      // never ends: refusing early must not wait for it
    };
    expect(await reasonOf(run(model(), deps()))).toBe('voice_model_corrupt');
    expect(await leftovers()).toEqual([]);
  });

  it('follows a redirect inside the same host, but not to another host or to http', async () => {
    handler = (req, res) => {
      if (req.url === '/vosk/models/m1.zip') {
        res.writeHead(302, { location: '/mirror/m1.zip' });
        res.end();
      } else {
        res.writeHead(200, { 'content-length': good.length });
        res.end(good);
      }
    };
    const m = model();
    await run(m, deps());
    expect(await isInstalled(root, m)).toBe(true);

    for (const location of [
      'https://evil.example/m1.zip',
      'http://alphacephei.com/m1.zip',
      'ftp://alphacephei.com/x',
    ]) {
      handler = (_req, res) => {
        res.writeHead(302, { location });
        res.end();
      };
      expect(await reasonOf(run(model(), deps())), location).toBe('voice_download_failed');
    }
    handler = (_req, res) => {
      res.writeHead(302, { location: '/again' });
      res.end();
    };
    expect(await reasonOf(run(model(), deps({ maxRedirects: 2 })))).toBe('voice_download_failed');
    expect(await leftovers()).toEqual(['models/m1']); // only the model installed by the first run
  });

  it('refuses a model whose address is not https on the allowed host', async () => {
    serveZip(good);
    expect(await reasonOf(run(model(good, { url: 'http://alphacephei.com/m1.zip' }), deps()))).toBe(
      'voice_download_failed',
    );
    expect(await reasonOf(run(model(good, { url: 'https://example.org/m1.zip' }), deps()))).toBe(
      'voice_download_failed',
    );
  });

  it('a server error is a download failure', async () => {
    handler = (_req, res) => {
      res.writeHead(404);
      res.end('nope');
    };
    expect(await reasonOf(run(model(), deps()))).toBe('voice_download_failed');
  });

  it('cancel: stops mid-download and removes the partial file', async () => {
    handler = (_req, res) => {
      res.writeHead(200, { 'content-length': good.length });
      res.write(good.subarray(0, 100)); // then silence
    };
    const ac = new AbortController();
    const done = reasonOf(run(model(), deps({ stallMs: 60_000 }), ac.signal, (n) => n >= 100 && ac.abort()));
    expect(await done).toBe('aborted');
    expect(await leftovers()).toEqual([]);
  });

  it('a stalled download is given up', async () => {
    handler = (_req, res) => {
      res.writeHead(200, { 'content-length': good.length });
      res.write(good.subarray(0, 10));
    };
    expect(await reasonOf(run(model(), deps({ stallMs: 150 })))).toBe('voice_download_failed');
    expect(await leftovers()).toEqual([]);
  });

  it('not enough free disk space is reported before downloading', async () => {
    let asked = false;
    handler = () => {
      asked = true;
    };
    expect(await reasonOf(run(model(), deps({ freeBytes: async () => 1000 })))).toBe('voice_no_space');
    expect(asked).toBe(false);
  });

  it.each([
    ['a path that escapes the folder', makeZip([{ name: 'm1/' }, { name: 'm1/../../evil', data: Buffer.from('x') }])],
    [
      'an archive with a symlink',
      makeZip([{ name: 'm1/' }, { name: 'm1/l', data: Buffer.from('/etc'), unixMode: 0o120777 }]),
    ],
    [
      'an incomplete model (no am/final.mdl)',
      makeZip([{ name: 'm1/' }, { name: 'm1/conf/' }, { name: 'm1/conf/model.conf', data: Buffer.from('x') }]),
    ],
  ])('a correctly pinned archive that is bad is still refused: %s', async (_l, zip) => {
    serveZip(zip);
    expect(await reasonOf(run(model(zip), deps()))).toBe('voice_model_corrupt');
    expect(await leftovers()).toEqual([]);
    expect(existsSync(join(root, '..', 'evil'))).toBe(false);
  });

  it('replaces an installed copy of the same model', async () => {
    serveZip(good);
    const m = model();
    await run(m, deps());
    await run(m, deps());
    expect(await isInstalled(root, m)).toBe(true);
    expect(await leftovers()).toEqual(['models/m1']);
  });
});
