// The team's plan and tasks. One plan at a time: draft (user asked) -> proposed (coordinator wrote it) -> approved (user said yes)
// -> done. Nothing can be claimed before approval. Who gets which task is decided by apps/worker `allocate`, plans are
// checked by apps/worker `planProblem`, not by a model.
import { randomUUID } from 'node:crypto';
import type { AgentTask, PlanInfo } from '@agentlounge/shared';
import { allocate, type Bid } from '@agentlounge/worker/orchestrator/allocate';
import { planProblem } from '@agentlounge/worker/orchestrator/plan';
import type { SqliteStore, StoredPlan, StoredTask } from '../store.js';
import { LIMITS, type TeamGuard } from './teamLimits.js';

export interface BoardWorker {
  id: string;
  name: string;
  isCoordinator: boolean;
}
export interface BoardDeps {
  workers(): BoardWorker[];
  emitPlan(plan: PlanInfo): void;
  emitTask(task: AgentTask): void;
  /** Tell these agents there is something for them in team_read. */
  nudge(ids: string[]): void;
  /** Is there a running process for this worker (a saved but exited worker cannot take a task)? */
  isLive(id: string): boolean;
  /** A short line from AgentLounge itself to the user's chat (a worker ended, a task failed). Never sent to agents as a nudge. */
  say(text: string, i18n?: { key: string; params?: Record<string, string | number> }): void;
  now(): string;
}
export interface TaskInput {
  key: string;
  title: string;
  brief?: string;
  acceptance?: string;
  dependsOn?: string[];
  assignee?: string;
}

export class BoardError extends Error {
  constructor(
    message: string,
    readonly kind?: 'parallel_wait' | 'plan_problem' | 'stopped',
  ) {
    super(message);
  }
}

