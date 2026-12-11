import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agentProviders, agentSession, type AgentEvent } from '@teamhouse/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AgentManager } from '../src/main/agents/manager.js';
import { PROVIDERS, providerOf } from '../src/main/agents/providers.js';
import { SqliteStore } from '../src/main/store.js';
import { fakeSpawner } from './fakes.js';

let dataDir: string;
let project: string;
let events: AgentEvent[];
let manager: AgentManager;
let sp: ReturnType<typeof fakeSpawner>;

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'teamhouse-data-'));
  project = await mkdtemp(join(tmpdir(), 'teamhouse-proj-'));
  events = [];
  sp = fakeSpawner();
  manager = new AgentManager({
    dataDir,
    spawnPty: sp.spawn,
    emit: (e) => events.push(e),
    env: { PATH: '/bin', HOME: '/h' },
    store: new SqliteStore(':memory:'),
  });
  await manager.start();
});
afterEach(async () => {
  await manager.dispose();
});

describe('worker providers', () => {
  it('every provider in the shared list has a spec', () => {
    for (const p of agentProviders) expect(PROVIDERS[p].bin.length).toBeGreaterThan(0);
  });

  it('a worker without a provider is Claude', () => {
    expect(providerOf(undefined)).toBe('claude');
    expect(providerOf('codex')).toBe('codex');
  });

  it('a codex worker runs the codex binary with no TeamHouse flags', async () => {
    const s = await manager.spawn({ projectPath: project, provider: 'codex' });
    expect(agentSession.parse(s).provider).toBe('codex');
    const pty = sp.ptys[sp.ptys.length - 1]!;
    expect(pty.file).toBe('codex');
    expect(pty.args).toEqual([]);
    expect(s.status).toBe('idle');
  });

  it('a claude worker still starts claude with its session flags', async () => {
    const s = await manager.spawn({ projectPath: project });
    const pty = sp.ptys[sp.ptys.length - 1]!;
    expect(pty.file).toBe('claude');
    expect(pty.args).toContain('--settings');
    expect(s.status).toBe('starting');
  });

  it('a non-Claude worker cannot be resumed from TeamHouse', async () => {
    const s = await manager.spawn({ projectPath: project, provider: 'gemini' });
    await manager.kill(s.id);
    await expect(manager.resume(s.id)).rejects.toThrow(/cannot be resumed/);
  });
});
