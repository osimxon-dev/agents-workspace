// TaskBoard on an in-memory store with fake workers: plan states, who may do what, and what happens when a worker is lost.
// No terminals, no MCP script: the board is driven directly.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AgentTask, PlanInfo } from '@agentlounge/shared';
import { BoardError, TaskBoard, type BoardWorker } from '../src/main/agents/teamBoard.js';
import { TeamGuard } from '../src/main/agents/teamLimits.js';
import { SqliteStore } from '../src/main/store.js';

const C = 'coord';
let store: SqliteStore;
let guard: TeamGuard;
let board: TaskBoard;
let workers: BoardWorker[];
let live: Set<string>;
let plans: PlanInfo[];
let tasks: AgentTask[];
let nudged: string[][];
let said: { text: string; key?: string }[];

beforeEach(() => {
  store = new SqliteStore(':memory:');
  guard = new TeamGuard();
  workers = [
    { id: C, name: 'Lead', isCoordinator: true },
    { id: 'w1', name: 'Ali', isCoordinator: false },
    { id: 'w2', name: 'Vali', isCoordinator: false },
  ];
  live = new Set([C, 'w1', 'w2']);
  plans = [];
  tasks = [];
  nudged = [];
  said = [];
  board = new TaskBoard(store, guard, {
    workers: () => workers,
    emitPlan: (p) => plans.push(p),
    emitTask: (t) => tasks.push(t),
    nudge: (ids) => nudged.push([...ids].sort()),
    isLive: (id) => live.has(id),
    say: (text, i18n) => said.push({ text, ...(i18n ? { key: i18n.key } : {}) }),
    now: () => '2025-01-01T00:00:00.000Z',
  });
});
afterEach(() => store.close());

const err = (fn: () => unknown): BoardError => {
  try {
    fn();
  } catch (e) {
    if (e instanceof BoardError) return e;
    throw e;
  }
  throw new Error('expected a BoardError');
};
const status = (planId: string) => Object.fromEntries(store.tasksOf(planId).map((t) => [t.key, t.status]));
const approved = (
  inputs = [
    { key: 'a', title: 'A', assignee: 'Ali' },
    { key: 'b', title: 'B', assignee: 'Vali', dependsOn: ['a'] },
  ],
): PlanInfo => {
  const p = board.propose(C, inputs);
  return board.approve(p.id);
};

describe('plan states', () => {
  it('startDraft refuses a second open plan; a draft is filled by propose and keeps its id', () => {
    const draft = board.startDraft();
    expect(draft).toMatchObject({ status: 'draft', tasks: [] });
    expect(err(() => board.startDraft()).message).toContain('already active (draft)');
    const p = board.propose(C, [{ key: 'a', title: 'A' }]);
    expect(p.id).toBe(draft.id);
    expect(p.status).toBe('proposed');
  });

  it('approve: unknown plan, a draft, and an already-approved plan are refused', () => {
    expect(err(() => board.approve('nope')).message).toBe('no such plan');
    const d = board.startDraft();
    expect(err(() => board.approve(d.id)).message).toContain('the plan is draft');
    const p = approved();
    expect(err(() => board.approve(p.id)).message).toContain('the plan is approved');
  });

  it('approve with no workers left is refused and the plan stays proposed', () => {
    const p = board.propose(C, [{ key: 'a', title: 'A' }]);
    workers = [];
    expect(err(() => board.approve(p.id)).message).toBe('there are no workers to give tasks to');
    expect(store.getPlan(p.id)!.status).toBe('proposed');
  });

  it('approve: tasks without dependencies become claimed and their workers are nudged; dependents wait as blocked', () => {
    const p = approved();
    expect(status(p.id)).toEqual({ a: 'claimed', b: 'blocked' });
    expect(nudged).toEqual([['w1']]);
    expect(store.getPlan(p.id)!.status).toBe('approved');
  });

  it('approve resets the guard (a fresh run)', () => {
    guard.botPosts = 39;
    approved();
    expect(guard.botPosts).toBe(0);
  });

  it('stop cancels unfinished tasks only, keeps done ones, and closes the plan; stop with no plan does nothing', () => {
    board.stop();
    expect(plans).toEqual([]);
    const p = approved([
      { key: 'a', title: 'A', assignee: 'Ali' },
      { key: 'b', title: 'B', assignee: 'Vali' },
    ]);
    board.claim('w1', 'a');
    board.done('w1', 'a', 'did it', true);
    board.stop();
    expect(status(p.id)).toEqual({ a: 'done', b: 'cancelled' });
    expect(store.getPlan(p.id)!.status).toBe('stopped');
    expect(board.current()).toBeUndefined();
  });
});