const TERMINAL = new Set(['done', 'failed', 'cancelled']);
const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export class TaskBoard {
  constructor(
    private readonly store: SqliteStore,
    private readonly guard: TeamGuard,
    private readonly deps: BoardDeps,
  ) {}

  // ---- reading ----
  info(plan: StoredPlan): PlanInfo {
    return {
      id: plan.id,
      status: plan.status,
      at: plan.createdAt,
      tasks: this.store.tasksOf(plan.id).map((t) => ({
        id: t.id,
        key: t.key,
        title: t.title,
        brief: t.brief,
        acceptance: t.acceptance,
        dependsOn: t.dependsOn,
        status: t.status,
        ...(t.assignee ? { assigneeId: t.assignee } : {}),
        ...(t.result ? { result: t.result } : {}),
      })),
    };
  }

  current(): PlanInfo | undefined {
    const p = this.store.openPlan();
    return p ? this.info(p) : undefined;
  }

  /** Tasks that matter to this agent right now, for team_read. */
  tasksFor(sessionId: string, isCoordinator: boolean): object[] {
    const plan = this.store.openPlan() ?? this.store.latestPlan();
    if (!plan) return [];
    const nameOf = (id?: string): string | undefined => this.deps.workers().find((w) => w.id === id)?.name;
    return this.store
      .tasksOf(plan.id)
      .filter((t) => isCoordinator || t.assignee === sessionId)
      .map((t) => ({
        plan: plan.id,
        planStatus: plan.status,
        id: t.id,
        key: t.key,
        title: t.title,
        brief: t.brief,
        acceptance: t.acceptance,
        dependsOn: t.dependsOn,
        status: t.status,
        assignee: nameOf(t.assignee) ?? t.assignee ?? null,
        ...(t.result ? { result: t.result } : {}),
      }));
  }

  // ---- the user's side ----
  /** The user asked for a plan: an empty draft the coordinator will fill. */
  startDraft(): PlanInfo {
    const open = this.store.openPlan();
    if (open)
      throw new BoardError(
        `a plan is already active (${open.status}); approve it, wait for it to finish, or press Stop`,
      );
    const plan: StoredPlan = { id: randomUUID(), status: 'draft', createdAt: this.deps.now() };
    this.store.savePlan(plan);
    const info = this.info(plan);
    this.deps.emitPlan(info);
    return info;
  }

  approve(planId: string): PlanInfo {
    const plan = this.store.getPlan(planId);
    if (!plan) throw new BoardError('no such plan');
    if (plan.status !== 'proposed')
      throw new BoardError(`the plan is ${plan.status}, only a proposed plan can be approved`);
    const workers = this.deps.workers();
    const coordinator = workers.find((w) => w.isCoordinator);
    const tasks = this.store.tasksOf(planId);
    if (tasks.length === 0 || workers.length === 0) throw new BoardError('there are no workers to give tasks to');
    const ids = workers.map((w) => w.id);
    const doers = workers.filter((w) => !w.isCoordinator);
    const pool = (doers.length > 0 ? doers : workers).map((w) => w.id);
    // Tasks with an explicit, valid assignee keep it (no bids); the others get equal bids from the workers, so the lightest load wins.
    const explicit = new Map(
      tasks.filter((t) => t.assignee && ids.includes(t.assignee)).map((t) => [t.id, t.assignee as string]),
    );
    const bids: Bid[] = tasks
      .filter((t) => !explicit.has(t.id))
      .flatMap((t) => pool.map((botId) => ({ botId, taskId: t.id, fit: 0.5, reason: 'available' })));
    const owners = allocate(
      tasks.map((t) => ({ id: t.id, ...(explicit.get(t.id) ? { recommendedBotId: explicit.get(t.id) } : {}) })),
      bids,
      ids,
      coordinator?.id ?? (ids[0] as string),
    );
    for (const t of tasks) this.store.saveTask({ ...t, assignee: owners.get(t.id) ?? t.assignee, status: 'blocked' });
    this.store.savePlan({ ...plan, status: 'approved' });
    this.guard.newRun();
    return this.settle(planId, 'approved');
  }

  /** Stop button: cancel the open plan and every unfinished task. */
  stop(): void {
    const plan = this.store.openPlan();
    if (!plan) return;
    for (const t of this.store.tasksOf(plan.id))
      if (!TERMINAL.has(t.status)) this.store.saveTask({ ...t, status: 'cancelled' });
    this.store.savePlan({ ...plan, status: 'stopped' });
    this.publish(plan.id);
  }

  // ---- the coordinator's side ----
  propose(coordinatorId: string, inputs: TaskInput[]): PlanInfo {
    if (this.guard.frozen) throw new BoardError('the team was stopped by the user', 'stopped');
    const workers = this.deps.workers();
    if (!workers.find((w) => w.id === coordinatorId)?.isCoordinator)
      throw new BoardError('only the coordinator can create a plan');
    const open = this.store.openPlan();
    if (open && open.status !== 'draft')
      throw new BoardError(`a plan is already ${open.status}; wait for it to finish`, 'plan_problem');
    const find = (ref?: string): string | undefined => {
      if (!ref) return undefined;
      const r = ref.trim().toLowerCase();
      return workers.find((w) => w.id === ref || w.name.toLowerCase() === r)?.id;
    };
    const rows = inputs.map((t) => ({
      key: String(t.key ?? '').trim(),
      title: String(t.title ?? ''),
      dependsOn: (t.dependsOn ?? []).map(String),
      ref: t.assignee,
      botId: find(t.assignee) ?? coordinatorId,
    }));
    const bad = inputs.find((t) => t.assignee && !find(t.assignee));
    if (bad)
      throw new BoardError(`task ${bad.key}: unknown assignee "${bad.assignee}" (use a worker's name)`, 'plan_problem');
    const problem = planProblem(rows, new Set(workers.map((w) => w.id)), LIMITS.maxTasks);
    if (problem) throw new BoardError(problem, 'plan_problem');
    const plan: StoredPlan = open ?? { id: randomUUID(), status: 'draft', createdAt: this.deps.now() };
    this.store.savePlan({ ...plan, status: 'proposed' });
    inputs.forEach((t, i) =>
      this.store.saveTask({
        id: randomUUID(),
        planId: plan.id,
        pos: i,
        key: rows[i]!.key,
        title: clip(t.title, 200),
        brief: clip(t.brief ?? '', 2000),
        acceptance: clip(t.acceptance ?? '', 1000),
        dependsOn: rows[i]!.dependsOn,
        ...(find(t.assignee) ? { assignee: find(t.assignee) } : {}),
        status: 'proposed',
      }),
    );
    return this.publish(plan.id);
  }

  // ---- the workers' side ----
  /** Atomic: the store marks the task running in one transaction, so two workers can never take the same task. */
  claim(sessionId: string, taskId?: string): StoredTask {
    if (this.guard.frozen) throw new BoardError('the team was stopped by the user', 'stopped');
    const plan = this.store.openPlan();
    if (!plan || plan.status !== 'approved')
      throw new BoardError('there is no approved plan: nothing can be claimed yet');
    const mine = this.store.tasksOf(plan.id).filter((t) => t.assignee === sessionId);
    const task = taskId
      ? mine.find((t) => t.id === taskId || t.key === taskId)
      : mine.find((t) => t.status === 'claimed');
    if (!task) throw new BoardError(taskId ? 'that task is not assigned to you' : 'you have no task ready to claim');
    if (task.status === 'running') throw new BoardError('you are already running that task');
    const r = this.store.claimTask(task.id, sessionId, LIMITS.maxRunning);
    if (r === 'busy') throw new BoardError('you already have a running task: finish it with team_task_done first');
    if (r === 'full')
      throw new BoardError(
        `${LIMITS.maxRunning} tasks are already running; try again after one finishes`,
        'parallel_wait',
      );
    if (r === 'taken') throw new BoardError(`task ${task.key} is not ready (status ${task.status})`);
    this.publish(plan.id, task.id);
    return this.store.getTask(task.id) as StoredTask;
  }

  done(sessionId: string, taskId: string, result: string, ok: boolean): PlanInfo {
    if (this.guard.frozen) throw new BoardError('the team was stopped by the user', 'stopped');
    const task = this.store.getTask(taskId) ?? this.findByKey(taskId);
    if (!task || task.assignee !== sessionId) throw new BoardError('that task is not assigned to you');
    if (task.status !== 'running')
      throw new BoardError(`task ${task.key} is ${task.status}; claim it first with team_task_claim`);
    // The result is what the user and the coordinator read afterwards. It must be written by the worker, not guessed by us:
    // without it the task stays running and the worker is told to call again.
    const text = result.trim();
    if (!text)
      throw new BoardError(
        `task ${task.key} needs a result: call team_task_done again with "result" set to a short text (what you did or found${ok ? '' : ', and why it failed'}). It stays "running" until then.`,
      );
    this.store.saveTask({ ...task, status: ok ? 'done' : 'failed', result: clip(text, 4000) });
    return this.settle(task.planId, undefined, task.id);
  }

  /**
   * A worker is gone for good (its process ended or the user removed it; not an app shutdown, not Stop).
   * Its running task is handed to another live worker once; a second loss, or nobody to give it to, fails the task.
   * Its other open tasks (ready or waiting) simply move to another worker, or fail when there is none.
   * Dependents of a failed task are cancelled by `settle`. The user gets one chat line per decision.
   */
  workerLost(lostId: string, name: string): void {
    const plan = this.store.openPlan();
    if (!plan || plan.status !== 'approved') return;
    const mine = this.store.tasksOf(plan.id).filter((t) => t.assignee === lostId && !TERMINAL.has(t.status));
    if (mine.length === 0) return;
    const live = this.deps.workers().filter((w) => w.id !== lostId && this.deps.isLive(w.id));
    const load = (id: string): number =>
      this.store.tasksOf(plan.id).filter((t) => t.assignee === id && !TERMINAL.has(t.status)).length;
    const pick = (): BoardWorker | undefined => {
      const pool = live.some((w) => !w.isCoordinator) ? live.filter((w) => !w.isCoordinator) : live;
      return [...pool].sort((a, b) => load(a.id) - load(b.id))[0];
    };
    const woken = new Set<string>();
    for (const t of mine) {
      const wasRunning = t.status === 'running';
      const attempts = (t.attempts ?? 0) + (wasRunning ? 1 : 0);
      const next = wasRunning && attempts > 1 ? undefined : pick();
      if (!next) {
        const secondTry = wasRunning && attempts > 1;
        const why = secondTry ? 'its worker ended a second time' : 'no other worker is running';
        this.store.saveTask({
          ...t,
          status: 'failed',
          attempts,
          result: `AgentLounge: the task failed because ${why} (worker "${name}" ended while ${wasRunning ? 'running it' : 'it was waiting'}).`,
        });
        this.deps.say(
          `Task "${t.key}" failed: worker ${name} ended and ${secondTry ? 'this was already its second try' : 'no other worker is running'}.`,
          {
            key: secondTry ? 'chat.system.taskFailedSecondTry' : 'chat.system.taskFailedNoWorker',
            params: { key: t.key, name },
          },
        );
      } else {
        // `claimed`, not `running`: the new worker must claim it itself, so the running-task limits still apply.
        this.store.saveTask({
          ...t,
          assignee: next.id,
          attempts,
          status: t.status === 'running' ? 'claimed' : t.status,
        });
        if (t.status === 'running' || t.status === 'claimed') woken.add(next.id);
        this.deps.say(
          `Worker ${name} ended${wasRunning ? ` while running task "${t.key}"` : ''}. Task "${t.key}" was given to ${next.name}${wasRunning ? ' (one retry)' : ''}.`,
          {
            key: wasRunning ? 'chat.system.taskReassignedRetry' : 'chat.system.taskReassigned',
            params: { name, key: t.key, nextName: next.name },
          },
        );
      }
    }
    this.settle(plan.id);
    if (woken.size > 0) this.deps.nudge([...woken]);
  }

  private findByKey(key: string): StoredTask | undefined {
    const plan = this.store.openPlan();
    return plan ? this.store.tasksOf(plan.id).find((t) => t.key === key) : undefined;
  }

  /** Re-evaluates dependencies: unblock what can start, cancel what can never start, finish the plan when nothing is left. */
  private settle(planId: string, becoming?: 'approved', changed?: string): PlanInfo {
    const plan = this.store.getPlan(planId) as StoredPlan;
    const woken: string[] = [];
    for (let again = true; again;) {
      again = false;
      const tasks = this.store.tasksOf(planId);
      const status = new Map(tasks.map((t) => [t.key, t.status]));
      for (const t of tasks) {
        if (t.status !== 'blocked' && !(becoming && t.status === 'proposed')) continue;
        const deps = t.dependsOn.map((d) => status.get(d));
        if (deps.some((d) => d === 'failed' || d === 'cancelled')) {
          this.store.saveTask({ ...t, status: 'cancelled' });
          again = true;
        } else if (deps.every((d) => d === 'done')) {
          this.store.saveTask({ ...t, status: 'claimed' });
          if (t.assignee) woken.push(t.assignee);
          again = true;
        }
      }
    }
    const tasks = this.store.tasksOf(planId);
    const finished = plan.status === 'approved' && tasks.every((t) => TERMINAL.has(t.status));
    if (finished) this.store.savePlan({ ...plan, status: 'done' });
    else if (becoming) this.store.savePlan({ ...plan, status: becoming });
    const info = this.publish(planId, changed);
    const coordinator = this.deps.workers().find((w) => w.isCoordinator)?.id;
    const toNudge = new Set(woken);
    if (finished && coordinator) toNudge.add(coordinator);
    if (toNudge.size > 0) this.deps.nudge([...toNudge]);
    return info;
  }

  private publish(planId: string, taskId?: string): PlanInfo {
    const info = this.info(this.store.getPlan(planId) as StoredPlan);
    this.deps.emitPlan(info);
    const t = taskId ? info.tasks.find((x) => x.id === taskId) : undefined;
    if (t)
      this.deps.emitTask({
        id: t.id,
        title: t.title,
        status: t.status,
        ...(t.assigneeId ? { assigneeId: t.assigneeId } : {}),
      });
    return info;
  }
}
