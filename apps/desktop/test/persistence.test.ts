import { mkdtemp, mkdir, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agentEvent, type AgentEvent } from '@agentlounge/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { registerAgentIpc } from '../src/main/agents/ipc.js';
import { AgentManager } from '../src/main/agents/manager.js';
import { SqliteStore } from '../src/main/store.js';
import { fakeSpawner } from './fakes.js';

const own = { senderFrame: { url: 'file:///app/index.html' } };
type Res = { ok: boolean; data?: unknown; error?: { code: string; message: string } };
const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const c of cleanups.splice(0).reverse()) await c();
});

/** One "app run": a manager over a shared database file, with a fake pty. Call it twice on one db to simulate a restart. */
async function appRun(
  dbFile: string,
  dataDir: string,
  opts: { transcript?: boolean; pick?: () => Promise<string | null> } = {},
) {
  const store = new SqliteStore(dbFile);
  const sp = fakeSpawner();
  const events: AgentEvent[] = [];
  const manager = new AgentManager({
    dataDir,
    spawnPty: sp.spawn,
    store,
    emit: (e) => events.push(e),
    env: { PATH: '/bin' },
    transcriptExists: async () => opts.transcript ?? true,
  });
  await manager.start();
  const handlers = new Map<string, (e: unknown, i: unknown) => Promise<Res>>();
  registerAgentIpc(
    {
      handle: (c, l) => {
        handlers.set(c, l as never);
      },
    },
    manager,
    { store, ...(opts.pick ? { pickFolder: opts.pick } : {}) },
  );
  const call = (c: string, i: unknown = {}): Promise<Res> => handlers.get(`agentlounge:${c}`)!(own, i);
  const close = async (): Promise<void> => {
    await manager.dispose();
    store.close();
  };
  return { store, sp, events, manager, call, close };
}
async function dirs() {
  const root = await mkdtemp(join(tmpdir(), 'agentlounge-p-'));
  const proj = join(root, 'proj');
  await mkdir(proj);
  return { root, proj, db: join(root, 'agentlounge.db'), data: join(root, 'sessions') };
}

describe('stage C: saved workers and snapshot', () => {
  it('workers alive when the app closes come back in the snapshot as exited, with the same id/name/role/folder', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    const w1 = await a.manager.spawn({ projectPath: d.proj, name: 'Ada', role: 'frontend', spriteKey: 'worker-3' });
    const w2 = await a.manager.spawn({ projectPath: d.proj });
    await a.close(); // = app quit: dispose() kills the ptys, which ends the sessions

    const b = await appRun(d.db, d.data);
    cleanups.push(b.close);
    const snap = b.manager.snapshot();
    expect(agentEvent.safeParse(snap).success).toBe(true);
    if (snap.type !== 'agents.snapshot') throw new Error('not a snapshot');
    expect(snap.payload.agents.map((x) => [x.id, x.name, x.role, x.status, x.spriteKey])).toEqual([
      [w1.id, 'Ada', 'frontend', 'exited', 'worker-3'],
      [w2.id, 'Agent 2', 'worker', 'exited', 'worker-2'],
    ]);
    expect(snap.payload.agents[0]!.projectPath).toBe(w1.projectPath);
    expect(((await b.call('agents.list')).data as unknown[]).length).toBe(2);
  });

  it('a worker that ended or was killed while the app ran does not come back; quitting does not delete anyone', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    const keep = await a.manager.spawn({ projectPath: d.proj });
    const killed = await a.manager.spawn({ projectPath: d.proj });
    const closed = await a.manager.spawn({ projectPath: d.proj });
    a.manager.kill(killed.id);
    a.sp.ptys[2]!.close(0); // terminal closed by itself
    await new Promise((r) => setTimeout(r, 20));
    expect(a.manager.list().map((x) => x.id)).toEqual([keep.id]);
    await a.close();
    const b = await appRun(d.db, d.data);
    cleanups.push(b.close);
    expect(b.manager.list().map((x) => x.id)).toEqual([keep.id]);
    expect(closed.id).not.toBe(keep.id);
  });

  it('survives a crash: rows are written at spawn, not at quit', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    const w = await a.manager.spawn({ projectPath: d.proj });
    // no dispose(): the process "dies"
    const b = await appRun(d.db, d.data);
    cleanups.push(b.close, async () => {
      await a.close();
    });
    expect(b.manager.list().map((x) => [x.id, x.status])).toEqual([[w.id, 'exited']]);
  });

  it('new default names continue after saved ones and a live worker keeps its hook status in the snapshot', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    await a.manager.spawn({ projectPath: d.proj });
    await a.close();
    const b = await appRun(d.db, d.data);
    cleanups.push(b.close);
    const w = await b.manager.spawn({ projectPath: d.proj });
    expect(w.name).toBe('Agent 2');
    expect(b.manager.list().find((x) => x.id === w.id)?.status).toBe('starting');
  });

  it('removing a saved (not running) worker emits agent.removed and it is gone for good', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    const w = await a.manager.spawn({ projectPath: d.proj });
    await a.close();
    const b = await appRun(d.db, d.data);
    cleanups.push(b.close);
    expect((await b.call('agent.kill', { id: w.id })).ok).toBe(true);
    expect(b.events.at(-1)).toMatchObject({ type: 'agent.removed', payload: { id: w.id, reason: 'killed' } });
    expect(b.manager.list()).toEqual([]);
    expect((await b.call('agent.kill', { id: w.id })).error?.code).toBe('not_found');
  });
});

