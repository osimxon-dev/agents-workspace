// Runtime "next" round: A1 result is required, A2 a worker dying behind its task, A3/B5 permissions center, B6 changes + revert,
// B7 usage, B8 doctor text. Fake terminals; the real MCP script and the real hook/team HTTP servers.
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agentEvent, type AgentEvent } from '@agentlounge/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { runDoctor, type DoctorDeps } from '../src/main/doctor.js';
import type { FakePty } from './fakes.js';
import { idle, runCleanups, setup, wait } from './harness.js';

afterEach(runCleanups);
type T = Awaited<ReturnType<typeof setup>>;
const of = <K extends AgentEvent['type']>(t: T, type: K): Extract<AgentEvent, { type: K }>[] =>
  t.events.filter((e): e is Extract<AgentEvent, { type: K }> => e.type === type);

/** Coordinator + two workers, plan a (Wes), b (Wen), c (Cora, after a and b), approved. */
async function approvedTeam(extra?: Parameters<typeof setup>[1]) {
  const t = await setup(undefined, extra);
  const cora = await t.manager.spawn({ projectPath: t.proj, name: 'Cora', role: 'coordinator' });
  const wes = await t.manager.spawn({ projectPath: t.proj, name: 'Wes', role: 'frontend' });
  const wen = await t.manager.spawn({ projectPath: t.proj, name: 'Wen', role: 'tests' });
  const [pc, pw, pn] = t.sp.ptys as [FakePty, FakePty, FakePty];
  for (const [p, a] of [
    [pc, cora],
    [pw, wes],
    [pn, wen],
  ] as const)
    await idle(t, p, a.id);
  await t.call('chat.send', { text: 'Build it', mode: 'command' });
  const cm = await t.mcp(pc);
  const wm = await t.mcp(pw);
  const nm = await t.mcp(pn);
  await cm.tool('team_task_create', {
    tasks: [
      { key: 'a', title: 'Task A', brief: 'do a', acceptance: 'a done', assignee: 'Wes' },
      { key: 'b', title: 'Task B', brief: 'do b', acceptance: 'b done', assignee: 'Wen' },
      { key: 'c', title: 'Summary', brief: 'sum', acceptance: 'c done', dependsOn: ['a', 'b'], assignee: 'Cora' },
    ],
  });
  const plan = of(t, 'plan.updated').at(-1)!.payload;
  await t.call('plan.approve', { planId: plan.id });
  return { t, cora, wes, wen, pc, pw, pn, cm, wm, nm };
}
const tasks = (t: T): Record<string, { status: string; assigneeId?: string; result?: string }> =>
  Object.fromEntries(
    of(t, 'plan.updated')
      .at(-1)!
      .payload.tasks.map((x) => [x.key, x]),
  );

describe('A1: the result is stored by the server and is required', () => {
  it('team_task_done without a result (empty, spaces, or missing) is refused and the task stays running', async () => {
    const { t, wm } = await approvedTeam();
    expect((await wm.tool('team_task_claim')).isError).toBe(false);
    for (const args of [
      { id: 'a', result: '' },
      { id: 'a', result: '   \n' },
      { id: 'a' },
      { id: 'a', status: 'failed', result: '' },
    ]) {
      const r = await wm.tool('team_task_done', args);
      expect(r.isError).toBe(true);
      expect(r.text).toMatch(/needs a result/);
    }
    expect(tasks(t)['a']!.status).toBe('running');
    expect(tasks(t)['a']!.result).toBeUndefined();
    expect((await wm.tool('team_task_done', { id: 'a', result: 'Built the page, 3 files.' })).isError).toBe(false);
    expect(tasks(t)['a']).toMatchObject({ status: 'done', result: 'Built the page, 3 files.' });
  });
  it('the tool schema marks result as required with at least one character', async () => {
    const { wm } = await approvedTeam();
    const done = (await wm.rpc('tools/list')).result.tools.find((x: { name: string }) => x.name === 'team_task_done');
    expect(done.inputSchema.required).toContain('result');
    expect(done.inputSchema.properties.result.minLength).toBe(1);
  });
});

