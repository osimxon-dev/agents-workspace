// The speech engine behind a port, and the real one: a separate Electron utilityProcess that runs libvosk.
// If the library crashes, only that process dies; main and the `claude` sessions keep running. When nothing was asked for a
// while the process is stopped to give its memory back (it starts again on the next press).
import { VoiceError } from './errors.js';

/** What the service needs from a speech engine. The tests use a fake one. */
export interface SttEngine {
  /** `pcm` is 16 kHz mono 16-bit. Resolves to the recognised text ('' when nothing was understood). */
  transcribe(req: { modelPath: string; pcm: Uint8Array }): Promise<string>;
  /** Stops the process (app quit). */
  dispose(): void;
}

/** The part of Electron's utilityProcess child we use. */
export interface ChildLike {
  postMessage(message: unknown): void;
  on(event: 'message', listener: (message: unknown) => void): unknown;
  on(event: 'exit', listener: (code: number) => void): unknown;
  kill(): boolean;
}

export interface UtilityOptions {
  fork: () => ChildLike;
  /** Absolute path of libvosk. */
  libPath: string;
  /** Stop the process after this long without a request. */
  idleMs: number;
  /** One request (model load + recognition) may take this long. */
  timeoutMs: number;
}

interface Pending {
  resolve: (text: string) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export function createUtilityStt(opts: UtilityOptions): SttEngine {
  let child: ChildLike | null = null;
  let nextId = 1;
  let idle: ReturnType<typeof setTimeout> | undefined;
  const pending = new Map<number, Pending>();

  const failAll = (why: string): void => {
    for (const [, p] of pending) {
      clearTimeout(p.timer);
      p.reject(new VoiceError('voice_failed', why));
    }
    pending.clear();
  };

  function start(): ChildLike {
    const c = opts.fork();
    c.on('message', (m) => {
      const r = m as { id?: number; text?: string; error?: string };
      const p = typeof r.id === 'number' ? pending.get(r.id) : undefined;
      if (!p || typeof r.id !== 'number') return;
      pending.delete(r.id);
      clearTimeout(p.timer);
      if (typeof r.text === 'string') p.resolve(r.text);
      else p.reject(new VoiceError('voice_failed', `speech process failed: ${String(r.error ?? 'error')}`));
    });
    c.on('exit', () => {
      if (child === c) child = null;
      failAll('the speech process stopped');
    });
    return c;
  }

  function stop(): void {
    clearTimeout(idle);
    const c = child;
    child = null;
    c?.kill();
  }

  return {
    transcribe({ modelPath, pcm }) {
      clearTimeout(idle);
      const c = (child ??= start());
      const id = nextId++;
      return new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new VoiceError('voice_failed', 'the speech process did not answer in time'));
          stop(); // it may be stuck: the next press starts a fresh one
        }, opts.timeoutMs);
        pending.set(id, {
          resolve: (t) => {
            idle = setTimeout(stop, opts.idleMs);
            resolve(t);
          },
          reject: (e) => {
            if (child) idle = setTimeout(stop, opts.idleMs);
            reject(e);
          },
          timer,
        });
        c.postMessage({ id, lib: opts.libPath, model: modelPath, pcm });
      });
    },
    dispose() {
      stop();
      failAll('the speech process was stopped');
    },
  };
}