describe('stage C: agent.resume', () => {
  it('runs claude --resume <same id> in the saved folder with fresh hooks, no --session-id and no permission flags', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    const w = await a.manager.spawn({ projectPath: d.proj, role: 'backend', name: 'Bo' });
    await a.close();
    const b = await appRun(d.db, d.data);
    cleanups.push(b.close);
    const r = await b.call('agent.resume', { sessionId: w.id });
    expect(r.ok).toBe(true);
    expect((r.data as { id: string; status: string; name: string }).id).toBe(w.id);
    const p = b.sp.ptys[0]!;
    expect(p.args.slice(0, 2)).toEqual(['--resume', w.id]);
    expect(p.args).not.toContain('--session-id');
    expect(p.args).toContain('--settings');
    expect(p.args[p.args.indexOf('--append-system-prompt') + 1]).toContain('backend');
    expect(p.args.join(' ')).not.toMatch(/dangerously|skip-permissions|bypass/i);
    expect(p.opts.cwd).toBe(w.projectPath);
    expect(b.events.map((e) => e.type)).toEqual(['agent.added']);
    expect(b.manager.list()).toHaveLength(1);
    expect(b.manager.list()[0]).toMatchObject({ id: w.id, name: 'Bo', status: 'starting' });
    // a second resume of a running worker is a conflict
    expect((await b.call('agent.resume', { sessionId: w.id })).error?.code).toBe('conflict');
    // and it is saved again, so another restart still lists it
    await b.close();
    cleanups.pop();
    const c = await appRun(d.db, d.data);
    cleanups.push(c.close);
    expect(c.manager.list().map((x) => x.id)).toEqual([w.id]);
  });

  it('unknown id, missing folder and missing Claude conversation give clear errors and leave no session dir', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    const w = await a.manager.spawn({ projectPath: d.proj });
    await a.close();
    const none = await appRun(d.db, d.data, { transcript: false });
    cleanups.push(none.close);
    expect((await none.call('agent.resume', { sessionId: w.id })).error).toMatchObject({
      code: 'not_found',
      message: expect.stringContaining('no conversation'),
    });
    expect((await none.call('agent.resume', { sessionId: '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51' })).error?.code).toBe(
      'not_found',
    );
    expect(none.sp.ptys).toHaveLength(0);
    expect(none.manager.list().map((x) => x.status)).toEqual(['exited']);
  });

  it('missing project folder is a not_found error that does not leak the full path', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    const w = await a.manager.spawn({ projectPath: d.proj });
    await a.close();
    await (await import('node:fs/promises')).rm(d.proj, { recursive: true });
    const b = await appRun(d.db, d.data);
    cleanups.push(b.close);
    const r = await b.call('agent.resume', { sessionId: w.id });
    expect(r.error?.code).toBe('not_found');
    expect(r.error?.message).toBe('project folder not found: proj');
  });
});

describe('stage C: replay seq', () => {
  it('replay returns the seq of the last terminal.data it contains', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    cleanups.push(a.close);
    const w = await a.manager.spawn({ projectPath: d.proj });
    expect(a.manager.replay(w.id)).toEqual({ data: '', seq: 0 });
    a.sp.ptys[0]!.emitData('one');
    a.sp.ptys[0]!.emitData('two');
    const last = a.events.filter((e) => e.type === 'terminal.data').at(-1)!;
    expect(a.manager.replay(w.id)).toEqual({ data: 'onetwo', seq: last.seq });
    a.sp.ptys[0]!.emitData('three');
    const later = a.events.filter((e) => e.type === 'terminal.data').at(-1)!;
    expect(later.seq).toBeGreaterThan(last.seq); // so queued events with seq <= replay.seq are exactly the ones already inside `data`
  });
});