describe('A2: a worker that dies behind its task', () => {
  it('first death: the running task goes to another worker once; second death: failed, dependents cancelled, user told in chat', async () => {
    const { t, wes, wen, pw, wm, nm } = await approvedTeam();
    await wm.tool('team_task_claim'); // Wes runs a
    await nm.tool('team_task_claim'); // Wen runs b
    expect(tasks(t)['a']).toMatchObject({ status: 'running', assigneeId: wes.id });

    pw.close(137); // Wes's process is killed
    await wait(100);
    expect(tasks(t)['a']).toMatchObject({ status: 'claimed', assigneeId: wen.id }); // handed over, not "running" any more
    const say = of(t, 'chat.message')
      .map((e) => e.payload)
      .filter((m) => m.from === 'system');
    expect(say.at(-1)!.text).toMatch(/Wes ended while running task "a".*given to Wen/);
    expect(of(t, 'chat.message').every((e) => agentEvent.safeParse(e).success)).toBe(true);

    // Wen finishes b, takes a, and dies too: the second loss fails it for good
    expect((await nm.tool('team_task_done', { id: 'b', result: 'b ok' })).isError).toBe(false);
    expect((await nm.tool('team_task_claim', { id: 'a' })).isError).toBe(false);
    t.sp.ptys[2]!.close(137);
    await wait(100);
    expect(tasks(t)['a']!.status).toBe('failed');
    expect(tasks(t)['a']!.result).toMatch(/second time/);
    expect(tasks(t)['c']!.status).toBe('cancelled');
    expect(of(t, 'plan.updated').at(-1)!.payload.status).toBe('done');
    expect(
      of(t, 'chat.message')
        .map((e) => e.payload)
        .filter((m) => m.from === 'system')
        .at(-1)!.text,
    ).toMatch(/Task "a" failed/);
    expect(wen.id).toBeTruthy();
  });
  it('nobody else is running: the task fails at once', async () => {
    const t = await setup();
    const cora = await t.manager.spawn({ projectPath: t.proj, name: 'Cora', role: 'coordinator' });
    const wes = await t.manager.spawn({ projectPath: t.proj, name: 'Wes', role: 'frontend' });
    const [pc, pw] = t.sp.ptys as [FakePty, FakePty];
    await idle(t, pc, cora.id);
    await idle(t, pw, wes.id);
    await t.call('chat.send', { text: 'go', mode: 'command' });
    const cm = await t.mcp(pc);
    const wm = await t.mcp(pw);
    await cm.tool('team_task_create', {
      tasks: [{ key: 'a', title: 'A', brief: 'x', acceptance: 'y', assignee: 'Wes' }],
    });
    await t.call('plan.approve', { planId: of(t, 'plan.updated').at(-1)!.payload.id });
    await wm.tool('team_task_claim');
    pc.close(0);
    await wait(50); // the coordinator leaves first
    pw.close(137);
    await wait(100);
    expect(tasks(t)['a']!.status).toBe('failed');
  });
  it('closing the whole app is not a worker death: the task is left alone', async () => {
    const { t, wm } = await approvedTeam();
    await wm.tool('team_task_claim');
    await t.manager.dispose();
    expect(tasks(t)['a']!.status).toBe('running');
  });
});

