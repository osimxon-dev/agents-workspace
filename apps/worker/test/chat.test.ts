import { describe, expect, it } from 'vitest';
import { setup } from './harness.js';

async function say(
  t: ReturnType<typeof setup>,
  text: string,
  extra: { mentions?: string[]; voice?: boolean; authorType?: 'user' | 'bot' } = {},
) {
  const message = await t.db.store.createMessage({
    roomId: t.db.room.id,
    authorType: extra.authorType ?? 'user',
    authorId: 'user-1',
    kind: 'chat',
    text,
    mentions: extra.mentions ?? [],
  });
  await t.main.handle('chat.reply', { roomId: t.db.room.id, messageId: message.id, voice: extra.voice });
  return t.db.messages.filter((m) => m.replyToId === message.id);
}

describe('chat.reply', () => {
  it('lets the mentioned bot answer, otherwise the coordinator', async () => {
    const t = setup();
    expect((await say(t, 'hi')).map((m) => m.authorId)).toEqual(['bot-lead']);
    expect((await say(t, 'hi', { mentions: ['bot-coder'] })).map((m) => m.authorId)).toEqual(['bot-coder']);
  });

  it('never wakes a bot for a bot message', async () => {
    const t = setup();
    expect(await say(t, 'hi', { authorType: 'bot', mentions: ['bot-coder'] })).toHaveLength(0);
    expect(t.llm.calls).toHaveLength(0);
  });

  it('in voice answers only a bot called by name, in at most two spoken sentences', async () => {
    const t = setup({ script: () => ({ text: '**Bir.** Ikki! Uch? https://example.com' }) });
    expect(await say(t, 'salom hammaga', { voice: true })).toHaveLength(0);
    const [reply] = await say(t, 'Kamol, salom', { voice: true });
    expect(reply).toMatchObject({ authorId: 'bot-coder', speak: true, text: 'Bir. Ikki!' });
  });

  it('does not answer the same message twice', async () => {
    const t = setup();
    const [first] = await say(t, 'hi');
    await t.main.handle('chat.reply', { roomId: t.db.room.id, messageId: first!.replyToId! });
    expect(t.llm.calls).toHaveLength(1);
  });
});
