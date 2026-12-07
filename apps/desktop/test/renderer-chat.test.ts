import { describe, expect, it } from 'vitest';
import type { PlanInfo } from '@agentlounge/shared';
import {
  mergeMessages,
  planCanApprove,
  sendPayload,
  formatChatMessageText,
  type ChatMsg,
} from '../src/renderer/chat/chatModel';
import { getLocale, setLocale, t } from '../src/renderer/i18n';
import { getBridge } from '../src/renderer/ipc/bridge';

const msg = (id: string, text = id): ChatMsg => ({ id, from: 'user', to: 'all', text, at: '2026-12-03T10:00:00.000Z' });

describe('chat messages', () => {
  it('history and live events overlap: each message is shown once, in arrival order', () => {
    const history = [msg('a'), msg('b')];
    const shown = mergeMessages(history, [msg('b'), msg('c')]);
    expect(shown.map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });

  it('an event that arrives before the history keeps its place after the history', () => {
    const live = [msg('z')];
    expect(mergeMessages([msg('a')], live).map((m) => m.id)).toEqual(['a', 'z']);
  });

  it('sendPayload trims the text and always targets everyone', () => {
    expect(sendPayload('  hello  ', 'chat')).toEqual({ text: 'hello', mode: 'chat', to: 'all' });
    expect(sendPayload(' plan it ', 'command')).toEqual({ text: 'plan it', mode: 'command', to: 'all' });
  });

  it('formatChatMessageText translates keyed system messages in uz, en, and ru', () => {
    const prev = getLocale();
    try {
      const m: ChatMsg = {
        id: 'sys-1',
        from: 'system',
        to: 'all',
        at: '2026-12-03T10:00:00.000Z',
        text: 'Ada has not started yet: fallback',
        key: 'chat.system.notStarted',
        params: { name: 'Ada' },
      };
      setLocale('uz');
      expect(formatChatMessageText(m, t)).toContain('Ada hali ishga tushmadi');
      setLocale('en');
      expect(formatChatMessageText(m, t)).toContain('Ada has not started yet');
      setLocale('ru');
      expect(formatChatMessageText(m, t)).toContain('Ada ещё не запустился');
    } finally {
      setLocale(prev);
    }
  });

  it('formatChatMessageText falls back to text when key is absent or unknown', () => {
    const legacy: ChatMsg = {
      id: 'sys-old',
      from: 'system',
      to: 'all',
      text: 'Old plain text',
      at: '2026-12-03T10:00:00.000Z',
    };
    expect(formatChatMessageText(legacy, t)).toBe('Old plain text');
    const unknown: ChatMsg = {
      id: 'sys-unk',
      from: 'system',
      to: 'all',
      text: 'Fallback text',
      at: '2026-12-03T10:00:00.000Z',
      key: 'chat.system.nonexistent',
    };
    expect(formatChatMessageText(unknown, t)).toBe('Fallback text');
  });
});

describe('plan card', () => {
  const plan = (status: PlanInfo['status']): PlanInfo => ({
    id: 'p1',
    status,
    tasks: [],
    at: '2026-12-03T10:00:00.000Z',
  });

  it('only a proposed plan can be approved', () => {
    expect(planCanApprove(plan('proposed'))).toBe(true);
    for (const s of ['draft', 'approved', 'done', 'stopped', 'cancelled'] as const)
      expect(planCanApprove(plan(s))).toBe(false);
  });
});

describe('demo bridge: chat and plan commands', () => {
  it('a chat message is saved and returned by history', async () => {
    const b = getBridge();
    const before = await b.invoke('chat.history', {});
    expect(before.ok).toBe(true);
    const sent = await b.invoke('chat.send', { text: 'salom', mode: 'chat', to: 'all' });
    expect(sent.ok).toBe(true);
    const after = await b.invoke('chat.history', {});
    expect(after.ok && after.data.at(-1)?.text).toBe('salom');
    expect(after.ok && after.data.length).toBe((before.ok ? before.data.length : 0) + 1);
  });

  it('the demo starts with a proposed plan: a new command is refused until it is done; approve works once', async () => {
    const b = getBridge();
    // The demo starts with a proposed plan already; a new command while it is active is refused (as the real manager does).
    const again = await b.invoke('chat.send', { text: 'second', mode: 'command', to: 'all' });
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error.code).toBe('conflict');
    const approve = await b.invoke('plan.approve', { planId: 'demo-plan-1' });
    expect(approve.ok).toBe(true);
    const twice = await b.invoke('plan.approve', { planId: 'demo-plan-1' });
    expect(twice.ok).toBe(false);
    if (!twice.ok) expect(twice.error.code).toBe('conflict');
  });

  it('approving an unknown plan is not_found', async () => {
    const r = await getBridge().invoke('plan.approve', { planId: 'nope' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('not_found');
  });
});