describe('A3 / B5: permissions center', () => {
  async function one(extra?: Parameters<typeof setup>[1]) {
    const t = await setup(undefined, extra);
    const w = await t.manager.spawn({ projectPath: t.proj, name: 'Wes' });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    return { t, w, pty };
  }
  it("allow: the hook is held, the status changes, the answer goes back in Claude's own format", async () => {
    const { t, w, pty } = await one();
    const held = t.hook(pty, w.id, 'PermissionRequest', { tool_name: 'Write', tool_input: { file_path: '/p/q1.txt' } });
    await wait(50);
    expect(t.manager.list()[0]!.status).toBe('waiting_permission');
    const ask = of(t, 'permission.requested').at(-1)!;
    expect(agentEvent.safeParse(ask).success).toBe(true);
    expect(ask.payload).toMatchObject({
      sessionId: w.id,
      tool: 'Write',
      summary: 'Write: /p/q1.txt',
      answerable: true,
    });
    expect((await t.call('permission.answer', { requestId: ask.payload.requestId, allow: true })).ok).toBe(true);
    expect(await held).toEqual({
      hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'allow' } },
    });
    expect(of(t, 'permission.resolved').at(-1)!.payload).toEqual({
      requestId: ask.payload.requestId,
      allowed: true,
      by: 'user',
    });
    expect((await t.call('permission.answer', { requestId: ask.payload.requestId, allow: true })).error?.code).toBe(
      'not_found',
    ); // only once
  });
  it('deny: a message goes to Claude', async () => {
    const { t, w, pty } = await one();
    const held = t.hook(pty, w.id, 'PermissionRequest', { tool_name: 'Bash', tool_input: { command: 'rm -rf x' } });
    await wait(50);
    await t.call('permission.answer', {
      requestId: of(t, 'permission.requested').at(-1)!.payload.requestId,
      allow: false,
    });
    expect(await held).toMatchObject({
      hookSpecificOutput: { decision: { behavior: 'deny', message: expect.stringContaining('Denied') } },
    });
    expect(of(t, 'permission.resolved').at(-1)!.payload).toMatchObject({ allowed: false, by: 'user' });
  });
  it('timeout: no decision is sent (Claude asks in its terminal), and the chat says so in plain words', async () => {
    const { t, w, pty } = await one({ permissionWaitMs: 120 });
    const held = await t.hook(pty, w.id, 'PermissionRequest', { tool_name: 'Bash', tool_input: { command: 'ls' } });
    expect(held).toEqual({});
    expect(of(t, 'permission.resolved').at(-1)!.payload).toMatchObject({ allowed: false, by: 'timeout' });
    const last = of(t, 'chat.message').at(-1)!.payload;
    expect(last.from).toBe('system');
    expect(last.text).toMatch(/nobody answered in time.*answer it there/);
  });
  it('answered in the terminal: the open request closes with by "terminal"; Stop denies an open one', async () => {
    const { t, w, pty } = await one();
    const held = t.hook(pty, w.id, 'PermissionRequest', { tool_name: 'Edit' });
    await wait(50);
    expect(t.manager.pendingPermissionEvents()).toHaveLength(1); // a reloaded page gets this again
    await t.hook(pty, w.id, 'PostToolUse', { tool_name: 'Edit' });
    expect(await held).toEqual({});
    expect(of(t, 'permission.resolved').at(-1)!.payload).toMatchObject({ allowed: true, by: 'terminal' });
    expect(t.manager.pendingPermissionEvents()).toHaveLength(0);
    await t.call('chat.send', { text: 'x', mode: 'chat' });
    const held2 = t.hook(pty, w.id, 'PermissionRequest', { tool_name: 'Bash' });
    await wait(50);
    await t.call('team.stop', {});
    expect(await held2).toMatchObject({ hookSpecificOutput: { decision: { behavior: 'deny' } } });
  });
  it('a worker that ends with a request open releases it', async () => {
    const { t, w, pty } = await one();
    const held = t.hook(pty, w.id, 'PermissionRequest', { tool_name: 'Bash' });
    await wait(50);
    pty.close(137);
    expect(await held).toEqual({});
    expect(t.manager.pendingPermissionEvents()).toHaveLength(0);
  });
  it('the settings file gives PermissionRequest a long timeout (server wait < curl -m < hook timeout) and the others a short one', async () => {
    const { pty } = await one();
    const s = JSON.parse(await readFile(pty.args[pty.args.indexOf('--settings') + 1]!, 'utf8')) as {
      hooks: Record<string, { hooks: { timeout: number; command: string }[] }[]>;
    };
    const p = s.hooks['PermissionRequest']![0]!.hooks[0]!;
    const m = Number(/curl -s -m (\d+)/.exec(p.command)![1]);
    expect(240).toBeLessThan(m);
    expect(m).toBeLessThan(p.timeout);
    expect(s.hooks['PreToolUse']![0]!.hooks[0]!.timeout).toBe(10);
  });
});

