import type { AgentEvent } from '@agentlounge/shared';
import { describe, expect, it, vi } from 'vitest';
import { SqliteStore } from '../src/main/store.js';
import {
  createSoundPlayer,
  eventToSoundKind,
  type AudioContextLike,
  type GainLike,
  type OscillatorLike,
} from '../src/renderer/app/sound.js';

interface RecordedTone {
  wave: OscillatorType;
  freq: number;
  start: number;
  stop: number;
  peakGain: number;
}

function makeFakeAudioContext() {
  const tones: RecordedTone[] = [];
  const createContext = vi.fn((): AudioContextLike => ({
    currentTime: 1,
    state: 'running',
    destination: {},
    createOscillator(): OscillatorLike {
      let wave: OscillatorType = 'sine';
      let freq = 0;
      let start = 0;
      let stop = 0;
      const osc: OscillatorLike = {
        get type() {
          return wave;
        },
        set type(v: OscillatorType) {
          wave = v;
        },
        frequency: {
          setValueAtTime(value: number) {
            freq = value;
          },
        },
        connect() {},
        start(when = 0) {
          start = when;
        },
        stop(when = 0) {
          stop = when;
          tones.push({ wave, freq, start, stop, peakGain: lastPeakGain });
        },
      };
      return osc;
    },
    createGain(): GainLike {
      return {
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime(value: number) {
            lastPeakGain = value;
          },
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    },
  }));
  let lastPeakGain = 0;
  return { tones, createContext };
}

function makeEvent<T extends AgentEvent['type']>(
  type: T,
  payload: Extract<AgentEvent, { type: T }>['payload'],
): AgentEvent {
  return {
    v: 1,
    seq: 1,
    ts: '2026-01-01T00:00:00.000Z',
    type,
    payload,
  } as AgentEvent;
}

describe('eventToSoundKind', () => {
  it('maps permission.requested, proposed plan, and failed task to distinct kinds', () => {
    expect(
      eventToSoundKind(
        makeEvent('permission.requested', {
          requestId: 'r-1',
          sessionId: 's-1',
          tool: 'Bash',
          summary: 'Run ls',
          answerable: true,
          requestedAt: '2026-01-01T00:00:00.000Z',
        }),
      ),
    ).toBe('permission');

    expect(
      eventToSoundKind(
        makeEvent('plan.updated', {
          id: 'p-1',
          status: 'proposed',
          tasks: [],
          at: '2026-01-01T00:00:00.000Z',
        }),
      ),
    ).toBe('plan');

    expect(
      eventToSoundKind(
        makeEvent('task.updated', {
          id: 't-1',
          title: 'Build app',
          status: 'failed',
        }),
      ),
    ).toBe('failed');
  });

  it('returns null for non-alert events and other statuses', () => {
    expect(
      eventToSoundKind(
        makeEvent('plan.updated', {
          id: 'p-1',
          status: 'approved',
          tasks: [],
          at: '2026-01-01T00:00:00.000Z',
        }),
      ),
    ).toBeNull();

    expect(
      eventToSoundKind(
        makeEvent('task.updated', {
          id: 't-1',
          title: 'Build app',
          status: 'done',
        }),
      ),
    ).toBeNull();

    expect(eventToSoundKind(makeEvent('agent.removed', { id: 's-1', reason: 'session_end' }))).toBeNull();
  });
});

describe('createSoundPlayer', () => {
  it('is disabled by default and never creates AudioContext while disabled', () => {
    const { tones, createContext } = makeFakeAudioContext();
    const player = createSoundPlayer({ createContext, now: () => 10_000 });

    expect(player.isEnabled()).toBe(false);
    expect(
      player.handleEvent(
        makeEvent('permission.requested', {
          requestId: 'r-1',
          sessionId: 's-1',
          tool: 'Bash',
          summary: 'Run ls',
          answerable: true,
          requestedAt: '2026-01-01T00:00:00.000Z',
        }),
      ),
    ).toBe(false);
    expect(player.play('plan')).toBe(false);
    expect(player.play('failed')).toBe(false);
    expect(createContext).not.toHaveBeenCalled();
    expect(tones).toHaveLength(0);
  });

  it('plays distinct 150-300 ms tones with gain <= 0.2 for each signal when enabled', () => {
    const { tones, createContext } = makeFakeAudioContext();
    const player = createSoundPlayer({ createContext, now: () => 10_000 });
    player.setEnabled(true);

    expect(player.play('permission')).toBe(true);
    const permTones = tones.splice(0);
    expect(permTones.length).toBeGreaterThan(0);

    expect(player.play('plan')).toBe(true);
    const planTones = tones.splice(0);
    expect(planTones.length).toBeGreaterThan(0);

    expect(player.play('failed')).toBe(true);
    const failTones = tones.splice(0);
    expect(failTones.length).toBeGreaterThan(0);

    // Distinct frequency profiles per signal.
    expect(permTones.map((t) => t.freq)).not.toEqual(planTones.map((t) => t.freq));
    expect(planTones.map((t) => t.freq)).not.toEqual(failTones.map((t) => t.freq));
    expect(permTones.map((t) => t.freq)).not.toEqual(failTones.map((t) => t.freq));

    for (const group of [permTones, planTones, failTones]) {
      const totalMs = (Math.max(...group.map((t) => t.stop)) - Math.min(...group.map((t) => t.start))) * 1000;
      expect(totalMs).toBeGreaterThanOrEqual(150);
      expect(totalMs).toBeLessThanOrEqual(300);
      for (const t of group) {
        expect(t.peakGain).toBeGreaterThan(0);
        expect(t.peakGain).toBeLessThanOrEqual(0.2);
      }
    }
    expect(createContext).toHaveBeenCalledTimes(1);
  });

  it('rate-limits the same signal within 5 seconds', () => {
    let clock = 10_000;
    const { createContext } = makeFakeAudioContext();
    const player = createSoundPlayer({ createContext, now: () => clock });
    player.setEnabled(true);

    expect(player.play('permission')).toBe(true);
    clock += 4_999;
    expect(player.play('permission')).toBe(false);
    // Different signal plays immediately.
    expect(player.play('failed')).toBe(true);
    // At 5_000 ms, the first signal is allowed again.
    clock += 1;
    expect(player.play('permission')).toBe(true);
  });
});

describe('SqliteStore sounds setting', () => {
  it('defaults to false and persists updates', () => {
    const store = new SqliteStore(':memory:');
    expect(store.getSettings().sounds).toBe(false);
    store.setSettings({ sounds: true });
    expect(store.getSettings().sounds).toBe(true);
    store.setSettings({ sounds: false });
    expect(store.getSettings().sounds).toBe(false);
    store.close();
  });
});
