// VoiceService and the speech-process wrapper, with a fake engine: no microphone, no libvosk, no real model.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICE_MAX_BYTES, VOICE_MIN_BYTES } from '@agentlounge/shared';
import type { VoiceModel } from '../src/main/voice/catalog';
import { DownloadAborted } from '../src/main/voice/download';
import { VoiceError } from '../src/main/voice/errors';
import { modelPath } from '../src/main/voice/models';
import { VoiceService } from '../src/main/voice/service';
import { createUtilityStt, type ChildLike, type SttEngine } from '../src/main/voice/sttProcess';

const SENTINEL = 'SENTINEL-voice-text-7731';
const m = (lang: 'uz' | 'en' | 'ru', over: Partial<VoiceModel> = {}): VoiceModel => ({
  lang,
  name: `model-${lang}`,
  url: `https://alphacephei.com/${lang}.zip`,
  zipBytes: 1000,
  sha256: `${lang}`.repeat(32).slice(0, 64),
  diskBytes: 2000,
  beta: lang === 'ru',
  ...over,
});
const MODELS = [m('uz'), m('ru'), m('en')];
let root = '';
const install = async (model: VoiceModel): Promise<void> => {
  const dir = modelPath(root, model);
  await mkdir(join(dir, 'am'), { recursive: true });
  await writeFile(join(dir, 'am', 'final.mdl'), 'x');
  await writeFile(join(dir, '.ok'), model.sha256);
};
const pcm = (ms: number): Uint8Array => new Uint8Array((ms * 32) | 0).fill(7);
const logs: string[] = [];
const log = {
  info: (a: string, s: string) => logs.push(`${a} ${s}`),
  warn: (a: string, s: string) => logs.push(`${a} ${s}`),
  error: (a: string, s: string) => logs.push(`${a} ${s}`),
};

class FakeStt implements SttEngine {
  calls: { modelPath: string; bytes: number }[] = [];
  text = SENTINEL;
  fail: Error | null = null;
  gate: Promise<void> | null = null;
  disposed = false;
  async transcribe(req: { modelPath: string; pcm: Uint8Array }): Promise<string> {
    this.calls.push({ modelPath: req.modelPath, bytes: req.pcm.byteLength });
    if (this.gate) await this.gate;
    if (this.fail) throw this.fail;
    return `  ${this.text}  `;
  }
  dispose(): void {
    this.disposed = true;
  }
}

let stt: FakeStt;
const service = (over: Partial<ConstructorParameters<typeof VoiceService>[0]> = {}): VoiceService =>
  new VoiceService({ root, hasEngine: () => true, stt, log, models: MODELS, ...over });

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'voice-svc-'));
  stt = new FakeStt();
  logs.length = 0;
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('VoiceService.status', () => {
  it('lists the three languages with sizes, beta flag and what is installed', async () => {
    await install(MODELS[0]!);
    const s = await service().status();
    expect(s.engine).toBe(true);
    expect(s.langs.map((l) => [l.lang, l.installed, l.beta])).toEqual([
      ['uz', true, false],
      ['ru', false, true],
      ['en', false, false],
    ]);
    expect(s.download).toBeNull();
    expect((await service({ hasEngine: () => false }).status()).engine).toBe(false);
  });
});

