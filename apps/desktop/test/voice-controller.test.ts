// Push-to-talk page logic with a fake bridge, a fake microphone and a fake clock: no DOM, no real microphone, no engine.
import { describe, expect, it } from 'vitest';
import { VOICE_MAX_BYTES, VOICE_MAX_MS, VOICE_MIN_MS, VOICE_SAMPLE_RATE, voiceStatus } from '@agentlounge/shared';
import { VoiceController } from '../src/renderer/chat/voiceController';
import * as limits from '../src/renderer/chat/voiceLimits';
import { micErrorKey, type CaptureHandle, type VoiceSnapshot, type VoiceView } from '../src/renderer/chat/voiceTypes';

type Reply = { ok: true; data: unknown } | { ok: false; error: { code: string; message: string; reason?: string } };

class Clock {
  t = 1000;
  private timers: { id: number; at: number; every?: number; fn: () => void }[] = [];
  private next = 1;
  now = (): number => this.t;
  setInterval = (fn: () => void, ms: number): unknown => this.add(fn, ms, ms);
  setTimeout = (fn: () => void, ms: number): unknown => this.add(fn, ms);
  clearInterval = (id: unknown): void => {
    this.timers = this.timers.filter((x) => x.id !== id);
  };
  clearTimeout = this.clearInterval;
  private add(fn: () => void, ms: number, every?: number): number {
    const id = this.next++;
    this.timers.push({ id, at: this.t + ms, ...(every ? { every } : {}), fn });
    return id;
  }
  async advance(ms: number): Promise<void> {
    const end = this.t + ms;
    for (;;) {
      const due = this.timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      this.t = due.at;
      if (due.every) due.at += due.every;
      else this.timers = this.timers.filter((x) => x.id !== due.id);
      due.fn();
      await Promise.resolve();
    }
    this.t = end;
  }
}

const info = (lang: 'uz' | 'ru' | 'en', installed: boolean) => ({
  lang,
  installed,
  zipBytes: 10_000_000,
  diskBytes: 20_000_000,
  beta: lang === 'ru',
});
const status = (installed: string[], engine = true, download: unknown = null) => ({
  engine,
  langs: (['uz', 'ru', 'en'] as const).map((l) => info(l, installed.includes(l))),
  download,
});

function setup(
  opts: { installed?: string[]; engine?: boolean; settings?: object; agree?: boolean; mode?: 'chat' | 'command' } = {},
) {
  const clock = new Clock();
  const calls: { cmd: string; input: unknown }[] = [];
  const replies: Record<string, Reply | (() => Reply)> = {
    'settings.get': {
      ok: true,
      data: { locale: 'uz', skipPermissions: false, permissionMode: 'default', ...opts.settings },
    },
    'settings.set': { ok: true, data: {} },
    'voice.status': { ok: true, data: status(opts.installed ?? ['uz'], opts.engine ?? true) },
    'voice.download': { ok: true, data: {} },
    'voice.cancelDownload': { ok: true, data: {} },
    'voice.transcribe': { ok: true, data: { text: 'salom dunyo' } },
  };
  const bridge = {
    invoke: async (cmd: string, input: unknown) => {
      calls.push({ cmd, input });
      const r = replies[cmd];
      return (typeof r === 'function' ? r() : r) as never;
    },
  };
  const renders: VoiceSnapshot[] = [];
  const view = {
    inserted: [] as string[],
    submitted: 0,
    announced: [] as string[],
    asked: 0,
    insertResult: { inserted: true, truncated: false },
    render: (s: VoiceSnapshot) => void renders.push(s),
    insert(text: string) {
      this.inserted.push(text);
      return this.insertResult;
    },
    submit() {
      this.submitted++;
    },
    announce(k: string) {
      this.announced.push(k);
    },
    askDownload: async () => {
      view.asked++;
      return opts.agree ?? true;
    },
    mode: () => opts.mode ?? 'chat',
  };
  interface Cap {
    handle: CaptureHandle;
    cancelled: number;
    result: { pcm: Uint8Array; ms: number; peak: number };
  }
  let capture: Cap | undefined;
  let openMic: (() => void) | undefined;
  let micError: Error | undefined;
  let startedLevels: ((rms: number) => void) | undefined;
  const startCapture = (onLevel: (rms: number) => void): Promise<CaptureHandle> => {
    startedLevels = onLevel;
    return new Promise((resolve, reject) => {
      openMic = () => {
        if (micError) return reject(micError);
        const c: Cap = {
          cancelled: 0,
          result: { pcm: new Uint8Array(64_000).fill(5), ms: 2000, peak: 0.05 },
          handle: {
            stop: async () => c.result,
            cancel: () => void c.cancelled++,
          } as CaptureHandle,
        };
        capture = c;
        resolve(c.handle);
      };
    });
  };
  const ctl = new VoiceController({
    bridge: bridge as never,
    startCapture,
    view: view as unknown as VoiceView,
    ...clock,
  });
  const state = (): string | undefined => renders.at(-1)?.state;
  const flush = async (): Promise<void> => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
  };
  return {
    ctl,
    clock,
    calls,
    replies,
    view,
    renders,
    state,
    flush,
    cap: () => capture,
    openMic: async () => {
      openMic?.();
      await flush();
    },
    setMicError: (e: Error) => (micError = e),
    level: (r: number) => startedLevels?.(r),
    sent: () => calls.filter((c) => c.cmd === 'voice.transcribe'),
  };
}

