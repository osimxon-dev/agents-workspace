// registerAgentIpc with a stub manager: sender checks, schema validation, error mapping and the settings rules.
// No processes are started; the manager is a recorder.
import { mkdtemp, writeFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { AGENT_EVENT_CHANNEL, type AgentEvent } from '@agentlounge/shared';
import { broadcast, registerAgentIpc, type IpcOptions } from '../src/main/agents/ipc.js';
import { AgentError, type AgentManager } from '../src/main/agents/manager.js';
import { SqliteStore } from '../src/main/store.js';
import type { Logger } from '../src/main/log.js';

type Ev = { senderFrame?: { url: string } | null };
type Res = { ok: boolean; data?: unknown; error?: { code: string; message: string; reason?: string; detail?: string } };
const ID = '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51';
const own: Ev = { senderFrame: { url: 'file:///app/index.html' } };

let calls: [string, unknown[]][];
let handlers: Map<string, (e: Ev, i: unknown) => Promise<Res>>;
let throwWith: unknown;

function stubManager(): AgentManager {
  return new Proxy(
    {},
    {
      get:
        (_t, prop: string) =>
        (...args: unknown[]) => {
          calls.push([prop, args]);
          if (throwWith !== undefined) throw throwWith;
          return { from: prop };
        },
    },
  ) as AgentManager;
}

function setup(opts: IpcOptions = {}): void {
  handlers = new Map();
  registerAgentIpc({ handle: (c, l) => void handlers.set(c, l as never) }, stubManager(), opts);
}
const call = (c: string, i: unknown, ev: Ev = own): Promise<Res> => handlers.get(`agentlounge:${c}`)!(ev, i);

beforeEach(() => {
  calls = [];
  throwWith = undefined;
});

describe('ipc: who may call', () => {
  it('a missing senderFrame, a null frame, http(s) pages and a look-alike dev origin are refused before validation', async () => {
    setup({ devUrl: 'http://localhost:5173' });
    for (const ev of [
      {},
      { senderFrame: null },
      { senderFrame: { url: 'https://evil.test/' } },
      { senderFrame: { url: 'http://localhost:5173.evil.test/' } },
      { senderFrame: { url: 'http://localhost:5174/' } },
      { senderFrame: { url: 'not a url' } },
    ] as Ev[]) {
      // invalid input too: the sender check must answer first
      expect(await call('agent.kill', { bad: 1 }, ev)).toEqual({
        ok: false,
        error: { code: 'permission_denied', message: 'untrusted sender' },
      });
    }
    expect(calls).toEqual([]);
  });

  it('the exact dev origin is accepted (any path), file: always', async () => {
    setup({ devUrl: 'http://localhost:5173/index.html' });
    expect((await call('agents.list', {}, { senderFrame: { url: 'http://localhost:5173/x/y?z' } })).ok).toBe(true);
    expect((await call('agents.list', {}, own)).ok).toBe(true);
  });

  it('without a devUrl only file: pages are trusted', async () => {
    setup();
    const r = await call('agents.list', {}, { senderFrame: { url: 'http://localhost:5173/' } });
    expect(r.error?.code).toBe('permission_denied');
  });
});

describe('ipc: validation', () => {
  beforeEach(() => setup());

  it('wrong types, unknown keys and missing fields fail with code validation and never reach the manager', async () => {
    for (const [cmd, input] of [
      ['agent.kill', {}],
      ['agent.kill', { id: 5 }],
      ['agent.kill', { id: ID, extra: true }],
      ['terminal.resize', { id: ID, cols: -1, rows: 10 }],
      ['terminal.resize', { id: ID, cols: '80', rows: 10 }],
      ['chat.send', { text: 'hi', mode: 'shout' }],
      ['permission.answer', { requestId: ID, allow: 'yes' }],
      ['projects.add', { path: '' }],
      ['settings.set', { locale: 'de' }],
      ['settings.set', { theme: 'dark' }],
    ] as [string, unknown][]) {
      const r = await call(cmd, input);
      expect(r.ok, `${cmd} ${JSON.stringify(input)}`).toBe(false);
      expect(r.error?.code).toBe('validation');
      expect(r.error?.message.length).toBeGreaterThan(0);
    }
    expect(calls).toEqual([]);
  });

  it('prompt-free permission modes are not in the schema: bypassPermissions, auto and dontAsk are refused', async () => {
    const store = new SqliteStore(':memory:');
    setup({ store });
    for (const permissionMode of ['bypassPermissions', 'auto', 'dontAsk', 'DEFAULT']) {
      const r = await call('settings.set', { permissionMode });
      expect(r.error?.code).toBe('validation');
    }
    expect(store.getSettings().permissionMode).toBe('default');
    store.close();
  });

  it('settings.set skipPermissions:true is refused with reason unsafe_permissions and writes nothing, even with other fields', async () => {
    const store = new SqliteStore(':memory:');
    setup({ store });
    const r = await call('settings.set', { skipPermissions: true, locale: 'en' });
    expect(r).toMatchObject({ ok: false, error: { code: 'validation', reason: 'unsafe_permissions' } });
    expect(store.getSettings()).toMatchObject({ locale: 'uz', skipPermissions: false });
    store.close();
  });

  it('settings.set stores locale, permissionMode and notifications', async () => {
    const store = new SqliteStore(':memory:');
    setup({ store });
    expect((await call('settings.set', { locale: 'ru', permissionMode: 'plan', notifications: false })).ok).toBe(true);
    expect(store.getSettings()).toMatchObject({ locale: 'ru', permissionMode: 'plan', notifications: false });
    store.close();
  });

  it('settings.set {sounds} is stored', async () => {
    const store = new SqliteStore(':memory:');
    setup({ store });
    const r = await call('settings.set', { sounds: true });
    expect(r.ok).toBe(true);
    expect(store.getSettings().sounds).toBe(true);
    expect((await call('settings.set', { sounds: false })).ok).toBe(true);
    expect(store.getSettings().sounds).toBe(false);
    store.close();
  });

  it('settings.set {sounds:true} survives closing and reopening the store', async () => {
    const file = join(await mkdtemp(join(tmpdir(), 'agentlounge-sounds-')), 'store.db');
    const first = new SqliteStore(file);
    setup({ store: first });
    expect((await call('settings.set', { sounds: true })).ok).toBe(true);
    first.close();
    const reopened = new SqliteStore(file);
    expect(reopened.getSettings().sounds).toBe(true);
    reopened.close();
  });
});

describe('ipc: optional dependencies and error mapping', () => {
  it('store-backed commands without a store fail as internal, not as a crash', async () => {
    setup();
    for (const [cmd, input] of [
      ['projects.list', {}],
      ['settings.get', {}],
      ['settings.set', { locale: 'en' }],
    ] as [string, unknown][]) {
      expect(await call(cmd, input)).toEqual({
        ok: false,
        error: { code: 'internal', message: 'storage is not available' },
      });
    }
  });

  it('doctor.run, projects.pick and logs.open say clearly when their dependency is missing', async () => {
    setup();
    expect((await call('doctor.run', {})).error).toEqual({ code: 'internal', message: 'doctor is not available' });
    expect((await call('projects.pick', {})).error?.message).toBe('folder dialog is not available');
    expect((await call('logs.open', {})).error?.message).toBe('the log folder cannot be opened here');
  });

  it('doctor.run wraps the checks; logs.open awaits the opener', async () => {
    let opened = 0;
    setup({
      doctor: async () => [{ id: 'node_pty', ok: true, detail: 'x' }],
      openLogs: async () => {
        await Promise.resolve();
        opened++;
      },
    });
    expect(await call('doctor.run', {})).toEqual({
      ok: true,
      data: { checks: [{ id: 'node_pty', ok: true, detail: 'x' }] },
    });
    expect(await call('logs.open', {})).toEqual({ ok: true, data: {} });
    expect(opened).toBe(1);
  });

  it('projects.pick: cancel gives null, a picked file (not a folder) is refused, a folder comes back as its realpath', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agentlounge-pick-'));
    const file = join(dir, 'f.txt');
    await writeFile(file, 'x');
    let answer: string | null = null;
    setup({ pickFolder: async () => answer });
    expect(await call('projects.pick', {})).toEqual({ ok: true, data: null });
    answer = file;
    expect((await call('projects.pick', {})).ok).toBe(false);
    answer = dir;
    expect(await call('projects.pick', {})).toEqual({ ok: true, data: realpathSync(dir) });
  });

  it('an AgentError keeps code, reason and detail; reason/detail are left out when not set', async () => {
    setup();
    throwWith = new AgentError('not_found', 'no folder', 'folder_missing' as never, '/x/y');
    expect(await call('agent.kill', { id: ID })).toEqual({
      ok: false,
      error: { code: 'not_found', message: 'no folder', reason: 'folder_missing', detail: '/x/y' },
    });
    throwWith = new AgentError('conflict', 'busy');
    const r = await call('agent.kill', { id: ID });
    expect(r.error).toEqual({ code: 'conflict', message: 'busy' });
    expect(Object.keys(r.error!)).toEqual(['code', 'message']);
  });

  it('any other error becomes internal and is written to the log without the input', async () => {
    const lines: string[] = [];
    const log: Logger = {
      file: '',
      info: () => {},
      warn: () => {},
      error: (a, m) => lines.push(`${a}|${m}`),
    };
    setup({ log });
    throwWith = new TypeError('boom');
    expect(await call('terminal.input', { id: ID, data: 'SECRET-TYPED-TEXT' })).toEqual({
      ok: false,
      error: { code: 'internal', message: 'boom' },
    });
    throwWith = 'a string, not an Error';
    expect((await call('agent.kill', { id: ID })).error).toEqual({ code: 'internal', message: 'unknown error' });
    expect(lines).toEqual(['ipc|terminal.input failed: boom', 'ipc|agent.kill failed: unknown error']);
    expect(lines.join('\n')).not.toContain('SECRET-TYPED-TEXT');
  });

  it('AgentErrors are expected refusals and are not logged', async () => {
    const lines: string[] = [];
    setup({ log: { file: '', info: () => {}, warn: () => {}, error: (_a, m) => lines.push(m) } });
    throwWith = new AgentError('validation', 'nope');
    await call('agent.kill', { id: ID });
    expect(lines).toEqual([]);
  });

  it('void commands answer {} and pass the parsed input to the manager; chat.send defaults `to` to all', async () => {
    setup();
    expect(await call('agent.kill', { id: ID })).toEqual({ ok: true, data: {} });
    expect(await call('team.stop', {})).toEqual({ ok: true, data: {} });
    await call('chat.send', { text: 'hi', mode: 'chat' });
    expect(calls).toEqual([
      ['kill', [ID]],
      ['stopTeam', [false]],
      ['sendChat', ['hi', 'all', 'chat']],
    ]);
  });
});

describe('broadcast', () => {
  it('sends every event on the one agent event channel', () => {
    const sent: [string, AgentEvent][] = [];
    const send = broadcast({ send: (c, e) => sent.push([c, e]) });
    const e = { type: 'agents.snapshot', agents: [] } as unknown as AgentEvent;
    send(e);
    expect(sent).toEqual([[AGENT_EVENT_CHANNEL, e]]);
  });
});
