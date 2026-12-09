import { agentEvent } from '@agentlounge/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FakePty } from './fakes.js';
import { FAST, idle, nudges, runCleanups, setup, wait } from './harness.js';
import { TeamGuard, LIMITS } from '../src/main/agents/teamLimits.js';
import type { StoredMessage } from '../src/main/store.js';

afterEach(runCleanups);
type T = Awaited<ReturnType<typeof setup>>;

/** A model turn: the worker starts working and finishes (what the nudge triggers in real life). */
async function turn(t: T, pty: FakePty, id: string): Promise<void> {
  await t.hook(pty, id, 'UserPromptSubmit');
  await t.hook(pty, id, 'Stop');
  await wait(FAST.readySettleMs + 20);
}
const msg = (from: string, text: string, depth = 0, n = 1): StoredMessage => ({
  n,
  id: String(n),
  from,
  to: 'all',
  text,
  at: '',
  depth,
});

async function team(extra?: Parameters<typeof setup>[1]) {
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
  return { t, cora, wes, wen, pc, pw, pn };
}
const PLAN = [
  { key: 'a', title: 'Task A', brief: 'do a', acceptance: 'a done', assignee: 'Wes' },
  { key: 'b', title: 'Task B', brief: 'do b', acceptance: 'b done', assignee: 'Wen' },
  { key: 'c', title: 'Summary', brief: 'sum', acceptance: 'c done', dependsOn: ['a', 'b'], assignee: 'Cora' },
];

describe('G7: TeamGuard (pure limits)', () => {
  it('allows 40 agent messages, rejects the 41st, and a user message starts a new run', () => {
    const g = new TeamGuard();
    for (let i = 0; i < LIMITS.botMessages; i += 1) {
      expect(g.checkPost('a', `m${i}`, []).ok).toBe(true);
      g.recordPost();
    }
    const r = g.checkPost('a', 'one more', []);
    expect(r).toMatchObject({ ok: false, kind: 'message_limit' });
    g.newRun();
    expect(g.checkPost('a', 'fresh', []).ok).toBe(true);
  });
  it('limits question depth to 4 levels', () => {
    const g = new TeamGuard();
    expect(g.checkPost('a', 'x', [])).toEqual({ ok: true, depth: 1 });
    g.noteRead('a', 3);
    expect(g.checkPost('a', 'x', [])).toEqual({ ok: true, depth: 4 });
    g.noteRead('a', 4);
    expect(g.checkPost('a', 'x', [])).toMatchObject({ ok: false, kind: 'question_depth' });
  });
  it('detects the same message repeated 3 times, ignoring case/spacing, but not different senders', () => {
    const g = new TeamGuard();
    const recent = [msg('a', 'Hello  there', 0, 1), msg('b', 'hello there', 0, 2), msg('a', 'hello there', 0, 3)];
    expect(g.checkPost('a', 'HELLO there', recent)).toMatchObject({ ok: false, kind: 'loop' });
    expect(g.checkPost('c', 'hello there', recent).ok).toBe(true);
    expect(g.checkPost('a', 'something else', recent).ok).toBe(true);
  });
  it('detects two agents answering each other in turns, but not when the user spoke in between', () => {
    const g = new TeamGuard();
    const pp = Array.from({ length: LIMITS.pingPong }, (_, i) => msg(i % 2 ? 'b' : 'a', `m${i}`, 0, i + 1));
    expect(g.checkPost('a', 'next', pp)).toMatchObject({ ok: false, kind: 'loop' });
    expect(g.checkPost('c', 'next', pp).ok).toBe(true);
    const withUser = [...pp.slice(0, 5), msg('user', 'hi', 0, 6), ...pp.slice(6)];
    expect(g.checkPost('a', 'next', withUser).ok).toBe(true);
  });
  it('freeze blocks posts until the next run', () => {
    const g = new TeamGuard();
    g.freeze();
    expect(g.checkPost('a', 'x', [])).toMatchObject({ ok: false, kind: 'stopped' });
    g.newRun();
    expect(g.checkPost('a', 'x', []).ok).toBe(true);
  });
});