const hold = async (s: ReturnType<typeof setup>): Promise<void> => {
  s.ctl.press();
  await s.openMic();
};

describe('resting state', () => {
  it('ready when the language model is installed, no-model when not, unavailable without the engine', async () => {
    const a = setup({ installed: ['uz'] });
    await a.ctl.load('uz');
    expect(a.state()).toBe('ready');
    const b = setup({ installed: [] });
    await b.ctl.load('uz');
    expect(b.state()).toBe('no-model');
    const c = setup({ engine: false });
    await c.ctl.load('uz');
    expect(c.state()).toBe('unavailable');
  });

  it('the voice language follows the interface language until one is chosen, then it is its own setting', async () => {
    const s = setup({ installed: ['uz', 'en'] });
    await s.ctl.load('en');
    expect(s.renders.at(-1)!.lang).toBe('en');
    s.ctl.configure({ uiLocale: 'ru' });
    expect(s.renders.at(-1)).toMatchObject({ lang: 'ru', state: 'no-model', beta: true });
    s.ctl.configure({ lang: 'uz' });
    expect(s.calls.at(-1)).toEqual({ cmd: 'settings.set', input: { voiceLang: 'uz' } });
    s.ctl.configure({ uiLocale: 'en' });
    expect(s.renders.at(-1)!.lang).toBe('uz'); // chosen: no longer follows
    const saved = setup({ installed: ['ru'], settings: { voiceLang: 'ru', voiceAutoSend: true } });
    await saved.ctl.load('uz');
    expect(saved.renders.at(-1)).toMatchObject({ lang: 'ru', state: 'ready', autoSend: true });
  });

  it('the page limits are the same numbers main enforces', () => {
    expect(limits.VOICE_SAMPLE_RATE).toBe(VOICE_SAMPLE_RATE);
    expect(limits.VOICE_MIN_MS).toBe(VOICE_MIN_MS);
    expect(limits.VOICE_MAX_MS).toBe(VOICE_MAX_MS);
    expect(limits.VOICE_MAX_BYTES).toBe(VOICE_MAX_BYTES);
    expect(voiceStatus.safeParse(status(['uz'])).success).toBe(true);
  });
});

