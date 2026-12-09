// The work split: one general message to the team, 2+ workers share the task among themselves (fake PTYs, real MCP script).
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FakePty } from './fakes.js';
import { idle, nudges, runCleanups, setup, wait } from './harness.js';
import { sameTopic, TOPIC_LIMITS, TopicBoard } from '../src/main/agents/teamTopics.js';

afterEach(runCleanups);

async function workers(n: number) {
  const t = await setup();
  const names = ['Ann', 'Bek', 'Cem'].slice(0, n);
  const list = [];
  for (const name of names) list.push(await t.manager.spawn({ projectPath: t.proj, name, role: 'dev' }));
  const ptys = t.sp.ptys as FakePty[];
  for (const [i, a] of list.entries()) await idle(t, ptys[i]!, a.id);
  const clients = await Promise.all(ptys.map((p) => t.mcp(p)));
  return { t, list, ptys, clients };
}
const messages = (t: Awaited<ReturnType<typeof setup>>) =>
  t.events.filter((e) => e.type === 'chat.message').map((e) => e.payload as { from: string; text: string });

describe('work split through the real tools', () => {
  it('3 workers, one general message: each reads the split, takes a different part, the chat shows who took what', async () => {
    const { t, list, clients } = await workers(3);
    await t.call('chat.send', { text: 'In this project do A, B and C', mode: 'chat' });
    for (const c of clients) expect((await c.tool('team_read')).text).toMatch(/WORK SPLIT/);
    const parts = ['login form', 'database schema', 'unit tests'];
    for (const [i, c] of clients.entries()) {
      const r = await c.tool('team_claim_topic', { topic: parts[i] });
      expect(r.isError).toBe(false);
    }
    await wait(30);
    const said = messages(t);
    for (const [i, a] of list.entries())
      expect(said.some((m) => m.from === a.id && m.text.includes(parts[i]!))).toBe(true);
    const summary = said.find((m) => m.from === 'system' && m.text.startsWith('Ish bo'));
    expect(summary?.text).toMatch(/Ann: login form[\s\S]*Bek: database schema[\s\S]*Cem: unit tests/);
    // after claiming, the worker is told to start
    expect((await clients[0]!.tool('team_read')).text).toMatch(/You took: login form/);
  });

  it('the server refuses a part a teammate already took, and the refused worker can pick another', async () => {
    const { t, clients } = await workers(2);
    await t.call('chat.send', { text: 'Do the API and the UI', mode: 'chat' });
    expect((await clients[0]!.tool('team_claim_topic', { topic: 'Build the REST API' })).isError).toBe(false);
    const dup = await clients[1]!.tool('team_claim_topic', { topic: 'REST API' });
    expect(dup.isError).toBe(true);
    expect(dup.text).toMatch(/already taken by Ann/);
    expect((await clients[1]!.tool('team_claim_topic', { topic: 'Build the UI' })).isError).toBe(false);
    // the loser has no claim in the chat
    expect(messages(t).filter((m) => m.from !== 'system' && m.text.includes('REST API'))).toHaveLength(1);
  });

  it('a worker that has no topic is nudged by a claim, and the nudges and rounds are limited', async () => {
    const { t, list, ptys, clients } = await workers(2);
    await t.call('chat.send', { text: 'split this', mode: 'chat' });
    await vi.waitFor(() => expect(nudges(ptys[1]!)).toHaveLength(1));
    await t.hook(ptys[1]!, list[1]!.id, 'UserPromptSubmit'); // its turn started and ended, so it can be nudged again
    await t.hook(ptys[1]!, list[1]!.id, 'Stop');
    await wait(40);
    const before = nudges(ptys[1]!).length;
    await clients[0]!.tool('team_claim_topic', { topic: 'part one' });
    await vi.waitFor(() => expect(nudges(ptys[1]!).length).toBeGreaterThan(before));
    // rounds: the 3rd look at the split says the talking is over
    const b = clients[1]!;
    await b.tool('team_read');
    expect((await b.tool('team_read')).text).toMatch(/Round 2 of 2/);
    expect((await b.tool('team_read')).text).toMatch(/talking is over/);
  });

  it('one worker alone: no work split at all', async () => {
    const { t, clients } = await workers(1);
    await t.call('chat.send', { text: 'do everything', mode: 'chat' });
    expect((await clients[0]!.tool('team_read')).text).not.toMatch(/WORK SPLIT/);
    const r = await clients[0]!.tool('team_claim_topic', { topic: 'everything' });
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/no work split/);
  });

  it('a message to one worker, or Stop, ends the split', async () => {
    const { t, list, clients } = await workers(2);
    await t.call('chat.send', { text: 'split this', mode: 'chat' });
    await t.call('chat.send', { text: 'only you', mode: 'chat', to: list[0]!.id });
    expect((await clients[1]!.tool('team_claim_topic', { topic: 'something' })).isError).toBe(true);
  });
});

describe('TopicBoard (pure rules)', () => {
  it('needs 2 workers, first claim wins, similar topics clash, a worker may change its own', () => {
    const b = new TopicBoard();
    expect(b.start(['a'])).toBe(false);
    expect(b.claim('a', 'login page')).toMatchObject({ ok: false, reason: 'inactive' });
    expect(b.start(['a', 'b', 'c'])).toBe(true);
    expect(b.claim('a', 'login page').ok).toBe(true);
    expect(b.claim('b', 'The Login Page styling')).toMatchObject({ ok: false, reason: 'taken', takenBy: 'a' });
    expect(b.claim('b', 'ab')).toMatchObject({ ok: false, reason: 'invalid' });
    expect(b.claim('z', 'whatever')).toMatchObject({ ok: false, reason: 'not_participant' });
    expect(b.claim('a', 'signup page').ok).toBe(true); // replaces its own
    expect(b.claim('b', 'login page').ok).toBe(true); // now free
  });
  it('nudges each unclaimed worker at most TOPIC_LIMITS.nudges times', () => {
    const b = new TopicBoard();
    b.start(['a', 'b', 'c']);
    for (let i = 0; i < TOPIC_LIMITS.nudges; i += 1) expect(b.toNudge('a')).toEqual(['b', 'c']);
    expect(b.toNudge('a')).toEqual([]);
  });
  it('sameTopic is about meaning, not exact text', () => {
    expect(sameTopic('REST API', 'build the rest api')).toBe(true);
    expect(sameTopic('login form', 'database schema')).toBe(false);
  });
});