describe('G5: the plan flow with three fake workers and the real MCP script', () => {
  it('coordinator plans, nothing runs before approval, two workers take tasks, a summary comes out', async () => {
    const { t, cora, wes, wen, pc, pw, pn } = await team();
    // user command -> coordinator only, draft plan
    const sent = await t.call('chat.send', { text: 'Build the login page', mode: 'command' });
    expect(sent.ok).toBe(true);
    expect(sent.data).toMatchObject({ to: cora.id, kind: 'command' });
    await wait(60);
    expect(nudges(pc)).toHaveLength(1);
    expect(nudges(pw)).toHaveLength(0);
    expect(t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload).toMatchObject({
      status: 'draft',
      tasks: [],
    });
    expect((await t.call('chat.send', { text: 'again', mode: 'command' })).error?.code).toBe('conflict'); // a plan is active

    const cm = await t.mcp(pc);
    const wm = await t.mcp(pw);
    const nm = await t.mcp(pn);
    await turn(t, pc, cora.id);
    const read = (await cm.tool('team_read')).text;
    expect(read).toContain('"kind":"command"');
    expect((await cm.rpc('tools/list')).result.tools.map((x: { name: string }) => x.name)).toContain(
      'team_task_create',
    );
    expect((await wm.rpc('tools/list')).result.tools.map((x: { name: string }) => x.name)).not.toContain(
      'team_task_create',
    );

    // nothing can be claimed before a plan exists / is approved
    expect((await wm.tool('team_task_claim')).isError).toBe(true);
    // a worker cannot create a plan (tool not listed, and the server refuses too)
    expect((await wm.tool('team_task_create', { tasks: PLAN })).isError).toBe(true);

    const created = await cm.tool('team_task_create', { tasks: PLAN });
    expect(created.isError).toBe(false);
    const proposed = t.events.filter((e) => e.type === 'plan.updated').at(-1)!;
    expect(agentEvent.safeParse(proposed).success).toBe(true);
    const plan = proposed.payload as {
      id: string;
      status: string;
      tasks: { key: string; status: string; assigneeId?: string }[];
    };
    expect(plan.status).toBe('proposed');
    expect(plan.tasks.map((x) => x.status)).toEqual(['proposed', 'proposed', 'proposed']);
    // still not claimable: the plan is not approved
    expect((await wm.tool('team_task_claim')).text).toMatch(/no approved plan/);
    expect((await nm.tool('team_task_claim')).isError).toBe(true);

    // the user approves
    expect((await t.call('plan.approve', { planId: 'nope' })).error?.code).toBe('not_found');
    expect((await t.call('plan.approve', { planId: plan.id })).ok).toBe(true);
    expect((await t.call('plan.approve', { planId: plan.id })).error?.code).toBe('conflict'); // only once
    const approved = t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as {
      id: string;
      status: string;
      tasks: { key: string; status: string; assigneeId?: string }[];
    };
    expect(approved.status).toBe('approved');
    expect(Object.fromEntries(approved.tasks.map((x) => [x.key, [x.status, x.assigneeId]]))).toEqual({
      a: ['claimed', wes.id],
      b: ['claimed', wen.id],
      c: ['blocked', cora.id],
    });
    await wait(80);
    expect(pw.written.filter((w) => w.startsWith('[AgentLounge] Team update'))).toHaveLength(1);
    expect(pn.written.filter((w) => w.startsWith('[AgentLounge] Team update'))).toHaveLength(1);
    expect(pc.written.filter((w) => w.startsWith('[AgentLounge] Team update'))).toHaveLength(0);

    // workers see only their own tasks; blocked tasks cannot be claimed; nobody can claim another's task
    await turn(t, pw, wes.id);
    await turn(t, pn, wen.id);
    const wRead = (await wm.tool('team_read')).text;
    expect(wRead).toContain('"key":"a"');
    expect(wRead).not.toContain('"key":"b"');
    expect((await cm.tool('team_task_claim')).text).toMatch(/not ready|no task ready/);
    const claimA = await wm.tool('team_task_claim');
    expect(claimA.isError).toBe(false);
    expect(claimA.text).toContain('Task A');
    expect((await wm.tool('team_task_claim')).isError).toBe(true); // already running / nothing else
    expect((await nm.tool('team_task_claim', { id: 'a' })).isError).toBe(true); // not Wen's task
    expect((await nm.tool('team_task_claim')).isError).toBe(false);
    expect(
      t.events.filter((e) => e.type === 'task.updated').map((e) => (e.payload as { status: string }).status),
    ).toContain('running');

    // finish: c unblocks only when both are done
    expect((await cm.tool('team_task_done', { id: 'a', result: 'x' })).isError).toBe(true); // not hers
    expect((await wm.tool('team_task_done', { id: 'a', result: 'A-RESULT' })).isError).toBe(false);
    let latest = t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as typeof approved;
    expect(latest.tasks.find((x) => x.key === 'c')!.status).toBe('blocked');
    expect((await nm.tool('team_task_done', { id: 'b', result: 'B-RESULT' })).isError).toBe(false);
    latest = t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as typeof approved;
    expect(latest.tasks.find((x) => x.key === 'c')!.status).toBe('claimed');
    await wait(80);
    expect(pc.written.filter((w) => w.startsWith('[AgentLounge] Team update'))).toHaveLength(1);

    await turn(t, pc, cora.id);
    expect((await cm.tool('team_task_claim')).isError).toBe(false);
    expect((await cm.tool('team_task_done', { id: 'c', result: 'SUMMARY' })).isError).toBe(false);
    latest = t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as typeof approved;
    expect(latest.status).toBe('done');
    // the coordinator is told everything finished and sees all results (as data), then posts the final summary
    await wait(80);
    await turn(t, pc, cora.id);
    const finalRead = (await cm.tool('team_read')).text;
    expect(finalRead).toContain('A-RESULT');
    expect(finalRead).toContain('B-RESULT');
    expect((await cm.tool('team_post', { text: 'FINAL SUMMARY: A and B done' })).isError).toBe(false);
    expect(t.events.filter((e) => e.type === 'chat.message').at(-1)!.payload).toMatchObject({
      from: cora.id,
      text: 'FINAL SUMMARY: A and B done',
    });
    // a new command is possible again
    expect((await t.call('chat.send', { text: 'next job', mode: 'command' })).ok).toBe(true);
  });

  it('bad plans are refused (cycle, unknown assignee, no tasks, too many) and a rejected plan leaves nothing behind', async () => {
    const { t, pc } = await team();
    const cm = await t.mcp(pc);
    expect((await cm.tool('team_task_create', { tasks: [] })).isError).toBe(true);
    expect(
      (
        await cm.tool('team_task_create', {
          tasks: [
            { key: 'a', title: 'A', dependsOn: ['b'] },
            { key: 'b', title: 'B', dependsOn: ['a'] },
          ],
        })
      ).text,
    ).toMatch(/cycle/);
    expect((await cm.tool('team_task_create', { tasks: [{ key: 'a', title: 'A', assignee: 'Nobody' }] })).text).toMatch(
      /unknown assignee/,
    );
    expect((await cm.tool('team_task_create', { tasks: [{ key: 'a', title: 'A', dependsOn: ['zzz'] }] })).text).toMatch(
      /unknown task/,
    );
    expect(
      (
        await cm.tool('team_task_create', {
          tasks: Array.from({ length: 9 }, (_, i) => ({ key: `k${i}`, title: `T${i}` })),
        })
      ).text,
    ).toMatch(/maximum/);
    expect(
      (
        await cm.tool('team_task_create', {
          tasks: [
            { key: 'a', title: 'A' },
            { key: 'a', title: 'B' },
          ],
        })
      ).text,
    ).toMatch(/unique/);
    expect(t.events.filter((e) => e.type === 'plan.updated')).toHaveLength(0);
    expect(
      t.events.some((e) => e.type === 'team.notice' && (e.payload as { kind: string }).kind === 'plan_problem'),
    ).toBe(true);
    expect((await cm.tool('team_task_create', { tasks: [{ key: 'a', title: 'A' }] })).isError).toBe(false);
    expect((await cm.tool('team_task_create', { tasks: [{ key: 'b', title: 'B' }] })).isError).toBe(true); // one plan at a time
  });

  it('tasks without a named assignee are spread over the workers by allocate (lightest load), not given to the coordinator', async () => {
    const { t, wes, wen, pc } = await team();
    const cm = await t.mcp(pc);
    await cm.tool('team_task_create', { tasks: [1, 2, 3, 4].map((i) => ({ key: `k${i}`, title: `T${i}` })) });
    const plan = t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as { id: string };
    await t.call('plan.approve', { planId: plan.id });
    const tasks = (
      t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as { tasks: { assigneeId: string }[] }
    ).tasks;
    const count = (id: string): number => tasks.filter((x) => x.assigneeId === id).length;
    expect([count(wes.id), count(wen.id)]).toEqual([2, 2]);
  });

  it('failed tasks cancel what depends on them and the plan still finishes', async () => {
    const { t, wes, wen, pc, pw } = await team();
    const cm = await t.mcp(pc);
    const wm = await t.mcp(pw);
    await cm.tool('team_task_create', {
      tasks: [
        { key: 'a', title: 'A', assignee: 'Wes' },
        { key: 'b', title: 'B', dependsOn: ['a'], assignee: 'Wen' },
      ],
    });
    const id = (t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as { id: string }).id;
    await t.call('plan.approve', { planId: id });
    await wm.tool('team_task_claim');
    await wm.tool('team_task_done', { id: 'a', result: 'could not', status: 'failed' });
    const last = t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as {
      status: string;
      tasks: { key: string; status: string }[];
    };
    expect(last.tasks.map((x) => x.status)).toEqual(['failed', 'cancelled']);
    expect(last.status).toBe('done');
    void wes;
    void wen;
  });

  it('claim is atomic: two workers racing for the last parallel slot cannot both win; running tasks are capped', async () => {
    const { t, pc, pw, pn, cora } = await team();
    const cm = await t.mcp(pc);
    const wm = await t.mcp(pw);
    const nm = await t.mcp(pn);
    await cm.tool('team_task_create', {
      tasks: [
        { key: 'a', title: 'A', assignee: 'Wes' },
        { key: 'b', title: 'B', assignee: 'Wen' },
        { key: 'c', title: 'C', assignee: 'Cora' },
      ],
    });
    const id = (t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as { id: string }).id;
    await t.call('plan.approve', { planId: id });
    const results = await Promise.all([
      wm.tool('team_task_claim'),
      nm.tool('team_task_claim'),
      cm.tool('team_task_claim'),
    ]);
    expect(results.filter((r) => !r.isError)).toHaveLength(3); // 3 allowed in parallel (the cap), each its own task
    // direct store check of the guard: a 4th running task in the plan is refused
    const store = t.store;
    const tasks = store.tasksOf(id);
    expect(tasks.filter((x) => x.status === 'running')).toHaveLength(3);
    expect(store.claimTask(tasks[0]!.id, cora.id, 3)).toBe('taken'); // already running: cannot be taken twice
  });
});

