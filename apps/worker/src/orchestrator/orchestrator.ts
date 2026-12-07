import { z } from 'zod';
import type { Config } from '../config.js';
import { TERMINAL_RUN, TERMINAL_TASK, type Run } from '../domain.js';
import { translator } from '../i18n.js';
import { uuidv7 } from '../ids.js';
import { BudgetExceeded, createMeteredLlm } from '../llm/metered.js';
import { LlmError, type LlmResolver, type Logger, type SandboxRunner, type Store } from '../ports.js';
import { SYSTEM_TEXTS } from '../prompts.js';
import { createRedactor } from '../safety.js';
import { createPosting, StopRun, type RunContext, type StopCode } from './context.js';
import { executeTasks } from './execute.js';
import { planProblem } from './plan.js';
import { announcePlan, claimTasks, makePlan } from './planning.js';
import type { StatusTracker } from './status.js';
import { summarize, unfinishedList } from './summary.js';

export const editedTasks = z.array(
  z.object({
    /** An existing task id, or any new string for an added task. */
    id: z.string(),
    title: z.string().min(1).max(200),
    brief: z.string(),
    acceptance: z.string(),
    dependsOn: z.array(z.string()),
    assigneeBotId: z.string(),
  }),
);
export type EditedTasks = z.infer<typeof editedTasks>;

export interface Deps {
  store: Store;
  config: Config;
  resolveLlm: LlmResolver;
  logger: Logger;
  status: StatusTracker;
  sandbox?: SandboxRunner | undefined;
}

