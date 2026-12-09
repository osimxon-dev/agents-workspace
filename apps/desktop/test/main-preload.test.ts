// Preload bridge: the renderer can reach only the commands in the shared contract, on the `agentlounge:` channels,
// and its event listener can be removed. electron is replaced by a recorder (no Electron runtime in vitest).
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AGENT_EVENT_CHANNEL, agentCommands, type AgentEvent, type AgentsBridge } from '@agentlounge/shared';

const rec = vi.hoisted(() => ({
  exposed: new Map<string, unknown>(),
  invoked: [] as [string, unknown][],
  listeners: new Map<string, ((e: unknown, ...a: unknown[]) => void)[]>(),
}));

vi.mock('electron', () => ({
  contextBridge: {
    exposeInMainWorld: (key: string, api: unknown) => rec.exposed.set(key, api),
  },
  ipcRenderer: {
    invoke: (channel: string, input: unknown) => {
      rec.invoked.push([channel, input]);
      return Promise.resolve({ ok: true, data: { channel } });
    },
    on: (channel: string, fn: (e: unknown, ...a: unknown[]) => void) => {
      rec.listeners.set(channel, [...(rec.listeners.get(channel) ?? []), fn]);
    },
    removeListener: (channel: string, fn: (e: unknown, ...a: unknown[]) => void) => {
      rec.listeners.set(
        channel,
        (rec.listeners.get(channel) ?? []).filter((f) => f !== fn),
      );
    },
  },
}));

let agents: AgentsBridge;
beforeAll(async () => {
  await import('../src/preload/index.js');
  agents = (rec.exposed.get('agentlounge') as { agents: AgentsBridge }).agents;
});
beforeEach(() => {
  rec.invoked.length = 0;
});

const invoke = (c: string, i: unknown): Promise<unknown> =>
  (agents.invoke as (c: string, i: unknown) => Promise<unknown>)(c, i);
const emit = (event: AgentEvent): void => {
  for (const fn of rec.listeners.get(AGENT_EVENT_CHANNEL) ?? []) fn({ sender: 'main' }, event);
};

describe('preload bridge', () => {
  it('exposes exactly one key, `agentlounge`, holding only `agents` with invoke and onEvent', () => {
    expect([...rec.exposed.keys()]).toEqual(['agentlounge']);
    const api = rec.exposed.get('agentlounge') as Record<string, unknown>;
    expect(Object.keys(api)).toEqual(['agents']);
    expect(Object.keys(api['agents'] as object).sort()).toEqual(['invoke', 'onEvent']);
  });

  it('every contract command goes to `agentlounge:<command>` with the input unchanged', async () => {
    for (const name of Object.keys(agentCommands)) {
      const res = await invoke(name, { probe: name });
      expect(res).toEqual({ ok: true, data: { channel: `agentlounge:${name}` } });
    }
    expect(rec.invoked).toEqual(Object.keys(agentCommands).map((n) => [`agentlounge:${n}`, { probe: n }]));
  });

  it('an unknown command is refused in the preload and never reaches ipcRenderer', async () => {
    for (const bad of [
      'shell.openExternal',
      'agent-event', // the event channel suffix is not a command
      '__proto__',
      'constructor',
      'toString',
      'hasOwnProperty',
      'agent.spawn ', // trailing space
      'AGENT.SPAWN',
      '../agent.spawn',
      'agentlounge:agent.spawn', // already prefixed
      '',
    ]) {
      const res = await invoke(bad, {});
      expect(res).toEqual({ ok: false, error: { code: 'validation', message: `unknown command ${bad}` } });
    }
    expect(rec.invoked).toEqual([]);
  });

  it('a refused command resolves (never throws), so the renderer always gets a result object', async () => {
    await expect(invoke('nope', undefined)).resolves.toMatchObject({ ok: false });
  });

  it('onEvent passes only the event (not the IpcRendererEvent) and the returned function unsubscribes', () => {
    const got: unknown[][] = [];
    const off = agents.onEvent((...args: unknown[]) => got.push(args));
    const ev = { type: 'agents.snapshot', agents: [] } as unknown as AgentEvent;
    emit(ev);
    expect(got).toEqual([[ev]]);
    off();
    emit(ev);
    expect(got).toHaveLength(1);
    expect(rec.listeners.get(AGENT_EVENT_CHANNEL)).toEqual([]);
  });

  it('listens only on the agent event channel', () => {
    const off = agents.onEvent(() => {});
    expect([...rec.listeners.keys()]).toEqual([AGENT_EVENT_CHANNEL]);
    off();
  });

  it('two listeners are independent: removing one keeps the other', () => {
    const a: unknown[] = [];
    const b: unknown[] = [];
    const offA = agents.onEvent((e) => a.push(e));
    const offB = agents.onEvent((e) => b.push(e));
    offA();
    emit({ type: 'x' } as unknown as AgentEvent);
    expect(a).toEqual([]);
    expect(b).toHaveLength(1);
    offB();
  });
});
