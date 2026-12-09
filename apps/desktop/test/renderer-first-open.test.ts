// app/firstOpen.ts: when the first-open screen (C3) is shown, and the flag that marks it as seen.
// The pure rule (shouldShowWelcome) is in welcome.test.ts; this covers the gate around it: storage, main's lists, demo.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { maybeWelcome, setWelcomed } from '../src/renderer/app/firstOpen';
import { WELCOME_FLAG, type Welcome } from '../src/renderer/dialogs/welcome';
import type { Bridge } from '../src/renderer/ipc/bridge';

function memoryStorage(initial: Record<string, string> = {}): Pick<Storage, 'getItem' | 'setItem'> {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      m.set(k, String(v));
    },
  };
}

function fakeBridge(demo: boolean, agents: number, projects: number, history = 0) {
  const invoke = vi.fn(async (command: string) => {
    if (command === 'agents.list') return { ok: true, data: Array.from({ length: agents }, () => ({})) };
    if (command === 'history.list') return { ok: true, data: Array.from({ length: history }, () => ({})) };
    if (command === 'projects.list') return { ok: true, data: Array.from({ length: projects }, () => ({})) };
    return { ok: false, error: { code: 'internal', message: 'not in this test' } };
  });
  return { bridge: { demo, invoke, onEvent: () => () => {} } as unknown as Bridge, invoke };
}

function fakeWelcome() {
  const w = { open: vi.fn<() => void>(), relabel: vi.fn<() => void>() };
  return w satisfies Welcome;
}

function page(search: string, storage: Pick<Storage, 'getItem' | 'setItem'>): void {
  vi.stubGlobal('location', { search });
  vi.stubGlobal('localStorage', storage);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('first-open gate', () => {
  it('a new user (no flag, no workers, no folders) sees it; the flag is set only when it closes', async () => {
    const storage = memoryStorage();
    page('', storage);
    const { bridge, invoke } = fakeBridge(false, 0, 0);
    const w = fakeWelcome();
    await maybeWelcome(bridge, w);
    expect(w.open).toHaveBeenCalledTimes(1);
    expect(invoke.mock.calls.map((c) => c[0]).sort()).toEqual(['agents.list', 'history.list', 'projects.list']);
    expect(storage.getItem(WELCOME_FLAG)).toBeNull();
  });

  it('someone with a worker or a folder never sees it, now or later', async () => {
    for (const [agents, projects] of [
      [1, 0],
      [0, 2],
    ] as const) {
      const storage = memoryStorage();
      page('', storage);
      const w = fakeWelcome();
      await maybeWelcome(fakeBridge(false, agents, projects).bridge, w);
      expect(w.open).not.toHaveBeenCalled();
      expect(storage.getItem(WELCOME_FLAG)).toBe('1');
    }
  });

  it('workers only in the history (the office starts empty) count as "has workers": no welcome, flag set', async () => {
    const storage = memoryStorage();
    page('', storage);
    const w = fakeWelcome();
    await maybeWelcome(fakeBridge(false, 0, 0, 3).bridge, w);
    expect(w.open).not.toHaveBeenCalled();
    expect(storage.getItem(WELCOME_FLAG)).toBe('1');
  });

  it('once seen, it does not ask main for anything', async () => {
    page('', memoryStorage({ [WELCOME_FLAG]: '1' }));
    const { bridge, invoke } = fakeBridge(false, 0, 0);
    const w = fakeWelcome();
    await maybeWelcome(bridge, w);
    expect(w.open).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('demo: only with ?welcome, never sets the flag, never asks main', async () => {
    for (const [search, shown] of [
      ['', false],
      ['?welcome', true],
      ['?still&welcome', true],
    ] as const) {
      const storage = memoryStorage({ [WELCOME_FLAG]: '1' });
      page(search, storage);
      const { bridge, invoke } = fakeBridge(true, 0, 0);
      const w = fakeWelcome();
      await maybeWelcome(bridge, w);
      expect(w.open, search).toHaveBeenCalledTimes(shown ? 1 : 0);
      expect(invoke).not.toHaveBeenCalled();
    }
  });

  it('setWelcomed writes the flag and survives storage that throws', () => {
    const storage = memoryStorage();
    page('', storage);
    setWelcomed();
    expect(storage.getItem(WELCOME_FLAG)).toBe('1');
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    });
    expect(() => setWelcomed()).not.toThrow();
  });
});
