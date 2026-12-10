// Limit panel fix. Evidence for each step: real Claude 2.1.341 status line frames (test/fixtures/status-line),
// two sessions reporting at different times, windows that already reset, a renderer that loads late.
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agentEvent, type AgentEvent } from '@teamhouse/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { writeSessionSettings } from '../src/main/agents/hooks.js';
import { limitMeters } from '../src/renderer/agents/limits';
import { AgentStore } from '../src/renderer/state/store';
import { idle, runCleanups, setup } from './harness.js';

afterEach(runCleanups);

const here = dirname(fileURLToPath(import.meta.url));
const frame = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(here, 'fixtures', 'status-line', `${name}.json`), 'utf8')) as Record<string, unknown>;

type Usage = Extract<AgentEvent, { type: 'usage.updated' }>;
const usageEvents = (events: AgentEvent[]): Usage[] => events.filter((e): e is Usage => e.type === 'usage.updated');
const nowSec = (): number => Math.floor(Date.now() / 1000);

describe('real Claude status line frames', () => {
  it('start frame has no rate_limits: nothing is shown, nothing is guessed', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    await t.hook(pty, w.id, 'StatusLine', frame('01-start-no-limits'));
    expect(usageEvents(t.events).some((e) => e.payload.limits || e.payload.limitLeftPct !== undefined)).toBe(false);
  });

  it('idle frame with rate_limits: used 38 / 66 become left 62 / 34 (used and left are not swapped)', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    const f = frame('02-idle-with-limits') as {
      rate_limits: Record<string, { used_percentage: number; resets_at: number }>;
    };
    // The fixture times are in the past by now; shift them into the future the way a live frame would be.
    const five = nowSec() + 3600;
    const week = nowSec() + 86400;
    f.rate_limits['five_hour']!.resets_at = five;
    f.rate_limits['seven_day']!.resets_at = week;
    await t.hook(pty, w.id, 'StatusLine', f);
    const u = usageEvents(t.events).at(-1)!;
    expect(agentEvent.safeParse(u).success).toBe(true);
    expect(u.payload.limits).toEqual({
      fiveHour: { leftPct: 62, resetsAt: new Date(five * 1000).toISOString() },
      weekly: { leftPct: 34, resetsAt: new Date(week * 1000).toISOString() },
    });
    expect(u.payload.limitLeftPct).toBe(34);
  });

  it('the reply frame carries the same shape the parser reads', () => {
    const f = frame('03-after-first-reply') as { rate_limits: Record<string, Record<string, number>> };
    expect(Object.keys(f.rate_limits).sort()).toEqual(['five_hour', 'seven_day']);
    expect(Object.keys(f.rate_limits['five_hour']!).sort()).toEqual(['resets_at', 'used_percentage']);
  });
});

describe('account limits are merged, not last-writer-wins', () => {
  const rl = (five: [number, number] | undefined, week: [number, number] | undefined): object => ({
    context_window: { total_input_tokens: 1, total_output_tokens: 1 },
    rate_limits: {
      ...(five ? { five_hour: { used_percentage: five[0], resets_at: five[1] } } : {}),
      ...(week ? { seven_day: { used_percentage: week[0], resets_at: week[1] } } : {}),
    },
  });

  it('a stale session (older reset time) cannot overwrite a fresher report', async () => {
    const t = await setup();
    const a = await t.manager.spawn({ projectPath: t.proj });
    const b = await t.manager.spawn({ projectPath: t.proj });
    const [pa, pb] = [t.sp.ptys[0]!, t.sp.ptys[1]!];
    await idle(t, pa, a.id);
    await idle(t, pb, b.id);
    const r1 = nowSec() + 1000;
    const r2 = nowSec() + 2000;
    await t.hook(pa, a.id, 'StatusLine', rl([40, r2], undefined)); // the current window
    await t.hook(pb, b.id, 'StatusLine', rl([10, r1], undefined)); // an idle session still holding the previous window
    expect(usageEvents(t.events).at(-1)!.payload.limits?.fiveHour?.leftPct).toBe(60);
  });

  it('same window, lower used from another session: usage only rises, so the higher used wins', async () => {
    const t = await setup();
    const a = await t.manager.spawn({ projectPath: t.proj });
    const b = await t.manager.spawn({ projectPath: t.proj });
    await idle(t, t.sp.ptys[0]!, a.id);
    await idle(t, t.sp.ptys[1]!, b.id);
    const r = nowSec() + 1000;
    await t.hook(t.sp.ptys[0]!, a.id, 'StatusLine', rl([40, r], undefined));
    await t.hook(t.sp.ptys[1]!, b.id, 'StatusLine', rl([30, r], undefined));
    const last = usageEvents(t.events).at(-1)!;
    expect(last.payload.limits?.fiveHour?.leftPct).toBe(60);
  });

  it('a new window (later reset time) replaces the old one even with lower used', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    await t.hook(pty, w.id, 'StatusLine', rl([90, nowSec() + 1000], undefined));
    await t.hook(pty, w.id, 'StatusLine', rl([2, nowSec() + 19000], undefined));
    expect(usageEvents(t.events).at(-1)!.payload.limits?.fiveHour?.leftPct).toBe(98);
  });

  it('a report with one window does not wipe the other window that has not reset yet', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    await t.hook(pty, w.id, 'StatusLine', rl([10, nowSec() + 1000], [50, nowSec() + 90000]));
    await t.hook(pty, w.id, 'StatusLine', rl([12, nowSec() + 1000], undefined));
    const last = usageEvents(t.events).at(-1)!.payload;
    expect(last.limits?.fiveHour?.leftPct).toBe(88);
    expect(last.limits?.weekly?.leftPct).toBe(50);
  });

  it('a window whose reset time has passed is unknown, not the old number', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    await t.hook(pty, w.id, 'StatusLine', rl([97, nowSec() - 60], [20, nowSec() + 90000]));
    const last = usageEvents(t.events).at(-1)!.payload;
    expect(last.limits?.fiveHour).toBeUndefined();
    expect(last.limits?.weekly?.leftPct).toBe(80);
    expect(last.limitLeftPct).toBe(80);
  });
});

