import { loadConfig, type Config } from '../src/config.js';
import type { Bot, Room } from '../src/domain.js';
import { createWorker } from '../src/jobs.js';
import type { SandboxRunner, Store } from '../src/ports.js';
import { createFakeLlm } from '../src/testing/fakeLlm.js';
import { room, team } from '../src/testing/fixtures.js';
import { createMemoryStore } from '../src/testing/memoryStore.js';

export function testConfig(limits: Partial<Config['limits']> = {}): Config {
  const base = loadConfig({});
  return { ...base, retryBaseMs: 1, watchdogMs: 20, limits: { ...base.limits, ...limits } };
}

export function setup(
  options: Parameters<typeof createFakeLlm>[1] & {
    bots?: Bot[];
    room?: Partial<Room>;
    limits?: Partial<Config['limits']>;
    sandbox?: SandboxRunner;
    secrets?: string[];
    watchdogMs?: number;
  } = {},
) {
  const bots = options.bots ?? team();
  const db = createMemoryStore({ room: { ...room, ...options.room }, bots });
  const llm = createFakeLlm(bots, options);
  const logs: string[] = [];
  const worker = (store: Store = db.store) =>
    createWorker({
      store,
      config: { ...testConfig(options.limits), ...(options.watchdogMs ? { watchdogMs: options.watchdogMs } : {}) },
      resolveLlm: async () => ({ provider: llm.provider, secrets: options.secrets ?? [] }),
      logger: { warn: (m) => logs.push(m), error: (m, d) => logs.push(`${m} ${JSON.stringify(d)}`) },
      sandbox: options.sandbox,
    });
  const main = worker();

  const tasks = () => [...db.tasks.values()];
  const botMessages = () => db.messages.filter((m) => m.authorType === 'bot');
  const run = async (command = 'Make a landing page', budgetTokens?: number) => {
    const created = db.addCommand(command, budgetTokens ? { budgetTokens } : {});
    await main.handle('run.start', { runId: created.id });
    return db.runs.get(created.id)!;
  };

  return { db, llm, logs, worker, main, run, tasks, botMessages, bots };
}

export async function until(condition: () => boolean, ms = 3000): Promise<void> {
  const end = Date.now() + ms;
  while (!condition()) {
    if (Date.now() > end) throw new Error('condition not met in time');
    await new Promise((r) => setTimeout(r, 5));
  }
}