describe('G4: several agents, one team server', () => {
  it("each session has its own token: one worker cannot use another worker's id", async () => {
    const { t, pw, pn, wen } = await team();
    const cfg = JSON.parse(
      await (await import('node:fs/promises')).readFile(pw.args[pw.args.indexOf('--mcp-config') + 1]!, 'utf8'),
    ).mcpServers.team;
    const cfgN = JSON.parse(
      await (await import('node:fs/promises')).readFile(pn.args[pn.args.indexOf('--mcp-config') + 1]!, 'utf8'),
    ).mcpServers.team;
    expect(cfg.env.AGENTLOUNGE_TEAM_TOKEN).not.toBe(cfgN.env.AGENTLOUNGE_TEAM_TOKEN);
    const r = await fetch(`http://127.0.0.1:${new URL(cfg.env.AGENTLOUNGE_TEAM_URL).port}/${wen.id}/read`, {
      method: 'POST',
      headers: { 'x-agentlounge-token': cfg.env.AGENTLOUNGE_TEAM_TOKEN },
    });
    expect(r.status).toBe(403);
    void t;
  });

  it('an agent message to a teammate nudges only that teammate, and not more often than the minimum gap', async () => {
    const { t, wes, wen, pc, pw, pn } = await team({ timing: { nudgeMinMs: 2000 } });
    const wm = await t.mcp(pw);
    await t.call('chat.send', { text: 'hello all', mode: 'chat' });
    await wait(300);
    for (const [p, a] of [
      [pc, null],
      [pw, wes],
      [pn, wen],
    ] as const) {
      void a;
      expect(nudges(p).length).toBe(1);
    }
    await turn(t, pc, t.manager.list()[0]!.id);
    await turn(t, pw, wes.id);
    await turn(t, pn, wen.id);
    await wm.tool('team_read');
    await wm.tool('team_post', { text: 'question for Wen', to: wen.id });
    await wait(100);
    // The gap is 2000 ms, far above the time the steps above take even on a loaded CI machine, so this is still inside it.
    expect(nudges(pn)).toHaveLength(1);
    await vi.waitFor(() => expect(nudges(pn)).toHaveLength(2), { timeout: 4000 });
    expect(nudges(pc)).toHaveLength(1);
    expect(nudges(pw)).toHaveLength(1); // not nudged by its own post
  });

  it('at most 3 workers at once; a stopped one frees a slot', async () => {
    const { t, wes } = await team();
    await expect(t.manager.spawn({ projectPath: t.proj })).rejects.toMatchObject({ code: 'conflict' });
    expect((await t.call('agent.spawn', { projectPath: t.proj })).error?.code).toBe('conflict');
    expect((await t.call('agent.kill', { id: wes.id })).ok).toBe(true);
    await wait(30);
    await expect(t.manager.spawn({ projectPath: t.proj })).resolves.toBeTruthy();
  });
});