describe('a renderer that loads late', () => {
  it('gets the last known limits replayed, and an identical status line alone would not have sent them', async () => {
    const t = await setup();
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    const line = {
      context_window: { total_input_tokens: 5, total_output_tokens: 1 },
      rate_limits: { five_hour: { used_percentage: 20, resets_at: nowSec() + 1000 } },
    };
    await t.hook(pty, w.id, 'StatusLine', line);
    const before = usageEvents(t.events).length;
    await t.hook(pty, w.id, 'StatusLine', line); // the dedupe: same numbers are not sent again
    expect(usageEvents(t.events)).toHaveLength(before);

    const fresh = new AgentStore(); // the window was reloaded
    expect(limitMeters(fresh.limits(), fresh.limitLeftPct()).map((m) => m.level)).toEqual(['unknown', 'unknown']);
    let seq = 0;
    for (const e of t.manager.usageEvents()) fresh.apply({ ...e, seq: ++seq } as AgentEvent);
    expect(fresh.limits()?.fiveHour?.leftPct).toBe(80);
    expect(limitMeters(fresh.limits(), fresh.limitLeftPct())[0]!.level).toBe('ok');
  });

  it('with no worker alive the replay still carries the account limits, and expired ones are left out', async () => {
    const t = await setup();
    expect(t.manager.usageEvents()).toEqual([]);
    const w = await t.manager.spawn({ projectPath: t.proj });
    const pty = t.sp.ptys[0]!;
    await idle(t, pty, w.id);
    await t.hook(pty, w.id, 'StatusLine', {
      context_window: { total_input_tokens: 5, total_output_tokens: 1 },
      rate_limits: { five_hour: { used_percentage: 20, resets_at: nowSec() + 1000 } },
    });
    await t.manager.kill(w.id);
    const ev = t.manager.usageEvents();
    expect(ev.every((e) => agentEvent.safeParse(e).success)).toBe(true);
    expect(ev.some((e) => e.type === 'usage.updated' && e.payload.limits?.fiveHour?.leftPct === 80)).toBe(true);
  });
});

describe('renderer store', () => {
  const now = new Date('2026-12-05T10:00:00.000Z');
  const ev = (seq: number, type: string, payload: object): AgentEvent =>
    ({ v: 1, seq, ts: now.toISOString(), type, payload }) as AgentEvent;

  it('a window whose reset time has passed shows as unknown', () => {
    const s = new AgentStore();
    s.apply(
      ev(1, 'usage.updated', {
        inputTokens: 1,
        outputTokens: 1,
        limitLeftPct: 5,
        limits: {
          fiveHour: { leftPct: 5, resetsAt: '2026-12-05T09:00:00.000Z' },
          weekly: { leftPct: 40, resetsAt: '2026-12-09T10:00:00.000Z' },
        },
      }),
    );
    expect(s.limits(now)).toEqual({ weekly: { leftPct: 40, resetsAt: '2026-12-09T10:00:00.000Z' } });
    const meters = limitMeters(s.limits(now), s.limitLeftPct(now), now);
    expect(meters.map((m) => m.level)).toEqual(['unknown', 'ok']);
  });

  it('a removed worker does not keep its old number', () => {
    const s = new AgentStore();
    s.apply(
      ev(1, 'agent.added', {
        id: 'a1',
        name: 'A',
        role: 'r',
        projectPath: '/x',
        spriteKey: 'k',
        status: 'idle',
        isCoordinator: false,
        startedAt: now.toISOString(),
      }),
    );
    s.apply(ev(2, 'usage.updated', { sessionId: 'a1', inputTokens: 1, outputTokens: 1, limitLeftPct: 7 }));
    expect(s.limitLeftPct(now)).toBe(7);
    s.apply(ev(3, 'agent.removed', { id: 'a1', reason: 'killed' }));
    expect(s.limitLeftPct(now)).toBeUndefined();
  });
});

describe('session settings', () => {
  it('the status line re-runs on a timer, so an idle worker still reports its limits', async () => {
    const dir = join(here, '..', '..', '..', 'node_modules', '.tmp-limits-fix');
    const { settingsPath, dir: sdir } = await writeSessionSettings({
      dir,
      sessionId: '11111111-1111-4111-8111-111111111111',
      port: 4567,
      token: 'x',
    });
    try {
      const s = JSON.parse(await readFile(settingsPath, 'utf8')) as { statusLine: { refreshInterval?: number } };
      expect(s.statusLine.refreshInterval).toBeGreaterThanOrEqual(1);
      expect(s.statusLine.refreshInterval).toBeLessThanOrEqual(60);
    } finally {
      const { removeSessionDir } = await import('../src/main/agents/hooks.js');
      await removeSessionDir(sdir);
    }
  });
});