describe('B6: changes and revert', () => {
  const git = (cwd: string): void => {
    execFileSync('git', ['init', '-q'], { cwd });
  };
  async function worker(opts: { git: boolean }) {
    const t = await setup(undefined, { gitCheck: async () => opts.git });
    if (opts.git) git(t.proj);
    const w = await t.manager.spawn({ projectPath: t.proj, name: 'Wes' });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    /** What Claude does: PreToolUse, the tool writes, PostToolUse. */
    const edit = async (tool: string, file: string, content: string): Promise<void> => {
      await t.hook(pty, w.id, 'PreToolUse', { tool_name: tool, tool_input: { file_path: file } });
      await mkdir(join(file, '..'), { recursive: true });
      await writeFile(file, content);
      await t.hook(pty, w.id, 'PostToolUse', { tool_name: tool, tool_input: { file_path: file } });
    };
    return { t, w, pty, edit };
  }
  it("lists a created and an edited file with diffs, and reverts both; the user's later edit is protected until force", async () => {
    const { t, w, edit } = await worker({ git: true });
    const old = join(t.proj, 'old.txt');
    const fresh = join(t.proj, 'src', 'new.txt');
    await writeFile(old, 'hello\n');
    await edit('Edit', old, 'hello world\n');
    await edit('Write', fresh, 'brand new\n');
    await edit('Edit', old, 'hello world!\n'); // second edit of the same file keeps the first "before"
    expect(of(t, 'file.changed').map((e) => [e.payload.kind, e.payload.path.endsWith('old.txt')])).toEqual([
      ['edit', true],
      ['create', false],
      ['edit', true],
    ]);
    const list = (await t.call('change.list', { sessionId: w.id })).data as {
      git: boolean;
      changes: { path: string; kind: string; diff: string; revertible: boolean; conflict: boolean }[];
    };
    expect(list.git).toBe(true);
    const byName = Object.fromEntries(list.changes.map((c) => [c.path.split('/').pop(), c]));
    expect(byName['old.txt']).toMatchObject({ kind: 'edit', revertible: true, conflict: false });
    expect(byName['old.txt']!.diff).toContain('-hello');
    expect(byName['old.txt']!.diff).toContain('+hello world!');
    expect(byName['new.txt']).toMatchObject({ kind: 'create', revertible: true });
    expect(byName['new.txt']!.diff).toContain('+brand new');

    await writeFile(old, 'hello world! and the USER typed this\n'); // the user edits after the worker
    const listed = (await t.call('change.list', {})).data as { changes: { path: string; conflict: boolean }[] };
    expect(listed.changes.find((c) => c.path.endsWith('old.txt'))!.conflict).toBe(true);

    const first = await t.call('change.revert', { sessionId: w.id, force: false });
    expect(first.data).toEqual({ conflicts: [expect.stringContaining('old.txt')] });
    expect(await readFile(old, 'utf8')).toContain('USER typed this'); // untouched
    await expect(readFile(fresh, 'utf8')).rejects.toThrow(); // the created file is gone
    const forced = await t.call('change.revert', { sessionId: w.id, force: true });
    expect(forced.data).toEqual({ conflicts: [] });
    expect(await readFile(old, 'utf8')).toBe('hello\n');
    expect(((await t.call('change.list', { sessionId: w.id })).data as { changes: unknown[] }).changes).toEqual([]);
  });
  it('revert by paths only touches those files; paths outside the project and a Bash command that changes nothing are not tracked', async () => {
    const { t, w, pty, edit } = await worker({ git: true });
    const a = join(t.proj, 'a.txt');
    const b = join(t.proj, 'b.txt');
    await edit('Write', a, 'a');
    await edit('Write', b, 'b');
    const outside = await mkdtemp(join(tmpdir(), 'agentlounge-out-'));
    await edit('Write', join(outside, 'x.txt'), 'x');
    await t.hook(pty, w.id, 'PreToolUse', { tool_name: 'Bash', tool_input: { command: 'echo hi > c.txt' } });
    await t.hook(pty, w.id, 'PostToolUse', { tool_name: 'Bash', tool_input: { command: 'echo hi > c.txt' } });
    const list = (await t.call('change.list', {})).data as { changes: { path: string }[] };
    expect(list.changes.map((c) => c.path.split('/').pop()).sort()).toEqual(['a.txt', 'b.txt']);
    await t.call('change.revert', { sessionId: w.id, paths: [a], force: false });
    await expect(readFile(a, 'utf8')).rejects.toThrow();
    expect(await readFile(b, 'utf8')).toBe('b');
  });
  it('two workers on one file: conflict.detected, and reverting the first is a conflict', async () => {
    const t = await setup(undefined, { gitCheck: async () => true });
    git(t.proj);
    const w1 = await t.manager.spawn({ projectPath: t.proj, name: 'A' });
    const w2 = await t.manager.spawn({ projectPath: t.proj, name: 'B' });
    const [p1, p2] = t.sp.ptys as [FakePty, FakePty];
    await idle(t, p1, w1.id);
    await idle(t, p2, w2.id);
    const f = join(t.proj, 'shared.txt');
    await writeFile(f, '0');
    for (const [p, w, c] of [
      [p1, w1, '1'],
      [p2, w2, '2'],
    ] as const) {
      await t.hook(p, w.id, 'PreToolUse', { tool_name: 'Write', tool_input: { file_path: f } });
      await writeFile(f, c);
      await t.hook(p, w.id, 'PostToolUse', { tool_name: 'Write', tool_input: { file_path: f } });
    }
    expect(of(t, 'conflict.detected').at(-1)!.payload.sessionIds.sort()).toEqual([w1.id, w2.id].sort());
    expect((await t.call('change.revert', { sessionId: w1.id, force: false })).data).toEqual({ conflicts: [f] });
  });
  it('not a git repository: the list works with a warning, revert is refused', async () => {
    const { t, w, edit } = await worker({ git: false });
    await edit('Write', join(t.proj, 'a.txt'), 'a');
    const list = (await t.call('change.list', {})).data as {
      git: boolean;
      warning?: string;
      changes: { revertible: boolean; note?: string }[];
    };
    expect(list.git).toBe(false);
    expect(list.warning).toMatch(/git init/);
    expect(list.changes[0]).toMatchObject({ revertible: false });
    const r = await t.call('change.revert', { sessionId: w.id, force: true });
    expect(r.error).toMatchObject({ code: 'validation', message: expect.stringMatching(/not in a git repository/) });
    expect(await readFile(join(t.proj, 'a.txt'), 'utf8')).toBe('a');
  });
});

