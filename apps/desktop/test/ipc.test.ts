import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { agentCommands } from '@agentlounge/shared';
import { isOwnFrame, registerAgentIpc } from '../src/main/agents/ipc.js';
import { AgentManager } from '../src/main/agents/manager.js';
import { fakeSpawner } from './fakes.js';

type Handler = (
  e: { senderFrame?: { url: string } | null },
  i: unknown,
) => Promise<{ ok: boolean; data?: unknown; error?: { code: string; message: string } }>;
const own: { senderFrame?: { url: string } | null } = { senderFrame: { url: 'file:///app/index.html' } };
let handlers: Map<string, Handler>;
let manager: AgentManager;
let project: string;
let sp: ReturnType<typeof fakeSpawner>;

beforeEach(async () => {
  handlers = new Map();
  sp = fakeSpawner();
  project = await mkdtemp(join(tmpdir(), 'agentlounge-proj-'));
  manager = new AgentManager({
    dataDir: await mkdtemp(join(tmpdir(), 'agentlounge-data-')),
    spawnPty: sp.spawn,
    emit: () => {},
  });
  await manager.start();
  registerAgentIpc(
    {
      handle: (c, l) => {
        handlers.set(c, l as Handler);
      },
    },
    manager,
  );
});
afterEach(async () => {
  await manager.dispose();
});
const call = (c: string, i: unknown, ev = own) => handlers.get(`agentlounge:${c}`)!(ev, i);

describe('agent ipc', () => {
  it('registers every contract command', () => {
    expect([...handlers.keys()]).toContain('agentlounge:agent.spawn');
    expect(handlers.size).toBe(Object.keys(agentCommands).length);
  });
  it('spawn -> input -> resize -> replay -> kill round trip', async () => {
    const r = await call('agent.spawn', { projectPath: project });
    expect(r.ok).toBe(true);
    const id = (r.data as { id: string }).id;
    sp.ptys[0]!.emitData('hi');
    expect(await call('terminal.input', { id, data: 'x' })).toEqual({ ok: true, data: {} });
    expect(await call('terminal.resize', { id, cols: 80, rows: 24 })).toEqual({ ok: true, data: {} });
    expect(await call('terminal.replay', { id })).toEqual({ ok: true, data: { data: 'hi', seq: expect.any(Number) } });
    expect((await call('agent.kill', { id })).ok).toBe(true);
  });
  it('validates input (unknown keys, bad size) before touching the manager', async () => {
    expect((await call('agent.spawn', { projectPath: project, evil: 1 })).error?.code).toBe('validation');
    expect(
      (await call('terminal.resize', { id: '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51', cols: 5000, rows: 2 })).error?.code,
    ).toBe('validation');
    expect(sp.ptys).toHaveLength(0);
  });
  it('maps manager errors and is explicit about unimplemented commands', async () => {
    expect((await call('agent.spawn', { projectPath: join(project, 'missing') })).error?.code).toBe('not_found');
    expect((await call('terminal.input', { id: '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51', data: 'x' })).error?.code).toBe(
      'not_found',
    );
    expect((await call('permission.answer', { requestId: 'nope', allow: true })).error?.code).toBe('not_found');
    expect(
      (await call('change.revert', { sessionId: '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51', force: false })).error?.code,
    ).toBe('internal'); // this test manager has no storage
  });
  it('refuses calls from a frame that is not ours', async () => {
    expect(
      (await call('agent.spawn', { projectPath: project }, { senderFrame: { url: 'https://evil.example/' } })).error
        ?.code,
    ).toBe('permission_denied');
    expect((await call('agent.spawn', { projectPath: project }, {})).error?.code).toBe('permission_denied');
    expect(sp.ptys).toHaveLength(0);
  });
  it('isOwnFrame', () => {
    expect(isOwnFrame('file:///x', undefined)).toBe(true);
    expect(isOwnFrame('http://localhost:5173/', 'http://localhost:5173')).toBe(true);
    expect(isOwnFrame('http://localhost:5173/', undefined)).toBe(false);
    expect(isOwnFrame('http://localhost:5173.evil.test/', 'http://localhost:5173')).toBe(false);
    expect(isOwnFrame('not a url', 'http://localhost:5173')).toBe(false);
    expect(isOwnFrame('http://localhost:5173.evil.test/', 'http://localhost:9')).toBe(false);
  });
});