describe('VoiceService.transcribe', () => {
  it('returns trimmed text from the engine, with the model folder of the language', async () => {
    await install(MODELS[1]!);
    const r = await service().transcribe('ru', pcm(2000));
    expect(r).toEqual({ text: SENTINEL });
    expect(stt.calls).toEqual([{ modelPath: modelPath(root, MODELS[1]!), bytes: 64000 }]);
  });

  it('never writes the recognised text to the log (only its length), and zeroes the audio buffer', async () => {
    await install(MODELS[0]!);
    const audio = pcm(1000);
    await service().transcribe('uz', audio);
    expect(logs.join('\n')).not.toContain(SENTINEL);
    expect(logs.some((l) => l.includes(`chars=${SENTINEL.length}`))).toBe(true);
    expect(audio.every((b) => b === 0)).toBe(true);
    stt.fail = new Error(`engine said: ${SENTINEL}`);
    await expect(service().transcribe('uz', pcm(1000))).rejects.toBeInstanceOf(VoiceError);
    expect(logs.join('\n')).not.toContain(SENTINEL);
  });

  it.each([
    ['too short', VOICE_MIN_BYTES - 2, 'voice_too_short'],
    ['too long', VOICE_MAX_BYTES + 2, 'voice_too_long'],
    ['not 16-bit', VOICE_MIN_BYTES + 1, 'voice_failed'],
  ])('refuses audio that is %s', async (_l, bytes, reason) => {
    await install(MODELS[0]!);
    await expect(service().transcribe('uz', new Uint8Array(bytes))).rejects.toMatchObject({ voiceReason: reason });
    expect(stt.calls).toHaveLength(0);
  });

  it('accepts exactly the shortest and the longest recording', async () => {
    await install(MODELS[0]!);
    await service().transcribe('uz', new Uint8Array(VOICE_MIN_BYTES));
    await service().transcribe('uz', new Uint8Array(VOICE_MAX_BYTES));
    expect(stt.calls.map((c) => c.bytes)).toEqual([VOICE_MIN_BYTES, VOICE_MAX_BYTES]);
  });

  it('reports a missing engine and a missing model', async () => {
    await expect(service({ hasEngine: () => false }).transcribe('uz', pcm(1000))).rejects.toMatchObject({
      voiceReason: 'voice_engine_missing',
    });
    await expect(service().transcribe('uz', pcm(1000))).rejects.toMatchObject({ voiceReason: 'voice_model_missing' });
  });

  it('runs one recording at a time', async () => {
    await install(MODELS[0]!);
    let open!: () => void;
    stt.gate = new Promise((r) => (open = r));
    const s = service();
    const first = s.transcribe('uz', pcm(1000));
    await vi.waitFor(() => expect(stt.calls).toHaveLength(1));
    await expect(s.transcribe('uz', pcm(1000))).rejects.toMatchObject({ voiceReason: 'voice_busy' });
    open();
    await first;
    await expect(s.transcribe('uz', pcm(1000))).resolves.toEqual({ text: SENTINEL });
  });

  it('turns an engine crash into voice_failed', async () => {
    await install(MODELS[0]!);
    stt.fail = new Error('boom');
    await expect(service().transcribe('uz', pcm(1000))).rejects.toMatchObject({ voiceReason: 'voice_failed' });
  });
});

describe('VoiceService downloads', () => {
  it('runs one download at a time, reports progress, ends as done', async () => {
    let finish!: () => void;
    const download = vi.fn(async (o: { onProgress: (n: number) => void }) => {
      o.onProgress(400);
      await new Promise<void>((r) => (finish = r));
    });
    const s = service({ download });
    s.startDownload('uz');
    expect(() => s.startDownload('en')).toThrowError(VoiceError);
    await vi.waitFor(async () => expect((await s.status()).download?.receivedBytes).toBe(400));
    expect((await s.status()).download).toMatchObject({ lang: 'uz', state: 'running', totalBytes: 1000 });
    finish();
    await vi.waitFor(async () => expect((await s.status()).download?.state).toBe('done'));
    s.startDownload('en'); // allowed again
    finish();
  });

  it('a cancel ends as cancelled, a failure as error with the reason code only', async () => {
    const abortable = vi.fn(
      (o: { signal: AbortSignal }) =>
        new Promise<void>((_r, rej) => o.signal.addEventListener('abort', () => rej(new DownloadAborted()))),
    );
    const s = service({ download: abortable });
    s.startDownload('uz');
    s.cancelDownload();
    await vi.waitFor(async () => expect((await s.status()).download?.state).toBe('cancelled'));
    const failing = service({
      download: async () => {
        throw new VoiceError('voice_model_corrupt', 'checksum does not match');
      },
    });
    failing.startDownload('uz');
    await vi.waitFor(async () =>
      expect((await failing.status()).download).toMatchObject({ state: 'error', error: 'voice_model_corrupt' }),
    );
    const odd = service({
      download: async () => {
        throw new Error('ECONNRESET somewhere');
      },
    });
    odd.startDownload('uz');
    await vi.waitFor(async () =>
      expect((await odd.status()).download).toMatchObject({ state: 'error', error: 'voice_download_failed' }),
    );
  });

  it('removes an installed model, but not while it downloads', async () => {
    await install(MODELS[0]!);
    const s = service();
    await s.remove('uz');
    expect((await s.status()).langs[0]!.installed).toBe(false);
    const slow = service({ download: () => new Promise(() => undefined) });
    slow.startDownload('en');
    await expect(slow.remove('en')).rejects.toMatchObject({ voiceReason: 'voice_busy' });
  });

  it('init deletes the leftovers of an interrupted download and keeps installed models', async () => {
    await install(MODELS[0]!);
    await mkdir(join(root, 'tmp'), { recursive: true });
    await writeFile(join(root, 'tmp', 'uz.zip.part'), 'half');
    await mkdir(join(root, 'models', 'model-ru.tmp'), { recursive: true });
    await service().init();
    const { readdir } = await import('node:fs/promises');
    await expect(readdir(join(root, 'tmp'))).rejects.toThrow();
    expect(await readdir(join(root, 'models'))).toEqual(['model-uz']);
  });

  it('dispose cancels a download and stops the engine', async () => {
    const s = service({
      download: (o) => new Promise((_r, rej) => o.signal.addEventListener('abort', () => rej(new DownloadAborted()))),
    });
    s.startDownload('uz');
    s.dispose();
    expect(stt.disposed).toBe(true);
    await vi.waitFor(async () => expect((await s.status()).download?.state).toBe('cancelled'));
  });
});