describe('press and release', () => {
  it('hold: starting, then listening once the microphone is live, then transcribing, then the text lands', async () => {
    const s = setup();
    await s.ctl.load('uz');
    s.ctl.press();
    expect(s.state()).toBe('starting');
    expect(s.view.announced).toEqual([]); // not "listening" before the microphone is open
    await s.openMic();
    expect(s.state()).toBe('listening');
    expect(s.view.announced).toEqual(['listening']);
    s.ctl.release();
    await s.flush();
    expect(s.sent()).toHaveLength(1);
    expect(s.sent()[0]!.input).toMatchObject({ lang: 'uz' });
    expect(s.view.inserted).toEqual(['salom dunyo']);
    expect(s.state()).toBe('ready');
    expect(s.renders.at(-1)!.hint).toBe('inserted');
    expect(s.renders.map((r) => r.state)).toContain('transcribing');
  });

  it('releasing before the microphone opened drops the recording: nothing is sent, the microphone is closed again', async () => {
    const s = setup();
    await s.ctl.load('uz');
    s.ctl.press();
    s.ctl.release();
    await s.openMic();
    expect(s.cap()!.cancelled).toBe(1);
    expect(s.sent()).toHaveLength(0);
    expect(s.state()).toBe('ready');
  });

  it('a tap (shorter than the minimum) sends nothing and says so', async () => {
    const s = setup();
    await s.ctl.load('uz');
    await hold(s);
    s.cap()!.result.ms = VOICE_MIN_MS - 1;
    s.ctl.release();
    await s.flush();
    expect(s.sent()).toHaveLength(0);
    expect(s.renders.at(-1)).toMatchObject({ state: 'ready', hint: 'too-short' });
    expect(s.cap()!.result.pcm.every((b) => b === 0)).toBe(true); // the audio is wiped
  });

  it('a recording that stayed silent is not sent', async () => {
    const s = setup();
    await s.ctl.load('uz');
    await hold(s);
    s.cap()!.result.peak = 0.0003;
    s.ctl.release();
    await s.flush();
    expect(s.sent()).toHaveLength(0);
    expect(s.renders.at(-1)).toMatchObject({ state: 'ready', hint: 'no-speech' });
  });

  it('nothing recognised (empty text) is "no speech", and nothing is inserted', async () => {
    const s = setup();
    await s.ctl.load('uz');
    s.replies['voice.transcribe'] = { ok: true, data: { text: '   ' } };
    await hold(s);
    s.ctl.release();
    await s.flush();
    expect(s.view.inserted).toEqual([]);
    expect(s.renders.at(-1)!.hint).toBe('no-speech');
  });

  it('Esc / blur (cancel) while listening throws the recording away without sending it', async () => {
    const s = setup();
    await s.ctl.load('uz');
    await hold(s);
    s.ctl.cancel();
    expect(s.cap()!.cancelled).toBe(1);
    expect(s.state()).toBe('ready');
    expect(s.view.announced).toContain('cancelled');
    s.ctl.release(); // the late "pointer up" does nothing
    await s.flush();
    expect(s.sent()).toHaveLength(0);
  });

  it('while recognising, and without a model or engine, pressing does nothing', async () => {
    const s = setup();
    await s.ctl.load('uz');
    let answer!: (r: Reply) => void;
    s.replies['voice.transcribe'] = (() => new Promise<Reply>((r) => (answer = r))) as never;
    await hold(s);
    s.ctl.release();
    await s.flush();
    expect(s.state()).toBe('transcribing');
    s.ctl.press();
    s.ctl.release();
    expect(s.state()).toBe('transcribing');
    answer({ ok: true, data: { text: 'x' } });
    await s.flush();
    const none = setup({ engine: false });
    await none.ctl.load('uz');
    none.ctl.press();
    expect(none.state()).toBe('unavailable');
  });

  it('the language cannot change in the middle of a recording', async () => {
    const s = setup({ installed: ['uz', 'en'] });
    await s.ctl.load('uz');
    await hold(s);
    s.ctl.configure({ lang: 'en' });
    expect(s.renders.at(-1)!.lang).toBe('uz');
  });

  it('level updates are reported while listening', async () => {
    const s = setup();
    await s.ctl.load('uz');
    await hold(s);
    s.level(0.05);
    expect(s.renders.at(-1)!.level).toBeCloseTo(0.4);
    s.level(0.9);
    expect(s.renders.at(-1)!.level).toBe(1);
  });
});

describe('limits', () => {
  it('warns ten seconds before the limit, then stops by itself at 60 s and still transcribes', async () => {
    const s = setup();
    await s.ctl.load('uz');
    await hold(s);
    await s.clock.advance(49_000);
    expect(s.renders.at(-1)!.hint).toBeNull();
    await s.clock.advance(1_400);
    expect(s.renders.at(-1)!.hint).toBe('warn-limit');
    await s.clock.advance(10_000);
    await s.flush();
    expect(s.sent()).toHaveLength(1);
    expect(s.renders.at(-1)).toMatchObject({ state: 'ready', hint: 'limit' });
  });
});

describe('microphone and engine errors', () => {
  it.each([
    ['NotAllowedError', 'mic-denied'],
    ['SecurityError', 'mic-denied'],
    ['NotFoundError', 'mic-not-found'],
    ['NotReadableError', 'mic-busy'],
    ['Error', 'mic-failed'],
  ])('%s becomes %s, shown for a few seconds, then the button is ready again', async (name, key) => {
    expect(micErrorKey(name)).toBe(key);
    const s = setup();
    await s.ctl.load('uz');
    const e = new Error('x');
    e.name = name;
    s.setMicError(e);
    s.ctl.press();
    await s.openMic();
    expect(s.renders.at(-1)).toMatchObject({ state: 'error', error: key });
    await s.clock.advance(6100);
    expect(s.renders.at(-1)).toMatchObject({ state: 'ready', error: null });
  });

  it.each([
    ['voice_failed', 'engine-crash'],
    ['voice_busy', 'busy'],
    ['voice_engine_missing', 'engine-missing'],
    ['voice_model_corrupt', 'model-corrupt'],
  ])('a transcription failure %s is shown as %s', async (reason, key) => {
    const s = setup();
    await s.ctl.load('uz');
    s.replies['voice.transcribe'] = { ok: false, error: { code: 'internal', message: 'x', reason } };
    await hold(s);
    s.ctl.release();
    await s.flush();
    expect(s.renders.at(-1)).toMatchObject({ state: 'error', error: key });
    expect(s.view.inserted).toEqual([]);
  });

  it('a model that vanished is reported and the status is asked again', async () => {
    const s = setup();
    await s.ctl.load('uz');
    s.replies['voice.transcribe'] = {
      ok: false,
      error: { code: 'validation', message: 'x', reason: 'voice_model_missing' },
    };
    s.replies['voice.status'] = { ok: true, data: status([]) };
    await hold(s);
    s.ctl.release();
    await s.flush();
    await s.clock.advance(6100);
    expect(s.state()).toBe('no-model');
  });
});