describe('who may do what', () => {
  it('only the coordinator proposes; a frozen team proposes and claims nothing', () => {
    expect(err(() => board.propose('w1', [{ key: 'a', title: 'A' }])).message).toBe(
      'only the coordinator can create a plan',
    );
    guard.freeze();
    expect(err(() => board.propose(C, [{ key: 'a', title: 'A' }])).kind).toBe('stopped');
    expect(err(() => board.claim('w1')).kind).toBe('stopped');
    expect(err(() => board.done('w1', 'x', 'r', true)).kind).toBe('stopped');
  });

  it('an unknown assignee is refused by name; assignee names match without case and spaces', () => {
    expect(err(() => board.propose(C, [{ key: 'a', title: 'A', assignee: 'Nobody' }]))).toMatchObject({
      kind: 'plan_problem',
      message: 'task a: unknown assignee "Nobody" (use a worker\'s name)',
    });
    const p = board.propose(C, [{ key: 'a', title: 'A', assignee: '  ALI ' }]);
    expect(store.tasksOf(p.id)[0]!.assignee).toBe('w1');
  });

  it('a second plan cannot be proposed while one is proposed or approved', () => {
    board.propose(C, [{ key: 'a', title: 'A' }]);
    expect(err(() => board.propose(C, [{ key: 'b', title: 'B' }]))).toMatchObject({ kind: 'plan_problem' });
  });

  it('long title, brief and acceptance are cut with an ellipsis', () => {
    const p = board.propose(C, [
      { key: 'a', title: 't'.repeat(500), brief: 'b'.repeat(5000), acceptance: 'c'.repeat(3000) },
    ]);
    const t = store.tasksOf(p.id)[0]!;
    expect(t.title).toHaveLength(200);
    expect(t.title.endsWith('…')).toBe(true);
    expect(t.brief).toHaveLength(2000);
    expect(t.acceptance).toHaveLength(1000);
  });

  it('claim: nothing before approval; another worker’s task; a blocked task; by key or id', () => {
    const p = board.propose(C, [
      { key: 'a', title: 'A', assignee: 'Ali' },
      { key: 'b', title: 'B', assignee: 'Ali', dependsOn: ['a'] },
    ]);
    expect(err(() => board.claim('w1')).message).toContain('no approved plan');
    board.approve(p.id);
    expect(err(() => board.claim('w2', 'a')).message).toBe('that task is not assigned to you');
    expect(err(() => board.claim('w1', 'b')).message).toBe('task b is not ready (status blocked)');
    const t = board.claim('w1', 'a');
    expect(t.status).toBe('running');
    expect(err(() => board.claim('w1', t.id)).message).toBe('you are already running that task');
    expect(err(() => board.claim('w2')).message).toBe('you have no task ready to claim');
    expect(tasks.at(-1)).toMatchObject({ id: t.id, status: 'running', assigneeId: 'w1' });
  });

  it('done: needs the owner, a running task and a non-blank result; the result is cut at 4000', () => {
    const p = approved();
    const a = store.tasksOf(p.id).find((t) => t.key === 'a')!;
    expect(err(() => board.done('w1', a.id, 'x', true)).message).toBe(
      'task a is claimed; claim it first with team_task_claim',
    );
    board.claim('w1', 'a');
    expect(err(() => board.done('w2', a.id, 'x', true)).message).toBe('that task is not assigned to you');
    expect(err(() => board.done('w1', a.id, '   \n', false)).message).toContain(', and why it failed');
    expect(store.getTask(a.id)!.status).toBe('running');
    board.done('w1', 'a', 'r'.repeat(5000), true); // by key
    expect(store.getTask(a.id)!.result).toHaveLength(4000);
    expect(status(p.id)).toEqual({ a: 'done', b: 'claimed' });
    expect(nudged.at(-1)).toEqual(['w2']);
  });

  it('a failed task cancels its dependents (transitively) and the plan finishes; the coordinator is nudged', () => {
    const p = approved([
      { key: 'a', title: 'A', assignee: 'Ali' },
      { key: 'b', title: 'B', assignee: 'Vali', dependsOn: ['a'] },
      { key: 'c', title: 'C', assignee: 'Vali', dependsOn: ['b'] },
    ]);
    board.claim('w1');
    board.done('w1', 'a', 'broke', false);
    expect(status(p.id)).toEqual({ a: 'failed', b: 'cancelled', c: 'cancelled' });
    expect(store.getPlan(p.id)!.status).toBe('done');
    expect(nudged.at(-1)).toEqual([C]);
  });
});

