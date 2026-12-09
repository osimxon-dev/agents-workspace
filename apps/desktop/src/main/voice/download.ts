// Downloads one speech model: https only, one pinned host, exact size and sha256, unpack into a temporary folder, then rename.
// Everything that can fail ends the same way: the partial files are deleted and a VoiceError with a reason code is thrown.
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm, statfs, writeFile, access } from 'node:fs/promises';
import { get as httpsGet } from 'node:https';
import type { IncomingMessage } from 'node:http';
import { join } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { MODEL_HOSTS, MODEL_PROTOCOLS, type VoiceModel } from './catalog.js';
import { VoiceError } from './errors.js';
import { modelPath, modelsDir, tmpDir } from './models.js';
import { extractZip, ZipError, type ZipLimits } from './unzip.js';

export interface HttpResponse {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: Readable;
}

export interface DownloadDeps {
  /** Opens a GET request (default: node:https). The policy checks happen before it is called. */
  get: (url: URL, signal: AbortSignal) => Promise<HttpResponse>;
  freeBytes: (dir: string) => Promise<number>;
  hosts: readonly string[];
  protocols: readonly string[];
  /** No data for this long: the download is given up. */
  stallMs: number;
  maxRedirects: number;
}

const realGet = (url: URL, signal: AbortSignal): Promise<HttpResponse> =>
  new Promise((resolve, reject) => {
    const req = httpsGet(
      url,
      { signal, headers: { 'accept-encoding': 'identity', 'user-agent': 'AgentLounge' } },
      (res: IncomingMessage) => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: res }),
    );
    req.on('error', reject);
  });

export const defaultDeps = (): DownloadDeps => ({
  get: realGet,
  freeBytes: async (dir) => {
    const s = await statfs(dir);
    return s.bavail * s.bsize;
  },
  hosts: MODEL_HOSTS,
  protocols: MODEL_PROTOCOLS,
  stallMs: 30_000,
  maxRedirects: 3,
});

export class DownloadAborted extends Error {
  constructor() {
    super('download cancelled');
  }
}

export interface DownloadOptions {
  model: VoiceModel;
  /** <userData>/voice */
  root: string;
  signal: AbortSignal;
  onProgress: (receivedBytes: number) => void;
  deps?: DownloadDeps;
}

export const zipLimits = (m: VoiceModel): ZipLimits => ({
  topDir: m.name,
  maxEntries: 64,
  // 150 MB is the hard ceiling (the biggest model is 107 MB); 10% over the known size covers nothing but rounding.
  maxTotalBytes: Math.min(150 * 1024 * 1024, Math.ceil(m.diskBytes * 1.1)),
  maxFileBytes: Math.min(150 * 1024 * 1024, Math.ceil(m.diskBytes * 1.1)),
  maxRatio: 20,
});

const allowed = (u: URL, deps: DownloadDeps): boolean =>
  deps.protocols.includes(u.protocol) && deps.hosts.includes(u.hostname);

async function open(model: VoiceModel, signal: AbortSignal, deps: DownloadDeps): Promise<HttpResponse> {
  let url = new URL(model.url);
  for (let hop = 0; ; hop++) {
    if (!allowed(url, deps)) throw new VoiceError('voice_download_failed', 'address is not allowed');
    const res = await deps.get(url, signal);
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      res.body.destroy();
      const loc = res.headers['location'];
      if (typeof loc !== 'string' || hop >= deps.maxRedirects)
        throw new VoiceError('voice_download_failed', 'too many redirects');
      try {
        url = new URL(loc, url);
      } catch {
        throw new VoiceError('voice_download_failed', 'bad redirect');
      }
      continue;
    }
    if (res.status !== 200) {
      res.body.destroy();
      throw new VoiceError('voice_download_failed', `server answered ${res.status}`);
    }
    return res;
  }
}

/** Throws DownloadAborted on cancel, VoiceError otherwise. Leaves no partial files behind in either case. */
export async function downloadModel(opts: DownloadOptions): Promise<void> {
  const { model, root, onProgress } = opts;
  const deps = opts.deps ?? defaultDeps();
  const part = join(tmpDir(root), `${model.lang}.zip.part`);
  const unpackDir = join(modelsDir(root), `${model.name}.tmp`);
  const finalDir = modelPath(root, model);
  const stall = new AbortController();
  const signal = AbortSignal.any([opts.signal, stall.signal]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => stall.abort(), deps.stallMs);
  };
  try {
    await mkdir(tmpDir(root), { recursive: true, mode: 0o700 });
    await mkdir(modelsDir(root), { recursive: true, mode: 0o700 });
    await rm(part, { force: true });
    await rm(unpackDir, { recursive: true, force: true });
    const free = await deps.freeBytes(root);
    if (free < (model.zipBytes + model.diskBytes) * 1.2)
      throw new VoiceError('voice_no_space', 'not enough free disk space');

    arm();
    const res = await open(model, signal, deps);
    const declared = res.headers['content-length'];
    if (typeof declared === 'string' && Number(declared) !== model.zipBytes)
      throw new VoiceError('voice_model_corrupt', 'the file size is not the expected one');

    const hash = createHash('sha256');
    let received = 0;
    const counter = new Transform({
      transform(chunk: Buffer, _e, cb) {
        received += chunk.length;
        if (received > model.zipBytes)
          return cb(new VoiceError('voice_model_corrupt', 'the file is bigger than expected'));
        arm();
        hash.update(chunk);
        onProgress(received);
        cb(null, chunk);
      },
    });
    await pipeline(res.body, counter, createWriteStream(part, { mode: 0o600 }), { signal });
    clearTimeout(timer);
    if (received !== model.zipBytes) throw new VoiceError('voice_model_corrupt', 'the file is smaller than expected');
    if (hash.digest('hex') !== model.sha256) throw new VoiceError('voice_model_corrupt', 'checksum does not match');

    try {
      await extractZip(part, unpackDir, zipLimits(model), signal);
    } catch (e) {
      if (e instanceof ZipError && e.code !== 'aborted')
        throw new VoiceError('voice_model_corrupt', `archive refused: ${e.code}`);
      throw e;
    }
    for (const rel of ['am/final.mdl', 'conf/model.conf', 'graph', 'ivector']) {
      try {
        await access(join(unpackDir, model.name, rel));
      } catch {
        throw new VoiceError('voice_model_corrupt', 'the model is incomplete');
      }
    }
    // The archive holds one folder named like the model: that folder becomes the model folder.
    await writeFile(join(unpackDir, model.name, '.ok'), model.sha256, { mode: 0o600 });
    await rm(finalDir, { recursive: true, force: true });
    await rename(join(unpackDir, model.name), finalDir);
  } catch (e) {
    if (opts.signal.aborted) throw new DownloadAborted();
    if (e instanceof VoiceError) throw e;
    throw new VoiceError(
      'voice_download_failed',
      e instanceof Error ? (e.name === 'AbortError' ? 'timed out' : e.name) : 'failed',
    );
  } finally {
    clearTimeout(timer);
    await rm(part, { force: true });
    await rm(unpackDir, { recursive: true, force: true });
  }
}