export function createOrchestrator(deps: Deps) {
  const { store, config, logger } = deps;
  const active = new Map<string, { controller: AbortController; done: Promise<void> }>();

  const translate = async (run: Run) => translator(await store.getUserLocale(run.startedBy));

  /** Marks what is left as cancelled and closes the run. Safe to call twice and from two processes. */
  async function close(runId: string, to: 'cancelled' | 'failed', reason: string): Promise<void> {
    const run = await store.getRun(runId);
    if (!run || (TERMINAL_RUN.includes(run.status) && run.status !== to)) return;
    for (const task of await store.listTasks(runId)) {
      if (!TERMINAL_TASK.includes(task.status)) await store.transitionTask(task.id, [task.status], 'cancelled');
    }
    const from = (['planning', 'awaiting_approval', 'running', 'summarizing', 'paused'] as const).slice();
    await store.transitionRun(runId, from, to, { stopReason: reason });
    const t = await translate(run);
    const headline = to === 'cancelled' ? t('cancelled') : t('runFailed', { reason: t(`reason.${reason}`) });
    const missing = await unfinishedList({ store, run, t });
    await store.createMessage({
      roomId: run.roomId,
      runId,
      authorType: 'system',
      kind: 'system',
      text: [headline, missing].filter(Boolean).join('\n\n'),
      clientMsgId: `run:${runId}:${to}`,
    });
  }

  async function context(run: Run, controller: AbortController): Promise<RunContext> {
    const room = await store.getRoom(run.roomId);
    const command = await store.getMessage(run.commandMessageId);
    const bots = (await store.listBots(run.roomId)).filter((b) => b.isEnabled);
    const coordinator = bots.find((b) => b.isCoordinator);
    if (!room || !command || !coordinator) throw new Error('room, command or coordinator is missing');
    // Whoever was left "working" by a dead process is not working now.
    for (const bot of bots) {
      if (bot.status !== 'idle' && !deps.status.isActive(bot.id)) await deps.status.reset(room.id, bot.id);
    }
    const { provider, secrets } = await deps.resolveLlm(run.startedBy);
    const redact = createRedactor(secrets, [...SYSTEM_TEXTS, ...bots.map((b) => b.instructions)]);
    const alreadySent = (await store.listRunMessages(run.id)).filter((m) => m.authorType === 'bot').length;
    return {
      store,
      config,
      logger,
      sandbox: deps.sandbox,
      llm: createMeteredLlm({
        store,
        provider,
        config,
        scope: { runId: run.id },
        beforeCall: async () => {
          if ((await store.getRun(run.id))?.status === 'cancelled') controller.abort(new StopRun('cancelled'));
        },
      }),
      status: deps.status,
      run,
      room,
      bots,
      coordinator,
      command,
      t: await translate(run),
      redact,
      controller,
      signal: controller.signal,
      meta: (botId) => ({ userId: run.startedBy, roomId: run.roomId, runId: run.id, botId }),
      model: (bot) => bot.model || (bot.isCoordinator ? config.coordinatorModel : config.workerModel),
      waiting: new Map(),
      ...createPosting({ store, run, maxBotMessages: config.limits.maxBotMessages, alreadySent, controller, redact }),
    };
  }

  /** Notices cancellation done elsewhere, a paused room and the time limit. */
  function watch(runId: string, controller: AbortController): () => void {
    let last = Date.now();
    let busy = false;
    const tick = async () => {
      if (busy || controller.signal.aborted) return;
      busy = true;
      try {
        const now = Date.now();
        const total = await store.addActiveTime(runId, now - last);
        last = now;
        const run = await store.getRun(runId);
        const room = run && (await store.getRoom(run.roomId));
        const stop: StopCode | undefined =
          run?.status === 'cancelled'
            ? 'cancelled'
            : run?.status === 'failed'
              ? 'stopped_elsewhere'
              : room?.isPaused
                ? 'room_paused'
                : total >= config.limits.maxActiveMs
                  ? 'time_limit'
                  : undefined;
        // A run that finished normally is also terminal; only the cases above interrupt.
        if (stop) controller.abort(new StopRun(stop));
      } catch (error) {
        logger.error('watchdog failed', { runId, error: String(error) });
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(() => void tick(), config.watchdogMs);
    return () => clearInterval(timer);
  }

  async function phases(runId: string, controller: AbortController): Promise<void> {
    const first = await store.getRun(runId);
    if (!first || !['planning', 'running', 'summarizing'].includes(first.status)) return;
    if ((await store.getRoom(first.roomId))?.isPaused) throw new StopRun('room_paused');
    if (first.activeMs >= config.limits.maxActiveMs) throw new StopRun('time_limit');
    const ctx = await context(first, controller);

    for (;;) {
      controller.signal.throwIfAborted();
      const run = await store.getRun(runId);
      if (!run) return;
      if (run.status === 'planning') {
        const recommended = await makePlan(ctx);
        await announcePlan(ctx);
        await claimTasks(ctx, recommended);
        controller.signal.throwIfAborted();
        // Stop here without re-reading: from now on the run belongs to the run.approve job,
        // possibly on another worker.
        if (ctx.room.approvalMode === 'manual') {
          await store.transitionRun(runId, ['planning'], 'awaiting_approval');
          return;
        }
        await store.transitionRun(runId, ['planning'], 'running');
      } else if (run.status === 'running') {
        await claimTasks(ctx, new Map()); // only if something is still unclaimed
        await executeTasks(ctx);
        controller.signal.throwIfAborted();
        await store.transitionRun(runId, ['running'], 'summarizing');
      } else if (run.status === 'summarizing') {
        await summarize(ctx);
        return;
      } else {
        return;
      }
    }
  }

  async function settle(runId: string, error: unknown, signal: AbortSignal): Promise<void> {
    const cause: unknown = signal.aborted ? signal.reason : error;
    if (cause instanceof StopRun) {
      if (cause.code === 'shutdown' || cause.code === 'stopped_elsewhere') return; // state stays for resume
      if (cause.code === 'cancelled') return close(runId, 'cancelled', 'cancelled');
      return close(runId, 'failed', cause.code);
    }
    if (cause instanceof BudgetExceeded) {
      const run = await store.getRun(runId);
      if (run && (await store.transitionRun(runId, ['running', 'summarizing'], 'paused', { stopReason: 'budget' }))) {
        const t = await translate(run);
        await store.createMessage({
          roomId: run.roomId,
          runId,
          authorType: 'system',
          kind: 'system',
          text: t('paused'),
          clientMsgId: `run:${runId}:paused:${run.budgetTokens}`,
        });
        return;
      }
      return close(runId, 'failed', 'budget');
    }
    const reason = cause instanceof LlmError ? cause.kind : 'internal';
    logger.error('run failed', { runId, reason, error: String(cause) });
    return close(runId, 'failed', reason);
  }

  let stopping = false;

  /**
   * One drive per run in this process. A job arriving while one is in flight waits and
   * then looks again: the first may have stopped just before the state it acts on changed.
   */
  function drive(runId: string): Promise<void> {
    if (stopping) return Promise.resolve();
    const current = active.get(runId);
    if (current) return current.done.then(() => drive(runId));
    const controller = new AbortController();
    const stopWatching = watch(runId, controller);
    const done = phases(runId, controller)
      .catch((error: unknown) => settle(runId, error, controller.signal))
      // If even closing fails (database down), the error reaches the queue, which redelivers.
      .finally(() => {
        stopWatching();
        active.delete(runId);
      });
    active.set(runId, { controller, done });
    return done;
  }

  async function applyEdits(runId: string, edits: EditedTasks): Promise<string | undefined> {
    const run = (await store.getRun(runId))!;
    const bots = (await store.listBots(run.roomId)).filter((b) => b.isEnabled);
    const problem = planProblem(
      edits.map((e) => ({ key: e.id, title: e.title, dependsOn: e.dependsOn, botId: e.assigneeBotId })),
      new Set(bots.map((b) => b.id)),
      config.limits.maxTasks,
    );
    if (problem) return problem;

    const existing = new Map(
      (await store.listTasks(runId)).filter((t) => t.status !== 'cancelled').map((t) => [t.id, t]),
    );
    const ids = new Map(edits.map((e) => [e.id, existing.has(e.id) ? e.id : uuidv7()]));
    const added = edits.filter((e) => !existing.has(e.id));
    await store.createTasks(
      added.map((e) => ({
        id: ids.get(e.id)!,
        runId,
        title: e.title,
        brief: e.brief,
        acceptance: e.acceptance,
        dependsOn: e.dependsOn.map((d) => ids.get(d)!),
      })),
    );
    for (const edit of edits) {
      const task = existing.get(edit.id);
      if (!task) {
        await store.claimTask(ids.get(edit.id)!, edit.assigneeBotId);
        continue;
      }
      await store.updateTask(task.id, {
        title: edit.title,
        brief: edit.brief,
        acceptance: edit.acceptance,
        dependsOn: edit.dependsOn.map((d) => ids.get(d)!),
      });
      if (task.status === 'proposed') await store.claimTask(task.id, edit.assigneeBotId);
      else if (task.assigneeBotId !== edit.assigneeBotId) await store.reassignTask(task.id, edit.assigneeBotId);
    }
    for (const task of existing.values()) {
      if (!ids.has(task.id)) await store.transitionTask(task.id, [task.status], 'cancelled');
    }
    return undefined;
  }

  return {
    start: drive,

    async approve(runId: string, tasks?: EditedTasks): Promise<void> {
      const run = await store.getRun(runId);
      if (!run) return;
      if (run.status === 'awaiting_approval') {
        if (tasks) {
          const problem = await applyEdits(runId, tasks);
          if (problem) {
            logger.warn('edited plan rejected', { runId, problem });
            const t = await translate(run);
            await store.createMessage({
              roomId: run.roomId,
              runId,
              authorType: 'system',
              kind: 'system',
              text: t('badEdit'),
              clientMsgId: `run:${runId}:bad-edit:${uuidv7()}`,
            });
            return;
          }
        }
        await store.transitionRun(runId, ['awaiting_approval'], 'running');
      }
      return drive(runId);
    },

    async resume(runId: string): Promise<void> {
      await active.get(runId)?.done;
      const run = await store.getRun(runId);
      if (!run) return;
      if (run.status === 'paused') {
        if (run.usedTokens >= run.budgetTokens) return;
        const tasks = await store.listTasks(runId);
        const finished = tasks.every((t) => TERMINAL_TASK.includes(t.status));
        await store.transitionRun(runId, ['paused'], finished ? 'summarizing' : 'running');
      }
      return drive(runId);
    },

    async cancel(runId: string): Promise<void> {
      const current = active.get(runId);
      if (current) {
        current.controller.abort(new StopRun('cancelled'));
        await current.done;
      }
      await close(runId, 'cancelled', 'cancelled');
    },

    /** Stops local work without changing stored state, so another worker can continue. */
    async shutdown(): Promise<void> {
      stopping = true;
      const running = [...active.values()];
      for (const { controller } of running) controller.abort(new StopRun('shutdown'));
      await Promise.allSettled(running.map((r) => r.done));
    },
  };
}

export type Orchestrator = ReturnType<typeof createOrchestrator>;