describe('auto-send', () => {
  it.each([
    ['is off by default', {}, 'chat', { inserted: true, truncated: false }, 0],
    ['sends in chat mode when on', { voiceAutoSend: true }, 'chat', { inserted: true, truncated: false }, 1],
    ['never sends in plan (command) mode', { voiceAutoSend: true }, 'command', { inserted: true, truncated: false }, 0],
    ['does not send text that was cut', { voiceAutoSend: true }, 'chat', { inserted: true, truncated: true }, 0],
    [
      'does not send when nothing was inserted',
      { voiceAutoSend: true },
      'chat',
      { inserted: false, truncated: false },
      0,
    ],
  ] as const)('%s', async (_l, settings, mode, insertResult, submits) => {
    const s = setup({ settings, mode });
    s.view.insertResult = { ...insertResult };
    await s.ctl.load('uz');
    await hold(s);
    s.ctl.release();
    await s.flush();
    expect(s.view.submitted).toBe(submits);
  });

  it('turning it on is saved', async () => {
    const s = setup();
    await s.ctl.load('uz');
    s.ctl.configure({ autoSend: true });
    expect(s.calls.at(-1)).toEqual({ cmd: 'settings.set', input: { voiceAutoSend: true } });
    expect(s.renders.at(-1)!.autoSend).toBe(true);
  });
});

describe('model download', () => {
  it('without a model, pressing asks first; "no" fetches nothing', async () => {
    const s = setup({ installed: [], agree: false });
    await s.ctl.load('uz');
    s.ctl.press();
    await s.flush();
    expect(s.view.asked).toBe(1);
    expect(s.calls.some((c) => c.cmd === 'voice.download')).toBe(false);
  });

  it('"yes" starts the download, progress is polled, and the button becomes ready when it is done', async () => {
    const s = setup({ installed: [] });
    await s.ctl.load('uz');
    s.ctl.press();
    await s.flush();
    expect(s.calls.find((c) => c.cmd === 'voice.download')!.input).toEqual({ lang: 'uz' });
    const running = { lang: 'uz', state: 'running', receivedBytes: 5_000_000, totalBytes: 10_000_000 };
    s.replies['voice.status'] = { ok: true, data: status([], true, running) };
    await s.clock.advance(600);
    await s.flush();
    expect(s.renders.at(-1)).toMatchObject({ state: 'downloading', progress: 0.5 });
    s.replies['voice.status'] = { ok: true, data: status(['uz'], true, { ...running, state: 'done' }) };
    await s.clock.advance(600);
    await s.flush();
    expect(s.state()).toBe('ready');
  });

  it('a download that failed is shown, then the button asks again', async () => {
    const s = setup({ installed: [] });
    await s.ctl.load('uz');
    s.ctl.press();
    await s.flush();
    s.replies['voice.status'] = {
      ok: true,
      data: status([], true, {
        lang: 'uz',
        state: 'error',
        receivedBytes: 1,
        totalBytes: 10,
        error: 'voice_model_corrupt',
      }),
    };
    await s.clock.advance(600);
    await s.flush();
    expect(s.renders.at(-1)).toMatchObject({ state: 'error', error: 'model-corrupt' });
    await s.clock.advance(6100);
    expect(s.state()).toBe('no-model');
  });

  it('a refused start (another download running) is shown as busy', async () => {
    const s = setup({ installed: [] });
    s.replies['voice.download'] = { ok: false, error: { code: 'conflict', message: 'x', reason: 'voice_busy' } };
    await s.ctl.load('uz');
    s.ctl.press();
    await s.flush();
    expect(s.renders.at(-1)).toMatchObject({ state: 'error', error: 'busy' });
  });
});
