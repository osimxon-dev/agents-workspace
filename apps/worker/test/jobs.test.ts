import { describe, expect, it } from 'vitest';
import { createWorker, type JobName } from '../src/jobs.js';
import { createFakeLlm } from '../src/testing/fakeLlm.js';
import { room, team } from '../src/testing/fixtures.js';
import { createMemoryStore } from '../src/testing/memoryStore.js';
import { testConfig } from './harness.js';

describe('createWorker', () => {
  it('routes run.start, run.approve, run.cancel, run.resume, and chat.reply jobs', async () => {
    const bots = team();
    const db = createMemoryStore({ room: { ...room, approvalMode: 'manual' }, bots });
    const llm = createFakeLlm(bots);
    const w = createWorker({
      store: db.store,
      config: testConfig(),
      resolveLlm: async () => ({ provider: llm.provider, secrets: [] }),
      logger: { warn() {}, error() {} },
    });

    const run = db.addCommand('Build feature');
    await w.handle('run.start', { runId: run.id });
    expect(db.runs.get(run.id)?.status).toBe('awaiting_approval');

    await w.handle('run.approve', { runId: run.id });
    expect(db.runs.get(run.id)?.status).toBe('done');

    const run2 = db.addCommand('Second run');
    await w.handle('run.cancel', { runId: run2.id });
    expect(db.runs.get(run2.id)?.status).toBe('cancelled');

    const msg = await db.store.createMessage({
      roomId: room.id,
      authorType: 'user',
      authorId: room.ownerId,
      kind: 'chat',
      text: 'Hello',
    });
    await w.handle('chat.reply', { roomId: room.id, messageId: msg.id });
    expect(db.messages.some((m) => m.replyToId === msg.id && m.authorType === 'bot')).toBe(true);

    await w.handle('run.resume', { runId: run2.id });
    await w.shutdown();
  });

  it('validates job payloads with zod and rejects unknown job names', async () => {
    const bots = team();
    const db = createMemoryStore({ room, bots });
    const llm = createFakeLlm(bots);
    const w = createWorker({
      store: db.store,
      config: testConfig(),
      resolveLlm: async () => ({ provider: llm.provider, secrets: [] }),
      logger: { warn() {}, error() {} },
    });

    await expect(w.handle('run.start', {})).rejects.toThrow();
    await expect(w.handle('chat.reply', { roomId: room.id })).rejects.toThrow();
    await expect(w.handle('unknown.job' as JobName, {})).rejects.toThrow('unknown job unknown.job');
  });
});
