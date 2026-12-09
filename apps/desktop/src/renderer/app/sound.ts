// Short synthesized audio cues for important events using Web Audio API (no external audio files).
import type { AgentEvent } from '@agentlounge/shared';

/** `test` is the one played when the user switches sound on: it ignores the cooldown. */
export type SoundKind = 'permission' | 'plan' | 'failed' | 'test';

export interface AudioParamLike {
  setValueAtTime(value: number, startTime: number): void;
  linearRampToValueAtTime(value: number, endTime: number): void;
  exponentialRampToValueAtTime(value: number, endTime: number): void;
}

export interface OscillatorLike {
  type: OscillatorType;
  frequency: { setValueAtTime(value: number, startTime: number): void };
  connect(destination: unknown): void;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface GainLike {
  gain: AudioParamLike;
  connect(destination: unknown): void;
}

export interface AudioContextLike {
  readonly currentTime: number;
  readonly state?: string;
  readonly destination: unknown;
  resume?(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
}

export interface SoundPlayerOptions {
  createContext?: () => AudioContextLike | null;
  now?: () => number;
  cooldownMs?: number;
}

export interface SoundPlayer {
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  /** Creates and resumes the AudioContext. Call it inside a click: a context made there is never blocked by autoplay rules. */
  prime(): void;
  play(kind: SoundKind): boolean;
  handleEvent(e: AgentEvent): boolean;
}

interface ToneStep {
  freq: number;
  offsetSec: number;
  durationSec: number;
}

interface SoundPattern {
  wave: OscillatorType;
  gain: number;
  steps: readonly ToneStep[];
}

const DEFAULT_COOLDOWN_MS = 5_000;
const MAX_GAIN = 0.2;

// All patterns stay within 150-300 ms and gain <= 0.2: permission = rising chime, plan = warm interval, failed = low descent, test = rising triad.
const PATTERNS: Record<SoundKind, SoundPattern> = {
  permission: {
    wave: 'sine',
    gain: 0.14,
    steps: [
      { freq: 587.33, offsetSec: 0, durationSec: 0.09 },
      { freq: 880, offsetSec: 0.09, durationSec: 0.12 },
    ],
  },
  plan: {
    wave: 'sine',
    gain: 0.12,
    steps: [
      { freq: 523.25, offsetSec: 0, durationSec: 0.11 },
      { freq: 659.25, offsetSec: 0.11, durationSec: 0.13 },
    ],
  },
  // Short rising triad (~240 ms): "sound is on".
  test: {
    wave: 'sine',
    gain: 0.16,
    steps: [
      { freq: 523.25, offsetSec: 0, durationSec: 0.07 },
      { freq: 659.25, offsetSec: 0.08, durationSec: 0.07 },
      { freq: 783.99, offsetSec: 0.16, durationSec: 0.09 },
    ],
  },
  failed: {
    wave: 'triangle',
    gain: 0.14,
    steps: [
      { freq: 329.63, offsetSec: 0, durationSec: 0.12 },
      { freq: 220, offsetSec: 0.12, durationSec: 0.14 },
    ],
  },
};

/** Maps an AgentEvent to a SoundKind, or null if the event should stay silent. */
export function eventToSoundKind(e: AgentEvent): SoundKind | null {
  if (e.type === 'permission.requested') return 'permission';
  if (e.type === 'plan.updated' && e.payload.status === 'proposed') return 'plan';
  if (e.type === 'task.updated' && e.payload.status === 'failed') return 'failed';
  return null;
}

function defaultCreateContext(): AudioContextLike | null {
  const Ctor = (globalThis as { AudioContext?: new () => AudioContextLike }).AudioContext;
  if (typeof Ctor !== 'function') return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

/** Creates a rate-limited Web Audio sound player. Disabled by default; never creates AudioContext while disabled. */
export function createSoundPlayer(opts: SoundPlayerOptions = {}): SoundPlayer {
  const createContext = opts.createContext ?? defaultCreateContext;
  const now = opts.now ?? (() => Date.now());
  const cooldownMs = opts.cooldownMs ?? DEFAULT_COOLDOWN_MS;

  let enabled = false;
  let ctx: AudioContextLike | null = null;
  const lastPlayedAt = new Map<SoundKind, number>();

  function getContext(): AudioContextLike | null {
    if (!ctx) ctx = createContext();
    return ctx;
  }

  /** Runs `fn` once the context is running. A suspended context (autoplay rules, system sleep) is resumed first. */
  function whenRunning(audio: AudioContextLike, fn: () => void): void {
    if (audio.state !== 'suspended' || !audio.resume) {
      fn();
      return;
    }
    audio.resume().then(fn, fn);
  }

  function schedule(audio: AudioContextLike, pattern: SoundPattern): void {
    const peakGain = Math.min(pattern.gain, MAX_GAIN);
    const baseTime = audio.currentTime;
    for (const step of pattern.steps) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const start = baseTime + step.offsetSec;
      const end = start + step.durationSec;

      osc.type = pattern.wave;
      osc.frequency.setValueAtTime(step.freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, end);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(end);
    }
  }

  function play(kind: SoundKind): boolean {
    if (!enabled) return false;
    const t = now();
    const prev = lastPlayedAt.get(kind);
    if (kind !== 'test' && prev !== undefined && t - prev < cooldownMs) return false;

    const audio = getContext();
    if (!audio) return false;

    lastPlayedAt.set(kind, t);
    // Tones are scheduled only after resume() resolved: on a suspended context currentTime stands still.
    whenRunning(audio, () => schedule(audio, PATTERNS[kind]));
    return true;
  }

  return {
    setEnabled(next: boolean): void {
      enabled = next;
    },
    isEnabled(): boolean {
      return enabled;
    },
    prime(): void {
      const audio = getContext();
      if (audio) whenRunning(audio, () => undefined);
    },
    play,
    handleEvent(e: AgentEvent): boolean {
      const kind = eventToSoundKind(e);
      if (!kind) return false;
      return play(kind);
    },
  };
}