describe('B7: usage (from the status line feed)', () => {
  it('reports context left, tokens and the tighter rate limit; missing limits stay unknown', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    await t.hook(pty, w.id, 'StatusLine', {
      context_window: { used_percentage: 30, total_input_tokens: 1200, total_output_tokens: 80 },
    });
    expect(of(t, 'usage.updated').at(-1)!.payload).toEqual({ sessionId: w.id, inputTokens: 1200, outputTokens: 80 }); // no limit info: no limitLeftPct
    expect(of(t, 'agent.updated').at(-1)!.payload.patch).toEqual({ contextLeftPct: 70 });
    const full = {
      context_window: { used_percentage: 31, total_input_tokens: 1300, total_output_tokens: 90 },
      rate_limits: { five_hour: { used_percentage: 23.5 }, seven_day: { used_percentage: 41 } },
    };
    await t.hook(pty, w.id, 'StatusLine', full);
    const u = of(t, 'usage.updated').at(-1)!;
    expect(agentEvent.safeParse(u).success).toBe(true);
    expect(u.payload.limitLeftPct).toBe(59); // 100 - 41
    const count = of(t, 'usage.updated').length;
    await t.hook(pty, w.id, 'StatusLine', full);
    expect(of(t, 'usage.updated')).toHaveLength(count); // same numbers: no new event
    await t.hook(pty, w.id, 'StatusLine', { nonsense: true });
    expect(of(t, 'usage.updated')).toHaveLength(count);
  });
  it('the settings file wires the status line to the local receiver and prints nothing', async () => {
    const t = await setup();
    await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    const s = JSON.parse(await readFile(pty.args[pty.args.indexOf('--settings') + 1]!, 'utf8')) as {
      statusLine: { type: string; command: string };
    };
    expect(s.statusLine.type).toBe('command');
    expect(s.statusLine.command).toMatch(/127\.0\.0\.1:\d+\/[0-9a-f-]+\/StatusLine .*>\/dev\/null/);
  });
});

describe('B8: doctor global_hooks text', () => {
  const deps = (settings: string | null): DoctorDeps => ({
    exec: async () => ({ ok: true, stdout: '{"loggedIn":true}' }),
    hookProbe: async () => true,
    ptyProbe: async () => true,
    readGlobalSettings: async () => settings,
  });
  it('explains what is affected and what to do, without telling the user to delete anything', async () => {
    const checks = await runDoctor(deps(JSON.stringify({ hooks: { PreToolUse: [], Stop: [] } })));
    const c = checks.find((x) => x.id === 'global_hooks')!;
    expect(c.ok).toBe(false);
    expect(c.detail).toContain('2 event type');
    expect(c.detail).toMatch(/slower/);
    expect(c.detail).toMatch(/blocks or delays/);
    expect(c.detail).toMatch(/never changes or removes/);
    expect(c.detail).toMatch(/What you can do/);
    expect(c.detail).not.toMatch(/delete|remove your|uninstall/i);
    expect(c.detail).not.toContain('PreToolUse'); // only the count is read
  });
});
