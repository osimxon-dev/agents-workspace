import { describe, expect, it } from 'vitest';
import { StopRun, createPosting } from '../../src/orchestrator/context.js';
import { room, team } from '../../src/testing/fixtures.js';
import { createMemoryStore } from '../../src/testing/memoryStore.js';

describe('StopRun and createPosting', () => {
  it('StopRun stores code as message and property', () => {
    const err = new StopRun('time_limit');
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('StopRun');
    expect(err.code).toBe('time_limit');
  });

  it('enforces reserved final slot, idempotency on key, redaction, and StopRun on limit', async () => {
    const db = createMemoryStore({ room, bots: team() });
    const run = db.addCommand('work');
    const controller = new AbortController();
    const posting = createPosting({
      store: db.store,
      run,
      maxBotMessages: 3,
      alreadySent: 1,
      controller,
      redact: (t) => t.replace('SECRET', '[…]'),
    });

    expect(posting.canPost(1)).toBe(true);
    expect(posting.canPost(2)).toBe(false);

    const m1 = await posting.postBot({ botId: 'bot-lead', kind: 'chat', text: 'hello SECRET', key: 'k1' });
    expect(m1.text).toBe('hello […]');
    const m1Dup = await posting.postBot({ botId: 'bot-lead', kind: 'chat', text: 'changed', key: 'k1' });
    expect(m1Dup.id).toBe(m1.id);

    // slot 2 of 3 is used (alreadySent=1 + m1=1 -> sent=2); non-final post should hit message_limit
    await expect(posting.postBot({ botId: 'bot-lead', kind: 'chat', text: 'over', key: 'k2' })).rejects.toMatchObject({
      code: 'message_limit',
    });
    expect(controller.signal.aborted).toBe(true);
  });

  it('allows final post in the last slot and writes redacted system messages', async () => {
    const db = createMemoryStore({ room, bots: team() });
    const run = db.addCommand('work');
    const controller = new AbortController();
    const posting = createPosting({
      store: db.store,
      run,
      maxBotMessages: 2,
      alreadySent: 1,
      controller,
      redact: (t) => t.replace('KEY', '[…]'),
    });

    const summary = await posting.postBot({
      botId: 'bot-lead',
      kind: 'result',
      text: 'final',
      key: 'sum',
      final: true,
    });
    expect(summary.text).toBe('final');
    const sys = await posting.postSystem('bad KEY', 'sys:1', 'task-1');
    expect(sys.authorType).toBe('system');
    expect(sys.text).toBe('bad […]');
    expect(sys.taskId).toBe('task-1');
  });
});
