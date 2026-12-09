// Shapes shared by the push-to-talk controller, the model status helper and the page code.
import type { Locale } from '@agentlounge/shared';
import type { Bridge } from '../ipc/bridge';

export type VoiceState =
  | 'unavailable' // the speech library is not part of this build
  | 'no-model' // the language model is not downloaded yet
  | 'downloading'
  | 'ready'
  | 'starting' // asking for the microphone
  | 'listening'
  | 'transcribing'
  | 'error';

/** A recording or a recognition is in progress: nothing may interrupt it. */
export const isBusy = (s: VoiceState): boolean => s === 'starting' || s === 'listening' || s === 'transcribing';

/** Short notes that are not failures. */
export type VoiceHint = 'too-short' | 'no-speech' | 'limit' | 'warn-limit' | 'inserted' | 'partial';
export type VoiceErrorKey =
  | 'mic-denied'
  | 'mic-not-found'
  | 'mic-busy'
  | 'mic-failed'
  | 'engine-crash'
  | 'engine-missing'
  | 'model-missing'
  | 'model-corrupt'
  | 'download-failed'
  | 'no-space'
  | 'busy';

export interface VoiceSnapshot {
  state: VoiceState;
  lang: Locale;
  /** Quality is lower for this language (Russian). */
  beta: boolean;
  /** 0..1, for the level bar while listening. */
  level: number;
  elapsedMs: number;
  hint: VoiceHint | null;
  error: VoiceErrorKey | null;
  /** 0..1 while downloading. */
  progress: number;
  autoSend: boolean;
}

export interface CaptureResult {
  /** 16 kHz mono 16-bit little-endian. */
  pcm: Uint8Array;
  ms: number;
  /** Loudest 100 ms block (RMS, 0..1): a recording that never rises above silence is not sent. */
  peak: number;
}
export interface CaptureHandle {
  stop(): Promise<CaptureResult>;
  /** Drops everything and releases the microphone. */
  cancel(): void;
}
export type StartCapture = (onLevel: (rms: number) => void) => Promise<CaptureHandle>;

export interface DownloadInfo {
  lang: Locale;
  zipBytes: number;
  diskBytes: number;
  beta: boolean;
}

export interface VoiceView {
  render(s: VoiceSnapshot): void;
  /** Puts the text into the chat box. */
  insert(text: string): { inserted: boolean; truncated: boolean };
  /** Submits the chat form. */
  submit(): void;
  announce(key: 'inserted' | 'listening' | 'cancelled'): void;
  /** The consent dialog. Resolves true when the person agrees to the download. */
  askDownload(info: DownloadInfo): Promise<boolean>;
  mode(): 'chat' | 'command';
}

/** Timers and clock, replaceable in tests. */
export interface VoiceClock {
  now?: () => number;
  setInterval?: (fn: () => void, ms: number) => unknown;
  clearInterval?: (id: unknown) => void;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (id: unknown) => void;
}

/** The clock with its defaults filled in. */
export const clockOf = (c: VoiceClock): Required<VoiceClock> => ({
  now: c.now ?? Date.now,
  setInterval: c.setInterval ?? ((fn, ms) => setInterval(fn, ms)),
  clearInterval: c.clearInterval ?? ((id) => clearInterval(id as never)),
  setTimeout: c.setTimeout ?? ((fn, ms) => setTimeout(fn, ms)),
  clearTimeout: c.clearTimeout ?? ((id) => clearTimeout(id as never)),
});

export interface VoiceDeps extends VoiceClock {
  bridge: Pick<Bridge, 'invoke'>;
  startCapture: StartCapture;
  view: VoiceView;
}

/** Under this a whole recording is treated as silence (RMS of its loudest 100 ms; speech measured at 0.01-0.2). */
export const SILENCE_RMS = 0.002;

/** The reason codes main sends, as the notes the page shows. */
export const REASONS: Record<string, VoiceErrorKey> = {
  voice_failed: 'engine-crash',
  voice_engine_missing: 'engine-missing',
  voice_model_missing: 'model-missing',
  voice_model_corrupt: 'model-corrupt',
  voice_download_failed: 'download-failed',
  voice_no_space: 'no-space',
  voice_busy: 'busy',
};

/** Why `getUserMedia` failed, by the DOMException name. */
export function micErrorKey(name: string): VoiceErrorKey {
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'mic-denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'mic-not-found';
  if (name === 'NotReadableError' || name === 'AbortError') return 'mic-busy';
  return 'mic-failed';
}
