import { describe, expect, it } from 'vitest';
import { createStatusTracker } from '../../src/orchestrator/status.js';
import type { Store } from '../../src/ports.js';
import { room, team } from '../../src/testing/fixtures.js';
import { createMemoryStore } from '../../src/testing/memoryStore.js';

describe('createStatusTracker', () => {
  it('stacks concurrent activities, emits bot.status transitions, and restores idle on completion or throw', async () => {
    const db = createMemoryStore({ room, bots: team() });
    const tracker = createStatusTracker(db.store, { warn() {}, error() {} });

    expect(tracker.isActive('bot-coder')).toBe(false);

    await expect(
      tracker.during(room.id, 'bot-coder', { status: 'working', taskId: 't1' }, async () => {
        expect(tracker.isActive('bot-coder')).toBe(true);
        await tracker.during(room.id, 'bot-coder', { status: 'talking', targetBotId: 'bot-lead' }, async () => {
          expect(db.bots.find((b) => b.id === 'bot-coder')?.status).toBe('talking');
        });
        expect(db.bots.find((b) => b.id === 'bot-coder')?.status).toBe('working');
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect(tracker.isActive('bot-coder')).toBe(false);
    expect(db.bots.find((b) => b.id === 'bot-coder')?.status).toBe('idle');
    expect(db.events.map((e) => e.payload.status)).toEqual(['working', 'talking', 'working', 'idle']);
  });

  it('reset emits idle and logs store errors without throwing', async () => {
    const errors: string[] = [];
    const failingStore = {
      async appendEvent() {
        throw new Error('db down');
      },
    } as unknown as Store;

    const tracker = createStatusTracker(failingStore, {
      warn() {},
      error(msg) {
        errors.push(msg);
      },
    });

    await expect(tracker.reset(room.id, 'bot-lead')).resolves.toBeUndefined();
    expect(errors).toEqual(['bot.status not delivered']);
  });
});
