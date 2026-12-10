// 5-hour and weekly limit windows with reset times (docs/contract-requests/ui-next.md). Source: Claude's status line
// `rate_limits.{five_hour,seven_day}.{used_percentage,resets_at}`, `resets_at` in Unix seconds. Nothing is guessed.
import { agentEvent, type AgentEvent } from '@teamhouse/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { getLocale, setLocale } from '../src/renderer/i18n';
import { limitLine, resetText } from '../src/renderer/agents/limits';
import { AgentStore } from '../src/renderer/state/store';
import { idle, runCleanups, setup } from './harness.js';

afterEach(runCleanups);

const usageEvents = (events: AgentEvent[]) =>
  events.filter((e): e is Extract<AgentEvent, { type: 'usage.updated' }> => e.type === 'usage.updated');

describe('main: per-window limits from the status line', () => {
  it('reports each window with its reset time as ISO, keeps limitLeftPct as the lower one', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    const [five, week] = [Math.floor(Date.now() / 1000) + 3600, Math.floor(Date.now() / 1000) + 5 * 86400];
    await t.hook(pty, w.id, 'StatusLine', {
      context_window: { used_percentage: 10, total_input_tokens: 5, total_output_tokens: 1 },
      rate_limits: {
        five_hour: { used_percentage: 23.5, resets_at: five },
        seven_day: { used_percentage: 41.2, resets_at: week },
      },
    });
    const u = usageEvents(t.events).at(-1)!;
    expect(agentEvent.safeParse(u).success).toBe(true);
    expect(u.payload.limitLeftPct).toBe(59);
    expect(u.payload.limits).toEqual({
      fiveHour: { leftPct: 77, resetsAt: new Date(five * 1000).toISOString() },
      weekly: { leftPct: 59, resetsAt: new Date(week * 1000).toISOString() },
    });
  });

  it('a missing window or reset time is left out, never invented', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    await t.hook(pty, w.id, 'StatusLine', {
      context_window: { total_input_tokens: 5, total_output_tokens: 1 },
      rate_limits: { five_hour: { used_percentage: 10 } },
    });
    expect(usageEvents(t.events).at(-1)!.payload.limits).toEqual({ fiveHour: { leftPct: 90 } });
    await t.hook(pty, w.id, 'StatusLine', {
      context_window: { total_input_tokens: 6, total_output_tokens: 1 },
      rate_limits: {
        seven_day: { used_percentage: 'x', resets_at: -5 },
        five_hour: { used_percentage: 12, resets_at: 'soon' },
      },
    });
    expect(usageEvents(t.events).at(-1)!.payload.limits).toEqual({ fiveHour: { leftPct: 88 } });
    await t.hook(pty, w.id, 'StatusLine', { context_window: { total_input_tokens: 7, total_output_tokens: 1 } });
    expect('limits' in usageEvents(t.events).at(-1)!.payload).toBe(false);
  });

  it('a new reset time alone is a new event; the same numbers are not repeated', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    const line = (at: number) => ({
      context_window: { total_input_tokens: 5, total_output_tokens: 1 },
      rate_limits: { five_hour: { used_percentage: 10, resets_at: at } },
    });
    const base = Math.floor(Date.now() / 1000) + 3600;
    await t.hook(pty, w.id, 'StatusLine', line(base));
    await t.hook(pty, w.id, 'StatusLine', line(base));
    expect(usageEvents(t.events)).toHaveLength(1);
    await t.hook(pty, w.id, 'StatusLine', line(base + 18000)); // the next window
    expect(usageEvents(t.events)).toHaveLength(2);
  });
});

describe('renderer: limit line', () => {
  const now = new Date('2026-12-05T10:00:00.000Z');
  const inTwoHours = '2026-12-05T12:00:00.000Z';
  const inFourDays = '2026-12-09T10:00:00.000Z';
  const withLocale = (l: 'uz' | 'en' | 'ru', fn: () => void): void => {
    const b = getLocale();
    setLocale(l);
    try {
      fn();
    } finally {
      setLocale(b);
    }
  };

  it('shows both windows with reset times (clock time today, date later)', () => {
    withLocale('en', () => {
      const r = limitLine(
        { fiveHour: { leftPct: 77, resetsAt: inTwoHours }, weekly: { leftPct: 59.4, resetsAt: inFourDays } },
        59,
        now,
      );
      expect(r.text).toMatch(/^Limit left: 5 h 77% \(resets \d{2}:\d{2}\) · week 59% \(resets 9 Dec\)$/);
      expect(r.hint).toBe('As reported by Claude. No number is guessed.');
    });
  });

  it('a window without reset time has no reset text; only one window shows only that one', () => {
    withLocale('en', () => {
      expect(limitLine({ weekly: { leftPct: 40 } }, 40, now).text).toBe('Limit left: week 40%');
    });
  });

  it('falls back to the single number, then to unknown', () => {
    withLocale('en', () => {
      expect(limitLine(undefined, 62, now).text).toBe('Limit: 62% left');
      expect(limitLine(undefined, undefined, now).text).toBe('Limit: unknown');
    });
  });

  it('uz and ru texts', () => {
    withLocale('uz', () => {
      expect(limitLine({ fiveHour: { leftPct: 77 } }, 77, now).text).toBe('Qolgan limit: 5 soat 77%');
    });
    withLocale('ru', () => {
      expect(limitLine({ fiveHour: { leftPct: 77 }, weekly: { leftPct: 50 } }, 50, now).text).toBe(
        'Остаток лимита: 5 ч 77% · неделя 50%',
      );
    });
    withLocale('uz', () => {
      expect(resetText(inFourDays, now)).toBe('9-dek');
    });
    withLocale('ru', () => {
      expect(resetText(inFourDays, now)).toBe('9 дек');
    });
    withLocale('uz', () => {
      expect(resetText(inTwoHours, now)).toMatch(/^\d{2}:\d{2}$/);
    });
  });

  it('the store keeps the latest reported windows', () => {
    const s = new AgentStore();
    let seq = 0;
    const ev = (payload: object): AgentEvent =>
      ({ v: 1, seq: ++seq, ts: now.toISOString(), type: 'usage.updated', payload }) as AgentEvent;
    expect(s.limits()).toBeUndefined();
    s.apply(ev({ inputTokens: 1, outputTokens: 1, limitLeftPct: 70, limits: { fiveHour: { leftPct: 70 } } }));
    s.apply(ev({ inputTokens: 1, outputTokens: 1 })); // a session without limit data does not erase it
    expect(s.limits()).toEqual({ fiveHour: { leftPct: 70 } });
    s.apply(
      ev({
        inputTokens: 1,
        outputTokens: 1,
        limitLeftPct: 60,
        limits: { fiveHour: { leftPct: 60 }, weekly: { leftPct: 80 } },
      }),
    );
    expect(s.limits()).toEqual({ fiveHour: { leftPct: 60 }, weekly: { leftPct: 80 } });
  });
});
