// TeamGuard edge cases with small custom limits: window edges, ping-pong rules, depth, and the order of checks.
// team.test.ts covers the default limits; this file pins the boundaries.
import { describe, expect, it } from 'vitest';
import { LIMITS, TeamGuard } from '../src/main/agents/teamLimits.js';
import type { StoredMessage } from '../src/main/store.js';

let n = 0;
const msg = (from: string, text = `m${n}`): StoredMessage => ({
  n: ++n,
  id: String(n),
  from,
  to: 'all',
  text,
  at: 't',
  depth: 0,
});
const small = { ...LIMITS, botMessages: 5, questionDepth: 2, repeat: 3, window: 4, pingPong: 4 };

describe('TeamGuard boundaries', () => {
  it('the default limits are the documented ones', () => {
    expect(LIMITS).toMatchObject({ botMessages: 40, questionDepth: 4, maxWorkers: 3, maxRunning: 3, maxTasks: 8 });
  });

  it('message limit: exactly `botMessages` posts pass, the next is refused with the number in the text', () => {
    const g = new TeamGuard(small);
    for (let i = 0; i < 5; i++) {
      expect(g.checkPost('a', `x${i}`, []).ok).toBe(true);
      g.recordPost();
    }
    const r = g.checkPost('a', 'one more', []);
    expect(r).toEqual({ ok: false, kind: 'message_limit', text: expect.stringContaining('limit of 5') });
  });

  it('checkPost alone does not count: only recordPost uses the budget', () => {
    const g = new TeamGuard(small);
    for (let i = 0; i < 20; i++) g.checkPost('a', `x${i}`, []);
    expect(g.botPosts).toBe(0);
  });

  it('freeze wins over every other check, and newRun clears depth and budget', () => {
    const g = new TeamGuard(small);
    g.noteRead('a', 9);
    g.botPosts = 99;
    g.freeze();
    expect(g.checkPost('a', 'x', []).ok === false && g.checkPost('a', 'x', [])).toMatchObject({ kind: 'stopped' });
    g.newRun();
    expect(g.checkPost('a', 'x', [])).toEqual({ ok: true, depth: 1 });
  });

  it('depth is per agent: one agent deep in a chain does not limit another', () => {
    const g = new TeamGuard(small);
    g.noteRead('a', 2);
    expect(g.checkPost('a', 'x', [])).toMatchObject({ ok: false, kind: 'question_depth' });
    expect(g.checkPost('b', 'x', [])).toEqual({ ok: true, depth: 1 });
    g.noteRead('a', 1);
    expect(g.checkPost('a', 'x', [])).toEqual({ ok: true, depth: 2 });
  });

  it('repeat: two earlier copies inside the window make a loop; the same copies just outside it do not', () => {
    const g = new TeamGuard(small);
    const inside = [msg('a', 'Hi  there'), msg('a', 'hi there'), msg('b'), msg('c')];
    expect(g.checkPost('a', 'HI THERE', inside)).toMatchObject({ ok: false, kind: 'loop' });
    const outside = [msg('a', 'hi there'), msg('a', 'hi there'), msg('b'), msg('c'), msg('d'), msg('e')];
    expect(g.checkPost('a', 'hi there', outside).ok).toBe(true);
  });

  it('repeat: copies by another agent do not count', () => {
    const g = new TeamGuard(small);
    expect(g.checkPost('a', 'same', [msg('b', 'same'), msg('b', 'same')]).ok).toBe(true);
  });

  it('ping-pong: needs a full tail of `pingPong` messages, strictly alternating, and a sender from that pair', () => {
    const g = new TeamGuard(small);
    const pp = [msg('a'), msg('b'), msg('a'), msg('b')];
    expect(g.checkPost('a', 'new', pp)).toMatchObject({ ok: false, kind: 'loop' });
    expect(g.checkPost('b', 'new', pp)).toMatchObject({ ok: false, kind: 'loop' });
    expect(g.checkPost('c', 'new', pp).ok).toBe(true); // a third agent may still speak
    expect(g.checkPost('a', 'new', pp.slice(1)).ok).toBe(true); // too short
    expect(g.checkPost('a', 'new', [msg('a'), msg('b'), msg('b'), msg('a')]).ok).toBe(true); // not alternating
    expect(g.checkPost('a', 'new', [msg('a'), msg('a'), msg('a'), msg('a')]).ok).toBe(true); // one agent alone
    expect(g.checkPost('a', 'new', [msg('a'), msg('b'), msg('user'), msg('b')]).ok).toBe(true); // the user spoke
  });

  it('only the last `pingPong` messages count: an older user message does not break a fresh ping-pong', () => {
    const g = new TeamGuard(small);
    expect(g.checkPost('a', 'new', [msg('user'), msg('a'), msg('b'), msg('a'), msg('b')])).toMatchObject({
      kind: 'loop',
    });
  });
});
