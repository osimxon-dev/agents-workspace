// Small pure modules at their edges: the worker environment, desktop notifications (cooldown, locale) and the sub-agent
// tracker's caps. No I/O.
import { describe, expect, it } from 'vitest';
import { SUBAGENT_DESCRIPTION_MAX } from '@agentlounge/shared';
import { cleanEnv } from '../src/main/agents/env.js';
import {
  MAX_SUBAGENTS_PER_WORKER,
  shortDescription,
  SubagentTracker,
  subagentSignal,
} from '../src/main/agents/subagents.js';
import { createNotifier, formatNotification, type NotificationContent } from '../src/main/notify.js';

describe('cleanEnv edges', () => {
  it('CLAUDECODE and AI_AGENT are dropped only as exact names; CLAUDE_CODE_* is dropped as a prefix', () => {
    const out = cleanEnv({
      CLAUDECODE: '1',
      CLAUDECODE_X: 'keep',
      AI_AGENT: '1',
      AI_AGENT_NAME: 'keep',
      CLAUDE_CODE_ENTRYPOINT: 'cli',
      CLAUDE_CODE_: 'x',
      MY_CLAUDE_CODE_X: 'keep',
      claude_code_lower: 'keep',
      ANTHROPIC_API_KEY: 'kept as is: the worker needs it',
    });
    expect(Object.keys(out).sort()).toEqual(
      [
        'AI_AGENT_NAME',
        'ANTHROPIC_API_KEY',
        'CLAUDECODE_X',
        'COLORTERM',
        'MY_CLAUDE_CODE_X',
        'TERM',
        'claude_code_lower',
      ].sort(),
    );
  });

  it('TERM and COLORTERM are always set for xterm.js, replacing what the parent had', () => {
    const out = cleanEnv({ TERM: 'dumb', COLORTERM: '' });
    expect(out['TERM']).toBe('xterm-256color');
    expect(out['COLORTERM']).toBe('truecolor');
  });

  it('does not change the source object', () => {
    const src: NodeJS.ProcessEnv = { CLAUDECODE: '1', A: 'b' };
    cleanEnv(src);
    expect(src).toEqual({ CLAUDECODE: '1', A: 'b' });
  });
});

describe('notifications edges', () => {
  const make = (over: { focused?: boolean; locale?: string; now?: () => number } = {}) => {
    const shown: NotificationContent[] = [];
    let clicks: (() => void)[] = [];
    let focused = 0;
    const n = createNotifier({
      isSupported: () => true,
      isFocused: () => over.focused ?? false,
      isEnabled: () => true,
      getLocale: () => (over.locale ?? 'en') as never,
      createNotification: (c) => ({
        on: (_e, l) => {
          clicks.push(l);
        },
        show: () => shown.push(c),
      }),
      focusWindow: () => focused++,
      ...(over.now ? { now: over.now } : {}),
    });
    return {
      n,
      shown,
      click: () => {
        clicks.forEach((c) => c());
        clicks = [];
      },
      focused: () => focused,
    };
  };
  const ev = (kind: 'permission_requested' | 'task_failed', workerId = 'w1', workerName = 'Ali') => ({
    kind,
    workerId,
    workerName,
  });

  it('the cooldown is per worker and per kind, and ends at exactly 30 s', () => {
    let t = 0;
    const m = make({ now: () => t });
    expect(m.n.notify(ev('permission_requested'))).toBe(true);
    expect(m.n.notify(ev('task_failed'))).toBe(true);
    expect(m.n.notify(ev('permission_requested', 'w2', 'Vali'))).toBe(true);
    t = 29_999;
    expect(m.n.notify(ev('permission_requested'))).toBe(false);
    t = 30_000;
    expect(m.n.notify(ev('permission_requested'))).toBe(true);
    expect(m.shown).toHaveLength(4);
  });

  it('a refused notification (focused window) does not start the cooldown', () => {
    let focused = true;
    let t = 0;
    const shown: unknown[] = [];
    const n = createNotifier({
      isSupported: () => true,
      isFocused: () => focused,
      isEnabled: () => true,
      getLocale: () => 'en',
      createNotification: (c) => ({ on: () => {}, show: () => shown.push(c) }),
      focusWindow: () => {},
      now: () => t,
    });
    expect(n.notify(ev('task_failed'))).toBe(false);
    focused = false;
    t = 1;
    expect(n.notify(ev('task_failed'))).toBe(true);
  });

  it('an unknown locale or a blank name shows nothing and does not use the cooldown', () => {
    const m = make({ locale: 'de' });
    expect(m.n.notify(ev('task_failed'))).toBe(false);
    expect(formatNotification(ev('task_failed', 'w', '   '), 'en')).toBeNull();
    expect(formatNotification({ kind: 'nope' as never, workerId: 'w', workerName: 'A' }, 'en')).toBeNull();
    expect(m.shown).toEqual([]);
  });

  it('the name is trimmed; the click focuses the window', () => {
    const m = make({ locale: 'ru' });
    m.n.notify(ev('task_failed', 'w1', '  Ali  '));
    expect(m.shown[0]).toEqual({ title: 'Задача не выполнена', body: 'Ali: задача не выполнена' });
    m.click();
    expect(m.focused()).toBe(1);
  });
});

