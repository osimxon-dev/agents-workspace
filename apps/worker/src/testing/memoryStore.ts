// Test and eval fixture only (CONTRACT §9). Mirrors the guarantees asked of packages/db.
import type { Artifact, Bot, Locale, Message, Room, Run, RunStatus, Task, TaskStatus } from '../domain.js';
import { uuidv7 } from '../ids.js';
import { totalTokens } from '../pricing.js';
import type { BudgetScope, RoomEventInput, Store, UsageRecord } from '../ports.js';

const TASK_MOVES: Record<TaskStatus, TaskStatus[]> = {
  proposed: ['claimed', 'cancelled', 'blocked'],
  claimed: ['running', 'proposed', 'cancelled', 'blocked', 'failed'],
  running: ['review', 'failed', 'cancelled', 'blocked'],
  review: ['done', 'running', 'failed', 'cancelled', 'blocked'],
  done: [],
  failed: [],
  blocked: [],
  cancelled: [],
};

const RUN_MOVES: Record<RunStatus, RunStatus[]> = {
  planning: ['awaiting_approval', 'running', 'failed', 'cancelled'],
  awaiting_approval: ['running', 'failed', 'cancelled'],
  running: ['summarizing', 'paused', 'failed', 'cancelled'],
  summarizing: ['done', 'paused', 'failed', 'cancelled'],
  paused: ['running', 'summarizing', 'failed', 'cancelled'],
  done: [],
  failed: [],
  cancelled: [],
};

export function createMemoryStore(seed: { room: Room; bots: Bot[]; locale?: Locale }) {
  const room = { ...seed.room };
  const bots = seed.bots.map((b) => ({ ...b }));
  const messages: Message[] = [];
  const runs = new Map<string, Run>();
  const tasks = new Map<string, Task>();
  const artifacts: (Artifact & { content: string })[] = [];
  const events: RoomEventInput[] = [];
  const usage: UsageRecord[] = [];
  const reservations = new Map<string, { scope: BudgetScope; tokens: number }>();
  const copy = <T>(value: T): T => structuredClone(value);
  const now = () => new Date().toISOString();

  const store: Store = {
    async getRoom(id) {
      return id === room.id ? copy(room) : undefined;
    },
    async listBots(id) {
      return copy(bots.filter((b) => b.roomId === id));
    },
    async getUserLocale() {
      return seed.locale ?? 'en';
    },
    async getMessage(id) {
      return copy(messages.find((m) => m.id === id));
    },
    async listRecentMessages(roomId, limit) {
      return copy(messages.filter((m) => m.roomId === roomId).slice(-limit));
    },
    async listRunMessages(runId) {
      return copy(messages.filter((m) => m.runId === runId));
    },
    async findMessageByClientId(roomId, key) {
      return copy(messages.find((m) => m.roomId === roomId && m.clientMsgId === key));
    },
    async createMessage(input) {
      const existing = input.clientMsgId
        ? messages.find(
            (m) => m.roomId === input.roomId && m.authorId === input.authorId && m.clientMsgId === input.clientMsgId,
          )
        : undefined;
      if (existing) return copy(existing);
      const message: Message = { mentions: [], speak: false, ...input, id: uuidv7(), createdAt: now() };
      messages.push(message);
      return copy(message);
    },
    async getRun(id) {
      return copy(runs.get(id));
    },
    async transitionRun(id, from, to, patch) {
      const run = runs.get(id);
      if (!run || !from.includes(run.status)) return false;
      if (!RUN_MOVES[run.status].includes(to)) throw new Error(`illegal run move ${run.status} -> ${to}`);
      Object.assign(run, patch, { status: to });
      return true;
    },
    async addActiveTime(id, ms) {
      const run = runs.get(id)!;
      run.activeMs += ms;
      return run.activeMs;
    },
    async listTasks(runId) {
      return copy([...tasks.values()].filter((t) => t.runId === runId));
    },
    async createTasks(list) {
      for (const t of list) tasks.set(t.id, { ...copy(t), status: 'proposed', attempt: 1 });
    },
    async updateTask(id, patch) {
      Object.assign(tasks.get(id)!, copy(patch));
    },
    async claimTask(id, botId) {
      const task = tasks.get(id);
      if (!task || task.status !== 'proposed') return false;
      Object.assign(task, { status: 'claimed', assigneeBotId: botId });
      return true;
    },
    async reassignTask(id, botId) {
      const task = tasks.get(id);
      if (!task || task.status !== 'claimed') return false;
      task.assigneeBotId = botId;
      return true;
    },
    async transitionTask(id, from, to, patch) {
      const task = tasks.get(id);
      if (!task || !from.includes(task.status)) return false;
      if (!TASK_MOVES[task.status].includes(to)) throw new Error(`illegal task move ${task.status} -> ${to}`);
      Object.assign(task, patch, { status: to });
      return true;
    },
    async reserveBudget(scope, tokens) {
      if ('runId' in scope) {
        const run = runs.get(scope.runId)!;
        let held = 0;
        for (const r of reservations.values()) {
          if ('runId' in r.scope && r.scope.runId === scope.runId) held += r.tokens;
        }
        if (run.usedTokens + held + tokens > run.budgetTokens) return null;
      }
      const id = uuidv7();
      reservations.set(id, { scope, tokens });
      return id;
    },
    async settleBudget(id, record) {
      const reservation = reservations.get(id);
      reservations.delete(id);
      if (!record) return;
      usage.push(record);
      if (reservation && 'runId' in reservation.scope) {
        const run = runs.get(reservation.scope.runId)!;
        run.usedTokens += totalTokens(record);
        run.costMicros += record.costMicros;
      }
    },
    async writeArtifact({ content, ...input }) {
      const version = artifacts.filter((a) => a.runId === input.runId && a.name === input.name).length + 1;
      const artifact = { ...input, id: uuidv7(), version, content };
      artifacts.push(artifact);
      return copy(artifact);
    },
    async readArtifact(runId, name) {
      return copy(artifacts.findLast((a) => a.runId === runId && a.name === name));
    },
    async listArtifacts(runId) {
      return copy(artifacts.filter((a) => a.runId === runId));
    },
    async appendEvent(roomId, event) {
      events.push(copy(event));
      const bot = bots.find((b) => b.id === event.payload.botId && b.roomId === roomId);
      if (bot) bot.status = event.payload.status;
    },
    async publishEphemeral() {},
  };

  function addCommand(text: string, options: { budgetTokens?: number } = {}): Run {
    const message: Message = {
      id: uuidv7(),
      roomId: room.id,
      authorType: 'user',
      authorId: room.ownerId,
      kind: 'command',
      text,
      mentions: [],
      speak: false,
      createdAt: now(),
    };
    messages.push(message);
    const run: Run = {
      id: uuidv7(),
      roomId: room.id,
      commandMessageId: message.id,
      startedBy: room.ownerId,
      status: 'planning',
      budgetTokens: options.budgetTokens ?? 200_000,
      usedTokens: 0,
      costMicros: 0,
      startedAt: now(),
      activeMs: 0,
    };
    runs.set(run.id, run);
    return copy(run);
  }

  return { store, addCommand, room, bots, messages, runs, tasks, artifacts, events, usage, reservations };
}

export type MemoryStore = ReturnType<typeof createMemoryStore>;