describe('projects and settings', () => {
  it('projects.add stores the realpath of an existing folder, list is newest-used first, spawn also records the project', async () => {
    const d = await dirs();
    const link = join(d.root, 'link');
    await symlink(d.proj, link);
    const other = join(d.root, 'other');
    await mkdir(other);
    const a = await appRun(d.db, d.data);
    cleanups.push(a.close);
    expect((await a.call('projects.add', { path: link })).ok).toBe(true);
    expect((await a.call('projects.add', { path: other })).ok).toBe(true);
    let list = (await a.call('projects.list')).data as { path: string; name: string; lastUsedAt?: string }[];
    expect(list.map((p) => [p.path, p.name])).toEqual([
      [other, 'other'],
      [d.proj, 'proj'],
    ]);
    await new Promise((r) => setTimeout(r, 5));
    await a.manager.spawn({ projectPath: d.proj });
    list = (await a.call('projects.list')).data as typeof list;
    expect(list.map((p) => p.name)).toEqual(['proj', 'other']);
    expect(list[0]!.lastUsedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
  });
  it('projects.add refuses missing paths and files, and the list is empty at first', async () => {
    const d = await dirs();
    const file = join(d.root, 'f.txt');
    await writeFile(file, 'x');
    const a = await appRun(d.db, d.data);
    cleanups.push(a.close);
    expect((await a.call('projects.list')).data).toEqual([]);
    expect((await a.call('projects.add', { path: join(d.root, 'nope') })).error?.code).toBe('not_found');
    expect((await a.call('projects.add', { path: file })).error?.code).toBe('not_found');
    expect((await a.call('projects.list')).data).toEqual([]);
  });
  it('projects survive a restart', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    await a.call('projects.add', { path: d.proj });
    await a.close();
    const b = await appRun(d.db, d.data);
    cleanups.push(b.close);
    expect(((await b.call('projects.list')).data as { path: string }[]).map((p) => p.path)).toEqual([d.proj]);
  });
  it('settings: defaults, partial set, persistence; skipPermissions can never be turned on', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    expect((await a.call('settings.get')).data).toEqual({
      locale: 'uz',
      skipPermissions: false,
      permissionMode: 'default',
      notifications: true,
      sounds: false,
    });
    expect((await a.call('settings.set', { locale: 'ru' })).ok).toBe(true);
    expect((await a.call('settings.set', {})).ok).toBe(true);
    expect((await a.call('settings.get')).data).toEqual({
      locale: 'ru',
      skipPermissions: false,
      permissionMode: 'default',
      notifications: true,
      sounds: false,
    });
    const bad = await a.call('settings.set', { skipPermissions: true });
    expect(bad.ok).toBe(false);
    expect(bad.error?.code).toBe('validation');
    expect((await a.call('settings.set', { locale: 'xx' })).error?.code).toBe('validation');
    expect((await a.call('settings.get')).data).toEqual({
      locale: 'ru',
      skipPermissions: false,
      permissionMode: 'default',
      notifications: true,
      sounds: false,
    });
    await a.close();
    const b = await appRun(d.db, d.data);
    cleanups.push(b.close);
    expect((await b.call('settings.get')).data).toEqual({
      locale: 'ru',
      skipPermissions: false,
      permissionMode: 'default',
      notifications: true,
      sounds: false,
    });
  });
  it('even if the database says skipPermissions=true, spawn and resume argv never carry a prompt-skipping flag', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    a.store.setSettings({ skipPermissions: true });
    const w = await a.manager.spawn({ projectPath: d.proj });
    await a.close();
    const b = await appRun(d.db, d.data);
    cleanups.push(b.close);
    await b.manager.resume(w.id);
    for (const p of [...a.sp.ptys, ...b.sp.ptys]) {
      expect(p.args.join(' ')).not.toMatch(/dangerously|skip-permissions|bypass/i);
      // The one permission flag there is: the mode in which Claude asks (T1).
      expect(p.args.filter((x) => x === '--permission-mode')).toHaveLength(1);
      expect(p.args[p.args.indexOf('--permission-mode') + 1]).toBe('default');
    }
  });
});

describe('projects.pick', () => {
  it('returns the realpath of the chosen folder, null on cancel, and does not add the project', async () => {
    const d = await dirs();
    const link = join(d.root, 'link');
    await symlink(d.proj, link);
    let answer: string | null = link;
    const a = await appRun(d.db, d.data, { pick: async () => answer });
    cleanups.push(a.close);
    expect(await a.call('projects.pick')).toEqual({ ok: true, data: d.proj });
    answer = null;
    expect(await a.call('projects.pick')).toEqual({ ok: true, data: null });
    answer = join(d.root, 'gone');
    expect((await a.call('projects.pick')).error?.code).toBe('not_found');
    expect((await a.call('projects.list')).data).toEqual([]);
  });
  it('without a dialog function it fails cleanly', async () => {
    const d = await dirs();
    const a = await appRun(d.db, d.data);
    cleanups.push(a.close);
    expect((await a.call('projects.pick')).error?.code).toBe('internal');
  });
});

describe('store (node:sqlite under Node)', () => {
  it('opens in memory, creates tables and round-trips a session', () => {
    const s = new SqliteStore(':memory:');
    s.saveSession({
      id: '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51',
      name: 'n',
      role: 'r',
      projectPath: '/p',
      spriteKey: 'worker-1',
      status: 'idle',
      isCoordinator: false,
      startedAt: '2026-12-03T10:00:00.000Z',
    });
    expect(s.getSession('3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51')).toMatchObject({
      name: 'n',
      active: true,
      projectPath: '/p',
    });
    s.deactivate('3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51', 'killed');
    expect(s.activeSessions()).toEqual([]);
    expect(s.getSession('3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51')).toMatchObject({ active: false, endReason: 'killed' });
    s.close();
  });
});