describe('sub-agent edges', () => {
  it('shortDescription: whitespace collapsed, exactly the max is kept, max+1 is cut with an ellipsis', () => {
    expect(shortDescription('  a \n\t b  ')).toBe('a b');
    const exact = 'x'.repeat(SUBAGENT_DESCRIPTION_MAX);
    expect(shortDescription(exact)).toBe(exact);
    const cut = shortDescription(`${exact}y`);
    expect(cut).toHaveLength(SUBAGENT_DESCRIPTION_MAX);
    expect(cut.endsWith('…')).toBe(true);
    expect(shortDescription(5)).toBe('');
  });

  it('ids longer than 100 characters or blank are ignored', () => {
    const long = 'i'.repeat(101);
    expect(subagentSignal('SubagentStart', { agent_id: long })).toBeNull();
    expect(subagentSignal('SubagentStop', { agent_id: '   ' })).toBeNull();
    expect(subagentSignal('PostToolUse', { tool_name: 'Agent', tool_use_id: long })).toBeNull();
    expect(subagentSignal('SubagentStart', { agent_id: 'i'.repeat(100) })).toEqual({
      kind: 'start',
      agentId: 'i'.repeat(100),
    });
  });

  it('the per-worker cap holds for launches and for unmatched starts; another worker has its own cap', () => {
    const t = new SubagentTracker();
    for (let i = 0; i < MAX_SUBAGENTS_PER_WORKER + 5; i++)
      t.apply('p', { kind: 'launch', toolUseId: `u${i}`, description: 'd' });
    expect(t.list('p')).toHaveLength(MAX_SUBAGENTS_PER_WORKER);
    // every launch is bound by a start; further starts find nothing free and the list is full
    for (let i = 0; i < MAX_SUBAGENTS_PER_WORKER + 5; i++) t.apply('p', { kind: 'start', agentId: `a${i}` });
    expect(t.list('p')).toHaveLength(MAX_SUBAGENTS_PER_WORKER);
    expect(t.apply('q', { kind: 'start', agentId: 'z' })).toBe(true);
    expect(t.list('q')).toEqual([{ id: 'agent:z', parentId: 'q', description: '', status: 'running' }]);
  });

  it('list() returns copies: changing them does not change the tracker', () => {
    const t = new SubagentTracker();
    t.apply('p', { kind: 'launch', toolUseId: 'u', description: 'd' });
    t.list('p')[0]!.status = 'running';
    expect(t.list('p')[0]!.status).toBe('starting');
  });

  it('clear and the last stop remove the worker from parents()', () => {
    const t = new SubagentTracker();
    t.apply('p', { kind: 'start', agentId: 'a' });
    t.apply('q', { kind: 'start', agentId: 'b' });
    expect(t.parents().sort()).toEqual(['p', 'q']);
    expect(t.apply('p', { kind: 'stop', agentId: 'a' })).toBe(true);
    expect(t.clear('q')).toBe(true);
    expect(t.clear('q')).toBe(false);
    expect(t.parents()).toEqual([]);
  });
});