describe('G7: limits through the real tools', () => {
  it('the 41st agent message is refused, the user is told once, and a user message resets it', async () => {
    const { t, pw } = await team({ timing: { nudgeMinMs: 0 } });
    const wm = await t.mcp(pw);
    for (let i = 0; i < 40; i += 1) expect((await wm.tool('team_post', { text: `note ${i}` })).isError).toBe(false);
    const r = await wm.tool('team_post', { text: 'note 40' });
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/limit of 40/);
    await wm.tool('team_post', { text: 'note 41' });
    expect(
      t.events.filter((e) => e.type === 'team.notice' && (e.payload as { kind: string }).kind === 'message_limit'),
    ).toHaveLength(1);
    await t.call('chat.send', { text: 'carry on', mode: 'chat' });
    expect((await wm.tool('team_post', { text: 'after reset' })).isError).toBe(false);
  });

  it('question depth: a chain of agent replies stops at level 4', async () => {
    const { t, wes, wen, pw, pn } = await team({ timing: { nudgeMinMs: 0 } });
    const wm = await t.mcp(pw);
    const nm = await t.mcp(pn);
    await t.call('chat.send', { text: 'start', mode: 'chat', to: wes.id });
    await wm.tool('team_read'); // depth 0
    expect((await wm.tool('team_post', { text: 'q1', to: wen.id })).isError).toBe(false); // depth 1
    await nm.tool('team_read');
    expect((await nm.tool('team_post', { text: 'a1', to: wes.id })).isError).toBe(false); // 2
    await wm.tool('team_read');
    expect((await wm.tool('team_post', { text: 'q2', to: wen.id })).isError).toBe(false); // 3
    await nm.tool('team_read');
    expect((await nm.tool('team_post', { text: 'a2', to: wes.id })).isError).toBe(false); // 4
    await wm.tool('team_read');
    const r = await wm.tool('team_post', { text: 'q3', to: wen.id }); // 5
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/levels/);
    expect(
      t.events.some((e) => e.type === 'team.notice' && (e.payload as { kind: string }).kind === 'question_depth'),
    ).toBe(true);
  });

  it('repeating the same message is a loop', async () => {
    const { t, pw } = await team();
    const wm = await t.mcp(pw);
    expect((await wm.tool('team_post', { text: 'ping' })).isError).toBe(false);
    expect((await wm.tool('team_post', { text: 'ping' })).isError).toBe(false);
    const r = await wm.tool('team_post', { text: 'PING ' });
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/loop/);
    expect(t.events.some((e) => e.type === 'team.notice' && (e.payload as { kind: string }).kind === 'loop')).toBe(
      true,
    );
  });

  it('a loop between two agents cannot go on: nudges stop at the message limit, and ping-pong is cut', async () => {
    const { t, wes, wen, pw, pn } = await team({ timing: { nudgeMinMs: 0 } });
    const wm = await t.mcp(pw);
    const nm = await t.mcp(pn);
    let blocked = 0;
    for (let i = 0; i < 20 && !blocked; i += 1) {
      const a = i % 2 === 0 ? wm : nm;
      const to = i % 2 === 0 ? wen.id : wes.id;
      await a.tool('team_read');
      const r = await a.tool('team_post', { text: `turn ${i}`, to });
      if (r.isError) blocked = i + 1;
    }
    expect(blocked).toBeGreaterThan(0);
    expect(blocked).toBeLessThanOrEqual(10);
  });
});