describe('tasksFor', () => {
  it('a worker sees only its own tasks with names; the coordinator sees all; no plan gives []', () => {
    expect(board.tasksFor('w1', false)).toEqual([]);
    approved();
    expect(board.tasksFor('w1', false)).toEqual([expect.objectContaining({ key: 'a', assignee: 'Ali' })]);
    expect(board.tasksFor(C, true).map((t) => (t as { key: string }).key)).toEqual(['a', 'b']);
  });
});

describe('workerLost', () => {
  it('a running task goes to the least-loaded live non-coordinator as claimed, once; that worker is nudged', () => {
    const p = approved([
      { key: 'a', title: 'A', assignee: 'Ali' },
      { key: 'b', title: 'B', assignee: 'Vali' },
    ]);
    board.claim('w1', 'a');
    workers.push({ id: 'w3', name: 'Sami', isCoordinator: false });
    live.add('w3');
    live.delete('w1');
    nudged = [];
    board.workerLost('w1', 'Ali');
    const a = store.tasksOf(p.id).find((t) => t.key === 'a')!;
    expect(a).toMatchObject({ assignee: 'w3', status: 'claimed', attempts: 1 });
    expect(said).toEqual([
      {
        text: 'Worker Ali ended while running task "a". Task "a" was given to Sami (one retry).',
        key: 'chat.system.taskReassignedRetry',
      },
    ]);
    expect(nudged).toEqual([['w3']]);
  });

  it('a second loss while running fails the task and cancels its dependents', () => {
    const p = approved([
      { key: 'a', title: 'A', assignee: 'Ali' },
      { key: 'b', title: 'B', assignee: 'Vali', dependsOn: ['a'] },
    ]);
    board.claim('w1', 'a');
    live.delete('w1');
    board.workerLost('w1', 'Ali'); // -> w2
    board.claim('w2', 'a');
    live.delete('w2');
    board.workerLost('w2', 'Vali');
    expect(status(p.id)).toEqual({ a: 'failed', b: 'cancelled' });
    expect(store.tasksOf(p.id)[0]!.result).toContain('its worker ended a second time');
    // Vali also held the blocked task b: it is moved to the coordinator first, then cancelled because a failed
    expect(said.map((s) => s.key)).toContain('chat.system.taskFailedSecondTry');
  });

  it('with only the coordinator alive the task goes to the coordinator; with nobody alive it fails', () => {
    const p = approved([{ key: 'a', title: 'A', assignee: 'Ali' }]);
    live = new Set([C]);
    board.workerLost('w1', 'Ali');
    expect(store.tasksOf(p.id)[0]!.assignee).toBe(C);
    live = new Set();
    board.workerLost(C, 'Lead');
    expect(store.tasksOf(p.id)[0]).toMatchObject({ status: 'failed' });
    expect(said.at(-1)!.key).toBe('chat.system.taskFailedNoWorker');
  });

  it('does nothing without an approved plan or when the worker had no open task', () => {
    board.propose(C, [{ key: 'a', title: 'A', assignee: 'Ali' }]);
    board.workerLost('w1', 'Ali');
    const p = board.approve(store.openPlan()!.id);
    board.workerLost('w2', 'Vali');
    expect(said).toEqual([]);
    expect(status(p.id)).toEqual({ a: 'claimed' });
  });
});