describe('createUtilityStt (the speech process wrapper)', () => {
  class FakeChild implements ChildLike {
    sent: { id: number; lib: string; model: string; pcm: Uint8Array }[] = [];
    killed = false;
    private onMessage: (m: unknown) => void = () => undefined;
    private onExit: (c: number) => void = () => undefined;
    postMessage(m: unknown): void {
      this.sent.push(m as FakeChild['sent'][number]);
    }
    on(event: string, listener: (a: never) => void): void {
      if (event === 'message') this.onMessage = listener as never;
      else this.onExit = listener as never;
    }
    kill(): boolean {
      this.killed = true;
      this.onExit(0);
      return true;
    }
    reply(m: unknown): void {
      this.onMessage(m);
    }
    crash(): void {
      this.onExit(139);
    }
  }
  let children: FakeChild[];
  const make = (over: { idleMs?: number; timeoutMs?: number } = {}): SttEngine => {
    children = [];
    return createUtilityStt({
      fork: () => {
        const c = new FakeChild();
        children.push(c);
        return c;
      },
      libPath: '/lib/libvosk.so',
      idleMs: over.idleMs ?? 1000,
      timeoutMs: over.timeoutMs ?? 5000,
    });
  };

  afterEach(() => vi.useRealTimers());

  it('starts the process on the first request, sends model, library and audio, resolves with the text', async () => {
    const e = make();
    const p = e.transcribe({ modelPath: '/m', pcm: new Uint8Array(4) });
    expect(children).toHaveLength(1);
    const sent = children[0]!.sent[0]!;
    expect(sent).toMatchObject({ lib: '/lib/libvosk.so', model: '/m' });
    children[0]!.reply({ id: sent.id, text: 'salom' });
    await expect(p).resolves.toBe('salom');
    // second request reuses the same process
    const p2 = e.transcribe({ modelPath: '/m', pcm: new Uint8Array(4) });
    expect(children).toHaveLength(1);
    children[0]!.reply({ id: children[0]!.sent[1]!.id, text: '' });
    await expect(p2).resolves.toBe('');
  });

  it('an error answer becomes voice_failed without the engine text', async () => {
    const e = make();
    const p = e.transcribe({ modelPath: '/m', pcm: new Uint8Array(4) });
    children[0]!.reply({ id: children[0]!.sent[0]!.id, error: 'Error' });
    await expect(p).rejects.toMatchObject({ voiceReason: 'voice_failed' });
  });

  it('a crash fails the waiting request and the next one starts a fresh process', async () => {
    const e = make();
    const p = e.transcribe({ modelPath: '/m', pcm: new Uint8Array(4) });
    children[0]!.crash();
    await expect(p).rejects.toMatchObject({ voiceReason: 'voice_failed' });
    const p2 = e.transcribe({ modelPath: '/m', pcm: new Uint8Array(4) });
    expect(children).toHaveLength(2);
    children[1]!.reply({ id: children[1]!.sent[0]!.id, text: 'ok' });
    await expect(p2).resolves.toBe('ok');
  });

  it('stops the process after the idle time and starts it again on demand', async () => {
    vi.useFakeTimers();
    const e = make({ idleMs: 1000 });
    const p = e.transcribe({ modelPath: '/m', pcm: new Uint8Array(4) });
    children[0]!.reply({ id: children[0]!.sent[0]!.id, text: 'a' });
    await p;
    await vi.advanceTimersByTimeAsync(999);
    expect(children[0]!.killed).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(children[0]!.killed).toBe(true);
    void e.transcribe({ modelPath: '/m', pcm: new Uint8Array(4) });
    expect(children).toHaveLength(2);
  });

  it('a request that is never answered times out and the stuck process is killed', async () => {
    vi.useFakeTimers();
    const e = make({ timeoutMs: 500 });
    const p = e.transcribe({ modelPath: '/m', pcm: new Uint8Array(4) }).catch((x: unknown) => x);
    await vi.advanceTimersByTimeAsync(600);
    expect(await p).toMatchObject({ voiceReason: 'voice_failed' });
    expect(children[0]!.killed).toBe(true);
  });

  it('dispose stops the process and fails what is waiting', async () => {
    const e = make();
    const p = e.transcribe({ modelPath: '/m', pcm: new Uint8Array(4) });
    e.dispose();
    await expect(p).rejects.toMatchObject({ voiceReason: 'voice_failed' });
    expect(children[0]!.killed).toBe(true);
  });
});