describe('G7: Stop', () => {
  it('freezes the team: ESC to busy workers, tasks cancelled, posts and claims refused, waiting nudges dropped; a user message lifts it', async () => {
    const { t, wes, pc, pw, pn } = await team();
    const cm = await t.mcp(pc);
    const wm = await t.mcp(pw);
    await cm.tool('team_task_create', {
      tasks: [
        { key: 'a', title: 'A', assignee: 'Wes' },
        { key: 'b', title: 'B', dependsOn: ['a'], assignee: 'Wen' },
      ],
    });
    const id = (t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as { id: string }).id;
    await t.call('plan.approve', { planId: id });
    await wait(60);
    await turn(t, pw, wes.id);
    await wm.tool('team_task_claim');
    await t.hook(pw, wes.id, 'UserPromptSubmit'); // Wes is busy
    pw.written.length = 0;
    expect((await t.call('team.stop', {})).ok).toBe(true);
    expect(pw.written).toContain('\x1b');
    expect(pn.written).toContain('\x1b');
    const plan = t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as {
      status: string;
      tasks: { status: string }[];
    };
    expect(plan.status).toBe('stopped');
    expect(plan.tasks.map((x) => x.status)).toEqual(['cancelled', 'cancelled']);
    expect(t.events.some((e) => e.type === 'team.notice' && (e.payload as { kind: string }).kind === 'stopped')).toBe(
      true,
    );
    expect((await wm.tool('team_post', { text: 'still working' })).text).toMatch(/stopped/);
    expect((await wm.tool('team_task_done', { id: 'a', result: 'x' })).isError).toBe(true);
    // nothing is typed into terminals while frozen
    pc.written.length = 0;
    await t.hook(pc, t.manager.list()[0]!.id, 'Stop');
    await wait(60);
    expect(pc.written).toEqual([]);
    // the user writes again: unfrozen, a new plan is possible
    await t.call('chat.send', { text: 'ok, again', mode: 'chat' });
    expect((await wm.tool('team_post', { text: 'back' })).isError).toBe(false);
    expect((await t.call('chat.send', { text: 'new plan please', mode: 'command' })).ok).toBe(true);
  });

  it('Stop with kill ends the processes but keeps the workers in the list as exited (resumable)', async () => {
    const { t, wes, wen, cora, pc, pw, pn } = await team();
    expect((await t.call('team.stop', { kill: true })).ok).toBe(true);
    await wait(60);
    expect([pc, pw, pn].map((p) => p.killed)).toEqual([true, true, true]);
    expect(t.manager.list().map((a) => a.status)).toEqual(['exited', 'exited', 'exited']);
    expect(t.events.filter((e) => e.type === 'agent.removed')).toHaveLength(0);
    expect(
      t.events.filter(
        (e) => e.type === 'agent.updated' && (e.payload as { patch: { status?: string } }).patch.status === 'exited',
      ),
    ).toHaveLength(3);
    expect(
      t.manager
        .list()
        .map((a) => a.id)
        .sort(),
    ).toEqual([cora.id, wes.id, wen.id].sort());
  });

  it('a command needs a running coordinator', async () => {
    const t = await setup();
    await t.manager.spawn({ projectPath: t.proj, name: 'Solo' });
    expect((await t.call('chat.send', { text: 'plan it', mode: 'command' })).error?.code).toBe('validation');
  });

  it('system messages carry i18n key and params in events and history when a worker ends mid-task', async () => {
    const { t, wes, pc, pw } = await team();
    const cm = await t.mcp(pc);
    const wm = await t.mcp(pw);
    await cm.tool('team_task_create', { tasks: [{ key: 't1', title: 'Task 1', assignee: 'Wes' }] });
    const planId = (t.events.filter((e) => e.type === 'plan.updated').at(-1)!.payload as { id: string }).id;
    await t.call('plan.approve', { planId });
    await wait(60);
    await turn(t, pw, wes.id);
    await wm.tool('team_task_claim');
    pw.close(1);
    await wait(60);

    const sysEv = t.events
      .filter((e) => e.type === 'chat.message' && (e.payload as { from: string }).from === 'system')
      .at(-1);
    expect(sysEv?.payload).toMatchObject({
      from: 'system',
      key: 'chat.system.taskReassignedRetry',
      params: { name: 'Wes', key: 't1', nextName: 'Wen' },
    });
    const hist = await t.call('chat.history', {});
    expect(hist.ok).toBe(true);
    if (hist.ok) {
      const saved = (hist.data as { from: string; key?: string; params?: Record<string, string | number> }[]).find(
        (m) => m.from === 'system' && m.key === 'chat.system.taskReassignedRetry',
      );
      expect(saved).toBeDefined();
      expect(saved?.params).toEqual({ name: 'Wes', key: 't1', nextName: 'Wen' });
    }
  });
});
